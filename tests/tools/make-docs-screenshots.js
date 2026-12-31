#!/usr/bin/env node
// Retakes the README's and the guide's pictures of the app from StayOnTarget.html in this checkout, with simulated devices.
//
//   node tests/tools/make-docs-screenshots.js              # every picture
//   node tests/tools/make-docs-screenshots.js welcome ships # just some (names are the keys of SHOTS below)
//   CHROMIUM=/path/to/chrome node tests/tools/make-docs-screenshots.js
//
// Pictures go to docs/ and docs/setup/. The browser is 1920 × 1080, the size the layouts are designed on, so the
// toolbar shows its full labels. Widgets are bound to simulated devices, so they read "VPC Alpha Prime R" and similar ids.
//
// Not made here: docs/setup/obs-*.png and .jpg are screenshots of OBS itself (make-obs-screenshots.sh), and
// docs/setup/drag-onto-obs.svg is a drawing.
const fs = require("fs"), path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("@playwright/test");
const gp = require("../fixtures/gamepad");
const { read, click, throwAxis } = require("../golden/support/pilot");

const ROOT = path.resolve(__dirname, "..", "..");
const APP = pathToFileURL(path.join(ROOT, "StayOnTarget.html")).href;
const FAKE_GAMEPAD = path.join(ROOT, "tests", "fixtures", "fake-gamepad.js");
const DOCS = path.join(ROOT, "docs"), SETUP = path.join(DOCS, "setup");
const VERSION = (fs.readFileSync(path.join(ROOT, "StayOnTarget.html"), "utf8").match(/const JOI_VERSION = "([^"]+)"/) || [])[1];
const { DEV, AX } = gp;
// The page's build id, computed the way the page does (see tests/fixtures/app.js), so it opens as a copy the pilot has used before.
const BUILD = (() => {
  const html = fs.readFileSync(path.join(ROOT, "StayOnTarget.html"), "utf8").replace(/\r\n?/g, "\n"), ss = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]),
    t = ss.slice(0, ss.findIndex(x => x.includes("const JOI_BUILD")) + 1).join("\n");
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, "0").slice(0, 6);
})();

// The pilot the setup pictures follow: two identical sticks (HOSAS), strafe on the left, pitch / yaw on the right.
const HOSAS = {
  "Strafe": { type: "stick", x: [0, AX.x, 0, 1], y: [0, AX.y, 0, -1] },
  "Throttle": { type: "throttle", a: [0, 2, -1, 1, "stay"] },
  "Roll": { type: "axis", a: [1, AX.twist, 0, 1] },
  "Pitch / Yaw": { type: "stick", x: [1, AX.x, 0, 1], y: [1, AX.y, 0, -1] }
};

let browser;
async function open({ devices = [DEV.virpil(), DEV.virpil()], query = "?edit", storage = {}, viewport = { width: 1920, height: 1080 }, scale = 1, confirm = true, ingame = false } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: scale });
  await ctx.route(u => !/^(file|data|blob|about):/.test(u.href), r => r.abort());   // the page never goes online; make sure
  const page = await ctx.newPage();
  await page.addInitScript({ path: FAKE_GAMEPAD });
  await page.addInitScript(([devs, storage, confirm, ingame]) => {
    if (ingame) window.ipc = { postMessage() {} };   // what the In-Game app gives the page
    window.__fakeGP.config({ maxSlots: 4, confirm });
    for (const d of devs) window.__fakeGP.plug(d);
    if (!sessionStorage.getItem("__seeded")) { for (const k in storage) localStorage.setItem(k, storage[k]); sessionStorage.setItem("__seeded", "1"); }
  }, [devices, storage, confirm, ingame]);
  await page.goto(APP + query);
  await page.waitForLoadState("load");
  await gp.frames(page, 4);
  return page;
}
// A returning pilot: the tour, tips and the update notice are behind them.
const SEEN = () => ({ "joi.seenVersion": VERSION, "joi.seenBuild": BUILD, "joi.game": "space", "joi.tips": JSON.stringify({ groups: true, tour: true }) });
const settle = async page => { await gp.frames(page, 6); await page.waitForTimeout(300); };
const jpg = (page, name, opts = {}) => page.screenshot({ path: path.join(name.startsWith("setup-") ? SETUP : DOCS, name), type: "jpeg", quality: 86, ...opts });
const png = (page, name, opts = {}) => page.screenshot({ path: path.join(name.startsWith("setup-") ? SETUP : DOCS, name), ...opts });
const clipOf = async (loc, pad = 0) => { const b = await loc.boundingBox(); return { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: b.width + pad * 2, height: b.height + pad * 2 }; };

