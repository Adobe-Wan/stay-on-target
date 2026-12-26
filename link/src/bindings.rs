//! The pilot's flight bindings, read from the file Star Citizen keeps its controls in
//! (`USER\Client\0\Profiles\default\actionmaps.xml`), so the overlay doesn't have to ask for them (AdobeWan,
//! 2026-12-22).
//!
//! - Only the six flight jobs leave this module (which controller, which axis, and whether the game inverts it) and the
//!   three keys that change what the mouse does ([`MOUSE_KEYS`]). Every other line of the file is skipped.
//! - The file is only ever read, never written, and only while an overlay asks for bindings.
//! - The game writes down only what the pilot changed, so [`JOBS`] carries the game's own default for each job. The
//!   defaults need a check at each game patch; the overlay's Check Your Bindings shows the pilot what was read.

use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::{Duration, SystemTime};

use quick_xml::events::{BytesStart, Event};
use quick_xml::{Reader, XmlVersion};
use serde_json::{json, Map, Value};

use crate::{passphrase, Hub};

/// How often the file's date is checked while an overlay listens.
pub const POLL: Duration = Duration::from_secs(2);
/// Every this many checks, look again for the running game (its folder may have changed from LIVE to PTU).
const RESCAN: u32 = 5;
/// A real file is well under 1 MB; anything far larger isn't it.
const MAX_FILE: u64 = 16 * 1024 * 1024;

/// One flight job: the word the overlay uses, the game's action, its option tags (where Invert is kept), and the axis
/// Star Citizen gives it on joystick 1 until the pilot changes it.
struct Job {
    word: &'static str,
    action: &'static str,
    options: &'static [&'static str],
    default: Option<&'static str>,
}

const JOBS: [Job; 6] = [
    Job { word: "pitch", action: "v_pitch", options: &["flight_move_pitch"], default: Some("y") },
    Job { word: "yaw", action: "v_yaw", options: &["flight_move_yaw"], default: Some("x") },
    Job { word: "roll", action: "v_roll", options: &["flight_move_roll"], default: Some("rotz") },
    Job { word: "lr", action: "v_strafe_lateral", options: &["flight_move_strafe_lateral"], default: None },
    Job { word: "updown", action: "v_strafe_vertical", options: &["flight_move_strafe_vertical"], default: None },
    // Forward and back: the game calls it a strafe, the flight model calls it the throttle.
    Job { word: "fwd", action: "v_strafe_longitudinal", options: &["flight_strafe_longitudinal", "flight_move_strafe_longitudinal"], default: None },
];

/// The axis number a browser gives each of the game's axis names (their HID usage order). `slider2` is left out: the
/// browser drops a second slider, so the overlay asks for that control instead.
fn axis_index(name: &str) -> Option<u8> {
    Some(match name {
        "x" => 0, "y" => 1, "z" => 2, "rotx" => 3, "roty" => 4, "rotz" => 5, "slider1" => 6,
        _ => return None,
    })
}

#[derive(Clone, Debug, PartialEq, Eq)]
struct Device {
    /// `vid:pid`, the form the overlay matches controllers by.
    key: String,
    name: String,
}

/// `RIGHT Stick  {40C83344-0000-0000-0000-504944564944}`: the name, then product and vendor id. The tail spells PIDVID.
fn device(product: &str) -> Option<Device> {
    let (name, guid) = product.rsplit_once('{')?;
    let guid = guid.trim_end().strip_suffix('}')?.to_ascii_lowercase();
    let ids = guid.get(..8).filter(|h| h.bytes().all(|b| b.is_ascii_hexdigit()))?;
    if !guid.ends_with("-504944564944") {
        return None;
    }
    let name: String = name.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(60).collect();
    Some(Device { key: format!("{}:{}", &ids[4..], &ids[..4]), name })
}

fn attr(tag: &BytesStart<'_>, name: &str) -> Option<String> {
    let a = tag.try_get_attribute(name).ok()??;
    a.normalized_value(XmlVersion::Implicit1_0).ok().map(|v| v.into_owned())
}

/// `js2_rotz` as (2, "rotz"). A cleared binding is `js2_ `, which gives an empty name. Other devices give none.
fn joystick_input(input: &str) -> Option<(u8, String)> {
    let (n, name) = input.trim_start().strip_prefix("js")?.split_once('_')?;
    Some((n.parse().ok()?, name.trim().to_ascii_lowercase()))
}

