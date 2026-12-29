//! Updating In-Game from inside the app (AdobeWan, 2026-12-28: "if they click update stay on target, download, and apply
//! updates"). Nothing here runs until the page asks, and the page asks only for pilots who turned Update Notices on, so a
//! pilot who didn't opt in stays offline. The page gets words to show; which file is fetched is decided here.
//!
//! - `offer` reads GitHub's answers: the release marked Latest, if it is newer than this folder, and what changed in between.
//! - `install` checks the download against GitHub's SHA-256, then swaps the files that differ. Windows lets a running app's
//!   file be renamed, so the old ones move to docs/Previous Version. The pilot's own files are never touched.

use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::fs;
use std::io::{Cursor, Read};
use std::path::{Path, PathBuf};
use std::time::Duration;

pub const API: &str = "https://api.github.com/repos/Adobe-Wan/stay-on-target";
pub const DOWNLOADS: &str = "https://github.com/Adobe-Wan/stay-on-target/releases/download/";
pub const ZIP: &str = "StayOnTarget-InGame.zip";
/// The most a download may weigh: today's zip is about 2.4 MB. A guard against a wrong answer, not a target.
pub const MAX_ZIP: u64 = 100 * 1024 * 1024;
const MAX_FILE: u64 = 200 * 1024 * 1024;

type Version = (u32, u32, u32);

/// "3.2.0" as numbers. Anything else, a beta included, is no release.
fn release(v: &str) -> Option<Version> {
    let mut p = v.strip_prefix('v').unwrap_or(v).split('.').map(|n| n.parse().ok());
    let out = (p.next()??, p.next()??, p.next()??);
    p.next().is_none().then_some(out)
}

/// The version a StayOnTarget.html says it is.
pub fn page_version(html: &str) -> Option<&str> {
    html.split("const JOI_VERSION = \"").nth(1)?.split('"').next()
}

/// The version in the app's folder. None for a test build: a release would replace it with older code (Get-Test-Build updates those).
pub fn installed(dir: &Path) -> Option<String> {
    if dir.join("TEST-BUILD.txt").exists() {
        return None;
    }
    page_version(&fs::read_to_string(dir.join("StayOnTarget.html")).ok()?).map(str::to_owned)
}

#[derive(Debug, Clone, PartialEq)]
pub struct Offer {
    pub have: String,
    pub version: String,
    pub url: String,
    pub sha256: String,
    pub size: u64,
    /// The release notes of every release after `have`, newest first.
    pub notes: Vec<(String, String)>,
}

/// What to offer a folder that holds `have`. `latest` is GitHub's releases/latest, `list` its releases. Ok(None): nothing newer.
pub fn offer(have: &str, latest: &Value, list: &Value) -> Result<Option<Offer>, String> {
    let odd = || "GitHub's answer couldn't be read.".to_owned();
    let version = latest["tag_name"].as_str().ok_or_else(odd)?.trim_start_matches('v').to_owned();
    let new = release(&version).ok_or_else(odd)?;
    // A beta (3.3.0-beta.1) is older than the release it became.
    let (base, beta) = have.split_once('-').map_or((have, false), |(b, _)| (b, true));
    let old = release(base).ok_or("This copy doesn't say which version it is.")?;
    if new < old || (new == old && !beta) {
        return Ok(None);
    }
    let asset = latest["assets"].as_array().and_then(|a| a.iter().find(|a| a["name"] == ZIP)).ok_or_else(odd)?;
    let url = asset["browser_download_url"].as_str().filter(|u| u.starts_with(DOWNLOADS)).ok_or_else(odd)?.to_owned();
    let sha256 = asset["digest"].as_str().and_then(|d| d.strip_prefix("sha256:")).filter(|d| d.len() == 64).ok_or_else(odd)?.to_owned();
    let size = asset["size"].as_u64().filter(|s| *s > 0 && *s <= MAX_ZIP).ok_or_else(odd)?;
    let mut notes: Vec<(Version, String, String)> = list
        .as_array()
        .into_iter()
        .flatten()
        .filter(|r| r["draft"] != true && r["prerelease"] != true)
        .filter_map(|r| {
            let tag = r["tag_name"].as_str()?.trim_start_matches('v');
            let v = release(tag)?;
            (v <= new && (v > old || (beta && v == old))).then(|| (v, tag.to_owned(), r["body"].as_str().unwrap_or("").chars().take(20_000).collect()))
        })
        .collect();
    notes.sort_by(|a, b| b.0.cmp(&a.0));
    Ok(Some(Offer { have: have.to_owned(), version, url, sha256, size, notes: notes.into_iter().map(|(_, v, b)| (v, b)).collect() }))
}

impl Offer {
    /// What the page is told: words only, never the address or the checksum.
    pub fn to_page(&self) -> Value {
        let notes: Vec<Value> = self.notes.iter().map(|(v, b)| json!({ "version": v, "body": b })).collect();
        json!({ "state": "available", "have": self.have, "version": self.version, "size": self.size, "notes": notes })
    }
}

/// The script that hands the page an update message.
pub fn script(v: &Value) -> String {
    format!("window.sotInGame&&sotInGame.update&&sotInGame.update({v})")
}

