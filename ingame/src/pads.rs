//! Controllers read by the app itself, for the page.
//!
//! WebView2's own Gamepad API proved unreliable in this window (AdobeWan's sticks and pedals weren't seen at all in
//! the 2.0.0 In-Game app), so the app reads them the way Chromium does and hands the page the same shape of data:
//!
//! - HID sticks, throttles, pedals and button boxes through Windows Raw Input, registered with RIDEV_INPUTSINK so they
//!   keep arriving while the game has focus. Axes, buttons and ids follow Chromium's RawInputDataFetcher, so a layout
//!   bound in OBS (which uses the same code) finds the same device, axis numbers and button numbers here.
//! - Xbox-style pads through XInput, in the standard gamepad mapping.
//!
//! This file holds the parts that don't need Windows, so they are tested on any machine. hid_win.rs does the reading.

use serde_json::{json, Value};

/// Slots the app hands out. The page has no limit of its own; Chromium's is four.
pub const MAX_PADS: usize = 8;
/// Chromium's Gamepad::kAxesLengthCap and kButtonsLengthCap.
pub const AXES_CAP: usize = 16;
pub const BUTTONS_CAP: usize = 128;

pub const GENERIC_DESKTOP: u16 = 0x01;
pub const GAME_CONTROLS: u16 = 0x05;
pub const BUTTON_PAGE: u16 = 0x09;
/// Usage X; Y, Z, Rx, Ry, Rz, Slider, Dial, Wheel and Hat Switch follow, so an axis's number is its usage minus this.
pub const AXIS_USAGE_MIN: u16 = 0x30;
/// Joystick, Gamepad and Multi-axis Controller: the top-level usages Chromium (and so OBS) treats as controllers.
pub const PAD_USAGES: [u16; 3] = [0x04, 0x05, 0x08];

pub fn is_pad_usage(page: u16, usage: u16) -> bool {
    page == GENERIC_DESKTOP && PAD_USAGES.contains(&usage)
}

/// Why a HID controller is left to another path, from its device path (Chromium's own rules).
pub fn skip_reason(path: &str) -> Option<&'static str> {
    let up = path.to_ascii_uppercase();
    if up.contains("IG_") {
        Some("Xbox-style pad: read through XInput instead")
    } else if up.starts_with(r"\\?\HID#VEN_") {
        Some("built-in (I2C/PCI) device, which Chromium skips too")
    } else if up == r"\\?\VIRTUAL_DIGITIZER" {
        Some("virtual digitizer")
    } else {
        None
    }
}

/// "VID_044F&PID_B10A" from a device path, the only part of the path a report shows.
pub fn vid_pid_of(path: &str) -> String {
    let up = path.to_ascii_uppercase();
    match up.find("VID_") {
        Some(i) => up[i..].chars().take_while(|c| *c != '#' && *c != '\\').take(17).collect(),
        None => String::from("no VID/PID in its path"),
    }
}

/// Chromium's NormalizeAxis: min..max to -1..1. Out-of-range values (a hat at rest) stay out of range on purpose.
pub fn normalize(v: f64, min: f64, max: f64) -> f32 {
    if min == max {
        return 0.0;
    }
    ((2.0 * (v - min) / (max - min)) - 1.0) as f32
}

/// The lowest `bits` bits set; `bits` may be 32.
pub fn bitmask(bits: u16) -> u32 {
    ((1u64 << bits.min(32)) - 1) as u32
}

/// `v` as a signed `bits`-bit value.
pub fn sign_extend(v: u32, bits: u16) -> i32 {
    if bits == 0 || bits >= 32 {
        return v as i32;
    }
    let mask = 1u32 << (bits - 1);
    ((v ^ mask) as i32).wrapping_sub(mask as i32)
}

/// One value item, as HidP_GetValueCaps gives it.
#[derive(Debug, Clone, Copy, Default)]
pub struct ValueCap {
    pub page: u16,
    pub usage: u16,
    pub bits: u16,
    pub logical_min: i32,
    pub logical_max: i32,
    pub physical_min: i32,
    pub physical_max: i32,
}

/// An axis value from the logical value HidP_GetUsageValue gives (Chromium's UpdateAxisValue fallback path).
pub fn logical_axis(raw: u32, cap: &ValueCap) -> f32 {
    let m = bitmask(cap.bits);
    let (lo, hi) = (cap.logical_min as u32 & m, cap.logical_max as u32 & m);
    if lo < hi {
        normalize((raw & m) as f64, lo as f64, hi as f64)
    } else {
        normalize(sign_extend(raw & m, cap.bits) as f64, sign_extend(lo, cap.bits) as f64, sign_extend(hi, cap.bits) as f64)
    }
}

