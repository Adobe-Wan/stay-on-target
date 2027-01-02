//! Which way the pilot's head points, for Stay on the Dash: the widgets keep their place on the cockpit's dash while the
//! view turns with the head (AdobeWan's yes to the plan, 2026-12-28).
//!
//! OpenTrack leaves the angles it gives the game in a block of shared memory, `FT_SharedMem`, for any program on this PC
//! to read (its "freetrack 2.0 Enhanced" output, the one Star Citizen gets as TrackIR), and Beam Eye Tracker's own connection
//! does the same. This only ever reads that block, and only while an overlay asks. The game isn't opened, and nothing is
//! saved or sent off this PC. In-Game hands the angles to its page itself; Link sends them to the overlay in OBS ([`Hub`]).

use std::collections::{HashSet, VecDeque};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

use serde_json::{json, Value};
use tokio::sync::{broadcast, watch};

/// How often the block is read, and how many reads make one message to the page: some 60 messages a second.
pub const POLL_MS: u64 = 8;
pub const PER_MESSAGE: u32 = 2;
/// OpenTrack counts every update. No new count for this long: it was stopped or closed.
pub const LOST_MS: f64 = 300.0;
/// What is read of the block: its count, the camera's size, then yaw, pitch and roll.
pub const BLOCK: usize = 24;
/// Turned less than this (degrees) isn't told: at the default Field of View it is a twentieth of a pixel at 1080p.
const STILL: f32 = 0.004;
/// A head at rest still wobbles, and every angle told makes Windows put the whole overlay on the screen again, over the game
/// (AdobeWan, 2027-01-02: "Rest when your head is still"). So until it turns, only steps this big (degrees) are told: under one and a
/// half pixels at 4K and a Field of View of 100. AdobeWan's Tobii passed STILL 76 times a second at rest, and this 9 times.
const REST: f32 = 0.05;
/// It turns once it is this far (degrees) from where it was [`TURN_MS`] ago, and rests again at under half of that. Then every angle
/// is told, so a turn is as smooth as before.
const TURN: f32 = 0.3;
const TURN_MS: f64 = 150.0;

/// Milliseconds since this first ran: one clock for the angles here and the pictures in look.rs.
pub fn clock_ms() -> f64 {
    static BEGAN: std::sync::OnceLock<std::time::Instant> = std::sync::OnceLock::new();
    BEGAN.get_or_init(std::time::Instant::now).elapsed().as_secs_f64() * 1000.0
}

/// Yaw, pitch and roll in degrees, as they are in the block: left, down and tilted right are positive (dashMatrix in the page).
pub type Pose = [f32; 3];

/// The block's count and angles. None when they can't be a head's.
pub fn parse(b: &[u8; BLOCK]) -> Option<(u32, Pose)> {
    let at = |i: usize| [b[i], b[i + 1], b[i + 2], b[i + 3]];
    let pose = [12, 16, 20].map(|i| f32::from_le_bytes(at(i)).to_degrees());
    pose.iter().all(|v| v.is_finite() && v.abs() <= 180.5).then_some((u32::from_le_bytes(at(0)), pose))
}

/// Turns reads into what the page is told: angles with their time while they change, and once that they stopped.
#[derive(Default)]
pub struct Feed {
    seen: Option<(u32, f64)>,
    live: bool,
    last: Option<(f64, Pose)>,
    told: Option<(f64, Pose)>,
    /// The reads of the last [`TURN_MS`], and whether the head turns.
    past: VecDeque<(f64, Pose)>,
    turning: bool,
    out: Vec<(f64, Pose)>,
    lost: bool,
    front: bool,
}

