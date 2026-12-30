//! The overlay's side: a WebSocket on this PC only (127.0.0.1 and ::1). It refuses pages from websites (an `http:` or
//! `https:` origin other than OBS's local-file `http://absolute`, or `null` without the key from [`crate::page_key`]), holds at most a few overlays, takes small messages only, and sends each overlay a message only
//! when the link status or the seat changes.

use std::net::{Ipv4Addr, Ipv6Addr, SocketAddr};
use std::sync::Arc;

use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::watch;
use tokio_tungstenite::tungstenite::handshake::server::{ErrorResponse, Request, Response};
use tokio_tungstenite::tungstenite::http::StatusCode;
use tokio_tungstenite::tungstenite::protocol::WebSocketConfig;
use tokio_tungstenite::tungstenite::Message;

use crate::{Hub, PAGE_BUILD, PROTOCOL, VERSION};

pub const MAX_CLIENTS: usize = 12;   // each overlay holds up to three: telemetry, bindings and field of view
const MAX_MESSAGE: usize = 4096;
const ACTIONS: [&str; 3] = ["show", "load", "pause"];

/// Binds both loopback addresses. Fails when another copy already holds the port.
pub async fn bind(port: u16) -> std::io::Result<Vec<TcpListener>> {
    let v4 = TcpListener::bind(SocketAddr::from((Ipv4Addr::LOCALHOST, port))).await?;
    let mut all = vec![v4];
    if let Ok(v6) = TcpListener::bind(SocketAddr::from((Ipv6Addr::LOCALHOST, port))).await {
        all.push(v6);
    }
    Ok(all)
}

pub async fn serve(hub: Arc<Hub>, listeners: Vec<TcpListener>) {
    let mut tasks = Vec::new();
    for l in listeners {
        let hub = hub.clone();
        tasks.push(tokio::spawn(async move {
            loop {
                let Ok((tcp, peer)) = l.accept().await else { continue };
                if !peer.ip().is_loopback() {
                    continue;
                }
                tokio::spawn(client(hub.clone(), tcp));
            }
        }));
    }
    for t in tasks {
        let _ = t.await;
    }
}

/// Whether this page may connect: `null` only with the key from [`crate::page_key`], because a sandboxed frame on any
/// website says `null` too.
fn admits(origin: Option<&str>, query: Option<&str>, key: Option<&String>) -> bool {
    let null = origin.is_some() && !keys_ok(origin);
    origin_ok(origin) && (!null || key.is_some_and(|k| query.and_then(|q| q.strip_prefix("key=")) == Some(k.as_str())))
}

/// An `Origin` the overlay can have: none, `null` or `file://` (a page opened from a file in a browser), or
/// `http://absolute`, which is how an OBS Browser source with "Local file" ticked serves the page.
pub fn origin_ok(origin: Option<&str>) -> bool {
    match origin {
        None => true,
        Some(o) => {
            let o = o.trim().trim_end_matches('/').to_ascii_lowercase();
            o == "null" || o.starts_with("file:") || o == "http://absolute"
        }
    }
}

/// Whether this page may ask for keys. `null` may not: a page opened from a file sends it, but so can a sandboxed frame
/// on any website, and the two can't be told apart. No public website can send the other origins allowed here.
pub fn keys_ok(origin: Option<&str>) -> bool {
    origin_ok(origin) && !origin.is_some_and(|o| o.trim().trim_end_matches('/').eq_ignore_ascii_case("null"))
}

/// The connection that carries only the pilot's flight bindings.
const BINDINGS_PATH: &str = "/bindings";
/// The connection that carries only the pilot's field of view. A page asks for it only after the pilot said yes to that.
const VIEW_PATH: &str = "/view";

async fn client(hub: Arc<Hub>, tcp: TcpStream) {
    if *hub.clients.borrow() + *hub.binding_clients.borrow() + *hub.view_clients.borrow() >= MAX_CLIENTS {
        return;
    }
    let (mut bindings, mut view) = (false, false);
    let mut keys = false;
    let check = |req: &Request, resp: Response| -> Result<Response, ErrorResponse> {
        let origin = req.headers().get("origin").and_then(|v| v.to_str().ok());
        if admits(origin, req.uri().query(), hub.page_key.get()) {
            keys = keys_ok(origin);
            bindings = req.uri().path() == BINDINGS_PATH;
            view = req.uri().path() == VIEW_PATH;
            Ok(resp)
        } else {
            let mut e = ErrorResponse::new(Some("Stay On Target Link only talks to the overlay opened from a file.".into()));
            *e.status_mut() = StatusCode::FORBIDDEN;
            Err(e)
        }
    };
    let mut cfg = WebSocketConfig::default();
    cfg.max_message_size = Some(MAX_MESSAGE);
    cfg.max_frame_size = Some(MAX_MESSAGE);
    let Ok(ws) = tokio_tungstenite::accept_hdr_async_with_config(tcp, check, Some(cfg)).await else { return };
    if bindings || view {
        let (listeners, news, says) = if bindings { (&hub.binding_clients, &hub.bindings, "binds") } else { (&hub.view_clients, &hub.view, "view") };
        listeners.send_modify(|n| *n += 1);
        let _ = talk_file(news.subscribe(), says, ws).await;
        listeners.send_modify(|n| *n = n.saturating_sub(1));
        return;
    }
    hub.clients.send_modify(|n| *n += 1);
    let id = hub.client_id();
    let _ = talk(&hub, ws, id, keys).await;
    hub.set_watch(id, Vec::new());
    hub.mouse.want(id, false);
    hub.mobiglas.want(id, false);
    hub.head.want(id, false);
    hub.clients.send_modify(|n| *n = n.saturating_sub(1));
}

