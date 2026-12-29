//! One HTTPS GET through WinHTTP, which comes with Windows: its proxy settings and certificates, and no library of ours.
//! Used only by update.rs's lookups and download. Sends no cookies and nothing about the pilot: a plain app name and version.

use std::ptr::{null, null_mut};
use windows_sys::Win32::Networking::WinHttp::*;

struct Handle(*mut core::ffi::c_void);
impl Drop for Handle {
    fn drop(&mut self) {
        if !self.0.is_null() {
            unsafe { WinHttpCloseHandle(self.0) };
        }
    }
}

fn w(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

/// Fetches an https address, following redirects (never to http). `got` hears how many bytes have come so far.
pub fn get(url: &str, max: u64, mut got: impl FnMut(u64)) -> Result<Vec<u8>, String> {
    let offline = || "Can't reach GitHub. Check your internet connection and try again.".to_owned();
    let (host, path) = url.strip_prefix("https://").and_then(|r| r.split_once('/')).ok_or("Not an https address.")?;
    unsafe {
        let s = Handle(WinHttpOpen(w(concat!("StayOnTarget/", env!("CARGO_PKG_VERSION"))).as_ptr(), WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, null(), null(), 0));
        if s.0.is_null() {
            return Err(offline());
        }
        WinHttpSetTimeouts(s.0, 10_000, 10_000, 20_000, 30_000);
        let c = Handle(WinHttpConnect(s.0, w(host).as_ptr(), 443, 0));
        if c.0.is_null() {
            return Err(offline());
        }
        let r = Handle(WinHttpOpenRequest(c.0, w("GET").as_ptr(), w(&format!("/{path}")).as_ptr(), null(), null(), null(), WINHTTP_FLAG_SECURE));
        if r.0.is_null() {
            return Err(offline());
        }
        let off = WINHTTP_DISABLE_COOKIES;
        WinHttpSetOption(r.0, WINHTTP_OPTION_DISABLE_FEATURE, &off as *const u32 as *const _, 4);
        if WinHttpSendRequest(r.0, null(), 0, null(), 0, 0, 0) == 0 || WinHttpReceiveResponse(r.0, null_mut()) == 0 {
            return Err(offline());
        }
        let (mut status, mut len) = (0u32, 4u32);
        WinHttpQueryHeaders(r.0, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER, null(), &mut status as *mut u32 as *mut _, &mut len, null_mut());
        match status {
            200 => {}
            403 | 429 => return Err("GitHub has had too many checks from this connection. Try again in an hour.".into()),
            _ => return Err(format!("GitHub answered with an error ({status}). Try again later.")),
        }
        let mut out = Vec::new();
        let mut buf = vec![0u8; 64 * 1024];
        loop {
            let mut n = 0u32;
            if WinHttpReadData(r.0, buf.as_mut_ptr() as *mut _, buf.len() as u32, &mut n) == 0 {
                return Err("The connection was lost. Nothing was changed. Try again.".into());
            }
            if n == 0 {
                return Ok(out);
            }
            out.extend_from_slice(&buf[..n as usize]);
            if out.len() as u64 > max {
                return Err("GitHub sent more than expected, so it was thrown away. Nothing was changed.".into());
            }
            got(out.len() as u64);
        }
    }
}