// A setup screen with some of the page around it, so its words can be read at the width a guide page shows it.
const dialogJpg = async (page, sel, name) => jpg(page, name, { clip: await clipOf(page.locator(sel + " .dialog"), 40) });

// Bind the HOSAS pilot until a dialog with this title shows, and stop there.
async function bindUntil(page, title) {
  const seen = [];
  for (let i = 0; i < 80; i++) {
    await gp.frames(page, 4);
    const s = await read(page);
    if (!s.open) throw new Error("the binding dialog closed before " + title + "; last: " + seen.join(" / "));
    seen.push(s.title);
    if (title.test(s.title)) return s;
    if (/is this the right/i.test(s.title)) {
      await page.waitForFunction(() => { const b = [...document.querySelectorAll("#wiz-body button")].find(b => /Use This/.test(b.innerText)); return b && !b.disabled; }, null, { timeout: 5000 });
      await click(page, "Use This"); continue;
    }
    if (/^found:/i.test(s.title)) { await page.waitForTimeout(100); i--; continue; }   // goes on by itself
    const name = (s.kicker.split("·")[2] || "").trim().toLowerCase();   // the kicker shows in capitals
    const spec = Object.entries(HOSAS).find(([k]) => k.toLowerCase() === name)?.[1];
    if (!spec) { await click(page, "Skip for Now"); continue; }
    const m = /\b(right|left)\b/i.test(s.title) && spec.type === "stick" ? spec.x : spec.type === "stick" ? spec.y : spec.a;
    await gp.play(page, throwAxis(...m), 30);
  }
  throw new Error("never reached " + title);
}

// Set Up by Hand, two joysticks (SEEN has the kind of game answered).
async function toBinding(page) { await page.click("#welcome-hand-go"); await page.click('#welcome-presets [data-sticks="2"]'); await page.click("#welcome-go"); }
// On to Pick Your Ship.
async function toShips(page) { await toBinding(page); await bindUntil(page, /check your controls/i); await click(page, "Next"); await page.waitForSelector("#ships.open"); }

