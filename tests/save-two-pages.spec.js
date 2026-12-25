// The same StayOnTarget.html open twice on one PC (two OBS Browser sources, or a source and a browser window): both
// pages share one saved profile. Two pages of one context share storage and get each other's "storage" events, as two
// sources of one OBS should (that OBS does so is not verified on hardware).
const path = require("path");
const { test, expect, APP_URL } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

const KEY = "joi.profile", VID = h.DEV.virpil().id;
const stick = (id, x, extra = {}) => ({ id, type: "stick", label: id, x, y: 700, match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {}, ...extra });
const two = () => ({ ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [stick("a1", 400)],
  layouts: { active: "alpha", list: [{ id: "alpha", name: "Alpha" }, { id: "beta", name: "Beta", settings: {}, widgets: [stick("b1", 800)] }] } });

const watch = page => page.addInitScript(k => {
  window.__writes = 0; window.__mute = false;
  const set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, v) { if (key === k) window.__writes++; return set.call(this, key, v); };
  // A missed event: while muted, the page isn't told about the other page's saves.
  for (const t of ["storage", "focus", "pageshow", "visibilitychange"]) addEventListener(t, e => { if (window.__mute) e.stopImmediatePropagation(); }, true);
}, KEY);
// The second source. Its errors fail the test like the first one's.
async function second(app, context, { query = "", devices = [], before } = {}) {
  const p = await context.newPage();
  p.on("pageerror", e => app.errors.push("second page: " + (e.stack || e)));
  await p.addInitScript({ path: path.join(__dirname, "fixtures", "fake-gamepad.js") });
  await p.addInitScript(ds => { for (const d of ds) window.__fakeGP.plug(d); }, devices);
  await watch(p); if (before) await before(p);
  // Opened again when it was handed older, empty storage (headless Chromium does that now and then on file://).
  for (let i = 0; i < 3; i++) {
    await p.goto(APP_URL + query); await p.waitForLoadState("load");
    const has = q => q.evaluate(k => localStorage.getItem(k) !== null, KEY);
    if (await has(p) === await has(app.page)) break;
  }
  return p;
}
// Past the page's own second look at storage, a second after it loads.
const mute = async page => { await page.waitForFunction(() => performance.now() - performance.getEntriesByType("navigation")[0].loadEventEnd > 1200, null, { polling: 50 }); await page.evaluate(() => { window.__mute = true; }); };
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
const names = page => page.evaluate(() => profile.layouts.list.map(e => e.name));
const active = page => page.evaluate(() => activeLayout().name);
const writes = page => page.evaluate(() => window.__writes);
const idle = page => page.evaluate(() => !saveTimer);
const nudge = (page, id, x) => page.evaluate(([id, x]) => { const w = profile.widgets.find(o => o.id === id); w.x = x; positionWidget(w); save(); }, [id, x]);
const xOf = (page, id) => page.evaluate(id => (profile.widgets.find(o => o.id === id) || {}).x, id);
// Both pages at rest: no save waiting, and the number of writes the same over several looks.
async function settled(...pages) {
  let last = "", same = 0;
  await expect.poll(async () => {
    const now = JSON.stringify(await Promise.all(pages.map(async p => [await writes(p), await idle(p)])));
    same = now === last && !now.includes("false") ? same + 1 : 0; last = now; return same;
  }, { intervals: [150], timeout: 15000 }).toBeGreaterThanOrEqual(4);
}

test.use({ viewport: { width: 1920, height: 1080 } });

test("a source on stream follows the editor by itself: no reload, no write back, live input kept", async ({ app, page, context }) => {
  await watch(page);
  await app.open({ profile: two(), query: "?edit" });
  const b = await second(app, context, { devices: [h.DEV.virpil({ axes: [0.8, 0, 0, 0, 0, 0, 0, 0, 0, 0] })] });
  await settled(page, b);
  await b.evaluate(() => { window.__same = true; keysDown.add("KeyW"); });
  const w0 = await writes(b);
  await nudge(page, "a1", 480);
  await expect.poll(() => xOf(b, "a1")).toBe(480);
  expect(await b.evaluate(() => document.querySelector('.widget[data-id="a1"]').style.left)).toBe("480px");
  await page.evaluate(() => switchLayout("beta"));
  await expect.poll(() => active(b)).toBe("Beta");
  await settled(page, b);
  expect(await b.evaluate(() => window.__same && keysDown.has("KeyW") && !editing), "same page, keys still held").toBe(true);
  expect(await writes(b), "following writes nothing").toBe(w0);
  await expect(b.locator("#toast")).not.toHaveClass(/show/);
});

