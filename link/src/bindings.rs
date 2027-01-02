//! The pilot's flight bindings, read from the file Star Citizen keeps its controls in
//! (`USER\Client\0\Profiles\default\actionmaps.xml`), so the overlay doesn't have to ask for them (AdobeWan,
//! 2026-12-22).
//!
//! - Only the six flight jobs leave this module (which axis, hat, buttons or keys fly each, on which controller, whether
//!   the game inverts it, that axis's saturation, that move's curve, and whether the mouse flies it) and the three keys that change what the mouse does
//!   ([`MOUSE_KEYS`]), and what turns head tracking on or off ([`head_in`]). With Hide Behind the mobiGlas on, Link reads what
//!   opens the mobiGlas too ([`opens_in`]), and passes on only what is on a controller. No other binding is passed on.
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
pub(crate) const RESCAN: u32 = 5;
/// A real file is well under 1 MB; anything far larger isn't it.
pub(crate) const MAX_FILE: u64 = 16 * 1024 * 1024;

/// One flight job: the word the overlay uses, the game's action, its option tags (where Invert is kept), and the axis
/// Star Citizen gives it on joystick 1 until the pilot changes it. `ends` are the two actions a button, hat or key can do
/// instead (left, down or back first), with the game's own joystick 1 control and key for each; `mouse` is its mouse axis.
/// Defaults: defaultProfile.xml, Alpha 5.0.0.
struct Job {
    word: &'static str,
    action: &'static str,
    options: &'static [&'static str],
    default: Option<&'static str>,
    ends: [End; 2],
    mouse: Option<&'static str>,
}

struct End {
    action: &'static str,
    stick: Option<&'static str>,
    key: &'static str,
}

const fn end(action: &'static str, stick: Option<&'static str>, key: &'static str) -> End {
    End { action, stick, key }
}

