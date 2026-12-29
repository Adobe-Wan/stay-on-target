//! Speed wall flight recorder: writes one test flight to a CSV file, to check the speed wall rule against the real game.
//! A development tool, not part of any download. It reads the game's telemetry (`TelemetryStream` only, as Link does),
//! the sticks and nine flight keys, and saves them beside itself. It sends nothing anywhere.
//!     cargo build --release --example flight_recorder --target x86_64-pc-windows-gnu
//!     flight_recorder [--game 127.0.0.1:<port>] [--seconds <n>]      (the mock game: see mock_game.rs)
//! What is saved: the ship's class name, its flight instruments and settings, force feedback, shield, hull and the HIT light,
//! the pilot's heart rate and oxygen (for blackout tests), stick positions, those keys and the flight bindings. Never the pilot's name, location, money or anything else a frame carries.
use std::fs::File;
use std::io::{BufWriter, Write};
use std::sync::mpsc;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use sc_telemetry_client::{connect, service_client, Passphrase};
use sc_telemetry_proto::v1::{Availability, FeedbackAxes, TelemetryStreamRequest, TelemetryStreamResponse, VehicleMasterMode};
use stay_on_target_link::{bindings::Watcher, passphrase, GAME_ADDR};

const HELP: &str = "\
Stay On Target: speed wall flight recorder

1. In Star Citizen, sit in the pilot seat, in open space with nothing in front of you. Arena Commander Free Flight is fine.
2. Fly this list. Hold each direction until the speed stops rising, then 2 more seconds, then let go and stop.
      With boost:     forward, right, up, back, left, down
      Without boost:  forward, right, up, back, left, down
3. Then fly any way you like for a minute, with some turning.
4. Come back here and press Enter. Send the CSV file it names.
";

/// Every column after the time, in order. `row` fills them.
const COLUMNS: &str = "ms,seq,game_ms,ship,mode,landed,speed,g,g_max,vsi,air,boost,boost_out,boost_left,coupled,limiter,gsafe,esp,\
lin_x_res,lin_y_res,lin_z_res,lin_x_damp,lin_y_damp,lin_z_damp,ang_x_res,ang_y_res,ang_z_res,ang_x_damp,ang_y_damp,ang_z_damp,shaker,\
heart_rate,oxygen,shield,health,hit_light";

fn on(a: Option<&Availability>) -> &'static str {
    match a { Some(a) if a.active => "1", Some(_) => "0", None => "" }
}

fn axes(f: Option<&FeedbackAxes>) -> String {
    let all = f.map(|f| [&f.x, &f.y, &f.z]);
    let get = |i: usize, damp: bool| all.and_then(|a| a[i].as_ref()).map(|v| if damp { v.damping } else { v.resistance }.to_string()).unwrap_or_default();
    [get(0, false), get(1, false), get(2, false), get(0, true), get(1, true), get(2, true)].join(",")
}