test("a page that missed the news doesn't write over it: different profiles are merged", async ({ app, page, context }) => {
  await watch(page);
  await app.open({ profile: two(), query: "?edit" });
  const b = await second(app, context, { query: "?edit" });
  await settled(page, b);
  await mute(b);
  await nudge(page, "a1", 480);
  await page.evaluate(() => addBlankLayout());
  await settled(page);
  expect(await xOf(b, "a1"), "the event was missed").toBe(400);
  await b.evaluate(() => { const e = profile.layouts.list.find(o => o.id === "beta"); e.widgets[0].x = 960; save(); });
  await settled(page, b);
  const s = await stored(page), all = [...s.layouts.list.map(e => e.widgets), s.widgets].filter(Boolean).flat();
  expect(s.layouts.list.map(e => e.name)).toEqual(["Alpha", "New Profile", "Beta"]);
  expect(all.find(w => w.id === "a1").x).toBe(480);
  expect(all.find(w => w.id === "b1").x).toBe(960);
  expect(await names(b)).toEqual(["Alpha", "New Profile", "Beta"]);
});

test("the same profile changed in both: the newest stays, the other is a named copy, said once in the editor", async ({ app, page, context }) => {
  await watch(page);
  await app.open({ profile: two(), query: "?edit" });
  const b = await second(app, context, { query: "?edit" });
  await settled(page, b);
  await mute(b);
  await nudge(page, "a1", 480); await settled(page);
  await nudge(b, "a1", 640); await settled(b);
  const s = await stored(b);
  expect(s.layouts.list.map(e => e.name)).toEqual(["Alpha", "Alpha (Other Copy)", "Beta"]);
  expect(s.widgets.find(w => w.id === "a1").x).toBe(640);
  expect(s.layouts.list[1].widgets[0].x).toBe(480);
  await expect(b.locator("#toast")).toContainText("Alpha (Other Copy)");
  // Another edit is no new conflict, and Undo takes back this page's steps without removing the kept copy.
  await nudge(b, "a1", 700); await settled(b);
  expect(await names(b)).toHaveLength(3);
  await b.evaluate(() => { undo(); undo(); undo(); }); await settled(b);
  expect(await names(b)).toContain("Alpha (Other Copy)");
  expect((await stored(b)).layouts.list.find(e => e.name === "Alpha (Other Copy)").widgets[0].x).toBe(480);
});

test("Undo never brings back an old version of what the other page changed since", async ({ app, page, context }) => {
  await watch(page);
  await app.open({ profile: two(), query: "?edit" });
  const b = await second(app, context, { query: "?edit" });
  await settled(page, b);
  await nudge(b, "a1", 500); await settled(page, b);
  await page.evaluate(() => switchLayout("beta")); await settled(page, b);
  await nudge(page, "b1", 900); await page.evaluate(() => { renameLayout(activeLayout(), "Renamed"); profile.settings.gridSize = 24; save(); }); await settled(page, b);
  await expect.poll(() => b.evaluate(() => (profile.layouts.list.find(e => e.id === "beta").widgets || profile.widgets).find(w => w.id === "b1").x)).toBe(900);
  await b.evaluate(() => undo()); await settled(page, b);
  const s = await stored(b), all = [...s.layouts.list.map(e => e.widgets), s.widgets].filter(Boolean).flat();
  expect(all.find(w => w.id === "b1").x, "the other page's change stays").toBe(900);
  expect(all.find(w => w.id === "a1").x, "this page's own step is undone").toBe(400);
  expect([s.layouts.list[1].name, s.settings.gridSize], "nor its name or settings").toEqual(["Renamed", 24]);
});