/// A virus scanner that looks at a new file holds it for a moment: try for two seconds.
fn rename(from: &Path, to: &Path) -> std::io::Result<()> {
    if let Some(p) = to.parent() {
        fs::create_dir_all(p)?;
    }
    let mut tries = 0;
    loop {
        match fs::rename(from, to) {
            Err(_) if tries < 10 => {
                tries += 1;
                std::thread::sleep(Duration::from_millis(200));
            }
            r => return r,
        }
    }
}

/// Puts the release in `zip` into `dir`. On an error the folder is as it was.
pub fn install(dir: &Path, zip: &[u8], want: &Offer) -> Result<(), String> {
    let hash: String = Sha256::digest(zip).iter().map(|b| format!("{b:02x}")).collect();
    if hash != want.sha256.to_ascii_lowercase() {
        return Err("The download is not the file GitHub lists, so it was thrown away. Nothing was changed.".into());
    }
    let bad = |e: &dyn std::fmt::Display| format!("The download couldn't be unpacked. Nothing was changed. ({e})");
    let mut archive = zip::ZipArchive::new(Cursor::new(zip)).map_err(|e| bad(&e))?;
    let mut files: Vec<(PathBuf, Vec<u8>)> = Vec::new();
    for i in 0..archive.len() {
        let mut f = archive.by_index(i).map_err(|e| bad(&e))?;
        if f.is_dir() {
            continue;
        }
        // Everything sits in one folder in the zip, "Stay On Target In-Game". A path that leaves it is refused.
        let path = f.enclosed_name().ok_or_else(|| bad(&"an odd file name"))?;
        let path: PathBuf = path.components().skip(1).collect();
        // enclosed_name() only keeps ".." from climbing above the zip's own top, so "Top/../x" would still land one folder up.
        if path.as_os_str().is_empty() || path.components().any(|c| !matches!(c, std::path::Component::Normal(_))) {
            return Err(bad(&"an odd file name"));
        }
        let mut data = Vec::new();
        f.by_ref().take(MAX_FILE).read_to_end(&mut data).map_err(|e| bad(&e))?;
        files.push((path, data));
    }
    let page = files.iter().find(|(p, _)| p == Path::new("StayOnTarget.html")).map(|(_, d)| String::from_utf8_lossy(d).into_owned());
    if page.as_deref().and_then(page_version) != Some(&want.version) || !files.iter().any(|(p, _)| p == Path::new("StayOnTarget-InGame.exe")) {
        return Err(bad(&format!("it isn't In-Game {}", want.version)));
    }
    files.retain(|(p, data)| fs::read(dir.join(p)).map_or(true, |old| old != *data));

    // Everything is written beside its place first, so a full disk or a read-only folder stops here.
    let (stage, backup) = (dir.join("docs").join("New Version"), dir.join("docs").join("Previous Version"));
    let no = |e: std::io::Error| format!("Windows wouldn't let the files be replaced. Nothing was changed. ({e})");
    let clear = |d: &Path| if d.exists() { fs::remove_dir_all(d) } else { Ok(()) };
    let staged = (|| {
        clear(&stage)?;
        for (p, data) in &files {
            let to = stage.join(p);
            fs::create_dir_all(to.parent().unwrap_or(&stage))?;
            fs::write(to, data)?;
        }
        clear(&backup)
    })();
    if let Err(e) = staged {
        let _ = clear(&stage);
        return Err(no(e));
    }
    let mut done: Vec<(&PathBuf, bool)> = Vec::new();
    for (p, _) in &files {
        let had = dir.join(p).exists();
        let r = if had { rename(&dir.join(p), &backup.join(p)) } else { Ok(()) };
        let moved = r.is_ok();
        let r = r.and_then(|_| rename(&stage.join(p), &dir.join(p)));
        if moved {
            done.push((p, had));
        }
        if let Err(e) = r {
            let mut stuck = false;
            for (p, had) in done.iter().rev() {
                let _ = fs::remove_file(dir.join(p));
                stuck |= *had && rename(&backup.join(p), &dir.join(p)).is_err();
            }
            let _ = clear(&stage);
            return Err(if stuck { format!("Not every file could be put back. Your old files are in {}. ({e})", backup.display()) } else { no(e) });
        }
    }
    let _ = clear(&stage);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn latest(tag: &str) -> Value {
        json!({ "tag_name": tag, "assets": [{ "name": "StayOnTarget.zip" }, { "name": ZIP, "size": 5, "digest": format!("sha256:{}", "a".repeat(64)), "browser_download_url": format!("{DOWNLOADS}{tag}/{ZIP}") }] })
    }

    #[test]
    fn offers_only_a_newer_release_with_the_notes_in_between() {
        let list = json!([
            { "tag_name": "v3.1.1", "body": "hotfix", "prerelease": true }, { "tag_name": "v3.1.0", "body": "one" }, { "tag_name": "v3.10.0", "body": "ten" },
            { "tag_name": "v3.2.0", "body": "two" }, { "tag_name": "v3.0.0", "body": "old" }, { "tag_name": "test-builds", "body": "" }, { "tag_name": "v4.0.0", "body": "pulled back" }
        ]);
        let o = offer("3.0.0", &latest("v3.10.0"), &list).unwrap().unwrap();
        assert_eq!(o.notes.iter().map(|(v, _)| v.as_str()).collect::<Vec<_>>(), ["3.10.0", "3.2.0", "3.1.0"]);
        assert!(!o.to_page().to_string().contains("http"));
        for have in ["3.10.0", "3.11.0", "4.0.0"] {
            assert_eq!(offer(have, &latest("v3.10.0"), &list), Ok(None), "{have}");
        }
        assert!(offer("3.10.0-beta.2", &latest("v3.10.0"), &list).unwrap().is_some());
        let mut elsewhere = latest("v3.10.0");
        elsewhere["assets"][1]["browser_download_url"] = json!("https://example.com/StayOnTarget-InGame.zip");
        assert!(offer("3.0.0", &elsewhere, &list).is_err());
        assert!(offer("3.0.0", &json!({ "message": "rate limit" }), &list).is_err());
    }

    fn folder(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("sot-update-test-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(d.join("docs/Previous Version")).unwrap();
        for (f, t) in [("StayOnTarget.html", "const JOI_VERSION = \"3.0.0\";"), ("StayOnTarget-InGame.exe", "old exe"), ("README.txt", "same"), ("profile.js", "mine"), ("docs/Previous Version/older.txt", "x")] {
            fs::write(d.join(f), t).unwrap();
        }
        d
    }
    fn zipped(files: &[(&str, &str)]) -> (Vec<u8>, Offer) {
        let mut z = zip::ZipWriter::new(Cursor::new(Vec::new()));
        for (f, t) in files {
            z.start_file(format!("Stay On Target In-Game/{f}"), zip::write::SimpleFileOptions::default()).unwrap();
            z.write_all(t.as_bytes()).unwrap();
        }
        let b = z.finish().unwrap().into_inner();
        let sha256 = Sha256::digest(&b).iter().map(|b| format!("{b:02x}")).collect();
        (b, Offer { have: "3.0.0".into(), version: "3.1.0".into(), url: String::new(), sha256, size: 1, notes: vec![] })
    }
    const NEW: [(&str, &str); 4] = [("StayOnTarget.html", "const JOI_VERSION = \"3.1.0\";"), ("StayOnTarget-InGame.exe", "new exe"), ("README.txt", "same"), ("docs/Guide.html", "guide")];
    fn text(p: PathBuf) -> String {
        fs::read_to_string(p).unwrap()
    }

    #[test]
    fn installs_what_differs_and_keeps_the_pilots_files_and_one_version_back() {
        let d = folder("ok");
        let (z, o) = zipped(&NEW);
        assert_eq!(installed(&d).as_deref(), Some("3.0.0"));
        install(&d, &z, &o).unwrap();
        assert_eq!(installed(&d).as_deref(), Some("3.1.0"));
        assert_eq!((text(d.join("StayOnTarget-InGame.exe")), text(d.join("docs/Guide.html")), text(d.join("profile.js"))), ("new exe".into(), "guide".into(), "mine".into()));
        let back = d.join("docs/Previous Version");
        assert_eq!(text(back.join("StayOnTarget-InGame.exe")), "old exe");
        assert!(!back.join("README.txt").exists() && !back.join("older.txt").exists() && !d.join("docs/New Version").exists());
        fs::write(d.join("TEST-BUILD.txt"), "Build: main").unwrap();
        assert_eq!(installed(&d), None);
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn a_bad_download_or_a_file_that_wont_move_leaves_the_folder_as_it_was() {
        let d = folder("bad");
        let same = |why: &str| assert_eq!((text(d.join("StayOnTarget.html")), text(d.join("StayOnTarget-InGame.exe"))), ("const JOI_VERSION = \"3.0.0\";".into(), "old exe".into()), "{why}");
        let (z, o) = zipped(&NEW);
        assert!(install(&d, &z[1..], &o).is_err());
        same("wrong checksum");
        assert!(install(&d, &z, &Offer { version: "3.2.0".into(), ..o }).is_err());
        same("another version than was offered");
        let (z, o) = zipped(&[NEW[0], NEW[1], ("../../out.txt", "x")]);
        assert!(install(&d, &z, &o).is_err());
        same("a path that leaves the folder");
        let (z, o) = zipped(&[NEW[0], NEW[1], ("../beside.txt", "x")]);
        assert!(install(&d, &z, &o).is_err(), "one folder up is outside too");
        assert!(!d.parent().unwrap().join("beside.txt").exists());
        same("a path that leaves the folder by one step");
        // A folder where a file should go can't be made: "README.txt" is a file here, so README.txt/x fails last.
        let (z, o) = zipped(&[NEW[0], NEW[1], ("README.txt/x", "x")]);
        assert!(install(&d, &z, &o).is_err());
        same("a file that can't be placed");
        assert!(!d.join("docs/New Version").exists());
        fs::remove_dir_all(d).unwrap();
    }
}
