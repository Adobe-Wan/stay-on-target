//! What stands between the pilot's head and Stay on the Dash, so its status line can name the thing to fix: whether a
//! tracker program is open, and what Star Citizen's own head tracking options say.
//!
//! - Only while Stay on the Dash is on. From the list of running programs only the names in [`app`] are kept, and while
//!   angles arrive the list isn't looked at.
//! - From the game's options file (`attributes.xml`) only the four settings in [`game_in`] leave this module. The same file
//!   holds the telemetry passphrase, which is never touched here. The file is only ever read.
//! - The game saves an option about a second after it is changed (measured 2026-12-30). A setting that isn't in the file is
//!   at its default, so it is left out. Head tracking itself was missing while it was off (seen on one PC).

use std::path::PathBuf;
use std::time::SystemTime;

use quick_xml::events::Event;
use quick_xml::Reader;
use serde_json::{json, Map, Value};

use crate::bindings::{attr, newest, read_text, MAX_FILE, RESCAN};

/// The tracker program a running program is, by its name. `opentrack.exe` and `TrackIR5.exe` are known names. Beam's and
/// Tobii Game Hub's are matched loosely: the overlay may say that one is open, never that one isn't.
pub fn app(name: &str) -> Option<&'static str> {
    let n = name.to_ascii_lowercase();
    let n = n.strip_suffix(".exe").unwrap_or(&n);
    match n {
        "opentrack" => Some("opentrack"),
        "trackir5" | "trackir" => Some("trackir"),
        "beam" => Some("beam"),
        _ if n.contains("beam") && n.contains("eye") => Some("beam"),
        _ if n.contains("tobii") && n.replace([' ', '.', '_'], "").contains("gamehub") => Some("tobii"),
        _ => None,
    }
}

/// What the game's options file says about head tracking: `source` (1 is TrackIR, which OpenTrack and Beam reach the game as;
/// 3 is Tobii), `on`, whether it follows a tilted head (`roll`) and a leaning one (`lean`). None: no whole options file.
pub fn game_in(xml: &str) -> Option<Value> {
    if !xml.trim_end().ends_with("</Attributes>") {
        return None;   // half written: the next look reads it
    }
    let mut reader = Reader::from_str(xml);
    let mut out = Map::new();
    loop {
        match reader.read_event().ok()? {
            Event::Start(tag) | Event::Empty(tag) if tag.name().as_ref() == "Attr" => {
                let word = match attr(&tag, "name").as_deref() {
                    Some("HeadtrackingSource") => "source",
                    Some("HeadtrackingToggle") => "on",
                    Some("HeadtrackingEnableRollSeat") => "roll",
                    Some("HeadtrackingEnableSeatPositionOffset") => "lean",
                    _ => continue,
                };
                if let Some(n) = attr(&tag, "value").and_then(|v| v.trim().parse::<u8>().ok()) {
                    out.insert(word.into(), json!(n));
                }
            }
            Event::Eof => return Some(Value::Object(out)),
            _ => {}
        }
    }
}

/// Finds the options file and reads it again only when it changed.
pub struct Options {
    roots: Box<dyn Fn() -> Vec<PathBuf> + Send>,
    known: Vec<PathBuf>,
    tick: u32,
    read: Option<(PathBuf, (SystemTime, u64))>,
    game: Option<Value>,
}

impl Options {
    pub fn new(roots: impl Fn() -> Vec<PathBuf> + Send + 'static) -> Options {
        Options { roots: Box::new(roots), known: Vec::new(), tick: 0, read: None, game: None }
    }
    /// What the file says now. One that can't be read this time is read the next time, and what it said last stands.
    /// `flying`: angles arrive. Then a file that was found is followed without looking for the game's folder again, which
    /// takes a walk through every running program.
    pub fn look(&mut self, flying: bool) -> Option<Value> {
        if self.tick % RESCAN == 0 && !(flying && self.read.is_some()) {
            self.known = (self.roots)();
        }
        self.tick = self.tick.wrapping_add(1);
        let Some(found) = newest(&self.known, "attributes.xml") else {
            (self.read, self.game) = (None, None);
            return None;
        };
        if self.read.as_ref() != Some(&found) && found.1 .1 <= MAX_FILE {
            if let Some(game) = read_text(&found.0).as_deref().and_then(game_in) {
                (self.read, self.game) = (Some(found), Some(game));
            }
        }
        self.game.clone()
    }
}

