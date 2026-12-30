//! Stay On Target Link: tells the Stay On Target overlay which Star Citizen ship and seat the pilot is in.
//!
//! - Reads the game's own telemetry (`TelemetryStream` only; it never triggers a game action) on 127.0.0.1:2942.
//! - Keeps only the ship, the seat and whether the ship is landed or boosting ([`seat::Seat`]), and for an overlay that
//!   asks, its Quantum travel ([`quantum::Quantum`], never the destination's name), its speed and Gs
//!   ([`motion::Motion`]) and its shield and hull ([`condition::Condition`]). It serves them on a WebSocket on this PC
//!   only (127.0.0.1 and ::1, port 2943). Pages from websites are refused: a page opened in a browser must say the key in
//!   [`page_key`].
//! - For an overlay that asks, looks at a strip of the game's screen to say whether the mobiGlas is open ([`mobiglas`]).
//! - For an overlay that asks, reads which way the pilot's head points ([`head`]) and what its tracker may be missing ([`tracker`]).
//! - On a separate connection (`/bindings`), and only when the overlay opens it, the pilot's six flight bindings from
//!   the game's own controls file ([`bindings`]). That connection hears nothing about the ship or the seat.
//! - Talks to the game only while an overlay is connected, and sends the overlay a message only when something
//!   changes, so it idles near zero CPU beside the game.
//!
//! This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or
//! Cloud Imperium Games.

pub mod bindings;
pub mod condition;
pub mod front;
pub mod head;
pub mod keys;
pub mod mobiglas;
pub mod motion;
pub mod mouse;
pub mod page_key;
pub mod passphrase;
pub mod pause;
pub mod quantum;
pub mod seat;
pub mod server;
pub mod tracker;
pub mod view;

use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use sc_telemetry_client::{backoff_delay, connect, service_client, Passphrase};
use sc_telemetry_proto::v1::TelemetryStreamRequest;
use tokio::sync::{broadcast, watch, Notify};

use crate::condition::Condition;
use crate::motion::Motion;
use crate::quantum::{Quantum, Tracker};
use crate::seat::Seat;

pub const VERSION: &str = env!("CARGO_PKG_VERSION");
/// The build id of the StayOnTarget.html from the same download (build.rs), so the page can say that one of them is old.
pub const PAGE_BUILD: &str = env!("PAGE_BUILD");
pub const PROTOCOL: u64 = 1;
pub const PORT: u16 = 2943;
pub const GAME_ADDR: &str = "127.0.0.1:2942";
/// The game may stop sending frames on the main menu; after this long with none, the overlay hears "menu".
pub const QUIET_AFTER: Duration = Duration::from_secs(3);

/// The link's state, as the overlay and the tray show it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Status {
    /// No overlay is connected, so the game isn't read at all.
    Idle,
    /// The game isn't running, or its telemetry is off.
    Waiting,
    /// No passphrase found, or the game refused it.
    Passphrase,
    /// The game refused calls for a moment after wrong passphrases.
    Locked,
    /// Streaming.
    Connected,
    /// The game sent frames this build can't read (a game update changed the telemetry).
    Changed,
}

impl Status {
    /// The word the overlay reads.
    pub fn code(self) -> &'static str {
        match self {
            Status::Idle | Status::Waiting => "waiting",
            Status::Passphrase => "passphrase",
            Status::Locked => "locked",
            Status::Connected => "connected",
            Status::Changed => "changed",
        }
    }
    /// What the tray's tooltip and menu say.
    pub fn text(self) -> &'static str {
        match self {
            Status::Idle => "Waiting for the Stay On Target overlay",
            Status::Waiting => "Waiting for Star Citizen",
            Status::Passphrase => "Needs the telemetry passphrase",
            Status::Locked => "Star Citizen refused the passphrase for a moment",
            Status::Connected => "Connected to Star Citizen",
            Status::Changed => "Star Citizen's telemetry changed: get a newer Stay On Target Link",
        }
    }
}

/// Keys to watch, as (KeyboardEvent.code, Windows virtual key).
pub type WatchList = Vec<(String, u16)>;

