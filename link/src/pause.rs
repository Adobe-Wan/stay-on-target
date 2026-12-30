//! Whether Star Citizen's pause menu is open. The telemetry has a field for it (`GameFrame.menu_open`), but the live game
//! leaves it false while the menu is open (AdobeWan's recording, 2026-12-30, examples/pause_recorder.rs), and its frames go
//! on as in flight.
//!
//! So an Esc press starts the looking, and Windows' own mouse pointer decides: it shows while the menu is open and is gone
//! when it closes, however it closes. Esc alone decides nothing, so a press that closes something else can't get this out of
//! step. The pointer alone can't either: it also shows while Interact is held. Both are read only while an overlay is
//! connected, the game is streaming and its window is in front ([`crate::front`]). A menu opened without Esc isn't noticed.

use std::sync::atomic::Ordering;
use std::sync::Arc;
use std::time::{Duration, Instant};

use crate::{keys::POLL, Hub, Status};

const ESC: u16 = 0x1B;
/// How long after Esc the pointer may take to show.
const OPENS_WITHIN: Duration = Duration::from_secs(3);
/// The pointer gone this long is a closed menu. Shorter is a flicker, as when the window comes back to the front.
const CLOSED_AFTER: Duration = Duration::from_millis(200);

#[derive(Default)]
struct Pause {
    open: bool,
    /// Esc was down at the last look. True from the start: a key already held doesn't count as a press.
    held: bool,
    pressed: Option<Instant>,
    gone: Option<Instant>,
}

impl Pause {
    fn new() -> Pause {
        Pause { held: true, ..Pause::default() }
    }
    /// The game isn't in front: the pointer is another window's, so what was true stands.
    fn away(&mut self) {
        (self.held, self.pressed, self.gone) = (true, None, None);
    }
    fn look(&mut self, esc: bool, pointer: bool, now: Instant) {
        if esc && !self.held {
            self.pressed = Some(now);
        }
        self.held = esc;
        if self.open {
            self.gone = if pointer { None } else { self.gone.or(Some(now)) };
            if self.gone.is_some_and(|t| now - t >= CLOSED_AFTER) {
                *self = Pause { held: esc, ..Pause::default() };
            }
        } else if pointer && self.pressed.is_some_and(|t| now - t <= OPENS_WITHIN) {
            self.open = true;
        }
    }
}

/// Keeps `hub.paused` true while the pause menu is open. Asleep unless the game is streaming to a connected overlay.
pub async fn watch(hub: Arc<Hub>, down: impl Fn(u16) -> bool, pointer: impl Fn() -> bool, in_front: impl Fn() -> bool) {
    let mut status = hub.status.subscribe();
    let mut pause = Pause::new();
    loop {
        while *status.borrow_and_update() != Status::Connected {
            pause = Pause::new();
            hub.paused.store(false, Ordering::Relaxed);
            if status.changed().await.is_err() {
                return;
            }
        }
        if in_front() { pause.look(down(ESC), pointer(), Instant::now()) } else { pause.away() }
        hub.paused.store(pause.open, Ordering::Relaxed);
        tokio::time::sleep(POLL).await;
    }
}

/// Whether Windows shows its mouse pointer.
#[cfg(windows)]
pub fn pointer_shows() -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetCursorInfo, CURSORINFO, CURSOR_SHOWING};
    let mut c: CURSORINFO = unsafe { std::mem::zeroed() };
    c.cbSize = std::mem::size_of::<CURSORINFO>() as u32;
    unsafe { GetCursorInfo(&mut c) != 0 && c.flags & CURSOR_SHOWING != 0 }
}
#[cfg(not(windows))]
pub fn pointer_shows() -> bool {
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Plays (ms, Esc down, pointer shows) and says when the menu was open.
    fn play(looks: &[(u64, bool, bool)]) -> Vec<bool> {
        let (mut p, t) = (Pause::new(), Instant::now());
        looks.iter().map(|&(ms, esc, pointer)| { p.look(esc, pointer, t + Duration::from_millis(ms)); p.open }).collect()
    }

    #[test]
    fn esc_then_the_pointer_opens_it_and_the_pointer_leaving_closes_it() {
        assert_eq!(play(&[(0, false, false), (40, true, false), (600, false, true), (9000, false, true), (9040, true, true), (9080, false, false), (9120, false, false), (9400, false, false), (9500, false, true)]),
            [false, false, true, true, true, true, true, false, false]);
    }

    #[test]
    fn interact_and_an_esc_that_opens_nothing_are_not_the_menu() {
        assert_eq!(play(&[(0, false, false), (40, false, true), (5000, false, true)]), [false; 3], "Interact held");
        assert_eq!(play(&[(0, false, false), (40, true, false), (80, false, false), (4000, false, true)]), [false; 4], "Esc long before");
        assert_eq!(play(&[(0, true, true), (40, true, true)]), [false; 2], "Esc already held");
    }

    #[test]
    fn another_window_in_front_changes_nothing() {
        let (mut p, t) = (Pause::new(), Instant::now());
        p.look(false, false, t);
        p.look(true, true, t);
        p.away();
        assert!(p.open);
        p.look(false, false, t + Duration::from_secs(60));
        assert!(p.open, "one look without the pointer");
        p.look(false, false, t + Duration::from_secs(61));
        assert!(!p.open);
    }
}
