//! What the overlay is told about Quantum travel: lining up or traveling, how far calibration has come, the seconds left
//! and what sort of place is ahead.
//!
//! The destination's name stays in this module. The overlay draws a planet, a station, a place on the ground, rocks or a
//! plain marker, so only that kind is sent.

use sc_telemetry_proto::v1::{QuantumTravelState, TelemetryStreamResponse};
use serde_json::{json, Value};

/// Compared frame to frame, so the overlay hears only changes: calibration in hundredths, time in whole seconds.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Quantum {
    /// "align" (spooling and calibrating toward a target), "travel" or "" (neither).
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

impl Quantum {
    /// Reads Quantum travel out of one frame.
    pub fn from_frame(frame: &TelemetryStreamResponse) -> Quantum {
        let vehicle = frame.vehicle.as_ref().and_then(|v| v.state.as_ref());
        let Some(q) = vehicle.and_then(|v| v.quantum_travel.as_ref()) else { return Quantum::default() };
        let kind = kind_of(q.destination.as_ref().map(|d| d.display_name.as_str()));
        match q.state() {
            // A NaN casts to 0.
            QuantumTravelState::Aligning => Quantum { state: "align", calibration: (q.calibration_ratio.clamp(0.0, 1.0) * 100.0).round() as u8, eta: None, kind },
            QuantumTravelState::Traveling => {
                Quantum { state: "travel", calibration: 100, eta: q.eta_seconds.filter(|s| (0.0..MAX_ETA).contains(s)).map(|s| s.ceil() as u32), kind }
            }
            _ => Quantum::default(),
        }
    }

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
    use sc_telemetry_proto::v1::{LocationName, VehicleFrame, VehicleQuantumTravel, VehicleState};

    fn read(state: QuantumTravelState, cal: f32, eta: Option<f32>, dest: Option<&str>) -> Quantum {
        let mut q = VehicleQuantumTravel { calibration_ratio: cal, eta_seconds: eta, ..VehicleQuantumTravel::default() };
        q.destination = dest.map(|n| LocationName { id: "SomeRecord".into(), display_name: n.into() });
        q.set_state(state);
        let v = VehicleState { quantum_travel: Some(q), ..VehicleState::default() };
        Quantum::from_frame(&TelemetryStreamResponse { vehicle: Some(VehicleFrame { state: Some(v) }), ..TelemetryStreamResponse::default() })
    }

    #[test]
    fn lining_up_then_traveling() {
        use QuantumTravelState as S;
        assert_eq!(read(S::Aligning, 0.424, None, Some("Yela")), Quantum { state: "align", calibration: 42, eta: None, kind: "world" });
        assert_eq!(read(S::Traveling, 0.0, Some(154.2), Some("Yela")), Quantum { state: "travel", calibration: 100, eta: Some(155), kind: "world" });
        for s in [S::Unspecified, S::Off, S::Idle, S::Cooldown] {
            assert_eq!(read(s, 1.0, Some(3.0), Some("Yela")), Quantum::default(), "{s:?}");
        }
        assert_eq!(Quantum::from_frame(&TelemetryStreamResponse::default()), Quantum::default(), "no vehicle");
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
