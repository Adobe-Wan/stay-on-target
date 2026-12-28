//! What the overlay is told: the ship, the seat and whether the ship is landed or boosting, and nothing else.
//!
//! A telemetry frame carries much more (the pilot's handle, credits, location, contracts, vitals). Those are dropped
//! here, before anything else sees the frame: only the fields below ever leave this module.

use sc_telemetry_proto::v1::{
    ActorCrewRole, ActorLocomotionState, GameState, TelemetryStreamResponse, VehicleType,
};
use serde_json::{json, Value};

/// Where the pilot is. Compared frame to frame, so the overlay hears only changes.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Seat {
    /// "seated", "foot", "eva" or "menu" (main menu, loading or the pause menu).
    pub state: &'static str,
    /// "pilot", "gunner", "crew" or "" (not seated, or the game doesn't say).
    pub role: &'static str,
    /// The vehicle's internal class name, such as "AEGS_Gladius". Empty when not at a vehicle's controls.
    pub cls: String,
    /// The vehicle's localized name, such as "Aegis Gladius".
    pub name: String,
    /// The vehicle's localized maker, such as "Aegis Dynamics".
    pub maker: String,
    /// "spaceship", "ground", "gravlev", "boat" or "".
    pub vtype: &'static str,
    /// Resting on a surface, as the game says it. The mouse flies nothing then. False when the game doesn't say.
    pub landed: bool,
    /// The afterburner is engaged, as the game says it. A Throttle widget glows then. False when the game doesn't say.
    pub boost: bool,
}

const MAX_TEXT: usize = 80;

fn short(s: &str) -> String {
    s.chars().filter(|c| !c.is_control()).take(MAX_TEXT).collect()
}

