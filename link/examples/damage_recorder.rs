//! Hull and shield recorder: shows the game's raw shield and health numbers live and saves them to a CSV file, to check
//! them against the game before the Hull and Shield readout is built.
//! A development tool, not part of any download. It reads the game's telemetry (`TelemetryStream` only, as Link does) and
//! sends nothing anywhere.
//!     cargo build --release --example damage_recorder --target x86_64-pc-windows-gnu
//!     damage_recorder [--game 127.0.0.1:<port>] [--seconds <n>]      (the mock game: see mock_game.rs)
//! What is saved: the ship's class name, its shield, shield faces, health, master mode and the SHLD and HIT warning lights.
//! Never the pilot's name, location, money or anything else a frame carries.
use std::fs::File;
use std::io::{BufWriter, Write};
use std::sync::mpsc;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use sc_telemetry_client::{connect, service_client, Passphrase};
use sc_telemetry_proto::v1::{TelemetryStreamRequest, TelemetryStreamResponse, VehicleMasterMode};
use stay_on_target_link::{passphrase, GAME_ADDR};

const HELP: &str = "\
Stay On Target: hull and shield recorder

Leave this window where you can see it, sit in the pilot seat, and it lists the game's shield and hull numbers as they change.
Press Enter here when you are done. It names a CSV file to send back.
";

const COLUMNS: &str = "ms,ship,mode,shield,front,back,left,right,faces,health,shld_light,hit_light";

/// What the game said about the ship's condition. `None` = it didn't say, which is not the same as 0.
#[derive(Clone, PartialEq, Debug)]
struct Reading { ship: String, mode: &'static str, shield: Option<f32>, faces: Vec<f32>, health: Option<f32>, shld: i32, hit: i32 }

fn read(f: &TelemetryStreamResponse) -> Option<Reading> {
    let v = f.vehicle.as_ref()?.state.as_ref()?;
    let lights = v.annunciators.as_ref();
    Some(Reading {
        ship: v.class_name.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '_').take(80).collect(),
        mode: match v.master_mode.as_ref().map(|m| m.mode()) {
            Some(VehicleMasterMode::Scm) => "scm",
            Some(VehicleMasterMode::Navigation) => "nav",
            Some(VehicleMasterMode::Stealth) => "stealth",
            _ => "",
        },
        shield: v.shields.as_ref().map(|s| s.level),
        faces: v.shields.as_ref().map(|s| s.faces.clone()).unwrap_or_default(),
        health: v.health,
        shld: lights.map_or(0, |l| l.shld),
        hit: lights.map_or(0, |l| l.hit),
    })
}

/// The faces by side. One face is a bubble (no side) and two are front and back, so those columns stay empty.
fn sides(faces: &[f32]) -> [Option<f32>; 4] {
    match faces {
        [f, b] => [Some(*f), Some(*b), None, None],
        [f, b, l, r] => [Some(*f), Some(*b), Some(*l), Some(*r)],
        _ => [None; 4],
    }
}

