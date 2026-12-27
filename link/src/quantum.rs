//! What the overlay is told about Quantum travel: lining up or traveling, how far calibration has come, the seconds left
//! and what sort of place is ahead.
//!
//! The destination's name stays in this module. The overlay draws a planet, a station, a place on the ground, rocks or a
//! plain marker, so only that kind is sent.

use sc_telemetry_proto::v1::{QuantumTravelState, TelemetryStreamResponse, VehicleMasterMode};
use serde_json::{json, Value};

/// Compared frame to frame, so the overlay hears only changes: calibration in hundredths, time in whole seconds.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Quantum {
    /// "align" (calibrating toward a target, calibrated, or turning for the jump), "travel" or "" (neither).
    pub state: &'static str,
    /// Calibration toward the target, 0 to 100. 100 while traveling.
    pub calibration: u8,
    /// Seconds to arrival, rounded up, so a new number arrives just as that many seconds are left. None when the game
    /// doesn't say, which is also how it says that the travel ended early.
    pub eta: Option<u32>,
    /// "world", "station", "surface", "rocks" or "marker".
    pub kind: &'static str,
}

/// Longer than any trip in one system; a larger number is a value this build doesn't understand.
const MAX_ETA: f32 = 86_400.0;

/// Reads Quantum travel frame by frame.
///
/// The game says Aligning only once the pilot commits to the jump. While the drive calibrates before that, the state is
/// Idle and only the calibration moves (seen in AdobeWan's clip of 2026-12-27: the ship calibrated for seconds before
/// Aligning came). So Idle counts as lining up once calibration has risen: a number left over from the last jump, which
/// only stands still or falls, draws nothing.
#[derive(Debug, Default)]
pub struct Tracker {
    /// The lowest calibration of this Idle spell. None outside one.
    low: Option<u8>,
    /// Calibration belongs to a jump being lined up now.
    live: bool,
}

impl Tracker {
    pub fn read(&mut self, frame: &TelemetryStreamResponse) -> Quantum {
        let vehicle = frame.vehicle.as_ref().and_then(|v| v.state.as_ref());
        let Some((v, q)) = vehicle.and_then(|v| Some((v, v.quantum_travel.as_ref()?))) else { return self.rest() };
        let kind = kind_of(q.destination.as_ref().map(|d| d.display_name.as_str()));
        // A NaN casts to 0.
        let calibration = (q.calibration_ratio.clamp(0.0, 1.0) * 100.0).round() as u8;
        let align = Quantum { state: "align", calibration, eta: None, kind };
        match q.state() {
            QuantumTravelState::Aligning => {
                *self = Tracker { low: None, live: true };
                align
            }
            // Quantum is out of reach in the combat modes.
            QuantumTravelState::Idle if !v.master_mode.as_ref().is_some_and(|m| matches!(m.mode(), VehicleMasterMode::Scm | VehicleMasterMode::Stealth)) => {
                let low = self.low.map_or(calibration, |l| l.min(calibration));
                self.low = Some(low);
                self.live |= calibration > low;
                if self.live && calibration > 0 { align } else { Quantum::default() }
            }
            QuantumTravelState::Traveling => {
                self.rest();
                Quantum { state: "travel", calibration: 100, eta: q.eta_seconds.filter(|s| (0.0..MAX_ETA).contains(s)).map(|s| s.ceil() as u32), kind }
            }
            _ => self.rest(),
        }
    }

    fn rest(&mut self) -> Quantum {
        *self = Tracker::default();
        Quantum::default()
    }
}

impl Quantum {
    /// The message the overlay reads (protocol version 1).
    pub fn message(&self) -> Value {
        json!({ "t": "quantum", "s": self.state, "cal": f64::from(self.calibration) / 100.0, "eta": self.eta, "kind": self.kind })
    }
}

