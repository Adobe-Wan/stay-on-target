//! How far the mouse moves while Star Citizen is in front, for the overlay's Pitch / Yaw.
//!
//! The game takes the mouse, so an overlay behind it (OBS) or over it (In-Game) sees no movement of its own, and the
//! game's telemetry has none either. Windows can hand raw mouse movement to an app in the background, so this module
//! asks for it, under tight limits:
//!
//! - Only while an overlay with a Pitch / Yaw widget asks ([`Feed::want`]). Otherwise Windows is told to stop sending it and
//!   the thread sleeps.
//! - Only while Star Citizen's own window is in front. Movement anywhere else is dropped, never kept or passed on.
//! - Only the distance moved since the last report: no position on the screen, no buttons, no history.
//!
//! It never takes the mouse from the game. Reports are read in batches 60 times a second, so an 8000 Hz mouse costs
//! about as much as a 125 Hz one.

use std::collections::HashSet;
use std::sync::{Arc, Condvar, Mutex};
use std::time::Duration;

use tokio::sync::broadcast;

/// How often movement is read and passed on while wanted.
pub const POLL: Duration = Duration::from_millis(16);
/// The In-Game page's own number in [`Feed::want`]. Overlay connections count from 1.
pub const PAGE: u64 = 0;

/// Who wants mouse movement, and where it goes.
pub struct Feed {
    wants: Mutex<HashSet<u64>>,
    changed: Condvar,
    /// Movement since the last report, in mouse counts: right and down are positive, as Windows has it.
    pub moves: broadcast::Sender<(i32, i32)>,
}

impl Feed {
    pub fn new() -> Arc<Feed> {
        Arc::new(Feed { wants: Mutex::new(HashSet::new()), changed: Condvar::new(), moves: broadcast::channel(64).0 })
    }
    /// Starts or stops mouse movement for one overlay.
    pub fn want(&self, who: u64, on: bool) {
        let mut w = self.wants.lock().unwrap();
        if if on { w.insert(who) } else { w.remove(&who) } {
            self.changed.notify_all();
        }
    }
    pub fn wanted(&self) -> bool {
        !self.wants.lock().unwrap().is_empty()
    }
    /// Sleeps until an overlay wants movement.
    pub fn wait_wanted(&self) {
        let mut w = self.wants.lock().unwrap();
        while w.is_empty() {
            w = self.changed.wait(w).unwrap();
        }
    }
}

/// Adds up raw reports between two passes.
#[derive(Default)]
pub struct Sum {
    x: i32,
    y: i32,
}

/// `MOUSE_MOVE_ABSOLUTE`: a tablet or a remote desktop, which report a place and not a distance.
const ABSOLUTE: u16 = 1;

impl Sum {
    pub fn add(&mut self, flags: u16, x: i32, y: i32) {
        if flags & ABSOLUTE == 0 {
            self.x = self.x.saturating_add(x);
            self.y = self.y.saturating_add(y);
        }
    }
    /// The movement to pass on, if any. Movement made outside the game is dropped.
    pub fn take(&mut self, in_game: bool) -> Option<(i32, i32)> {
        let s = std::mem::take(self);
        (in_game && (s.x != 0 || s.y != 0)).then_some((s.x, s.y))
    }
}

/// Starts the reader thread. It sleeps until an overlay wants movement.
#[cfg(windows)]
pub fn start(feed: Arc<Feed>) {
    let _ = std::thread::Builder::new().name("mouse".into()).spawn(move || unsafe { win::run(&feed) });
}

#[cfg(windows)]
mod win {
    use super::*;
    use std::mem::{size_of, zeroed};
    use std::ptr::{null, null_mut};

    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows_sys::Win32::UI::Input::*;
    use windows_sys::Win32::UI::WindowsAndMessaging::*;

    const GENERIC_DESKTOP: u16 = 1;
    const MOUSE: u16 = 2;