/// Sends what one of the game's files says (the flight bindings, or the field of view), then again whenever it changes.
/// The hello names it (`says`), so the overlay can tell a Link from before it. Nothing the overlay says here does anything
/// but stop it.
async fn talk_file(mut news: watch::Receiver<Option<Value>>, says: &str, ws: tokio_tungstenite::WebSocketStream<TcpStream>) -> Result<(), ()> {
    let (mut tx, mut rx) = ws.split();
    let send = |v: &Value| Message::Text(v.to_string().into());
    tx.send(send(&json!({ "t": "hello", "v": PROTOCOL, "app": "Stay On Target Link", "ver": VERSION, "page": PAGE_BUILD, says: true }))).await.map_err(|_| ())?;
    let first = news.borrow_and_update().clone();
    if let Some(m) = first {
        tx.send(send(&m)).await.map_err(|_| ())?;
    }
    loop {
        tokio::select! {
            m = rx.next() => match m {
                Some(Ok(Message::Ping(p))) => tx.send(Message::Pong(p)).await.map_err(|_| ())?,
                Some(Ok(Message::Close(_))) | None | Some(Err(_)) => return Ok(()),
                _ => {}
            },
            r = news.changed() => {
                r.map_err(|_| ())?;
                let m = news.borrow_and_update().clone();
                if let Some(m) = m { tx.send(send(&m)).await.map_err(|_| ())?; }
            }
        }
    }
}