/// The six jobs in the overlay's words, or none when the text isn't a whole controls file (the game may be writing it).
/// A job that is on a button, a hat, a key or nothing is null: the overlay asks the pilot for that one.
pub fn jobs_in(xml: &str) -> Option<Value> {
    let mut reader = Reader::from_str(xml);
    let mut devices: HashMap<u8, Device> = HashMap::new();
    let mut inverted: Vec<(u8, String)> = Vec::new();
    let mut inputs: HashMap<&'static str, Vec<(u8, String)>> = HashMap::new();
    let (mut stick, mut in_flight, mut action, mut other_profile) = (None::<u8>, false, None::<&'static str>, false);
    let mut whole = false;
    loop {
        let event = reader.read_event().ok()?;
        let open = matches!(event, Event::Start(_));
        match event {
            Event::Start(tag) | Event::Empty(tag) => {
                let name = tag.name();
                let name: &str = name.as_ref();
                if name == "ActionProfiles" {
                    other_profile = open && attr(&tag, "profileName").is_some_and(|p| !p.eq_ignore_ascii_case("default"));
                }
                if other_profile {
                    continue;
                }
                match name {
                    "options" if attr(&tag, "type").as_deref() == Some("joystick") => {
                        let n = attr(&tag, "instance").and_then(|i| i.parse().ok());
                        if let (Some(n), Some(d)) = (n, attr(&tag, "Product").as_deref().and_then(device)) {
                            devices.insert(n, d);
                        }
                        stick = if open { n } else { None };
                    }
                    "actionmap" => in_flight = open && attr(&tag, "name").as_deref() == Some("spaceship_movement"),
                    "action" if in_flight => {
                        let name = attr(&tag, "name");
                        action = JOBS.iter().find(|j| open && name.as_deref() == Some(j.action)).map(|j| j.action);
                    }
                    "rebind" => {
                        if let (Some(a), Some(i)) = (action, attr(&tag, "input").as_deref().and_then(joystick_input)) {
                            inputs.entry(a).or_default().push(i);
                        }
                    }
                    _ => {
                        if let (Some(n), Some("1")) = (stick, attr(&tag, "invert").as_deref()) {
                            inverted.push((n, name.to_owned()));
                        }
                    }
                }
            }
            Event::End(tag) => match tag.name().as_ref() {
                "options" => stick = None,
                "actionmap" => (in_flight, action) = (false, None),
                "action" => action = None,
                "ActionProfiles" => other_profile = false,
                "ActionMaps" => whole = true,
                _ => {}
            },
            Event::Eof => break,
            _ => {}
        }
    }
    if !whole {
        return None;
    }
    let mut out = Map::new();
    for j in &JOBS {
        let (n, axis) = match inputs.get(j.action) {
            // The pilot's own binding: the first one on an axis. Cleared, or on a button or a hat: not an axis.
            Some(list) => list.iter().find_map(|(n, name)| Some((*n, axis_index(name)?))).unzip(),
            None => (Some(1), j.default.and_then(axis_index)),
        };
        let found = n.and_then(|n| Some((n, devices.get(&n)?, axis?)));
        out.insert(j.word.into(), match found {
            Some((n, d, a)) => json!({ "d": d.key, "n": d.name, "i": n, "a": a, "v": inverted.iter().any(|(i, t)| *i == n && j.options.contains(&t.as_str())) }),
            None => Value::Null,
        });
    }
    Some(Value::Object(out))
}

/// The keys that change what the mouse does in a ship, for the overlay's Pitch / Yaw: its word, the game's action map
/// and action, and the key the game gives it until the pilot changes it (defaultProfile.xml, Alpha 5.0.0). Holding
/// Interact or free look takes the mouse off the ship; Cycle Mouse Mode switches VJoy and Relative and has no key at first.
const MOUSE_KEYS: [(&str, &str, &str, Option<&str>); 3] = [
    ("interact", "player_choice", "pc_interaction_mode", Some("KeyF")),
    ("look", "spaceship_view", "v_view_freelook_mode", Some("KeyZ")),
    ("mode", "spaceship_movement", "v_toggle_relative_mouse_mode", None),
];

/// What the mouse does on its own axis in a ship: on pitch and yaw beside any stick until the pilot clears it.
const MOUSE_FLIES: [&str; 2] = ["v_pitch_mouse", "v_yaw_mouse"];

/// The KeyboardEvent.code for the game's name of a key or mouse button (`f`, `lctrl`, `mouse4`). None for a wheel, a
/// combination or nothing: the overlay can't follow those.
fn key_code(name: &str) -> Option<String> {
    let b = name.as_bytes();
    if let [c] = b {
        return match c {
            b'a'..=b'z' => Some(format!("Key{}", name.to_ascii_uppercase())),
            b'0'..=b'9' => Some(format!("Digit{name}")),
            _ => None,
        };
    }
    if name.strip_prefix('f').and_then(|n| n.parse::<u8>().ok()).is_some_and(|n| (1..=24).contains(&n)) {
        return Some(name.to_ascii_uppercase());
    }
    if let Some(n) = name.strip_prefix("np_").filter(|n| n.len() == 1 && n.as_bytes()[0].is_ascii_digit()) {
        return Some(format!("Numpad{n}"));
    }
    Some(match name {
        "space" => "Space", "enter" => "Enter", "tab" => "Tab", "backspace" => "Backspace", "capslock" => "CapsLock",
        "lshift" => "ShiftLeft", "rshift" => "ShiftRight", "lctrl" => "ControlLeft", "rctrl" => "ControlRight", "lalt" => "AltLeft", "ralt" => "AltRight",
        "up" => "ArrowUp", "down" => "ArrowDown", "left" => "ArrowLeft", "right" => "ArrowRight",
        "insert" => "Insert", "delete" => "Delete", "home" => "Home", "end" => "End", "pgup" => "PageUp", "pgdn" => "PageDown", "pause" => "Pause",
        "comma" => "Comma", "period" => "Period", "slash" => "Slash", "backslash" => "Backslash", "semicolon" => "Semicolon", "apostrophe" => "Quote",
        "lbracket" => "BracketLeft", "rbracket" => "BracketRight", "minus" => "Minus", "equals" => "Equal", "tilde" => "Backquote",
        "np_add" => "NumpadAdd", "np_subtract" => "NumpadSubtract", "np_multiply" => "NumpadMultiply", "np_divide" => "NumpadDivide", "np_period" => "NumpadDecimal",
        "mouse1" => "MouseLeft", "mouse2" => "MouseRight", "mouse3" => "MouseMiddle", "mouse4" => "MouseBack", "mouse5" => "MouseForward",
        _ => return None,
    }.to_owned())
}

/// The three keys of [`MOUSE_KEYS`] as KeyboardEvent.code names, null for one the pilot cleared or the overlay can't
/// follow, and `fly`: whether the mouse is on pitch or yaw. The text is one [`jobs_in`] could read.
pub fn mouse_keys_in(xml: &str) -> Value {
    let mut keys = MOUSE_KEYS.map(|(.., default)| default.map(str::to_owned));
    let mut flies = [true; 2];
    let (mut map, mut action, mut axis, mut other_profile) = (String::new(), None::<usize>, None::<usize>, false);
    let mut reader = Reader::from_str(xml);
    while let Ok(event) = reader.read_event() {
        match event {
            Event::Start(tag) | Event::Empty(tag) => match tag.name().as_ref() {
                "ActionProfiles" => other_profile = attr(&tag, "profileName").is_some_and(|p| !p.eq_ignore_ascii_case("default")),
                "actionmap" => map = attr(&tag, "name").unwrap_or_default(),
                "action" => {
                    let name = attr(&tag, "name");
                    action = MOUSE_KEYS.iter().position(|(_, m, a, _)| !other_profile && *m == map && name.as_deref() == Some(*a));
                    axis = MOUSE_FLIES.iter().position(|a| !other_profile && map == "spaceship_movement" && name.as_deref() == Some(*a));
                }
                "rebind" => {
                    // A stick button beside the key leaves the key as it is.
                    let input = attr(&tag, "input").unwrap_or_default().to_ascii_lowercase();
                    if let (Some(i), Some(k)) = (action, input.strip_prefix("kb1_").or_else(|| input.strip_prefix("mo1_"))) {
                        keys[i] = key_code(k.trim());
                    }
                    if let (Some(i), Some(k)) = (axis, input.strip_prefix("mo1_")) {
                        flies[i] = !k.trim().is_empty();
                    }
                }
                _ => {}
            },
            Event::End(tag) if tag.name().as_ref() == "action" => (action, axis) = (None, None),
            Event::Eof => break,
            _ => {}
        }
    }
    let mut out: Map<_, _> = MOUSE_KEYS.iter().zip(keys).map(|((word, ..), k)| (word.to_string(), k.map_or(Value::Null, Value::from))).collect();
    out.insert("fly".into(), flies.contains(&true).into());
    out.into()
}

/// The newest controls file in the first of these folders' newest profiles.
fn newest(roots: &[PathBuf]) -> Option<(PathBuf, (SystemTime, u64))> {
    roots
        .iter()
        .flat_map(|r| passphrase::profile_files(r, "actionmaps.xml"))
        .filter_map(|f| {
            let m = fs::metadata(&f).ok()?;
            Some((f, (m.modified().ok()?, m.len())))
        })
        .max_by_key(|(_, (t, _))| *t)
}

/// Finds the file and reads it again only when it changed.
pub struct Watcher {
    roots: Box<dyn Fn() -> Vec<PathBuf> + Send>,
    known: Vec<PathBuf>,
    tick: u32,
    read: Option<(PathBuf, (SystemTime, u64))>,
    unreadable: u32,
}

impl Watcher {
    pub fn new(roots: impl Fn() -> Vec<PathBuf> + Send + 'static) -> Watcher {
        Watcher { roots: Box::new(roots), known: Vec::new(), tick: 0, read: None, unreadable: 0 }
    }
    /// The running game's folder, else the default installs.
    pub fn of_the_game() -> Watcher {
        let last: std::sync::Mutex<Option<PathBuf>> = std::sync::Mutex::new(None);
        Watcher::new(move || {
            let mut last = last.lock().unwrap();
            if let Some(root) = passphrase::running_root() {
                *last = Some(root);   // kept after the game closes: an install on another drive is found only this way
            }
            match &*last {
                Some(root) => vec![root.clone()],
                None => passphrase::default_roots(),
            }
        })
    }
    /// The message to send when something is new: `ok` with the jobs, `missing` (no file) or `unreadable`.
    pub fn check(&mut self) -> Option<Value> {
        if self.tick % RESCAN == 0 {
            self.known = (self.roots)();
        }
        self.tick = self.tick.wrapping_add(1);
        let Some(found) = newest(&self.known) else {
            self.read = None;
            return Some(json!({ "t": "binds", "s": "missing" }));
        };
        if self.read.as_ref() == Some(&found) {
            return None;
        }
        let text = if found.1 .1 > MAX_FILE { None } else { read_text(&found.0) };
        match text.as_deref().and_then(|t| Some((jobs_in(t)?, mouse_keys_in(t)))) {
            Some((jobs, mouse)) => {
                self.read = Some(found);
                self.unreadable = 0;
                Some(json!({ "t": "binds", "s": "ok", "jobs": jobs, "mouse": mouse }))
            }
            // Half written: the next check usually reads it. Say so only when it stays that way.
            None => {
                self.unreadable += 1;
                (self.unreadable >= 3).then(|| json!({ "t": "binds", "s": "unreadable" }))
            }
        }
    }
}

fn read_text(file: &Path) -> Option<String> {
    let text = String::from_utf8_lossy(&fs::read(file).ok()?).into_owned();
    Some(text.trim_start_matches('\u{feff}').to_owned())
}

/// Reads the file while an overlay asks for bindings, forever. The overlay hears about it only when a job changed.
pub async fn run(hub: Arc<Hub>, mut watcher: Watcher) {
    let mut clients = hub.binding_clients.subscribe();
    loop {
        if *clients.borrow_and_update() == 0 {
            if clients.changed().await.is_err() {
                return;
            }
            continue;
        }
        if let Some(message) = watcher.check() {
            hub.bindings.send_if_modified(|old| {
                let new = Some(message);
                if *old == new { false } else { *old = new; true }
            });
        }
        tokio::time::sleep(POLL).await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const LEFT: &str = r#"Product="Left Stick   {02013344-0000-0000-0000-504944564944}""#;
    const RIGHT: &str = r#"Product=" Right Stick  {40C83344-0000-0000-0000-504944564944}""#;
    const PEDALS: &str = r#"Product="Pedals  {011F231D-0000-0000-0000-504944564944}""#;

    fn file(options: &str, actions: &str) -> String {
        format!(
            r#"<ActionMaps><ActionProfiles version="1" optionsVersion="2" rebindVersion="2" profileName="default">
            <deviceoptions name="Old Stick  {{83903344-0000-0000-0000-504944564944}}"><option input="x" deadzone="0.05"/></deviceoptions>
            <options type="keyboard" instance="1" Product="Keyboard  {{6F1D2B61-D5A0-11CF-BFC7-444553540000}}"/>
            {options}<options type="joystick" instance="8"/><modifiers />
            <actionmap name="seat_general"><action name="v_roll"><rebind input="js1_x"/></action></actionmap>
            <actionmap name="spaceship_movement">{actions}</actionmap></ActionProfiles></ActionMaps>"#
        )
    }
    fn sticks() -> String {
        format!(
            r#"<options type="joystick" instance="1" {RIGHT}/>
            <options type="joystick" instance="2" {LEFT}><flight_move_strafe_vertical invert="1"/></options>
            <options type="joystick" instance="3" {PEDALS}><flight_strafe_longitudinal invert="1" exponent="2"/></options>"#
        )
    }
    fn act(name: &str, input: &str) -> String {
        format!(r#"<action name="{name}"><rebind input="{input}"/></action>"#)
    }
    fn at(v: &Value, job: &str) -> Option<(String, u64, u64, bool)> {
        let j = v[job].as_object()?;
        Some((j["d"].as_str()?.into(), j["i"].as_u64()?, j["a"].as_u64()?, j["v"].as_bool()?))
    }

    #[test]
    fn changed_binds_defaults_and_inverts_give_all_six_jobs() {
        let xml = file(&sticks(), &[act("v_roll", "js2_z"), act("v_strafe_lateral", "js2_x"), act("v_strafe_vertical", "js2_y"),
            act("v_strafe_longitudinal", "js3_x"), act("v_afterburner", "js2_button4")].concat());
        let v = jobs_in(&xml).unwrap();
        assert_eq!(at(&v, "pitch"), Some(("3344:40c8".into(), 1, 1, false)), "not in the file: the game's default");
        assert_eq!(at(&v, "yaw"), Some(("3344:40c8".into(), 1, 0, false)));
        assert_eq!(at(&v, "roll"), Some(("3344:0201".into(), 2, 2, false)));
        assert_eq!(at(&v, "lr"), Some(("3344:0201".into(), 2, 0, false)));
        assert_eq!(at(&v, "updown"), Some(("3344:0201".into(), 2, 1, true)));
        assert_eq!(at(&v, "fwd"), Some(("231d:011f".into(), 3, 0, true)));
        assert_eq!(v["pitch"]["n"], "Right Stick");
        assert_eq!(v.as_object().unwrap().len(), 6, "only the six flight jobs are passed on");
    }

    #[test]
    fn cleared_buttons_hats_modifiers_and_a_second_slider_are_left_to_the_pilot() {
        let xml = file(&sticks(), &[act("v_pitch", "js1_ "), act("v_yaw", "js1_button3"), act("v_roll", "js1_rctrl+z"),
            act("v_strafe_lateral", "js1_hat1_left"), act("v_strafe_vertical", "js2_slider2"), act("v_strafe_longitudinal", "js4_x")].concat());
        let v = jobs_in(&xml).unwrap();
        for j in &JOBS {
            assert!(v[j.word].is_null(), "{}: {}", j.word, v[j.word]);
        }
    }

    #[test]
    fn a_key_bind_leaves_the_stick_default_alone_and_no_stick_gives_nothing() {
        let v = jobs_in(&file(&sticks(), &act("v_pitch", "kb1_up"))).unwrap();
        assert_eq!(at(&v, "pitch"), Some(("3344:40c8".into(), 1, 1, false)));
        let v = jobs_in(&file("", "")).unwrap();
        assert!(JOBS.iter().all(|j| v[j.word].is_null()));
    }

    #[test]
    fn another_control_profile_in_the_file_is_not_read() {
        let mine = file(&sticks(), &act("v_roll", "js2_z"));
        let other = format!(r#"<ActionProfiles profileName="spare"><options type="joystick" instance="1" {PEDALS}/><actionmap name="spaceship_movement">{}</actionmap></ActionProfiles></ActionMaps>"#, act("v_roll", "js1_x"));
        let v = jobs_in(&mine.replace("</ActionMaps>", &other)).unwrap();
        assert_eq!(at(&v, "roll"), Some(("3344:0201".into(), 2, 2, false)));
        assert_eq!(at(&v, "yaw").unwrap().0, "3344:40c8");
    }

    #[test]
    fn the_keys_that_take_the_mouse_off_the_ship() {
        let map = |name: &str, acts: &str| format!(r#"</actionmap><actionmap name="{name}">{acts}"#);
        let keys = |acts: &str| { let v = mouse_keys_in(&file(&sticks(), acts)); [v["interact"].clone(), v["look"].clone(), v["mode"].clone()] };
        assert_eq!(keys(""), [json!("KeyF"), json!("KeyZ"), Value::Null], "not in the file: the game's defaults");
        let acts = [act("v_toggle_relative_mouse_mode", "kb1_period"), map("spaceship_view", &act("v_view_freelook_mode", "mo1_mouse4")), map("player_choice", &act("pc_interaction_mode", "js1_button6"))].concat();
        assert_eq!(keys(&acts), [json!("KeyF"), json!("MouseBack"), json!("Period")], "a stick button leaves the key alone");
        let acts = [map("spaceship_view", &act("v_view_freelook_mode", "kb1_ ")), map("player_choice", &act("pc_interaction_mode", "kb1_lalt+f"))].concat();
        assert_eq!(keys(&acts), [Value::Null, Value::Null, Value::Null], "cleared, and a combination");
        assert_eq!(keys(&map("turret", &act("pc_interaction_mode", "kb1_g")))[0], "KeyF", "another map's action");
        let fly = |acts: &str| mouse_keys_in(&file(&sticks(), acts))["fly"].clone();
        let cleared = |a: &str| act(a, "mo1_ ");
        assert_eq!(fly(""), true, "the game's default");
        assert_eq!(fly(&cleared("v_yaw_mouse")), true, "still on pitch");
        assert_eq!(fly(&[cleared("v_yaw_mouse"), cleared("v_pitch_mouse")].concat()), false, "cleared from both");
    }

    #[test]
    fn half_a_file_is_not_read() {
        let xml = file(&sticks(), &act("v_roll", "js2_z"));
        assert!(jobs_in(&xml[..xml.len() / 2]).is_none());
        assert!(jobs_in(&xml[..xml.len() - 14]).is_none());
        assert!(jobs_in("").is_none());
    }

    #[test]
    fn the_file_is_read_again_only_when_it_changes() {
        let root = std::env::temp_dir().join(format!("sot-link-binds-{}", std::process::id())).join("LIVE");
        let dir = root.join("USER").join("Client").join("0").join("Profiles").join("default");
        let r = root.clone();
        let mut w = Watcher::new(move || vec![r.clone()]);
        assert_eq!(w.check().unwrap()["s"], "missing");
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join("ActionMaps.xml"), file(&sticks(), &act("v_roll", "js2_z"))).unwrap();
        let v = w.check().unwrap();
        assert_eq!((v["s"].as_str(), v["jobs"]["roll"]["a"].as_u64()), (Some("ok"), Some(2)));
        assert!(w.check().is_none(), "unchanged: nothing to say");
        fs::write(dir.join("ActionMaps.xml"), file(&sticks(), &act("v_roll", "js2_rotz"))).unwrap();
        assert_eq!(w.check().unwrap()["jobs"]["roll"]["a"], 5);
        fs::write(dir.join("ActionMaps.xml"), "<ActionMaps><Act").unwrap();
        assert!(w.check().is_none() && w.check().is_none(), "half written: wait");
        assert_eq!(w.check().unwrap()["s"], "unreadable");
        let _ = fs::remove_dir_all(root.parent().unwrap());
    }
}
