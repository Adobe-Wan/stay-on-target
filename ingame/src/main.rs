//! Stay On Target In-Game. One window over the game: borderless, transparent, always on top, and click-through, so
//! the game keeps the mouse, the keyboard and focus. It shows StayOnTarget.html from this app's folder in WebView2,
//! the same page the OBS version uses. Nothing is injected into the game and the game process is never opened.
//!
//! - Ctrl+Alt+E (or the tray's Edit Layout) makes the window take the mouse and keyboard and opens the editor over the
//!   live game. Leaving the editor gives the game its focus back.
//! - Ctrl+Alt+H (or the tray) hides the overlay. Hidden means the window is gone, so Windows stops composing it.
//!   With Hide Outside Star Citizen on, the same happens by itself while another program is in front.
//! - Keycap widgets: the window never has focus while you fly, so it reads just the keys the page's widgets show.
//! - Ship detection: Stay On Target Link's telemetry reader runs inside this app unless Link is already running.
#![cfg_attr(windows, windows_subsystem = "windows")]

#[cfg(not(windows))]
fn main() {
    eprintln!("Stay On Target In-Game {} runs on Windows 10 and 11.", stay_on_target_ingame::VERSION);
}

#[cfg(windows)]
fn main() {
    app::run();
}

#[cfg(windows)]
mod app {
    use std::path::{Path, PathBuf};
    use std::ptr::{null, null_mut};
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::{Arc, Mutex};
    use std::time::{Duration, Instant};