/// One frame as a CSV row (without the time), or None when the pilot isn't at a ship's controls. Empty = the game didn't say.
fn row(f: &TelemetryStreamResponse) -> Option<String> {
    let v = f.vehicle.as_ref()?.state.as_ref()?;
    let flight = v.flight.as_ref()?;
    let i = flight.instruments.as_ref()?;
    let s = flight.settings.as_ref();
    let h = f.header.as_ref();
    let mode = match v.master_mode.as_ref().map(|m| m.mode()) {
        Some(VehicleMasterMode::Scm) => "scm",
        Some(VehicleMasterMode::Navigation) => "nav",
        Some(VehicleMasterMode::Stealth) => "stealth",
        _ => "",
    };
    let ship: String = v.class_name.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '_').take(80).collect();
    let (g, g_max) = i.g_meter.as_ref().map(|g| (g.current.to_string(), g.max.to_string())).unwrap_or_default();
    let (boost, out, left) = i.boost.as_ref().map(|b| (u8::from(b.engaged).to_string(), b.output.to_string(), b.reserves.to_string())).unwrap_or_default();
    let landed = flight.state.as_ref().map(|s| u8::from(s.is_landed).to_string()).unwrap_or_default();
    let ff = f.force_feedback.as_ref();
    let vitals = f.actor.as_ref().and_then(|a| a.vitals.as_ref());
    Some([
        h.map(|h| h.sequence.to_string()).unwrap_or_default(),
        h.map(|h| h.game_time_unix_ms.to_string()).unwrap_or_default(),
        ship, mode.into(), landed, i.speed.to_string(), g, g_max, i.vertical_speed_indicator.to_string(), i.atmospheric_density.to_string(), boost, out, left,
        on(s.and_then(|s| s.ifcs_coupled.as_ref())).into(),
        on(s.and_then(|s| s.ifcs_speed_limiter.as_ref())).into(),
        on(s.and_then(|s| s.ifcs_g_safe.as_ref())).into(),
        on(s.and_then(|s| s.ifcs_esp.as_ref())).into(),
        axes(ff.and_then(|f| f.linear.as_ref())),
        axes(ff.and_then(|f| f.angular.as_ref())),
        ff.map(|f| f.stick_shaker.to_string()).unwrap_or_default(),
        vitals.map(|v| v.heart_rate.to_string()).unwrap_or_default(),
        vitals.and_then(|v| v.oxygen.as_ref()).map(|o| o.current.to_string()).unwrap_or_default(),
        v.shields.as_ref().map(|s| s.level.to_string()).unwrap_or_default(),
        v.health.map(|h| h.to_string()).unwrap_or_default(),
        v.annunciators.as_ref().map(|l| l.hit.to_string()).unwrap_or_default(),
    ].join(","))
}

/// The sticks and flight keys, read when a frame arrives. The game's telemetry has no pilot input.
#[cfg(windows)]
mod input {
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
    const KEYS: [(&str, i32); 9] = [("key_w", 0x57), ("key_s", 0x53), ("key_a", 0x41), ("key_d", 0x44), ("key_space", 0x20), ("key_lctrl", 0xA2), ("key_lshift", 0xA0), ("key_x", 0x58), ("key_c", 0x43)];
    const RETURN_ALL: u32 = 0xFF;

    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    struct JoyInfoEx { size: u32, flags: u32, axes: [u32; 6], buttons: u32, button_number: u32, pov: u32, reserved: [u32; 2] }
    #[repr(C)]
    struct JoyCapsW { mid: u16, pid: u16, name: [u16; 32], rest: [u8; 660] }   // JOYCAPSW is 728 bytes
    #[link(name = "winmm")]
    unsafe extern "system" {
        fn joyGetNumDevs() -> u32;
        fn joyGetPosEx(id: u32, info: *mut JoyInfoEx) -> u32;
        fn joyGetDevCapsW(id: usize, caps: *mut JoyCapsW, size: u32) -> u32;
    }

    fn read(id: u32) -> Option<JoyInfoEx> {
        let mut i = JoyInfoEx { size: size_of::<JoyInfoEx>() as u32, flags: RETURN_ALL, ..Default::default() };
        (unsafe { joyGetPosEx(id, &mut i) } == 0).then_some(i)
    }

    pub struct Input { sticks: Vec<u32> }
    impl Input {
        pub fn new() -> Input {
            Input { sticks: (0..unsafe { joyGetNumDevs() }.min(16)).filter(|id| read(*id).is_some()).collect() }
        }
        /// Each stick's Windows number and its maker and product ids.
        pub fn notes(&self) -> Vec<String> {
            self.sticks.iter().map(|id| {
                let mut c: JoyCapsW = unsafe { std::mem::zeroed() };
                unsafe { joyGetDevCapsW(*id as usize, &mut c, size_of::<JoyCapsW>() as u32) };
                format!("stick joy{id}: {:04x}:{:04x}", c.mid, c.pid)
            }).collect()
        }
        pub fn columns(&self) -> String {
            let mut out: Vec<String> = KEYS.iter().map(|(n, _)| (*n).into()).collect();
            for id in &self.sticks {
                out.extend(["x", "y", "z", "r", "u", "v", "buttons", "pov"].iter().map(|a| format!("joy{id}_{a}")));
            }
            out.join(",")
        }
        pub fn row(&self) -> String {
            let mut out: Vec<String> = KEYS.iter().map(|(_, vk)| u8::from(unsafe { GetAsyncKeyState(*vk) } as u16 & 0x8000 != 0).to_string()).collect();
            for id in &self.sticks {
                match read(*id) {
                    Some(i) => { out.extend(i.axes.iter().map(u32::to_string)); out.push(i.buttons.to_string()); out.push(i.pov.to_string()); }
                    None => out.extend(std::iter::repeat_n(String::new(), 8)),   // unplugged
                }
            }
            out.join(",")
        }
    }
    const _: () = assert!(size_of::<JoyCapsW>() == 728 && size_of::<JoyInfoEx>() == 52);
}
#[cfg(not(windows))]
mod input {
    pub struct Input;
    impl Input {
        pub fn new() -> Input { Input }
        pub fn notes(&self) -> Vec<String> { vec!["no sticks: not Windows".into()] }
        pub fn columns(&self) -> String { "key_w".into() }
        pub fn row(&self) -> String { "0".into() }
    }
}

