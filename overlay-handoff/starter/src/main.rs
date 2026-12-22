//! One window over the game: borderless, transparent, always on top, and click-through, so the game keeps the mouse,
//! the keyboard and focus. It shows web/overlay.html in WebView2. Nothing is injected into the game and the game process
//! is never opened.
//!
//! - Ctrl+Alt+EDIT_KEY (or the tray's Edit) makes the window take the mouse and keyboard and opens the page's editor over
//!   the live game. Leaving the editor gives the game its focus back.
//! - Ctrl+Alt+HIDE_KEY (or the tray) hides the overlay. Hidden means the window is gone, so Windows stops composing it.
//! - Keys: the window never has focus while you play, so the host reads just the keys the page asks for.
//! - Telemetry (optional, Star Citizen only): `cargo build --features telemetry`, see telemetry.rs.
#![cfg_attr(windows, windows_subsystem = "windows")]

#[cfg(not(windows))]
fn main() {
    eprintln!("{} {} runs on Windows 10 and 11.", overlay_starter::config::APP_NAME, overlay_starter::VERSION);
}

#[cfg(windows)]
fn main() {
    app::run();
}

#[cfg(all(windows, feature = "telemetry"))]
mod telemetry;

#[cfg(windows)]
mod app {
    use std::path::{Path, PathBuf};
    use std::ptr::{null, null_mut};
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::{Arc, Mutex};
    use std::time::Duration;