async fn talk(hub: &Hub, ws: tokio_tungstenite::WebSocketStream<TcpStream>, id: u64, keys_ok: bool) -> Result<(), ()> {
    let (mut tx, mut rx) = ws.split();
    let mut status = hub.status.subscribe();
    let mut seat = hub.seat.subscribe();
    let mut keys = hub.key_events.subscribe();
    let mut states = hub.key_states.subscribe();
    let mut moves = hub.mouse.moves.subscribe();
    let mut mouse = false;   // whether this overlay asked for mouse movement
    let mut quantum = hub.quantum.subscribe();
    let mut travel = false;   // whether this overlay asked for Quantum travel
    let mut motion = hub.motion.subscribe();
    let mut wall = false;   // whether this overlay asked for speed and Gs
    let mut condition = hub.condition.subscribe();
    let mut meter = false;   // whether this overlay asked for shield and hull
    let mut mobiglas = hub.mobiglas.seen.subscribe();
    let mut pads = hub.mobiglas.pads.subscribe();
    let mut behind = false;   // whether this overlay asked if the mobiGlas is open
    let mut heads = hub.head.said.subscribe();
    let mut tracker = hub.head.state.subscribe();
    let mut dash = false;   // whether this overlay asked for the head's angles (Stay on the Dash)
    let mut mine: Vec<String> = Vec::new();   // the keys this overlay watches; others' changes aren't sent to it
    let send = |v: Value| Message::Text(v.to_string().into());
    tx.send(send(json!({ "t": "hello", "v": PROTOCOL, "app": "Stay On Target Link", "ver": VERSION, "page": PAGE_BUILD }))).await.map_err(|_| ())?;
    let s = *status.borrow_and_update();
    tx.send(send(json!({ "t": "status", "s": s.code() }))).await.map_err(|_| ())?;
    let first = seat.borrow_and_update().clone();
    if let Some(st) = first {
        tx.send(send(st.message())).await.map_err(|_| ())?;
    }
    loop {
        tokio::select! {
            m = rx.next() => match m {
                Some(Ok(Message::Text(t))) => { 
                    if !read(hub, &t, id, keys_ok, &mut mine) { return Ok(()); }
                    if let Some(on) = feed_ask(&t, "mouse").filter(|_| keys_ok) {
                        mouse = on;
                        hub.mouse.want(id, on);
                        tx.send(send(json!({ "t": "mouse", "on": on }))).await.map_err(|_| ())?;   // the answer tells the overlay this Link can
                    }
                    if let Some(on) = feed_ask(&t, "quantum") {
                        travel = on;
                        let q = quantum.borrow_and_update().clone();
                        if on { tx.send(send(q.message())).await.map_err(|_| ())?; }
                    }
                    if let Some(on) = feed_ask(&t, "motion") {
                        wall = on;
                        let m = motion.borrow_and_update().clone();
                        if on { tx.send(send(m.message())).await.map_err(|_| ())?; }
                    }
                    if let Some(on) = feed_ask(&t, "mobiglas") {
                        behind = on;
                        hub.mobiglas.want(id, on);
                        let s = *mobiglas.borrow_and_update();
                        pads.borrow_and_update();
                        if on {
                            tx.send(send(s.message())).await.map_err(|_| ())?;   // the answer tells the overlay this Link can
                            tx.send(send(hub.mobiglas.pads_message())).await.map_err(|_| ())?;
                        }
                    }
                    if behind && serde_json::from_str::<Value>(&t).is_ok_and(|v| v["t"] == "mobiglas" && v["wake"] == true) {
                        hub.mobiglas.wake();
                    }
                    if let Some(on) = feed_ask(&t, "head") {
                        dash = on;
                        hub.head.want(id, on);
                        let s = tracker.borrow_and_update().clone();
                        if on { tx.send(send(json!({ "t": "tracker", "block": s["block"], "apps": s["apps"], "game": s["game"] }))).await.map_err(|_| ())?; }   // the answer tells the overlay this Link can
                        let last = hub.head.last.lock().unwrap().clone();
                        if let (true, Some(m)) = (on, last) { tx.send(send(m)).await.map_err(|_| ())?; }
                    }
                    if let Some(on) = feed_ask(&t, "condition") {
                        meter = on;
                        let c = condition.borrow_and_update().clone();
                        if on { tx.send(send(c.message())).await.map_err(|_| ())?; }
                    }
                }
                Some(Ok(Message::Ping(p))) => tx.send(Message::Pong(p)).await.map_err(|_| ())?,
                Some(Ok(Message::Close(_))) | None | Some(Err(_)) => return Ok(()),
                _ => {}
            },
            r = status.changed() => {
                r.map_err(|_| ())?;
                let s = *status.borrow_and_update();
                tx.send(send(json!({ "t": "status", "s": s.code() }))).await.map_err(|_| ())?;
            }
            r = seat.changed() => {
                r.map_err(|_| ())?;
                let st = seat.borrow_and_update().clone();
                if let Some(st) = st { tx.send(send(st.message())).await.map_err(|_| ())?; }
            }
            r = quantum.changed() => {
                r.map_err(|_| ())?;
                let q = quantum.borrow_and_update().clone();
                if travel { tx.send(send(q.message())).await.map_err(|_| ())?; }
            }
            r = motion.changed() => {
                r.map_err(|_| ())?;
                let m = motion.borrow_and_update().clone();
                if wall { tx.send(send(m.message())).await.map_err(|_| ())?; }
            }
            r = condition.changed() => {
                r.map_err(|_| ())?;
                let c = condition.borrow_and_update().clone();
                if meter { tx.send(send(c.message())).await.map_err(|_| ())?; }
            }
            r = pads.changed() => {
                r.map_err(|_| ())?;
                pads.borrow_and_update();
                if behind { tx.send(send(hub.mobiglas.pads_message())).await.map_err(|_| ())?; }
            }
            r = mobiglas.changed() => {
                r.map_err(|_| ())?;
                let s = *mobiglas.borrow_and_update();
                if behind { tx.send(send(s.message())).await.map_err(|_| ())?; }
            }
            r = tracker.changed() => {
                r.map_err(|_| ())?;
                let s = tracker.borrow_and_update().clone();
                if dash && !s.is_null() { tx.send(send(s)).await.map_err(|_| ())?; }
            }
            a = heads.recv() => {
                if let (Ok(a), true) = (a, dash) { tx.send(send(a)).await.map_err(|_| ())?; }
            }
            k = keys.recv() => {
                if let (Ok(a), true) = (k, keys_ok) { tx.send(send(json!({ "t": "key", "a": a }))).await.map_err(|_| ())?; }
            }
            m = moves.recv() => {
                if let (Ok((x, y)), true) = (m, mouse) { tx.send(send(json!({ "t": "mm", "x": x, "y": y }))).await.map_err(|_| ())?; }
            }
            k = states.recv() => {
                if let Ok((c, d)) = k { if c == crate::keys::FRONT { if !mine.is_empty() { tx.send(send(json!({ "t": "front", "on": d }))).await.map_err(|_| ())?; } } else if mine.contains(&c) { tx.send(send(json!({ "t": "kd", "c": c, "d": d }))).await.map_err(|_| ())?; } }
            }
        }
    }
}

