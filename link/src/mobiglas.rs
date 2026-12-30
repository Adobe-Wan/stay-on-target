//! Whether the mobiGlas is open, for Hide Behind the mobiGlas (AdobeWan, 2026-12-29: following its key "seems like an...unstable
//! solution. Could lead to a permanent mismatch"; then **Build a test version** of this on 2026-12-30). The game's telemetry
//! doesn't say, and Windows shows no pointer for it, so this looks for the row of tabs along the mobiGlas's bottom edge.
//!
//! - Only while an overlay with the switch on asks ([`Feed::want`]), and only while Star Citizen is the window in front.
//! - Only after something that can open the mobiGlas was pressed ([`crate::bindings::opens_in`]), for [`LOOK_FOR`], and then
//!   for as long as the mobiGlas is open (AdobeWan, 2026-12-30: "I don't think we want to commit 5% of a core to that").
//!   The rest of the time the screen isn't copied at all: this reads those few keys, and the overlay its own controllers.
//! - Then four times a second, one small gray picture of a strip along the bottom of the game's screen. It is compared with
//!   the tabs and forgotten: what leaves this module is open, closed, or that the screen can't be looked at. Nothing is saved.
//! - A press never says open or closed, it only starts the looking. Every look starts from the picture, never from what was
//!   true before, so a wrong answer lasts half a second.

use std::collections::HashSet;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use tokio::sync::watch;

/// What the overlay is told.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Seen {
    /// Nobody asked, or the game hasn't been in front yet.
    Looking,
    Closed,
    Open,
    /// Windows doesn't let this app look at the screen.
    Blind,
}

impl Seen {
    pub fn message(self) -> Value {
        json!({ "t": "mobiglas", "s": match self { Seen::Looking => "looking", Seen::Closed => "closed", Seen::Open => "open", Seen::Blind => "blind" } })
    }
}

/// Who wants to know, and the answer.
pub struct Feed {
    wants: Mutex<HashSet<u64>>,
    changed: Condvar,
    pub seen: watch::Sender<Seen>,
    /// The buttons that open the mobiGlas on controllers, for the overlay to listen to: only it reads those.
    pub pads: watch::Sender<Value>,
    keys: Mutex<Vec<Key>>,
    /// The overlay heard one of [`Feed::pads`].
    woken: AtomicBool,
}

/// A key or mouse button that opens the mobiGlas, what is held with it, and whether it was down the last time.
struct Key {
    vk: u16,
    with: Vec<u16>,
    down: bool,
}

impl Feed {
    pub fn new() -> Arc<Feed> {
        Arc::new(Feed { wants: Mutex::new(HashSet::new()), changed: Condvar::new(), seen: watch::channel(Seen::Looking).0, pads: watch::channel(json!([])).0, keys: Mutex::default(), woken: AtomicBool::new(false) })
    }
    /// Starts or stops looking for one overlay. The In-Game page is [`crate::mouse::PAGE`].
    pub fn want(&self, who: u64, on: bool) {
        let mut w = self.wants.lock().unwrap();
        if if on { w.insert(who) } else { w.remove(&who) } {
            self.changed.notify_all();
        }
    }
    pub fn wanted(&self) -> bool {
        !self.wants.lock().unwrap().is_empty()
    }
    fn wait_wanted(&self) {
        let mut w = self.wants.lock().unwrap();
        while w.is_empty() {
            w = self.changed.wait(w).unwrap();
        }
    }
    /// An overlay heard a controller's button that opens the mobiGlas.
    pub fn wake(&self) {
        self.woken.store(true, Ordering::Relaxed);
    }
    /// What the overlay listens to on controllers.
    pub fn pads_message(&self) -> Value {
        json!({ "t": "mobiglas", "pads": *self.pads.borrow() })
    }
    /// Takes what opens the mobiGlas, from [`crate::bindings::opens_in`]: keys are for this module, the rest for the overlay.
    #[cfg_attr(not(windows), allow(dead_code))]
    fn opened_by(&self, all: Value) {
        let (pads, keys): (Vec<Value>, Vec<Value>) = all.as_array().cloned().unwrap_or_default().into_iter().partition(|v| v.get("d").is_some());
        let vk = |v: &Value| crate::keys::display_vk_of(v.as_str()?);
        *self.keys.lock().unwrap() = keys.iter().filter_map(|k| {
            Some(Key { vk: vk(&k["b"])?, with: k["w"].as_array()?.iter().map(vk).collect::<Option<_>>()?, down: true })   // one that is down now isn't a press
        }).collect();
        let pads = Value::from(pads);
        self.pads.send_if_modified(|old| *old != pads && { *old = pads; true });
    }
    /// Whether one of them was pressed since the last time.
    #[cfg_attr(not(windows), allow(dead_code))]
    fn pressed(&self, down: impl Fn(u16) -> bool) -> bool {
        let mut any = self.woken.swap(false, Ordering::Relaxed);
        for k in self.keys.lock().unwrap().iter_mut() {
            let now = down(k.vk) && k.with.iter().all(|w| down(*w));
            any |= now && !k.down;
            k.down = now;
        }
        any
    }
    fn say(&self, s: Seen) {
        self.seen.send_if_modified(|old| std::mem::replace(old, s) != s);
    }
}