    use stay_on_target_ingame::*;
    use stay_on_target_link::{bindings, front, mobiglas, mouse, page_key, passphrase, server, view, Hub, Status, GAME_ADDR, PORT};
    use tao::dpi::{PhysicalPosition, PhysicalSize};
    use tao::event::{Event, StartCause, WindowEvent};
    use tao::event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy};
    use tao::monitor::MonitorHandle;
    use tao::platform::windows::{WindowBuilderExtWindows, WindowExtWindows};
    use tao::window::{Window, WindowBuilder};
    use tray_icon::menu::{Menu, MenuEvent, MenuId, MenuItem, PredefinedMenuItem};
    use tray_icon::{Icon, TrayIcon, TrayIconBuilder};
    use windows_sys::Win32::Foundation::*;
    use windows_sys::Win32::Graphics::Gdi::{MonitorFromWindow, MONITOR_DEFAULTTONEAREST};
    use windows_sys::Win32::Security::Credentials::*;
    use windows_sys::Win32::System::DataExchange::*;
    use windows_sys::Win32::System::Memory::{GlobalLock, GlobalUnlock};
    use windows_sys::Win32::System::Threading::{AttachThreadInput, CreateMutexW, GetCurrentThreadId};
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::*;
    use wry::{BackgroundThrottlingPolicy, WebContext, WebView, WebViewBuilder, WebViewBuilderExtWindows, WebViewExtWindows};

    const TRAY_ICON: &[u8] = include_bytes!("../assets/tray-32.rgba");
    /// The same Credential Manager entry Stay On Target Link uses, so a passphrase pasted in either app works in both.
    const CRED_TARGET: &str = "StayOnTargetLink/TelemetryPassphrase";
    const CF_UNICODETEXT: u32 = 13;
    /// Chromium inside WebView2: no throttling of a window that is never focused or that Windows thinks is covered;
    /// wry's own defaults (no mini menu, no SmartScreen lookups) kept. Controllers don't come from WebView2's Gamepad
    /// API: the app reads them itself (hid_win.rs), because WebView2 didn't list AdobeWan's sticks and pedals at all.
    const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,CalculateNativeWinOcclusion \
        --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows";

    /// Ctrl+Alt+E can reach the page as a plain E, which closes the editor there, just before the hotkey is seen here. A hotkey
    /// this soon after is that same press, and must not open the editor again.
    const SAME_PRESS: Duration = Duration::from_millis(400);

    enum Ev {
        Page(FromPage),
        /// A hotkey, and when it was seen: giving the game its focus back can hold this thread up for a moment.
        Hotkey(Action, Instant),
        Keys(Vec<(String, bool)>),
        Menu(MenuId),
        Link(Status),
        /// A script with the controllers' current state, from the reader thread.
        Pads(String),
        /// The game's window came to the front, or left it.
        Front(bool),
        /// Hide Outside Star Citizen: the pilot left the game, or is back.
        Away(bool),
        /// How far the mouse moved in the game since the last one.
        Mouse(i32, i32),
        /// The mobiGlas opened or closed, or the screen can't be looked at.
        MobiGlas(mobiglas::Seen),
        /// Which buttons open it changed.
        MobiGlasPads,
        /// A script with the pilot's head angles, or that no tracker is running, or with what may be missing.
        Head(String),
        /// A script with how the screen moved, while Set Timing for Me runs.
        Look(String),
        /// A newer release was found.
        Offer(Box<update::Offer>),
        /// Something about an update for the page to show.
        Update(serde_json::Value),
        /// The new version is in place: start it and leave.
        Updated,
    }

    fn w(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    fn message(text: &str) {
        unsafe { MessageBoxW(null_mut(), w(text).as_ptr(), w("Stay On Target In-Game").as_ptr(), MB_OK | MB_ICONINFORMATION) };
    }

    fn key_down(vk: u16) -> bool {
        unsafe { (GetAsyncKeyState(vk as i32) as u16 & 0x8000) != 0 }
    }

    fn data_dir() -> PathBuf {
        let base = std::env::var_os("LOCALAPPDATA").map(PathBuf::from).unwrap_or_else(std::env::temp_dir);
        base.join("StayOnTarget").join("InGame")
    }

    fn saved_monitor() -> Option<usize> {
        let s = std::fs::read_to_string(data_dir().join("settings.json")).ok()?;
        serde_json::from_str::<serde_json::Value>(&s).ok()?.get("monitor")?.as_u64().map(|v| v as usize)
    }

    fn save_monitor(i: usize) {
        let _ = std::fs::create_dir_all(data_dir());
        let _ = std::fs::write(data_dir().join("settings.json"), serde_json::json!({ "monitor": i }).to_string());
    }

    fn open(path: &Path) {
        let f = w(&path.display().to_string());
        unsafe { ShellExecuteW(null_mut(), w("open").as_ptr(), f.as_ptr(), null(), null(), SW_SHOWNORMAL) };
    }

    /// Windows lets only the app the pilot last typed into change which window is in front. The hotkey went to the
    /// game, so this joins the game's input queue for a moment to hand focus over (and later back).
    fn bring_to_front(h: HWND) {
        unsafe {
            if h.is_null() || IsWindow(h) == 0 {
                return;
            }
            let fg = GetForegroundWindow();
            let them = GetWindowThreadProcessId(fg, null_mut());
            let me = GetCurrentThreadId();
            let joined = them != 0 && them != me && AttachThreadInput(them, me, 1) != 0;
            SetForegroundWindow(h);
            BringWindowToTop(h);
            if joined {
                AttachThreadInput(them, me, 0);
            }
        }
    }

    /// Hide Outside Star Citizen, for the thread that looks which window is in front.
    #[derive(Default)]
    struct Follow {
        /// The page wants it: the switch is on.
        on: AtomicBool,
        /// A note is up that a pilot with no game running should read ([`Away::here`]).
        note: AtomicBool,
        /// The editor is open. This app is in front then, and the overlay stays.
        editing: AtomicBool,
    }

    /// Reads the two hotkeys always, and the page's keys only while the game is the window in front, the overlay shows and
    /// the editor is closed. A few cheap
    /// key-state reads, 30 times a second (60 while keycap widgets are watched).
    fn start_keys(proxy: EventLoopProxy<Ev>, watch: Arc<Mutex<KeyWatch>>, active: Arc<AtomicBool>, follow: Arc<Follow>) {
        std::thread::Builder::new()
            .name("keys".into())
            .spawn(move || {
                let mut chords = Chords::default();
                let mut was_front = false;
                let (mut away, t0) = (Away::default(), Instant::now());
                loop {
                    for a in chords.poll(key_down) {
                        let _ = proxy.send_event(Ev::Hotkey(a, Instant::now()));
                    }
                    let here = !follow.on.load(Ordering::Relaxed) || follow.editing.load(Ordering::Relaxed) || away.here(front::game_in_front(), follow.note.load(Ordering::Relaxed));
                    if let Some(on) = away.poll(here, t0.elapsed()) {
                        let _ = proxy.send_event(Ev::Away(on));
                    }
                    let watching = active.load(Ordering::Relaxed) && !watch.lock().unwrap().is_empty();
                    if !watching {
                        was_front = false;   // the editor or a hidden overlay counts as away: coming back is told
                    } else {
                        let front = front::game_in_front();
                        let turned = front != was_front;
                        was_front = front;
                        if turned && !front {
                            let _ = proxy.send_event(Ev::Front(false));   // before the keys are let go
                        }
                        let mut keys = watch.lock().unwrap();
                        let ch = if front { keys.poll(key_down) } else { keys.release_all() };
                        drop(keys);
                        if !ch.is_empty() {
                            let _ = proxy.send_event(Ev::Keys(ch));
                        }
                        if turned && front {
                            let _ = proxy.send_event(Ev::Front(true));   // after the keys that were already down
                        }
                    }
                    std::thread::sleep(Duration::from_millis(if watching { 16 } else { 33 }));
                }
            })
            .expect("the key thread starts");
    }

    /// Hands the mouse's movement to the window's thread. Asleep while there is none.
    fn start_mouse(proxy: EventLoopProxy<Ev>, feed: &mouse::Feed) {
        use tokio::sync::broadcast::error::RecvError;
        let mut moves = feed.moves.subscribe();
        let _ = std::thread::Builder::new().name("mouse-page".into()).spawn(move || loop {
            match moves.blocking_recv() {
                Ok((x, y)) => {
                    let _ = proxy.send_event(Ev::Mouse(x, y));
                }
                Err(RecvError::Lagged(_)) => {}
                Err(RecvError::Closed) => return,
            }
        });
    }

    /// Hands the mobiGlas opening and closing to the window's thread. Asleep in between.
    fn start_mobiglas(proxy: EventLoopProxy<Ev>, feed: &mobiglas::Feed) {
        let (mut seen, mut pads) = (feed.seen.subscribe(), feed.pads.subscribe());
        let _ = std::thread::Builder::new().name("mobiglas-page".into()).spawn(move || {
            let Ok(rt) = tokio::runtime::Builder::new_current_thread().build() else { return };
            rt.block_on(async {
                loop {
                    let e = tokio::select! {
                        r = seen.changed() => r.map(|()| Ev::MobiGlas(*seen.borrow_and_update())),
                        r = pads.changed() => r.map(|()| { pads.borrow_and_update(); Ev::MobiGlasPads }),
                    };
                    let Ok(e) = e else { return };
                    let _ = proxy.send_event(e);
                }
            });
        });
    }

    /// Runs Stay On Target Link's server and telemetry reader in this app. Returns None when Link is already running
    /// (its port is taken): the page then talks to Link itself, and nothing changes for the pilot.
    fn start_link(proxy: EventLoopProxy<Ev>, page_key: Option<String>) -> Option<Arc<Hub>> {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().ok()?;
        let listeners = rt.block_on(server::bind(PORT)).ok()?;
        let hub = Hub::new(GAME_ADDR);
        *hub.pasted.lock().unwrap() = read_pasted();
        if let Some(k) = page_key {
            let _ = hub.page_key.set(k);
        }
        let h = hub.clone();
        std::thread::Builder::new()
            .name("link".into())
            .spawn(move || {
                rt.block_on(async move {
                    let mut status = h.status.subscribe();
                    stay_on_target_link::spawn_all(&h, listeners, Arc::new(passphrase::lookup), bindings::Watcher::of_the_game(), view::Watcher::of_the_game(), key_down, front::game_in_front);
                    loop {
                        let s = *status.borrow_and_update();
                        let _ = proxy.send_event(Ev::Link(s));
                        if status.changed().await.is_err() {
                            return;
                        }
                    }
                })
            })
            .ok()?;
        Some(hub)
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
        let target = w(CRED_TARGET);
        let user = w("Stay On Target Link");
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
        let target = w(CRED_TARGET);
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

    /// Hands over what the page says. wry's own handler can't: it drops every message from a file:// page without a word,
    /// because the page's address has no host and its URL type refuses that. Until 3.1.0 the app therefore never heard
    /// that the editor had closed, and kept the mouse and keyboard.
    fn hear_page(webview: &WebView, proxy: EventLoopProxy<Ev>) -> windows_core::Result<()> {
        use webview2_com::{take_pwstr, WebMessageReceivedEventHandler};
        use windows_core::PWSTR;
        let handler = WebMessageReceivedEventHandler::create(Box::new(move |_, args| {
            let Some(args) = args else { return Ok(()) };
            let (mut from, mut text) = (PWSTR::null(), PWSTR::null());
            unsafe {
                args.Source(&mut from)?;
                if !take_pwstr(from).starts_with("file:///") {
                    return Ok(());   // only the page in this app's folder is listened to
                }
                args.TryGetWebMessageAsString(&mut text)?;
            }
            if let Some(m) = parse_page(&take_pwstr(text)) {
                let _ = proxy.send_event(Ev::Page(m));
            }
            Ok(())
        }));
        let mut token = Default::default();
        unsafe { webview.webview().add_WebMessageReceived(&handler, &mut token) }
    }

    /// Asks GitHub for the newest release, only when the page says the pilot wants to know.
    fn look_for_update(proxy: EventLoopProxy<Ev>, dir: PathBuf) {
        let _ = std::thread::Builder::new().name("update-check".into()).spawn(move || {
            let Some(have) = update::installed(&dir) else {
                let _ = proxy.send_event(Ev::Update(serde_json::json!({ "state": "test" })));
                return;
            };
            let found = (|| {
                let read = |path: &str| {
                    let body = net_win::get(&format!("{}{path}", update::API), 8 * 1024 * 1024, |_| {})?;
                    serde_json::from_slice::<serde_json::Value>(&body).map_err(|_| "GitHub's answer couldn't be read.".to_owned())
                };
                let latest = read("/releases/latest")?;
                match update::offer(&have, &latest, &serde_json::Value::Null)? {
                    Some(_) => update::offer(&have, &latest, &read("/releases?per_page=50")?),
                    None => Ok(None),
                }
            })();
            let _ = proxy.send_event(match found {
                Ok(Some(o)) => Ev::Offer(Box::new(o)),
                Ok(None) => Ev::Update(serde_json::json!({ "state": "newest" })),
                Err(e) => Ev::Update(serde_json::json!({ "state": "unknown", "why": e })),
            });
        });
    }

    /// Downloads the offered release, checks it and puts it in the app's folder.
    fn get_update(proxy: EventLoopProxy<Ev>, dir: PathBuf, offer: update::Offer) {
        let _ = std::thread::Builder::new().name("update-get".into()).spawn(move || {
            let mut said = 0;
            let r = net_win::get(&offer.url, update::MAX_ZIP, |n| {
                let pct = (n * 100 / offer.size).min(100);
                if pct > said {
                    said = pct;
                    let _ = proxy.send_event(Ev::Update(serde_json::json!({ "state": "downloading", "percent": pct })));
                }
            })
            .and_then(|zip| {
                let _ = proxy.send_event(Ev::Update(serde_json::json!({ "state": "applying" })));
                update::install(&dir, &zip, &offer)
            });
            let _ = proxy.send_event(match r {
                Ok(()) => Ev::Updated,
                Err(e) => Ev::Update(serde_json::json!({ "state": "failed", "why": e })),
            });
        });
    }

    struct Items {
        edit: MenuItem,
        hide: MenuItem,
        monitor: MenuItem,
        paste: MenuItem,
        report: MenuItem,
        folder: MenuItem,
        readme: MenuItem,
        quit: MenuItem,
    }

    struct App {
        window: Window,
        webview: WebView,
        tray: TrayIcon,
        items: Items,
        monitors: Vec<MonitorHandle>,
        monitor: usize,
        editing: bool,
        /// When the page last closed the editor itself.
        page_closed: Option<Instant>,
        /// The pilot hid it: Ctrl+Alt+H or the tray.
        hidden: bool,
        /// Hidden until Star Citizen is in front again.
        away: bool,
        /// The window is gone, for either reason.
        gone: bool,
        follow: Arc<Follow>,
        prev_front: isize,
        watch: Arc<Mutex<KeyWatch>>,
        active: Arc<AtomicBool>,
        hub: Option<Arc<Hub>>,
        dir: PathBuf,
        pads: Arc<hid_win::Shared>,
        visible: Arc<AtomicBool>,
        /// Mouse movement, and whether the page shows a Pitch / Yaw widget the mouse can move.
        mouse: Arc<mouse::Feed>,
        page_mouse: bool,
        /// The same for Hide Behind the mobiGlas.
        mobiglas: Arc<mobiglas::Feed>,
        page_mobiglas: bool,
        /// Set while Stay on the Dash has a thread reading OpenTrack; clearing it ends the thread.
        head: Option<Arc<AtomicBool>>,
        /// The same for Set Timing for Me, which looks at the screen for some ten seconds.
        look: Option<Arc<AtomicBool>>,
        proxy: EventLoopProxy<Ev>,
        offer: Option<update::Offer>,
        /// The pilot pressed Update and it is on its way: a second press does nothing.
        updating: bool,
        /// Start the new version once this one has let go of everything.
        restart: bool,
        /// This is the new version, started by an update: the editor opens, so What's New can ask about the layout.
        updated: bool,
    }

    impl App {
        fn hwnd(&self) -> HWND {
            self.window.hwnd() as HWND
        }

        fn eval(&self, js: &str) {
            let _ = self.webview.evaluate_script(js);
        }

        fn sync_active(&self) {
            let on = !self.editing && !self.gone;
            self.active.store(on, Ordering::Relaxed);
            self.mouse.want(mouse::PAGE, on && self.page_mouse);
            // Not `gone`: the answer stands while another window is in front, so coming back to an open mobiGlas doesn't flash the overlay.
            self.mobiglas.want(mouse::PAGE, !self.editing && !self.hidden && self.page_mobiglas);
        }

        fn tell_mobiglas(&self, s: mobiglas::Seen) {
            if self.page_mobiglas {
                self.eval(&format!("window.sotInGame&&sotInGame.mobiglas&&sotInGame.mobiglas({})", s.message()["s"]));
            }
        }

        fn tell_mobiglas_pads(&self) {
            if self.page_mobiglas {
                self.eval(&format!("window.sotInGame&&sotInGame.mobiglasPads&&sotInGame.mobiglasPads({})", self.mobiglas.pads_message()["pads"]));
            }
        }

        /// Reads the tracker's angles, and what may be missing, from now on, or stops. Off: no thread, no work at all.
        fn read_head(&mut self, on: bool) {
            if let Some(was) = self.head.take() {
                was.store(false, Ordering::Relaxed);
            }
            if on {
                let run = Arc::new(AtomicBool::new(true));
                let proxy = self.proxy.clone();
                head::start(run.clone(), self.visible.clone(), front::game_in_front, move |m| {
                    let _ = proxy.send_event(Ev::Head(head::script(&m)));
                });
                self.head = Some(run);
            }
        }

        /// Looks at how this screen moves, for Set Timing for Me, or stops. It ends on its own too (look::LONGEST_MS).
        fn look(&mut self, mark: Option<look::Mark>) {
            if let Some(was) = self.look.take() {
                was.store(false, Ordering::Relaxed);
            }
            if let (Some(mark), false, false) = (mark, self.editing, self.gone) {
                let run = Arc::new(AtomicBool::new(true));
                let proxy = self.proxy.clone();
                let monitor = unsafe { MonitorFromWindow(self.hwnd(), MONITOR_DEFAULTTONEAREST) } as isize;
                look::start(run.clone(), monitor, mark, front::game_in_front, move |js| {
                    let _ = proxy.send_event(Ev::Look(js));
                });
                self.look = Some(run);
            }
        }

        fn release_keys(&self) {
            self.eval(&front_script(false));
            let up = self.watch.lock().unwrap().release_all();
            if !up.is_empty() {
                self.eval(&keys_script(&up));
            }
        }

        /// Opens or closes the editor. `from_page`: the page already did it (its own switch, E, Done, first setup).
        fn set_edit(&mut self, on: bool, from_page: bool) {
            if self.editing == on {
                return;
            }
            if on {
                self.set_hidden(false);
                self.set_away(false);
            }
            self.editing = on;
            self.page_closed = (from_page && !on).then(Instant::now);
            self.follow.editing.store(on, Ordering::Relaxed);
            self.look(None);
            self.sync_active();
            self.release_keys();
            if on {
                self.prev_front = unsafe { GetForegroundWindow() } as isize;
                let _ = self.window.set_ignore_cursor_events(false);
                self.window.set_focusable(true);
                bring_to_front(self.hwnd());
                let _ = self.webview.focus();
                if !from_page {
                    self.eval("window.sotInGame&&sotInGame.edit(true)");
                }
            } else {
                if !from_page {
                    self.eval("window.sotInGame&&sotInGame.edit(false)");
                }
                let _ = self.window.set_ignore_cursor_events(true);
                self.window.set_focusable(false);
                let back = self.prev_front as HWND;
                if back != self.hwnd() {
                    bring_to_front(back);
                }
            }
            self.items.edit.set_text(if on { "Done Editing\tCtrl+Alt+E" } else { "Edit Layout\tCtrl+Alt+E" });
        }

        /// Ctrl+Alt+H, or the tray.
        fn set_hidden(&mut self, on: bool) {
            if self.hidden == on {
                return;
            }
            if on && self.editing {
                self.set_edit(false, false);
            }
            self.hidden = on;
            self.sync_active();
            self.show_or_hide();
            self.items.hide.set_text(if on { "Show Overlay\tCtrl+Alt+H" } else { "Hide Overlay\tCtrl+Alt+H" });
        }

        fn set_away(&mut self, on: bool) {
            self.away = on;
            self.show_or_hide();
        }

        /// Hidden means the window itself is hidden, not just see-through, and the page stops drawing.
        fn show_or_hide(&mut self) {
            let on = self.hidden || self.away;
            if self.gone == on {
                return;
            }
            self.gone = on;
            self.look(None);
            self.sync_active();
            self.visible.store(!on, Ordering::Relaxed);
            if !on {
                self.pads.resend.store(true, Ordering::Relaxed);
                // A tracker that closed while hidden was said to nobody. One that still runs is heard again at once.
                if self.head.is_some() {
                    self.eval(&head::script(&head::message(None, false)));
                }
            }
            unsafe {
                if on {
                    self.release_keys();
                    let _ = self.webview.set_visible(false);
                    ShowWindow(self.hwnd(), SW_HIDE);
                } else {
                    ShowWindow(self.hwnd(), SW_SHOWNOACTIVATE);
                    let _ = self.webview.set_visible(true);
                }
            }
        }

        fn cover(&self) {
            if let Some(m) = self.monitors.get(self.monitor) {
                let p = m.position();
                let s = m.size();
                self.window.set_outer_position(PhysicalPosition::new(p.x, p.y));
                self.window.set_inner_size(PhysicalSize::new(s.width, s.height));
            }
        }

        fn next_monitor(&mut self) {
            if self.monitors.len() < 2 {
                return;
            }
            self.monitor = (self.monitor + 1) % self.monitors.len();
            save_monitor(self.monitor);
            self.cover();
            // A monitor with another scale moves the window in two steps; the second sets the exact size.
            self.cover();
        }

        fn tooltip(&self, link: Option<Status>) {
            let mut t = format!("Stay On Target In-Game {VERSION}");
            if let Some(s) = link {
                t.push_str(" \u{00b7} ");
                t.push_str(s.text());
            }
            let _ = self.tray.set_tooltip(Some(t.chars().take(120).collect::<String>()));
        }

        fn paste(&self) {
            let Some(hub) = &self.hub else {
                message("Stay On Target Link is running on its own, so paste the passphrase from its tray icon.");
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

        /// Controller Report: what the app reads itself and what WebView2's own Gamepad API lists, side by side, in a
        /// text file the pilot can open or send. It shows product names and USB ids only, nothing personal.
        fn write_report(&self, page: &[String]) {
            let host = hid_win::report_lines(&self.pads.report.lock().unwrap());
            let mut t = format!("Stay On Target In-Game {VERSION}: Controller Report\r\n\r\n");
            t.push_str("Read by the app itself (this is what the overlay uses):\r\n");
            for l in host {
                t.push_str(&l);
                t.push_str("\r\n");
            }
            t.push_str("\r\nWebView2's own Gamepad API (for comparison; it may list nothing until a button is pressed with the editor open):\r\n");
            for l in page {
                t.push_str(l);
                t.push_str("\r\n");
            }
            t.push_str("\r\nIf a stick or pedal is missing from both lists: check that Windows sees it (Win+R, joy.cpl). If you use HidHide,\r\nadd StayOnTarget-InGame.exe to its allowed apps. If Star Citizen runs as administrator, run this app as administrator too.\r\n");
            let path = data_dir().join("Controller-Report.txt");
            match std::fs::write(&path, t) {
                Ok(()) => open(&path),
                Err(e) => message(&format!("The Controller Report couldn't be saved: {e}")),
            }
        }

        fn handle(&mut self, ev: Ev, cf: &mut ControlFlow) {
            match ev {
                Ev::Page(FromPage::Edit(on)) => self.set_edit(on, true),
                Ev::Page(FromPage::Keys(k)) => {
                    let mut wt = self.watch.lock().unwrap();
                    let up = wt.release_all();
                    wt.set(k);
                    drop(wt);
                    if !up.is_empty() {
                        self.eval(&keys_script(&up));
                    }
                }
                Ev::Page(FromPage::Report(lines)) => self.write_report(&lines),
                Ev::Page(FromPage::Quiet(on)) => {
                    self.pads.quiet.store(on, Ordering::Relaxed);
                    if !on {
                        self.pads.resend.store(true, Ordering::Relaxed);
                    }
                }
                Ev::Page(FromPage::MobiGlas(on)) => {
                    self.page_mobiglas = on;
                    self.sync_active();
                    let s = *self.mobiglas.seen.borrow();
                    self.tell_mobiglas(s);
                    self.tell_mobiglas_pads();
                }
                Ev::Page(FromPage::MobiGlasWake) => self.mobiglas.wake(),
                Ev::MobiGlasPads => self.tell_mobiglas_pads(),
                Ev::MobiGlas(s) => self.tell_mobiglas(s),
                Ev::Page(FromPage::Head(on)) => self.read_head(on),
                Ev::Head(js) => {
                    if self.head.is_some() && !self.gone {
                        self.eval(&js);
                    }
                }
                Ev::Page(FromPage::Look(mark)) => self.look(mark),
                Ev::Look(js) => {
                    if self.look.is_some() {
                        self.eval(&js);
                    }
                }
                Ev::Page(FromPage::Ready) => {
                    self.read_head(false);   // a page that just loaded asks again
                    self.look(None);
                    self.follow.on.store(false, Ordering::Relaxed);
                    self.pads.quiet.store(false, Ordering::Relaxed);
                    self.pads.resend.store(true, Ordering::Relaxed);
                    if std::mem::take(&mut self.updated) {
                        self.set_edit(true, false);
                    } else if self.editing {
                        self.eval("window.sotInGame&&sotInGame.edit(true)");
                    }
                }
                Ev::Hotkey(Action::Edit, at) => {
                    if !self.page_closed.take().is_some_and(|t| at.saturating_duration_since(t) < SAME_PRESS) {
                        self.set_edit(!self.editing, false);
                    }
                }
                // Nothing would be seen to change while the pilot is in another program, so there it does nothing.
                Ev::Hotkey(Action::Hide, _) => {
                    if !self.away {
                        self.set_hidden(!self.hidden);
                    }
                }
                Ev::Page(FromPage::Away { on, note }) => {
                    self.follow.note.store(note, Ordering::Relaxed);   // first: `on` alone would hide the note at once
                    self.follow.on.store(on, Ordering::Relaxed);
                }
                // One that was sent just before the editor opened is late.
                Ev::Away(on) => self.set_away(on && !self.editing),
                Ev::Keys(k) => {
                    if !self.editing && !self.gone {
                        self.eval(&keys_script(&k));
                    }
                }
                Ev::Front(on) => {
                    if !self.editing && !self.gone {
                        self.eval(&front_script(on));
                    }
                }
                Ev::Page(FromPage::Mouse(on)) => {
                    self.page_mouse = on;
                    self.sync_active();
                }
                Ev::Mouse(x, y) => {
                    if self.page_mouse && !self.editing && !self.gone {
                        self.eval(&format!("window.sotInGame&&sotInGame.mouse&&sotInGame.mouse({x},{y})"));
                    }
                }
                Ev::Page(FromPage::UpdateCheck) => look_for_update(self.proxy.clone(), self.dir.clone()),
                Ev::Page(FromPage::UpdateNow) => {
                    if let (false, Some(o)) = (self.updating, &self.offer) {
                        self.updating = true;
                        get_update(self.proxy.clone(), self.dir.clone(), o.clone());
                    }
                }
                Ev::Offer(o) => {
                    self.eval(&update::script(&o.to_page()));
                    self.offer = Some(*o);
                }
                Ev::Update(v) => {
                    if v["state"] == "failed" {
                        self.updating = false;
                    }
                    self.eval(&update::script(&v));
                }
                Ev::Updated => {
                    self.restart = true;
                    *cf = ControlFlow::Exit;
                }
                Ev::Link(s) => self.tooltip(Some(s)),
                Ev::Pads(js) => {
                    if !self.gone {
                        self.eval(&js);
                    }
                }
                Ev::Menu(id) => {
                    if id == *self.items.edit.id() {
                        self.set_edit(!self.editing, false);
                    } else if id == *self.items.hide.id() {
                        self.set_hidden(!self.hidden);
                    } else if id == *self.items.monitor.id() {
                        self.next_monitor();
                    } else if id == *self.items.paste.id() {
                        self.paste();
                    } else if id == *self.items.report.id() {
                        // The page answers with its half (FromPage::Report), then the file is written and opened.
                        self.eval("window.sotInGame&&sotInGame.report?sotInGame.report():window.ipc.postMessage('{\"t\":\"report\",\"lines\":[\"The page did not answer.\"]}')");
                    } else if id == *self.items.folder.id() {
                        open(&self.dir);
                    } else if id == *self.items.readme.id() {
                        open(&self.dir.join("README.txt"));
                    } else if id == *self.items.quit.id() {
                        *cf = ControlFlow::Exit;
                    }
                }
            }
        }
    }

    pub fn run() {
        // One copy at a time.
        let updated = std::env::args().any(|a| a.starts_with("--updated"));
        let mutex = unsafe {
            let mutex = CreateMutexW(null(), 0, w("Local\\StayOnTargetInGame").as_ptr());
            if mutex.is_null() || GetLastError() == ERROR_ALREADY_EXISTS {
                message("Stay On Target In-Game is already running. Its icon is in the tray by the clock.");
                return;
            }
            mutex as isize
        };
        let Some(dir) = std::env::current_exe().ok().and_then(|e| e.parent().map(Path::to_path_buf)) else { return };
        let html = dir.join("StayOnTarget.html");
        if !html.is_file() {
            message("StayOnTarget.html isn't next to this app. Unzip the whole folder and run the app from there.");
            return;
        }

        let event_loop = EventLoopBuilder::<Ev>::with_user_event().build();
        let proxy = event_loop.create_proxy();
        let monitors: Vec<MonitorHandle> = event_loop.available_monitors().collect();
        let primary = event_loop.primary_monitor().and_then(|p| monitors.iter().position(|m| m.position() == p.position())).unwrap_or(0);
        let monitor = pick_monitor(monitors.len(), primary, saved_monitor());
        let (pos, size) = monitors.get(monitor).map(|m| (m.position(), m.size())).unwrap_or((PhysicalPosition::new(0, 0), PhysicalSize::new(1920, 1080)));

        // Shown without taking focus, never in the taskbar, never focusable until the editor opens.
        let window = match WindowBuilder::new()
            .with_title("Stay On Target In-Game")
            .with_decorations(false)
            .with_transparent(true)
            .with_always_on_top(true)
            .with_resizable(false)
            .with_focused(false)
            .with_focusable(false)
            .with_skip_taskbar(true)
            .with_undecorated_shadow(false)
            .with_position(pos)
            .with_inner_size(size)
            .build(&event_loop)
        {
            Ok(win) => win,
            Err(e) => {
                message(&format!("The overlay window couldn't be made: {e}"));
                return;
            }
        };
        let _ = window.set_ignore_cursor_events(true);

        let _ = std::fs::create_dir_all(data_dir());
        let mut context = WebContext::new(Some(data_dir().join("WebView2")));
        // Lets this page connect to the ship and seat reader, here or in Link when that is running.
        let page_key = page_key::shared();
        let webview = match WebViewBuilder::new_with_web_context(&mut context)
            .with_initialization_script("Object.defineProperty(window, 'ipc', { value: Object.freeze({ postMessage: s => window.chrome.webview.postMessage(s) }) });")
            .with_initialization_script(page_key.as_deref().map(page_key::script).unwrap_or_default())
            .with_transparent(true)
            .with_focused(false)
            .with_devtools(std::env::var_os("SOT_DEVTOOLS").is_some())
            .with_background_throttling(BackgroundThrottlingPolicy::Disabled)
            .with_additional_browser_args(BROWSER_ARGS)
            .with_default_context_menus(false)
            .with_browser_accelerator_keys(false)
            .build(&window)
        {
            Ok(v) => v,
            Err(e) => {
                message(&format!(
                    "The overlay needs Microsoft Edge WebView2, which comes with Windows 10 and 11. If it was removed, install the \"Evergreen\" WebView2 Runtime from Microsoft, then start this app again.\n\n({e})"
                ));
                return;
            }
        };

        // Listening first, then the page: its first messages count too.
        if let Err(e) = hear_page(&webview, proxy.clone()).map_err(|e| e.to_string()).and_then(|_| webview.load_url(&page_url(&html)).map_err(|e| e.to_string())) {
            message(&format!("The overlay page couldn't be opened: {e}"));
            return;
        }

        let items = Items {
            edit: MenuItem::new("Edit Layout\tCtrl+Alt+E", true, None),
            hide: MenuItem::new("Hide Overlay\tCtrl+Alt+H", true, None),
            monitor: MenuItem::new("Move to Next Monitor", monitors.len() > 1, None),
            paste: MenuItem::new("Paste Telemetry Passphrase", true, None),
            report: MenuItem::new("Controller Report", true, None),
            folder: MenuItem::new("Open Folder", true, None),
            readme: MenuItem::new("Read Me", true, None),
            quit: MenuItem::new("Quit", true, None),
        };
        let menu = Menu::new();
        let _ = menu.append_items(&[
            &items.edit,
            &items.hide,
            &items.monitor,
            &PredefinedMenuItem::separator(),
            &items.paste,
            &items.report,
            &items.folder,
            &items.readme,
            &PredefinedMenuItem::separator(),
            &items.quit,
        ]);
        let menu_proxy = Mutex::new(proxy.clone());
        MenuEvent::set_event_handler(Some(Arc::new(move |e: MenuEvent| {
            let _ = menu_proxy.lock().unwrap().send_event(Ev::Menu(e.id));
        })));
        let icon = Icon::from_rgba(TRAY_ICON.to_vec(), 32, 32).ok();
        let mut tb = TrayIconBuilder::new().with_menu(Box::new(menu)).with_tooltip(format!("Stay On Target In-Game {VERSION}"));
        if let Some(i) = icon {
            tb = tb.with_icon(i);
        }
        let tray = match tb.build() {
            Ok(t) => t,
            Err(e) => {
                message(&format!("The tray icon couldn't be added: {e}"));
                return;
            }
        };

        let watch = Arc::new(Mutex::new(KeyWatch::default()));
        let active = Arc::new(AtomicBool::new(true));
        let follow = Arc::new(Follow::default());
        start_keys(proxy.clone(), watch.clone(), active.clone(), follow.clone());
        let mut hub = start_link(proxy.clone(), page_key.clone());
        // The version before may need a moment to let go of the port.
        for _ in 0..if updated { 10 } else { 0 } {
            if hub.is_some() {
                break;
            }
            std::thread::sleep(Duration::from_millis(200));
            hub = start_link(proxy.clone(), page_key.clone());
        }
        let visible = Arc::new(AtomicBool::new(true));
        let pads_proxy = proxy.clone();
        let pads = hid_win::start(Box::new(move |js| { let _ = pads_proxy.send_event(Ev::Pads(js)); }), visible.clone());

        // One reader for this page and, when Link's part runs here too, for an overlay in OBS.
        let feed = hub.as_ref().map_or_else(mouse::Feed::new, |h| h.mouse.clone());
        mouse::start(feed.clone());
        start_mouse(proxy.clone(), &feed);
        let behind = hub.as_ref().map_or_else(mobiglas::Feed::new, |h| h.mobiglas.clone());
        mobiglas::start(behind.clone());
        start_mobiglas(proxy.clone(), &behind);

        let mut app = App { window, webview, tray, items, monitors, monitor, editing: false, page_closed: None, hidden: false, away: false, gone: false, follow, prev_front: 0, watch, active, hub, dir, pads, visible, mouse: feed, page_mouse: false, mobiglas: behind, page_mobiglas: false, head: None, look: None, proxy, offer: None, updating: false, restart: false, updated: std::env::args().any(|a| a == "--updated") };
        app.tooltip(None);
        let _keep = context;
        event_loop.run(move |event, _, cf| {
            *cf = ControlFlow::Wait;
            match event {
                Event::NewEvents(StartCause::Init) => {}
                Event::UserEvent(ev) => app.handle(ev, cf),
                // Alt+F4 in the editor closes the editor, not the app: Quit is in the tray.
                Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => app.set_edit(false, false),
                Event::LoopDestroyed if app.restart => {
                    // The next copy must not find this one still running.
                    unsafe { CloseHandle(mutex as HANDLE) };
                    // Flying again already? Then the new one doesn't take the mouse; the pilot opens the editor when they like.
                    let how = if app.editing { "--updated" } else { "--updated-in-flight" };
                    let exe = app.dir.join("StayOnTarget-InGame.exe");
                    if std::process::Command::new(&exe).arg(how).current_dir(&app.dir).spawn().is_err() {
                        message("Stay On Target was updated, but Windows didn't start it. Open StayOnTarget-InGame.exe in its folder.");
                    }
                }
                _ => {}
            }
        });
    }
}
