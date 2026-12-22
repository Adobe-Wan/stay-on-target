//! Everything that makes this overlay yours. Change these first; the other files read them from here.

/// Shown in the tray, in message boxes and as the window's title.
pub const APP_NAME: &str = "Overlay Starter";
/// Letters and digits only. Names the single-instance lock and the Windows classes, so two overlays built from this
/// starter can run side by side only when their ids differ.
pub const APP_ID: &str = "OverlayStarter";
/// Under %LOCALAPPDATA%: the settings, the page's saved data (WebView2) and the Controller Report.
/// Changing it after release makes users start over.
pub const DATA_FOLDER: &str = "OverlayStarter";
/// The page, in the web folder next to the exe.
pub const PAGE: &str = "overlay.html";

/// Hotkeys are Ctrl+Alt plus one of these. Pick keys that no other overlay your users run already has: Stay On Target
/// In-Game uses Ctrl+Alt+E and Ctrl+Alt+H, so the starter doesn't.
pub const EDIT_KEY: u8 = b'O';
pub const HIDE_KEY: u8 = b'J';

/// Where a pasted Star Citizen telemetry passphrase is kept in Windows Credential Manager (telemetry feature only).
pub const CREDENTIAL: &str = "OverlayStarter/TelemetryPassphrase";
