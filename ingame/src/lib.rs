//! Stay On Target In-Game: the parts that don't need Windows, so they are tested on any machine.
//!
//! The app is one transparent, click-through, always-on-top window over the game that shows the same
//! StayOnTarget.html as the OBS version. The page draws; this app owns the window, hears its hotkeys and the keys the
//! page's keycap widgets show (the window never has focus while you fly, so the page can't hear them itself), and
//! hosts Stay On Target Link's telemetry reader when Link isn't already running.

use serde_json::Value;
use std::path::Path;
use std::time::Duration;

pub use stay_on_target_link::head;   // which way the pilot's head points: the same reader Link has
pub mod look;
pub mod pads;
pub mod update;
#[cfg(windows)]
pub mod hid_win;
#[cfg(windows)]
pub mod net_win;

pub const VERSION: &str = env!("CARGO_PKG_VERSION");

/// The most keys the page may ask to be watched. A layout has a few keycaps; this only guards against a bad message.
pub const MAX_KEYS: usize = 64;

/// What a hotkey or tray item asks for.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Action {
    /// Edit Layout: the window takes the mouse and keyboard and the editor opens over the live game; again to leave.
    Edit,
    /// Hide / Show Overlay: hiding removes the window, so Windows stops composing it at all.
    Hide,
}

/// A hotkey: Ctrl+Alt plus one key, read with GetAsyncKeyState (a registered hotkey may never fire while the game
/// has focus, and it would take the key from the game).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Hotkey {
    pub action: Action,
    pub vk: u16,
}

pub const VK_CONTROL: u16 = 0x11;
pub const VK_MENU: u16 = 0x12;   // Alt

pub const HOTKEYS: [Hotkey; 2] = [Hotkey { action: Action::Edit, vk: b'E' as u16 }, Hotkey { action: Action::Hide, vk: b'H' as u16 }];

/// Turns key states into hotkey presses: one press per time the chord goes down, never repeats while held.
#[derive(Default)]
pub struct Chords {
    held: [bool; HOTKEYS.len()],
    primed: bool,
}

impl Chords {
    /// `down` reads one key. Returns the actions whose chord just went down.
    pub fn poll(&mut self, down: impl Fn(u16) -> bool) -> Vec<Action> {
        let mods = down(VK_CONTROL) && down(VK_MENU);
        let mut out = Vec::new();
        for (i, h) in HOTKEYS.iter().enumerate() {
            let now = mods && down(h.vk);
            // A chord already held when watching starts doesn't count.
            if now && !self.held[i] && self.primed {
                out.push(h.action);
            }
            self.held[i] = now;
        }
        self.primed = true;
        out
    }
}

/// The Windows virtual-key code for a KeyboardEvent.code name, as the page's keycap widgets store it, plus the mouse
/// buttons the page treats as keys.
pub fn vk_of(code: &str) -> Option<u16> {
    if let Some(vk) = stay_on_target_link::keys::vk_of(code) {
        return Some(vk);
    }
    Some(match code {
        "Space" => 0x20, "Enter" => 0x0D, "NumpadEnter" => 0x0D, "Tab" => 0x09, "Escape" => 0x1B, "Backspace" => 0x08,
        "CapsLock" => 0x14, "ShiftLeft" => 0xA0, "ShiftRight" => 0xA1, "ControlLeft" => 0xA2, "ControlRight" => 0xA3,
        "AltLeft" => 0xA4, "AltRight" => 0xA5, "MetaLeft" => 0x5B, "MetaRight" => 0x5C, "ContextMenu" => 0x5D,
        "NumLock" => 0x90, "IntlBackslash" => 0xE2,
        "MouseLeft" => 0x01, "MouseRight" => 0x02, "MouseMiddle" => 0x04, "MouseBack" => 0x05, "MouseForward" => 0x06,
        _ => return None,
    })
}