const JOBS: [Job; 6] = [
    // The game's keys tip the nose like a stick does: Up pushes it down.
    Job { word: "pitch", action: "v_pitch", options: &["flight_move_pitch"], default: Some("y"),
        ends: [end("v_pitch_down", None, "up"), end("v_pitch_up", None, "down")], mouse: Some("v_pitch_mouse") },
    Job { word: "yaw", action: "v_yaw", options: &["flight_move_yaw"], default: Some("x"),
        ends: [end("v_yaw_left", None, "left"), end("v_yaw_right", None, "right")], mouse: Some("v_yaw_mouse") },
    Job { word: "roll", action: "v_roll", options: &["flight_move_roll"], default: Some("rotz"),
        ends: [end("v_roll_left", None, "q"), end("v_roll_right", None, "e")], mouse: None },
    Job { word: "lr", action: "v_strafe_lateral", options: &["flight_move_strafe_lateral"], default: None,
        ends: [end("v_strafe_left", Some("hat1_left"), "a"), end("v_strafe_right", Some("hat1_right"), "d")], mouse: None },
    Job { word: "updown", action: "v_strafe_vertical", options: &["flight_move_strafe_vertical"], default: None,
        ends: [end("v_strafe_down", Some("button10"), "lctrl"), end("v_strafe_up", Some("button9"), "space")], mouse: None },
    // Forward and back: the game calls it a strafe, the flight model calls it the throttle.
    Job { word: "fwd", action: "v_strafe_longitudinal", options: &["flight_strafe_longitudinal", "flight_move_strafe_longitudinal"], default: None,
        ends: [end("v_strafe_back", None, "s"), end("v_strafe_forward", None, "w")], mouse: None },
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

pub(crate) fn attr(tag: &BytesStart<'_>, name: &str) -> Option<String> {
    let a = tag.try_get_attribute(name).ok()??;
    a.normalized_value(XmlVersion::Implicit1_0).ok().map(|v| v.into_owned())
}

/// `js2_rotz` as (2, "rotz"). A cleared binding is `js2_ `, which gives an empty name. Other devices give none.
fn joystick_input(input: &str) -> Option<(u8, String)> {
    let (n, name) = input.trim_start().strip_prefix("js")?.split_once('_')?;
    Some((n.parse().ok()?, name.trim().to_ascii_lowercase()))
}

/// A stick's button or first hat in the overlay's words: `button9` is `b8` (counted from 0, as a browser does) and
/// `hat1_left` is `hl`. None for what a browser doesn't show: buttons past 32, a second hat, a combination.
fn stick_control(name: &str) -> Option<String> {
    if let Some(n) = name.strip_prefix("button").and_then(|n| n.parse::<u8>().ok()) {
        return (1..=32).contains(&n).then(|| format!("b{}", n - 1));
    }
    let way = name.strip_prefix("hat1_")?;
    ["up", "down", "left", "right"].contains(&way).then(|| format!("h{}", &way[..1]))
}

/// What the file says about flying: the joysticks by number, the options the game inverts, and each flight action's own
/// inputs (`js2_z`), in lower case. An action that isn't here still has the game's default.
#[derive(Default)]
struct Flight {
    devices: HashMap<u8, Device>,
    inverted: Vec<(u8, String)>,
    /// How far an axis travels for full input, by device key and axis: 0.85 is full at 85%. The game keeps it per device,
    /// under its exact USB id, so a block an older firmware's id left behind doesn't count for the stick as it is now.
    saturation: HashMap<(String, u8), f64>,
    /// How a push is shaped, by joystick number and option (`flight_move_roll`): see [`curve`].
    curves: HashMap<(u8, String), Shape>,
    inputs: HashMap<String, Vec<String>>,
}

/// A curve as the game writes it: `exponent="2"`, or the points the pilot dragged, `<point in="0.2" out="0.3"/>`, for one
/// half of the axis.
#[derive(Default)]
struct Shape {
    exponent: Option<f64>,
    points: Vec<(f64, f64)>,
}

/// More points than a pilot drags by hand: not a curve this knows.
const MAX_POINTS: usize = 32;

/// The curve in the overlay's words: the exponent, or `[[in, out], ...]` from left to right. None for a straight line and
/// for numbers that make no curve.
fn curve(shape: &Shape) -> Option<Value> {
    let round = |v: f64| (v * 10000.0).round() / 10000.0;
    if shape.points.is_empty() {
        return shape.exponent.map(round).filter(|e| *e > 0.0 && *e <= 20.0 && *e != 1.0).map(Value::from);
    }
    if shape.points.len() > MAX_POINTS || shape.points.iter().any(|(i, o)| !(0.0..=1.0).contains(i) || !(0.0..=1.0).contains(o)) {
        return None;
    }
    let mut points: Vec<_> = shape.points.iter().map(|(i, o)| (round(*i), round(*o))).collect();
    points.sort_by(|a, b| a.0.total_cmp(&b.0));
    points.iter().any(|(i, o)| i != o).then(|| points.iter().map(|(i, o)| json!([i, o])).collect())
}

/// None when the text isn't a whole controls file (the game may be writing it).
fn flight(xml: &str) -> Option<Flight> {
    let mut reader = Reader::from_str(xml);
    let mut out = Flight::default();
    let (mut stick, mut in_flight, mut action, mut other_profile) = (None::<u8>, false, None::<String>, false);
    let mut tuned = None::<String>;   // the device whose deviceoptions these are
    let mut shaped = None::<String>;   // the option whose curve points these are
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
                            out.devices.insert(n, d);
                        }
                        stick = if open { n } else { None };
                    }
                    "deviceoptions" => tuned = attr(&tag, "name").as_deref().and_then(device).filter(|_| open).map(|d| d.key),
                    "option" => {
                        let axis = attr(&tag, "input").and_then(|i| axis_index(&i.to_ascii_lowercase()));
                        let full = attr(&tag, "saturation").and_then(|s| s.parse::<f64>().ok());
                        if let (Some(d), Some(a), Some(s)) = (&tuned, axis, full) {
                            out.saturation.insert((d.clone(), a), (s * 1000.0).round() / 1000.0);
                        }
                    }
                    "actionmap" => in_flight = open && attr(&tag, "name").as_deref() == Some("spaceship_movement"),
                    "action" if in_flight => action = attr(&tag, "name").filter(|_| open),
                    "rebind" => {
                        if let (Some(a), Some(i)) = (&action, attr(&tag, "input")) {
                            out.inputs.entry(a.clone()).or_default().push(i.trim_start().to_ascii_lowercase());
                        }
                    }
                    "nonlinearity_curve" => {}
                    "point" => {
                        let at = |k| attr(&tag, k).and_then(|v| v.parse::<f64>().ok()).unwrap_or(-1.0);   // -1: not a curve
                        if let (Some(n), Some(o)) = (stick, &shaped) {
                            let shape = out.curves.entry((n, o.clone())).or_default();
                            if shape.points.len() <= MAX_POINTS {
                                shape.points.push((at("in"), at("out")));
                            }
                        }
                    }
                    _ => {
                        if let Some(n) = stick {
                            if attr(&tag, "invert").as_deref() == Some("1") {
                                out.inverted.push((n, name.to_owned()));
                            }
                            if let Some(e) = attr(&tag, "exponent").and_then(|e| e.parse().ok()) {
                                out.curves.entry((n, name.to_owned())).or_default().exponent = Some(e);
                            }
                            shaped = open.then(|| name.to_owned());
                        }
                    }
                }
            }
            Event::End(tag) => match tag.name().as_ref() {
                "options" => (stick, shaped) = (None, None),
                "deviceoptions" => tuned = None,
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
    whole.then_some(out)
}

