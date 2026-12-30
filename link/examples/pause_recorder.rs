//! Pause menu recorder: shows what the game's telemetry says while the pause menu opens and closes, and saves each change
//! to a CSV file, to find out why the overlay stays visible there.
//! A development tool, not part of any download. It reads the game's telemetry (`TelemetryStream` only, as Link does) and
//! sends nothing anywhere.
//!     cargo build --release --example pause_recorder --target x86_64-pc-windows-gnu
//!     pause_recorder [--game 127.0.0.1:<port>] [--seconds <n>]      (the mock game: see mock_game.rs)
//! What is saved: the game's state and pause menu flag, whether new frames still arrive, the seat, what Link would tell
//! the overlay, and whether the game is in front with the mouse pointer showing. Never the pilot's name, ship, location or money.
use std::fs::File;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::mpsc;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use sc_telemetry_client::{connect, service_client, Passphrase};
use sc_telemetry_proto::v1::{TelemetryStreamRequest, TelemetryStreamResponse};
use stay_on_target_link::{front, passphrase, seat::Seat, GAME_ADDR};

const HELP: &str = "\
Stay On Target: pause menu recorder

1. Sit in the pilot seat in Star Citizen.
2. Open the pause menu (Esc) and wait 10 seconds.
3. Close it and wait 5 seconds.
4. Come back here and press Enter. It names a CSV file to send back.
";
const COLUMNS: &str = "ms,arriving,numbered,state,menu_open,locomotion,role,vehicle,link_says,game_in_front,pointer";
/// No new frame for this long counts as stopped. The game sends 20 a second.
const STILL: Duration = Duration::from_millis(500);

#[cfg(windows)]
fn pointer() -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetCursorInfo, CURSORINFO, CURSOR_SHOWING};
    let mut c: CURSORINFO = unsafe { std::mem::zeroed() };
    c.cbSize = std::mem::size_of::<CURSORINFO>() as u32;
    unsafe { GetCursorInfo(&mut c) != 0 && c.flags & CURSOR_SHOWING != 0 }
}
#[cfg(not(windows))]
fn pointer() -> bool {
    false
}

/// One row, without its time. `arriving`: "new" frames, the "same" frame again (its number holds still), or "none".
fn row(f: Option<&TelemetryStreamResponse>, arriving: &str) -> String {
    let here = format!("{},{}", u8::from(front::game_in_front()), u8::from(pointer()));
    let Some(f) = f else { return format!("{arriving},,,,,,,,{here}") };
    let game = f.game.as_ref();
    let actor = f.actor.as_ref().and_then(|a| a.state.as_ref());
    format!("{arriving},{},{},{},{},{},{},{},{here}",
        u8::from(f.header.is_some()),
        game.map(|g| format!("{:?}", g.state())).unwrap_or_default(),
        game.map(|g| u8::from(g.menu_open).to_string()).unwrap_or_default(),
        actor.map(|a| format!("{:?}", a.locomotion())).unwrap_or_default(),
        actor.map(|a| format!("{:?}", a.crew_role())).unwrap_or_default(),
        u8::from(f.vehicle.is_some()),
        Seat::from_frame(f).state)
}