/// The message the overlay gets. `block`: "none" (no tracker has made the memory the angles are in), "still" (it is there, and
/// nothing writes to it) or "live". `apps`: which tracker programs are open.
pub fn message(block: &str, apps: &[&str], game: Option<&Value>) -> Value {
    json!({ "t": "tracker", "block": block, "apps": apps, "game": game })
}

/// The tracker programs that are open now, each once.
#[cfg(windows)]
pub fn apps() -> Vec<&'static str> {
    use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System};
    let Ok(mut system) = System::new() else { return Vec::new() };
    system.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing());
    let mut out: Vec<&'static str> = system.processes().values().filter_map(|p| app(&p.name().to_string_lossy())).collect();
    out.sort_unstable();
    out.dedup();
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_tracker_programs_are_named() {
        for (name, is) in [("opentrack.exe", Some("opentrack")), ("OpenTrack.exe", Some("opentrack")), ("TrackIR5.exe", Some("trackir")), ("Beam Eye Tracker.exe", Some("beam")), ("beam_eye_tracker.exe", Some("beam")),
            ("Tobii.GameHub.exe", Some("tobii")), ("TobiiGameHub.exe", Some("tobii")), ("Tobii.Service.exe", None), ("Tobii.EyeX.Interaction.exe", None), ("StarCitizen.exe", None), ("beamng.drive.x64.exe", None), ("chrome.exe", None)] {
            assert_eq!(app(name), is, "{name}");
        }
    }

    #[test]
    fn only_four_settings_leave_the_options_file() {
        let file = |rows: &str| format!("<Attributes Version=\"33\">{rows}</Attributes>\n");
        let all = r#"<Attr name="GameTelemetryPassphrase" value="secret"/><Attr name="HeadtrackingSource" value="1"/><Attr name="HeadtrackingToggle" value="1"/><Attr name="HeadtrackingEnableRollSeat" value="0"/><Attr name="HeadtrackingEnableSeatPositionOffset" value="0"/><Attr name="HeadtrackingGlobalSmoothingRotation" value="0.25"/>"#;
        assert_eq!(game_in(&file(all)), Some(json!({ "source": 1, "on": 1, "roll": 0, "lean": 0 })));
        assert_eq!(game_in(&file(r#"<Attr name="FOV" value="54"/><Attr name="HeadtrackingSource" value="odd"/>"#)), Some(json!({})), "at their defaults: nothing is claimed");
        assert_eq!(game_in(r#"<Attributes Version="33"><Attr name="HeadtrackingSource" value="3"/>"#), None, "half written");
    }

    #[test]
    fn the_file_is_followed_and_a_half_written_one_changes_nothing() {
        let root = std::env::temp_dir().join(format!("sot-tracker-{}", std::process::id())).join("LIVE");
        let dir = root.join("USER").join("Client").join("0").join("Profiles").join("default");
        std::fs::create_dir_all(&dir).unwrap();
        let write = |s: &str| std::fs::write(dir.join("attributes.xml"), s).unwrap();
        let r = root.clone();
        let mut o = Options::new(move || vec![r.clone()]);
        assert_eq!(o.look(false), None);
        write(r#"<Attributes><Attr name="HeadtrackingSource" value="1"/></Attributes>"#);
        assert_eq!(o.look(false), Some(json!({ "source": 1 })));
        write(r#"<Attributes><Attr name="HeadtrackingSource" value="3"/>"#);
        assert_eq!(o.look(false), Some(json!({ "source": 1 })));
        write(r#"<Attributes><Attr name="HeadtrackingSource" value="3"/><Attr name="HeadtrackingToggle" value="1"/></Attributes>"#);
        assert_eq!(o.look(false), Some(json!({ "source": 3, "on": 1 })));
        let _ = std::fs::remove_dir_all(root.parent().unwrap());
    }
}