// Everything the browser saved after setup with the Gladius layout (made once, then reused by later pictures).
let gladius = null;
async function gladiusStorage() {
  if (gladius) return gladius;
  const page = await open({ storage: SEEN(), query: "" });
  await toShips(page);
  await page.locator("#ships [data-setup=hand]").click(); await page.locator('#ships-list [data-ship-pick="ship-aegis-gladius"]').first().click();
  await page.locator("#ships button", { hasText: /^Place Layout/ }).first().click();
  await click(page, "Edit My Layout");
  await page.waitForTimeout(800);
  gladius = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => k !== "__seeded").map(k => [k, localStorage.getItem(k)])));
  await page.context().close();
  return gladius;
}
// The Gladius layout in the editor, nothing selected, sticks a little off center.
async function editor(look = null, query = "?edit") {
  const page = await open({ storage: { ...await gladiusStorage(), "joi.gameBinds": JSON.stringify({ offered: true }) }, query });   // the Star Citizen bindings offer is answered
  await settle(page);
  if (look) { await page.evaluate(l => setShipLook(l, { force: true }), look); await settle(page); }
  await page.evaluate(() => { setSelection([]); window.__fakeGP.set(0, { axes: { 0: 0.35, 1: -0.2, 2: 0.3 } }); window.__fakeGP.set(1, { axes: { 0: -0.25, 1: 0.3, 5: 0.2 } }); });
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await settle(page);
  return page;
}
// What the page drew without its background, laid over a cockpit picture.
async function overCockpit(page, shot, cockpit) {
  const bg = "data:image/jpeg;base64," + fs.readFileSync(cockpit).toString("base64");   // a blank page may not load file: pictures
  await page.setContent(`<body style="margin:0;background:#000"><div style="position:relative;width:1920px;height:1080px;overflow:hidden">
    <img src="${bg}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
    <img src="data:image/png;base64,${shot.toString("base64")}" style="position:absolute;inset:0;width:100%;height:100%"></div></body>`);
  await page.waitForTimeout(300);
}
// Overlay mode over a cockpit screenshot: the page is drawn without its background and laid over the picture.
async function overOverlay(page, cockpit, name, { padX = 260, padTop = 200 } = {}) {
  await page.evaluate(() => { if (editing) setEditing(false); });
  await page.evaluate(() => { window.__fakeGP.set(0, { axes: { 0: 0.45, 1: -0.3, 2: 0.4 } }); window.__fakeGP.set(1, { axes: { 0: -0.3, 1: 0.35, 5: 0.25 } }); });
  await settle(page); await page.waitForTimeout(600);
  // Crop around the widgets (with whatever they draw around themselves), down to the bottom of the screen.
  const u = await page.evaluate(() => { const r = profile.widgets.map(w => runtime[w.id].root.getBoundingClientRect()); return { x0: Math.min(...r.map(b => b.left)), x1: Math.max(...r.map(b => b.right)), y0: Math.min(...r.map(b => b.top)) }; });
  const x = Math.max(0, Math.round(u.x0 - padX)), y = Math.max(0, Math.round(u.y0 - padTop)), crop = { x, y, width: Math.min(1920 - x, Math.round(u.x1 - u.x0 + padX * 2)), height: 1056 - y };   // stops above the game's own build line
  const shot = await page.screenshot({ omitBackground: true });
  await overCockpit(page, shot, cockpit);
  await jpg(page, name, { clip: crop });
}
const COCKPIT = path.join(ROOT, "Background Images for Edit Mode", "Ships", "Aegis Gladius.jpg");

// A layout written as a saved profile (the format a pilot's .json uses), opened in overlay mode.
const VP = DEV.virpil().id, RUD = DEV.trudder().id;
async function laidOut(widgets, { rows, gap = 32, scale = 2, themes = {}, query = "?edit", devices = [DEV.virpil(), DEV.virpil(), DEV.trudder()] } = {}) {
  const page = await open({ devices, query, scale, storage: { ...SEEN(), "joi.profile": JSON.stringify({ ver: 2, settings: {}, widgets }) } });
  await settle(page);
  await page.addStyleTag({ content: "#toast{display:none!important}" });   // a close-up has no room for notes
  await page.evaluate(([rows, themes, gap]) => {
    for (const [id, t] of Object.entries(themes)) applyThemeTo([...MFG_THEMES, ...FEATURED_THEMES].find(o => o.id === t), [profile.widgets.find(w => w.id === id)], false);
    // Rows of widgets, left to right, gap px apart, each row bottom-aligned, rows gap px apart.
    let y = 120;
    for (const row of rows) {
      const ws = row.map(id => profile.widgets.find(w => w.id === id)), h = Math.max(...ws.map(w => boxOf(w).h));
      let x = 120;
      for (const w of ws) { const b = boxOf(w); w.x = x; w.y = y + h - b.h; x += b.w + gap; positionWidget(w); }
      y += h + gap;
    }
    setSelection([]); if (editing) setEditing(false);
  }, [rows, themes, gap]);
  await settle(page);
  return page;
}
// The widgets' box on the page, with room around it.
const around = (page, pad = 24) => page.evaluate(pad => {
  const r = profile.widgets.map(w => runtime[w.id].root.getBoundingClientRect());
  const x = Math.min(...r.map(b => b.left)) - pad, y = Math.min(...r.map(b => b.top)) - pad;
  return { x, y, width: Math.max(...r.map(b => b.right)) + pad - x, height: Math.max(...r.map(b => b.bottom)) + pad - y };
}, pad);