/// Turns looks into open and closed. Open at once; closed only when two looks in a row agree, so one bad picture doesn't
/// flash the overlay over the mobiGlas.
#[derive(Default)]
pub struct Settle {
    open: bool,
    misses: u8,
}

impl Settle {
    pub fn step(&mut self, marks: usize) -> Seen {
        if marks >= if self.open { KEEP } else { OPEN } {
            (self.open, self.misses) = (true, 0);
        } else {
            self.misses = self.misses.saturating_add(1);
            self.open &= self.misses < 2;
        }
        if self.open { Seen::Open } else { Seen::Closed }
    }
}

/// How long the screen is looked at after a press, for a mobiGlas that is slow to open, and after it closed.
pub const LOOK_FOR: Duration = Duration::from_secs(8);

/// Whether to look at the screen: for a while after a press, and while the mobiGlas is open.
#[derive(Default)]
pub struct Awake {
    until: Option<Instant>,
    open: bool,
}

impl Awake {
    pub fn wake(&mut self, now: Instant) {
        self.until = Some(now + LOOK_FOR);
    }
    pub fn saw(&mut self, s: Seen, now: Instant) {
        if self.open && s != Seen::Open {
            self.wake(now);   // if that was wrong, the next looks find it again
        }
        self.open = s == Seen::Open;
    }
    pub fn looking(&self, now: Instant) -> bool {
        self.open || self.until.is_some_and(|t| now < t)
    }
}

// Windows lets an app look at a screen in one place at a time. Set Timing for Me (ingame/src/look.rs) borrows it from here.
static LENT: AtomicUsize = AtomicUsize::new(0);
static HELD: Mutex<()> = Mutex::new(());

/// While this lives, the screen isn't looked at here.
pub struct Lent(());

/// Takes the screen from this module, waiting for a look that is under way.
pub fn lend() -> Lent {
    LENT.fetch_add(1, Ordering::SeqCst);
    drop(HELD.lock().unwrap_or_else(|e| e.into_inner()));
    Lent(())
}

impl Drop for Lent {
    fn drop(&mut self) {
        LENT.fetch_sub(1, Ordering::SeqCst);
    }
}

/// The screen for this module, or None while it is lent.
#[cfg_attr(not(windows), allow(dead_code))]
fn hold() -> Option<MutexGuard<'static, ()>> {
    let g = HELD.lock().unwrap_or_else(|e| e.into_inner());
    (LENT.load(Ordering::SeqCst) == 0).then_some(g)
}

/// The view is measured as if it were this many pixels wide and high, whatever the screen.
pub const W: usize = 960;
pub const H: usize = 540;
/// The first row of the strip that is looked at. The rest of the view is never read.
pub const TOP: usize = 440;
/// So many of the bar's marks in their places: the mobiGlas is open. The overlay itself may cover some of them.
pub const OPEN: usize = 5;
/// And this many keep it open. Pictures without the mobiGlas have shown at most 2.
pub const KEEP: usize = 4;

/// A mark's size, and its middle's row.
const MW: usize = 40;
const MH: usize = 24;
const ROW: f32 = 498.0;
/// The mobiGlas's own mark and its eleven tabs, by the middle of each, and what they look like: small gray pictures.
const AT: [f32; 12] = [153.0, 318.0, 368.0, 418.0, 468.0, 517.0, 567.0, 616.0, 665.0, 714.0, 763.0, 813.0];
const LOOKS: &[u8; 12 * MW * MH] = include_bytes!("mobiglas-tabs.bin");
/// How far from its place a mark is looked for: the mobiGlas sways with the pilot's hand.
const FAR_X: i32 = 40;
const FAR_Y: i32 = 20;
/// Less alike than this: not that mark.
const ALIKE: f32 = 0.6;
/// How far from the common line a mark may be, in pixels, and how much the bar may be stretched or tilted.
const OFF: f32 = 2.0;
const BENT: f32 = 0.08;
/// The mobiGlas's size against the one the marks came from.
const SIZES: [f32; 5] = [1.0, 0.94, 1.06, 0.88, 1.12];

