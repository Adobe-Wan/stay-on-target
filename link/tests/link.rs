//! The whole link against StarDeck's mock game (sc-telemetry-mock) and a WebSocket client standing in for the overlay.
//! Not verified here: the real game, Windows, the tray, OBS.

use std::sync::Arc;
use std::time::Duration;

use futures_util::{SinkExt, StreamExt};
use sc_telemetry_client::Passphrase;
use sc_telemetry_mock::MockServer;
use sc_telemetry_proto::v1::*;
use serde_json::Value;
use stay_on_target_link::{bindings, run_game, server, view, Hub, Lookup, Status};
use tokio_tungstenite::tungstenite::client::IntoClientRequest;
use tokio_tungstenite::tungstenite::Message;

fn seated(cls: &str, name: &str) -> TelemetryStreamResponse {
    let mut st = ActorState { player_name: "SomePilot".into(), ..ActorState::default() };
    st.set_locomotion(ActorLocomotionState::Seated);
    st.set_crew_role(ActorCrewRole::Pilot);
    let mut v = VehicleState { class_name: cls.into(), name: name.into(), manufacturer: "Aegis Dynamics".into(), ..VehicleState::default() };
    v.set_type(VehicleType::Spaceship);
    let mut g = GameFrame::default();
    g.set_state(GameState::InGame);
    TelemetryStreamResponse { game: Some(g), actor: Some(ActorFrame { state: Some(st), ..ActorFrame::default() }), vehicle: Some(VehicleFrame { state: Some(v) }), ..Default::default() }
}
fn on_foot() -> TelemetryStreamResponse {
    let mut st = ActorState::default();
    st.set_locomotion(ActorLocomotionState::OnFoot);
    let mut g = GameFrame::default();
    g.set_state(GameState::InGame);
    TelemetryStreamResponse { game: Some(g), actor: Some(ActorFrame { state: Some(st), ..ActorFrame::default() }), ..Default::default() }
}

async fn start(game: &MockServer, pass: &'static str) -> (Arc<Hub>, u16) {
    let hub = Hub::new(&game.addr().to_string());
    let listeners = server::bind(0).await.unwrap();
    let port = listeners[0].local_addr().unwrap().port();
    let lookup: Lookup = Arc::new(move || Passphrase::parse(pass).unwrap());
    tokio::spawn(server::serve(hub.clone(), listeners));
    tokio::spawn(run_game(hub.clone(), lookup));
    (hub, port)
}

async fn next(ws: &mut (impl StreamExt<Item = Result<Message, tokio_tungstenite::tungstenite::Error>> + Unpin)) -> Value {
    loop {
        match tokio::time::timeout(Duration::from_secs(5), ws.next()).await.expect("a message within 5 s") {
            Some(Ok(Message::Text(t))) => return serde_json::from_str(&t).unwrap(),
            Some(Ok(_)) => continue,
            other => panic!("socket ended: {other:?}"),
        }
    }
}