impl Feed {
    /// One read at `now` (ms), None when there is no block.
    pub fn read(&mut self, now: f64, got: Option<(u32, Pose)>) {
        let fresh = got.filter(|(id, _)| self.seen.is_some_and(|(was, _)| was != *id));
        match (got, self.seen) {
            // A count seen for the first time may be left over from a tracker that is gone: the next one tells.
            (Some((id, _)), was) if fresh.is_some() || was.is_none() => self.seen = Some((id, now)),
            (_, Some((_, at))) if now - at > LOST_MS => {
                if self.live {
                    *self = Feed { lost: true, ..Feed::default() };
                }
                return;
            }
            _ => {}
        }
        let Some((_, pose)) = fresh else { return };
        self.live = true;
        self.lost = false;
        let far = |p: Pose, by: f32| p.iter().zip(pose).any(|(a, b)| (a - b).abs() >= by);
        self.past.push_back((now, pose));
        while self.past.front().is_some_and(|p| now - p.0 > TURN_MS) {
            self.past.pop_front();
        }
        self.turning = far(self.past[0].1, if self.turning { TURN / 2.0 } else { TURN });
        let turned = self.told.is_none_or(|(_, p)| far(p, if self.turning { STILL } else { REST }));
        if turned {
            // Still until just now: the page must not draw a slow turn over the time it heard nothing.
            if let Some(l) = self.last.filter(|l| self.told.is_some_and(|t| l.0 > t.0)) {
                self.out.push(l);
            }
            self.out.push((now, pose));
            self.told = Some((now, pose));
        }
        self.last = Some((now, pose));
    }

    pub fn live(&self) -> bool {
        self.live
    }

    /// The message for the overlay, None when there is nothing new. `front`: the game is the window in front.
    pub fn take(&mut self, front: bool) -> Option<Value> {
        if std::mem::take(&mut self.lost) {
            return Some(message(None, front));
        }
        // The page counts a press of the head tracking key only in the game, so it hears of a change of window too.
        if self.live && front != self.front && self.out.is_empty() {
            self.out.extend(self.last);
        }
        self.front = front;
        let out = std::mem::take(&mut self.out);
        (!out.is_empty()).then(|| message(Some(&out), front))
    }
}

/// `a`: `[[ms, yaw, pitch, roll], ...]`, or null when no tracker is running. `f`: the game is in front.
pub fn message(list: Option<&[(f64, Pose)]>, front: bool) -> Value {
    let r = |v: f32| (v as f64 * 1000.0).round() / 1000.0;
    let list = list.map(|l| l.iter().map(|(t, [y, p, o])| json!([(t * 10.0).round() / 10.0, r(*y), r(*p), r(*o)])).collect::<Vec<_>>());
    json!({ "t": "head", "a": list, "f": front })
}

/// The same message, or one of [`crate::tracker`]'s, as a script for In-Game's page.
pub fn script(m: &Value) -> String {
    if m["t"] == "head" {
        format!("window.sotInGame&&sotInGame.head&&sotInGame.head({},{})", m["a"], m["f"])
    } else {
        format!("window.sotInGame&&sotInGame.tracker&&sotInGame.tracker({m})")
    }
}

/// The overlays that asked Link for the angles. Nobody asks: no thread, no work at all.
pub struct Hub {
    wants: Mutex<(HashSet<u64>, Option<Arc<AtomicBool>>)>,
    /// The angles, for every overlay that asked.
    pub said: broadcast::Sender<Value>,
    /// The last of them, for an overlay that asks later: a head held still sends nothing new.
    pub last: Mutex<Option<Value>>,
    /// What may be missing ([`crate::tracker::message`]), null until it was looked for.
    pub state: watch::Sender<Value>,
}

impl Hub {
    pub fn new() -> Arc<Hub> {
        Arc::new(Hub { wants: Mutex::default(), said: broadcast::channel(64).0, last: Mutex::new(None), state: watch::channel(Value::Null).0 })
    }
    pub fn want(self: &Arc<Self>, who: u64, on: bool) {
        let mut w = self.wants.lock().unwrap();
        if on { w.0.insert(who); } else { w.0.remove(&who); }
        if w.0.is_empty() {
            if let Some(run) = w.1.take() {
                run.store(false, Ordering::Relaxed);
                self.state.send_replace(Value::Null);
                *self.last.lock().unwrap() = None;
            }
        } else if w.1.is_none() {
            let (run, hub) = (Arc::new(AtomicBool::new(true)), self.clone());
            w.1 = Some(run.clone());
            start(run.clone(), Arc::new(AtomicBool::new(true)), crate::front::game_in_front, move |m| {
                // A reader that was stopped may have one more thing to say.
                if run.load(Ordering::Relaxed) {
                    if m["t"] == "head" { hub.say(m); } else { hub.state.send_replace(m); }
                }
            });
        }
    }
    pub fn say(&self, m: Value) {
        *self.last.lock().unwrap() = Some(m.clone());
        let _ = self.said.send(m);
    }
    pub fn wanted(&self) -> bool {
        !self.wants.lock().unwrap().0.is_empty()
    }
}