/// The keycap widgets' keys from a "watch" message: known codes only, each once, at most [`crate::keys::MAX_WATCH`].
pub fn watch_list(v: &Value) -> Vec<(String, u16)> {
    let mut out: Vec<(String, u16)> = Vec::new();
    for c in v.get("codes").and_then(Value::as_array).into_iter().flatten().filter_map(Value::as_str) {
        if out.len() >= crate::keys::MAX_WATCH {
            break;
        }
        if let Some(vk) = crate::keys::display_vk_of(c) {
            if !out.iter().any(|(k, _)| k == c) {
                out.push((c.to_owned(), vk));
            }
        }
    }
    out
}

/// Whether this message starts or stops a feed that is off until the overlay asks: "mouse", "quantum", "motion", "condition", "mobiglas" or "head".
fn feed_ask(text: &str, feed: &str) -> Option<bool> {
    let v: Value = serde_json::from_str(text).ok()?;
    (v.get("t")?.as_str()? == feed).then(|| v.get("on").and_then(Value::as_bool)).flatten()
}

/// One message from the overlay. False means the overlay asked to stop.
fn read(hub: &Hub, text: &str, id: u64, keys_ok: bool, mine: &mut Vec<String>) -> bool {
    let Ok(v) = serde_json::from_str::<Value>(text) else { return true };
    match v.get("t").and_then(Value::as_str) {
        Some("keys" | "watch") if !keys_ok => true,   // this page may be a website: no key is watched for it
        Some("keys") => {
            let mut list = Vec::new();
            if let Some(map) = v.get("keys").and_then(Value::as_object) {
                for a in ACTIONS {
                    if let Some(code) = map.get(a).and_then(Value::as_str) {
                        if crate::keys::vk_of(code).is_some() {
                            list.push((a.to_owned(), code.to_owned()));
                        }
                    }
                }
            }
            *hub.keys.lock().unwrap() = list;
            true
        }
        Some("watch") => {
            let list = watch_list(&v);
            *mine = list.iter().map(|(c, _)| c.clone()).collect();
            hub.set_watch(id, list);
            true
        }
        Some("stop") => false,
        _ => true,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn watch_lists_keep_known_keys_once_and_cap_the_count() {
        let v: Value = serde_json::from_str(r#"{"t":"watch","codes":["KeyW","KeyW","Space","MouseLeft","Nope",3]}"#).unwrap();
        let got: Vec<String> = watch_list(&v).into_iter().map(|(c, _)| c).collect();
        assert_eq!(got, ["KeyW", "Space", "MouseLeft"]);
        let many: Vec<String> = (0..60).map(|i| format!("\"F{}\"", 1 + i % 24)).chain((0..26).map(|i| format!("\"Key{}\"", (b'A' + i) as char))).collect();
        let v: Value = serde_json::from_str(&format!(r#"{{"codes":[{}]}}"#, many.join(","))).unwrap();
        assert_eq!(watch_list(&v).len(), crate::keys::MAX_WATCH);
    }
    #[test]
    fn only_file_pages_are_let_in() {
        assert!(origin_ok(None));
        assert!(origin_ok(Some("null")));
        assert!(origin_ok(Some("file://")));
        assert!(origin_ok(Some("http://absolute")));
        assert!(!origin_ok(Some("http://absolute.example.com")));
        assert!(!origin_ok(Some("https://example.com")));
        assert!(!origin_ok(Some("http://localhost:8080")));
        assert!(!origin_ok(Some("chrome-extension://abc")));
    }
    #[test]
    fn a_null_origin_needs_the_key() {
        let k = "abc123".to_string();
        assert!(!admits(Some("null"), None, Some(&k)));
        assert!(!admits(Some("null"), Some("key="), Some(&k)));
        assert!(!admits(Some("null"), Some("key=abc124"), Some(&k)));
        assert!(!admits(Some("null"), Some("key="), None), "no key made: no such page");
        assert!(admits(Some("null"), Some("key=abc123"), Some(&k)));
        assert!(!admits(Some("https://example.com"), Some("key=abc123"), Some(&k)));
        assert!(admits(Some("http://absolute"), None, None));
        assert!(admits(None, None, None));
    }
    #[test]
    fn a_page_that_may_be_a_website_gets_no_keys() {
        assert!(keys_ok(None));
        assert!(keys_ok(Some("http://absolute")));   // OBS, Local file ticked
        assert!(keys_ok(Some("file://")));
        assert!(!keys_ok(Some("null")));
        assert!(!keys_ok(Some(" NULL/ ")));
        assert!(!keys_ok(Some("https://example.com")));
    }
}
