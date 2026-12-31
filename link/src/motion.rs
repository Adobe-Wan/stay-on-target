//! What the overlay is told about how the ship moves, for the speed wall warning: its speed, its Gs, whether it is
//! boosting, its master mode and whether it flies coupled. Only while the pilot flies in space: landed, in an atmosphere, in Quantum or out of the pilot seat the
//! overlay hears once that there is nothing to say.

use sc_telemetry_proto::v1::{QuantumTravelState, TelemetryStreamResponse, VehicleState};
use serde_json::{json, Value};

use crate::condition::mode_name;
use crate::seat::Seat;

/// Compared frame to frame, so the overlay hears only changes: speed in tenths of a meter per second, Gs in hundredths.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Motion {
    /// The pilot flies in space, so the numbers mean something. False with every number at zero.
    pub flying: bool,
    pub speed: u32,
    pub g: u32,
    pub boost: bool,
    /// "scm", "nav", "stealth" or "" (the game didn't say). The overlay keeps quiet in NAV.
    pub mode: &'static str,
    /// Flying coupled: a part push then asks for a speed, so its Gs fading is no wall. None when the game didn't say.
    pub coupled: Option<bool>,
}

fn coupled(v: &VehicleState) -> Option<bool> {
    v.flight.as_ref()?.settings.as_ref()?.ifcs_coupled.as_ref().map(|c| c.active)
}

/// kg/m³. Thinner than this the ship flies as in space.
const THIN_AIR: f32 = 0.01;

impl Motion {
    pub fn from_frame(frame: &TelemetryStreamResponse) -> Motion {
        let seat = Seat::from_frame(frame);
        if seat.state != "seated" || seat.role != "pilot" || seat.landed {
            return Motion::default();
        }
        let Some(v) = frame.vehicle.as_ref().and_then(|v| v.state.as_ref()) else { return Motion::default() };
        let quantum = v.quantum_travel.as_ref().is_some_and(|q| q.state() == QuantumTravelState::Traveling);
        let Some(i) = v.flight.as_ref().and_then(|f| f.instruments.as_ref()) else { return Motion::default() };
        // Without a G meter there is no telling a wall.
        let Some(g) = i.g_meter.as_ref().map(|g| g.current.abs()) else { return Motion::default() };
        if quantum || i.atmospheric_density > THIN_AIR || !g.is_finite() || !i.speed.is_finite() {
            return Motion::default();
        }
        Motion { flying: true, speed: (i.speed.abs() * 10.0).round() as u32, g: (g * 100.0).round() as u32, boost: seat.boost, mode: mode_name(v), coupled: coupled(v) }
    }

    /// The message the overlay reads (protocol version 1).
    pub fn message(&self) -> Value {
        json!({ "t": "motion", "fly": self.flying, "v": f64::from(self.speed) / 10.0, "g": f64::from(self.g) / 100.0, "boost": self.boost, "mode": self.mode, "coupled": self.coupled })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sc_telemetry_proto::v1::*;

    fn frame(role: ActorCrewRole, speed: f32, g: Option<f32>, change: impl Fn(&mut VehicleState)) -> TelemetryStreamResponse {
        let mut st = ActorState::default();
        st.set_locomotion(ActorLocomotionState::Seated);
        st.set_crew_role(role);
        let instruments = VehicleFlightInstruments { speed, g_meter: g.map(|current| Gauge { current, ..Gauge::default() }), boost: Some(VehicleThrusterBoost { engaged: true, ..VehicleThrusterBoost::default() }), ..VehicleFlightInstruments::default() };
        let mut v = VehicleState { flight: Some(VehicleFlight { state: Some(VehicleFlightState::default()), instruments: Some(instruments), ..VehicleFlight::default() }), ..VehicleState::default() };
        change(&mut v);
        TelemetryStreamResponse { actor: Some(ActorFrame { state: Some(st), ..ActorFrame::default() }), vehicle: Some(VehicleFrame { state: Some(v) }), ..TelemetryStreamResponse::default() }
    }

    #[test]
    fn a_pilot_in_space_gets_speed_gs_and_boost() {
        let m = Motion::from_frame(&frame(ActorCrewRole::Pilot, 523.44, Some(-1.254), |_| {}));
        assert_eq!(m.message(), json!({ "t": "motion", "fly": true, "v": 523.4, "g": 1.25, "boost": true, "mode": "", "coupled": null }));
    }

    #[test]
    fn it_says_whether_the_ship_flies_coupled() {
        let fly = |active| Motion::from_frame(&frame(ActorCrewRole::Pilot, 100.0, Some(1.0), |v| {
            v.flight.as_mut().unwrap().settings = Some(VehicleFlightSettings { ifcs_coupled: Some(Availability { enabled: true, active }), ..VehicleFlightSettings::default() });
        }));
        assert_eq!((fly(true).coupled, fly(false).coupled), (Some(true), Some(false)));
    }

    #[test]
    fn it_says_when_the_ship_is_in_nav() {
        let m = Motion::from_frame(&frame(ActorCrewRole::Pilot, 900.0, Some(0.0), |v| {
            let mut mode = VehicleMasterModeState::default();
            mode.set_mode(VehicleMasterMode::Navigation);
            v.master_mode = Some(mode);
        }));
        assert_eq!((m.flying, m.mode), (true, "nav"));
    }

    #[test]
    fn nothing_is_said_when_the_numbers_would_not_mean_a_wall() {
        let instruments = |v: &mut VehicleState, f: &dyn Fn(&mut VehicleFlightInstruments)| f(v.flight.as_mut().unwrap().instruments.as_mut().unwrap());
        let none = Motion::default();
        assert_eq!(Motion::from_frame(&frame(ActorCrewRole::Gunner, 200.0, Some(3.0), |_| {})), none, "not flying it");
        assert_eq!(Motion::from_frame(&frame(ActorCrewRole::Pilot, 200.0, None, |_| {})), none, "no G meter");
        assert_eq!(Motion::from_frame(&frame(ActorCrewRole::Pilot, f32::NAN, Some(3.0), |_| {})), none);
        assert_eq!(Motion::from_frame(&frame(ActorCrewRole::Pilot, 200.0, Some(3.0), |v| instruments(v, &|i| i.atmospheric_density = 0.4))), none, "in an atmosphere");
        assert_eq!(Motion::from_frame(&frame(ActorCrewRole::Pilot, 0.0, Some(0.0), |v| v.flight.as_mut().unwrap().state = Some(VehicleFlightState { is_landed: true, ..VehicleFlightState::default() }))), none, "landed");
        assert_eq!(Motion::from_frame(&frame(ActorCrewRole::Pilot, 9e7, Some(0.0), |v| {
            let mut q = VehicleQuantumTravel::default();
            q.set_state(QuantumTravelState::Traveling);
            v.quantum_travel = Some(q);
        })), none, "in Quantum");
        assert_eq!(Motion::from_frame(&TelemetryStreamResponse::default()), none);
    }
}