/// Only Windows has trackers' shared memory. Elsewhere (development) nothing is read.
#[cfg(not(windows))]
pub fn start(_on: Arc<AtomicBool>, _visible: Arc<AtomicBool>, _front: impl Fn() -> bool + Send + 'static, _send: impl Fn(Value) + Send + Clone + 'static) {}

#[cfg(windows)]
mod win {
    use super::*;
    use std::sync::atomic::AtomicU8;
    use std::time::Duration;
    use windows_sys::Win32::Foundation::{CloseHandle, HANDLE};
    use windows_sys::Win32::System::Memory::{MapViewOfFile, OpenFileMappingA, UnmapViewOfFile, FILE_MAP_READ, MEMORY_MAPPED_VIEW_ADDRESS};

    /// OpenTrack's block, opened for reading only.
    struct Block {
        map: HANDLE,
        at: MEMORY_MAPPED_VIEW_ADDRESS,
    }

    impl Block {
        fn open() -> Option<Block> {
            unsafe {
                let map = OpenFileMappingA(FILE_MAP_READ, 0, c"FT_SharedMem".as_ptr().cast());
                if map.is_null() {
                    return None;
                }
                let at = MapViewOfFile(map, FILE_MAP_READ, 0, 0, BLOCK);
                if at.Value.is_null() {
                    CloseHandle(map);
                    return None;
                }
                Some(Block { map, at })
            }
        }
        /// OpenTrack counts up after it wrote, so a read with the same count before and after is one whole update.
        fn read(&self) -> Option<(u32, Pose)> {
            for _ in 0..3 {
                let mut b = [0u8; BLOCK];
                for i in 0..BLOCK / 4 {
                    let v = unsafe { std::ptr::read_volatile(self.at.Value.cast::<u32>().add(i)) };
                    b[i * 4..i * 4 + 4].copy_from_slice(&v.to_le_bytes());
                }
                let after = unsafe { std::ptr::read_volatile(self.at.Value.cast::<u32>()) };
                if b[..4] == after.to_le_bytes() {
                    return parse(&b);
                }
            }
            None
        }
    }

    impl Drop for Block {
        fn drop(&mut self) {
            unsafe {
                UnmapViewOfFile(self.at);
                CloseHandle(self.map);
            }
        }
    }

    /// Reads until `on` is cleared, and pauses while the overlay is hidden. No thread runs before the page asks.
    pub fn start(on: Arc<AtomicBool>, visible: Arc<AtomicBool>, front: impl Fn() -> bool + Send + 'static, send: impl Fn(Value) + Send + Clone + 'static) {
        let state = Arc::new(AtomicU8::new(0));
        look_around(on.clone(), visible.clone(), state.clone(), send.clone());
        let _ = std::thread::Builder::new().name("head".into()).spawn(move || {
            let (mut feed, mut block, mut n) = (Feed::default(), None::<Block>, 0u32);
            let mut in_front = front();
            send(message(None, in_front));   // so the page can say that no tracker is running
            while on.load(Ordering::Relaxed) {
                let showing = visible.load(Ordering::Relaxed);
                if showing && block.is_none() {
                    block = Block::open();
                }
                let now = clock_ms();
                feed.read(now, block.as_ref().filter(|_| showing).and_then(Block::read));
                state.store(if feed.live() { 2 } else { block.is_some() as u8 }, Ordering::Relaxed);
                n = n.wrapping_add(1);
                if n % 12 == 0 {
                    in_front = front();
                }
                if n % PER_MESSAGE == 0 {
                    let was_live = feed.live();
                    if let Some(m) = feed.take(in_front) {
                        send(m);
                    }
                    if !was_live && n % 128 == 0 {
                        block = None;   // our own hold keeps a closed tracker's block alive: look again
                    }
                }
                std::thread::sleep(Duration::from_millis(if feed.live() || block.is_some() { POLL_MS } else { 500 }));
            }
        });
    }