impl Flight {
    /// The pilot's own joystick inputs for an action; None when the game's default still stands.
    fn sticks(&self, action: &str) -> Option<Vec<(u8, String)>> {
        let own: Vec<_> = self.inputs.get(action)?.iter().filter_map(|i| joystick_input(i)).collect();
        (!own.is_empty()).then_some(own)
    }
    /// The pilot's own key or mouse input for an action (`kb1_`, `mo1_`), empty when cleared; None: the default stands.
    fn own(&self, action: &str, device: &str) -> Option<&str> {
        self.inputs.get(action)?.iter().find_map(|i| i.strip_prefix(device)).map(str::trim)
    }
    fn axis(&self, job: &Job, n: u8, axis: u8) -> Option<Value> {
        let d = self.devices.get(&n)?;
        let v = self.inverted.iter().any(|(i, t)| *i == n && job.options.contains(&t.as_str()));
        let mut out = json!({ "d": d.key, "n": d.name, "i": n, "a": axis, "v": v });
        if let Some(s) = self.saturation.get(&(d.key.clone(), axis)).filter(|s| **s > 0.0 && **s < 1.0) {
            out["s"] = (*s).into();
        }
        if let Some(c) = job.options.iter().find_map(|o| curve(self.curves.get(&(n, (*o).to_owned()))?)) {
            out["c"] = c;
        }
        Some(out)
    }
    /// Whether the pilot put something of their own on this control of joystick 1: the game's default there gives way.
    fn taken(&self, control: &str) -> bool {
        self.inputs.values().flatten().filter_map(|i| joystick_input(i)).any(|(n, c)| n == 1 && c == control)
    }
}

/// The six jobs in the overlay's words, as Link has sent them since 0.2.0: only the axis of each. A job that is on a button,
/// a hat, a key or nothing is null. Overlays that know [`sources_in`] use that instead.
pub fn jobs_in(xml: &str) -> Option<Value> {
    let f = flight(xml)?;
    let mut out = Map::new();
    for j in &JOBS {
        let (n, axis) = match f.sticks(j.action) {
            // The pilot's own binding: the first one on an axis. Cleared, or on a button or a hat: not an axis.
            Some(list) => list.iter().find_map(|(n, name)| Some((*n, axis_index(name)?))).unzip(),
            None => (Some(1), j.default.and_then(axis_index)),
        };
        out.insert(j.word.into(), n.zip(axis).and_then(|(n, a)| f.axis(j, n, a)).unwrap_or(Value::Null));
    }
    Some(Value::Object(out))
}