/// A message from the page, sent with window.ipc.postMessage.
#[derive(Debug, PartialEq)]
pub enum FromPage {
    /// The editor opened or closed in the page (its Edit Mode switch, E, Done, or first setup).
    Edit(bool),
    /// The keys the page's widgets show, as KeyboardEvent.code names. Only these are read.
    Keys(Vec<(String, u16)>),
    /// Whether the page shows a Pitch / Yaw widget the mouse can move. The mouse's movement is read only then.
    Mouse(bool),
    /// Whether the window goes away while Star Citizen isn't in front (Hide Outside Star Citizen), and whether a note is up
    /// that a pilot with no game running should read first.
    Away { on: bool, note: bool },
    /// Whether Hide Behind the mobiGlas is on: the screen is looked at only then, while you fly.
    MobiGlas(bool),
    /// The page heard a controller's button that opens the mobiGlas.
    MobiGlasWake,
    /// Whether Stay on the Dash is on: OpenTrack's head angles are read only then.
    Head(bool),
    /// The pilot pressed Set Timing for Me: look at the screen's movement, with the page's mark there. None: stop.
    Look(Option<look::Mark>),
    /// The page has loaded and its in-game hooks are ready.
    Ready,
    /// Whether the overlay is hidden by Ship Detection (and the editor closed): only button changes are sent then.
    Quiet(bool),
    /// The page's half of the Controller Report: what WebView2's own Gamepad API lists, one line per controller.
    Report(Vec<String>),
    /// Look for a newer release. The page says this only while the pilot's Update Notices are on.
    UpdateCheck,
    /// The pilot pressed Update: get and apply the release that was offered.
    UpdateNow,
}

/// Reads one page message. Anything unexpected is ignored: the page is ours, but the check costs nothing.
pub fn parse_page(msg: &str) -> Option<FromPage> {
    if msg.len() > 8192 {
        return None;
    }
    let v: Value = serde_json::from_str(msg).ok()?;
    match v.get("t")?.as_str()? {
        "edit" => Some(FromPage::Edit(v.get("on")?.as_bool()?)),
        "mouse" => Some(FromPage::Mouse(v.get("on")?.as_bool()?)),
        "away" => Some(FromPage::Away { on: v.get("on")?.as_bool()?, note: v.get("note").is_some_and(|n| n == true) }),
        "mobiglas" if v.get("wake").is_some_and(|w| w == true) => Some(FromPage::MobiGlasWake),
        "mobiglas" => Some(FromPage::MobiGlas(v.get("on")?.as_bool()?)),
        "head" => Some(FromPage::Head(v.get("on")?.as_bool()?)),
        "look" => Some(FromPage::Look(if v.get("on")?.as_bool()? { Some(look::mark(v.get("mark"))?) } else { None })),
        "ready" => Some(FromPage::Ready),
        "update-check" => Some(FromPage::UpdateCheck),
        "update-now" => Some(FromPage::UpdateNow),
        "quiet" => Some(FromPage::Quiet(v.get("on")?.as_bool()?)),
        "report" => Some(FromPage::Report(
            v.get("lines")?.as_array()?.iter().filter_map(Value::as_str).take(64).map(|l| l.chars().take(300).collect()).collect(),
        )),
        "keys" => {
            let mut out: Vec<(String, u16)> = Vec::new();
            for c in v.get("codes")?.as_array()?.iter().filter_map(Value::as_str) {
                if out.len() >= MAX_KEYS {
                    break;
                }
                if let Some(vk) = vk_of(c) {
                    if !out.iter().any(|(k, _)| k == c) {
                        out.push((c.to_owned(), vk));
                    }
                }
            }
            Some(FromPage::Keys(out))
        }
        _ => None,
    }
}

/// How long another window must be in front before the overlay goes. Windows can have none, or a passing one, in front for a
/// moment while the pilot goes from the editor to the game. Back in the game it shows at once.
pub const AWAY_AFTER: Duration = Duration::from_millis(300);

/// Turns "is the pilot in the game" into the moments the overlay goes and comes back.
#[derive(Default)]
pub struct Away {
    since: Option<Duration>,
    away: bool,
    /// The game has been in front since the app started.
    played: bool,
}

impl Away {
    /// Whether the overlay belongs on the screen, with the switch on and the editor closed. A note keeps it there only until
    /// the game has been in front: from then on, out of the game means hidden. It used to stay for the note's 12 seconds at
    /// every start, so a pilot who switched away just then saw the switch do nothing until they opened the editor.
    pub fn here(&mut self, game_in_front: bool, note: bool) -> bool {
        self.played |= game_in_front;
        game_in_front || (note && !self.played)
    }
    /// `here`: the game is in front, or nothing asks for hiding. `now` runs forward from any start. Some: it changed.
    pub fn poll(&mut self, here: bool, now: Duration) -> Option<bool> {
        self.since = if here { None } else { self.since.or(Some(now)) };
        let away = self.since.is_some_and(|t| now.saturating_sub(t) >= AWAY_AFTER);
        (away != std::mem::replace(&mut self.away, away)).then_some(away)
    }
}

/// Keeps track of the watched keys and reports the ones that changed since the last poll.
#[derive(Default)]
pub struct KeyWatch {
    keys: Vec<(String, u16, bool)>,
}

