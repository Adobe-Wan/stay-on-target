//! Whether Star Citizen is the window in front. Keys and mouse movement are read only then, so nothing typed in a chat,
//! a browser or anywhere else on the desktop is looked at (AdobeWan, 2026-12-28: "Don't record keys unless star citizen
//! is the focus").
//!
//! Every channel (LIVE, PTU, EPTU, HOTFIX, TECH-PREVIEW ...) is its own folder with the same program,
//! `<channel>\Bin64\StarCitizen.exe`, so the program's name covers them all, wherever the game is installed.

#[cfg(windows)]
pub fn game_in_front() -> bool {
    use std::cell::Cell;
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowThreadProcessId};
    thread_local! {
        /// The process last seen in front, and whether it is the game: its name is looked up only when that changes.
        static LAST: Cell<(u32, bool)> = const { Cell::new((0, false)) };
    }
    let mut pid = 0;
    unsafe { GetWindowThreadProcessId(GetForegroundWindow(), &mut pid) };
    let (last, game) = LAST.get();
    if pid == last {
        return game;
    }
    let game = pid != 0 && crate::passphrase::is_game(pid);
    LAST.set((pid, game));
    game
}

/// Only Windows has the game. Elsewhere (development) nothing reads keys.
#[cfg(not(windows))]
pub fn game_in_front() -> bool {
    false
}
