//! The pilot's field of view, read from the file Star Citizen keeps its options in
//! (`USER\Client\0\Profiles\default\attributes.xml`), so ship layouts line up with the cockpit they see (AdobeWan,
//! 2026-12-29: "we can capture the FOV setting at the same time that we capture the bindings").
//!
//! - Only that one number leaves this module. The same file holds the telemetry passphrase, which is never touched here.
//! - The file is only ever read, never written, and only while an overlay asks for the field of view (`/view`).
//! - The game stores the angle from the top of the view to its bottom: 85 in its options is saved as 54.5364 on a 16:9
//!   screen (checked on a real file, 2026-12-29). The overlay turns it back into the number the pilot knows.

use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::SystemTime;

use quick_xml::events::Event;
use quick_xml::Reader;
use serde_json::{json, Value};

use crate::bindings::{attr, game_roots, newest, read_text, MAX_FILE, POLL, RESCAN};
use crate::Hub;

/// The field of view in the game's options file, in degrees from top to bottom. None when it isn't there or can't be one.
pub fn fov_in(xml: &str) -> Option<f64> {
    let mut reader = Reader::from_str(xml);
    loop {
        match reader.read_event().ok()? {
            Event::Start(tag) | Event::Empty(tag) if tag.name().as_ref() == "Attr" && attr(&tag, "name").as_deref() == Some("FOV") => {
                return attr(&tag, "value")?.trim().parse().ok().filter(|v: &f64| (20.0..=150.0).contains(v));
            }
            Event::Eof => return None,
            _ => {}
        }
    }
}

/// Finds the file and reads it again only when it changed.
pub struct Watcher {
    roots: Box<dyn Fn() -> Vec<PathBuf> + Send>,
    known: Vec<PathBuf>,
    tick: u32,
    read: Option<(PathBuf, (SystemTime, u64))>,
    /// The file was there but couldn't be opened, and the overlay has been told once.
    locked: bool,
}

impl Watcher {
    pub fn new(roots: impl Fn() -> Vec<PathBuf> + Send + 'static) -> Watcher {
        Watcher { roots: Box::new(roots), known: Vec::new(), tick: 0, read: None, locked: false }
    }
    pub fn of_the_game() -> Watcher {
        Watcher::new(game_roots())
    }
    /// The message to send when the file changed: `ok` with the angle, or `missing` (no file, or no field of view in it).
    pub fn check(&mut self) -> Option<Value> {
        self.check_with(read_text)
    }
    fn check_with(&mut self, read: impl Fn(&Path) -> Option<String>) -> Option<Value> {
        if self.tick % RESCAN == 0 {
            self.known = (self.roots)();
        }
        self.tick = self.tick.wrapping_add(1);
        let missing = || Some(json!({ "t": "view", "s": "missing" }));
        let Some(found) = newest(&self.known, "attributes.xml") else {
            self.read = None;
            return missing();
        };
        if self.read.as_ref() == Some(&found) {
            return None;
        }
        let text = if found.1 .1 > MAX_FILE {
            None
        } else {
            // Another program holds the file for a moment (the game saving, a virus scanner): say so once and try again
            // at the next check. Counting it as read would leave "missing" standing until the game next writes the file.
            let Some(text) = read(&found.0) else {
                return if std::mem::replace(&mut self.locked, true) { None } else { missing() };
            };
            Some(text)
        };
        self.locked = false;
        // Half written, the end is missing: the next check reads it.
        if text.as_deref().is_some_and(|t| !t.trim_end().ends_with('>')) {
            return None;
        }
        self.read = Some(found);
        text.as_deref().and_then(fov_in).map_or_else(missing, |fov| Some(json!({ "t": "view", "s": "ok", "fov": fov })))
    }
}

/// Reads the file while an overlay asks for the field of view, forever. The overlay hears about it only when it changed.
pub async fn run(hub: Arc<Hub>, mut watcher: Watcher) {
    let mut clients = hub.view_clients.subscribe();
    loop {
        if *clients.borrow_and_update() == 0 {
            if clients.changed().await.is_err() {
                return;
            }
            continue;
        }
        if let Some(message) = watcher.check() {
            hub.view.send_if_modified(|old| {
                let new = Some(message);
                if *old == new { false } else { *old = new; true }
            });
        }
        tokio::time::sleep(POLL).await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_a_field_of_view_that_can_be_one_is_read() {
        let file = |rows: &str| format!("<Attributes Version=\"33\">{rows}</Attributes>");
        assert_eq!(fov_in(&file(r#"<Attr name="FOVx" value="1"/><Attr name="FOV" value="54.5364"/>"#)), Some(54.5364));
        for bad in ["", r#"<Attr name="FOV"/>"#, r#"<Attr name="FOV" value="wide"/>"#, r#"<Attr name="FOV" value="0"/>"#, r#"<Attr name="FOV" value="NaN"/>"#] {
            assert_eq!(fov_in(&file(bad)), None, "{bad}");
        }
    }
    #[test]
    fn a_file_that_cant_be_opened_once_is_read_at_the_next_check() {
        let root = std::env::temp_dir().join(format!("sot-link-view-{}", std::process::id())).join("LIVE");
        let dir = root.join("USER").join("Client").join("0").join("Profiles").join("default");
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("attributes.xml"), r#"<Attributes Version="33"><Attr name="FOV" value="54.5364"/></Attributes>"#).unwrap();
        let r = root.clone();
        let mut w = Watcher::new(move || vec![r.clone()]);
        assert_eq!(w.check_with(|_| None).unwrap()["s"], "missing", "held by another program: said once");
        assert!(w.check_with(|_| None).is_none(), "and not again");
        let v = w.check().expect("the same file, free again, is read");
        assert_eq!((v["s"].as_str(), v["fov"].as_f64()), (Some("ok"), Some(54.5364)));
        assert!(w.check().is_none(), "unchanged: nothing to say");
        let _ = std::fs::remove_dir_all(root.parent().unwrap());
    }
}
