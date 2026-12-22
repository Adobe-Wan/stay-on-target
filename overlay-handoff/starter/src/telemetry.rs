//! Optional: which Star Citizen ship and seat the player is in, for the page (feature "telemetry").
//!
//! Runs the reader and the WebSocket from telemetry inside this app. The page connects to ws://localhost:2943 (see
//! Overlay.connectTelemetry in web/overlay-bridge.js). If Stay On Target Link or Stay On Target In-Game already holds that
//! port, nothing starts here and the page talks to that one: same messages, one reader on the game.
//!
//! Needs the Star Citizen Developer Terms (telemetry/LICENSE-STAR-CITIZEN-DEVELOPER-TERMS.txt). Read them first.

use std::ptr::null_mut;
use std::sync::Arc;

use overlay_starter::config::*;
use stay_on_target_link::{passphrase, server, Hub, GAME_ADDR, PORT};
use windows_sys::Win32::Security::Credentials::*;
use windows_sys::Win32::System::DataExchange::*;
use windows_sys::Win32::System::Memory::{GlobalLock, GlobalUnlock};

use crate::app::{message, w};

const CF_UNICODETEXT: u32 = 13;

/// None inside: another app already serves the port.
pub struct Telemetry(Option<Arc<Hub>>);

/// Starts the reader. `status` hears its state in words each time it changes.
pub fn start(status: impl Fn(&'static str) + Send + 'static) -> Telemetry {
    Telemetry(start_hub(status))
}

fn start_hub(tell: impl Fn(&'static str) + Send + 'static) -> Option<Arc<Hub>> {
    let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().ok()?;
    let listeners = rt.block_on(server::bind(PORT)).ok()?;
    let hub = Hub::new(GAME_ADDR);
    *hub.pasted.lock().unwrap() = read_pasted();
    let h = hub.clone();
    std::thread::Builder::new()
        .name("telemetry".into())
        .spawn(move || {
            rt.block_on(async move {
                let mut status = h.status.subscribe();
                tokio::spawn(server::serve(h.clone(), listeners));
                tokio::spawn(stay_on_target_link::run_game(h.clone(), Arc::new(passphrase::lookup)));
                loop {
                    let s = *status.borrow_and_update();
                    tell(s.text());
                    if status.changed().await.is_err() {
                        return;
                    }
                }
            })
        })
        .ok()?;
    Some(hub)
}

impl Telemetry {
    /// The tray's Paste Telemetry Passphrase, for when the game's own profile doesn't have it.
    pub fn paste(&self) {
        let Some(hub) = &self.0 else {
            message("Another app is already reading Star Citizen's telemetry, so paste the passphrase from its tray icon.");
            return;
        };
        let text = clipboard_text().unwrap_or_default();
        match sc_telemetry_client::Passphrase::parse(&text) {
            Ok(Some(p)) => {
                save_pasted(text.trim());
                *hub.pasted.lock().unwrap() = Some(p);
                hub.retry.notify_one();
                message("Passphrase saved in Windows Credential Manager. Connecting to Star Citizen.");
            }
            _ => message("Copy the passphrase in Star Citizen first: Options > Comms, FOIP, VR & Head Tracking > Game Telemetry Passphrase."),
        }
    }
}

fn clipboard_text() -> Option<String> {
    unsafe {
        if OpenClipboard(null_mut()) == 0 {
            return None;
        }
        let mut out = None;
        let h = GetClipboardData(CF_UNICODETEXT);
        if !h.is_null() {
            let p = GlobalLock(h) as *const u16;
            if !p.is_null() {
                let mut n = 0;
                while n < 4096 && *p.add(n) != 0 {
                    n += 1;
                }
                out = Some(String::from_utf16_lossy(std::slice::from_raw_parts(p, n)));
                GlobalUnlock(h);
            }
        }
        CloseClipboard();
        out
    }
}

fn save_pasted(text: &str) {
    let target = w(CREDENTIAL);
    let user = w(APP_NAME);
    let blob = text.as_bytes();
    unsafe {
        let cred = CREDENTIALW {
            Type: CRED_TYPE_GENERIC,
            TargetName: target.as_ptr() as *mut u16,
            CredentialBlobSize: blob.len() as u32,
            CredentialBlob: blob.as_ptr() as *mut u8,
            Persist: CRED_PERSIST_LOCAL_MACHINE,
            UserName: user.as_ptr() as *mut u16,
            ..std::mem::zeroed()
        };
        CredWriteW(&cred, 0);
    }
}

fn read_pasted() -> Option<sc_telemetry_client::Passphrase> {
    let target = w(CREDENTIAL);
    let mut p: *mut CREDENTIALW = null_mut();
    unsafe {
        if CredReadW(target.as_ptr(), CRED_TYPE_GENERIC, 0, &mut p) == 0 || p.is_null() {
            return None;
        }
        let c = &*p;
        let bytes = std::slice::from_raw_parts(c.CredentialBlob, c.CredentialBlobSize as usize);
        let out = std::str::from_utf8(bytes).ok().and_then(|s| sc_telemetry_client::Passphrase::parse(s).ok().flatten());
        CredFree(p as *const _);
        out
    }
}
