//! The overlay's bound keys (Show Anyway, Load Offered Layout, Pause Ship Detection), heard while the game has focus.
//!
//! OBS hears no keys while Star Citizen has focus, so the helper listens instead. It reads the state of the two or
//! three bound keys 25 times a second, only while an overlay is connected, the game is streaming and its window is in front
//! ([`crate::front`]). This never
//! takes the key from the game or any other app (unlike a registered hotkey), and it sees nothing but those keys.
//!
//! It also reads the keys the overlay's keycap widgets show (W, Space, Left Ctrl...), so they light up on stream while
//! the game has focus (AdobeWan, 2026-12-21: "can we really not display key presses? There has to be a way."). Only the
//! codes the overlay sends in its "watch" list, at most [`MAX_WATCH`], only while it is connected and the game is in front, and only up / down
//! changes go back to it: never a log, never any other key.

use std::collections::HashMap;
use std::sync::Arc;
use std::time::Duration;

use crate::{Hub, Status};

pub const POLL: Duration = Duration::from_millis(40);
/// How often the keycap widgets' keys are read while an overlay watches some: 40 times a second, under the overlay's
/// own 66 ms text rate, so a tap is never missed on stream.
pub const WATCH_POLL: Duration = Duration::from_millis(25);
/// The most keys one overlay may ask to be watched. A layout has a few keycaps; this only guards against a bad message.
pub const MAX_WATCH: usize = 32;

/// The Windows virtual-key code for any key or mouse button a keycap widget can show: [`vk_of`]'s keys plus the
/// modifiers, Space, Enter, Tab and the like, and the mouse buttons the page treats as keys.
pub fn display_vk_of(code: &str) -> Option<u16> {
    if let Some(vk) = vk_of(code) {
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
pub async fn watch(hub: Arc<Hub>, down: impl Fn(u16) -> bool, in_front: impl Fn() -> bool) {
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
        if !in_front() {
            held.clear();
            tokio::time::sleep(POLL).await;
            continue;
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

/// On `hub.key_states`, in order with the keys: the game's window came to the front (true) or left it. An overlay needs it
/// to tell a key pressed in the game from one already down when the game came back. No key has this name.
pub const FRONT: &str = "";

/// Reads the keys every connected overlay watches and sends each up / down change on `hub.key_states`. Asleep while
/// no overlay watches a key. A key that stops being watched while held is sent as released, and so is every held key
/// when another window comes to the front: until the game is back, no key is read.
pub async fn watch_display(hub: Arc<Hub>, down: impl Fn(u16) -> bool, in_front: impl Fn() -> bool) {
    let mut held: HashMap<String, bool> = HashMap::new();
    let mut was_front = false;
    loop {
        let codes = hub.watched();
        held.retain(|c, d| {
            let keep = codes.iter().any(|(w, _)| w == c);
            if !keep && *d {
                let _ = hub.key_states.send((c.clone(), false));
            }
            keep
        });
        if codes.is_empty() {
            was_front = false;
            hub.watch_changed.notified().await;
            continue;
        }
        let front = in_front();
        let turned = front != was_front;
        was_front = front;
        if turned && !front {
            let _ = hub.key_states.send((FRONT.into(), false));   // before the keys are let go
        }
        for (code, vk) in &codes {
            let now = front && down(*vk);
            let was = held.get(code).copied().unwrap_or(false);
            if now != was {
                let _ = hub.key_states.send((code.clone(), now));
            }
            held.insert(code.clone(), now);
        }
        if turned && front {
            let _ = hub.key_states.send((FRONT.into(), true));   // after the keys that were already down
        }
        tokio::select! {
            _ = tokio::time::sleep(WATCH_POLL) => {}
            _ = hub.watch_changed.notified() => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn display_keys_add_modifiers_space_and_mouse() {
        assert_eq!(display_vk_of("KeyW"), Some(b'W' as u16));
        assert_eq!(display_vk_of("Space"), Some(0x20));
        assert_eq!(display_vk_of("ControlLeft"), Some(0xA2));
        assert_eq!(display_vk_of("MouseLeft"), Some(0x01));
        assert_eq!(display_vk_of("Nope"), None);
    }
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
