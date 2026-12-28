//! How Link tells the pilot's own StayOnTarget.html from a website.
//!
//! A page opened from a file and a sandboxed frame on any website both say `Origin: null`, so the origin alone can't
//! tell them apart. A website can't read files on this PC, so Link keeps a random key in the pilot's profile folder and
//! writes it into `link-key.js` beside StayOnTarget.html. The page loads that file and says the key when it connects.
//! In-Game hands the same key to its own page. OBS needs none: its origin is one no website has.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

const HEX: usize = 32;

/// This Windows user's key, made the first time. Link and In-Game share it, so In-Game's page can talk to either.
pub fn shared() -> Option<String> {
    let base = std::env::var_os("LOCALAPPDATA").map(PathBuf::from).unwrap_or_else(std::env::temp_dir);
    in_dir(&base.join("StayOnTarget"))
}

pub fn in_dir(dir: &Path) -> Option<String> {
    let file = dir.join("link-key.txt");
    if let Some(k) = read(&file) {
        return Some(k);
    }
    let mut bytes = [0u8; HEX / 2];
    getrandom::getrandom(&mut bytes).ok()?;
    let key: String = bytes.iter().map(|b| format!("{b:02x}")).collect();
    fs::create_dir_all(dir).ok()?;
    // Written aside, then moved in place: the other app never reads half a key.
    let part = dir.join(format!("link-key.{}.tmp", std::process::id()));
    fs::File::create(&part).and_then(|mut f| f.write_all(key.as_bytes())).ok()?;
    if fs::rename(&part, &file).is_err() {
        let _ = fs::remove_file(&part);
    }
    read(&file)
}

fn read(file: &Path) -> Option<String> {
    let k = fs::read_to_string(file).ok()?.trim().to_owned();
    (k.len() == HEX && k.bytes().all(|b| b.is_ascii_hexdigit())).then_some(k)
}

/// The script that gives a page the key.
pub fn script(key: &str) -> String {
    format!("window.SOT_LINK_KEY = \"{key}\";\n")
}

/// Writes `link-key.js` beside StayOnTarget.html, when the page is in this folder. A folder that can't be written to only
/// means a page opened in a browser can't connect: OBS doesn't need the file.
pub fn write_beside_page(dir: &Path, key: &str) {
    let (file, text) = (dir.join("link-key.js"), format!("// Written by Stay On Target Link, so this page can connect to it on this PC. Safe to delete: Link makes it again.\n{}", script(key)));
    if dir.join("StayOnTarget.html").is_file() && fs::read_to_string(&file).ok().as_deref() != Some(&text) {
        let _ = fs::write(file, text);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn one_random_key_kept_and_written_only_beside_the_page() {
        let dir = std::env::temp_dir().join(format!("sot-page-key-{}", std::process::id()));
        let k = in_dir(&dir).unwrap();
        assert_eq!(k.len(), HEX);
        assert_eq!(in_dir(&dir).unwrap(), k, "kept");
        fs::write(dir.join("link-key.txt"), "broken").unwrap();
        let again = in_dir(&dir).unwrap();
        assert_ne!(again, k, "a damaged key is replaced");
        write_beside_page(&dir, &again);
        assert!(!dir.join("link-key.js").exists(), "no page here");
        fs::write(dir.join("StayOnTarget.html"), "").unwrap();
        write_beside_page(&dir, &again);
        assert!(fs::read_to_string(dir.join("link-key.js")).unwrap().contains(&format!("\"{again}\"")));
        let _ = fs::remove_dir_all(dir);
    }
}
