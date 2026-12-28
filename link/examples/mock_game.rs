//! A fake Star Citizen for trying Stay On Target Link without the game: StarDeck's mock telemetry server playing a
//! loop of seats at 20 Hz (Gladius pilot 5 s and a Quantum trip of 18 s, on foot 5 s, gunner seat 5 s, Avenger pilot 5 s, menu 3 s).
//!     cargo run --example mock_game            (prints the address)
//!     StayOnTarget-Link --game 127.0.0.1:<port>   (passphrase: mock, via STAYONTARGET_LINK_PASSPHRASE for this test only)
use std::time::Duration;

use sc_telemetry_mock::MockServer;
use sc_telemetry_proto::v1::*;

fn frame(loco: ActorLocomotionState, role: ActorCrewRole, ship: Option<(&str, &str)>, menu: bool) -> TelemetryStreamResponse {
    let mut st = ActorState::default();
    st.set_locomotion(loco);
    st.set_crew_role(role);
    let mut g = GameFrame { menu_open: menu, ..GameFrame::default() };
    g.set_state(GameState::InGame);
    TelemetryStreamResponse {
        game: Some(g),
        actor: Some(ActorFrame { state: Some(st), ..ActorFrame::default() }),
        vehicle: ship.map(|(cls, name)| {
            let mut v = VehicleState { class_name: cls.into(), name: name.into(), manufacturer: "Aegis Dynamics".into(), ..VehicleState::default() };
            v.set_type(VehicleType::Spaceship);
            VehicleFrame { state: Some(v) }
        }),
        ..TelemetryStreamResponse::default()
    }
}

#[tokio::main(flavor = "current_thread")]
async fn main() {
    use ActorCrewRole as R;
    use ActorLocomotionState as L;
    let cycle = [
        (100, frame(L::Seated, R::Pilot, Some(("AEGS_Gladius", "Aegis Gladius")), false)),
        (100, frame(L::OnFoot, R::Unspecified, None, false)),
        (100, frame(L::Seated, R::Gunner, None, false)),
        (100, frame(L::Seated, R::Pilot, Some(("AEGS_Avenger_Stalker", "Aegis Avenger Stalker")), false)),
        (60, frame(L::OnFoot, R::Unspecified, None, true)),
    ];
    // The Gladius calibrates for 6 s, slips a little on the way, and travels to Port Tressler for 12 s.
    // As in the game, the state is Idle until the pilot commits, 1 s before the jump.
    let quantum = |state, cal: f32, eta: Option<f32>| {
        let mut f = cycle[0].1.clone();
        let mut q = VehicleQuantumTravel { calibration_ratio: cal, eta_seconds: eta, ..VehicleQuantumTravel::default() };
        q.destination = Some(LocationName { id: String::new(), display_name: "Port Tressler".into() });
        q.set_state(state);
        f.vehicle.as_mut().unwrap().state.as_mut().unwrap().quantum_travel = Some(q);
        f
    };
    let align = (0..120).map(|i| i as f32 / 100.0).map(|t| quantum(if t < 1.0 { QuantumTravelState::Idle } else { QuantumTravelState::Aligning }, (if t < 0.6 { t } else if t < 0.7 { 1.2 - t } else { t - 0.2 }).min(1.0), None));
    let travel = (0..240).map(|i| quantum(QuantumTravelState::Traveling, 1.0, Some(12.0 - i as f32 / 20.0)));
    let trip: Vec<_> = align.chain(travel).collect();
    let seats = |(n, f): &(usize, TelemetryStreamResponse)| vec![f.clone(); *n];
    let round: Vec<_> = seats(&cycle[0]).into_iter().chain(trip).chain(cycle[1..].iter().flat_map(seats)).collect();
    let frames: Vec<_> = std::iter::repeat_n(round, 50).flatten().collect();
    let game = MockServer::builder().frames(frames).interval(Duration::from_millis(50)).passphrase("mock").start().await;
    println!("mock game on {}", game.addr());
    tokio::signal::ctrl_c().await.ok();
}