/// Shared state between the game reader, the WebSocket server, the key watcher and the tray.
pub struct Hub {
    pub status: watch::Sender<Status>,
    pub seat: watch::Sender<Option<Seat>>,
    /// The pause menu is open ([`pause`]), which the live game's telemetry doesn't say. The seat is "menu" meanwhile.
    pub paused: std::sync::atomic::AtomicBool,
    /// Quantum travel, for the overlays that asked for it.
    pub quantum: watch::Sender<Quantum>,
    /// Speed, Gs and boost, for the overlays that asked for them (the speed wall warning).
    pub motion: watch::Sender<Motion>,
    /// Shield and hull, for the overlays that asked for them.
    pub condition: watch::Sender<Condition>,
    /// How many overlays are connected. The game is read only while this is above zero.
    pub clients: watch::Sender<usize>,
    /// The bindings message for the overlays that asked for it (`/bindings`), once the controls file was looked for.
    pub bindings: watch::Sender<Option<serde_json::Value>>,
    /// How many overlays asked for bindings. The controls file is read only while this is above zero.
    pub binding_clients: watch::Sender<usize>,
    /// The field of view message for the overlays that asked for it (`/view`), once the options file was looked for.
    pub view: watch::Sender<Option<serde_json::Value>>,
    /// How many overlays asked for the field of view. The options file is read for it only while this is above zero.
    pub view_clients: watch::Sender<usize>,
    /// The keys the overlay bound, by action ("show", "load", "pause"), as KeyboardEvent.code names.
    pub keys: Mutex<Vec<(String, String)>>,
    /// Key presses heard, by action, for every connected overlay.
    pub key_events: broadcast::Sender<String>,
    /// The keys each connected overlay's keycap widgets show, by connection, as (KeyboardEvent.code, virtual key).
    pub watch: Mutex<Vec<(u64, WatchList)>>,
    /// Wakes the keycap watcher when a watch list changes.
    pub watch_changed: Notify,
    /// Up / down changes of watched keys, for every connected overlay (each passes on only its own).
    pub key_states: broadcast::Sender<(String, bool)>,
    /// Mouse movement for the overlays that show a Pitch / Yaw widget.
    pub mouse: Arc<mouse::Feed>,
    /// Whether the mobiGlas is open, for the overlays with Hide Behind the mobiGlas on.
    pub mobiglas: Arc<mobiglas::Feed>,
    /// Which way the pilot's head points, for the overlays with Stay on the Dash on.
    pub head: Arc<head::Hub>,
    next_client: AtomicU64,
    /// A passphrase pasted from the tray, used when the game's profile has none (or a wrong one).
    pub pasted: Mutex<Option<Passphrase>>,
    /// Wakes the game reader: a new passphrase, or a request to try again now.
    pub retry: Notify,
    pub game_addr: String,
    /// What a page opened from a file in a browser must say to connect ([`page_key`]). Not set: no such page may.
    pub page_key: std::sync::OnceLock<String>,
}

impl Hub {
    pub fn new(game_addr: &str) -> Arc<Hub> {
        Arc::new(Hub {
            status: watch::channel(Status::Idle).0,
            seat: watch::channel(None).0,
            paused: Default::default(),
            quantum: watch::channel(Quantum::default()).0,
            motion: watch::channel(Motion::default()).0,
            condition: watch::channel(Condition::default()).0,
            clients: watch::channel(0).0,
            bindings: watch::channel(None).0,
            binding_clients: watch::channel(0).0,
            view: watch::channel(None).0,
            view_clients: watch::channel(0).0,
            keys: Mutex::new(Vec::new()),
            key_events: broadcast::channel(16).0,
            watch: Mutex::new(Vec::new()),
            watch_changed: Notify::new(),
            key_states: broadcast::channel(64).0,
            mouse: mouse::Feed::new(),
            mobiglas: mobiglas::Feed::new(),
            head: head::Hub::new(),
            next_client: AtomicU64::new(1),
            pasted: Mutex::new(None),
            retry: Notify::new(),
            game_addr: game_addr.to_owned(),
            page_key: std::sync::OnceLock::new(),
        })
    }
    /// A number for a new overlay connection, for its watch list.
    pub fn client_id(&self) -> u64 {
        self.next_client.fetch_add(1, Ordering::Relaxed)
    }
    /// Sets (or, with an empty list, clears) the keys one connection watches.
    pub fn set_watch(&self, client: u64, codes: WatchList) {
        let mut w = self.watch.lock().unwrap();
        w.retain(|(c, _)| *c != client);
        if !codes.is_empty() {
            w.push((client, codes));
        }
        drop(w);
        self.watch_changed.notify_one();
    }
    /// Every watched key once, across all connections.
    pub fn watched(&self) -> WatchList {
        let mut out: WatchList = Vec::new();
        for (_, codes) in self.watch.lock().unwrap().iter() {
            for (c, vk) in codes {
                if !out.iter().any(|(o, _)| o == c) {
                    out.push((c.clone(), *vk));
                }
            }
        }
        out
    }
    fn set_status(&self, s: Status) {
        self.status.send_if_modified(|old| std::mem::replace(old, s) != s);
    }
    fn set_seat(&self, s: Option<Seat>) {
        if s.is_none() {
            self.set_quantum(Quantum::default());   // no game to read: not traveling
            self.set_motion(Motion::default());
            self.set_condition(Condition::default());
        }
        self.seat.send_if_modified(|old| if *old == s { false } else { *old = s; true });
    }
    fn set_quantum(&self, q: Quantum) {
        self.quantum.send_if_modified(|old| if *old == q { false } else { *old = q; true });
    }
    fn set_motion(&self, m: Motion) {
        self.motion.send_if_modified(|old| if *old == m { false } else { *old = m; true });
    }
    fn set_condition(&self, c: Condition) {
        self.condition.send_if_modified(|old| if *old == c { false } else { *old = c; true });
    }
}