#[tokio::test]
async fn reads_the_game_only_while_an_overlay_listens_and_sends_only_changes() {
    // 40 frames of the same Gladius (2 s at 20 Hz), then on foot, repeated until the client leaves.
    let mut frames: Vec<_> = (0..40).map(|_| seated("AEGS_Gladius", "Aegis Gladius")).collect();
    frames.push(on_foot());
    let game = MockServer::builder().frames(frames).interval(Duration::from_millis(50)).passphrase("mock").start().await;
    let (hub, port) = start(&game, "mock").await;

    tokio::time::sleep(Duration::from_millis(600)).await;
    assert_eq!(game.counters().stream_opens, 0, "no overlay: the game is not read");
    assert_eq!(*hub.status.borrow(), Status::Idle);

    let (mut ws, _) = tokio_tungstenite::connect_async(format!("ws://127.0.0.1:{port}")).await.unwrap();
    let hello = next(&mut ws).await;
    assert_eq!((hello["t"].as_str(), hello["v"].as_u64()), (Some("hello"), Some(1)));
    let mut got = Vec::new();
    let deadline = tokio::time::Instant::now() + Duration::from_secs(5);
    while tokio::time::Instant::now() < deadline {
        let m = next(&mut ws).await;
        let seat_state = m["state"].as_str().map(str::to_owned);
        got.push(m);
        if seat_state.as_deref() == Some("foot") { break; }
    }
    let seats: Vec<&Value> = got.iter().filter(|m| m["t"] == "seat").collect();
    assert_eq!(seats.len(), 2, "one message per change, not one per frame: {got:?}");
    assert_eq!(seats[0]["cls"], "AEGS_Gladius");
    assert_eq!(seats[0]["role"], "pilot");
    assert_eq!(seats[1]["state"], "foot");
    assert!(got.iter().any(|m| m["t"] == "status" && m["s"] == "connected"));
    assert!(!got.iter().any(|m| m.to_string().contains("SomePilot")), "the handle never leaves the helper");
    let opens = game.counters().stream_opens;
    assert_eq!(opens, 1);
    assert_eq!(game.counters().list_actions_calls.len(), 0, "TelemetryStream only: never the Actions service");

    // Keys the overlay binds are kept; the overlay leaving stops the game connection.
    ws.send(Message::Text(r#"{"t":"keys","keys":{"show":"Insert","load":"","pause":"Bogus"}}"#.into())).await.unwrap();
    tokio::time::sleep(Duration::from_millis(200)).await;
    assert_eq!(*hub.keys.lock().unwrap(), vec![("show".to_owned(), "Insert".to_owned())]);
    ws.close(None).await.unwrap();
    tokio::time::timeout(Duration::from_secs(3), async { while *hub.status.borrow() != Status::Idle { tokio::time::sleep(Duration::from_millis(50)).await; } }).await.expect("idle after the overlay leaves");
}

// Quantum travel is told only to an overlay that asks (its switch is on), as changes, and without the destination's name.
#[tokio::test]
async fn quantum_travel_goes_to_the_overlay_that_asked() {
    let at = |state, cal, eta| {
        let mut f = seated("AEGS_Gladius", "Aegis Gladius");
        let mut q = VehicleQuantumTravel { calibration_ratio: cal, eta_seconds: eta, ..VehicleQuantumTravel::default() };
        q.destination = Some(LocationName { id: "Yela_Record".into(), display_name: "Yela".into() });
        q.set_state(state);
        f.vehicle.as_mut().unwrap().state.as_mut().unwrap().quantum_travel = Some(q);
        f
    };
    use QuantumTravelState as Q;
    let frames = [vec![at(Q::Idle, 0.0, None); 10], vec![at(Q::Idle, 0.25, None); 10], vec![at(Q::Aligning, 0.5, None); 10], vec![at(Q::Traveling, 1.0, Some(8.6)); 10]].concat();
    let game = MockServer::builder().frames(frames).interval(Duration::from_millis(50)).passphrase("mock").start().await;
    let (_hub, port) = start(&game, "mock").await;
    let (mut asked, _) = tokio_tungstenite::connect_async(format!("ws://127.0.0.1:{port}")).await.unwrap();
    let (mut silent, _) = tokio_tungstenite::connect_async(format!("ws://127.0.0.1:{port}")).await.unwrap();
    asked.send(Message::Text(r#"{"t":"quantum","on":true}"#.into())).await.unwrap();
    let mut got = Vec::new();
    while got.last().is_none_or(|m: &Value| m["s"] != "travel") {
        let m = next(&mut asked).await;
        assert!(!m.to_string().contains("Yela"), "the destination's name stays in Link: {m}");
        if m["t"] == "quantum" { got.push(m); }
    }
    let told: Vec<_> = got.iter().map(|m| (m["s"].as_str().unwrap(), m["cal"].as_f64().unwrap(), m["eta"].as_u64(), m["kind"].as_str().unwrap())).collect();
    assert_eq!(told[told.len() - 2..], [("align", 0.5, None, "world"), ("travel", 1.0, Some(9), "world")], "one message per change: {told:?}");
    assert!(told.contains(&("align", 0.25, None, "world")), "calibrating counts before the pilot commits: {told:?}");
    assert!(told.len() <= 4, "{told:?}");
    while let Ok(Some(Ok(m))) = tokio::time::timeout(Duration::from_millis(300), silent.next()).await {
        assert!(!m.to_string().contains("quantum"), "this overlay never asked: {m}");
    }
}

// Speed and Gs are told only to an overlay that asks (the Speed Wall switch is on), and only while the pilot flies.
#[tokio::test]
async fn speed_and_gs_go_to_the_overlay_that_asked() {
    let at = |speed: f32, g: f32| {
        let mut f = seated("AEGS_Gladius", "Aegis Gladius");
        let instruments = VehicleFlightInstruments { speed, g_meter: Some(Gauge { current: g, ..Gauge::default() }), ..VehicleFlightInstruments::default() };
        f.vehicle.as_mut().unwrap().state.as_mut().unwrap().flight = Some(VehicleFlight { instruments: Some(instruments), ..VehicleFlight::default() });
        f
    };
    let frames = [vec![at(100.0, 14.0); 10], vec![at(400.0, 3.0); 10], vec![at(410.0, 0.8); 10]].concat();
    let game = MockServer::builder().frames(frames).interval(Duration::from_millis(50)).passphrase("mock").start().await;
    let (_hub, port) = start(&game, "mock").await;
    let (mut asked, _) = tokio_tungstenite::connect_async(format!("ws://127.0.0.1:{port}")).await.unwrap();
    let (mut silent, _) = tokio_tungstenite::connect_async(format!("ws://127.0.0.1:{port}")).await.unwrap();
    asked.send(Message::Text(r#"{"t":"motion","on":true}"#.into())).await.unwrap();
    let mut got = Vec::new();
    while got.last().is_none_or(|m: &Value| m["g"] != 0.8) {
        let m = next(&mut asked).await;
        if m["t"] == "motion" { got.push(m); }
    }
    assert!(got.contains(&serde_json::json!({ "t": "motion", "fly": true, "v": 400.0, "g": 3.0, "boost": false, "mode": "", "coupled": null })), "{got:?}");
    assert!(got.len() <= 4, "one message per change: {got:?}");
    while let Ok(Some(Ok(m))) = tokio::time::timeout(Duration::from_millis(300), silent.next()).await {
        assert!(!m.to_string().contains("motion"), "this overlay never asked: {m}");
    }
}

// Shield and hull go only to an overlay that asks (its Hull and Shield switch is on), as changes, and empty once the pilot leaves the ship.
#[tokio::test]
async fn shield_and_hull_go_to_the_overlay_that_asked() {
    let at = |level: f32, faces: &[f32], health| {
        let mut f = seated("AEGS_Gladius", "Aegis Gladius");
        let v = f.vehicle.as_mut().unwrap().state.as_mut().unwrap();
        v.shields = Some(VehicleShields { level, faces: faces.to_vec(), ..VehicleShields::default() });
        v.health = Some(health);
        f
    };
    let frames = [vec![at(1.0, &[1.0], 1.0); 10], vec![at(0.4, &[0.4], 1.0); 10], vec![at(0.0, &[0.0], 0.731); 10], vec![on_foot(); 10]].concat();
    let game = MockServer::builder().frames(frames).interval(Duration::from_millis(50)).passphrase("mock").start().await;
    let (_hub, port) = start(&game, "mock").await;
    let (mut asked, _) = tokio_tungstenite::connect_async(format!("ws://127.0.0.1:{port}")).await.unwrap();
    let (mut silent, _) = tokio_tungstenite::connect_async(format!("ws://127.0.0.1:{port}")).await.unwrap();
    asked.send(Message::Text(r#"{"t":"condition","on":true}"#.into())).await.unwrap();
    let mut told: Vec<(Option<f64>, usize, Option<f64>)> = Vec::new();
    while !told.contains(&(Some(0.0), 1, Some(0.73))) || told.last() != Some(&(None, 0, None)) {
        let m = next(&mut asked).await;
        if m["t"] == "condition" { told.push((m["shield"].as_f64(), m["faces"].as_array().unwrap().len(), m["health"].as_f64())); }
    }
    let end = told.len();
    assert_eq!(told[end - 4..], [(Some(1.0), 1, Some(1.0)), (Some(0.4), 1, Some(1.0)), (Some(0.0), 1, Some(0.73)), (None, 0, None)], "one message per change: {told:?}");
    while let Ok(Some(Ok(m))) = tokio::time::timeout(Duration::from_millis(300), silent.next()).await {
        assert!(!m.to_string().contains("condition"), "this overlay never asked: {m}");
        if m.to_string().contains("foot") { break; }
    }
    // Switched off again, it hears no more.
    asked.send(Message::Text(r#"{"t":"condition","on":false}"#.into())).await.unwrap();
    tokio::time::sleep(Duration::from_millis(300)).await;
    while tokio::time::timeout(Duration::from_millis(1), asked.next()).await.is_ok() {}
    let later = tokio::time::timeout(Duration::from_millis(1500), async { loop { if next(&mut asked).await["t"] == "condition" { return; } } }).await;
    assert!(later.is_err(), "it asked to stop");
}

#[tokio::test]
async fn the_mobiglas_is_looked_for_only_for_the_overlay_that_asked() {
    use stay_on_target_link::mobiglas::Seen;
    let game = MockServer::builder().frames(vec![on_foot()]).passphrase("mock").start().await;
    let (hub, port) = start(&game, "mock").await;
    let url = format!("ws://127.0.0.1:{port}");
    let (mut asked, _) = tokio_tungstenite::connect_async(&url).await.unwrap();
    let (mut other, _) = tokio_tungstenite::connect_async(&url).await.unwrap();
    assert!(!hub.mobiglas.wanted(), "nobody asked: the screen isn't looked at");
    asked.send(Message::Text(r#"{"t":"mobiglas","on":true}"#.into())).await.unwrap();
    let mut told = Vec::new();
    while told.len() < 3 {
        let m = next(&mut asked).await;
        if m["t"] == "mobiglas" && m.get("s").is_none() {
            assert_eq!(m["pads"], serde_json::json!([]));
        } else if m["t"] == "mobiglas" {
            assert!(hub.mobiglas.wanted());
            told.push(m["s"].as_str().unwrap().to_owned());
            hub.mobiglas.seen.send_replace(if told.len() == 1 { Seen::Open } else { Seen::Closed });
        }
    }
    assert_eq!(told, ["looking", "open", "closed"]);
    let heard = tokio::time::timeout(Duration::from_millis(500), async { loop { if next(&mut other).await["t"] == "mobiglas" { return; } } }).await;
    assert!(heard.is_err(), "the other overlay never asked");
    drop(asked);
    for _ in 0..50 {
        if !hub.mobiglas.wanted() { return; }
        tokio::time::sleep(Duration::from_millis(20)).await;
    }
    panic!("still looking after the overlay left");
}

#[tokio::test]
async fn the_head_is_read_only_for_the_overlay_that_asked() {
    use stay_on_target_link::{head, tracker};
    let game = MockServer::builder().frames(vec![on_foot()]).passphrase("mock").start().await;
    let (hub, port) = start(&game, "mock").await;
    let url = format!("ws://127.0.0.1:{port}");
    let (mut asked, _) = tokio_tungstenite::connect_async(&url).await.unwrap();
    let (mut other, _) = tokio_tungstenite::connect_async(&url).await.unwrap();
    assert!(!hub.head.wanted());
    asked.send(Message::Text(r#"{"t":"head","on":true}"#.into())).await.unwrap();
    let first = loop { let m = next(&mut asked).await; if m["t"] == "tracker" { break m; } };
    assert!(first["block"].is_null(), "answered at once, before anything was looked for: {first}");
    assert!(hub.head.wanted());
    hub.head.state.send_replace(tracker::message("still", &["opentrack"], None));
    hub.head.say(head::message(Some(&[(8.0, [1.0, 2.0, 0.0])]), true));
    let (mut angles, mut state) = (false, false);
    while !(angles && state) {
        let m = next(&mut asked).await;
        angles |= m["t"] == "head" && m["a"] == serde_json::json!([[8.0, 1.0, 2.0, 0.0]]) && m["f"] == true;
        state |= m["t"] == "tracker" && m["block"] == "still";
    }
    let heard = tokio::time::timeout(Duration::from_millis(300), async { loop { let m = next(&mut other).await; if m["t"] == "head" || m["t"] == "tracker" { return; } } }).await;
    assert!(heard.is_err(), "the other overlay never asked");
    // One that asks later hears where the head is at once, though it is held still.
    other.send(Message::Text(r#"{"t":"head","on":true}"#.into())).await.unwrap();
    loop { let m = next(&mut other).await; if m["t"] == "head" { assert_eq!(m["a"][0][1], 1.0); break; } }
    drop(other);
    drop(asked);
    for _ in 0..50 {
        if !hub.head.wanted() { return; }
        tokio::time::sleep(Duration::from_millis(20)).await;
    }
    panic!("still reading after the overlay left");
}

#[tokio::test]
async fn a_website_is_refused() {
    let game = MockServer::builder().passphrase("mock").start().await;
    let (hub, port) = start(&game, "mock").await;
    let mut req = format!("ws://127.0.0.1:{port}").into_client_request().unwrap();
    req.headers_mut().insert("Origin", "https://example.com".parse().unwrap());
    assert!(tokio_tungstenite::connect_async(req).await.is_err());
    // A sandboxed frame on any website says "null", as the pilot's own page opened in a browser does. Only the page knows
    // the key, on both connections.
    hub.page_key.set("0123456789abcdef0123456789abcdef".into()).unwrap();
    let null = |path: &'static str| async move {
        let mut req = format!("ws://127.0.0.1:{port}{path}").into_client_request().unwrap();
        req.headers_mut().insert("Origin", "null".parse().unwrap());
        tokio_tungstenite::connect_async(req).await.is_ok()
    };
    assert!(!null("").await);
    assert!(!null("/bindings").await);
    assert!(!null("/?key=00000000000000000000000000000000").await);
    assert!(null("/?key=0123456789abcdef0123456789abcdef").await);
    assert!(null("/bindings?key=0123456789abcdef0123456789abcdef").await);
}

#[tokio::test]
async fn a_wrong_passphrase_says_so() {
    let game = MockServer::builder().frames(vec![on_foot()]).passphrase("right").start().await;
    let (hub, port) = start(&game, "wrong").await;
    let (mut ws, _) = tokio_tungstenite::connect_async(format!("ws://127.0.0.1:{port}")).await.unwrap();
    let _hello = next(&mut ws).await;
    loop {
        let m = next(&mut ws).await;
        if m["t"] == "status" && m["s"] == "passphrase" { break; }
    }
    assert_eq!(*hub.status.borrow(), Status::Passphrase);
}

// Nobody can paste a passphrase (AdobeWan, 2026-12-31), so turning Game Telemetry on in the game must be enough by itself.
#[tokio::test]
async fn a_passphrase_the_game_saves_later_connects_by_itself() {
    let game = MockServer::builder().frames(vec![on_foot(); 400]).interval(Duration::from_millis(20)).passphrase("mock").start().await;
    let hub = Hub::new(&game.addr().to_string());
    let saved = Arc::new(std::sync::atomic::AtomicBool::new(false));
    let s = saved.clone();
    let lookup: Lookup = Arc::new(move || s.load(std::sync::atomic::Ordering::SeqCst).then(|| Passphrase::parse("mock").unwrap()).flatten());
    tokio::spawn(run_game(hub.clone(), lookup));
    let mut status = hub.status.subscribe();
    hub.clients.send_modify(|n| *n += 1);
    let limit = Duration::from_secs(15);
    tokio::time::timeout(limit, status.wait_for(|s| *s == Status::Passphrase)).await.expect("says it has none").unwrap();
    saved.store(true, std::sync::atomic::Ordering::SeqCst);
    tokio::time::timeout(limit, status.wait_for(|s| *s == Status::Connected)).await.expect("connects by itself").unwrap();
}

#[tokio::test]
async fn no_game_running_is_waiting() {
    let hub = Hub::new("127.0.0.1:9");   // nothing listens there
    let listeners = server::bind(0).await.unwrap();
    let port = listeners[0].local_addr().unwrap().port();
    tokio::spawn(server::serve(hub.clone(), listeners));
    tokio::spawn(run_game(hub.clone(), Arc::new(|| Passphrase::parse("x").unwrap())));
    let (mut ws, _) = tokio_tungstenite::connect_async(format!("ws://127.0.0.1:{port}")).await.unwrap();
    let _hello = next(&mut ws).await;
    loop {
        let m = next(&mut ws).await;
        if m["t"] == "status" && m["s"] == "waiting" && *hub.status.borrow() == Status::Waiting { break; }
    }
}

// The keycap widgets' keys (AdobeWan, 2026-12-21): only the keys the overlay asks for, up / down changes only, with
// or without the game, and nothing once the overlay leaves.
static W_DOWN: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
#[tokio::test]
async fn watched_keys_go_to_the_overlay_as_changes_only() {
    use std::sync::atomic::Ordering;
    let hub = Hub::new("127.0.0.1:9");   // no game: keys don't need it
    let listeners = server::bind(0).await.unwrap();
    let port = listeners[0].local_addr().unwrap().port();
    tokio::spawn(server::serve(hub.clone(), listeners));
    // W follows W_DOWN; S, Space and every other key are always held, to prove only the watched list is reported.
    tokio::spawn(stay_on_target_link::keys::watch_display(hub.clone(), |vk| if vk == b'W' as u16 { W_DOWN.load(Ordering::Relaxed) } else { vk != 0x20 }, || true));
    let (mut ws, _) = tokio_tungstenite::connect_async(format!("ws://127.0.0.1:{port}")).await.unwrap();
    let _hello = next(&mut ws).await;
    ws.send(Message::Text(r#"{"t":"watch","codes":["KeyW","Space","Bogus"]}"#.into())).await.unwrap();
    tokio::time::sleep(Duration::from_millis(150)).await;
    W_DOWN.store(true, Ordering::Relaxed);
    let mut kd = Vec::new();
    let mut front = false;
    while kd.is_empty() {
        let m = next(&mut ws).await;
        front |= m["t"] == "front" && m["on"] == true;
        if m["t"] == "kd" { kd.push(m); }
    }
    assert_eq!((kd[0]["c"].as_str(), kd[0]["d"].as_bool()), (Some("KeyW"), Some(true)));
    assert!(front, "an overlay that watches keys hears that the game is in front");
    W_DOWN.store(false, Ordering::Relaxed);
    loop {
        let m = next(&mut ws).await;
        if m["t"] == "kd" { assert_eq!((m["c"].as_str(), m["d"].as_bool()), (Some("KeyW"), Some(false))); break; }
    }
    assert_eq!(hub.watched().len(), 2);
    ws.close(None).await.unwrap();
    tokio::time::timeout(Duration::from_secs(3), async { while !hub.watched().is_empty() { tokio::time::sleep(Duration::from_millis(50)).await; } }).await.expect("nothing watched after the overlay leaves");
}

/// A made-up controls file: two sticks, roll moved to the left one.
fn controls(roll: &str) -> String {
    format!(r#"<ActionMaps><ActionProfiles profileName="default">
        <options type="joystick" instance="1" Product="Right Stick  {{40C83344-0000-0000-0000-504944564944}}"/>
        <options type="joystick" instance="2" Product="Left Stick  {{02013344-0000-0000-0000-504944564944}}"/>
        <actionmap name="spaceship_movement"><action name="v_roll"><rebind input="{roll}"/></action></actionmap></ActionProfiles></ActionMaps>"#)
}

#[tokio::test]
async fn bindings_have_their_own_connection_follow_the_file_and_never_start_the_game_reader() {
    let root = std::env::temp_dir().join(format!("sot-link-e2e-{}", std::process::id())).join("LIVE");
    let dir = root.join("USER").join("Client").join("0").join("Profiles").join("default");
    std::fs::create_dir_all(&dir).unwrap();
    std::fs::write(dir.join("actionmaps.xml"), controls("js2_z")).unwrap();
    let game = MockServer::builder().frames(vec![on_foot()]).passphrase("mock").start().await;
    let (hub, port) = start(&game, "mock").await;
    let r = root.clone();
    tokio::spawn(bindings::run(hub.clone(), bindings::Watcher::new(move || vec![r.clone()])));

    let (mut ws, _) = tokio_tungstenite::connect_async(format!("ws://127.0.0.1:{port}/bindings")).await.unwrap();
    assert_eq!(next(&mut ws).await["binds"], true);
    let m = next(&mut ws).await;
    assert_eq!((m["t"].as_str(), m["s"].as_str()), (Some("binds"), Some("ok")));
    assert_eq!((m["jobs"]["roll"]["d"].as_str(), m["jobs"]["roll"]["a"].as_u64()), (Some("3344:0201"), Some(2)));
    assert!(m.to_string().len() < 4096, "fits the overlay's message limit");
    std::fs::write(dir.join("actionmaps.xml"), controls("js2_rotz")).unwrap();
    assert_eq!(next(&mut ws).await["jobs"]["roll"]["a"], 5, "a change in the game's controls follows");
    assert_eq!(*hub.status.borrow(), Status::Idle);
    assert_eq!(game.counters().stream_opens, 0, "bindings alone never read the ship or the seat");
    ws.close(None).await.unwrap();
    tokio::time::timeout(Duration::from_secs(3), async { while *hub.binding_clients.borrow() > 0 { tokio::time::sleep(Duration::from_millis(20)).await; } }).await.expect("the file is left alone after the overlay leaves");
    let _ = std::fs::remove_dir_all(root.parent().unwrap());
}

#[tokio::test]
async fn the_field_of_view_has_its_own_connection_and_says_nothing_else_of_its_file() {
    let root = std::env::temp_dir().join(format!("sot-link-view-{}", std::process::id())).join("LIVE");
    let dir = root.join("USER").join("Client").join("0").join("Profiles").join("default");
    std::fs::create_dir_all(&dir).unwrap();
    let options = |fov: &str| std::fs::write(dir.join("attributes.xml"), format!(r#"<Attributes><Attr name="GameTelemetryPassphrase" value="secret words"/>{fov}</Attributes>"#)).unwrap();
    options("");
    let game = MockServer::builder().frames(vec![on_foot()]).passphrase("mock").start().await;
    let (hub, port) = start(&game, "mock").await;
    let r = root.clone();
    tokio::spawn(view::run(hub.clone(), view::Watcher::new(move || vec![r.clone()])));
    let (mut ws, _) = tokio_tungstenite::connect_async(format!("ws://127.0.0.1:{port}/view")).await.unwrap();
    let hello = next(&mut ws).await;
    assert_eq!((hello["view"].as_bool(), hello["binds"].as_bool()), (Some(true), None));
    assert_eq!(next(&mut ws).await, serde_json::json!({ "t": "view", "s": "missing" }));
    options(r#"<Attr name="FOV" value="72.0"/>"#);
    assert_eq!(next(&mut ws).await, serde_json::json!({ "t": "view", "s": "ok", "fov": 72.0 }), "a change in the game follows");
    assert_eq!((hub.status.borrow().clone(), game.counters().stream_opens), (Status::Idle, 0), "it never starts the game reader");
    assert!(hub.bindings.borrow().is_none(), "nor reads the bindings");
    ws.close(None).await.unwrap();
    let _ = std::fs::remove_dir_all(root.parent().unwrap());
}

// Link and In-Game both host the port with spawn_all, so OBS's keycaps light up from either. In-Game left the keycap
// watcher out: it took OBS's "watch" and never answered.
#[tokio::test]
async fn whichever_app_hosts_the_port_obs_gets_its_keycaps_and_hotkeys() {
    let game = MockServer::builder().frames(vec![on_foot()]).passphrase("mock").start().await;
    let hub = Hub::new(&game.addr().to_string());
    let listeners = server::bind(0).await.unwrap();
    let port = listeners[0].local_addr().unwrap().port();
    let t0 = std::time::Instant::now();
    // Space is held; Insert goes down once everything is up.
    stay_on_target_link::spawn_all(&hub, listeners, Arc::new(|| Passphrase::parse("mock").unwrap()), bindings::Watcher::new(Vec::new), view::Watcher::new(Vec::new),
        move |vk| vk == 0x20 || (vk == 0x2D && t0.elapsed() > Duration::from_secs(1)), || true);
    let mut req = format!("ws://127.0.0.1:{port}").into_client_request().unwrap();
    req.headers_mut().insert("Origin", "http://absolute".parse().unwrap());
    let (mut ws, _) = tokio_tungstenite::connect_async(req).await.unwrap();
    ws.send(Message::Text(r#"{"t":"keys","keys":{"show":"Insert"}}"#.into())).await.unwrap();
    ws.send(Message::Text(r#"{"t":"watch","codes":["Space"]}"#.into())).await.unwrap();
    let (mut seat, mut kd, mut key) = (false, false, false);
    while !(seat && kd && key) {
        let m = next(&mut ws).await;
        match m["t"].as_str() {
            Some("seat") => seat = true,
            Some("kd") => { assert_eq!((m["c"].as_str(), m["d"].as_bool()), (Some("Space"), Some(true))); kd = true; }
            Some("key") => { assert_eq!(m["a"], "show"); key = true; }
            _ => {}
        }
    }
}

// The live game never says that its pause menu is open (AdobeWan's recording, 2026-12-30: menu_open stayed false), so the
// overlay stayed on top of it. Esc and Windows' pointer say it instead.
#[tokio::test]
async fn the_pause_menu_is_a_menu_even_when_the_telemetry_says_nothing() {
    use std::sync::atomic::{AtomicBool, Ordering};
    static ESC: AtomicBool = AtomicBool::new(false);
    static POINTER: AtomicBool = AtomicBool::new(false);
    let game = MockServer::builder().frames(vec![on_foot(); 400]).interval(Duration::from_millis(20)).passphrase("mock").start().await;
    let (hub, port) = start(&game, "mock").await;
    tokio::spawn(stay_on_target_link::pause::watch(hub.clone(), |vk| vk == 0x1B && ESC.load(Ordering::Relaxed), || POINTER.load(Ordering::Relaxed), || true));
    let (mut ws, _) = tokio_tungstenite::connect_async(format!("ws://127.0.0.1:{port}")).await.unwrap();
    let mut told = Vec::new();
    while told.len() < 3 {
        let m = next(&mut ws).await;
        if m["t"] != "seat" { continue; }
        told.push(m["state"].as_str().unwrap().to_owned());
        tokio::time::sleep(Duration::from_millis(150)).await;   // Esc is seen up before it goes down
        ESC.store(told.len() == 1, Ordering::Relaxed);
        POINTER.store(told.len() == 1, Ordering::Relaxed);
    }
    assert_eq!(told, ["foot", "menu", "foot"]);
}

// Only while Star Citizen is in front (AdobeWan, 2026-12-28): a key held when another window comes forward is let go, and
// nothing typed there is read.
#[tokio::test]
async fn keys_are_read_only_while_the_game_is_in_front() {
    use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
    static FRONT: AtomicBool = AtomicBool::new(false);
    static READS: AtomicUsize = AtomicUsize::new(0);
    let hub = Hub::new("127.0.0.1:9");
    let mut states = hub.key_states.subscribe();
    let mut hotkeys = hub.key_events.subscribe();
    let held = |_: u16| { READS.fetch_add(1, Ordering::Relaxed); true };
    let front = || FRONT.load(Ordering::Relaxed);
    hub.set_watch(1, vec![("KeyW".into(), b'W' as u16)]);
    *hub.keys.lock().unwrap() = vec![("show".into(), "Insert".into())];
    hub.status.send_replace(Status::Connected);
    tokio::spawn(stay_on_target_link::keys::watch_display(hub.clone(), held, front));
    tokio::spawn(stay_on_target_link::keys::watch(hub.clone(), held, front));
    tokio::time::sleep(Duration::from_millis(200)).await;
    assert_eq!(READS.load(Ordering::Relaxed), 0, "no key's state is even read");
    FRONT.store(true, Ordering::Relaxed);
    // W was down before the game came to the front: the key is told first, then the game, so an overlay can tell it from one
    // pressed in the game. On the way out the game is told first.
    assert_eq!(states.recv().await.unwrap(), ("KeyW".to_string(), true));
    assert_eq!(states.recv().await.unwrap(), (stay_on_target_link::keys::FRONT.to_string(), true));
    FRONT.store(false, Ordering::Relaxed);
    assert_eq!(states.recv().await.unwrap(), (stay_on_target_link::keys::FRONT.to_string(), false));
    assert_eq!(states.recv().await.unwrap(), ("KeyW".to_string(), false));
    tokio::time::sleep(Duration::from_millis(100)).await;
    let reads = READS.load(Ordering::Relaxed);
    tokio::time::sleep(Duration::from_millis(200)).await;
    assert_eq!(READS.load(Ordering::Relaxed), reads);
    assert!(states.try_recv().is_err() && hotkeys.try_recv().is_err());
}

// A sandboxed frame on any website sends Origin: null, as a page opened from a file does, so neither gets keys. OBS
// sends http://absolute and does.
#[tokio::test]
async fn keys_go_to_obs_and_never_to_a_null_origin() {
    let hub = Hub::new("127.0.0.1:9");
    let listeners = server::bind(0).await.unwrap();
    let port = listeners[0].local_addr().unwrap().port();
    hub.page_key.set("k".into()).unwrap();
    tokio::spawn(server::serve(hub.clone(), listeners));
    tokio::spawn(stay_on_target_link::keys::watch_display(hub.clone(), |_| true, || true));   // every key held
    let open = |origin: &'static str| async move {
        let mut req = format!("ws://127.0.0.1:{port}/?key=k").into_client_request().unwrap();
        req.headers_mut().insert("Origin", origin.parse().unwrap());
        let (mut ws, _) = tokio_tungstenite::connect_async(req).await.unwrap();
        ws.send(Message::Text(r#"{"t":"keys","keys":{"show":"Insert"}}"#.into())).await.unwrap();
        ws.send(Message::Text(r#"{"t":"watch","codes":["KeyW"]}"#.into())).await.unwrap();
        ws
    };
    let mut site = open("null").await;
    tokio::time::sleep(Duration::from_millis(300)).await;
    assert!(hub.watched().is_empty(), "no key is read for it");
    assert!(hub.keys.lock().unwrap().is_empty(), "nor a hotkey set");
    let mut obs = open("http://absolute").await;
    while next(&mut obs).await["t"] != "kd" {}
    hub.key_events.send("show".into()).unwrap();
    // OBS's keys are watched now, and still none of them reach the other page.
    while let Ok(Some(Ok(m))) = tokio::time::timeout(Duration::from_millis(400), site.next()).await {
        if let Message::Text(t) = m { assert!(!t.contains("\"kd\"") && !t.contains("\"key\""), "{t}"); }
    }
}

#[tokio::test]
async fn mouse_movement_goes_only_to_an_overlay_that_asks_and_never_to_a_null_origin() {
    let hub = Hub::new("127.0.0.1:1");
    let listeners = server::bind(0).await.unwrap();
    let port = listeners[0].local_addr().unwrap().port();
    hub.page_key.set("k".into()).unwrap();
    tokio::spawn(server::serve(hub.clone(), listeners));
    let open = |origin: &'static str| async move {
        let mut req = format!("ws://127.0.0.1:{port}/?key=k").into_client_request().unwrap();
        req.headers_mut().insert("origin", origin.parse().unwrap());
        let mut ws = tokio_tungstenite::connect_async(req).await.unwrap().0;
        assert_eq!(next(&mut ws).await["t"], "hello");
        assert_eq!(next(&mut ws).await["t"], "status");
        ws
    };
    let ask = || Message::Text(r#"{"t":"mouse","on":true}"#.into());
    let mut web = open("null").await;   // may be a website
    web.send(ask()).await.unwrap();
    let mut quiet = open("http://absolute").await;   // never asks
    let mut obs = open("http://absolute").await;
    assert!(!hub.mouse.wanted());
    obs.send(ask()).await.unwrap();
    assert_eq!(next(&mut obs).await, serde_json::json!({ "t": "mouse", "on": true }));
    assert!(hub.mouse.wanted());
    hub.mouse.moves.send((12, -5)).unwrap();
    assert_eq!(next(&mut obs).await, serde_json::json!({ "t": "mm", "x": 12, "y": -5 }));
    for ws in [&mut web, &mut quiet] {
        assert!(tokio::time::timeout(Duration::from_millis(300), ws.next()).await.is_err(), "nothing for an overlay that may not or did not ask");
    }
    obs.close(None).await.unwrap();
    tokio::time::timeout(Duration::from_secs(3), async { while hub.mouse.wanted() { tokio::time::sleep(Duration::from_millis(20)).await; } }).await.expect("reading stops when the overlay leaves");
}