/// A gray picture.
pub struct Gray {
    pub w: usize,
    pub h: usize,
    pub v: Vec<f32>,
}

impl Gray {
    fn half(&self) -> Gray {
        let (w, h) = (self.w / 2, self.h / 2);
        let mut v = Vec::with_capacity(w * h);
        for y in 0..h {
            let (a, b) = (&self.v[2 * y * self.w..], &self.v[(2 * y + 1) * self.w..]);
            v.extend((0..w).map(|x| (a[2 * x] + a[2 * x + 1] + b[2 * x] + b[2 * x + 1]) / 4.0));
        }
        Gray { w, h, v }
    }
    /// How alike this picture's part at (x, y) and `mark` are: 1 the same, 0 nothing in common. `mark` is centered on 0, with length 1.
    fn like(&self, mark: &Gray, x: i32, y: i32) -> f32 {
        if x < 0 || y < 0 || x as usize + mark.w > self.w || y as usize + mark.h > self.h {
            return 0.0;
        }
        let (mut s, mut ss, mut d) = (0f32, 0f32, 0f32);
        for r in 0..mark.h {
            let a = &self.v[(y as usize + r) * self.w + x as usize..][..mark.w];
            let m = &mark.v[r * mark.w..][..mark.w];
            for (a, m) in a.iter().zip(m) {
                s += a;
                ss += a * a;
                d += a * m;
            }
        }
        let spread = ss - s * s / (mark.w * mark.h) as f32;
        if spread < 100.0 { 0.0 } else { d / spread.sqrt() }   // nearly flat: nothing to see
    }
    fn centered(mut self) -> Gray {
        let mean = self.v.iter().sum::<f32>() / self.v.len() as f32;
        self.v.iter_mut().for_each(|v| *v -= mean);
        let long = self.v.iter().map(|v| v * v).sum::<f32>().sqrt().max(1e-3);
        self.v.iter_mut().for_each(|v| *v /= long);
        self
    }
}

/// Knows the mobiGlas's bar.
pub struct Bar {
    marks: Vec<(Gray, Gray)>,
    /// The size it was last seen at, and the one to try next, as places in [`SIZES`].
    size: usize,
    next: usize,
}

impl Default for Bar {
    fn default() -> Bar {
        let marks = LOOKS.chunks_exact(MW * MH).map(|p| {
            let g = Gray { w: MW, h: MH, v: p.iter().map(|b| *b as f32).collect() };
            (g.half().centered(), g.centered())
        }).collect();
        Bar { marks, size: 0, next: 0 }
    }
}

impl Bar {
    /// How many of the bar's marks stand in their places in `strip`: the view's rows from [`TOP`] down, [`W`] wide. Each call
    /// tries the size it was last seen at and one other, so an odd size is found within a few calls and none costs much.
    pub fn marks_in(&mut self, strip: &Gray) -> usize {
        let n = self.at_size(strip, SIZES[self.size]);
        if n >= OPEN {
            return n;
        }
        self.next = (self.next + 1) % SIZES.len();
        if self.next == self.size {
            self.next = (self.next + 1) % SIZES.len();
        }
        let other = self.at_size(strip, SIZES[self.next]);
        if other >= OPEN {
            self.size = self.next;
        }
        n.max(other)
    }