test("both write in the same instant: the page that lost sees it and nothing is lost", async ({ app, page, context }) => {
  await watch(page);
  await app.open({ profile: two(), query: "?edit" });
  const b = await second(app, context, { query: "?edit" });
  await settled(page, b);
  // b's write as it lands when neither page had seen the other's: built on what both last saw, not on page's save.
  const fork = await b.evaluate(() => { const p = JSON.parse(JSON.stringify({ ...profile, savedAt: Date.now(), revs: ["fork", ...states[0].revs] })); p.layouts.list.find(e => e.id === "beta").widgets[0].x = 960; return JSON.stringify(p); });
  await mute(b);
  await nudge(page, "a1", 480); await settled(page);
  await b.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, fork]);
  await expect.poll(async () => (await stored(page)).widgets[0].x).toBe(480);
  expect((await stored(page)).layouts.list.find(e => e.id === "beta").widgets[0].x).toBe(960);
  expect(await names(page)).toEqual(["Alpha", "Beta"]);
});

test("the first setup, made in one source, reaches the other one waiting on the welcome", async ({ app, page, context }) => {
  await watch(page);
  await app.open();
  const b = await second(app, context);
  await expect(b.locator("#welcome")).toHaveClass(/open/);
  await page.evaluate(() => { closeWelcome(); addPreset("wasd-mouse"); });
  await expect.poll(() => b.evaluate(() => profile.widgets.length)).toBeGreaterThan(0);
  expect(await b.evaluate(() => editing), "on stream it shows the overlay, not the editor").toBe(false);
  await expect(b.locator("#welcome")).not.toHaveClass(/open/);
});

test("a source handed old storage as it opened catches up a second later, with no event", async ({ app, page, context }) => {
  await watch(page);
  await app.open({ profile: two(), query: "?edit" });
  const b = await second(app, context, { before: q => q.addInitScript(k => {
    const get = Storage.prototype.getItem, t0 = performance.now();
    Storage.prototype.getItem = function (key) { return key === k && performance.now() - t0 < 900 && !window.__late ? null : get.call(this, key); };
    addEventListener("load", () => setTimeout(() => { window.__late = true; }, 500));
  }, KEY) });
  await expect.poll(() => xOf(b, "a1")).toBe(400);
  expect(await b.evaluate(() => editing)).toBe(false);
});

test("an open editor keeps its profile on screen when another source switches, and catches up as it closes", async ({ app, page, context }) => {
  await watch(page);
  await app.open({ profile: two(), query: "?edit" });
  const b = await second(app, context);
  await settled(page, b);
  await b.evaluate(() => { stashActive(); openLayout("beta"); saveStep(); });
  await settled(page, b);
  expect(await active(page)).toBe("Alpha");
  await page.evaluate(() => setEditing(false));
  await expect.poll(() => active(page)).toBe("Beta");
  await settled(page, b);
  expect(await active(b)).toBe("Beta");
});

test("an editor in the middle of something isn't changed under the pilot's hands; it catches up after", async ({ app, page, context }) => {
  await watch(page);
  await app.open({ profile: two(), query: "?edit" });
  const b = await second(app, context, { query: "?edit" });
  await settled(page, b);
  await b.evaluate(() => { const o = { id: "a1" }; confirmDialog({ title: "Question", body: o.id, ok: "OK" }); });
  await nudge(page, "a1", 480); await settled(page, b);
  expect(await xOf(b, "a1")).toBe(400);
  await b.click("#confirm [data-confirm=no]");
  await expect.poll(() => xOf(b, "a1")).toBe(480);
});

test("two sources of different sizes don't rewrite each other's positions", async ({ app, page, context }) => {
  await watch(page);
  const p = two(); Object.assign(p.settings, { layoutW: 1920, layoutH: 1080 }); p.widgets[0].x = 900;
  await app.open({ profile: p });
  const b = await second(app, context, { before: q => q.setViewportSize({ width: 1000, height: 1080 }) });
  await settled(page, b);
  await b.evaluate(() => { stashActive(); openLayout("beta"); saveStep(); }); await settled(page, b);
  const s = await stored(page);
  expect(s.layouts.active).toBe("beta");
  expect(s.layouts.list.find(e => e.id === "alpha").widgets[0].x).toBe(900);
  expect(await names(page)).toEqual(["Alpha", "Beta"]);
});