    /// What may be missing, looked for every two seconds on a thread of its own: finding the game's folder can take longer
    /// than the time between two reads of the angles. Said when it changed, and again after the overlay was hidden.
    fn look_around(on: Arc<AtomicBool>, visible: Arc<AtomicBool>, state: Arc<AtomicU8>, send: impl Fn(Value) + Send + 'static) {
        use crate::{bindings::game_roots, tracker};
        let _ = std::thread::Builder::new().name("tracker".into()).spawn(move || {
            let (mut options, mut apps, mut told, mut n) = (tracker::Options::new(game_roots()), Vec::new(), Value::Null, 3u32);
            loop {
                std::thread::sleep(Duration::from_millis(500));
                if !on.load(Ordering::Relaxed) {
                    return;
                }
                if !visible.load(Ordering::Relaxed) {
                    told = Value::Null;
                    continue;
                }
                n += 1;
                if n % 4 != 0 {
                    continue;
                }
                let block = state.load(Ordering::Relaxed);
                // Once angles arrive, the list of programs is looked at no more. The first time says which tracker it is.
                if block != 2 || told.is_null() {
                    apps = tracker::apps();
                }
                let now = tracker::message(["none", "still", "live"][block as usize], &apps, options.look(block == 2).as_ref());
                if now != told {
                    send(now.clone());
                    told = now;
                }
            }
        });
    }
}
#[cfg(windows)]
pub use win::start;