/// Records every change until Enter (or `seconds`) into a new file in `dir`. Returns the file.
async fn record(game: &str, seconds: Option<u64>, pass: Option<Passphrase>, dir: &Path) -> Result<PathBuf, String> {
    println!("{HELP}");
    let (tx, lines) = mpsc::channel();
    std::thread::spawn(move || for l in std::io::stdin().lines().map_while(Result::ok) { if tx.send(l).is_err() { return; } });
    let pass = match pass {
        Some(p) => p,
        None => {
            println!("I couldn't find the telemetry passphrase. In Star Citizen, copy it from Options > Comms, FOIP, VR & Head Tracking >\nGame Telemetry Passphrase, paste it here and press Enter:");
            lines.recv().ok().and_then(|l| Passphrase::parse(l.trim()).ok().flatten()).ok_or("That isn't a telemetry passphrase. Open the recorder again to try once more.")?
        }
    };
    let stamp = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    let path = dir.join(format!("Pause-Menu-Test-{stamp}.csv"));
    let mut out = File::create(&path).map_err(|e| format!("I can't write in this folder ({e}). Move the recorder to your Desktop and open it again."))?;
    writeln!(out, "# pause menu recorder 1\n{COLUMNS}").map_err(|e| e.to_string())?;
    let start = Instant::now();
    let mut last = String::new();
    let mut note = |r: String| -> Result<(), String> {
        if r != last {
            println!("{:6.1}s  {r}", start.elapsed().as_secs_f32());
            writeln!(out, "{},{r}", start.elapsed().as_millis()).map_err(|e| e.to_string())?;
            last = r;
        }
        Ok(())
    };
    let done = || lines.try_recv().is_ok() || seconds.is_some_and(|s| start.elapsed().as_secs() >= s);
    println!("Waiting for Star Citizen...\n         {COLUMNS}");
    'game: while !done() {
        let stream = match connect(game, Some(&pass)).await {
            Ok(link) => service_client(&link).telemetry_stream(TelemetryStreamRequest {}).await.map_err(|s| Some(s.code())),
            Err(_) => Err(None),
        };
        let mut stream = match stream {
            Ok(s) => s.into_inner(),
            Err(Some(tonic::Code::Unauthenticated | tonic::Code::PermissionDenied)) => return Err("Star Citizen refused the passphrase. Open the recorder again and paste it from the game's options.".into()),
            Err(_) => { note(row(None, "closed"))?; tokio::time::sleep(Duration::from_secs(1)).await; continue; }
        };
        let mut number = (None, Instant::now());
        loop {
            if done() { break 'game; }
            match tokio::time::timeout(STILL, stream.message()).await {
                Ok(Ok(Some(f))) => {
                    let n = f.header.as_ref().map(|h| h.sequence);
                    if n.is_none() || n != number.0 { number = (n, Instant::now()); }
                    note(row(Some(&f), if number.1.elapsed() >= STILL { "same" } else { "new" }))?;
                }
                Err(_) => note(row(None, "none"))?,
                Ok(_) => { note(row(None, "ended"))?; break; }
            }
        }
    }
    println!("\nSaved to\n{}", path.display());
    Ok(path)
}

#[tokio::main(flavor = "current_thread")]
async fn main() {
    let args: Vec<String> = std::env::args().collect();
    let after = |k: &str| args.iter().position(|a| a == k).and_then(|i| args.get(i + 1)).cloned();
    let seconds = after("--seconds").and_then(|s| s.parse().ok());
    let dir = std::env::current_exe().ok().and_then(|e| e.parent().map(Path::to_path_buf)).unwrap_or_default();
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

    #[tokio::test]
    async fn the_menu_and_a_frozen_stream_are_told_apart() {
        let frame = |sequence, menu_open| {
            let mut g = GameFrame { menu_open, ..GameFrame::default() };
            g.set_state(GameState::InGame);
            let mut st = ActorState { player_name: "SomePilot".into(), ..ActorState::default() };
            st.set_locomotion(ActorLocomotionState::Seated);
            TelemetryStreamResponse { header: Some(FrameHeader { sequence, ..FrameHeader::default() }), game: Some(g), actor: Some(ActorFrame { state: Some(st), ..ActorFrame::default() }), ..TelemetryStreamResponse::default() }
        };
        let frames: Vec<_> = (1..20).map(|i| frame(i, false)).chain((20..40).map(|i| frame(i, true))).chain(std::iter::repeat_n(frame(40, false), 300)).collect();
        let game = sc_telemetry_mock::MockServer::builder().frames(frames).interval(Duration::from_millis(20)).passphrase("mock").start().await;
        let dir = std::env::temp_dir().join(format!("sot-pause-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let text = std::fs::read_to_string(record(&game.addr().to_string(), Some(3), Passphrase::parse("mock").unwrap(), &dir).await.unwrap()).unwrap();
        std::fs::remove_dir_all(&dir).unwrap();
        let rows: Vec<Vec<&str>> = text.lines().skip(2).map(|l| l.split(',').collect()).collect();
        assert!(rows.iter().all(|r| r.len() == COLUMNS.split(',').count()) && !text.contains("SomePilot"), "{text}");
        let told: Vec<_> = rows.iter().map(|r| (r[1], r[4], r[8])).collect();
        assert_eq!(told, [("new", "0", "seated"), ("new", "1", "menu"), ("new", "0", "seated"), ("same", "0", "seated")], "{text}");
    }
}