const REFUSED: &str = "Star Citizen refused the passphrase. Regenerate it in the game's options, then open the recorder again.";
fn refused(c: tonic::Code) -> bool {
    matches!(c, tonic::Code::Unauthenticated | tonic::Code::PermissionDenied)
}

fn ask_passphrase(lines: &mpsc::Receiver<String>) -> Option<Passphrase> {
    println!("I couldn't find the telemetry passphrase. In Star Citizen, copy it from Options > Comms, FOIP, VR & Head Tracking >\nGame Telemetry Passphrase, paste it here and press Enter:");
    Passphrase::parse(lines.recv().ok()?.trim()).ok().flatten()
}

/// Records until Enter (or `seconds`), into a new file in `dir`. Returns the file.
async fn record(game: &str, seconds: Option<u64>, pass: Option<Passphrase>, dir: &std::path::Path) -> Result<std::path::PathBuf, String> {
    println!("{HELP}");
    let (tx, lines) = mpsc::channel();
    std::thread::spawn(move || {
        for l in std::io::stdin().lines().map_while(Result::ok) {
            if tx.send(l).is_err() { return; }
        }
    });
    let pass = pass.or_else(|| ask_passphrase(&lines)).ok_or("That isn't a telemetry passphrase. Open the recorder again to try once more.")?;
    let input = input::Input::new();

    let stamp = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    let path = dir.join(format!("Speed-Wall-Flight-{stamp}.csv"));
    let mut out = BufWriter::new(File::create(&path).map_err(|e| format!("I can't write in this folder ({e}). Move the recorder to your Desktop and open it again."))?);
    let bindings = Watcher::of_the_game().check().map(|b| b.to_string()).unwrap_or_default();
    let mut head = vec!["speed wall flight recorder 2".to_owned(), format!("bindings {bindings}")];
    head.extend(input.notes());
    let head: String = head.iter().map(|l| format!("# {l}\n")).collect();
    write!(out, "{head}{COLUMNS},{}\n", input.columns()).map_err(|e| e.to_string())?;

    println!("Waiting for Star Citizen...");
    let start = Instant::now();
    let (mut rows, mut told) = (0u64, false);
    let done = || lines.try_recv().is_ok() || seconds.is_some_and(|s| start.elapsed().as_secs() >= s);
    'game: while !done() {
        let stream = match connect(game, Some(&pass)).await {
            Ok(link) => service_client(&link).telemetry_stream(TelemetryStreamRequest {}).await.map_err(|s| Some(s.code())),
            Err(_) => Err(None),
        };
        let mut stream = match stream {
            Ok(s) => s.into_inner(),
            Err(code) => {
                if code.is_some_and(refused) { return Err(REFUSED.into()); }
                tokio::time::sleep(Duration::from_secs(2)).await;
                continue;
            }
        };
        println!("Connected. Recording whenever you are at a ship's controls.");
        loop {
            if done() { break 'game; }
            match tokio::time::timeout(Duration::from_millis(500), stream.message()).await {
                Ok(Ok(Some(f))) => if let Some(r) = row(&f) {
                    writeln!(out, "{},{r},{}", start.elapsed().as_millis(), input.row()).map_err(|e| e.to_string())?;
                    rows += 1;
                    if !told { println!("Recording. Go fly the list, then come back and press Enter."); told = true; }
                    if rows % 20 == 0 { out.flush().map_err(|e| e.to_string())?; }   // a crash loses a second at most
                },
                Err(_) => {}   // quiet: the main menu
                Ok(Err(s)) if refused(s.code()) => return Err(REFUSED.into()),
                Ok(_) => { println!("Star Citizen closed the connection. Trying again..."); break; }
            }
        }
    }
    out.flush().map_err(|e| e.to_string())?;
    if rows == 0 { println!("\nNothing was recorded: I never saw you at a ship's controls."); }
    else { println!("\nSaved {rows} readings to\n{}", path.display()); }
    Ok(path)
}