impl KeyWatch {
    pub fn set(&mut self, keys: Vec<(String, u16)>) {
        self.keys = keys.into_iter().map(|(c, vk)| (c, vk, false)).collect();
    }
    pub fn is_empty(&self) -> bool {
        self.keys.is_empty()
    }
    /// Keys that went down or up, as (code, down).
    pub fn poll(&mut self, down: impl Fn(u16) -> bool) -> Vec<(String, bool)> {
        let mut out = Vec::new();
        for (code, vk, was) in self.keys.iter_mut() {
            let now = down(*vk);
            if now != *was {
                *was = now;
                out.push((code.clone(), now));
            }
        }
        out
    }
    /// Every held key, released: used when the overlay hides or the editor opens, so nothing stays lit.
    pub fn release_all(&mut self) -> Vec<(String, bool)> {
        let mut out = Vec::new();
        for (code, _, was) in self.keys.iter_mut() {
            if *was {
                *was = false;
                out.push((code.clone(), false));
            }
        }
        out
    }
}

/// The script that tells the page about key changes. Codes come from the page's own list and are checked against
/// the key table, but they are still written as JSON strings, never pasted in raw.
pub fn keys_script(changes: &[(String, bool)]) -> String {
    let list: Vec<Value> = changes.iter().map(|(c, d)| serde_json::json!([c, d])).collect();
    format!("window.sotInGame&&sotInGame.keys({})", Value::Array(list))
}

/// The script that tells the page the game's window came to the front or left it, so a key that is down across the change
/// isn't taken for one pressed in the game.
pub fn front_script(on: bool) -> String {
    format!("window.sotInGame&&sotInGame.front&&sotInGame.front({on})")
}

/// The page's address: StayOnTarget.html from the app's own folder, as a file URL, in in-game mode.
pub fn page_url(html: &Path) -> String {
    let s = html.to_string_lossy().replace('\\', "/");
    let mut out = String::from("file:///");
    for b in s.trim_start_matches('/').bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'/' | b':' | b'-' | b'_' | b'.' | b'~' => out.push(b as char),
            _ => out.push_str(&format!("%{b:02X}")),
        }
    }
    out.push_str("?ingame");
    out
}

