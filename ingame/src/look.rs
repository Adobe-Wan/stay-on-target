//! Set Timing for Me, under Stay on the Dash: how the game's screen moves while the pilot turns their head (AdobeWan's yes
//! to it, 2026-12-29: "Automatic, slider stays").
//!
//! The pilot presses the button, and for some ten seconds this looks at small gray pictures of the screen the overlay is on, only while
//! Star Citizen is in front. A picture is compared with the one before and forgotten: what leaves here are two numbers for
//! each, how far the cockpit moved sideways and how bright the overlay's own mark is. The page compares them with OpenTrack's
//! angles and works out the delay. Nothing is saved, and nothing goes anywhere but to the page.

use serde_json::json;

/// Never longer than this, whatever the page says.
pub const LONGEST_MS: f64 = 20_000.0;
/// The cockpit is in the lower part of the screen, cut into this many strips.
const STRIPS: usize = 8;
const TOP: f32 = 0.44;
/// One edge counts for no more than this much brightness, so a glare or a lit button can't lead.
const EDGE: f32 = 12.0;
/// Less alike than this: the two pictures can't be compared.
const ALIKE: f32 = 0.5;

/// Where the page shows its mark: x, y, width and height as parts of the screen.
pub type Mark = [f32; 4];

pub fn mark(v: Option<&serde_json::Value>) -> Option<Mark> {
    let l: Vec<f32> = v?.as_array()?.iter().filter_map(|n| n.as_f64().map(|n| n as f32)).collect();
    let m: Mark = l.try_into().ok()?;
    (m.iter().all(|v| (0.0..=1.0).contains(v)) && m[2] > 0.0 && m[3] > 0.0 && m[0] + m[2] <= 1.001 && m[1] + m[3] <= 1.001).then_some(m)
}

/// The upright edges of each strip, left to right: what tells one picture from the next.
pub struct Edges {
    w: usize,
    v: Vec<f32>,
}

impl Edges {
    pub fn of(gray: &[u8], w: usize, h: usize) -> Edges {
        let top = (h as f32 * TOP) as usize;
        let tall = ((h - top) / STRIPS).max(1);
        let mut v = Vec::with_capacity(STRIPS * (w - 1));
        for s in 0..STRIPS {
            let mut sum = vec![0u32; w];
            for row in gray.chunks_exact(w).skip(top + s * tall).take(tall) {
                sum.iter_mut().zip(row).for_each(|(a, b)| *a += *b as u32);
            }
            v.extend(sum.windows(2).map(|p| ((p[1] as f32 - p[0] as f32) / tall as f32).clamp(-EDGE, EDGE)));
        }
        Edges { w: w - 1, v }
    }

    /// How far, in this picture's pixels, `next` moved to the right of this one. None when they can't be compared.
    pub fn moved(&self, next: &Edges) -> Option<f32> {
        if self.w != next.w {
            return None;
        }
        let far = (self.w / 6) as i32;   // a fast turn, as an eye tracker makes one, at 30 pictures a second
        let like: Vec<f32> = (-far..=far).map(|s| {
            let (a0, b0, n) = ((-s).max(0) as usize, s.max(0) as usize, self.w - s.unsigned_abs() as usize);
            let (mut ab, mut aa, mut bb) = (0f32, 0f32, 0f32);
            for (a, b) in self.v.chunks_exact(self.w).zip(next.v.chunks_exact(self.w)) {
                for (x, y) in a[a0..a0 + n].iter().zip(&b[b0..b0 + n]) {
                    ab += x * y;
                    aa += x * x;
                    bb += y * y;
                }
            }
            ab / (aa * bb).sqrt().max(1e-3)
        }).collect();
        let i = (0..like.len()).max_by(|a, b| like[*a].total_cmp(&like[*b]))?;
        if i == 0 || i + 1 == like.len() || like[i] < ALIKE {
            return None;
        }
        let (l, m, r) = (like[i - 1], like[i], like[i + 1]);
        let bend = l - 2.0 * m + r;
        Some(i as f32 - far as f32 + if bend < 0.0 { 0.5 * (l - r) / bend } else { 0.0 })
    }
}