/// Starts everything the overlay can ask for, on the current runtime: the socket, the ship and seat, the flight
/// bindings, the pause menu, the three hotkeys and the keycap widgets' keys. Link and In-Game both start here, so OBS gets the same from
/// either. `down` reads one key's state; `in_front` says whether the game is the window in front, and no key is read
/// while it isn't.
pub fn spawn_all(hub: &Arc<Hub>, listeners: Vec<tokio::net::TcpListener>, lookup: Lookup, controls: bindings::Watcher, options: view::Watcher, down: impl Fn(u16) -> bool + Copy + Send + 'static, in_front: impl Fn() -> bool + Copy + Send + 'static) {
    tokio::spawn(server::serve(hub.clone(), listeners));
    tokio::spawn(run_game(hub.clone(), lookup));
    tokio::spawn(bindings::run(hub.clone(), controls));
    tokio::spawn(view::run(hub.clone(), options));
    tokio::spawn(keys::watch(hub.clone(), down, in_front));
    tokio::spawn(keys::watch_display(hub.clone(), down, in_front));
    tokio::spawn(pause::watch(hub.clone(), down, pause::pointer_shows, in_front));
}

/// Where the passphrase comes from: the game's profile first (it follows Regenerate), then a pasted one.
pub type Lookup = Arc<dyn Fn() -> Option<Passphrase> + Send + Sync>;

/// Reads the game while an overlay is connected, forever.
pub async fn run_game(hub: Arc<Hub>, lookup: Lookup) {
    let mut clients = hub.clients.subscribe();
    let mut attempt: u32 = 0;
    let mut use_pasted = false;   // after the profile's passphrase was refused, the pasted one goes first
    loop {
        // Nobody listening: read nothing, hold no connection.
        if *clients.borrow_and_update() == 0 {
            hub.set_status(Status::Idle);
            hub.set_seat(None);
            attempt = 0;
            if clients.changed().await.is_err() {
                return;
            }
            continue;
        }
        let pasted = hub.pasted.lock().unwrap().clone();
        let pass = if use_pasted { pasted.clone().or_else(|| lookup()) } else { lookup().or(pasted.clone()) };
        let Some(pass) = pass else {
            hub.set_status(Status::Passphrase);
            hub.set_seat(None);
            wait(&hub, &mut clients, Duration::from_secs(5)).await;   // the game writes it when Game Telemetry is turned on
            continue;
        };
        let outcome = tokio::select! {
            o = session(&hub, &pass) => o,
            _ = until_no_clients(&mut clients) => Outcome::NoClients,
        };
        hub.set_seat(None);
        let pause = match outcome {
            Outcome::NoClients => continue,
            Outcome::Ended => { attempt = 0; Duration::from_secs(1) }
            Outcome::Unreachable => { hub.set_status(Status::Waiting); attempt += 1; backoff_delay(attempt) }
            Outcome::Refused if !use_pasted && pasted.is_some_and(|p| p != pass) => { use_pasted = true; Duration::from_secs(1) }
            Outcome::Refused => { use_pasted = false; hub.set_status(Status::Passphrase); Duration::from_secs(5) }
            Outcome::Locked => { hub.set_status(Status::Locked); Duration::from_secs(1) }
            Outcome::Changed => { hub.set_status(Status::Changed); Duration::from_secs(30) }
        };
        wait(&hub, &mut clients, pause).await;
    }
}

