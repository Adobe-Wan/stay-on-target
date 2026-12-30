//! What the overlay is told about the ship's condition: its shield, each shield face, and its hull, whether the pilot is
//! scanning, mining or salvaging, when the game's own HUD needs the room, and whether the HIT warning light is on.
//!
//! The game reports no armor (checked against sc-stardeck-plugin 8e7c47f), so none is sent and none is guessed.

use sc_telemetry_proto::v1::{vehicle_annunciator::AnnunciatorState, ActorOperatorMode, TelemetryStreamResponse, VehicleMasterMode, VehicleState};
use serde_json::{json, Value};

/// Compared frame to frame, so the overlay hears only changes, in whole percents. `None` means that the game didn't say,
/// which is not the same as 0.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Condition {
    /// All shields together, 0 to 100.
    pub shield: Option<u8>,
    /// Each shield face, 0 to 100: one (a bubble), two (front, back) or four (front, back, left, right).
    pub faces: Vec<u8>,
    /// The whole ship's health, 0 to 100. The game's own StarDeck calls it Hull.
    pub health: Option<u8>,
    /// "scm", "nav", "stealth" or "" (the game didn't say). Shields are down on purpose in some modes.
    pub mode: &'static str,
    /// "scan", "mine", "salvage" or "" (anything else the seat is doing, which is not passed on).
    pub work: &'static str,
    /// The ship's HIT light is on or flashing. It is the only sign of a hit while the shield is down.
    pub hit: bool,
}

/// A ship has at most this many shield faces. A longer list is something this build doesn't understand.
const MAX_FACES: usize = 4;

/// Whole percents. 0 only when nothing is left and 100 only when nothing is missing, so a sliver never reads as gone and
/// a scratch never reads as whole. A number that isn't one counts as not said.
fn percent(ratio: f32) -> Option<u8> {
    match ratio {
        r if r.is_nan() => None,
        r if r <= 0.0 => Some(0),
        r if r >= 1.0 => Some(100),
        r => Some(((r * 100.0).round() as u8).clamp(1, 99)),
    }
}

/// The ship's master mode as the overlay reads it.
pub(crate) fn mode_name(v: &VehicleState) -> &'static str {
    match v.master_mode.as_ref().map(|m| m.mode()) {
        Some(VehicleMasterMode::Scm) => "scm",
        Some(VehicleMasterMode::Navigation) => "nav",
        Some(VehicleMasterMode::Stealth) => "stealth",
        _ => "",
    }
}

/// What the pilot's seat is set to, only as far as it changes what the overlay shows.
fn work_name(frame: &TelemetryStreamResponse) -> &'static str {
    match frame.actor.as_ref().and_then(|a| a.state.as_ref()).map(|s| s.operator_mode()) {
        Some(ActorOperatorMode::Scanning) => "scan",
        Some(ActorOperatorMode::Mining) => "mine",
        Some(ActorOperatorMode::Salvage) => "salvage",
        _ => "",
    }
}

impl Condition {
    /// Empty when the pilot is in no vehicle.
    pub fn from_frame(frame: &TelemetryStreamResponse) -> Condition {
        let Some(v) = frame.vehicle.as_ref().and_then(|v| v.state.as_ref()) else { return Condition::default() };
        let faces: Option<Vec<u8>> = v.shields.as_ref().filter(|s| s.faces.len() <= MAX_FACES).and_then(|s| s.faces.iter().map(|f| percent(*f)).collect());
        Condition {
            shield: v.shields.as_ref().and_then(|s| percent(s.level)),
            faces: faces.unwrap_or_default(),
            health: v.health.and_then(percent),
            mode: mode_name(v),
            work: work_name(frame),
            hit: v.annunciators.as_ref().is_some_and(|a| !matches!(a.hit(), AnnunciatorState::Unspecified | AnnunciatorState::Nominal | AnnunciatorState::Off)),
        }
    }

