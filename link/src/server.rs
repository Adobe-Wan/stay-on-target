//! The overlay's side: a WebSocket on this PC only (127.0.0.1 and ::1). It refuses pages from websites (an `http:` or
//! `https:` origin other than OBS's local-file `http://absolute`), holds at most a few overlays, takes small messages only, and sends each overlay a message only
//! when the link status or the seat changes.

use std::net::{Ipv4Addr, Ipv6Addr, SocketAddr};
use std::sync::Arc;

use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use tokio::net::{TcpListener, TcpStream};
use tokio_tungstenite::tungstenite::handshake::server::{ErrorResponse, Request, Response};
use tokio_tungstenite::tungstenite::http::StatusCode;
use tokio_tungstenite::tungstenite::protocol::WebSocketConfig;
use tokio_tungstenite::tungstenite::Message;

use crate::{Hub, PROTOCOL, VERSION};

pub const MAX_CLIENTS: usize = 8;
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

async fn client(hub: Arc<Hub>, tcp: TcpStream) {
    if *hub.clients.borrow() >= MAX_CLIENTS {
        return;
    }
    let check = |req: &Request, resp: Response| -> Result<Response, ErrorResponse> {
        let origin = req.headers().get("origin").and_then(|v| v.to_str().ok());
        if origin_ok(origin) {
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
    hub.clients.send_modify(|n| *n += 1);
    let _ = talk(&hub, ws).await;
    hub.clients.send_modify(|n| *n = n.saturating_sub(1));
}

async fn talk(hub: &Hub, ws: tokio_tungstenite::WebSocketStream<TcpStream>) -> Result<(), ()> {
    let (mut tx, mut rx) = ws.split();
    let mut status = hub.status.subscribe();
    let mut seat = hub.seat.subscribe();
    let mut keys = hub.key_events.subscribe();
    let send = |v: Value| Message::Text(v.to_string().into());
    tx.send(send(json!({ "t": "hello", "v": PROTOCOL, "app": "Stay On Target Link", "ver": VERSION }))).await.map_err(|_| ())?;
    let s = *status.borrow_and_update();
    tx.send(send(json!({ "t": "status", "s": s.code() }))).await.map_err(|_| ())?;
    let first = seat.borrow_and_update().clone();
    if let Some(st) = first {
        tx.send(send(st.message())).await.map_err(|_| ())?;
    }
    loop {
        tokio::select! {
            m = rx.next() => match m {
                Some(Ok(Message::Text(t))) => { if !read(hub, &t) { return Ok(()); } }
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
            k = keys.recv() => {
                if let Ok(a) = k { tx.send(send(json!({ "t": "key", "a": a }))).await.map_err(|_| ())?; }
            }
        }
    }
}

/// One message from the overlay. False means the overlay asked to stop.
fn read(hub: &Hub, text: &str) -> bool {
    let Ok(v) = serde_json::from_str::<Value>(text) else { return true };
    match v.get("t").and_then(Value::as_str) {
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
        Some("stop") => false,
        _ => true,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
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
}