#[tokio::main(flavor = "current_thread")]
async fn main() {
    let args: Vec<String> = std::env::args().collect();
    let after = |k: &str| args.iter().position(|a| a == k).and_then(|i| args.get(i + 1)).cloned();
    let seconds = after("--seconds").and_then(|s| s.parse().ok());
    let dir = std::env::current_exe().ok().and_then(|e| e.parent().map(|p| p.to_path_buf())).unwrap_or_default();
    if let Err(e) = record(&after("--game").unwrap_or(GAME_ADDR.into()), seconds, passphrase::lookup(), &dir).await { println!("\n{e}"); }
    if seconds.is_none() {   // double-clicked: keep the window open so the file's name can be read
        println!("\nClose this window when you are done.");
        std::thread::sleep(Duration::from_secs(600));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sc_telemetry_proto::v1::*;

    fn frame() -> TelemetryStreamResponse {
        let state = VehicleState { class_name: "AEGS_Gladius,x".into(), name: "Secret Ship Name".into(), health: Some(0.5),
            shields: Some(VehicleShields { level: 0.75, faces: vec![] }), flight: Some(VehicleFlight {
            instruments: Some(VehicleFlightInstruments { speed: 504.0, g_meter: Some(Gauge { current: 1.2, max: 21.0 }), ..Default::default() }), ..Default::default() }), ..Default::default() };
        let mut f = TelemetryStreamResponse { vehicle: Some(VehicleFrame { state: Some(state) }), ..Default::default() };
        f.actor = Some(ActorFrame { state: Some(ActorState { player_name: "SomePilot".into(), ..Default::default() }),
            vitals: Some(ActorVitals { heart_rate: 142.0, oxygen: Some(Gauge { current: 0.9, max: 1.0 }), ..Default::default() }), ..Default::default() });
        f
    }

    #[test]
    fn a_row_has_every_column_and_no_name() {
        let f = frame();
        let r = row(&f).unwrap();
        assert_eq!(r.split(',').count() + 1, COLUMNS.split(',').count(), "{r}");
        assert!(r.contains("AEGS_Gladiusx,") && r.contains(",504,1.2,21,"), "{r}");
        assert!(r.ends_with(",142,0.9,0.75,0.5,"), "heart rate, oxygen, shield, hull, then no HIT light reading: {r}");
        assert!(!r.contains("Secret") && !r.contains("SomePilot"));
        assert_eq!(row(&TelemetryStreamResponse::default()), None);
    }

    #[tokio::test]
    async fn a_flight_ends_up_in_the_file() {
        let game = sc_telemetry_mock::MockServer::builder().frames(vec![frame(); 200]).interval(Duration::from_millis(20)).passphrase("mock").start().await;
        let dir = std::env::temp_dir().join(format!("sot-recorder-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let pass = |p: &str| Passphrase::parse(p).unwrap();
        let addr = game.addr().to_string();
        let file = record(&addr, Some(2), pass("mock"), &dir).await.unwrap();
        let text = std::fs::read_to_string(&file).unwrap();
        let mut lines = text.lines().filter(|l| !l.starts_with('#'));
        let columns = lines.next().unwrap().split(',').count();
        let rows: Vec<_> = lines.collect();
        assert!(rows.len() > 20 && rows.iter().all(|r| r.split(',').count() == columns), "{text}");
        assert!(record(&addr, Some(2), pass("wrong"), &dir).await.unwrap_err().contains("refused"));
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
