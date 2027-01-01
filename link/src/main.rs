//! Stay On Target Link. On Windows it lives in the tray by the clock and has no window of its own: nothing is ever
//! drawn over the game, so it can't change how the game is presented (G-Sync, frame pacing). Its menu opens only from
//! the tray icon, and it speaks up only when the pilot starts it: the first time, or when it is already running. Elsewhere (for development) it runs in a terminal.
#![cfg_attr(windows, windows_subsystem = "windows")]

use std::sync::Arc;

#[cfg(windows)]
use stay_on_target_link::startup_outdated;
use stay_on_target_link::{bindings, front, page_key, passphrase, server, view, Hub, Lookup, Status, GAME_ADDR, PORT};

struct Args {
    game: String,
    port: u16,
}

fn args() -> Args {
    let mut a = Args { game: GAME_ADDR.to_owned(), port: PORT };
    let mut it = std::env::args().skip(1);
    while let Some(k) = it.next() {
        match k.as_str() {
            "--game" => a.game = it.next().unwrap_or(a.game),
            "--port" => a.port = it.next().and_then(|p| p.parse().ok()).unwrap_or(a.port),
            _ => {}
        }
    }
    a
}

/// Runs the link (server, game reader, key watcher) on one small thread. `changed` is called when the status changes.
fn start(hub: Arc<Hub>, port: u16, key_down: impl Fn(u16) -> bool + Send + Copy + 'static, changed: impl Fn(Status) + Send + 'static) -> Result<std::thread::JoinHandle<()>, String> {
    let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().map_err(|e| e.to_string())?;
    let listeners = rt.block_on(server::bind(port)).map_err(|_| format!("Port {port} is in use by another app."))?;
    let lookup: Lookup = Arc::new(passphrase::lookup);
    if let Some(key) = page_key::shared() {
        if let Some(dir) = std::env::current_exe().ok().as_deref().and_then(std::path::Path::parent) {
            page_key::write_beside_page(dir, &key);
        }
        let _ = hub.page_key.set(key);
    }
    Ok(std::thread::Builder::new()
        .name("link".into())
        .spawn(move || {
            rt.block_on(async move {
                let mut status = hub.status.subscribe();
                stay_on_target_link::spawn_all(&hub, listeners, lookup, bindings::Watcher::of_the_game(), view::Watcher::of_the_game(), key_down, front::game_in_front);
                loop {
                    let s = *status.borrow_and_update();
                    changed(s);
                    if status.changed().await.is_err() {
                        return;
                    }
                }
            })
        })
        .expect("the link thread starts"))
}

#[cfg(not(windows))]
fn main() {
    let a = args();
    let hub = Hub::new(&a.game);
    match start(hub, a.port, |_| false, |s| eprintln!("Stay On Target Link: {}", s.text())) {
        Ok(t) => { let _ = t.join(); }
        Err(e) => eprintln!("{e}"),
    }
}

#[cfg(windows)]
fn main() {
    tray::run(args());
}

#[cfg(windows)]
mod tray {
    use super::*;
    use std::ptr::{null, null_mut};
    use std::sync::atomic::{AtomicIsize, Ordering};
    use std::sync::OnceLock;

    use sc_telemetry_client::Passphrase;
    use windows_sys::Win32::Foundation::*;
    use windows_sys::Win32::Security::Credentials::*;
    use windows_sys::Win32::System::DataExchange::*;
    use windows_sys::Win32::System::LibraryLoader::{GetModuleHandleW, GetProcAddress, LoadLibraryExW, LOAD_LIBRARY_SEARCH_SYSTEM32};
    use windows_sys::Win32::System::Memory::{GlobalLock, GlobalUnlock};
    use windows_sys::Win32::System::Registry::*;
    use windows_sys::Win32::System::Threading::CreateMutexW;
    use windows_sys::Win32::UI::Controls::{TASKDIALOGCONFIG, TASKDIALOG_BUTTON, TDF_ALLOW_DIALOG_CANCELLATION, TDF_USE_HICON_MAIN};
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
    use windows_sys::Win32::UI::Shell::*;
    use windows_sys::Win32::UI::WindowsAndMessaging::*;

    const WM_TRAY: u32 = WM_APP + 1;
    const WM_STATUS: u32 = WM_APP + 2;
    const ID_PASTE: usize = 10;
    const ID_STARTUP: usize = 11;
    const ID_README: usize = 12;
    const ID_QUIT: usize = 13;
    const CF_UNICODETEXT: u32 = 13;
    const ICON: &[u8] = include_bytes!("../assets/link.ico");
    const CRED_TARGET: &str = "StayOnTargetLink/TelemetryPassphrase";
    const RUN_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const RUN_NAME: &str = "Stay On Target Link";
    const APP_KEY: &str = r"Software\Stay On Target Link";