/// Which axis number each value item gets: its usage minus 0x30 when that is free and under the cap, then the rest
/// (usage pages up to Game Controls) in the first free numbers. None: not an axis. Same as Chromium.
pub fn axis_slots(caps: &[ValueCap]) -> Vec<Option<usize>> {
    let mut out = vec![None; caps.len()];
    let mut used = [false; AXES_CAP];
    let mut all = true;
    for (i, c) in caps.iter().enumerate() {
        let n = (c.usage as usize).wrapping_sub(AXIS_USAGE_MIN as usize);
        if n < AXES_CAP && !used[n] {
            used[n] = true;
            out[i] = Some(n);
        } else {
            all = false;
        }
    }
    if !all {
        let mut next = 0;
        for (i, c) in caps.iter().enumerate() {
            let n = (c.usage as usize).wrapping_sub(AXIS_USAGE_MIN as usize);
            if n >= AXES_CAP && c.page <= GAME_CONTROLS {
                while next < AXES_CAP && used[next] {
                    next += 1;
                }
                if next >= AXES_CAP {
                    break;
                }
                used[next] = true;
                out[i] = Some(next);
            }
        }
    }
    out
}

/// One button item, as HidP_GetButtonCaps gives it (a range; a single usage has min == max).
#[derive(Debug, Clone, Copy)]
pub struct ButtonCap {
    pub page: u16,
    pub usage_min: u16,
    pub usage_max: u16,
    pub report_id: u8,
}

/// Button n is usage n+1 on the Button page. Returns how many buttons the device has and which report carries each.
pub fn button_layout(caps: &[ButtonCap]) -> (usize, Vec<Option<u8>>) {
    let mut report = vec![None; BUTTONS_CAP];
    let mut len = 0;
    for c in caps {
        if c.page != BUTTON_PAGE || c.usage_min == 0 || c.usage_max == 0 {
            continue;
        }
        let lo = c.usage_min as usize - 1;
        if lo >= BUTTONS_CAP {
            continue;
        }
        let hi = (c.usage_max as usize - 1).min(BUTTONS_CAP - 1);
        for slot in report.iter_mut().take(hi + 1).skip(lo) {
            *slot = Some(c.report_id);
        }
        len = len.max(hi + 1);
    }
    (len, report)
}

/// The id the page sees, in Chromium's form, so a layout bound in OBS matches here.
pub fn gamepad_id(name: &str, vendor: u16, product: u16, standard: bool) -> String {
    let name = if name.trim().is_empty() { "Unknown Gamepad" } else { name.trim() };
    format!("{name} ({}Vendor: {vendor:04x} Product: {product:04x})", if standard { "STANDARD GAMEPAD " } else { "" })
}

/// XInput pads: the id Chromium's XInput reader used.
pub const XINPUT_ID: &str = "Xbox 360 Controller (XInput STANDARD GAMEPAD)";

/// An XInput state in the standard gamepad mapping: 4 axes, 17 buttons (no guide button through XInput).
pub fn xinput_pad(buttons: u16, lt: u8, rt: u8, sticks: [i16; 4]) -> (Vec<f32>, Vec<f32>) {
    let ax = |v: i16| normalize(v as f64, -32768.0, 32767.0);
    let axes = vec![ax(sticks[0]), -ax(sticks[1]), ax(sticks[2]), -ax(sticks[3])];
    let b = |f: u16| if buttons & f != 0 { 1.0 } else { 0.0 };
    let t = |v: u8| v as f32 / 255.0;
    let btns = vec![
        b(0x1000), b(0x2000), b(0x4000), b(0x8000), // A B X Y
        b(0x0100), b(0x0200), t(lt), t(rt),         // bumpers, triggers
        b(0x0020), b(0x0010), b(0x0040), b(0x0080), // back, start, stick clicks
        b(0x0001), b(0x0002), b(0x0004), b(0x0008), // d-pad up down left right
        0.0,
    ];
    (axes, btns)
}

/// One controller as the page gets it.
#[derive(Debug, Clone, PartialEq)]
pub struct Pad {
    pub slot: usize,
    pub id: String,
    pub standard: bool,
    pub axes: Vec<f32>,
    pub buttons: Vec<f32>,
    /// Goes up each time an input changes; the page uses it as the pad's timestamp.
    pub seq: u32,
}

fn round4(v: f32) -> Value {
    if !v.is_finite() {
        return json!(0);
    }
    let r = (v as f64 * 10000.0).round() / 10000.0;
    if r.fract() == 0.0 { json!(r as i64) } else { json!(r) }
}

