//! A fake Star Citizen for trying Stay On Target Link without the game: StarDeck's mock telemetry server playing a
//! loop of seats at 20 Hz (Gladius pilot 5 s, on foot 5 s, gunner seat 5 s, Avenger pilot 5 s, menu 3 s).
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
    let frames: Vec<_> = (0..100).flat_map(|_| cycle.iter().flat_map(|(n, f)| std::iter::repeat(f.clone()).take(*n))).collect();
    let game = MockServer::builder().frames(frames).interval(Duration::from_millis(50)).passphrase("mock").start().await;
    println!("mock game on {}", game.addr());
    tokio::signal::ctrl_c().await.ok();
}