/// Every planet and moon of Stanton, Pyro and Nyx. There are few and they rarely change, unlike the places on them.
const WORLDS: [&str; 33] = [
    "Aberdeen", "Adir", "ArcCorp", "Arial", "Bloom", "Calliope", "Cellin", "Clio", "Crusader", "Daymar", "Delamar", "Euterpe", "Fairo", "Fuego", "Green",
    "Hurston", "Ignis", "Ita", "Lyria", "Magda", "Monox", "Nyx I", "Nyx II", "Nyx III", "Pyro I", "Pyro IV", "Pyro V", "Terminus", "Vatra", "Vuur", "Wala",
    "Yela", "microTech",
];
/// Stations whose names don't say so.
const STATIONS: [&str; 20] = [
    "Baijini Point", "Checkmate", "Covalex Shipping Hub Gundo", "Cry-Astro Service 042", "Distress Beacon", "Dudley & Daughters", "Endgame", "Everus Harbor",
    "Gaslight", "Grim HEX", "ICC Probe 126", "INS Jericho", "Levski", "Megumi Refueling", "Orbituary", "Patch City", "Port Tressler", "Rat's Nest",
    "Rod's Fuel 'N Supplies", "Security Post Kareah",
];
const STATION_STARTS: [&str; 4] = ["comm array", "pyam-farstat", "transit point", "r r "];
const ROCK_STARTS: [&str; 5] = ["rab-", "glaciem", "keeger", "pyam-exhang", "pyam-supvisr"];