    static HWND_ALL: AtomicIsize = AtomicIsize::new(0);
    static HUB: OnceLock<Arc<Hub>> = OnceLock::new();
    static TASKBAR_CREATED: OnceLock<u32> = OnceLock::new();
    static START_ERROR: OnceLock<String> = OnceLock::new();

    fn w(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    pub fn run(a: Args) {
        unsafe {
            // One copy at a time.
            let mutex = CreateMutexW(null(), 0, w("Local\\StayOnTargetLink").as_ptr());
            let running = GetLastError() == ERROR_ALREADY_EXISTS;
            if mutex.is_null() || running {
                // Without a word, opening it twice looks like it doesn't work.
                if running { say(&Message { head: "Link is already running", text: "You can go back to OBS. Link has no window, only an icon by the clock. If you don't see it, press ^ there.", note: "", yes: "", no: "OK" }); }
                return;
            }
            let hinst = GetModuleHandleW(null());
            let class = w("StayOnTargetLinkTray");
            let wc = WNDCLASSW { lpfnWndProc: Some(proc_), hInstance: hinst, lpszClassName: class.as_ptr(), ..std::mem::zeroed() };
            RegisterClassW(&wc);
            // A window that is never shown: it only receives the tray icon's messages and owns its menu.
            let hwnd = CreateWindowExW(0, class.as_ptr(), w("Stay On Target Link").as_ptr(), WS_POPUP, 0, 0, 0, 0, null_mut(), null_mut(), hinst, null());
            if hwnd.is_null() {
                return;
            }
            HWND_ALL.store(hwnd as isize, Ordering::SeqCst);
            let _ = TASKBAR_CREATED.set(RegisterWindowMessageW(w("TaskbarCreated").as_ptr()));

            let hub = Hub::new(&a.game);
            *hub.pasted.lock().unwrap() = read_pasted();
            let _ = HUB.set(hub.clone());
            stay_on_target_link::mouse::start(hub.mouse.clone());
            stay_on_target_link::mobiglas::start(hub.mobiglas.clone());
            let key_down = |vk: u16| (GetAsyncKeyState(vk as i32) as u16 & 0x8000) != 0;
            let post = |_s: Status| { PostMessageW(HWND_ALL.load(Ordering::SeqCst) as HWND, WM_STATUS, 0, 0); };
            if let Err(e) = start(hub, a.port, key_down, post) {
                let _ = START_ERROR.set(e);
            }
            add_icon(hwnd);
            mend_startup();
            first_run();
            let mut msg: MSG = std::mem::zeroed();
            while GetMessageW(&mut msg, null_mut(), 0, 0) > 0 {
                TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
            let _ = mutex;
        }
    }

    fn tip() -> String {
        if let Some(e) = START_ERROR.get() {
            return format!("Stay On Target Link: {e}");
        }
        let s = HUB.get().map(|h| *h.status.borrow()).unwrap_or(Status::Idle);
        format!("Stay On Target Link: {}", s.text())
    }

    fn copy_into(dst: &mut [u16], s: &str) {
        let v: Vec<u16> = s.encode_utf16().take(dst.len() - 1).collect();
        dst[..v.len()].copy_from_slice(&v);
        dst[v.len()] = 0;
    }

    unsafe fn icon_data(hwnd: HWND) -> NOTIFYICONDATAW {
        let mut nid: NOTIFYICONDATAW = std::mem::zeroed();
        nid.cbSize = std::mem::size_of::<NOTIFYICONDATAW>() as u32;
        nid.hWnd = hwnd;
        nid.uID = 1;
        nid
    }

    unsafe fn load_icon(size: SYSTEM_METRICS_INDEX) -> HICON {
        let px = GetSystemMetrics(size);   // larger on a scaled screen
        let off = LookupIconIdFromDirectoryEx(ICON.as_ptr(), 1, px, px, LR_DEFAULTCOLOR);
        if off <= 0 || off as usize >= ICON.len() {
            return LoadIconW(null_mut(), IDI_APPLICATION);
        }
        let img = &ICON[off as usize..];
        let h = CreateIconFromResourceEx(img.as_ptr(), img.len() as u32, 1, 0x0003_0000, px, px, LR_DEFAULTCOLOR);
        if h.is_null() { LoadIconW(null_mut(), IDI_APPLICATION) } else { h }
    }

    unsafe fn add_icon(hwnd: HWND) {
        let mut nid = icon_data(hwnd);
        nid.uFlags = NIF_ICON | NIF_MESSAGE | NIF_TIP;
        nid.uCallbackMessage = WM_TRAY;
        nid.hIcon = load_icon(SM_CXSMICON);
        copy_into(&mut nid.szTip, &tip());
        Shell_NotifyIconW(NIM_ADD, &nid);
    }

    unsafe fn update_tip(hwnd: HWND) {
        let mut nid = icon_data(hwnd);
        nid.uFlags = NIF_TIP;
        copy_into(&mut nid.szTip, &tip());
        Shell_NotifyIconW(NIM_MODIFY, &nid);
    }

    /// A short notice from the tray icon. Shown only after the pilot used the tray menu (outside the game).
    unsafe fn notice(hwnd: HWND, text: &str) {
        let mut nid = icon_data(hwnd);
        nid.uFlags = NIF_INFO;
        copy_into(&mut nid.szInfoTitle, "Stay On Target Link");
        copy_into(&mut nid.szInfo, text);
        Shell_NotifyIconW(NIM_MODIFY, &nid);
    }

    unsafe extern "system" fn proc_(hwnd: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
        if Some(&msg) == TASKBAR_CREATED.get() {
            add_icon(hwnd);   // Explorer restarted: the icon comes back
            return 0;
        }
        match msg {
            WM_STATUS => { update_tip(hwnd); 0 }
            WM_TRAY => {
                let ev = (lp as u32) & 0xFFFF;
                if ev == WM_RBUTTONUP || ev == WM_LBUTTONUP || ev == WM_CONTEXTMENU {
                    menu(hwnd);
                }
                0
            }
            WM_DESTROY => { PostQuitMessage(0); 0 }
            _ => DefWindowProcW(hwnd, msg, wp, lp),
        }
    }

    unsafe fn menu(hwnd: HWND) {
        let m = CreatePopupMenu();
        let status = w(&tip().replacen("Stay On Target Link: ", "", 1));
        AppendMenuW(m, MF_STRING | MF_GRAYED, 0, status.as_ptr());
        AppendMenuW(m, MF_SEPARATOR, 0, null());
        AppendMenuW(m, MF_STRING, ID_PASTE, w("Paste Passphrase").as_ptr());
        AppendMenuW(m, MF_STRING | if startup_on() { MF_CHECKED } else { MF_UNCHECKED }, ID_STARTUP, w("Start With Windows").as_ptr());
        AppendMenuW(m, MF_STRING, ID_README, w("Open Read Me").as_ptr());
        AppendMenuW(m, MF_SEPARATOR, 0, null());
        AppendMenuW(m, MF_STRING, ID_QUIT, w("Quit").as_ptr());
        let mut pt = POINT { x: 0, y: 0 };
        GetCursorPos(&mut pt);
        SetForegroundWindow(hwnd);   // so the menu closes when the pilot clicks elsewhere
        let cmd = TrackPopupMenu(m, TPM_RIGHTBUTTON | TPM_RETURNCMD | TPM_NONOTIFY, pt.x, pt.y, 0, hwnd, null()) as usize;
        DestroyMenu(m);
        match cmd {
            ID_PASTE => paste(hwnd),
            ID_STARTUP => set_startup(!startup_on()),
            ID_README => readme(),
            ID_QUIT => {
                Shell_NotifyIconW(NIM_DELETE, &icon_data(hwnd));
                DestroyWindow(hwnd);
            }
            _ => {}
        }
    }

    unsafe fn clipboard_text(hwnd: HWND) -> Option<String> {
        if OpenClipboard(hwnd) == 0 {
            return None;
        }
        let mut out = None;
        let h = GetClipboardData(CF_UNICODETEXT);
        if !h.is_null() {
            let p = GlobalLock(h) as *const u16;
            if !p.is_null() {
                let mut n = 0;
                while n < 4096 && *p.add(n) != 0 { n += 1; }
                out = Some(String::from_utf16_lossy(std::slice::from_raw_parts(p, n)));
                GlobalUnlock(h);
            }
        }
        CloseClipboard();
        out
    }

    unsafe fn paste(hwnd: HWND) {
        let text = clipboard_text(hwnd).unwrap_or_default();
        match Passphrase::parse(&text) {
            Ok(Some(p)) => {
                save_pasted(text.trim());
                if let Some(h) = HUB.get() {
                    *h.pasted.lock().unwrap() = Some(p);
                    h.retry.notify_one();
                }
                notice(hwnd, "Passphrase saved in Windows Credential Manager. Connecting to Star Citizen.");
            }
            _ => notice(hwnd, "Copy the passphrase in Star Citizen first: Options > Comms, FOIP, VR & Head Tracking > Game Telemetry Passphrase."),
        }
    }

    /// The pasted passphrase lives in Windows Credential Manager, for this Windows user only.
    unsafe fn save_pasted(text: &str) {
        let target = w(CRED_TARGET);
        let user = w("Stay On Target Link");
        let blob = text.as_bytes();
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

    unsafe fn read_pasted() -> Option<Passphrase> {
        let target = w(CRED_TARGET);
        let mut p: *mut CREDENTIALW = null_mut();
        if CredReadW(target.as_ptr(), CRED_TYPE_GENERIC, 0, &mut p) == 0 || p.is_null() {
            return None;
        }
        let c = &*p;
        let bytes = std::slice::from_raw_parts(c.CredentialBlob, c.CredentialBlobSize as usize);
        let out = std::str::from_utf8(bytes).ok().and_then(|s| Passphrase::parse(s).ok().flatten());
        CredFree(p as *const _);
        out
    }

    unsafe fn run_key(write: bool) -> Option<HKEY> {
        let mut key: HKEY = null_mut();
        let access = if write { KEY_READ | KEY_WRITE } else { KEY_READ };
        (RegOpenKeyExW(HKEY_CURRENT_USER, w(RUN_KEY).as_ptr(), 0, access, &mut key) == ERROR_SUCCESS).then_some(key)
    }

    unsafe fn startup_on() -> bool {
        let Some(k) = run_key(false) else { return false };
        let found = RegQueryValueExW(k, w(RUN_NAME).as_ptr(), null(), null_mut(), null_mut(), null_mut()) == ERROR_SUCCESS;
        RegCloseKey(k);
        found
    }

    /// A message, read top to bottom: what it is about, what that means, and buttons that say what they do.
    struct Message<'a> {
        /// The one thing to know, or the question. Nothing else on the message asks anything.
        head: &'a str,
        text: &'a str,
        /// Small print under the buttons. Empty: none.
        note: &'a str,
        /// The button that does something. Empty: there is nothing to do, only `no` to close it.
        yes: &'a str,
        /// The button that changes nothing. Esc and the window's X do the same.
        no: &'a str,
    }

    /// Shows a message with Link's own icon and waits. True when the pilot pressed `yes`.
    unsafe fn say(m: &Message) -> bool {
        type Show = unsafe extern "system" fn(*const TASKDIALOGCONFIG, *mut i32, *mut i32, *mut windows_sys::core::BOOL) -> i32;
        let title = w("Stay On Target Link");
        // Looked up when needed, not linked: a Windows that doesn't have it would refuse to start Link at all.
        let lib = LoadLibraryExW(w("comctl32.dll").as_ptr(), null_mut(), LOAD_LIBRARY_SEARCH_SYSTEM32);
        let show = if lib.is_null() { None } else { GetProcAddress(lib, c"TaskDialogIndirect".as_ptr() as *const u8) };
        if let Some(show) = show {
            let show: Show = std::mem::transmute(show);
            let (head, text, note, yes, no) = (w(m.head), w(m.text), w(m.note), w(m.yes), w(m.no));
            let all = [TASKDIALOG_BUTTON { nButtonID: IDYES, pszButtonText: yes.as_ptr() }, TASKDIALOG_BUTTON { nButtonID: IDCANCEL, pszButtonText: no.as_ptr() }];
            let buttons = if m.yes.is_empty() { &all[1..] } else { &all[..] };
            let mut c: TASKDIALOGCONFIG = std::mem::zeroed();
            c.cbSize = std::mem::size_of::<TASKDIALOGCONFIG>() as u32;
            c.dwFlags = TDF_USE_HICON_MAIN | TDF_ALLOW_DIALOG_CANCELLATION;
            c.pszWindowTitle = title.as_ptr();
            c.Anonymous1.hMainIcon = load_icon(SM_CXICON);
            c.pszMainInstruction = head.as_ptr();
            c.pszContent = text.as_ptr();
            c.pszFooter = if m.note.is_empty() { null() } else { note.as_ptr() };
            c.cButtons = buttons.len() as u32;
            c.pButtons = buttons.as_ptr();
            let mut pressed = 0;
            if show(&c, &mut pressed, null_mut(), null_mut()) == 0 {
                return pressed == IDYES;
            }
        }
        // The plain message box can't name its buttons, so the question comes last, right above Yes and No.
        let (text, kind) = if m.yes.is_empty() { (format!("{}\n\n{}\n\n{}", m.head, m.text, m.note), MB_OK) } else { (format!("{}\n\n{}\n\n{}", m.text, m.note, m.head), MB_YESNO) };
        MessageBoxW(null_mut(), w(text.trim_end()).as_ptr(), title.as_ptr(), kind | MB_SETFOREGROUND) == IDYES
    }

    /// The first time Link is opened: say that it runs, and offer to start it with Windows, so opening it is a one-time
    /// step. Asked once; nothing is set unless the pilot presses Start With Windows, and the tray menu changes it any time.
    unsafe fn first_run() {
        let mut key: HKEY = null_mut();
        if startup_on() || RegCreateKeyExW(HKEY_CURRENT_USER, w(APP_KEY).as_ptr(), 0, null(), 0, KEY_READ | KEY_WRITE, null(), &mut key, null_mut()) != ERROR_SUCCESS {
            return;
        }
        let asked = w("AskedStartWithWindows");
        if RegQueryValueExW(key, asked.as_ptr(), null(), null_mut(), null_mut(), null_mut()) != ERROR_SUCCESS {
            if let Some(e) = START_ERROR.get() {
                say(&Message {
                    head: "Link can't connect",
                    text: "Stay On Target In-Game is probably open. It has Link built in, so you don't need this app while it runs.\n\nIf it isn't open, restart your PC and open Link again.",
                    note: e, yes: "", no: "OK",
                });
            } else {
                let yes = say(&Message {
                    head: "Start Link with Windows?",
                    text: "It will be ready whenever you fly, with nothing to open first.\n\nLink is running now. When you go back to OBS, setup continues by itself.",
                    note: "Link has no window. To change this or quit, right-click its icon by the clock.",
                    yes: "Start With Windows", no: "Not Now",
                });
                if yes { set_startup(true); }
                let one = 1u32;
                RegSetValueExW(key, asked.as_ptr(), 0, REG_DWORD, &one as *const u32 as *const u8, 4);
            }
        }
        RegCloseKey(key);
    }

    /// After an update Windows may still start the copy that was replaced: point it at this one. A copy that is still
    /// there, somewhere else, is the pilot's to choose.
    unsafe fn mend_startup() {
        let (Some(old), Ok(exe)) = (startup_path(), std::env::current_exe()) else { return };
        if startup_outdated(std::path::Path::new(&old), &exe, std::path::Path::new(&old).exists()) { set_startup(true); }
    }

    /// The program Windows starts, as set_startup wrote it.
    unsafe fn startup_path() -> Option<String> {
        let k = run_key(false)?;
        let mut buf = [0u16; 1024];
        let mut len = (buf.len() * 2) as u32;
        let ok = RegQueryValueExW(k, w(RUN_NAME).as_ptr(), null(), null_mut(), buf.as_mut_ptr() as *mut u8, &mut len) == ERROR_SUCCESS;
        RegCloseKey(k);
        let end = (len as usize / 2).min(buf.len());
        ok.then(|| String::from_utf16_lossy(&buf[..end]).trim_end_matches('\0').trim_matches('"').to_owned())
    }

    unsafe fn set_startup(on: bool) {
        let Some(k) = run_key(true) else { return };
        if on {
            if let Ok(exe) = std::env::current_exe() {
                let v = w(&format!("\"{}\"", exe.display()));
                RegSetValueExW(k, w(RUN_NAME).as_ptr(), 0, REG_SZ, v.as_ptr() as *const u8, (v.len() * 2) as u32);
            }
        } else {
            RegDeleteValueW(k, w(RUN_NAME).as_ptr());
        }
        RegCloseKey(k);
    }

    /// Link's read-me, in docs/link beside the exe (or right beside it, in a test build), in the pilot's text editor. Nothing is fetched from the internet.
    unsafe fn readme() {
        if let Some(dir) = std::env::current_exe().ok().and_then(|e| e.parent().map(|d| d.to_path_buf())) {
            let f = Some(dir.join("docs").join("link").join("README.txt")).filter(|f| f.exists()).unwrap_or_else(|| dir.join("README.txt"));
            let f = w(&f.display().to_string());
            ShellExecuteW(null_mut(), w("open").as_ptr(), f.as_ptr(), null(), null(), SW_SHOWNORMAL);
        }
    }
}