    fn w(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    unsafe extern "system" fn wndproc(h: HWND, m: u32, wp: usize, lp: isize) -> isize {
        DefWindowProcW(h, m, wp, lp)
    }

    unsafe fn register(flags: u32, target: HWND) -> bool {
        let d = RAWINPUTDEVICE { usUsagePage: GENERIC_DESKTOP, usUsage: MOUSE, dwFlags: flags, hwndTarget: target };
        RegisterRawInputDevices(&d, 1, size_of::<RAWINPUTDEVICE>() as u32) != 0
    }

    pub unsafe fn run(feed: &Feed) {
        let class = w("StayOnTargetMouse");
        let hinst = GetModuleHandleW(null());
        let wc = WNDCLASSW { lpfnWndProc: Some(wndproc), hInstance: hinst, lpszClassName: class.as_ptr(), ..zeroed() };
        RegisterClassW(&wc);
        let hwnd = CreateWindowExW(0, class.as_ptr(), class.as_ptr(), 0, 0, 0, 0, 0, HWND_MESSAGE, null_mut(), hinst, null());
        if hwnd.is_null() {
            return;
        }
        let mut buf = vec![0u64; 2048];   // 16 KB: some 300 reports a read, 8-byte aligned as Windows asks
        let mut front = Front::default();
        loop {
            feed.wait_wanted();
            if !register(RIDEV_INPUTSINK, hwnd) {
                std::thread::sleep(Duration::from_secs(5));
                continue;
            }
            let mut sum = Sum::default();
            while feed.wanted() {
                pump();
                drain(&mut buf, &mut sum);
                if let Some(m) = sum.take(front.is_game()) {
                    let _ = feed.moves.send(m);
                }
                std::thread::sleep(POLL);
            }
            register(RIDEV_REMOVE, null_mut());
            drain(&mut buf, &mut sum);
        }
    }

    /// Handles this window's messages, all but raw input: [`drain`] reads that in batches.
    unsafe fn pump() {
        let mut msg: MSG = zeroed();
        while PeekMessageW(&mut msg, null_mut(), 0, WM_INPUT - 1, PM_REMOVE) != 0 || PeekMessageW(&mut msg, null_mut(), WM_INPUT + 1, u32::MAX, PM_REMOVE) != 0 {
            DispatchMessageW(&msg);
        }
    }

    unsafe fn drain(buf: &mut [u64], sum: &mut Sum) {
        loop {
            let mut size = std::mem::size_of_val(buf) as u32;
            let n = GetRawInputBuffer(buf.as_mut_ptr() as *mut RAWINPUT, &mut size, size_of::<RAWINPUTHEADER>() as u32);
            if n == 0 || n == u32::MAX {
                return;
            }
            let mut p = buf.as_ptr() as *const u8;
            for _ in 0..n {
                let r = &*(p as *const RAWINPUT);
                if r.header.dwType == RIM_TYPEMOUSE {
                    let m = r.data.mouse;
                    sum.add(m.usFlags as u16, m.lLastX, m.lLastY);
                }
                p = p.add((r.header.dwSize as usize).next_multiple_of(8));   // NEXTRAWINPUTBLOCK
            }
        }
    }

    /// Whether the window in front is the game's. Looked up again only when another window comes to the front.
    #[derive(Default)]
    struct Front {
        hwnd: isize,
        game: bool,
    }

    impl Front {
        unsafe fn is_game(&mut self) -> bool {
            let h = GetForegroundWindow();
            if h as isize != self.hwnd {
                self.hwnd = h as isize;
                let mut pid = 0;
                GetWindowThreadProcessId(h, &mut pid);
                self.game = pid != 0 && crate::passphrase::is_game(pid);
            }
            self.game
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reports_add_up_and_a_lifted_mouse_adds_nothing() {
        let mut s = Sum::default();
        s.add(0, 5, -3);
        s.add(0, 7, 1);
        assert_eq!(s.take(true), Some((12, -2)));
        assert_eq!(s.take(true), None);
        s.add(ABSOLUTE, 30000, 30000);
        assert_eq!(s.take(true), None);
    }
    #[test]
    fn movement_outside_the_game_is_dropped_and_not_kept() {
        let mut s = Sum::default();
        s.add(0, 400, 0);
        assert_eq!(s.take(false), None);
        assert_eq!(s.take(true), None);
    }
    #[test]
    fn wanted_only_while_someone_asks() {
        let f = Feed::new();
        assert!(!f.wanted());
        f.want(PAGE, true);
        f.want(3, true);
        f.want(PAGE, false);
        assert!(f.wanted());
        f.want(3, false);
        assert!(!f.wanted());
    }
}
