//! Reads sticks, throttles, pedals and button boxes (Raw Input HID) and Xbox-style pads (XInput) for the page, on a
//! thread of its own with a message-only window. RIDEV_INPUTSINK keeps HID reports coming while the game has focus.
//! The parsing follows Chromium's RawInputGamepadDeviceWin, so axis and button numbers match the OBS version.

use std::collections::HashMap;
use std::ptr::{null, null_mut};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

use windows_sys::Win32::Devices::HumanInterfaceDevice::*;
use windows_sys::Win32::Foundation::*;
use windows_sys::Win32::Storage::FileSystem::{CreateFileW, FILE_SHARE_READ, FILE_SHARE_WRITE, OPEN_EXISTING};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::UI::Input::XboxController::{XInputGetState, XINPUT_STATE};
use windows_sys::Win32::UI::Input::*;
use windows_sys::Win32::UI::WindowsAndMessaging::*;

use crate::pads::*;

/// What the Controller Report shows about the app's own reading.
#[derive(Default, Clone)]
pub struct Report {
    pub registered: Option<Result<(), u32>>,
    pub devices: Vec<DevReport>,
    pub xinput: [bool; 4],
}

#[derive(Default, Clone)]
pub struct DevReport {
    pub name: String,
    pub vid_pid: String,
    pub usage: String,
    /// None: shown to the page. Some: why not.
    pub skipped: Option<String>,
    pub slot: Option<usize>,
    pub axes: usize,
    pub buttons: usize,
    /// Whether the read/write open Chromium needs for this device works (0 = it does, else the Windows error).
    pub browser_open_error: u32,
    pub inputs: u64,
}

pub struct Shared {
    pub report: Mutex<Report>,
    /// Send every pad again (the page loaded or reloaded).
    pub resend: AtomicBool,
    /// The page is hidden by Ship Detection: send only button changes, which may be Show Anyway.
    pub quiet: AtomicBool,
}

const TIMER_MS: u32 = 16;
const XINPUT_RESCAN_TICKS: u32 = 120;
/// The timer while the overlay's window is hidden (Ctrl+Alt+H): nothing is sent, so it only looks for the window coming back.
const HIDDEN_TIMER_MS: u32 = 100;

struct Axis {
    cap: ValueCap,
    value: f32,
}

struct Dev {
    slot: usize,
    id: String,
    ppd: Vec<u64>,
    axes: Vec<Option<Axis>>,
    buttons: Vec<bool>,
    button_report: Vec<Option<u8>>,
    report_index: usize,
}

struct Reader {
    outbox: Outbox,
    asleep: bool,
    hwnd: HWND,
    send: Box<dyn Fn(String) + Send>,
    active: Arc<AtomicBool>,
    shared: Arc<Shared>,
    slots: Slots,
    devs: HashMap<isize, Dev>,
    xinput: [Option<(u32, Pad)>; 4],
    xinput_slot_keys: [u64; 4],
    ticks: u32,
    dirty: bool,
    buf: Vec<u64>,
    usages: Vec<USAGE_AND_PAGE>,
}

thread_local! {
    static READER: std::cell::RefCell<Option<Reader>> = const { std::cell::RefCell::new(None) };
}