/// Everything that can fly each of the six jobs, the likeliest first (AdobeWan's yes to the plan, 2026-12-27):
///
/// 1. what the pilot set on a stick: an axis, a hat or two buttons;
/// 2. the game's own default on joystick 1, unless the pilot put something else on that control;
/// 3. the mouse, for pitch and yaw, unless the pilot cleared it;
/// 4. two keys (or mouse buttons).
///
/// Each is one of `{d,n,i,a,v}` (an axis, as in [`jobs_in`], with `s` when its saturation is below 1 and `c` when the move has a [`curve`]), `{d,n,i,b}` (two of a stick's buttons or hat directions, left,
/// down or back first), `{m}` (the mouse), `{k}` (two keys) or `{u}`: the pilot set something the overlay can't show, so it
/// asks. `g` marks the game's own default.
pub fn sources_in(xml: &str) -> Option<Value> {
    let f = flight(xml)?;
    let js1 = f.devices.contains_key(&1);
    let mut out = Map::new();
    for j in &JOBS {
        let (mut own, mut game) = (Vec::new(), Vec::new());
        let mark = |mut v: Value| { v["g"] = true.into(); v };
        match f.sticks(j.action) {
            Some(list) => {
                let set = list.iter().filter(|(n, c)| !c.is_empty() && f.devices.contains_key(n));
                own.extend(set.map(|(n, c)| axis_index(c).and_then(|a| f.axis(j, *n, a)).unwrap_or(json!({ "u": true }))));
            }
            None => game.extend(j.default.filter(|c| js1 && !f.taken(c)).and_then(axis_index).and_then(|a| f.axis(j, 1, a)).map(mark)),
        }
        // Each end on a stick: its number and control (none: one the overlay can't show), and whether the pilot set it.
        let ends = j.ends.each_ref().map(|e| match f.sticks(e.action) {
            Some(list) => list.into_iter().find(|(n, c)| !c.is_empty() && f.devices.contains_key(n)).map(|(n, c)| (n, stick_control(&c), true)),
            None => e.stick.filter(|c| js1 && !f.taken(c)).map(|c| (1, stick_control(c), false)),
        });
        if let [Some((n, a, x)), Some((m, b, y))] = ends {
            let both = a.zip(b).filter(|_| n == m).map(|(a, b)| {
                let d = &f.devices[&n];
                json!({ "d": d.key, "n": d.name, "i": n, "b": [a, b] })
            });
            if x || y { own.push(both.unwrap_or(json!({ "u": true }))) } else { game.extend(both.map(mark)) }
        }
        if let Some(a) = j.mouse {
            match f.own(a, "mo1_") {
                None => game.push(json!({ "m": true, "g": true })),
                Some("") => {}
                Some(_) => game.push(json!({ "m": true })),
            }
        }
        let keys = j.ends.each_ref().map(|e| {
            let own = f.own(e.action, "kb1_").or_else(|| f.own(e.action, "mo1_"));
            (key_code(own.unwrap_or(e.key)), own.is_none())
        });
        if let [(Some(a), x), (Some(b), y)] = keys {
            let v = json!({ "k": [a, b] });
            game.push(if x && y { mark(v) } else { v });
        }
        own.append(&mut game);
        out.insert(j.word.into(), own.into());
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

/// The game's Enable Head Tracking (Toggle), for Stay on the Dash (AdobeWan, 2026-12-28: "pull that when you pull
/// keybindings and do it for all input types"), and the key it has until the pilot changes it (defaultProfile.xml, Alpha 4.10.2).
const HEAD: (&str, &str, &str) = ("player_input_optical_tracking", "headtrack_enabled", "NumpadDivide");

/// The game's name for a gamepad button as a browser's standard mapping numbers it (`b0` is A).
fn pad_control(name: &str) -> Option<String> {
    const NAMES: [&str; 16] = ["a", "b", "x", "y", "shoulderl", "shoulderr", "triggerl_btn", "triggerr_btn", "back", "start", "thumbl", "thumbr", "dpad_up", "dpad_down", "dpad_left", "dpad_right"];
    NAMES.iter().position(|n| *n == name).map(|i| format!("b{i}"))
}

/// Everything that turns head tracking on or off in the game: keys, mouse buttons, stick buttons and hats, gamepad buttons.
/// Each is `{ b }`, a KeyboardEvent.code, or a button or hat of the controller `d` (`gp`: a gamepad; `i`: its number in the
/// game), with `w`, what is held with it, and `x`, what makes it another binding of the pilot's when held: with Right Ctrl +
/// button 18 on something else, button 18 alone counts only without Right Ctrl. One the overlay can't follow is left out.
pub fn head_in(xml: &str) -> Value {
    pushes(xml, |map, action| map == HEAD.0 && action == HEAD.1, &[("kb", HEAD.2, &[])])
}

/// What opens the mobiGlas or goes straight to one of its apps, for Hide Behind the mobiGlas (AdobeWan, 2026-12-30: "mobiglass
/// tabs have multiple bindings"): the game's action maps, its action, and the key it has until the pilot changes it. The three
/// actions the game files under mobiGlas and that open it (defaultProfile.xml, Alpha 4.10.2): mobiGlas, Map and CommLink App.
const OPENS: [(&[&str], &str, &str); 3] = [
    (&["player", "spaceship_hud", "vehicle_general"], "mobiglas", "F1"),
    (&["player", "spaceship_hud", "vehicle_general"], "v_starmap", "F2"),
    (&["default"], "toggle_contact", "F11"),
];

/// Everything bound to [`OPENS`], on foot, in a ship and in a ground vehicle, as [`head_in`] has it. An empty text gives the
/// game's own keys.
pub fn opens_in(xml: &str) -> Value {
    let mut out: Vec<Value> = Vec::new();
    for (maps, action, key) in OPENS {
        // A gamepad opens the mobiGlas, and holding the same two buttons the Map, with LB and Back.
        let pad: (&str, &str, &[&str]) = ("gp", "b8", &["b4"]);
        let game = [("kb", key, &[][..]), pad];
        for map in maps {
            let Value::Array(found) = pushes(xml, |m, a| m == *map && a == action, if action == "toggle_contact" { &game[..1] } else { &game }) else { continue };
            for v in found {
                if !out.contains(&v) { out.push(v); }
            }
        }
    }
    out.into()
}

/// The inputs of the action `is` picks, and of the game's `defaults` (the kind of device, the control, what is held with it)
/// those the pilot didn't replace.
fn pushes(xml: &str, is: impl Fn(&str, &str) -> bool, defaults: &[(&str, &str, &[&str])]) -> Value {
    let mut devices: HashMap<u8, Device> = HashMap::new();
    let (mut all, mut own) = (Vec::<String>::new(), Vec::<String>::new());
    let (mut map, mut ours, mut other_profile) = (String::new(), false, false);
    let mut reader = Reader::from_str(xml);
    while let Ok(event) = reader.read_event() {
        match event {
            Event::Start(tag) | Event::Empty(tag) => match tag.name().as_ref() {
                "ActionProfiles" => other_profile = attr(&tag, "profileName").is_some_and(|p| !p.eq_ignore_ascii_case("default")),
                "options" if !other_profile && attr(&tag, "type").as_deref() == Some("joystick") => {
                    if let (Some(n), Some(d)) = (attr(&tag, "instance").and_then(|i| i.parse().ok()), attr(&tag, "Product").as_deref().and_then(device)) {
                        devices.insert(n, d);
                    }
                }
                "actionmap" => map = attr(&tag, "name").unwrap_or_default(),
                "action" => ours = attr(&tag, "name").is_some_and(|a| is(&map, &a)),
                "rebind" if !other_profile => {
                    let input = attr(&tag, "input").unwrap_or_default().trim_start().to_ascii_lowercase();
                    if ours {
                        own.push(input.clone());
                    }
                    all.push(input);
                }
                _ => {}
            },
            Event::End(tag) if tag.name().as_ref() == "action" => ours = false,
            Event::Eof => break,
            _ => {}
        }
    }
    let mut out: Vec<Value> = own.iter().filter_map(|input| {
        let (dev, name) = input.split_once('_')?;
        let (held, last) = name.trim().rsplit_once('+').map_or((None, name.trim()), |(h, l)| (Some(h), l));
        // A modifier is a key, or another button of the same controller.
        let control = |c: &str| match dev.get(..2).unwrap_or("") {
            "js" => stick_control(c),
            "gp" => pad_control(c),
            _ => key_code(c),
        };
        let any = |c: &str| control(c).or_else(|| key_code(c));
        let with: Vec<&str> = held.map_or(vec![], |h| h.split('+').collect());
        let mut other: Vec<String> = all.iter()
            .filter_map(|i| i.split_once('_').filter(|(d, _)| *d == dev)?.1.trim().rsplit_once('+').filter(|(_, l)| *l == last))
            .flat_map(|(h, _)| h.split('+')).filter(|m| !with.contains(m)).filter_map(any).collect();
        other.sort();
        other.dedup();
        let mut v = json!({ "b": control(last)?, "w": with.into_iter().map(any).collect::<Option<Vec<_>>>()?, "x": other });
        if let Some(n) = dev.strip_prefix("js").and_then(|n| n.parse::<u8>().ok()) {
            let d = devices.get(&n)?;
            v["d"] = d.key.clone().into();
            v["i"] = n.into();
        } else if dev.starts_with("gp") {
            v["d"] = "gp".into();
        }
        Some(v)
    }).collect();
    // The game writes down only what the pilot changed: its own key stands until they set or clear a key.
    for (kind, b, w) in defaults {
        if !own.iter().any(|i| i.starts_with(kind) || (*kind == "kb" && i.starts_with("mo"))) {
            let mut v = json!({ "b": b, "w": w, "x": [] });
            if *kind == "gp" { v["d"] = "gp".into(); }
            out.push(v);
        }
    }
    out.into()
}

/// The newest file of this name in these folders' profiles.
pub(crate) fn newest(roots: &[PathBuf], name: &str) -> Option<(PathBuf, (SystemTime, u64))> {
    roots
        .iter()
        .flat_map(|r| passphrase::profile_files(r, name))
        .filter_map(|f| {
            let m = fs::metadata(&f).ok()?;
            Some((f, (m.modified().ok()?, m.len())))
        })
        .max_by_key(|(_, (t, _))| *t)
}

/// The running game's folder, else the default installs.
pub(crate) fn game_roots() -> impl Fn() -> Vec<PathBuf> + Send {
    let last: std::sync::Mutex<Option<PathBuf>> = std::sync::Mutex::new(None);
    move || {
        let mut last = last.lock().unwrap();
        if let Some(root) = passphrase::running_root() {
            *last = Some(root);   // kept after the game closes: an install on another drive is found only this way
        }
        match &*last {
            Some(root) => vec![root.clone()],
            None => passphrase::default_roots(),
        }
    }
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
    pub fn of_the_game() -> Watcher {
        Watcher::new(game_roots())
    }
    fn find(&mut self) -> Option<(PathBuf, (SystemTime, u64))> {
        if self.tick % RESCAN == 0 {
            self.known = (self.roots)();
        }
        self.tick = self.tick.wrapping_add(1);
        newest(&self.known, "actionmaps.xml")
    }
    /// What opens the mobiGlas ([`opens_in`]), when the file is new or changed. No file: the game's own keys.
    pub fn opens(&mut self) -> Option<Value> {
        let Some(found) = self.find() else {
            self.read = None;
            return Some(opens_in(""));
        };
        if self.read.as_ref() == Some(&found) || found.1 .1 > MAX_FILE {
            return None;
        }
        let text = read_text(&found.0).filter(|t| t.contains("</ActionMaps>"))?;   // half written: the next check reads it
        self.read = Some(found);
        Some(opens_in(&text))
    }
    /// The message to send when something is new: `ok` with the jobs, `missing` (no file) or `unreadable`.
    pub fn check(&mut self) -> Option<Value> {
        let Some(found) = self.find() else {
            self.read = None;
            return Some(json!({ "t": "binds", "s": "missing" }));
        };
        if self.read.as_ref() == Some(&found) {
            return None;
        }
        let text = if found.1 .1 > MAX_FILE { None } else { read_text(&found.0) };
        match text.as_deref().and_then(|t| Some((jobs_in(t)?, sources_in(t)?, mouse_keys_in(t), head_in(t)))) {
            Some((jobs, from, mouse, head)) => {
                self.read = Some(found);
                self.unreadable = 0;
                Some(json!({ "t": "binds", "s": "ok", "jobs": jobs, "from": from, "mouse": mouse, "head": head }))
            }
            // Half written: the next check usually reads it. Say so only when it stays that way.
            None => {
                self.unreadable += 1;
                (self.unreadable >= 3).then(|| json!({ "t": "binds", "s": "unreadable" }))
            }
        }
    }
}

pub(crate) fn read_text(file: &Path) -> Option<String> {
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
    fn what_turns_head_tracking_on_or_off_on_every_kind_of_input() {
        let head = |acts: &str, other: &str| head_in(&file(&sticks(), &format!(r#"{other}</actionmap><actionmap name="player_input_optical_tracking">{acts}"#)));
        let key = |k: &str| json!({ "b": k, "w": [], "x": [] });
        assert_eq!(head("", ""), json!([key("NumpadDivide")]), "not in the file: the game's default");
        let set = |inputs: &[&str]| format!(r#"<action name="headtrack_enabled">{}</action>"#, inputs.iter().map(|i| format!(r#"<rebind input="{i}"/>"#)).collect::<String>());
        // As in AdobeWan's own file: a key, a stick button, and the same button with Right Ctrl on the recenter.
        let v = head(&(set(&["kb1_pause", "js2_button18"]) + &act("headtrack_recenter_device", "js2_rctrl+button18")), "");
        assert_eq!(v, json!([key("Pause"), { "b": "b17", "w": [], "x": ["ControlRight"], "d": v[1]["d"], "i": 2 }]));
        assert_eq!(head(&set(&["js1_button18"]), &act("v_roll", "js2_rctrl+button18"))[0]["x"], json!([]), "another stick's");
        assert_eq!(head(&set(&["mo1_mouse4"]), ""), json!([key("MouseBack")]));
        assert_eq!(head(&set(&["gp1_shoulderl+dpad_up", "kb1_ "]), ""), json!([{ "b": "b12", "w": ["b4"], "x": [], "d": "gp" }]), "a gamepad, its key cleared");
        assert_eq!(head(&set(&["js1_lalt+hat1_up", "kb1_lalt+h"]), "")[0]["b"], "hu");
        assert_eq!(head(&set(&["js1_lalt+hat1_up", "kb1_lalt+h"]), "")[1], json!({ "b": "KeyH", "w": ["AltLeft"], "x": [] }));
        assert_eq!(head(&set(&["mo1_mwheel_up", "js9_button1"]), ""), json!([]), "a wheel, and a stick that isn't listed");
        assert_eq!(head_in(&file(&sticks(), &act("headtrack_enabled", "kb1_g"))), json!([key("NumpadDivide")]), "another map's action");
    }

    #[test]
    fn everything_that_opens_the_mobiglas_or_one_of_its_apps() {
        let key = |k: &str| json!({ "b": k, "w": [], "x": [] });
        let pad = json!({ "b": "b8", "w": ["b4"], "x": [], "d": "gp" });
        assert_eq!(opens_in(""), json!([key("F1"), pad, key("F2"), key("F11")]), "no file: the game's own");
        let hud = |acts: &str| opens_in(&file(&sticks(), &format!(r#"</actionmap><actionmap name="spaceship_hud">{acts}"#)));
        // In the ship on a stick button and another key; on foot F1 stays.
        let set = r#"<action name="mobiglas"><rebind input="js2_button5"/><rebind input="kb1_lalt+m"/></action>"#;
        let v = hud(set);
        let codes: Vec<&str> = v.as_array().unwrap().iter().map(|o| o["b"].as_str().unwrap()).collect();
        assert_eq!(codes, ["F1", "b8", "b4", "KeyM", "F2", "F11"]);
        assert_eq!((v[2]["i"].as_u64(), &v[3]["w"]), (Some(2), &json!(["AltLeft"])));
        assert_eq!(hud(&act("v_weapon_cycle", "kb1_f9")), opens_in(""), "another action");
    }

    /// Each source in short: `js2:a3` (an axis), `js1:hl/hr`, `mouse`, `KeyA/KeyD`, `?`; `*` marks the pilot's own.
    fn sources(options: &str, actions: &str) -> HashMap<String, String> {
        let v = sources_in(&file(options, actions)).unwrap();
        let pair = |v: &Value| format!("{}/{}", v[0].as_str().unwrap(), v[1].as_str().unwrap());
        let short = |s: &Value| {
            let own = if s["g"] == true { "" } else { "*" };
            let what = if s["u"] == true { return "?".into() } else if s["m"] == true { "mouse".into() } else if s["k"].is_array() { pair(&s["k"]) }
                else if s["b"].is_array() { format!("js{}:{}", s["i"], pair(&s["b"])) } else { format!("js{}:a{}", s["i"], s["a"]) };
            what + own
        };
        v.as_object().unwrap().iter().map(|(k, l)| (k.clone(), l.as_array().unwrap().iter().map(short).collect::<Vec<String>>().join(" "))).collect()
    }

    #[test]
    fn a_stick_nobody_changed_flies_with_the_games_defaults() {
        let s = sources(&format!(r#"<options type="joystick" instance="1" {RIGHT}/>"#), "");
        assert_eq!(s["pitch"], "js1:a1 mouse ArrowUp/ArrowDown");
        assert_eq!(s["yaw"], "js1:a0 mouse ArrowLeft/ArrowRight");
        assert_eq!(s["roll"], "js1:a5 KeyQ/KeyE");
        assert_eq!(s["lr"], "js1:hl/hr KeyA/KeyD");
        assert_eq!(s["updown"], "js1:b9/b8 ControlLeft/Space");
        assert_eq!(s["fwd"], "KeyS/KeyW");
        assert_eq!(s.len(), 6, "only the six flight jobs are passed on");
    }

    #[test]
    fn a_stick_that_strafes_leaves_pitch_and_yaw_to_the_mouse() {
        let one = format!(r#"<options type="joystick" instance="1" {LEFT}/>"#);
        let strafes = [act("v_strafe_lateral", "js1_x"), act("v_strafe_vertical", "js1_y")].concat();
        let s = sources(&one, &strafes);
        assert_eq!((s["pitch"].as_str(), s["yaw"].as_str()), ("mouse ArrowUp/ArrowDown", "mouse ArrowLeft/ArrowRight"));
        assert_eq!(s["lr"], "js1:a0* js1:hl/hr KeyA/KeyD");
        let s = sources(&one, &[strafes, act("v_pitch", "js1_ "), act("v_yaw", "js1_ "), act("v_yaw_mouse", "mo1_ ")].concat());
        assert_eq!((s["pitch"].as_str(), s["yaw"].as_str()), ("mouse ArrowUp/ArrowDown", "ArrowLeft/ArrowRight"), "cleared from both");
    }

    #[test]
    fn hats_buttons_and_keys_the_pilot_set_come_first() {
        let s = sources(&sticks(), &[act("v_strafe_left", "js2_hat1_left"), act("v_strafe_right", "js2_hat1_right"), act("v_strafe_up", "js2_button12"),
            act("v_strafe_down", "js2_button11"), act("v_roll_left", "js1_button2"), act("v_roll_right", "js1_button3"), act("v_strafe_forward", "kb1_t"), act("v_strafe_back", "mo1_mouse4")].concat());
        assert_eq!(s["lr"], "js2:hl/hr* KeyA/KeyD");
        assert_eq!(s["updown"], "js2:b10/b11* ControlLeft/Space");
        assert_eq!(s["roll"], "js1:b1/b2* js1:a5 KeyQ/KeyE", "the pilot's buttons before the game's twist");
        assert_eq!(s["fwd"], "MouseBack/KeyT*");
    }

    #[test]
    fn what_the_overlay_cannot_show_is_said_and_not_skipped() {
        let s = sources(&sticks(), &[act("v_strafe_vertical", "js2_slider2"), act("v_roll", "js1_rctrl+z"), act("v_strafe_left", "js2_hat2_left"), act("v_strafe_right", "js2_hat2_right"),
            act("v_strafe_longitudinal", "js4_x"), act("v_strafe_back", "kb1_ ")].concat());
        assert!(s["updown"].starts_with("? "), "{}", s["updown"]);
        assert!(s["roll"].starts_with("? "), "{}", s["roll"]);
        assert!(s["lr"].starts_with("? "), "{}", s["lr"]);
        assert_eq!(s["fwd"], "", "a stick that isn't in the file, and a cleared key");
        let s = sources("", "");
        assert_eq!((s["pitch"].as_str(), s["lr"].as_str()), ("mouse ArrowUp/ArrowDown", "KeyA/KeyD"), "no stick at all");
    }

    #[test]
    fn saturation_goes_with_the_axis_of_the_stick_with_that_very_id() {
        // As the game writes it: a line for each half, and the block of the stick's old firmware id still there.
        let block = |guid: &str, s: &str| format!(r#"<deviceoptions name="Left Stick  {{{guid}-0000-0000-0000-504944564944}}"><option input="x" deadzone="0.05"/><option input="x" saturation="{s}"/><option input="x" saturation="{s}"/><option input="z" saturation="1"/></deviceoptions>"#);
        let acts = [act("v_strafe_lateral", "js2_x"), act("v_strafe_vertical", "js2_y"), act("v_roll", "js2_z")].concat();
        let read = |blocks: &str| jobs_in(&file(&format!("{blocks}{}", sticks()), &acts)).unwrap();
        let v = read(&[block("02013344", "0.85000002"), block("83903344", "0.5")].concat());
        assert_eq!(v["lr"]["s"], 0.85);
        assert!(v["updown"].get("s").is_none() && v["roll"].get("s").is_none() && v["yaw"].get("s").is_none(), "nothing set, 100%, and another stick");
        assert!(read(&block("83903344", "0.5"))["lr"].get("s").is_none(), "only under the old id");
        assert!(read(&block("02013344", "0"))["lr"].get("s").is_none(), "no way to divide by it");
    }

    /// AdobeWan, 2027-01-02: "Incorporate the saturation and curves of all inputs from Star Citizen Settings".
    #[test]
    fn a_curve_goes_with_the_move_on_the_joystick_number_it_was_set_for() {
        let acts = [act("v_roll", "js2_z"), act("v_strafe_lateral", "js2_x"), act("v_strafe_longitudinal", "js3_x")].concat();
        let read = |left: &str| {
            let all = format!(
                r#"<options type="gamepad" instance="2"><flight_move_roll exponent="3"/></options>
                <options type="joystick" instance="1" {RIGHT}><flight_move_roll exponent="2.5"/><flight_move_yaw exponent="1"/></options>
                <options type="joystick" instance="2" {LEFT}>{left}</options>
                <options type="joystick" instance="3" {PEDALS}><flight_strafe_longitudinal invert="1" exponent="2"/></options>"#
            );
            jobs_in(&file(&all, &acts)).unwrap()
        };
        let v = read("");
        assert_eq!((v["fwd"]["c"].as_f64(), v["fwd"]["v"].as_bool()), (Some(2.0), Some(true)));
        assert!(v["roll"].get("c").is_none(), "set for joystick 1 and for a gamepad, and joystick 2 rolls");
        assert!(v["yaw"].get("c").is_none(), "1 is a straight line");
        let points = |p: &str| format!(r#"<flight_move_strafe_lateral invert="1"><nonlinearity_curve>{p}</nonlinearity_curve></flight_move_strafe_lateral><flight_move_roll exponent="1.3000001"/>"#);
        let v = read(&points(r#"<point in="0" out="0"/><point in="0.82027185" out="0.68468004"/><point in="0.20035715" out="0.30950743"/><point in="1" out="1"/>"#));
        assert_eq!(v["lr"]["c"], json!([[0.0, 0.0], [0.2004, 0.3095], [0.8203, 0.6847], [1.0, 1.0]]));
        assert_eq!((v["lr"]["v"].as_bool(), v["roll"]["c"].as_f64()), (Some(true), Some(1.3)));
        for p in ["", r#"<point in="0.5" out="0.5"/>"#, r#"<point in="0.5" out="7"/>"#, r#"<point in="x" out="0.2"/>"#, &r#"<point in="0.5" out="0.2"/>"#.repeat(40)] {
            assert!(read(&points(p))["lr"].get("c").is_none(), "no curve: {p}");
        }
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