#[cfg(all(test, windows))]
mod win_tests {
    use super::*;
    use std::sync::mpsc;
    use std::time::{Duration, Instant};
    use windows_sys::Win32::Foundation::{CloseHandle, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::System::Memory::{CreateFileMappingA, MapViewOfFile, UnmapViewOfFile, FILE_MAP_WRITE, PAGE_READWRITE};

    /// A stand-in for OpenTrack: the same block, turning, then closed.
    #[test]
    fn a_tracker_on_this_pc_is_followed_until_it_closes() {
        let (tx, rx) = mpsc::channel();
        let (on, visible) = (Arc::new(AtomicBool::new(true)), Arc::new(AtomicBool::new(true)));
        unsafe {
            let map = CreateFileMappingA(INVALID_HANDLE_VALUE, std::ptr::null(), PAGE_READWRITE, 0, 108, c"FT_SharedMem".as_ptr().cast());
            let at = MapViewOfFile(map, FILE_MAP_WRITE, 0, 0, 108);
            let p = at.Value.cast::<u32>();
            start(on.clone(), visible, || true, move |m| { let _ = tx.send(m); });
            let began = Instant::now();
            let mut n = 0u32;
            while began.elapsed() < Duration::from_millis(600) {
                p.add(3).write_volatile((n as f32 * 0.001).to_bits());
                n += 1;
                p.write_volatile(n);
                std::thread::sleep(Duration::from_millis(4));
            }
            UnmapViewOfFile(at);
            CloseHandle(map);
        }
        std::thread::sleep(Duration::from_millis(600));
        on.store(false, Ordering::Relaxed);
        let all: Vec<Value> = rx.try_iter().collect();
        assert!(all.iter().any(|m| m["t"] == "tracker" && m["block"] == "live"), "{all:?}");
        let said: Vec<String> = all.iter().filter(|m| m["t"] == "head").map(script).collect();
        assert!(said.first().unwrap().contains("(null,"), "no tracker at first");
        assert!(said.iter().filter(|s| s.contains("([[")).count() > 10, "{}", said.len());
        assert!(said.last().unwrap().contains("(null,"), "closed");
        assert_eq!(said.iter().filter(|s| s.contains("(null,")).count(), 2, "said once each");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn block(id: u32, rad: [f32; 3]) -> [u8; BLOCK] {
        let mut b = [0u8; BLOCK];
        b[..4].copy_from_slice(&id.to_le_bytes());
        for (i, v) in rad.iter().enumerate() {
            b[12 + i * 4..16 + i * 4].copy_from_slice(&v.to_le_bytes());
        }
        b
    }

    #[test]
    fn the_block_is_read_in_degrees_and_nonsense_is_not() {
        let (id, p) = parse(&block(7, [0.5, -0.25, 0.0])).unwrap();
        assert_eq!(id, 7);
        assert!((p[0] - 28.6479).abs() < 0.001 && (p[1] + 14.3239).abs() < 0.001 && p[2] == 0.0);
        assert_eq!(parse(&block(7, [f32::NAN, 0.0, 0.0])), None);
        assert_eq!(parse(&block(7, [40.0, 0.0, 0.0])), None);
    }

    #[test]
    fn angles_go_out_while_they_change_and_a_stopped_tracker_is_said_once() {
        let mut f = Feed::default();
        f.read(0.0, Some((5, [1.0, 0.0, 0.0])));
        assert_eq!(f.take(true), None, "a count that never moves is a tracker that is gone");
        f.read(8.0, Some((6, [1.0, 0.0, 0.0])));
        assert_eq!(script(&f.take(true).unwrap()), "window.sotInGame&&sotInGame.head&&sotInGame.head([[8.0,1.0,0.0,0.0]],true)");
        // Held still for a second, then turned: the page hears when the turn began.
        for i in 1..120u32 {
            f.read(8.0 + i as f64 * 8.0, Some((6 + i, [1.0, 0.0, 0.0])));
        }
        assert_eq!(f.take(true), None, "still: nothing to draw");
        assert!(script(&f.take(false).unwrap()).ends_with("head([[960.0,1.0,0.0,0.0]],false)"), "another window came to the front");
        f.read(968.0, Some((200, [2.0, 0.0, 0.0])));
        assert!(script(&f.take(false).unwrap()).ends_with("head([[960.0,1.0,0.0,0.0],[968.0,2.0,0.0,0.0]],false)"));
        f.read(1200.0, Some((200, [2.0, 0.0, 0.0])));
        assert_eq!(f.take(false), None, "not long enough yet");
        f.read(1300.0, None);
        assert!(script(&f.take(true).unwrap()).ends_with("head(null,true)"));
        assert!(!f.live());
        f.read(1700.0, None);
        assert_eq!(f.take(true), None, "said once");
        f.read(1800.0, Some((1, [3.0, 0.0, 0.0])));
        f.read(1808.0, Some((2, [3.0, 0.0, 0.0])));
        assert!(script(&f.take(true).unwrap()).contains("[[1808.0,3.0"), "started again");
    }

    #[test]
    fn a_wobble_at_rest_is_hardly_told_and_a_slow_turn_is_told_whole() {
        // Ten seconds of 125 reads each, and how many angles were told, and how far the last one told was ever from the head.
        let run = |at: fn(f64) -> f32| {
            let (mut f, mut told, mut off) = (Feed::default(), 0, 0f32);
            for i in 0..1250u32 {
                let (t, yaw) = (i as f64 * 8.0, at(i as f64 * 0.008));
                f.read(t, Some((i, [yaw, 0.0, 0.0])));
                let n = f.out.len();
                told += n;
                f.take(true);
                if let Some((_, p)) = f.told { off = off.max((p[0] - yaw).abs()); }
            }
            (told, off)
        };
        // A wander of 0.2 degrees over some seconds with a faster wobble on it, as a tracker's at rest.
        let (told, off) = run(|s| (0.1 * (s * 1.9).sin() + 0.015 * (s * 47.0).sin()) as f32);
        assert!(told < 300 && off < REST, "{told} told, {off} degrees off");
        // 3 degrees a second: all but the first moments, before it counts as a turn.
        let (told, off) = run(|s| (3.0 * s) as f32);
        assert!(told > 1200 && off < REST, "{told} told, {off} degrees off");
    }

    #[test]
    fn the_reader_runs_only_while_an_overlay_wants_it() {
        let hub = Hub::new();
        assert!(!hub.wanted());
        hub.want(1, true);
        hub.want(2, true);
        let run = hub.wants.lock().unwrap().1.clone().unwrap();
        hub.want(1, false);
        assert!(hub.wanted() && run.load(Ordering::Relaxed));
        hub.want(2, false);
        assert!(!hub.wanted() && !run.load(Ordering::Relaxed) && hub.wants.lock().unwrap().1.is_none());
        hub.want(9, false);
    }

    #[test]
    fn in_game_gets_the_same_messages_as_scripts() {
        let m = crate::tracker::message("still", &["opentrack"], None);
        assert_eq!(script(&m), r#"window.sotInGame&&sotInGame.tracker&&sotInGame.tracker({"apps":["opentrack"],"block":"still","game":null,"t":"tracker"})"#);
    }
}