fn w(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

/// Starts the reader thread. `send` gets each script for the page; `active` false (overlay hidden) holds them back.
pub fn start(send: Box<dyn Fn(String) + Send>, active: Arc<AtomicBool>) -> Arc<Shared> {
    let shared = Arc::new(Shared { report: Mutex::new(Report::default()), resend: AtomicBool::new(true), quiet: AtomicBool::new(false) });
    let sh = shared.clone();
    std::thread::Builder::new()
        .name("pads".into())
        .spawn(move || unsafe { run(send, active, sh) })
        .ok();
    shared
}

unsafe fn run(send: Box<dyn Fn(String) + Send>, active: Arc<AtomicBool>, shared: Arc<Shared>) {
    let class = w("StayOnTargetPads");
    let hinst = GetModuleHandleW(null());
    let wc = WNDCLASSW { lpfnWndProc: Some(wndproc), hInstance: hinst, lpszClassName: class.as_ptr(), ..std::mem::zeroed() };
    RegisterClassW(&wc);
    let hwnd = CreateWindowExW(0, class.as_ptr(), class.as_ptr(), 0, 0, 0, 0, 0, HWND_MESSAGE, null_mut(), hinst, null());
    if hwnd.is_null() {
        shared.report.lock().unwrap().registered = Some(Err(GetLastError()));
        return;
    }
    let devices: Vec<RAWINPUTDEVICE> = PAD_USAGES
        .iter()
        .map(|u| RAWINPUTDEVICE { usUsagePage: GENERIC_DESKTOP, usUsage: *u, dwFlags: RIDEV_INPUTSINK | RIDEV_DEVNOTIFY, hwndTarget: hwnd })
        .collect();
    let ok = RegisterRawInputDevices(devices.as_ptr(), devices.len() as u32, std::mem::size_of::<RAWINPUTDEVICE>() as u32) != 0;
    shared.report.lock().unwrap().registered = Some(if ok { Ok(()) } else { Err(GetLastError()) });

    let mut r = Reader {
        outbox: Outbox::default(),
        asleep: false,
        hwnd,
        send,
        active,
        shared,
        slots: Slots::default(),
        devs: HashMap::new(),
        xinput: Default::default(),
        xinput_slot_keys: [1 << 40, (1 << 40) + 1, (1 << 40) + 2, (1 << 40) + 3],
        ticks: 0,
        dirty: true,
        buf: vec![0; 512],
        usages: Vec::new(),
    };
    r.enumerate();
    r.poll_xinput(true);
    READER.with(|c| *c.borrow_mut() = Some(r));
    SetTimer(hwnd, 1, TIMER_MS, None);

    let mut msg: MSG = std::mem::zeroed();
    while GetMessageW(&mut msg, null_mut(), 0, 0) > 0 {
        DispatchMessageW(&msg);
    }
}

unsafe extern "system" fn wndproc(hwnd: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
    match msg {
        WM_INPUT => {
            READER.with(|c| {
                if let Some(r) = c.borrow_mut().as_mut() {
                    r.input(lp as HRAWINPUT);
                }
            });
            // Windows cleans up the input buffer in DefWindowProc.
            DefWindowProcW(hwnd, msg, wp, lp)
        }
        WM_INPUT_DEVICE_CHANGE => {
            READER.with(|c| {
                if let Some(r) = c.borrow_mut().as_mut() {
                    r.enumerate();
                }
            });
            0
        }
        WM_TIMER => {
            READER.with(|c| {
                if let Some(r) = c.borrow_mut().as_mut() {
                    r.tick();
                }
            });
            0
        }
        _ => DefWindowProcW(hwnd, msg, wp, lp),
    }
}

unsafe fn device_info(h: HANDLE) -> Option<RID_DEVICE_INFO_HID> {
    let mut info: RID_DEVICE_INFO = std::mem::zeroed();
    info.cbSize = std::mem::size_of::<RID_DEVICE_INFO>() as u32;
    let mut size = info.cbSize;
    if GetRawInputDeviceInfoW(h, RIDI_DEVICEINFO, &mut info as *mut _ as *mut _, &mut size) == u32::MAX || info.dwType != RIM_TYPEHID {
        return None;
    }
    Some(info.Anonymous.hid)
}

unsafe fn device_name(h: HANDLE) -> String {
    let mut size = 0u32;
    GetRawInputDeviceInfoW(h, RIDI_DEVICENAME, null_mut(), &mut size);
    if size == 0 {
        return String::new();
    }
    let mut buf = vec![0u16; size as usize + 1];
    if GetRawInputDeviceInfoW(h, RIDI_DEVICENAME, buf.as_mut_ptr() as *mut _, &mut size) == u32::MAX {
        return String::new();
    }
    String::from_utf16_lossy(&buf).trim_end_matches('\0').to_string()
}

/// The product name, opened with no access rights (enough for the name, and it works where a read/write open is
/// refused). Also returns the error a read/write open gets, which is what Chromium (WebView2) needs to list it.
unsafe fn product_and_open(path: &str) -> (String, u32) {
    let wp = w(path);
    let share = FILE_SHARE_READ | FILE_SHARE_WRITE;
    let mut name = String::new();
    let h = CreateFileW(wp.as_ptr(), 0, share, null(), OPEN_EXISTING, 0, null_mut());
    if h != INVALID_HANDLE_VALUE {
        let mut buf = [0u16; 128];
        if HidD_GetProductString(h, buf.as_mut_ptr() as *mut _, (buf.len() * 2) as u32) != 0 {
            name = String::from_utf16_lossy(&buf).trim_end_matches('\0').trim().to_string();
        }
        CloseHandle(h);
    }
    let rw = CreateFileW(wp.as_ptr(), GENERIC_READ | GENERIC_WRITE, share, null(), OPEN_EXISTING, 0, null_mut());
    let err = if rw == INVALID_HANDLE_VALUE { GetLastError() } else { CloseHandle(rw); 0 };
    (name, err)
}

unsafe fn preparsed(h: HANDLE) -> Option<Vec<u64>> {
    let mut size = 0u32;
    GetRawInputDeviceInfoW(h, RIDI_PREPARSEDDATA, null_mut(), &mut size);
    if size == 0 {
        return None;
    }
    let mut buf = vec![0u64; (size as usize).div_ceil(8)];
    if GetRawInputDeviceInfoW(h, RIDI_PREPARSEDDATA, buf.as_mut_ptr() as *mut _, &mut size) == u32::MAX {
        return None;
    }
    Some(buf)
}

impl Reader {
    unsafe fn enumerate(&mut self) {
        let mut count = 0u32;
        let sz = std::mem::size_of::<RAWINPUTDEVICELIST>() as u32;
        GetRawInputDeviceList(null_mut(), &mut count, sz);
        let mut list = vec![RAWINPUTDEVICELIST { hDevice: null_mut(), dwType: 0 }; count as usize];
        let got = GetRawInputDeviceList(list.as_mut_ptr(), &mut count, sz);
        if got == u32::MAX {
            return;
        }
        list.truncate(got as usize);

        let mut reports = Vec::new();
        let mut seen = Vec::new();
        for d in list.iter().filter(|d| d.dwType == RIM_TYPEHID) {
            let Some(info) = device_info(d.hDevice) else { continue };
            if !is_pad_usage(info.usUsagePage, info.usUsage) {
                continue;
            }
            let key = d.hDevice as isize;
            let path = device_name(d.hDevice);
            let (product, open_err) = product_and_open(&path);
            let vendor = info.dwVendorId as u16;
            let prod = info.dwProductId as u16;
            let mut rep = DevReport {
                name: if product.is_empty() { "(no product name)".into() } else { product.clone() },
                vid_pid: vid_pid_of(&path),
                usage: match info.usUsage { 4 => "Joystick", 5 => "Gamepad", _ => "Multi-axis Controller" }.into(),
                browser_open_error: open_err,
                ..Default::default()
            };
            if let Some(why) = skip_reason(&path) {
                rep.skipped = Some(why.into());
                reports.push(rep);
                continue;
            }
            seen.push(key);
            if let Some(dev) = self.devs.get_mut(&key) {
                rep.slot = Some(dev.slot);
                rep.axes = dev.axes.iter().filter(|a| a.is_some()).count();
                rep.buttons = dev.buttons.len();
                dev.report_index = reports.len();
                reports.push(rep);
                continue;
            }
            match self.open_dev(d.hDevice, &product, vendor, prod) {
                Ok(mut dev) => {
                    rep.slot = Some(dev.slot);
                    rep.axes = dev.axes.iter().filter(|a| a.is_some()).count();
                    rep.buttons = dev.buttons.len();
                    dev.report_index = reports.len();
                    self.devs.insert(key, dev);
                    self.dirty = true;
                }
                Err(why) => rep.skipped = Some(why.into()),
            }
            reports.push(rep);
        }
        let gone: Vec<isize> = self.devs.keys().copied().filter(|k| !seen.contains(k)).collect();
        for k in gone {
            self.devs.remove(&k);
            self.slots.release(k as u64);
            self.dirty = true;
        }
        self.shared.report.lock().unwrap().devices = reports;
    }

    unsafe fn open_dev(&mut self, h: HANDLE, product: &str, vendor: u16, prod: u16) -> Result<Dev, &'static str> {
        let ppd = preparsed(h).ok_or("Windows gave no report layout for it")?;
        let p = ppd.as_ptr() as PHIDP_PREPARSED_DATA;
        let mut caps: HIDP_CAPS = std::mem::zeroed();
        if HidP_GetCaps(p, &mut caps) != HIDP_STATUS_SUCCESS {
            return Err("its report layout couldn't be read");
        }
        let mut bcaps = Vec::new();
        let mut n = caps.NumberInputButtonCaps;
        if n > 0 {
            let mut raw: Vec<HIDP_BUTTON_CAPS> = vec![std::mem::zeroed(); n as usize];
            if HidP_GetButtonCaps(HidP_Input, raw.as_mut_ptr(), &mut n, p) == HIDP_STATUS_SUCCESS {
                raw.truncate(n as usize);
                bcaps = raw
                    .iter()
                    .map(|c| {
                        let (lo, hi) = if c.IsRange != 0 { (c.Anonymous.Range.UsageMin, c.Anonymous.Range.UsageMax) } else { (c.Anonymous.NotRange.Usage, c.Anonymous.NotRange.Usage) };
                        ButtonCap { page: c.UsagePage, usage_min: lo, usage_max: hi, report_id: c.ReportID }
                    })
                    .collect();
            }
        }
        let mut vcaps = Vec::new();
        let mut n = caps.NumberInputValueCaps;
        if n > 0 {
            let mut raw: Vec<HIDP_VALUE_CAPS> = vec![std::mem::zeroed(); n as usize];
            if HidP_GetValueCaps(HidP_Input, raw.as_mut_ptr(), &mut n, p) == HIDP_STATUS_SUCCESS {
                raw.truncate(n as usize);
                vcaps = raw
                    .iter()
                    .map(|c| ValueCap {
                        page: c.UsagePage,
                        // Chromium reads Range.UsageMin whether or not the item is a range; NotRange.Usage shares it.
                        usage: c.Anonymous.Range.UsageMin,
                        bits: c.BitSize,
                        logical_min: c.LogicalMin,
                        logical_max: c.LogicalMax,
                        physical_min: c.PhysicalMin,
                        physical_max: c.PhysicalMax,
                    })
                    .collect();
            }
        }
        let (blen, button_report) = button_layout(&bcaps);
        let mut axes: Vec<Option<Axis>> = (0..AXES_CAP).map(|_| None).collect();
        let mut alen = 0;
        for (cap, slot) in vcaps.iter().zip(axis_slots(&vcaps)) {
            if let Some(s) = slot {
                axes[s] = Some(Axis { cap: *cap, value: 0.0 });
                alen = alen.max(s + 1);
            }
        }
        axes.truncate(alen);
        if blen == 0 && alen == 0 {
            return Err("no axes or buttons");
        }
        let slot = self.slots.get(h as isize as u64).ok_or("all eight controller slots are in use")?;
        Ok(Dev {
            slot,
            id: gamepad_id(product, vendor, prod, false),
            ppd,
            axes,
            buttons: vec![false; blen],
            button_report: button_report[..blen].to_vec(),
            report_index: 0,
        })
    }

    unsafe fn input(&mut self, h: HRAWINPUT) {
        let header = std::mem::size_of::<RAWINPUTHEADER>() as u32;
        let mut size = 0u32;
        GetRawInputData(h, RID_INPUT, null_mut(), &mut size, header);
        if size == 0 {
            return;
        }
        let words = (size as usize).div_ceil(8);
        if self.buf.len() < words {
            self.buf.resize(words, 0);
        }
        if GetRawInputData(h, RID_INPUT, self.buf.as_mut_ptr() as *mut _, &mut size, header) == u32::MAX {
            return;
        }
        let raw = &*(self.buf.as_ptr() as *const RAWINPUT);
        if raw.header.dwType != RIM_TYPEHID {
            return;
        }
        let key = raw.header.hDevice as isize;
        let Some(dev) = self.devs.get_mut(&key) else { return };
        let hid = raw.data.hid;
        if hid.dwSizeHid == 0 || hid.dwCount == 0 {
            return;
        }
        let report = std::ptr::addr_of!(raw.data.hid.bRawData) as *const u8;
        let len = hid.dwSizeHid;
        let p = dev.ppd.as_ptr() as PHIDP_PREPARSED_DATA;
        let mut changed = false;

        if !dev.buttons.is_empty() {
            let mut n = 0u32;
            HidP_GetUsagesEx(HidP_Input, 0, null_mut(), &mut n, p, report, len);
            self.usages.resize(n.max(1) as usize, USAGE_AND_PAGE { Usage: 0, UsagePage: 0 });
            let status = HidP_GetUsagesEx(HidP_Input, 0, self.usages.as_mut_ptr(), &mut n, p, report, len);
            let id = *report;
            let mut now: Vec<bool> = dev.buttons.clone();
            for (i, b) in now.iter_mut().enumerate() {
                if dev.button_report[i] == Some(id) {
                    *b = false;
                }
            }
            if status == HIDP_STATUS_SUCCESS {
                for u in &self.usages[..n as usize] {
                    if u.UsagePage == BUTTON_PAGE && u.Usage > 0 && (u.Usage as usize - 1) < now.len() {
                        now[u.Usage as usize - 1] = true;
                    }
                }
            }
            if now != dev.buttons {
                dev.buttons = now;
                changed = true;
            }
        }

        for a in dev.axes.iter_mut().flatten() {
            let c = &a.cap;
            let mut v = None;
            if c.physical_min < c.physical_max {
                let mut s = 0i32;
                if HidP_GetScaledUsageValue(HidP_Input, c.page, 0, c.usage, &mut s, p, report, len) == HIDP_STATUS_SUCCESS {
                    v = Some(normalize(s as f64, c.physical_min as f64, c.physical_max as f64));
                }
            }
            if v.is_none() {
                let mut u = 0u32;
                if HidP_GetUsageValue(HidP_Input, c.page, 0, c.usage, &mut u, p, report, len) == HIDP_STATUS_SUCCESS {
                    v = Some(logical_axis(u, c));
                }
            }
            if let Some(v) = v {
                if v != a.value {
                    a.value = v;
                    changed = true;
                }
            }
        }

        let idx = dev.report_index;
        if changed {
            self.dirty = true;
        }
        if let Ok(mut rep) = self.shared.report.try_lock() {
            if let Some(d) = rep.devices.get_mut(idx) {
                d.inputs += 1;
            }
        }
    }

    unsafe fn poll_xinput(&mut self, rescan: bool) {
        let mut seen = [false; 4];
        for i in 0..4u32 {
            let iu = i as usize;
            if self.xinput[iu].is_none() && !rescan {
                continue;
            }
            let mut st: XINPUT_STATE = std::mem::zeroed();
            if XInputGetState(i, &mut st) != 0 {
                if self.xinput[iu].take().is_some() {
                    self.slots.release(self.xinput_slot_keys[iu]);
                    self.dirty = true;
                }
                continue;
            }
            seen[iu] = true;
            let g = st.Gamepad;
            if let Some((packet, _)) = &self.xinput[iu] {
                if *packet == st.dwPacketNumber {
                    continue;
                }
            }
            let (axes, buttons) = xinput_pad(g.wButtons, g.bLeftTrigger, g.bRightTrigger, [g.sThumbLX, g.sThumbLY, g.sThumbRX, g.sThumbRY]);
            match &mut self.xinput[iu] {
                Some((packet, pad)) => {
                    *packet = st.dwPacketNumber;
                    pad.axes = axes;
                    pad.buttons = buttons;
                }
                None => {
                    let Some(slot) = self.slots.get(self.xinput_slot_keys[iu]) else { continue };
                    self.xinput[iu] = Some((st.dwPacketNumber, Pad { slot, id: XINPUT_ID.into(), standard: true, axes, buttons, seq: 1 }));
                }
            }
            self.dirty = true;
        }
        if rescan {
            self.shared.report.lock().unwrap().xinput = seen;
        } else {
            let mut rep = self.shared.report.lock().unwrap();
            for (i, x) in self.xinput.iter().enumerate() {
                rep.xinput[i] = x.is_some();
            }
        }
    }

    unsafe fn tick(&mut self) {
        // The window is hidden: Xbox-style pads aren't polled and nothing is sent. HID reports still arrive and are kept,
        // because many devices report only a change: they hold the state to send when the window shows again.
        let asleep = !self.active.load(Ordering::Relaxed);
        let woke = self.asleep && !asleep;
        if asleep != self.asleep {
            self.asleep = asleep;
            SetTimer(self.hwnd, 1, if asleep { HIDDEN_TIMER_MS } else { TIMER_MS }, None);
        }
        if asleep {
            return;
        }
        self.ticks = self.ticks.wrapping_add(1);
        self.poll_xinput(woke || self.ticks.is_multiple_of(XINPUT_RESCAN_TICKS));
        let all = self.shared.resend.swap(false, Ordering::Relaxed) || woke;
        if !self.dirty && !all {
            return;
        }
        self.dirty = false;
        let mut pads: Vec<Pad> = self
            .devs
            .values()
            .map(|d| Pad {
                slot: d.slot,
                id: d.id.clone(),
                standard: false,
                axes: d.axes.iter().map(|a| a.as_ref().map_or(0.0, |a| a.value)).collect(),
                buttons: d.buttons.iter().map(|b| if *b { 1.0 } else { 0.0 }).collect(),
                seq: 1,   // the outbox counts
            })
            .collect();
        pads.extend(self.xinput.iter().flatten().map(|(_, p)| p.clone()));
        pads.sort_by_key(|p| p.slot);
        if let Some(js) = self.outbox.next(pads, self.shared.quiet.load(Ordering::Relaxed), all) {
            (self.send)(js);
        }
    }
}