    /// The message the overlay reads (protocol version 1).
    pub fn message(&self) -> Value {
        let ratio = |p: u8| f64::from(p) / 100.0;
        json!({ "t": "condition", "shield": self.shield.map(ratio), "faces": self.faces.iter().copied().map(ratio).collect::<Vec<_>>(), "health": self.health.map(ratio), "mode": self.mode, "work": self.work, "hit": self.hit })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sc_telemetry_proto::v1::{ActorFrame, ActorState, VehicleAnnunciator, VehicleFrame, VehicleMasterModeState, VehicleShields};

    fn frame(v: VehicleState) -> TelemetryStreamResponse {
        TelemetryStreamResponse { vehicle: Some(VehicleFrame { state: Some(v) }), ..Default::default() }
    }

    #[test]
    fn a_sliver_is_not_gone_and_a_scratch_is_not_whole() {
        assert_eq!([0.0, -0.1, 0.001, 0.004, 0.5, 0.996, 0.9999, 1.0, 1.2].map(percent), [0, 0, 1, 1, 50, 99, 99, 100, 100].map(Some));
        assert_eq!(percent(f32::NAN), None);
    }

    #[test]
    fn reads_shield_faces_and_hull() {
        let mut mode = VehicleMasterModeState::default();
        mode.set_mode(VehicleMasterMode::Scm);
        let c = Condition::from_frame(&frame(VehicleState {
            shields: Some(VehicleShields { level: 0.62, faces: vec![0.9, 0.3, 1.0, 0.28], ..Default::default() }),
            health: Some(0.84),
            master_mode: Some(mode),
            ..Default::default()
        }));
        assert_eq!(c, Condition { shield: Some(62), faces: vec![90, 30, 100, 28], health: Some(84), mode: "scm", work: "", hit: false });
        assert_eq!(c.message().to_string(), r#"{"faces":[0.9,0.3,1.0,0.28],"health":0.84,"hit":false,"mode":"scm","shield":0.62,"t":"condition","work":""}"#);
    }

    #[test]
    fn what_the_game_does_not_say_stays_unsaid() {
        assert_eq!(Condition::from_frame(&TelemetryStreamResponse::default()), Condition::default(), "no vehicle");
        assert_eq!(Condition::from_frame(&frame(VehicleState::default())), Condition::default(), "a vehicle with neither");
        let odd = Condition::from_frame(&frame(VehicleState { shields: Some(VehicleShields { level: 1.0, faces: vec![1.0; 9], ..Default::default() }), ..Default::default() }));
        assert_eq!((odd.shield, odd.faces.len()), (Some(100), 0), "too many faces: only the total");
        assert!(Condition::default().message()["health"].is_null());
    }

    #[test]
    fn the_hit_light_counts_while_it_is_on_or_flashing() {
        use AnnunciatorState as A;
        for (state, lit) in [(A::Unspecified, false), (A::Nominal, false), (A::Off, false), (A::MinorFlashing, true), (A::MinorOn, true), (A::MajorFlashing, true), (A::MajorOn, true)] {
            let c = Condition::from_frame(&frame(VehicleState { annunciators: Some(VehicleAnnunciator { hit: state as i32, ..Default::default() }), ..Default::default() }));
            assert_eq!((c.hit, c.message()["hit"].as_bool()), (lit, Some(lit)), "{state:?}");
        }
        assert!(!Condition::from_frame(&frame(VehicleState::default())).hit, "no lights reported");
    }

    #[test]
    fn only_scanning_mining_and_salvage_are_passed_on() {
        for (mode, said) in [(ActorOperatorMode::Scanning, "scan"), (ActorOperatorMode::Mining, "mine"), (ActorOperatorMode::Salvage, "salvage"), (ActorOperatorMode::Combat, ""), (ActorOperatorMode::Missile, "")] {
            let mut f = frame(VehicleState::default());
            f.actor = Some(ActorFrame { state: Some(ActorState { operator_mode: Some(mode as i32), ..Default::default() }), ..Default::default() });
            assert_eq!(Condition::from_frame(&f).message()["work"], said);
        }
    }
}