    use overlay_starter::config::*;
    use overlay_starter::*;
    use tao::dpi::{PhysicalPosition, PhysicalSize};
    use tao::event::{Event, StartCause, WindowEvent};
    use tao::event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy};
    use tao::monitor::MonitorHandle;
    use tao::platform::windows::{WindowBuilderExtWindows, WindowExtWindows};
    use tao::window::{Window, WindowBuilder};
    use tray_icon::menu::{Menu, MenuEvent, MenuId, MenuItem, PredefinedMenuItem};
    use tray_icon::{Icon, TrayIcon, TrayIconBuilder};
    use windows_sys::Win32::Foundation::*;
    use windows_sys::Win32::System::Threading::{AttachThreadInput, CreateMutexW, GetCurrentThreadId};
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::*;
    use wry::{BackgroundThrottlingPolicy, WebContext, WebView, WebViewBuilder, WebViewBuilderExtWindows};

    const TRAY_ICON: &[u8] = include_bytes!("../assets/tray-32.rgba");
    /// Chromium inside WebView2: no throttling of a window that is never focused or that Windows thinks is covered;
    /// wry's own defaults (no mini menu, no SmartScreen lookups) kept. Controllers don't come from WebView2's Gamepad
    /// API: the app reads them itself (hid_win.rs), because WebView2 didn't list real sticks and pedals at all.
    const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,CalculateNativeWinOcclusion \
        --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows";

    enum Ev {
        Page(FromPage),
        Hotkey(Action),
        Keys(Vec<(String, bool)>),
        Menu(MenuId),
        /// Telemetry's state in words, for the tray's tooltip.
        #[cfg_attr(not(feature = "telemetry"), allow(dead_code))]
        Telemetry(&'static str),
        /// A script with the controllers' current state, from the reader thread.
        Pads(String),
    }

    pub fn w(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    pub fn message(text: &str) {
        unsafe { MessageBoxW(null_mut(), w(text).as_ptr(), w(APP_NAME).as_ptr(), MB_OK | MB_ICONINFORMATION) };
    }

    fn key_down(vk: u16) -> bool {
        unsafe { (GetAsyncKeyState(vk as i32) as u16 & 0x8000) != 0 }
    }

    fn data_dir() -> PathBuf {
        let base = std::env::var_os("LOCALAPPDATA").map(PathBuf::from).unwrap_or_else(std::env::temp_dir);
        base.join(DATA_FOLDER)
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

    /// Reads the hotkeys always, and the page's keys while the overlay shows and the editor is closed. A few cheap
    /// key-state reads, 30 times a second (60 while keycap widgets are watched).
    fn start_keys(proxy: EventLoopProxy<Ev>, watch: Arc<Mutex<KeyWatch>>, active: Arc<AtomicBool>) {
        std::thread::Builder::new()
            .name("keys".into())
            .spawn(move || {
                let mut chords = Chords::default();
                loop {
                    for a in chords.poll(key_down) {
                        let _ = proxy.send_event(Ev::Hotkey(a));
                    }
                    let watching = active.load(Ordering::Relaxed) && !watch.lock().unwrap().is_empty();
                    if watching {
                        let ch = watch.lock().unwrap().poll(key_down);
                        if !ch.is_empty() {
                            let _ = proxy.send_event(Ev::Keys(ch));
                        }
                    }
                    std::thread::sleep(Duration::from_millis(if watching { 16 } else { 33 }));
                }
            })
            .expect("the key thread starts");
    }

    /// The web folder next to the exe. A debug build also finds the one in the source folder, so `cargo run` works.
    fn web_dir(exe_dir: &Path) -> PathBuf {
        let beside = exe_dir.join("web");
        if cfg!(debug_assertions) && !beside.join(PAGE).is_file() {
            return Path::new(env!("CARGO_MANIFEST_DIR")).join("web");
        }
        beside
    }

    fn label(what: &str, key: u8) -> String {
        format!("{what}\tCtrl+Alt+{}", key as char)
    }

    struct Items {
        edit: MenuItem,
        hide: MenuItem,
        monitor: MenuItem,
        #[cfg(feature = "telemetry")]
        paste: MenuItem,
        report: MenuItem,
        folder: MenuItem,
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
        hidden: bool,
        prev_front: isize,
        watch: Arc<Mutex<KeyWatch>>,
        active: Arc<AtomicBool>,
        #[cfg(feature = "telemetry")]
        telemetry: crate::telemetry::Telemetry,
        dir: PathBuf,
        pads: Arc<hid_win::Shared>,
        visible: Arc<AtomicBool>,
    }

    impl App {
        fn hwnd(&self) -> HWND {
            self.window.hwnd() as HWND
        }

        fn eval(&self, js: &str) {
            let _ = self.webview.evaluate_script(js);
        }

        fn sync_active(&self) {
            self.active.store(!self.editing && !self.hidden, Ordering::Relaxed);
        }

        fn release_keys(&self) {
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
            if on && self.hidden {
                self.set_hidden(false);
            }
            self.editing = on;
            self.sync_active();
            self.release_keys();
            if on {
                self.prev_front = unsafe { GetForegroundWindow() } as isize;
                let _ = self.window.set_ignore_cursor_events(false);
                self.window.set_focusable(true);
                bring_to_front(self.hwnd());
                let _ = self.webview.focus();
                if !from_page {
                    self.eval("window.overlayHost&&overlayHost.edit(true)");
                }
            } else {
                if !from_page {
                    self.eval("window.overlayHost&&overlayHost.edit(false)");
                }
                let _ = self.window.set_ignore_cursor_events(true);
                self.window.set_focusable(false);
                let back = self.prev_front as HWND;
                if back != self.hwnd() {
                    bring_to_front(back);
                }
            }
            self.items.edit.set_text(label(if on { "Done Editing" } else { "Edit" }, EDIT_KEY));
        }

        /// Hidden means the window itself is hidden, not just see-through, and the page stops drawing.
        fn set_hidden(&mut self, on: bool) {
            if self.hidden == on {
                return;
            }
            if on && self.editing {
                self.set_edit(false, false);
            }
            self.hidden = on;
            self.sync_active();
            self.visible.store(!on, Ordering::Relaxed);
            if !on {
                self.pads.resend.store(true, Ordering::Relaxed);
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
            self.items.hide.set_text(label(if on { "Show Overlay" } else { "Hide Overlay" }, HIDE_KEY));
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

        fn tooltip(&self, telemetry: Option<&str>) {
            let mut t = format!("{APP_NAME} {VERSION}");
            if let Some(s) = telemetry {
                t.push_str(" \u{00b7} ");
                t.push_str(s);
            }
            let _ = self.tray.set_tooltip(Some(t.chars().take(120).collect::<String>()));
        }

        /// Controller Report: what the app reads itself and what WebView2's own Gamepad API lists, side by side, in a
        /// text file the pilot can open or send. It shows product names and USB ids only, nothing personal.
        fn write_report(&self, page: &[String]) {
            let host = hid_win::report_lines(&self.pads.report.lock().unwrap());
            let mut t = format!("{APP_NAME} {VERSION}: Controller Report\r\n\r\n");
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
            t.push_str("\r\nIf a stick or pedal is missing from both lists: check that Windows sees it (Win+R, joy.cpl). If you use HidHide,\r\nadd this app to its allowed apps. If the game runs as administrator, run this app as administrator too.\r\n");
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
                Ev::Page(FromPage::Ready) => {
                    self.pads.resend.store(true, Ordering::Relaxed);
                    if self.editing {
                        self.eval("window.overlayHost&&overlayHost.edit(true)");
                    }
                }
                Ev::Hotkey(Action::Edit) => self.set_edit(!self.editing, false),
                Ev::Hotkey(Action::Hide) => self.set_hidden(!self.hidden),
                Ev::Keys(k) => {
                    if !self.editing && !self.hidden {
                        self.eval(&keys_script(&k));
                    }
                }
                Ev::Telemetry(s) => self.tooltip(Some(s)),
                Ev::Pads(js) => {
                    if !self.hidden {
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
                    } else if id == *self.items.report.id() {
                        // The page answers with its half (FromPage::Report), then the file is written and opened.
                        self.eval("window.overlayHost&&overlayHost.report?overlayHost.report():window.ipc.postMessage('{\"t\":\"report\",\"lines\":[\"The page did not answer.\"]}')");
                    } else if id == *self.items.folder.id() {
                        open(&self.dir);
                    } else if id == *self.items.quit.id() {
                        *cf = ControlFlow::Exit;
                    }
                    #[cfg(feature = "telemetry")]
                    if id == *self.items.paste.id() {
                        self.telemetry.paste();
                    }
                }
            }
        }
    }

    pub fn run() {
        // One copy at a time.
        unsafe {
            let mutex = CreateMutexW(null(), 0, w(&format!("Local\\{APP_ID}")).as_ptr());
            if mutex.is_null() || GetLastError() == ERROR_ALREADY_EXISTS {
                message(&format!("{APP_NAME} is already running. Its icon is in the tray by the clock."));
                return;
            }
        }
        let Some(dir) = std::env::current_exe().ok().and_then(|e| e.parent().map(Path::to_path_buf)) else { return };
        let html = web_dir(&dir).join(PAGE);
        if !html.is_file() {
            message("The web folder isn't next to this app. Unzip the whole folder and run the app from there.");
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
            .with_title(APP_NAME)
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
        // Debug builds only: WebView2's developer tools and its keys (F12) while the editor is open.
        let devtools = cfg!(debug_assertions) && std::env::var_os("OVERLAY_DEVTOOLS").is_some();
        let mut context = WebContext::new(Some(data_dir().join("WebView2")));
        let ipc = proxy.clone();
        let webview = match WebViewBuilder::new_with_web_context(&mut context)
            .with_url(page_url(&html))
            .with_transparent(true)
            .with_focused(false)
            .with_devtools(devtools)
            .with_background_throttling(BackgroundThrottlingPolicy::Disabled)
            .with_additional_browser_args(BROWSER_ARGS)
            .with_default_context_menus(false)
            .with_browser_accelerator_keys(devtools)
            .with_ipc_handler(move |req| {
                if let Some(m) = parse_page(req.body()) {
                    let _ = ipc.send_event(Ev::Page(m));
                }
            })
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

        let items = Items {
            edit: MenuItem::new(label("Edit", EDIT_KEY), true, None),
            hide: MenuItem::new(label("Hide Overlay", HIDE_KEY), true, None),
            monitor: MenuItem::new("Move to Next Monitor", monitors.len() > 1, None),
            #[cfg(feature = "telemetry")]
            paste: MenuItem::new("Paste Telemetry Passphrase", true, None),
            report: MenuItem::new("Controller Report", true, None),
            folder: MenuItem::new("Open Folder", true, None),
            quit: MenuItem::new("Quit", true, None),
        };
        let menu = Menu::new();
        let _ = menu.append_items(&[
            &items.edit,
            &items.hide,
            &items.monitor,
            &PredefinedMenuItem::separator(),
            #[cfg(feature = "telemetry")]
            &items.paste,
            &items.report,
            &items.folder,
            &PredefinedMenuItem::separator(),
            &items.quit,
        ]);
        let menu_proxy = Mutex::new(proxy.clone());
        MenuEvent::set_event_handler(Some(Arc::new(move |e: MenuEvent| {
            let _ = menu_proxy.lock().unwrap().send_event(Ev::Menu(e.id));
        })));
        let icon = Icon::from_rgba(TRAY_ICON.to_vec(), 32, 32).ok();
        let mut tb = TrayIconBuilder::new().with_menu(Box::new(menu)).with_tooltip(format!("{APP_NAME} {VERSION}"));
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
        start_keys(proxy.clone(), watch.clone(), active.clone());
        #[cfg(feature = "telemetry")]
        let telemetry = {
            let p = proxy.clone();
            crate::telemetry::start(move |s| { let _ = p.send_event(Ev::Telemetry(s)); })
        };
        let visible = Arc::new(AtomicBool::new(true));
        let pads_proxy = proxy.clone();
        let pads = hid_win::start(Box::new(move |js| { let _ = pads_proxy.send_event(Ev::Pads(js)); }), visible.clone());

        let mut app = App { window, webview, tray, items, monitors, monitor, editing: false, hidden: false, prev_front: 0, watch, active, dir, pads, visible,
            #[cfg(feature = "telemetry")]
            telemetry,
        };
        app.tooltip(None);
        let _keep = context;
        event_loop.run(move |event, _, cf| {
            *cf = ControlFlow::Wait;
            match event {
                Event::NewEvents(StartCause::Init) => {}
                Event::UserEvent(ev) => app.handle(ev, cf),
                // Alt+F4 in the editor closes the editor, not the app: Quit is in the tray.
                Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => app.set_edit(false, false),
                _ => {}
            }
        });
    }
}