/// The Controller Report's lines for the app's own reading.
pub fn report_lines(r: &Report) -> Vec<String> {
    let mut out = Vec::new();
    out.push(match r.registered {
        Some(Ok(())) => "Raw Input: registered for joysticks, gamepads and multi-axis controllers (background input on).".into(),
        Some(Err(e)) => format!("Raw Input: registration FAILED (Windows error {e}). The app can't read HID controllers."),
        None => "Raw Input: not started yet.".into(),
    });
    if r.devices.is_empty() {
        out.push("No HID joysticks, gamepads or multi-axis controllers are connected, as Windows lists them.".into());
    }
    for d in &r.devices {
        let state = match (&d.skipped, d.slot) {
            (Some(why), _) => format!("not shown: {why}"),
            (None, Some(s)) => format!("shown as controller {} with {} axes and {} buttons", s + 1, d.axes, d.buttons),
            (None, None) => "not shown".into(),
        };
        let open = if d.browser_open_error == 0 { "read/write open OK".to_string() } else { format!("read/write open refused (Windows error {})", d.browser_open_error) };
        out.push(format!("- {} [{}, {}]: {}; {} reports received; {}", d.name, d.vid_pid, d.usage, state, d.inputs, open));
    }
    let xs: Vec<String> = r.xinput.iter().enumerate().filter(|(_, c)| **c).map(|(i, _)| format!("{}", i + 1)).collect();
    out.push(if xs.is_empty() { "XInput (Xbox-style pads): none connected.".into() } else { format!("XInput (Xbox-style pads): connected in slot {}.", xs.join(", ")) });
    out
}