/// The script that gives the page the current controllers. Every pad is sent each time (a handful of numbers each);
/// an empty list still tells the page the app is reading them.
pub fn pads_script(pads: &[Pad]) -> String {
    let list: Vec<Value> = pads
        .iter()
        .map(|p| {
            json!({
                "i": p.slot,
                "id": p.id,
                "m": if p.standard { "standard" } else { "" },
                "a": p.axes.iter().map(|v| round4(*v)).collect::<Vec<_>>(),
                "b": p.buttons.iter().map(|v| round4(*v)).collect::<Vec<_>>(),
                "n": p.seq,
            })
        })
        .collect();
    format!("window.sotInGame&&sotInGame.pads&&sotInGame.pads({})", Value::Array(list))
}

/// How far an axis (-1..1) must move from the value last sent before the page hears of it: under one step of a 12-bit
/// stick (1/4096 of its travel), and an eighth of a pixel on a 600 px wide widget. The page itself redraws at half a
/// percent, twelve times this. It only stops the last bits of a 16-bit sensor, which never sit still, from waking the
/// page 60 times a second with nothing to show.
pub const AXIS_STEP: f32 = 0.0004;

/// Whether the page should hear about these axes: one moved AXIS_STEP, or reached an end or the center exactly (as sent,
/// to 4 decimals), which the page draws exactly.
fn axes_moved(last: &[f32], now: &[f32]) -> bool {
    let r = |v: f32| (v * 10000.0).round();
    last.len() != now.len()
        || last.iter().zip(now).any(|(&a, &b)| {
            let exact = r(b) == 0.0 || r(b).abs() >= 10000.0;
            r(a) != r(b) && (exact || (a - b).abs() >= AXIS_STEP || a.is_finite() != b.is_finite())
        })
}

/// Decides what the page is sent, and when: nothing while no controller changed, and only button changes (or a
/// controller coming or going) while the page is quiet, hidden by Ship Detection. What it sends is always every
/// controller's current state, so the page never needs an earlier message.
#[derive(Default)]
pub struct Outbox {
    sent: Vec<Pad>,
}

impl Outbox {
    /// `now`: the current controllers, sorted by slot; their `seq` is set here. `all`: send even if nothing changed.
    pub fn next(&mut self, mut now: Vec<Pad>, quiet: bool, all: bool) -> Option<String> {
        let same_list = now.len() == self.sent.len() && now.iter().zip(&self.sent).all(|(a, b)| a.slot == b.slot && a.id == b.id);
        let (mut moved, mut pressed) = (false, false);
        for p in now.iter_mut() {
            let Some(old) = self.sent.iter().find(|o| o.slot == p.slot && o.id == p.id) else { continue };
            let btn = old.buttons != p.buttons;
            let axis = axes_moved(&old.axes, &p.axes);
            pressed |= btn;
            moved |= axis;
            if btn || axis {
                p.seq = old.seq.wrapping_add(1);
            } else {
                *p = old.clone();   // not moved: the same numbers under the same seq
            }
        }
        if !(all || !same_list || pressed || (moved && !quiet)) {
            return None;
        }
        self.sent = now;
        Some(pads_script(&self.sent))
    }
}

/// Slot numbers for connected controllers: the lowest free one for each new controller, kept while it stays.
#[derive(Default)]
pub struct Slots {
    taken: [Option<u64>; MAX_PADS],
}