    fn at_size(&self, strip: &Gray, size: f32) -> usize {
        let sized;
        let s = if size == 1.0 { strip } else { sized = resized(strip, size); &sized };
        let small = s.half();
        let found: Vec<(f32, f32, f32)> = self.marks.iter().zip(AT).filter_map(|((half, full), at)| {
            let (x0, y0) = (at as i32 - MW as i32 / 2, ROW as i32 - MH as i32 / 2 - TOP as i32);
            let mut best = (0f32, 0, 0);
            for dy in -FAR_Y / 2..=FAR_Y / 2 {
                for dx in -FAR_X / 2..=FAR_X / 2 {
                    let l = small.like(half, x0 / 2 + dx, y0 / 2 + dy);
                    if l > best.0 { best = (l, dx * 2, dy * 2); }
                }
            }
            let (_, cx, cy) = best;
            best.0 = 0.0;
            for dy in cy - 2..=cy + 2 {
                for dx in cx - 2..=cx + 2 {
                    let l = s.like(full, x0 + dx, y0 + dy);
                    if l > best.0 { best = (l, dx, dy); }
                }
            }
            (best.0 >= ALIKE).then_some((at, best.1 as f32, best.2 as f32))
        }).collect();
        // The marks move together: the most that agree on one shift, stretch and tilt.
        let mut most = 0;
        for (i, a) in found.iter().enumerate() {
            for b in &found[i + 1..] {
                let (sx, sy) = ((b.1 - a.1) / (b.0 - a.0), (b.2 - a.2) / (b.0 - a.0));
                if sx.abs() > BENT || sy.abs() > BENT {
                    continue;
                }
                let n = found.iter().filter(|m| (a.1 + sx * (m.0 - a.0) - m.1).abs() <= OFF && (a.2 + sy * (m.0 - a.0) - m.2).abs() <= OFF).count();
                most = most.max(n);
            }
        }
        most
    }
}

/// The strip as it would be if the mobiGlas were `size` times as big around the middle of the view.
fn resized(strip: &Gray, size: f32) -> Gray {
    let (cx, cy) = (W as f32 / 2.0, H as f32 / 2.0);
    let mut v = Vec::with_capacity(strip.v.len());
    for y in 0..strip.h {
        let sy = cy + ((y + TOP) as f32 - cy) * size - TOP as f32;
        for x in 0..strip.w {
            let sx = cx + (x as f32 - cx) * size;
            v.push(if sx < 0.0 || sy < 0.0 || sx >= (strip.w - 1) as f32 || sy >= (strip.h - 1) as f32 { 0.0 } else {
                let (i, j, fx, fy) = (sx as usize, sy as usize, sx.fract(), sy.fract());
                let p = &strip.v[j * strip.w + i..];
                (p[0] * (1.0 - fx) + p[1] * fx) * (1.0 - fy) + (p[strip.w] * (1.0 - fx) + p[strip.w + 1] * fx) * fy
            });
        }
    }
    Gray { w: strip.w, h: strip.h, v }
}

/// Where the strip is on a screen of `w` by `h`: left, top, width, height, and screen pixels to one of the view's. The game's
/// view is taken as the 16:9 part in the middle.
pub fn place(w: u32, h: u32) -> (u32, u32, u32, u32, f32) {
    let k = (w as f32 / W as f32).min(h as f32 / H as f32);
    let (x, y) = (w as f32 / 2.0 - W as f32 / 2.0 * k, h as f32 / 2.0 + (TOP as f32 - H as f32 / 2.0) * k);
    let (x, y) = (x.max(0.0) as u32, y.max(0.0) as u32);
    let (sw, sh) = ((W as f32 * k) as u32, ((H - TOP) as f32 * k) as u32);
    (x, y, sw.min(w - x).max(1), sh.min(h - y).max(1), k)
}

/// A picture of the strip, `w` by `h`, as [`Bar::marks_in`] wants it.
pub fn strip_of(gray: &[u8], w: usize, h: usize) -> Gray {
    let (sx, sy) = (w as f32 / W as f32, h as f32 / (H - TOP) as f32);
    let mut v = Vec::with_capacity(W * (H - TOP));
    for y in 0..H - TOP {
        let fy = ((y as f32 + 0.5) * sy - 0.5).clamp(0.0, (h - 1) as f32);
        let (j, fy) = (fy as usize, fy.fract());
        let (a, b) = (&gray[j * w..][..w], &gray[(j + 1).min(h - 1) * w..][..w]);
        for x in 0..W {
            let fx = ((x as f32 + 0.5) * sx - 0.5).clamp(0.0, (w - 1) as f32);
            let (i, fx) = (fx as usize, fx.fract());
            let n = (i + 1).min(w - 1);
            let mix = |r: &[u8]| r[i] as f32 * (1.0 - fx) + r[n] as f32 * fx;
            v.push(mix(a) * (1.0 - fy) + mix(b) * fy);
        }
    }
    Gray { w: W, h: H - TOP, v }
}

