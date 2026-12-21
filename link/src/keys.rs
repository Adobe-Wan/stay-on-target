//! The overlay's bound keys (Show Anyway, Load Offered Layout, Pause Ship Detection), heard while the game has focus.
//!
//! OBS hears no keys while Star Citizen has focus, so the helper listens instead. It reads the state of the two or
//! three bound keys 25 times a second, only while an overlay is connected and the game is streaming. This never
//! takes the key from the game or any other app (unlike a registered hotkey), and it sees nothing but those keys.

use std::sync::Arc;
use std::time::Duration;

use crate::{Hub, Status};

pub const POLL: Duration = Duration::from_millis(40);

/// The Windows virtual-key code for a KeyboardEvent.code name the overlay sends.
pub fn vk_of(code: &str) -> Option<u16> {
    let b = code.as_bytes();
    if let Some(c) = code.strip_prefix("Key").filter(|c| c.len() == 1 && b[3].is_ascii_uppercase()) {
        return Some(c.as_bytes()[0] as u16);
    }
    if let Some(c) = code.strip_prefix("Digit").filter(|c| c.len() == 1 && c.as_bytes()[0].is_ascii_digit()) {
        return Some(c.as_bytes()[0] as u16);
    }
    if let Some(n) = code.strip_prefix('F').and_then(|n| n.parse::<u16>().ok()).filter(|n| (1..=24).contains(n)) {
        return Some(0x6F + n);
    }
    if let Some(n) = code.strip_prefix("Numpad").and_then(|n| n.parse::<u16>().ok()).filter(|n| *n <= 9) {
        return Some(0x60 + n);
    }
    Some(match code {
        "Insert" => 0x2D, "Delete" => 0x2E, "Home" => 0x24, "End" => 0x23, "PageUp" => 0x21, "PageDown" => 0x22,
        "ScrollLock" => 0x91, "Pause" => 0x13, "PrintScreen" => 0x2C,
        "ArrowLeft" => 0x25, "ArrowUp" => 0x26, "ArrowRight" => 0x27, "ArrowDown" => 0x28,
        "NumpadMultiply" => 0x6A, "NumpadAdd" => 0x6B, "NumpadSubtract" => 0x6D, "NumpadDecimal" => 0x6E, "NumpadDivide" => 0x6F,
        "Backquote" => 0xC0, "Minus" => 0xBD, "Equal" => 0xBB, "BracketLeft" => 0xDB, "BracketRight" => 0xDD,
        "Backslash" => 0xDC, "Semicolon" => 0xBA, "Quote" => 0xDE, "Comma" => 0xBC, "Period" => 0xBE, "Slash" => 0xBF,
        _ => return None,
    })
}

/// Watches the bound keys and tells every overlay when one goes down. `down` reads one key's state.
pub async fn watch(hub: Arc<Hub>, down: impl Fn(u16) -> bool) {
    let mut status = hub.status.subscribe();
    let mut held: Vec<(String, bool)> = Vec::new();
    loop {
        // Asleep unless the game is streaming to a connected overlay.
        while *status.borrow_and_update() != Status::Connected {
            held.clear();
            if status.changed().await.is_err() {
                return;
            }
        }
        let keys = hub.keys.lock().unwrap().clone();
        for (action, code) in keys {
            let Some(vk) = vk_of(&code) else { continue };
            let now = down(vk);
            let was = held.iter().find(|(a, _)| *a == action).map(|(_, d)| *d).unwrap_or(true);   // a key already held when watching starts doesn't count
            if now && !was {
                let _ = hub.key_events.send(action.clone());
            }
            match held.iter_mut().find(|(a, _)| *a == action) {
                Some(h) => h.1 = now,
                None => held.push((action, now)),
            }
        }
        tokio::time::sleep(POLL).await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn key_names_become_virtual_keys() {
        assert_eq!(vk_of("Insert"), Some(0x2D));
        assert_eq!(vk_of("ScrollLock"), Some(0x91));
        assert_eq!(vk_of("KeyK"), Some(b'K' as u16));
        assert_eq!(vk_of("Digit7"), Some(b'7' as u16));
        assert_eq!(vk_of("F13"), Some(0x7C));
        assert_eq!(vk_of("F24"), Some(0x87));
        assert_eq!(vk_of("Numpad5"), Some(0x65));
        assert_eq!(vk_of("F25"), None);
        assert_eq!(vk_of("Keyk"), None);
        assert_eq!(vk_of("ControlLeft"), None);
    }
}