impl Slots {
    pub fn get(&mut self, key: u64) -> Option<usize> {
        if let Some(i) = self.taken.iter().position(|t| *t == Some(key)) {
            return Some(i);
        }
        let i = self.taken.iter().position(Option::is_none)?;
        self.taken[i] = Some(key);
        Some(i)
    }
    pub fn release(&mut self, key: u64) {
        for t in self.taken.iter_mut() {
            if *t == Some(key) {
                *t = None;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn cap(usage: u16) -> ValueCap {
        ValueCap { page: GENERIC_DESKTOP, usage, bits: 16, logical_min: 0, logical_max: 65535, ..Default::default() }
    }

    #[test]
    fn axes_take_their_usage_number_like_chromium() {
        // X, Y, Rz, Slider, Hat: 0, 1, 5, 6, 9.
        let caps = [cap(0x30), cap(0x31), cap(0x35), cap(0x36), cap(0x39)];
        assert_eq!(axis_slots(&caps), vec![Some(0), Some(1), Some(5), Some(6), Some(9)]);
        // Two Sliders (common on throttles): the second takes the first free number.
        let caps = [cap(0x30), cap(0x36), cap(0x36)];
        assert_eq!(axis_slots(&caps), vec![Some(0), Some(6), None]);
        // A usage past the cap on Simulation Controls (0x02, e.g. Rudder 0xBA) takes the first free number.
        let rudder = ValueCap { page: 0x02, usage: 0xBA, ..cap(0) };
        assert_eq!(axis_slots(&[cap(0x30), rudder]), vec![Some(0), Some(1)]);
        // Vendor pages (0xFF00) are not axes.
        let vendor = ValueCap { page: 0xFF00, usage: 0x01, ..cap(0) };
        assert_eq!(axis_slots(&[vendor]), vec![None]);
    }

    #[test]
    fn axis_values_match_chromium() {
        let c = cap(0x30);
        assert_eq!(logical_axis(0, &c), -1.0);
        assert_eq!(logical_axis(65535, &c), 1.0);
        assert!(logical_axis(32768, &c).abs() < 0.0001);
        // Signed 8-bit -127..127.
        let s = ValueCap { bits: 8, logical_min: -127, logical_max: 127, ..c };
        assert_eq!(logical_axis(0x81, &s), -1.0);
        assert_eq!(logical_axis(0x7F, &s), 1.0);
        assert_eq!(logical_axis(0, &s), 0.0);
        // A hat 0..7 at rest reports 8: above 1, kept so the page sees "released".
        let hat = ValueCap { usage: 0x39, bits: 4, logical_min: 0, logical_max: 7, ..c };
        assert!(logical_axis(8, &hat) > 1.0);
        assert_eq!(logical_axis(0, &hat), -1.0);
        assert_eq!(bitmask(32), u32::MAX);
        assert_eq!(sign_extend(0xFFF, 12), -1);
    }

    #[test]
    fn buttons_follow_their_usage() {
        let caps = [
            ButtonCap { page: BUTTON_PAGE, usage_min: 1, usage_max: 32, report_id: 1 },
            ButtonCap { page: BUTTON_PAGE, usage_min: 33, usage_max: 200, report_id: 2 },
            ButtonCap { page: 0x0C, usage_min: 0x223, usage_max: 0x223, report_id: 1 },
        ];
        let (len, rep) = button_layout(&caps);
        assert_eq!(len, BUTTONS_CAP);
        assert_eq!(rep[0], Some(1));
        assert_eq!(rep[32], Some(2));
        let (len, _) = button_layout(&caps[..1]);
        assert_eq!(len, 32);
    }

    #[test]
    fn ids_and_paths() {
        assert_eq!(gamepad_id("VKBsim Gladiator EVO R", 0x231d, 0x0200, false), "VKBsim Gladiator EVO R (Vendor: 231d Product: 0200)");
        assert_eq!(gamepad_id("", 1, 2, true), "Unknown Gamepad (STANDARD GAMEPAD Vendor: 0001 Product: 0002)");
        assert!(skip_reason(r"\\?\HID#VID_045E&PID_02FF&IG_00#8&1&0#{4d1e55b2}").is_some());
        assert!(skip_reason(r"\\?\HID#VEN_ELAN&DEV_0001#5&1#{4d1e55b2}").is_some());
        assert_eq!(skip_reason(r"\\?\HID#VID_231D&PID_0200#7&2a&0&0000#{4d1e55b2}"), None);
        assert_eq!(vid_pid_of(r"\\?\HID#VID_231D&PID_0200#7&2a&0&0000#{x}"), "VID_231D&PID_0200");
        // The devKey the page builds from an id is vendor:product, so this must stay parseable that way.
        assert!(gamepad_id("Pedals", 0x044f, 0xb679, false).contains("Vendor: 044f Product: b679"));
    }

    #[test]
    fn xinput_is_the_standard_mapping() {
        let (a, b) = xinput_pad(0x1000 | 0x0001, 255, 0, [32767, 32767, 0, -32768]);
        assert_eq!(a[0], 1.0);
        assert_eq!(a[1], -1.0, "up on the stick is -1 in the standard mapping");
        assert_eq!(a[3], 1.0);
        assert_eq!(b.len(), 17);
        assert_eq!((b[0], b[6], b[7], b[12]), (1.0, 1.0, 0.0, 1.0));
    }

    fn pad(slot: usize, axes: &[f32], buttons: &[f32]) -> Pad {
        Pad { slot, id: format!("Dev {slot}"), standard: false, axes: axes.to_vec(), buttons: buttons.to_vec(), seq: 1 }
    }

    #[test]
    fn the_page_hears_only_of_moves_it_could_show() {
        let mut o = Outbox::default();
        assert!(o.next(vec![pad(0, &[0.5], &[0.0])], false, false).is_some(), "a new controller");
        assert_eq!(o.next(vec![pad(0, &[0.5], &[0.0])], false, false), None);
        // The last bits of a 16-bit axis, up and down: nothing.
        for i in 0..100 {
            assert_eq!(o.next(vec![pad(0, &[0.5 + (i % 9) as f32 * 2.0 / 65535.0], &[0.0])], false, false), None);
        }
        // One step of a 12-bit stick is sent.
        assert!(o.next(vec![pad(0, &[0.5 + 2.0 / 4095.0], &[0.0])], false, false).is_some());
        // A slow move adds up: the page is never further off than the threshold.
        let (mut v, mut sent) = (0.5f32, 0);
        o.next(vec![pad(0, &[v], &[0.0])], false, true);
        for _ in 0..1000 {
            v += 2.0 / 65535.0;
            sent += o.next(vec![pad(0, &[v], &[0.0])], false, false).is_some() as i32;
            assert!((o.sent[0].axes[0] - v).abs() < AXIS_STEP);
        }
        assert!((60..=90).contains(&sent), "{sent}");
        // The ends and the center are always reached exactly, however small the last step.
        for end in [1.0f32, -1.0, 0.0] {
            o.next(vec![pad(0, &[end - end.signum() * 0.0002], &[0.0])], false, true);
            assert!(o.next(vec![pad(0, &[end], &[0.0])], false, false).is_some(), "{end}");
            assert_eq!(o.sent[0].axes[0], end);
        }
    }

    #[test]
    fn a_quiet_page_hears_buttons_and_controllers_only_then_everything_again() {
        let mut o = Outbox::default();
        o.next(vec![pad(0, &[0.0], &[0.0]), pad(1, &[0.0], &[])], false, false);
        assert_eq!(o.next(vec![pad(0, &[0.9], &[0.0]), pad(1, &[0.0], &[])], true, false), None, "a move");
        let s = o.next(vec![pad(0, &[0.7], &[1.0]), pad(1, &[0.0], &[])], true, false).expect("a button (Show Anyway)");
        assert!(s.contains("0.7") && s.contains("\"b\":[1]"), "with everything current: {s}");
        assert!(o.next(vec![pad(0, &[0.7], &[0.0]), pad(1, &[0.0], &[])], true, false).is_some(), "and its release");
        assert!(o.next(vec![pad(0, &[0.7], &[0.0])], true, false).is_some(), "a controller unplugged");
        assert_eq!(o.next(vec![pad(0, &[-0.4], &[0.0])], true, false), None);
        let s = o.next(vec![pad(0, &[-0.4], &[0.0])], false, true).expect("shown again");
        assert!(s.contains("-0.4"));
    }

    #[test]
    fn seq_goes_up_only_for_the_controller_that_changed() {
        let mut o = Outbox::default();
        o.next(vec![pad(0, &[0.0], &[]), pad(1, &[0.0], &[])], false, false);
        o.next(vec![pad(0, &[0.5], &[]), pad(1, &[0.0001], &[])], false, false);
        assert_eq!((o.sent[0].seq, o.sent[1].seq), (2, 1));
        assert_eq!(o.sent[1].axes[0], 0.0, "sent as it was");
    }

    #[test]
    fn script_is_json_and_slots_are_stable() {
        let p = Pad { slot: 1, id: "A \"quoted\" </script> name (Vendor: 0001 Product: 0002)".into(), standard: false, axes: vec![0.5, -1.0, 1.23456], buttons: vec![1.0, 0.0], seq: 7 };
        let s = pads_script(&[p]);
        let json = s.trim_start_matches("window.sotInGame&&sotInGame.pads&&sotInGame.pads(").trim_end_matches(')');
        let v: Value = serde_json::from_str(json).unwrap();
        assert_eq!(v[0]["i"], 1);
        assert_eq!(v[0]["a"][2], 1.2346);
        assert_eq!(v[0]["b"][0], 1);
        assert_eq!(pads_script(&[]), "window.sotInGame&&sotInGame.pads&&sotInGame.pads([])");
        let mut s = Slots::default();
        assert_eq!(s.get(10), Some(0));
        assert_eq!(s.get(20), Some(1));
        assert_eq!(s.get(10), Some(0));
        s.release(10);
        assert_eq!(s.get(30), Some(0));
        assert_eq!(s.get(20), Some(1));
        for k in 40..46 {
            s.get(k);
        }
        assert_eq!(s.get(99), None, "eight at most");
    }
}