/// Looks while an overlay wants it, forever, on a thread of its own.
#[cfg(windows)]
pub fn start(feed: Arc<Feed>) {
    let _ = std::thread::Builder::new().name("mobiglas".into()).spawn(move || win::run(&feed));
}
/// Only Windows has the game. Elsewhere (development) nothing is looked at.
#[cfg(not(windows))]
pub fn start(feed: Arc<Feed>) {
    let _ = std::thread::Builder::new().name("mobiglas".into()).spawn(move || loop {
        feed.wait_wanted();
        std::thread::sleep(std::time::Duration::from_secs(1));
        feed.say(Seen::Looking);
    });
}

#[cfg(windows)]
mod win {
    use super::*;
    use windows::core::{Interface, Result};
    use windows::Win32::Foundation::{E_FAIL, HMODULE};
    use windows::Win32::Graphics::Direct3D::D3D_DRIVER_TYPE_UNKNOWN;
    use windows::Win32::Graphics::Direct3D11::*;
    use windows::Win32::Graphics::Dxgi::Common::*;
    use windows::Win32::Graphics::Dxgi::*;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
    use windows_sys::Win32::Graphics::Gdi::{MonitorFromWindow, MONITOR_DEFAULTTONEAREST};
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, IsWindow};

    const EVERY: Duration = Duration::from_millis(250);
    /// How often the few keys that open the mobiGlas are read, as Link's hotkeys are.
    const KEYS: Duration = crate::keys::POLL;
    /// How often to see whether the game's controls file changed.
    const FILE: Duration = Duration::from_secs(10);
    /// Windows refuses for a moment while a screen changes its mode. This many in a row, a second apart, and the pilot is told.
    const REFUSALS: u32 = 3;
    const AGAIN: Duration = Duration::from_millis(750);

    /// One screen, as Windows shows it (Desktop Duplication). Only the strip is copied, and the graphics card makes it small
    /// before it is read.
    struct Screen {
        ctx: ID3D11DeviceContext,
        dup: IDXGIOutputDuplication,
        full: ID3D11Texture2D,
        view: ID3D11ShaderResourceView,
        small: ID3D11Texture2D,
        from: D3D11_BOX,
        level: u32,
        w: usize,
        h: usize,
    }

    impl Screen {
        fn open(monitor: isize) -> Result<Screen> {
            unsafe {
                let factory: IDXGIFactory1 = CreateDXGIFactory1()?;
                let mut a = 0;
                loop {
                    let card = factory.EnumAdapters1(a)?;   // past the last one: the error that ends this
                    a += 1;
                    let mut o = 0;
                    while let Ok(out) = card.EnumOutputs(o) {
                        o += 1;
                        if out.GetDesc()?.Monitor.0 as isize == monitor {
                            return Screen::on(&card, &out.cast()?);
                        }
                    }
                }
            }
        }

        unsafe fn on(card: &IDXGIAdapter1, out: &IDXGIOutput1) -> Result<Screen> {
            let (mut dev, mut ctx) = (None, None);
            D3D11CreateDevice(card, D3D_DRIVER_TYPE_UNKNOWN, HMODULE::default(), D3D11_CREATE_DEVICE_BGRA_SUPPORT, None, D3D11_SDK_VERSION, Some(&mut dev), None, Some(&mut ctx))?;
            let (dev, ctx): (ID3D11Device, ID3D11DeviceContext) = (dev.ok_or(E_FAIL)?, ctx.ok_or(E_FAIL)?);
            let dup = out.DuplicateOutput(&dev)?;
            let d = dup.GetDesc();
            // A screen turned on its side is handed over unturned.
            if d.Rotation != DXGI_MODE_ROTATION_IDENTITY && d.Rotation != DXGI_MODE_ROTATION_UNSPECIFIED {
                return Err(E_FAIL.into());
            }
            let (x, y, w, h, k) = place(d.ModeDesc.Width, d.ModeDesc.Height);
            let level = (k as u32).max(1).ilog2();
            let mut t = D3D11_TEXTURE2D_DESC {
                Width: w, Height: h, MipLevels: level + 1, ArraySize: 1, Format: DXGI_FORMAT_B8G8R8A8_UNORM,
                SampleDesc: DXGI_SAMPLE_DESC { Count: 1, Quality: 0 }, Usage: D3D11_USAGE_DEFAULT,
                BindFlags: (D3D11_BIND_SHADER_RESOURCE.0 | D3D11_BIND_RENDER_TARGET.0) as u32, CPUAccessFlags: 0, MiscFlags: D3D11_RESOURCE_MISC_GENERATE_MIPS.0 as u32,
            };
            let (mut full, mut view, mut small) = (None, None, None);
            dev.CreateTexture2D(&t, None, Some(&mut full))?;
            let full = full.ok_or(E_FAIL)?;
            dev.CreateShaderResourceView(&full, None, Some(&mut view))?;
            t = D3D11_TEXTURE2D_DESC { Width: (w >> level).max(1), Height: (h >> level).max(1), MipLevels: 1, Usage: D3D11_USAGE_STAGING, BindFlags: 0, CPUAccessFlags: D3D11_CPU_ACCESS_READ.0 as u32, MiscFlags: 0, ..t };
            dev.CreateTexture2D(&t, None, Some(&mut small))?;
            let from = D3D11_BOX { left: x, top: y, front: 0, right: x + w, bottom: y + h, back: 1 };
            Ok(Screen { ctx, dup, full, view: view.ok_or(E_FAIL)?, small: small.ok_or(E_FAIL)?, from, level, w: t.Width as usize, h: t.Height as usize })
        }

        /// The strip as it is now. Ok(None): nothing on the screen changed since the last look.
        fn look(&self) -> Result<Option<Gray>> {
            unsafe {
                let (mut info, mut got) = (DXGI_OUTDUPL_FRAME_INFO::default(), None);
                match self.dup.AcquireNextFrame(30, &mut info, &mut got) {
                    Err(e) if e.code() == DXGI_ERROR_WAIT_TIMEOUT => return Ok(None),
                    r => r?,
                }
                let r = if info.LastPresentTime == 0 { Ok(None) } else { self.strip(got) };   // 0: only the pointer moved
                let _ = self.dup.ReleaseFrame();
                r
            }
        }

        unsafe fn strip(&self, got: Option<IDXGIResource>) -> Result<Option<Gray>> {
            let Some(got) = got else { return Ok(None) };
            self.ctx.CopySubresourceRegion(&self.full, 0, 0, 0, 0, &got.cast::<ID3D11Texture2D>()?, 0, Some(&self.from));
            self.ctx.GenerateMips(&self.view);
            self.ctx.CopySubresourceRegion(&self.small, 0, 0, 0, 0, &self.full, self.level, None);
            let mut m = D3D11_MAPPED_SUBRESOURCE::default();
            self.ctx.Map(&self.small, 0, D3D11_MAP_READ, 0, Some(&mut m))?;
            let mut gray = Vec::with_capacity(self.w * self.h);
            for y in 0..self.h {
                let row = std::slice::from_raw_parts((m.pData as *const u8).add(y * m.RowPitch as usize), self.w * 4);
                gray.extend(row.chunks_exact(4).map(|p| ((p[0] as u32 + 2 * p[1] as u32 + p[2] as u32) / 4) as u8));
            }
            self.ctx.Unmap(&self.small, 0);
            Ok(Some(strip_of(&gray, self.w, self.h)))
        }
    }

    fn down(vk: u16) -> bool {
        unsafe { GetAsyncKeyState(vk as i32) as u16 & 0x8000 != 0 }
    }

    pub fn run(feed: &Feed) {
        let mut bar = Bar::default();
        loop {
            feed.wait_wanted();
            let mut file = crate::bindings::Watcher::of_the_game();
            let mut read_at = Instant::now();
            // The screen goes before the right to it. `game`: the window last seen in front, 0 while another one is.
            let (mut screen, mut on, mut game, mut front): (Option<(Screen, MutexGuard<'static, ()>)>, isize, isize, bool) = (None, 0, 0, false);
            let (mut settle, mut awake, mut look_at, mut refused) = (Settle::default(), Awake::default(), Instant::now(), 0);
            while feed.wanted() {
                std::thread::sleep(KEYS);
                let now = Instant::now();
                if LENT.load(Ordering::SeqCst) > 0 {
                    screen = None;
                    continue;
                }
                if !crate::front::game_in_front() {
                    // The mobiGlas may still be open behind another window: the answer stands until the game is back or gone.
                    (screen, front) = (None, false);
                    if game != 0 && unsafe { IsWindow(game as _) } == 0 {
                        (game, settle, awake) = (0, Settle::default(), Awake::default());
                        feed.say(Seen::Looking);
                    }
                    continue;
                }
                if now >= read_at {
                    read_at = now + FILE;
                    if let Some(opens) = file.opens() {
                        feed.opened_by(opens);
                    }
                }
                // Coming to the game counts as a press: it may have been left with the mobiGlas open.
                let pressed = feed.pressed(down);
                if !front || pressed {
                    front = true;
                    awake.wake(now);
                }
                if !awake.looking(now) {
                    screen = None;   // the screen isn't copied at all until the next press
                    continue;
                }
                if now < look_at {
                    continue;
                }
                look_at = now + EVERY;
                game = unsafe { GetForegroundWindow() } as isize;
                let monitor = unsafe { MonitorFromWindow(game as _, MONITOR_DEFAULTTONEAREST) } as isize;
                if monitor != on {
                    screen = None;
                }
                if screen.is_none() {
                    let Some(right) = hold() else { continue };
                    screen = Screen::open(monitor).ok().map(|s| (s, right));
                    on = monitor;
                }
                // Only a look that worked counts: a screen that opens and then refuses every picture mustn't leave the last answer standing.
                match screen.as_ref().map(|open| open.0.look()) {
                    Some(Ok(strip)) => {
                        refused = 0;
                        if let Some(strip) = strip {
                            let seen = settle.step(bar.marks_in(&strip));
                            awake.saw(seen, now);
                            feed.say(seen);
                        }
                    }
                    _ => {   // it changed its mode, or Windows took it back or never gave it
                        screen = None;
                        refused += 1;
                        if refused >= REFUSALS {
                            settle = Settle::default();
                            awake.saw(Seen::Blind, now);
                            feed.say(Seen::Blind);
                        }
                        look_at = now + AGAIN;
                    }
                }
            }
            drop(screen);
            feed.say(Seen::Looking);
        }
    }

    /// Most of the time this is all the module does, 25 times a second. CI's log says what it takes.
    #[test]
    fn waiting_for_a_press_costs_next_to_nothing() {
        use std::io::Write;
        let feed = Feed::new();
        feed.opened_by(crate::bindings::opens_in(""));
        let t = Instant::now();
        for _ in 0..1000 {
            std::hint::black_box((crate::front::game_in_front(), feed.pressed(down)));
        }
        let each = t.elapsed() / 1000;
        let _ = writeln!(std::io::stderr(), "mobiglas.rs waiting: {each:?} a pass");
        assert!(each < Duration::from_millis(1));
    }

    /// Runs the real thing where there is a screen. A machine without one (some CI runners) can only show that it says no.
    #[test]
    fn a_real_screen_gives_a_strip_without_the_mobiglas_or_an_error() {
        use std::io::Write;
        use windows_sys::Win32::Graphics::Gdi::MONITOR_DEFAULTTOPRIMARY;
        let right = hold();
        let r = Screen::open(unsafe { MonitorFromWindow(std::ptr::null_mut(), MONITOR_DEFAULTTOPRIMARY) } as isize).and_then(|s| {
            let (mut bar, mut n, t) = (Bar::default(), 0, Instant::now());
            for _ in 0..30 {
                if let Some(g) = s.look()? {
                    assert_eq!(g.v.len(), W * (H - TOP));
                    assert!(bar.marks_in(&g) < KEEP);
                    n += 1;
                }
            }
            Ok(format!("{} x {}, {n} pictures in {:?}", s.w, s.h, t.elapsed()))
        });
        drop(right);
        let _ = writeln!(std::io::stderr(), "mobiglas.rs on this screen: {r:?}");   // past cargo's capture: it says which of the two ran
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The same strip in AdobeWan's game, 2026-12-30: Home open, and the cockpit right after. The pilot's name and balance are
    /// painted over, and the overlay covers three of the tabs.
    const HOME: &[u8] = include_bytes!("../tests/mobiglas-open.gray");
    const COCKPIT: &[u8] = include_bytes!("../tests/mobiglas-closed.gray");

    fn best(gray: &[u8], w: usize, h: usize) -> usize {
        let (mut bar, strip) = (Bar::default(), strip_of(gray, w, h));
        (0..SIZES.len()).map(|_| bar.marks_in(&strip)).max().unwrap()
    }
    /// The strip moved, sized around the middle of the view, dimmed and washed out.
    fn changed(size: f32, dx: f32, dy: f32) -> Vec<u8> {
        let g = Gray { w: W, h: H - TOP, v: HOME.iter().map(|b| *b as f32).collect() };
        let moved = |x: usize, y: usize| {
            let (x, y) = (480.0 + (x as f32 - dx - 480.0) / size, 270.0 + ((y + TOP) as f32 - dy - 270.0) / size - TOP as f32);
            if x < 0.0 || y < 0.0 || x > (W - 1) as f32 || y > (g.h - 1) as f32 { 0.0 } else { g.v[y.round() as usize * W + x.round() as usize] }
        };
        (0..g.h).flat_map(|y| (0..W).map(move |x| (x, y))).map(|(x, y)| (moved(x, y) * 0.6 + 40.0) as u8).collect()
    }

    #[test]
    fn the_open_mobiglas_is_known_and_the_cockpit_is_not() {
        assert!(best(HOME, W, H - TOP) >= OPEN);
        assert!(best(COCKPIT, W, H - TOP) < KEEP);
        assert!(best(&vec![0; W * 100], W, 100) < KEEP, "a black screen");
    }
    #[test]
    fn it_is_known_when_it_sways_or_is_another_size() {
        for (size, dx, dy) in [(1.0, 25.0, -12.0), (1.0, -30.0, 10.0), (0.94, 8.0, 0.0), (1.06, -8.0, 0.0), (0.9, 0.0, 0.0), (1.1, 0.0, 0.0)] {
            let n = best(&changed(size, dx, dy), W, H - TOP);
            assert!(n >= OPEN, "size {size}, {dx}, {dy}: {n}");
        }
    }
    #[test]
    fn the_strip_is_the_same_part_of_every_screen() {
        assert_eq!(place(3840, 2160), (0, 1760, 3840, 400, 4.0));
        assert_eq!(place(1920, 1080), (0, 880, 1920, 200, 2.0));
        assert_eq!(place(5120, 1440).0, 1280, "wide: the middle");
        for (w, h) in [(3440, 1440), (1920, 1200), (1080, 1920), (1366, 768), (640, 480), (1, 1)] {
            let (x, y, sw, sh, _) = place(w, h);
            assert!(x + sw <= w && y + sh <= h && sw > 0 && sh > 0, "{w} x {h}");
        }
        assert_eq!(strip_of(&[7; 6], 3, 2).v.len(), W * (H - TOP));
    }
    #[test]
    fn one_bad_picture_changes_nothing_and_a_wrong_answer_doesnt_last() {
        let mut s = Settle::default();
        let said: Vec<Seen> = [0, 4, 5, 0, 4, 0, 0, 0].into_iter().map(|n| s.step(n)).collect();
        use Seen::*;
        assert_eq!(said, [Closed, Closed, Open, Open, Open, Open, Closed, Closed]);
    }
    #[test]
    fn a_press_starts_the_looking_and_a_closed_mobiglas_ends_it() {
        let (t, s) = (Instant::now(), Duration::from_secs);
        let mut a = Awake::default();
        assert!(!a.looking(t), "nothing pressed: the screen isn't looked at");
        a.wake(t);
        a.saw(Seen::Closed, t + s(1));
        assert!(a.looking(t + s(7)) && !a.looking(t + s(8)), "nothing opened");
        a.wake(t + s(20));
        a.saw(Seen::Open, t + s(21));
        assert!(a.looking(t + s(900)), "as long as it is open");
        a.saw(Seen::Closed, t + s(901));
        assert!(a.looking(t + s(905)) && !a.looking(t + s(909)));
        a.saw(Seen::Open, t + s(905));
        a.saw(Seen::Blind, t + s(906));
        assert!(!a.looking(t + s(914)), "a screen Windows took away isn't asked for forever");
    }
    #[test]
    fn any_of_its_keys_counts_once_a_press_and_a_controllers_button_comes_from_the_overlay() {
        let f = Feed::new();
        let key = |b: &str, w: &[&str]| json!({ "b": b, "w": w, "x": [] });
        let stick = json!({ "b": "b4", "w": [], "x": [], "d": "3344:c840", "i": 2 });
        f.opened_by(json!([key("F1", &[]), key("KeyM", &["AltLeft"]), stick]));
        assert_eq!(f.pads_message(), json!({ "t": "mobiglas", "pads": [stick] }));
        let press = |down: &[u16]| f.pressed(|vk| down.contains(&vk));
        assert!(!press(&[0x70]), "F1 was down before: not a press");
        assert!(!press(&[]));
        assert!(press(&[0x70]));
        assert!(!press(&[0x70]), "held");
        assert!(!press(&[b'M' as u16]), "M without Left Alt");
        assert!(press(&[b'M' as u16, 0xA4]));
        f.wake();
        assert!(press(&[]) && !press(&[]));
    }
    #[test]
    fn a_lent_screen_comes_back() {
        let l = lend();
        assert!(hold().is_none());
        drop(l);
        assert!(hold().is_some());
    }
}