/// Which monitor the overlay covers: the saved one if it is still there, else the primary.
pub fn pick_monitor(count: usize, primary: usize, saved: Option<usize>) -> usize {
    match saved {
        Some(i) if i < count => i,
        _ => primary.min(count.saturating_sub(1)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;
    use std::collections::HashSet;

    #[test]
    fn chords_fire_once_per_press_and_not_when_held_at_start() {
        let down: RefCell<HashSet<u16>> = RefCell::new([VK_CONTROL, VK_MENU, b'E' as u16].into());
        let mut c = Chords::default();
        assert!(c.poll(|k| down.borrow().contains(&k)).is_empty(), "held at start");
        assert!(c.poll(|k| down.borrow().contains(&k)).is_empty(), "still held");
        down.borrow_mut().remove(&(b'E' as u16));
        assert!(c.poll(|k| down.borrow().contains(&k)).is_empty());
        down.borrow_mut().insert(b'H' as u16);
        assert_eq!(c.poll(|k| down.borrow().contains(&k)), vec![Action::Hide]);
        assert!(c.poll(|k| down.borrow().contains(&k)).is_empty());
        // Without both modifiers nothing fires.
        down.borrow_mut().remove(&VK_MENU);
        down.borrow_mut().remove(&(b'H' as u16));
        c.poll(|k| down.borrow().contains(&k));
        down.borrow_mut().insert(b'H' as u16);
        assert!(c.poll(|k| down.borrow().contains(&k)).is_empty());
    }

    #[test]
    fn page_messages() {
        assert_eq!(parse_page(r#"{"t":"edit","on":true}"#), Some(FromPage::Edit(true)));
        assert_eq!(parse_page(r#"{"t":"ready"}"#), Some(FromPage::Ready));
        assert_eq!(parse_page(r#"{"t":"mouse","on":true}"#), Some(FromPage::Mouse(true)));
        assert_eq!(parse_page(r#"{"t":"mouse"}"#), None);
        assert_eq!(parse_page(r#"{"t":"away","on":true}"#), Some(FromPage::Away { on: true, note: false }));
        assert_eq!(parse_page(r#"{"t":"away","on":true,"note":true}"#), Some(FromPage::Away { on: true, note: true }));
        assert_eq!(parse_page(r#"{"t":"away"}"#), None);
        assert_eq!(parse_page(r#"{"t":"mobiglas","on":true}"#), Some(FromPage::MobiGlas(true)));
        assert_eq!(parse_page(r#"{"t":"mobiglas","wake":true}"#), Some(FromPage::MobiGlasWake));
        assert_eq!(parse_page(r#"{"t":"mobiglas"}"#), None);
        assert_eq!(parse_page(r#"{"t":"head","on":true}"#), Some(FromPage::Head(true)));
        assert_eq!(parse_page(r#"{"t":"look","on":true,"mark":[0.5,0.25,0.125,0.125]}"#), Some(FromPage::Look(Some([0.5, 0.25, 0.125, 0.125]))));
        assert_eq!(parse_page(r#"{"t":"look","on":true}"#), None);
        assert_eq!(parse_page(r#"{"t":"look","on":false}"#), Some(FromPage::Look(None)));
        assert_eq!(parse_page(r#"{"t":"quiet","on":true}"#), Some(FromPage::Quiet(true)));
        assert_eq!(
            parse_page(r#"{"t":"keys","codes":["KeyW","KeyW","Space","MouseLeft","Nope",3]}"#),
            Some(FromPage::Keys(vec![("KeyW".into(), 0x57), ("Space".into(), 0x20), ("MouseLeft".into(), 0x01)]))
        );
        assert_eq!(parse_page(r#"{"t":"report","lines":["a",2,"b"]}"#), Some(FromPage::Report(vec!["a".into(), "b".into()])));
        assert_eq!(parse_page("not json"), None);
        assert_eq!(parse_page(r#"{"t":"other"}"#), None);
        let many: Vec<String> = (0..200).map(|i| format!("\"F{}\"", i % 24 + 1)).collect();
        if let Some(FromPage::Keys(k)) = parse_page(&format!(r#"{{"t":"keys","codes":[{}]}}"#, many.join(","))) {
            assert_eq!(k.len(), 24);
        } else {
            panic!("keys");
        }
    }

    #[test]
    fn away_after_a_moment_and_back_at_once() {
        let mut a = Away::default();
        let mut at = |here, ms| a.poll(here, Duration::from_millis(ms));
        assert_eq!(at(false, 0), None);
        assert_eq!(at(true, 200), None, "a passing window doesn't hide it");
        assert_eq!(at(false, 250), None);
        assert_eq!(at(false, 549), None);
        assert_eq!(at(false, 550), Some(true));
        assert_eq!(at(false, 9000), None, "told once");
        assert_eq!(at(true, 9001), Some(false));
        assert_eq!(at(true, 9999), None);
        // A start with no game: the note is read first. Once the game has been in front, a note holds nothing.
        let mut a = Away::default();
        assert!(a.here(false, true) && !a.here(false, false));
        assert!(a.here(true, true) && !a.here(false, true), "switched away seconds after the start");
    }

    #[test]
    fn front_is_told_as_a_boolean() {
        assert_eq!(front_script(true), "window.sotInGame&&sotInGame.front&&sotInGame.front(true)");
    }

    #[test]
    fn key_watch_reports_changes_only() {
        let mut w = KeyWatch::default();
        w.set(vec![("KeyW".into(), 0x57), ("Space".into(), 0x20)]);
        assert!(w.poll(|_| false).is_empty());
        assert_eq!(w.poll(|k| k == 0x57), vec![("KeyW".to_string(), true)]);
        assert!(w.poll(|k| k == 0x57).is_empty());
        assert_eq!(w.release_all(), vec![("KeyW".to_string(), false)]);
        assert!(w.release_all().is_empty());
    }

    #[test]
    fn keys_script_is_json() {
        assert_eq!(keys_script(&[("KeyW".into(), true), ("Quote".into(), false)]), r#"window.sotInGame&&sotInGame.keys([["KeyW",true],["Quote",false]])"#);
    }

    #[test]
    fn page_url_is_an_escaped_file_url() {
        assert_eq!(
            page_url(Path::new(r"C:\Users\Pilot One\Stay On Target\StayOnTarget.html")),
            "file:///C:/Users/Pilot%20One/Stay%20On%20Target/StayOnTarget.html?ingame"
        );
        assert_eq!(page_url(Path::new("/opt/sot/StayOnTarget.html")), "file:///opt/sot/StayOnTarget.html?ingame");
    }

    #[test]
    fn monitor_choice() {
        assert_eq!(pick_monitor(2, 0, Some(1)), 1);
        assert_eq!(pick_monitor(1, 0, Some(1)), 0);
        assert_eq!(pick_monitor(3, 2, None), 2);
        assert_eq!(pick_monitor(0, 0, None), 0);
    }
}