test("storage full: the page still warns, keeps running, and loses neither side", async ({ app, page, context }) => {
  await watch(page);
  await app.open({ profile: two(), query: "?edit" });
  const b = await second(app, context);
  await settled(page, b);
  await page.evaluate(k => { const set = Storage.prototype.setItem; window.__set = set; Storage.prototype.setItem = function (key, v) { if (key === k) throw new DOMException("full", "QuotaExceededError"); return set.call(this, key, v); }; }, KEY);
  await nudge(page, "a1", 480);
  await expect.poll(() => app.toast()).toMatch(/storage is full/i);
  await b.evaluate(() => { profile.layouts.list.find(e => e.id === "beta").widgets[0].x = 960; save(); }); await settled(b);
  await page.evaluate(() => { Storage.prototype.setItem = window.__set; save(); });
  await expect.poll(async () => (await stored(b)).widgets[0].x).toBe(480);
  expect((await stored(b)).layouts.list.find(e => e.id === "beta").widgets[0].x).toBe(960);
});

test("storage blocked: the page runs and warns as before", async ({ app, page }) => {
  await page.addInitScript(() => { for (const m of ["getItem", "setItem", "removeItem"]) Storage.prototype[m] = () => { throw new DOMException("blocked", "SecurityError"); }; });
  await app.open({ query: "?edit" });
  await page.evaluate(() => { closeWelcome(); addPreset("wasd-mouse"); });
  await expect.poll(() => app.toast()).toMatch(/Couldn't save your layout in this browser/);
  expect(await page.evaluate(() => profile.widgets.length)).toBeGreaterThan(0);
});

// ---- Ship Detection in both sources ----
const LINK = /^ws:\/\/localhost:2943\/?$/;
const ON = { "joi.shipDetect": JSON.stringify({ on: true, agreed: true }), "joi.gameBinds": JSON.stringify({ offered: true }) };
const seat = (cls, name) => ({ t: "seat", state: "seated", role: "pilot", cls, name, maker: "Aegis Dynamics", vtype: "spaceship" });
const GLADIUS = seat("AEGS_Gladius", "Aegis Gladius"), AVENGER = seat("AEGS_Avenger_Stalker", "Aegis Avenger Stalker");
async function helper(page) {
  const o = { ws: null, send: m => o.ws.send(JSON.stringify(m)) };
  await page.routeWebSocket(LINK, ws => { ws.onMessage(() => {}); ws.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "0.1.0" })); ws.send(JSON.stringify({ t: "status", s: "connected" })); o.ws = ws; });
  return o;
}
for (const start of ["a bound profile", "an empty profile"]) test(`a ship switch in two sources at once ends in one profile per ship, few writes (${start})`, async ({ app, page, context }) => {
  const l1 = await helper(page); await watch(page);
  const p = two(); if (start === "an empty profile") { p.widgets = []; p.layouts.list.pop(); }
  await app.open({ profile: p, storage: ON });
  let l2; const b = await second(app, context, { before: async q => { l2 = await helper(q); } });
  await expect.poll(() => !!(l1.ws && l2.ws)).toBe(true);
  await settled(page, b);
  const total = async () => await writes(page) + await writes(b);
  const ships = async q => q.evaluate(() => profile.layouts.list.map(e => e.preset || ""));
  let n = await total();
  for (const [ship, id, made] of [[GLADIUS, "ship-aegis-gladius", 1], [AVENGER, "ship-aegis-avenger-titan", 2], [GLADIUS, "ship-aegis-gladius", 2]]) {
    l1.send(ship); l2.send(ship);
    for (const q of [page, b]) await expect.poll(() => q.evaluate(() => activeLayout().preset || "")).toBe(id);
    await settled(page, b);
    const [s1, s2] = [await ships(page), await ships(b)];
    expect(s1.filter(Boolean)).toHaveLength(made); expect(s2).toEqual(s1);
    const st = await stored(page);
    expect(st.layouts.list.map(e => e.preset || "")).toEqual(s1);
    expect(await page.evaluate(() => profile.layouts.active)).toBe(st.layouts.active);
    expect(await b.evaluate(() => profile.layouts.active)).toBe(st.layouts.active);
    const now = await total(); expect(now - n, "one write a page at most").toBeLessThanOrEqual(2); n = now;
  }
});
