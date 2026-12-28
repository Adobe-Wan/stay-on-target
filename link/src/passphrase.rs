//! Finds the telemetry passphrase the game saved in the player's profile, so most pilots never paste it.
//!
//! Adapted from StarDeck's `crates/sc-streamdeck/src/game_install.rs` (Cloud Imperium Games, Star Citizen Developer
//! Terms and Licence, commit 8e7c47f). Changes: trimmed to the lookup itself (no `Found` metadata, no `Miss` reasons),
//! and the running game's folder is found with `sysinfo` the same way, then the default installs.
//! The passphrase is never written to a log, a message or a file by this helper.

use std::fs;
use std::path::{Path, PathBuf};
use std::time::SystemTime;

use quick_xml::events::{BytesStart, Event};
use quick_xml::{Reader, XmlVersion};
use sc_telemetry_client::Passphrase;

const PASSPHRASE_ATTRIBUTE: &str = "GameTelemetryPassphrase";
const GAME_EXES: &[&str] = &["StarCitizen.exe", "StarCitizen_Launcher.exe"];
const DEFAULT_ROOTS: &[&str] = &[
    r"C:\Program Files\Roberts Space Industries\StarCitizen\LIVE",
    r"C:\Program Files\Roberts Space Industries\StarCitizen\PTU",
    r"C:\Program Files\Roberts Space Industries\StarCitizen\EPTU",
];

/// The passphrase in the newest profile of the running game, else of the default installs.
pub fn lookup() -> Option<Passphrase> {
    // For the mock game only (development and the automated checks); the game never reads this.
    if let Ok(p) = std::env::var("STAYONTARGET_LINK_PASSPHRASE") {
        return Passphrase::parse(&p).ok().flatten();
    }
    let roots: Vec<PathBuf> = match running_root() {
        Some(root) => vec![root],
        None => default_roots(),
    };
    lookup_in(&roots)
}

pub(crate) fn default_roots() -> Vec<PathBuf> {
    DEFAULT_ROOTS.iter().map(PathBuf::from).filter(|r| r.is_dir()).collect()
}

pub fn lookup_in(roots: &[PathBuf]) -> Option<Passphrase> {
    roots.iter().flat_map(|root| profile_files(root, "attributes.xml")).find_map(|file| fs::read_to_string(file).ok().and_then(|xml| passphrase_in(&xml)))
}

/// `...\LIVE` from `...\LIVE\Bin64\StarCitizen.exe`.
pub(crate) fn running_root() -> Option<PathBuf> {
    use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};
    let mut system = System::new().ok()?;
    system.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing().with_exe(UpdateKind::OnlyIfNotSet));
    let exe = system
        .processes()
        .values()
        .filter(|p| {
            let name = p.name().to_string_lossy();
            GAME_EXES[..1].iter().any(|exe| exe.eq_ignore_ascii_case(&name))
        })
        .max_by_key(|p| p.start_time())
        .and_then(|p| p.exe())?
        .to_path_buf();
    exe.parent()?.parent().map(Path::to_path_buf)
}

/// Whether this process is the game, by its program's name.
#[cfg(windows)]
pub(crate) fn is_game(pid: u32) -> bool {
    use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate, System};
    let Ok(mut system) = System::new() else { return false };
    let pid = Pid::from_u32(pid);
    system.refresh_processes_specifics(ProcessesToUpdate::Some(&[pid]), true, ProcessRefreshKind::nothing());
    system.process(pid).is_some_and(|p| GAME_EXES[0].eq_ignore_ascii_case(&p.name().to_string_lossy()))
}

/// This file of every client's default profile under the root, newest first.
pub(crate) fn profile_files(root: &Path, name: &str) -> Vec<PathBuf> {
    let Some(clients) = child(root, "USER").and_then(|user| child(&user, "Client")) else { return Vec::new() };
    let Ok(entries) = fs::read_dir(clients) else { return Vec::new() };
    let mut files: Vec<(Option<SystemTime>, PathBuf)> = entries
        .flatten()
        .filter_map(|client| {
            let file = child(&child(&child(&client.path(), "Profiles")?, "default")?, name)?;
            file.is_file().then(|| (fs::metadata(&file).and_then(|m| m.modified()).ok(), file))
        })
        .collect();
    files.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| a.1.cmp(&b.1)));
    files.into_iter().map(|(_, f)| f).collect()
}

fn child(dir: &Path, name: &str) -> Option<PathBuf> {
    fs::read_dir(dir).ok()?.flatten().find(|e| e.file_name().to_string_lossy().eq_ignore_ascii_case(name)).map(|e| e.path())
}

/// The passphrase row of a profile's XML; malformed XML, a missing or an invalid value read as none.
pub fn passphrase_in(xml: &str) -> Option<Passphrase> {
    let mut reader = Reader::from_str(xml);
    loop {
        match reader.read_event() {
            Ok(Event::Start(tag) | Event::Empty(tag)) if tag.name().as_ref() == "Attr" => {
                if let Some(found) = passphrase_row(&tag) {
                    return found;
                }
            }
            Ok(Event::Eof) | Err(_) => return None,
            Ok(_) => {}
        }
    }
}

fn passphrase_row(tag: &BytesStart<'_>) -> Option<Option<Passphrase>> {
    let name = tag.try_get_attribute("name").ok()??;
    if name.value.as_ref() != PASSPHRASE_ATTRIBUTE {
        return None;
    }
    let Ok(Some(value)) = tag.try_get_attribute("value") else { return Some(None) };
    let Ok(value) = value.normalized_value(XmlVersion::Implicit1_0) else { return Some(None) };
    Some(Passphrase::parse(&value).ok().flatten())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn attrs(rows: &str) -> String {
        format!("<Attributes Version=\"1\">{rows}</Attributes>")
    }

    #[test]
    fn the_row_is_read_and_unescaped() {
        let p = passphrase_in(&attrs("<Attr name=\"Other\" value=\"1\"/><Attr name=\"GameTelemetryPassphrase\" value=\"a&amp;b\"/>"));
        assert!(p == Passphrase::parse("a&b").unwrap());
    }

    #[test]
    fn missing_empty_bad_and_broken_are_none() {
        assert!(passphrase_in(&attrs("<Attr name=\"Other\" value=\"x\"/>")).is_none());
        assert!(passphrase_in(&attrs("<Attr name=\"GameTelemetryPassphrase\" value=\"  \"/>")).is_none());
        assert!(passphrase_in(&attrs("<Attr name=\"GameTelemetryPassphrase\" value=\"pilot-\u{e9}\"/>")).is_none());
        assert!(passphrase_in("<Attributes><Attr name=\"Game").is_none());
    }

    #[test]
    fn the_newest_client_profile_wins() {
        let root = std::env::temp_dir().join(format!("sot-link-pp-{}", std::process::id())).join("LIVE");
        for (client, value) in [("0", "old"), ("1", "new")] {
            let dir = root.join("USER").join("Client").join(client).join("Profiles").join("default");
            fs::create_dir_all(&dir).unwrap();
            fs::write(dir.join("attributes.xml"), attrs(&format!("<Attr name=\"GameTelemetryPassphrase\" value=\"{value}\"/>"))).unwrap();
            std::thread::sleep(std::time::Duration::from_millis(20));
        }
        assert!(lookup_in(&[root.clone()]) == Passphrase::parse("new").unwrap());
        let _ = fs::remove_dir_all(root.parent().unwrap());
    }
}