enum Outcome {
    NoClients,
    Ended,
    Unreachable,
    Refused,
    Locked,
    Changed,
}

async fn wait(hub: &Hub, clients: &mut watch::Receiver<usize>, d: Duration) {
    tokio::select! {
        _ = tokio::time::sleep(d) => {}
        _ = hub.retry.notified() => {}
        _ = until_no_clients(clients) => {}
    }
}

async fn until_no_clients(clients: &mut watch::Receiver<usize>) {
    loop {
        if *clients.borrow_and_update() == 0 || clients.changed().await.is_err() {
            return;
        }
    }
}

/// One stream: TelemetryStream only, never Actions. Each frame is boiled down to a [`Seat`], a [`Quantum`] and a
/// [`Motion`] and a [`Condition`] at once; the overlay hears about each only when it differs from the last one.
async fn session(hub: &Hub, pass: &Passphrase) -> Outcome {
    let Ok(link) = connect(&hub.game_addr, Some(pass)).await else { return Outcome::Unreachable };
    let mut client = service_client(&link);
    let mut stream = match client.telemetry_stream(TelemetryStreamRequest {}).await {
        Ok(s) => s.into_inner(),
        Err(status) => return classify(&status),
    };
    hub.set_status(Status::Connected);
    let mut travel = Tracker::default();
    loop {
        match tokio::time::timeout(QUIET_AFTER, stream.message()).await {
            Ok(Ok(Some(frame))) => {
                hub.set_seat(Some(if hub.paused.load(Ordering::Relaxed) { Seat::quiet() } else { Seat::from_frame(&frame) }));
                hub.set_quantum(travel.read(&frame));
                hub.set_motion(Motion::from_frame(&frame));
                hub.set_condition(Condition::from_frame(&frame));
            }
            Ok(Ok(None)) => return Outcome::Ended,
            Ok(Err(status)) => return classify(&status),
            Err(_) => {   // quiet game: main menu
                hub.set_seat(Some(Seat::quiet()));
                hub.set_quantum(Quantum::default());
                hub.set_motion(Motion::default());
                hub.set_condition(Condition::default());
            }
        }
    }
}

fn classify(status: &tonic::Status) -> Outcome {
    use tonic::Code;
    match status.code() {
        Code::Unauthenticated | Code::PermissionDenied => Outcome::Refused,
        Code::ResourceExhausted => Outcome::Locked,
        Code::Internal if status.message().starts_with("failed to decode Protobuf message") => Outcome::Changed,
        Code::Unimplemented => Outcome::Changed,
        Code::Unavailable => Outcome::Unreachable,   // no passphrase in the game yet, or the game is closing
        _ => Outcome::Unreachable,
    }
}

/// Should Windows start `exe` instead of `old`, the copy it starts now? Yes when that copy is gone, or when it is the one
/// in the "Stay On Target Link" folder that downloads before 3.0 kept beside the overlay, where `exe` is now.
pub fn startup_outdated(old: &std::path::Path, exe: &std::path::Path, old_exists: bool) -> bool {
    let before = exe.parent().map(|d| d.join("Stay On Target Link"));
    old != exe && (!old_exists || (before.is_some() && old.parent() == before.as_deref()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn windows_starts_the_copy_that_is_there() {
        let p = std::path::Path::new;
        let exe = p("/sot/StayOnTarget-Link.exe");
        assert!(!startup_outdated(exe, exe, true));
        assert!(startup_outdated(p("/gone/StayOnTarget-Link.exe"), exe, false));
        assert!(startup_outdated(p("/sot/Stay On Target Link/StayOnTarget-Link.exe"), exe, true)); // left behind by an update
        assert!(!startup_outdated(p("/other/StayOnTarget-Link.exe"), exe, true)); // another copy: the pilot's choice
    }
}