/// How bright the middle of the mark is, 0 to 255.
pub fn bright(gray: &[u8], w: usize, h: usize, m: &Mark) -> f32 {
    let span = |at: f32, long: f32, n: usize| {
        let a = ((at + long * 0.25) * n as f32) as usize;
        (a.min(n - 1), (((at + long * 0.75) * n as f32) as usize).clamp(a + 1, n.max(a + 1)).min(n))
    };
    let ((x0, x1), (y0, y1)) = (span(m[0], m[2], w), span(m[1], m[3], h));
    let (mut sum, mut n) = (0u32, 0u32);
    for row in gray.chunks_exact(w).take(y1).skip(y0) {
        for p in &row[x0..x1] {
            sum += *p as u32;
            n += 1;
        }
    }
    sum as f32 / n.max(1) as f32
}

/// `[[ms, moved, mark], ...]` for the page, `moved` null when that picture couldn't be compared; or null: the screen can't be looked at.
pub fn script(list: Option<&[(f64, Option<f32>, f32)]>) -> String {
    let r = |v: f64| (v * 100.0).round() / 100.0;
    let list = list.map(|l| l.iter().map(|(t, m, b)| json!([r(*t), m.map(|m| r(m as f64)), r(*b as f64)])).collect::<Vec<_>>());
    format!("window.sotInGame&&sotInGame.look&&sotInGame.look({})", json!(list))
}

#[cfg(windows)]
mod win {
    use super::*;
    use crate::head::clock_ms;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::Arc;
    use windows::core::{Interface, Result};
    use windows::Win32::Foundation::{E_FAIL, HMODULE};
    use windows::Win32::Graphics::Direct3D::D3D_DRIVER_TYPE_UNKNOWN;
    use windows::Win32::Graphics::Direct3D11::*;
    use windows::Win32::Graphics::Dxgi::Common::*;
    use windows::Win32::Graphics::Dxgi::*;
    use windows::Win32::System::Performance::{QueryPerformanceCounter, QueryPerformanceFrequency};

    /// One screen, as Windows shows it (Desktop Duplication), made small by the graphics card before it is read.
    struct Screen {
        ctx: ID3D11DeviceContext,
        dup: IDXGIOutputDuplication,
        full: ID3D11Texture2D,
        view: ID3D11ShaderResourceView,
        small: ID3D11Texture2D,
        level: u32,
        w: usize,
        h: usize,
        per_ms: f64,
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
                        let d = out.GetDesc()?;
                        if d.Monitor.0 as isize == monitor {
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
            // A screen turned on its side is handed over unturned: sideways would be up and down.
            if d.Rotation != DXGI_MODE_ROTATION_IDENTITY && d.Rotation != DXGI_MODE_ROTATION_UNSPECIFIED {
                return Err(E_FAIL.into());
            }
            let (w, h) = (d.ModeDesc.Width, d.ModeDesc.Height);
            let level = (w / 480).max(1).ilog2();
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
            let mut f = 0i64;
            QueryPerformanceFrequency(&mut f)?;
            Ok(Screen { ctx, dup, full, view: view.ok_or(E_FAIL)?, small: small.ok_or(E_FAIL)?, level, w: t.Width as usize, h: t.Height as usize, per_ms: f as f64 / 1000.0 })
        }

        /// The next picture and when it was shown, by the clock OpenTrack's angles are told in. Ok(None): nothing new.
        fn next(&self, gray: &mut Vec<u8>) -> Result<Option<f64>> {
            unsafe {
                let (mut info, mut got) = (DXGI_OUTDUPL_FRAME_INFO::default(), None);
                match self.dup.AcquireNextFrame(30, &mut info, &mut got) {
                    Err(e) if e.code() == DXGI_ERROR_WAIT_TIMEOUT => return Ok(None),
                    r => r?,
                }
                let r = self.small_of(&info, got, gray);
                let _ = self.dup.ReleaseFrame();
                r
            }
        }