/// What sort of place a destination is. The game gives only its name, so this goes by exclusion (AdobeWan, 2026-12-27:
/// don't manage thousands of names): the few worlds, stations and rocks are known, and any other named place is on the
/// ground. No name is a plain marker. English names; in another language most places read as "surface".
fn kind_of(name: Option<&str>) -> &'static str {
    let name = name.unwrap_or_default().trim();
    let low = name.to_lowercase();
    let word = |w: &str| low.split(|c: char| !c.is_alphanumeric()).any(|p| p == w);
    let starts = |list: &[&str]| list.iter().any(|s| low.starts_with(s));
    let is = |list: &[&str]| list.iter().any(|s| s.eq_ignore_ascii_case(name));
    if name.is_empty() || low.contains("jump point") || low.starts_with("om-") {
        "marker"
    } else if is(&WORLDS) {
        "world"
    } else if starts(&ROCK_STARTS) || word("cluster") {
        "rocks"
    } else if is(&STATIONS) || starts(&STATION_STARTS) || word("station") || word("gateway") || word("relay") {
        "station"
    } else {
        "surface"
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sc_telemetry_proto::v1::{LocationName, VehicleFrame, VehicleMasterModeState, VehicleQuantumTravel, VehicleState};

    fn frame(state: QuantumTravelState, cal: f32, eta: Option<f32>, dest: Option<&str>) -> TelemetryStreamResponse {
        let mut q = VehicleQuantumTravel { calibration_ratio: cal, eta_seconds: eta, ..VehicleQuantumTravel::default() };
        q.destination = dest.map(|n| LocationName { id: "SomeRecord".into(), display_name: n.into() });
        q.set_state(state);
        let v = VehicleState { quantum_travel: Some(q), ..VehicleState::default() };
        TelemetryStreamResponse { vehicle: Some(VehicleFrame { state: Some(v) }), ..TelemetryStreamResponse::default() }
    }

    fn read(state: QuantumTravelState, cal: f32, eta: Option<f32>, dest: Option<&str>) -> Quantum {
        Tracker::default().read(&frame(state, cal, eta, dest))
    }

    /// What one Tracker says over a run of frames: the calibration while lining up, "travel" as 101, nothing as None.
    fn run(frames: &[(QuantumTravelState, f32)]) -> Vec<Option<u8>> {
        let mut t = Tracker::default();
        frames.iter().map(|(s, c)| t.read(&frame(*s, *c, None, None))).map(|q| match q.state { "" => None, "travel" => Some(101), _ => Some(q.calibration) }).collect()
    }

    #[test]
    fn calibrating_before_the_pilot_commits_is_lining_up() {
        use QuantumTravelState as S;
        let trip = [(S::Idle, 0.0), (S::Idle, 0.2), (S::Idle, 0.6), (S::Idle, 0.5), (S::Idle, 1.0), (S::Idle, 1.0), (S::Aligning, 1.0), (S::Traveling, 1.0)];
        assert_eq!(run(&trip), [None, Some(20), Some(60), Some(50), Some(100), Some(100), Some(100), Some(101)]);
        assert_eq!(run(&[(S::Idle, 0.0), (S::Idle, 0.4), (S::Idle, 0.0)]), [None, Some(40), None], "the target is gone");
        assert_eq!(run(&[(S::Aligning, 1.0), (S::Idle, 1.0)]), [Some(100); 2], "the pilot called the jump off, still calibrated");
        assert_eq!(run(&[(S::Idle, 0.5), (S::Idle, 0.6)]), [None, Some(60)], "Link started halfway");
    }

    #[test]
    fn calibration_left_over_from_the_last_jump_draws_nothing() {
        use QuantumTravelState as S;
        for before in [S::Traveling, S::Cooldown, S::Off] {
            let got = run(&[(S::Idle, 0.0), (S::Idle, 1.0), (before, 1.0), (S::Idle, 1.0), (S::Idle, 1.0), (S::Idle, 0.5), (S::Idle, 0.0), (S::Idle, 0.1)]);
            assert_eq!(got[3..], [None, None, None, None, Some(10)], "{before:?}");
        }
    }

    #[test]
    fn combat_modes_have_no_calibration() {
        let at = |mode, cal| {
            let mut f = frame(QuantumTravelState::Idle, cal, None, None);
            let mut m = VehicleMasterModeState::default();
            m.set_mode(mode);
            f.vehicle.as_mut().unwrap().state.as_mut().unwrap().master_mode = Some(m);
            f
        };
        for (mode, shown) in [(VehicleMasterMode::Navigation, "align"), (VehicleMasterMode::Unspecified, "align"), (VehicleMasterMode::Scm, ""), (VehicleMasterMode::Stealth, "")] {
            let mut t = Tracker::default();
            t.read(&at(mode, 0.0));
            assert_eq!(t.read(&at(mode, 0.5)).state, shown, "{mode:?}");
        }
    }

    #[test]
    fn lining_up_then_traveling() {
        use QuantumTravelState as S;
        assert_eq!(read(S::Aligning, 0.424, None, Some("Yela")), Quantum { state: "align", calibration: 42, eta: None, kind: "world" });
        assert_eq!(read(S::Traveling, 0.0, Some(154.2), Some("Yela")), Quantum { state: "travel", calibration: 100, eta: Some(155), kind: "world" });
        for s in [S::Unspecified, S::Off, S::Idle, S::Cooldown] {
            assert_eq!(read(s, 1.0, Some(3.0), Some("Yela")), Quantum::default(), "{s:?}");
        }
        assert_eq!(Tracker::default().read(&TelemetryStreamResponse::default()), Quantum::default(), "no vehicle");
    }

    #[test]
    fn odd_numbers_are_not_passed_on() {
        use QuantumTravelState as S;
        assert_eq!([f32::NAN, -1.0, 7.0].map(|c| read(S::Aligning, c, None, None).calibration), [0, 0, 100]);
        assert_eq!([f32::NAN, f32::INFINITY, -2.0].map(|e| read(S::Traveling, 1.0, Some(e), None).eta), [None; 3]);
        assert_eq!(read(S::Traveling, 1.0, None, None).eta, None);
    }

    #[test]
    fn the_destination_is_sent_as_a_kind_never_by_name() {
        let m = read(QuantumTravelState::Traveling, 1.0, Some(9.0), Some("Port Tressler")).message();
        assert!(!m.to_string().contains("Tressler") && !m.to_string().contains("SomeRecord"), "{m}");
        assert_eq!(m, json!({ "t": "quantum", "s": "travel", "cal": 1.0, "eta": 9, "kind": "station" }));
    }

    #[test]
    fn kinds_of_places() {
        for (name, kind) in [
            ("microTech", "world"), ("Nyx I", "world"), ("Port Tressler", "station"), ("HUR-L1 Green Glade Station", "station"), ("Pyro Gateway", "station"),
            ("Comm Array ST1-02", "station"), ("R R P1 L4", "station"), ("Rayari Cantwell Research Outpost", "surface"), ("Lorville", "surface"),
            ("Glaciem 001", "rocks"), ("Transit Point Glaciem Alpha", "station"), ("Cluster BGR-560", "rocks"), ("RAB-ALPHA", "rocks"),
            ("Stanton - Pyro Jump Point", "marker"), ("OM-3", "marker"), ("", "marker"),
        ] {
            assert_eq!(kind_of(Some(name)), kind, "{name}");
        }
        assert_eq!(kind_of(None), "marker");
    }
}