const SHOTS = {
  // Start.
  async welcome() {
    const page = await open({ query: "?transparent" });
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await settle(page);
    await dialogJpg(page, "#welcome", "setup-1-welcome.jpg");
  },
  // In-Game's first start: the same Start screen, over the game.
  async ingame() {
    const page = await open({ query: "?ingame&edit", ingame: true });
    await page.evaluate(() => { document.activeElement && document.activeElement.blur(); });
    await settle(page);
    const { x, y, width, height } = await clipOf(page.locator("#welcome .dialog"), 200);
    const shot = await page.screenshot({ omitBackground: true });
    await overCockpit(page, shot, COCKPIT);
    await jpg(page, "setup-ingame.jpg", { clip: { x, y, width, height: Math.min(height, 1080 - y) } });
  },
  // Found: Strafe right, after the first move, the stick still held to the right.
  async check() {
    const page = await open({ storage: SEEN(), query: "" });
    await toBinding(page);
    await gp.frames(page, 6);
    await gp.play(page, [...gp.move(0, 5, gp.ms(250), { [AX.x]: [0, 1] })], 20);
    await page.waitForFunction(() => /^found/i.test((document.querySelector("#wiz-title") || {}).innerText || ""), null, { timeout: 8000 });
    await page.evaluate(() => window.__fakeGP.set(0, { axes: { 0: 0.82 } }));
    await settle(page);
    await dialogJpg(page, "#wizard", "setup-2-check-control.jpg");
  },
  // Check Your Controls, every control moved.
  async review() {
    const page = await open({ storage: SEEN(), query: "" });
    await toBinding(page);
    await bindUntil(page, /check your controls/i);
    await page.evaluate(() => { window.__fakeGP.set(0, { axes: { 0: 0.4, 1: -0.25 } }); window.__fakeGP.set(1, { axes: { 0: -0.2, 1: 0.3, 5: 0.15 } }); });
    await settle(page);
    await dialogJpg(page, "#wizard", "setup-3-check-bindings.jpg");
  },
  // Pick Your Ship, then You're Set as OBS shows it.
  async ships() {
    const page = await open({ storage: SEEN(), query: "?transparent" });
    await toShips(page);
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.waitForTimeout(1500);   // cockpit thumbnails load from Background Images for Edit Mode/Ships
    await page.setViewportSize({ width: 1920, height: 900 }); await settle(page);   // fewer rows of ships: the picture stays short
    await dialogJpg(page, "#ships", "setup-5-ships.jpg");
    await page.setViewportSize({ width: 1920, height: 1080 }); await settle(page);   // a 16:9 screen, which You're Set names
    await page.locator("#ships [data-setup=hand]").click(); await page.locator('#ships-list [data-ship-pick="ship-aegis-gladius"]').first().click();
    await page.locator("#ships button", { hasText: /^Place Layout/ }).first().click();
    await page.waitForTimeout(1200);
    await dialogJpg(page, "#wizard", "setup-4-youre-set.jpg");
  },
  // The editor after Place Layout: Layers on the left, Make It Yours on the right.
  async editor() { const page = await editor(); await jpg(page, "setup-7-editor.jpg"); },
  // Settings, with Ship Detection at the top.
  async settings() {
    const page = await editor();
    await page.click('#toolbar [data-act="settings"]'); await settle(page);
    const sd = page.locator("#panel button.sec-t", { has: page.locator(".name", { hasText: /^Ship Detection$/ }) }).first();
    if (await sd.getAttribute("aria-expanded") === "false") await sd.click();
    await settle(page);
    await png(page, "settings-ship-detection.png", { clip: await clipOf(page.locator("#panel")) });
  },
  // Stay on the Dash and Set Up Your Tracker, in Settings, with Beam picked and no tracker sending yet. In-Game's, so Link isn't a step.
  async tracker() {
    const page = await open({ query: "?ingame", ingame: true, storage: { ...await gladiusStorage(), ...SEEN() }, viewport: { width: 1920, height: 1600 } });
    await page.evaluate(() => { if (!editing) setEditing(true); profile.settings.stayOnDash = true; });
    await settle(page); await page.click('#toolbar [data-act="settings"]'); await settle(page);
    const sec = page.locator("#panel .sec", { has: page.locator("#dash-steps") }).last();
    if (await sec.locator("button.sec-t").first().getAttribute("aria-expanded") === "false") await sec.locator("button.sec-t").first().click();
    await sec.getByRole("button", { name: "Beam", exact: true }).click(); await sec.scrollIntoViewIfNeeded(); await settle(page);
    const line = await page.locator("#dash-status").boundingBox(), at = await sec.boundingBox();
    await png(page, "setup-head-tracking.png", { clip: { x: at.x - 8, y: line.y, width: at.width + 16, height: at.y + at.height - line.y + 8 } });
  },
  // The Group tab, on the ship layout's Roll and Throttle.
  async group() {
    const page = await editor();
    await page.locator("#layers").getByText("Roll and Throttle", { exact: true }).click(); await settle(page);
    await page.locator("#panel").getByText("Group", { exact: true }).first().click(); await settle(page);
    const auto = page.locator('#panel input[aria-label="Auto Layout"]'); if (!await auto.isChecked()) await auto.click({ force: true });
    await settle(page); await page.evaluate(() => document.activeElement?.blur());
    const at = await clipOf(page.locator("#panel")); await png(page, "group-tab.png", { clip: { ...at, height: Math.min(at.height, 720) } });
  },
  // The Theme window.
  async theme() {
    const page = await editor();
    await page.click("#theme-btn"); await settle(page);
    await png(page, "theme-window.png", { clip: await clipOf(page.locator("#theme-win"), 8) });
  },
  // The color picker, opened from a widget's Colors.
  async picker() {
    const page = await editor();
    await page.evaluate(() => { const w = profile.widgets.find(o => o.type === "stick"); setSelection([w.id]); });
    await page.locator("#panel [role=tab], #panel .tabs button", { hasText: "Style" }).first().click(); await settle(page);
    const colors = page.locator("#panel button.sec-t", { has: page.locator(".name", { hasText: /^Color Theme$/ }) }).first();
    if (await colors.getAttribute("aria-expanded") === "false") await colors.click();
    const sw = page.locator("#panel button.cpick:visible").first();
    await sw.scrollIntoViewIfNeeded(); await sw.click(); await settle(page);
    await png(page, "color-picker.png", { clip: await clipOf(page.locator(".cpop, #color-pop, [role=dialog].color").first(), 8) });
  },
  // Capture Cockpit with From OBS chosen, OBS not answering: the steps to turn its WebSocket server on.
  async capture() {
    const page = await editor();
    await page.click("#capture-btn"); await settle(page);
    await page.click("#cap-way-obs"); await page.waitForTimeout(2500);
    await page.setViewportSize({ width: 1920, height: 2000 });   // the whole dialog, without its scroll bar
    await page.addStyleTag({ content: "#obs-dlg .dialog{max-height:none!important;overflow:visible!important}" });
    await settle(page);
    await page.locator("#obs-dlg .dialog").screenshot({ path: path.join(SETUP, "capture-from-obs.png") });
  },
  // 3D depth at 0, 50 and 100%, and 100% in Drake colors.
  async depth() {
    const stick = (id, label, depth, nth) => ({ id, type: "stick", label, depth, x: 0, y: 0, match: VP, nth, slot: nth, axes: { x: 0, y: 1 }, inv: { x: false, y: true }, showValues: true });
    const page = await laidOut([stick("d0", "Depth 0%", 0, 0), stick("d50", "Depth 50%", 50, 0), stick("d100", "Depth 100%", 100, 0), stick("dk", "Depth 100%", 100, 1)],
      { rows: [["d0", "d50", "d100", "dk"]], themes: { dk: "drake" } });
    await page.evaluate(() => { window.__fakeGP.set(0, { axes: { 0: 0.45, 1: -0.3 } }); window.__fakeGP.set(1, { axes: { 0: 0.45, 1: -0.3 } }); });
    await settle(page);
    await png(page, "depth.png", { clip: await around(page) });
  },
  // Circular displays, WASD keycaps (W held), and the Circle, Pill and Rounded Square shapes.
  async keys() {
    const base = { x: 0, y: 0, showValues: true };
    const ws = [
      { ...base, id: "st", type: "axis", label: "Strafe", orient: "c", match: VP, nth: 0, slot: 0, axes: { a: 0 }, inv: { a: false } },
      { ...base, id: "ro", type: "axis", label: "Roll", orient: "c", match: VP, nth: 1, slot: 1, axes: { a: 5 }, inv: { a: false } },
      { ...base, id: "th", type: "throttle", label: "Throttle", orient: "c", match: VP, nth: 0, slot: 0, axes: { a: 2 }, inv: { a: false } },
      { ...base, id: "pd", type: "pedals", label: "Pedals", orient: "c", match: RUD, nth: 0, slot: 2, axes: { r: 5, bl: 0, br: 1 }, inv: { r: false, bl: false, br: false } },
      ...[["kw", "W", "KeyW"], ["ka", "A", "KeyA"], ["ks", "S", "KeyS"], ["kd", "D", "KeyD"]].map(([id, label, key]) => ({ ...base, id, type: "button", label, key, button: 0, shape: "keycap" })),
      { ...base, id: "fi", type: "button", label: "Fire", button: 0, shape: "circle", match: VP, nth: 1, slot: 1 },
      { ...base, id: "bo", type: "button", label: "Boost", button: 1, shape: "pill", match: VP, nth: 1, slot: 1 },
      { ...base, id: "ms", type: "button", label: "MSL", button: 2, shape: "square", match: VP, nth: 1, slot: 1 }
    ];
    const page = await laidOut(ws, { rows: [["st", "ro", "th", "pd"], ["kw"], ["ka", "ks", "kd", "fi", "bo", "ms"]], gap: 12 });
    // W sits over S, like on a keyboard.
    await page.evaluate(() => { const w = profile.widgets.find(o => o.id === "kw"), s = profile.widgets.find(o => o.id === "ks"); w.x = s.x; positionWidget(w); });
    await page.evaluate(() => { window.__fakeGP.set(0, { axes: { 0: 0.45, 2: 0.6 } }); window.__fakeGP.set(1, { axes: { 5: -0.5 }, buttons: { 0: true, 2: true } }); window.__fakeGP.set(2, { axes: { 5: -0.35, 0: 0.3, 1: 0.26 } }); });
    await page.mouse.click(1800, 60); await page.keyboard.down("KeyW");
    await settle(page);
    await png(page, "keys-and-dials.png", { clip: await around(page) });
    await page.keyboard.up("KeyW");
  },
  // On stream: the Gladius layout (Instrument Panel) over the Gladius cockpit.
  async overlay() { const page = await editor(null, "?edit&transparent"); await overOverlay(page, COCKPIT, "overlay.jpg"); },
  // Projector look: Dash Radar in Aegis, Drake and AVS colors over the Gladius cockpit.
  async projector() {
    const stick = (id, label, nth) => ({ id, type: "stick", label, x: 0, y: 0, match: VP, nth, slot: nth, axes: { x: 0, y: 1 }, inv: { x: false, y: true }, showValues: true });
    const page = await laidOut([stick("a", "Strafe", 0), stick("d", "Pitch / Yaw", 1), stick("v", "Throttle", 0)], { rows: [["a", "d", "v"]], themes: { a: "aegis", d: "drake", v: "avs" }, query: "?edit&transparent", scale: 1 });
    await page.evaluate(() => {
      const l = LOOK_PRESETS.find(o => o.name === "Dash Radar"), at = { a: [300, 330], d: [860, 420], v: [1420, 330] };
      for (const w of profile.widgets) {
        w.persp = lookPersp(l); w.proj = lookProj(l); w.bgAlpha = l.alpha; w.holo = JSON.parse(JSON.stringify(l.holo)); w.face = l.face;
        [w.x, w.y] = at[w.id];
      }
      save(); rebuildAll();
    });
    await overOverlay(page, COCKPIT, "projector.jpg", { padX: 120, padTop: 120 });
  }
};

(async () => {
  browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM, args: ["--no-sandbox"] } : {});
  const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SHOTS);
  for (const k of want) {
    if (!SHOTS[k]) throw new Error("no picture named " + k + "; there are " + Object.keys(SHOTS).join(", "));
    process.stdout.write(k + " … ");
    await SHOTS[k]();
    console.log("done");
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
