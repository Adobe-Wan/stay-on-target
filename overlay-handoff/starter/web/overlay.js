// A small example page: every controller's axes and buttons, five keys, and the Star Citizen ship. Replace the widgets
// with your own; keep the parts marked KEEP, which are what makes an overlay cheap and safe beside a game.
"use strict";
const $ = s => document.querySelector(s);
const KEYS = [["KeyW", "W"], ["KeyA", "A"], ["KeyS", "S"], ["KeyD", "D"], ["Space", "Space"]];
const PLACES = { controllers: [32, 32], keys: [32, 480], ship: [32, 576] };
const STORE = "overlay-starter.v1";   // rename it once, before your first release, then never again

function load() {
  try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
}
const saved = load();
const state = { places: { ...PLACES, ...saved.places }, telemetry: !!saved.telemetry, edited: !!saved.edited };
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* storage off or full */ }
}

// ---------- places ----------
// KEEP: whole device pixels. Between two pixels, lines and text turn soft, most visibly at 1440p and at 125% scale.
const snap = v => Math.round(v * devicePixelRatio) / devicePixelRatio;
function place() {
  for (const el of document.querySelectorAll(".widget")) {
    const [x, y] = state.places[el.dataset.id];
    el.style.transform = `translate(${snap(x)}px, ${snap(y)}px)`;
  }
}

// ---------- drawing ----------
// KEEP: draw only when something changed, once per screen refresh at most. At rest this page costs nothing.
let queued = false;
function wake() { if (!queued) { queued = true; requestAnimationFrame(draw); } }

const rows = new Map();   // controller slot -> its elements
function padRow(p) {
  const key = `${p.id}|${p.axes.length}`;
  let r = rows.get(p.slot);
  if (r && r.key === key) return r;
  if (r) r.el.remove();
  const el = document.createElement("div");
  el.className = "pad";
  const name = document.createElement("div");
  name.className = "pad__name";
  name.textContent = p.id.replace(/\s*\(.*\)$/, "");   // textContent: a device's name is not your text
  el.append(name);
  const axes = p.axes.map((_, i) => {
    const row = document.createElement("div"), n = document.createElement("span"), track = document.createElement("div");
    const bar = document.createElement("div"), value = document.createElement("span");
    row.className = "axis"; track.className = "axis__track"; bar.className = "axis__bar"; value.className = "axis__value";
    n.textContent = i;
    track.append(bar); row.append(n, track, value); el.append(row);
    return { bar, value };
  });
  const buttons = document.createElement("div");
  buttons.className = "pad__buttons";
  el.append(buttons);
  $("#controllers").append(el);
  r = { key, el, axes, buttons, seq: null };
  rows.set(p.slot, r);
  return r;
}
function draw() {
  queued = false;
  const pads = Overlay.pads();
  for (const [slot, r] of rows) if (!pads.some(p => p.slot === slot)) { r.el.remove(); rows.delete(slot); }
  for (const p of pads) {
    const r = padRow(p);
    if (r.seq === p.seq) continue;   // KEEP: a controller that didn't move isn't drawn again
    r.seq = p.seq;
    p.axes.forEach((v, i) => {
      const part = Math.max(0, Math.min(1, (v + 1) / 2));   // a hat at rest reads above 1
      r.axes[i].bar.style.transform = `scaleX(${part})`;
      r.axes[i].value.textContent = `${Math.round(part * 100)}%`;
    });
    const down = p.buttons.flatMap((v, i) => v > 0.12 ? [i + 1] : []);
    r.buttons.textContent = down.length ? `Buttons ${down.join(" ")}` : "";
  }
  if (!Overlay.inApp) wake();   // a browser sends no event when a stick moves, so there the page has to keep looking
}

// ---------- keys ----------
const caps = {};
for (const [code, text] of KEYS) {
  const el = caps[code] = document.createElement("span");
  el.className = "key";
  el.textContent = text;
  $("#keys").append(el);
}
Overlay.on("key", (code, down) => { if (caps[code]) caps[code].classList.toggle("down", down); });
Overlay.watchKeys(KEYS.map(k => k[0]));

// ---------- ship (Star Citizen, off until the player turns it on) ----------
const SAY = { offline: "Looking for telemetry", waiting: "Waiting for Star Citizen", passphrase: "Needs the passphrase (tray menu)",
  locked: "Star Citizen refused for a moment", connected: "Connected", changed: "Telemetry changed: update this app" };
Overlay.on("telemetry", s => { $("#ship").textContent = SAY[s] || s; });
Overlay.on("seat", s => {
  $("#ship").textContent = s.state === "seated" ? s.name || "In a seat" : s.state === "menu" ? "In a menu" : "On foot";
});
function setTelemetry(on) {
  state.telemetry = on;
  $("#telemetry").checked = on;
  $('[data-id="ship"]').hidden = !on;
  if (on) $("#ship").textContent = SAY.offline;
  Overlay.connectTelemetry(on);
}
$("#telemetry").addEventListener("change", e => { setTelemetry(e.target.checked); save(); });

// ---------- editing ----------
Overlay.on("edit", on => {
  document.body.classList.toggle("editing", on);
  $("#editor").hidden = !on;
  if (on) { state.edited = true; $("#hint").hidden = true; save(); }
});
$("#done").addEventListener("click", () => Overlay.setEditing(false));
$("#reset").addEventListener("click", () => { state.places = { ...PLACES }; place(); save(); });
for (const el of document.querySelectorAll(".widget")) {
  el.addEventListener("pointerdown", e => {
    if (!Overlay.editing) return;
    const [x, y] = state.places[el.dataset.id], sx = e.clientX, sy = e.clientY;
    el.setPointerCapture(e.pointerId);
    el.onpointermove = m => {
      state.places[el.dataset.id] = [
        Math.max(0, Math.min(innerWidth - el.offsetWidth, x + m.clientX - sx)),
        Math.max(0, Math.min(innerHeight - el.offsetHeight, y + m.clientY - sy))];
      place();
    };
    el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; save(); };
  });
}
addEventListener("resize", place);   // another monitor or scale

// ---------- start ----------
// KEEP: say how to begin. The window is click-through, so without this a new player can't tell how to use it.
const EDIT_HOTKEY = "Ctrl+Alt+O", HIDE_HOTKEY = "Ctrl+Alt+J";   // same keys as src/config.rs
if (Overlay.inApp) {
  $("#hint").textContent = state.edited ? `${EDIT_HOTKEY} edits your overlay, ${HIDE_HOTKEY} hides it.`
    : `Press ${EDIT_HOTKEY} to set up your overlay. Press it again to give the game back its mouse.`;
  $("#hint").hidden = false;
  if (state.edited) setTimeout(() => { $("#hint").hidden = true; }, 12000);
} else {
  if (!window.obsstudio) document.body.classList.add("preview");
  addEventListener("keydown", e => { if (e.code === "KeyO" && e.ctrlKey && e.altKey) Overlay.setEditing(!Overlay.editing); });
}
place();
setTelemetry(state.telemetry);
Overlay.on("pads", wake);
Overlay.ready();
wake();
