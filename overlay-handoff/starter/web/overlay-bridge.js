// The page's side of the overlay host. Load it before your own script:
//
//   <script src="overlay-bridge.js"></script>
//   <script src="overlay.js"></script>
//
// In the app, the host sends controllers, keys and Edit on or off. In a normal browser or an OBS Browser Source there is
// no host, so the same calls fall back to the browser's own Gamepad API and keyboard, and one page works in all three.
//
//   Overlay.on("edit", on => ...)          the editor should open (true) or close (false)
//   Overlay.on("key", (code, down) => ...) a watched key changed; code is a KeyboardEvent.code (KeyW, Space) or MouseLeft...
//   Overlay.on("pads", () => ...)          a controller moved, arrived or left (in the app only; poll in a browser)
//   Overlay.on("seat", seat => ...)        Star Citizen ship and seat (after connectTelemetry)
//   Overlay.on("telemetry", state => ...)  offline, waiting, passphrase, locked, connected or changed
//   Overlay.watchKeys(["KeyW", "Space"])   the only keys the host reads (64 at most); call again when your layout changes
//   Overlay.setEditing(false)              the page closed (or opened) its editor itself
//   Overlay.pads()                         controllers now: [{ slot, id, standard, axes: [-1..1], buttons: [0..1], seq }]
//   Overlay.connectTelemetry(true)         start listening for the ship and seat; false stops
//   Overlay.ready()                        call once, after your on(...) handlers are in place
"use strict";
(function () {
  const ipc = window.ipc && window.ipc.postMessage ? window.ipc : null;
  const inApp = new URLSearchParams(location.search).has("overlay") && !!ipc;
  const handlers = {};
  let editing = false, watched = new Set(), hostPads = null;

  function say(m) { if (inApp) try { ipc.postMessage(JSON.stringify(m)); } catch (e) { /* the app is closing */ } }
  function emit(name, ...args) { for (const f of handlers[name] || []) f(...args); }
  function browserPads() {
    const list = navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
    return list.filter(p => p && p.connected !== false).map(p => ({
      slot: p.index, id: p.id, standard: p.mapping === "standard", axes: Array.from(p.axes),
      buttons: p.buttons.map(b => b.value), seq: p.timestamp }));
  }

  // Keys the page hears itself: always in a browser; in the app only while the editor is open, when the host stops
  // reading them. Nothing stays lit when the window loses focus or the editor opens or closes.
  const held = new Set();
  function heard(code, down) {
    if ((inApp && !editing) || !watched.has(code) || held.has(code) === down) return;
    if (down) held.add(code); else held.delete(code);
    emit("key", code, down);
  }
  function releaseAll() {
    for (const c of [...held]) { held.delete(c); emit("key", c, false); }
  }
  addEventListener("keydown", e => heard(e.code, true));
  addEventListener("keyup", e => heard(e.code, false));
  addEventListener("blur", releaseAll);

  function changeEditing(on) { releaseAll(); editing = on; emit("edit", on); }

  // Star Citizen ship and seat, from this app's telemetry feature, Stay On Target Link or Stay On Target In-Game,
  // whichever holds the port. This PC only. Call it only after the player has turned it on.
  let ws = null, retry = 1000, timer = 0, wanted = false;
  function connectTelemetry(on = true) {
    wanted = on;
    clearTimeout(timer);
    if (!on) { if (ws) ws.close(); return; }
    if (ws) return;
    ws = new WebSocket("ws://localhost:2943");
    ws.onmessage = e => {
      let m;
      try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.t === "hello") { retry = 1000; if (m.v !== 1) emit("telemetry", "changed"); }
      else if (m.t === "status") emit("telemetry", m.s);
      else if (m.t === "seat") emit("seat", { state: m.state, role: m.role, cls: m.cls, name: m.name, maker: m.maker, type: m.vtype });
    };
    ws.onclose = () => {
      ws = null;
      emit("telemetry", "offline");
      if (!wanted) return;
      timer = setTimeout(connectTelemetry, retry);
      retry = Math.min(retry * 2, 15000);
    };
  }

  window.Overlay = {
    inApp,
    get editing() { return editing; },
    on(name, f) { (handlers[name] = handlers[name] || []).push(f); },
    ready() { say({ t: "ready" }); },
    setEditing(on) {
      on = !!on;
      if (on === editing) return;
      say({ t: "edit", on });   // the host makes its window take the mouse, or click-through again
      changeEditing(on);
    },
    watchKeys(codes) {
      watched = new Set(codes);
      say({ t: "keys", codes: [...watched] });
    },
    pads() { return hostPads || browserPads(); },
    connectTelemetry
  };

  // The names the host calls. Keep them in step with src/lib.rs, src/pads.rs and src/main.rs.
  if (inApp) window.overlayHost = {
    edit(on) { on = !!on; if (on !== editing) changeEditing(on); },
    keys(list) { for (const [code, down] of list) emit("key", code, !!down); },
    pads(list) {
      hostPads = list.map(p => ({ slot: p.i, id: p.id, standard: p.m === "standard", axes: p.a, buttons: p.b, seq: p.n }));
      emit("pads");
    },
    // Tray > Controller Report: what WebView2 itself lists, for the file to show beside the app's own reading.
    report() {
      const own = browserPads();
      say({ t: "report", lines: own.length ? own.map(p => `- ${p.id}: ${p.axes.length} axes, ${p.buttons.length} buttons`) : ["Lists no controllers."] });
    }
  };
})();