impl Seat {
    /// Reads the seat out of one frame.
    pub fn from_frame(frame: &TelemetryStreamResponse) -> Seat {
        if let Some(game) = &frame.game {
            if game.menu_open || matches!(game.state(), GameState::FrontEnd | GameState::Loading) {
                return Seat { state: "menu", ..Seat::default() };
            }
        }
        let actor = frame.actor.as_ref().and_then(|a| a.state.as_ref());
        let vehicle = frame.vehicle.as_ref().and_then(|v| v.state.as_ref());
        if actor.is_none() && vehicle.is_none() {
            // No local player yet: spawning or loading.
            return Seat { state: "menu", ..Seat::default() };
        }
        let state = match actor.map(|a| a.locomotion()) {
            Some(ActorLocomotionState::Seated) => "seated",
            Some(ActorLocomotionState::Eva) => "eva",
            Some(ActorLocomotionState::OnFoot) => "foot",
            _ if vehicle.is_some() => "seated",
            _ => "foot",
        };
        let role = match actor.map(|a| a.crew_role()) {
            Some(ActorCrewRole::Pilot) => "pilot",
            Some(ActorCrewRole::Gunner) => "gunner",
            Some(ActorCrewRole::Crew) => "crew",
            _ => "",
        };
        let mut seat = Seat { state, role, ..Seat::default() };
        if let Some(v) = vehicle {
            seat.cls = short(&v.class_name);
            seat.name = short(&v.name);
            seat.maker = short(&v.manufacturer);
            seat.vtype = match v.r#type() {
                VehicleType::Spaceship => "spaceship",
                VehicleType::Ground => "ground",
                VehicleType::Gravlev => "gravlev",
                VehicleType::Boat => "boat",
                VehicleType::Unspecified => "",
            };
            seat.landed = v.flight.as_ref().and_then(|f| f.state.as_ref()).is_some_and(|s| s.is_landed);
            seat.boost = v.flight.as_ref().and_then(|f| f.instruments.as_ref()).and_then(|i| i.boost.as_ref()).is_some_and(|b| b.engaged);
        }
        seat
    }

    /// The message the overlay reads (protocol version 1).
    pub fn message(&self) -> Value {
        json!({ "t": "seat", "state": self.state, "role": self.role, "cls": self.cls, "name": self.name,
                "maker": self.maker, "vtype": self.vtype, "landed": self.landed, "boost": self.boost })
    }

    /// The seat sent when the game has gone quiet for a while (a game on the main menu may send no frames).
    pub fn quiet() -> Seat {
        Seat { state: "menu", ..Seat::default() }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sc_telemetry_proto::v1::{ActorFrame, ActorState, GameFrame, VehicleFlight, VehicleFlightInstruments, VehicleFlightState, VehicleFrame, VehicleState, VehicleThrusterBoost};

    fn frame(loco: ActorLocomotionState, role: ActorCrewRole, vehicle: Option<(&str, &str)>) -> TelemetryStreamResponse {
        let mut state = ActorState { player_name: "SomePilot".into(), uec_balance: 123_456, ..ActorState::default() };
        state.set_locomotion(loco);
        state.set_crew_role(role);
        let mut game = GameFrame::default();
        game.set_state(GameState::InGame);
        TelemetryStreamResponse {
            game: Some(game),
            actor: Some(ActorFrame { state: Some(state), ..ActorFrame::default() }),
            vehicle: vehicle.map(|(cls, name)| {
                let mut v = VehicleState { class_name: cls.into(), name: name.into(), manufacturer: "Aegis Dynamics".into(), ..VehicleState::default() };
                v.set_type(VehicleType::Spaceship);
                VehicleFrame { state: Some(v) }
            }),
            ..TelemetryStreamResponse::default()
        }
    }

    #[test]
    fn a_pilot_in_a_ship_is_seated_with_the_ship() {
        let s = Seat::from_frame(&frame(ActorLocomotionState::Seated, ActorCrewRole::Pilot, Some(("AEGS_Gladius", "Aegis Gladius"))));
        assert_eq!(s, Seat { state: "seated", role: "pilot", cls: "AEGS_Gladius".into(), name: "Aegis Gladius".into(), maker: "Aegis Dynamics".into(), vtype: "spaceship", landed: false, boost: false });
    }

    #[test]
    fn the_handle_and_credits_never_reach_the_message() {
        let m = Seat::from_frame(&frame(ActorLocomotionState::Seated, ActorCrewRole::Pilot, Some(("AEGS_Gladius", "Aegis Gladius")))).message().to_string();
        assert!(!m.contains("SomePilot") && !m.contains("123456"), "{m}");
        let keys: Vec<String> = Seat::default().message().as_object().unwrap().keys().cloned().collect();
        assert_eq!(keys, ["boost", "cls", "landed", "maker", "name", "role", "state", "t", "vtype"]);
    }

    #[test]
    fn boost_is_said_only_while_the_afterburner_is_engaged() {
        let mut f = frame(ActorLocomotionState::Seated, ActorCrewRole::Pilot, Some(("AEGS_Gladius", "Aegis Gladius")));
        assert!(!Seat::from_frame(&f).boost, "the game doesn't say");
        let mut at = |engaged, output| {
            let boost = VehicleThrusterBoost { engaged, output, reserves: 0.5, critical: false };
            let instruments = VehicleFlightInstruments { boost: Some(boost), ..VehicleFlightInstruments::default() };
            f.vehicle.as_mut().unwrap().state.as_mut().unwrap().flight = Some(VehicleFlight { instruments: Some(instruments), ..VehicleFlight::default() });
            Seat::from_frame(&f)
        };
        assert_eq!([at(true, 0.2), at(true, 0.9)].map(|s| s.message()["boost"] == true), [true, true]);
        assert_eq!(at(true, 0.2), at(true, 0.9), "one message per press, not one per change of thrust");
        assert!(!at(false, 0.4).boost, "thrust still dying down is not boosting");
    }

    #[test]
    fn landed_is_told_apart_from_flying() {
        let mut f = frame(ActorLocomotionState::Seated, ActorCrewRole::Pilot, Some(("AEGS_Gladius", "Aegis Gladius")));
        let mut at = |is_landed| {
            let state = VehicleFlightState { is_landed, ..VehicleFlightState::default() };
            f.vehicle.as_mut().unwrap().state.as_mut().unwrap().flight = Some(VehicleFlight { state: Some(state), ..VehicleFlight::default() });
            Seat::from_frame(&f).landed
        };
        assert_eq!([at(true), at(false)], [true, false]);
    }

    #[test]
    fn on_foot_floating_and_gunner_seats() {
        assert_eq!(Seat::from_frame(&frame(ActorLocomotionState::OnFoot, ActorCrewRole::Unspecified, None)).state, "foot");
        assert_eq!(Seat::from_frame(&frame(ActorLocomotionState::Eva, ActorCrewRole::Unspecified, None)).state, "eva");
        let g = Seat::from_frame(&frame(ActorLocomotionState::Seated, ActorCrewRole::Gunner, None));
        assert_eq!((g.state, g.role, g.cls.as_str()), ("seated", "gunner", ""));
    }

    #[test]
    fn menus_and_loading_are_menu() {
        let mut f = frame(ActorLocomotionState::Seated, ActorCrewRole::Pilot, Some(("AEGS_Gladius", "Aegis Gladius")));
        f.game.as_mut().unwrap().menu_open = true;
        assert_eq!(Seat::from_frame(&f).state, "menu");
        f.game.as_mut().unwrap().menu_open = false;
        f.game.as_mut().unwrap().set_state(GameState::Loading);
        assert_eq!(Seat::from_frame(&f), Seat::quiet());
        assert_eq!(Seat::from_frame(&TelemetryStreamResponse::default()).state, "menu");
    }

    #[test]
    fn long_or_odd_names_are_cut() {
        let long = "x".repeat(500) + "\u{0007}";
        let s = Seat::from_frame(&frame(ActorLocomotionState::Seated, ActorCrewRole::Pilot, Some((&long, "Ship\nName"))));
        assert_eq!(s.cls.len(), MAX_TEXT);
        assert_eq!(s.name, "ShipName");
    }
}