        unsafe fn small_of(&self, info: &DXGI_OUTDUPL_FRAME_INFO, got: Option<IDXGIResource>, gray: &mut Vec<u8>) -> Result<Option<f64>> {
            let (Some(got), true) = (got, info.LastPresentTime != 0) else { return Ok(None) };   // only the pointer moved
            let mut q = 0i64;
            QueryPerformanceCounter(&mut q)?;
            let at = clock_ms() - (q - info.LastPresentTime) as f64 / self.per_ms;
            self.ctx.CopySubresourceRegion(&self.full, 0, 0, 0, 0, &got.cast::<ID3D11Texture2D>()?, 0, None);
            self.ctx.GenerateMips(&self.view);
            self.ctx.CopySubresourceRegion(&self.small, 0, 0, 0, 0, &self.full, self.level, None);
            let mut m = D3D11_MAPPED_SUBRESOURCE::default();
            self.ctx.Map(&self.small, 0, D3D11_MAP_READ, 0, Some(&mut m))?;
            gray.clear();
            for y in 0..self.h {
                let row = std::slice::from_raw_parts((m.pData as *const u8).add(y * m.RowPitch as usize), self.w * 4);
                gray.extend(row.chunks_exact(4).map(|p| ((p[0] as u32 + 2 * p[1] as u32 + p[2] as u32) / 4) as u8));
            }
            self.ctx.Unmap(&self.small, 0);
            Ok(Some(at))
        }
    }

    /// Looks until `on` is cleared, `monitor` being the screen the overlay is on. Only while `front` says the game is in front.
    pub fn start(on: Arc<AtomicBool>, monitor: isize, mark: Mark, front: impl Fn() -> bool + Send + 'static, send: impl Fn(String) + Send + 'static) {
        let _ = std::thread::Builder::new().name("look".into()).spawn(move || {
            let _mine = stay_on_target_link::mobiglas::lend();   // Windows lets one app look at a screen in one place at a time
            let began = clock_ms();
            let Ok(screen) = Screen::open(monitor) else { return send(script(None)) };
            let (mut gray, mut before, mut list, mut told, mut asked, mut game) = (Vec::new(), None::<Edges>, Vec::new(), began, -1e9, false);
            while on.load(Ordering::Relaxed) && clock_ms() - began < LONGEST_MS {
                let now = clock_ms();
                if now - asked > 100.0 {
                    (asked, game) = (now, front());
                }
                if !game {
                    before = None;
                    std::thread::sleep(std::time::Duration::from_millis(30));
                    continue;
                }
                match screen.next(&mut gray) {
                    Ok(None) => {}
                    Ok(Some(at)) => {
                        let e = Edges::of(&gray, screen.w, screen.h);
                        list.push((at, before.as_ref().and_then(|b| b.moved(&e)), bright(&gray, screen.w, screen.h, &mark)));
                        before = Some(e);
                    }
                    Err(_) => return send(script(None)),   // the screen changed its mode, or Windows took it back
                }
                if now - told > 200.0 && !list.is_empty() {
                    told = now;
                    send(script(Some(&std::mem::take(&mut list))));
                }
            }
        });
    }