impl Reading {
    fn row(&self) -> String {
        let n = |v: Option<f32>| v.map(|v| v.to_string()).unwrap_or_default();
        let [f, b, l, r] = sides(&self.faces).map(n);
        format!("{},{},{},{f},{b},{l},{r},{},{},{},{}", self.ship, self.mode, n(self.shield), self.faces.len(), n(self.health), self.shld, self.hit)
    }
    fn line(&self) -> String {
        let p = |v: Option<f32>| v.map_or("  none".into(), |v| format!("{:5.1}%", v * 100.0));
        let named: String = ["front", "back", "left", "right"].iter().zip(sides(&self.faces)).filter_map(|(n, v)| v.map(|v| format!("  {n} {}", p(Some(v))))).collect();
        format!("Hull {}   Shield {}   faces: {}{named}   {}  {}", p(self.health), p(self.shield), self.faces.len(), self.mode.to_uppercase(), self.ship)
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

/// Records every change until Enter (or `seconds`), into a new file in `dir`. Returns the file.
async fn record(game: &str, seconds: Option<u64>, pass: Option<Passphrase>, dir: &std::path::Path) -> Result<std::path::PathBuf, String> {
    println!("{HELP}");
    let (tx, lines) = mpsc::channel();
    std::thread::spawn(move || {
        for l in std::io::stdin().lines().map_while(Result::ok) {
            if tx.send(l).is_err() { return; }
        }
    });
    let pass = pass.or_else(|| ask_passphrase(&lines)).ok_or("That isn't a telemetry passphrase. Open the recorder again to try once more.")?;
    let stamp = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    let path = dir.join(format!("Hull-Shield-Test-{stamp}.csv"));
    let mut out = BufWriter::new(File::create(&path).map_err(|e| format!("I can't write in this folder ({e}). Move the recorder to your Desktop and open it again."))?);
    writeln!(out, "# hull and shield recorder 1\n{COLUMNS}").map_err(|e| e.to_string())?;

    println!("Waiting for Star Citizen...");
    let start = Instant::now();
    let (mut rows, mut last) = (0u64, None);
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
        println!("Connected. Numbers appear when you are at a ship's controls.");
        loop {
            if done() { break 'game; }
            match tokio::time::timeout(Duration::from_millis(500), stream.message()).await {
                Ok(Ok(Some(f))) => {
                    let now = read(&f);
                    if now == last { continue; }
                    if let Some(r) = &now {
                        writeln!(out, "{},{}", start.elapsed().as_millis(), r.row()).and_then(|()| out.flush()).map_err(|e| e.to_string())?;
                        rows += 1;
                        println!("{:6.1}s  {}", start.elapsed().as_secs_f32(), r.line());
                    }
                    last = now;
                }
                Err(_) => {}   // quiet: the main menu
                Ok(Err(s)) if refused(s.code()) => return Err(REFUSED.into()),
                Ok(_) => { println!("Star Citizen closed the connection. Trying again..."); break; }
            }
        }
    }
    if rows == 0 { println!("\nNothing was recorded: I never saw you at a ship's controls."); }
    else { println!("\nSaved {rows} changes to\n{}", path.display()); }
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

    fn frame(shields: Option<(f32, Vec<f32>)>, health: Option<f32>) -> TelemetryStreamResponse {
        let state = VehicleState { class_name: "AEGS_Gladius,x".into(), name: "Secret Ship Name".into(), health,
            shields: shields.map(|(level, faces)| VehicleShields { level, faces }), ..Default::default() };
        let mut f = TelemetryStreamResponse { vehicle: Some(VehicleFrame { state: Some(state) }), ..Default::default() };
        f.actor = Some(ActorFrame { state: Some(ActorState { player_name: "SomePilot".into(), ..Default::default() }), ..Default::default() });
        f
    }

    #[test]
    fn a_row_has_every_column_and_no_name() {
        for f in [frame(None, None), frame(Some((0.5, vec![0.5])), Some(1.0)), frame(Some((0.5, vec![0.4, 0.6])), None), frame(Some((0.5, vec![0.1, 0.2, 0.3, 0.4])), Some(0.7))] {
            let r = read(&f).unwrap();
            assert_eq!(r.row().split(',').count() + 1, COLUMNS.split(',').count(), "{}", r.row());
            assert!(!format!("{}{}", r.row(), r.line()).contains("Secret") && !r.row().contains("SomePilot"));
        }
        assert_eq!(read(&TelemetryStreamResponse::default()), None);
    }

    #[test]
    fn missing_is_not_zero() {
        let none = read(&frame(None, None)).unwrap();
        assert!(none.row().starts_with("AEGS_Gladiusx,,,,,,,0,,"), "{}", none.row());
        let zero = read(&frame(Some((0.0, vec![0.0])), Some(0.0))).unwrap();
        assert!(zero.row().starts_with("AEGS_Gladiusx,,0,,,,,1,0,"), "{}", zero.row());
        assert!(none.line().contains("none") && zero.line().contains("0.0%"));
    }

    #[tokio::test]
    async fn only_changes_end_up_in_the_file() {
        let mut frames = vec![frame(Some((1.0, vec![1.0])), Some(1.0)); 20];
        frames.extend(vec![frame(Some((0.5, vec![0.5])), Some(1.0)); 20]);
        frames.extend(vec![frame(Some((0.0, vec![0.0])), Some(0.9)); 200]);
        let game = sc_telemetry_mock::MockServer::builder().frames(frames).interval(Duration::from_millis(20)).passphrase("mock").start().await;
        let dir = std::env::temp_dir().join(format!("sot-damage-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let pass = |p: &str| Passphrase::parse(p).unwrap();
        let addr = game.addr().to_string();
        let text = std::fs::read_to_string(record(&addr, Some(3), pass("mock"), &dir).await.unwrap()).unwrap();
        let rows: Vec<_> = text.lines().skip(2).collect();
        assert_eq!(rows.len(), 3, "{text}");
        assert!(rows[2].contains(",0,,,,,1,0.9,"), "{text}");
        assert!(record(&addr, Some(2), pass("wrong"), &dir).await.unwrap_err().contains("refused"));
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