    /// Runs the real thing where there is a screen. A machine without one (some CI runners) can only show that it says no.
    #[test]
    fn a_real_screen_gives_small_pictures_or_an_error() {
        use std::io::Write;
        use windows_sys::Win32::Graphics::Gdi::{MonitorFromWindow, MONITOR_DEFAULTTOPRIMARY};
        let r = Screen::open(unsafe { MonitorFromWindow(std::ptr::null_mut(), MONITOR_DEFAULTTOPRIMARY) } as isize).and_then(|s| {
            let (mut gray, mut n) = (Vec::new(), 0);
            for _ in 0..30 {
                if let Some(at) = s.next(&mut gray)? {
                    assert!(at <= clock_ms() + 1.0);
                    assert_eq!(gray.len(), s.w * s.h);
                    n += 1;
                }
            }
            Ok(format!("{} x {}, {n} pictures", s.w, s.h))
        });
        let _ = writeln!(std::io::stderr(), "look.rs on this screen: {r:?}");   // past cargo's capture: it says which of the two ran
    }
}
#[cfg(windows)]
pub use win::start;

#[cfg(test)]
mod tests {
    use super::*;

    const W: usize = 480;
    const H: usize = 270;

    /// A made-up cockpit: posts and panels of uneven width and brightness, `at` pixels to the right, brighter by `light`.
    fn cockpit(at: f32, light: i32) -> Vec<u8> {
        let mut g = vec![0u8; W * H];
        for y in 0..H {
            for x in 0..W {
                let v = (0..12).map(|i| {
                    let (c, half) = (((i * 97 + (y / 19) * 41) % 460) as f32 + at, 4.0 + (i % 5) as f32 * 3.0);
                    (half + 0.5 - (x as f32 - c).abs()).clamp(0.0, 1.0) * (30.0 + (i * 13 % 60) as f32)
                }).fold(0f32, f32::max);
                g[y * W + x] = (20 + v as i32 + light).clamp(0, 255) as u8;
            }
        }
        g
    }

    #[test]
    fn a_picture_moved_sideways_says_how_far_whatever_the_light() {
        let a = Edges::of(&cockpit(0.0, 0), W, H);
        for by in [0.0, 0.5, 3.0, -7.25, 31.0] {
            let m = a.moved(&Edges::of(&cockpit(by, 40), W, H)).unwrap();
            assert!((m - by).abs() < 0.2, "{by} read as {m}");
        }
    }

    #[test]
    fn pictures_with_nothing_in_common_or_nothing_in_them_say_nothing() {
        let a = Edges::of(&cockpit(0.0, 0), W, H);
        let flat = Edges::of(&vec![30; W * H], W, H);
        assert_eq!(a.moved(&flat), None);
        assert_eq!(flat.moved(&flat), None);
        assert_eq!(a.moved(&Edges::of(&vec![30; 240 * 135], 240, 135)), None);
    }

    #[test]
    fn the_mark_is_read_where_the_page_says() {
        let mut g = vec![10u8; W * H];
        for y in 27..54 {
            g[y * W + 48..y * W + 96].fill(200);
        }
        assert_eq!(bright(&g, W, H, &[0.1, 0.1, 0.1, 0.1]), 200.0);
        assert_eq!(bright(&g, W, H, &[0.5, 0.5, 0.1, 0.1]), 10.0);
        assert_eq!(bright(&g, W, H, &[1.0, 1.0, 0.0001, 0.0001]), 10.0);
        assert_eq!(mark(Some(&json!([0.1, 0.1, 0.1, 0.1]))), Some([0.1, 0.1, 0.1, 0.1]));
        for bad in [json!([0.1, 0.1, 0.1]), json!([0.95, 0.1, 0.1, 0.1]), json!([0.1, 0.1, 0.0, 0.1]), json!([-0.1, 0.1, 0.1, 0.1]), json!("x")] {
            assert_eq!(mark(Some(&bad)), None, "{bad}");
        }
    }

    #[test]
    fn only_numbers_go_to_the_page() {
        assert_eq!(script(Some(&[(1.234, Some(0.5), 10.0), (9.0, None, 200.0)])), "window.sotInGame&&sotInGame.look&&sotInGame.look([[1.23,0.5,10.0],[9.0,null,200.0]])");
        assert_eq!(script(None), "window.sotInGame&&sotInGame.look&&sotInGame.look(null)");
    }
}
