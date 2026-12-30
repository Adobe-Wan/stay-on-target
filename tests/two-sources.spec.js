// Two OBS sources (or a source and a browser window) on one PC, and the Field of View: what the game says isn't the pilot's
// edit, and a choice made in one source holds in all of them. Two pages of one context share storage and get each other's
// "storage" events, as in save-two-pages.spec.js. Link is simulated, and OBS itself is not verified on hardware.
const path = require("path");
const { test, expect, APP_URL } = require("./fixtures/app");
const { markStorage, openReal } = require("./fixtures/storage");
test.use({ viewport: { width: 1920, height: 1080 } });

const V100 = 67.67, V105 = 72.4877, V116 = 83.976;   // as the game saves them
const FOLLOW = { "joi.gameBinds": JSON.stringify({ on: false, agreed: true, offered: true, view: true }) };
const LINK_ON = { "joi.shipDetect": JSON.stringify({ on: true, agreed: true }) };
// One Link for every page: fov() is the game's options changing, as each page's own connection hears it.
async function helper(pages) {
  const l = { views: new Set(), ships: new Set(), last: V100 };
  for (const page of pages) {
    await page.routeWebSocket(/^ws:\/\/localhost:2943\/view/, ws => { l.views.add(ws); ws.onClose(() => l.views.delete(ws)); ws.send(JSON.stringify({ t: "hello", v: 1, view: true })); ws.send(JSON.stringify({ t: "view", s: "ok", fov: l.last })); });
    await page.routeWebSocket(/^ws:\/\/localhost:2943\/?(\?.*)?$/, ws => { l.ships.add(ws); ws.onClose(() => l.ships.delete(ws)); ws.onMessage(() => {}); ws.send(JSON.stringify({ t: "hello", v: 1 })); ws.send(JSON.stringify({ t: "status", s: "waiting" })); });
  }
  l.fov = fov => { l.last = fov; for (const ws of l.views) ws.send(JSON.stringify({ t: "view", s: "ok", fov })); };
  return l;
}
async function second(app, context, { query = "", size, l } = {}) {
  const p = await context.newPage();
  // While deaf, this page isn't told about the other's saves.
  await p.addInitScript(() => { for (const t of ["storage", "focus", "pageshow", "visibilitychange"]) addEventListener(t, e => { if (window.__deaf) e.stopImmediatePropagation(); }, true); });
  p.on("pageerror", e => app.errors.push("second page: " + (e.stack || e)));
  if (size) await p.setViewportSize(size);
  await markStorage(p); await p.addInitScript({ path: path.join(__dirname, "fixtures", "fake-gamepad.js") });
  if (l) l.more = await helper([p]);
  await openReal(p, APP_URL + query); return p;
}
const both = l => fov => { l.fov(fov); if (l.more) l.more.fov(fov); };
const idle = (...pages) => Promise.all(pages.map(p => expect.poll(() => p.evaluate(() => !saveTimer && readStored() === states[0].raw)).toBe(true)));
const names = page => page.evaluate(() => profile.layouts.list.map(e => e.name));
const shown = page => page.evaluate(() => fovShown(profile.settings.viewFov ?? FOV_REF));
const place = (page, id = "ship-aegis-gladius") => page.evaluate(id => { setEditing(true); closeWelcome(); addPreset(id); resetHistory(); }, id);
const spots = page => page.evaluate(() => profile.widgets.map(w => [w.x, w.y]));

test("Undo takes back the pilot's edit, not a Field of View that came from the game", async ({ app, page }) => {
  const l = await helper([page]); await app.open({ storage: FOLLOW, query: "?edit" }); await place(page);
  await expect.poll(() => shown(page)).toBe(100);
  await page.evaluate(() => { profile.settings.gridSize = 24; save(); }); await page.waitForTimeout(450);
  await page.evaluate(() => { renameLayout(activeLayout(), "Mine"); }); await page.waitForTimeout(450);
  l.fov(V116); await expect.poll(() => shown(page)).toBe(116); const at = await spots(page);
  const steps = await page.evaluate(() => hist.undo.length);
  await page.evaluate(() => undo()); expect(await names(page)).not.toContain("Mine");
  expect(await shown(page)).toBe(116); expect(await spots(page), "the layout stays on the dash").toEqual(at);
  await page.evaluate(() => { save(); }); expect(await page.evaluate(() => hist.undo.length), "and the game's change is no step").toBe(steps - 1);
  await page.evaluate(() => redo()); expect(await names(page)).toContain("Mine"); expect(await shown(page)).toBe(116); expect(await spots(page)).toEqual(at);
  // A number the pilot types is still a step.
  await page.evaluate(() => { viewFollow(false); hist.at = 0; viewSet(fovStored(95)); undo(); }); expect(await shown(page)).toBe(116); expect(await spots(page)).toEqual(at);
});

for (const [what, query] of [["on stream", ""], ["with the editor open in one", "?edit"]])
  test(`two sources of different shapes: a new Field of View in the game makes no profile copies, ${what}`, async ({ app, page, context }) => {
    const l = await helper([page]); await app.open({ storage: FOLLOW, query }); await place(page); await place(page, "ship-anvil-arrow");
    if (!query) await page.evaluate(() => setEditing(false)); await idle(page);
    const b = await second(app, context, { size: { width: 1080, height: 1920 }, l }), was = await names(page); await idle(page, b);
    for (const fov of [V116, V105, V100, V116]) {
      both(l)(fov); const n = await page.evaluate(f => fovShown(f), fov);
      for (const p of [page, b]) await expect.poll(() => shown(p)).toBe(n);
      await page.waitForTimeout(400); await idle(page, b);
      expect(await names(page)).toEqual(was); expect(await names(b)).toEqual(was);
    }
    // The ships that weren't on screen catch up as Ship Detection opens them, in both at once.
    if (!query) for (const id of ["ship-aegis-gladius", "ship-anvil-arrow"]) {
      await Promise.all([page, b].map(p => p.evaluate(id => { linkSwitch(ALL_SHIP_TEMPLATES.find(t => t.id === id)); }, id))); await page.waitForTimeout(400); await idle(page, b);
      expect(await names(page)).toEqual(was); expect(await names(b)).toEqual(was);
    }
    // Both are where a page opened fresh puts them.
    const at = await spots(page), bt = await spots(b);
    await openReal(page, page.url()); await openReal(b, b.url());
    await expect.poll(() => spots(page)).toEqual(at); await expect.poll(() => spots(b)).toEqual(bt);
  });

test("a typed Field of View in one source holds in the other, which stops following too", async ({ app, page, context }) => {
  const l = await helper([page]); await app.open({ storage: FOLLOW, query: "?edit" }); await place(page); await idle(page);
  const b = await second(app, context, { l }); await expect.poll(() => l.more.views.size).toBe(1);
  await page.evaluate(() => { viewSet(fovStored(110)); viewFollow(false); });
  await expect.poll(() => shown(b)).toBe(110); await expect.poll(() => l.more.views.size).toBe(0);
  both(l)(V116); await b.waitForTimeout(300); expect([await shown(page), await shown(b)]).toEqual([110, 110]);
  // What the other saves of its own later doesn't bring the old choice back.
  await b.evaluate(() => { gameCfg.offered = true; saveGameCfg(); }); expect(await page.evaluate(() => JSON.parse(localStorage.getItem("joi.gameBinds")).view)).toBe(false);
  await page.evaluate(() => viewFollow(true)); await expect.poll(() => shown(b)).toBe(116);
});

test("Ship Detection turned off in one source goes off in the other, and an unrelated save there doesn't turn it on", async ({ app, page, context }) => {
  const l = await helper([page]); await app.open({ storage: { ...FOLLOW, ...LINK_ON }, query: "?edit" }); await place(page); await idle(page);
  const b = await second(app, context, { l }); await expect.poll(() => l.more.ships.size).toBe(1);
  await page.evaluate(() => { linkSetSource("screenshot"); });
  await expect.poll(() => l.more.ships.size).toBe(0); expect(await b.evaluate(() => [linkCfg.on, link.status])).toEqual([false, "off"]);
  await page.evaluate(() => linkSetSource("telemetry")); await expect.poll(() => l.more.ships.size).toBe(1);
  // A page that missed the news: its own save changes only what was changed there.
  await b.evaluate(() => { window.__deaf = true; });
  await page.evaluate(() => { linkCfg.keys = false; saveLink(); });
  // Chromium passes localStorage between two pages a moment later, so each side waits until the other's save is there to read.
  const saved = p => p.evaluate(() => { const c = JSON.parse(localStorage.getItem("joi.shipDetect")); return [c.keys, c.mouse]; });
  await expect.poll(() => saved(b)).toEqual([false, false]);
  expect(await b.evaluate(() => linkCfg.keys)).toBe(true); await b.evaluate(() => { linkCfg.mouse = true; saveLink(); });
  await expect.poll(() => saved(page)).toEqual([false, true]);
});

// Found in review of this change, each reproduced before its fix.
test("a control and the Field of View changed in the game while OBS was closed: no copy, and the new control is kept", async ({ app, page, context }) => {
  const l = await helper([page]); await app.open({ storage: FOLLOW }); await place(page); await page.evaluate(() => { Object.assign(profile.widgets[0], { game: "roll:old", match: "Right Stick (Vendor: 3344 Product: 40c8)", nth: 0 }); save(); setEditing(false); }); await idle(page);
  const b = await second(app, context, { size: { width: 1080, height: 1920 }, l }); await idle(page, b);
  // Both sources fill in the same new control, as gameSync does, and hear the new Field of View before either has saved.
  await Promise.all([page, b].map(p => p.evaluate(() => { const w = profile.widgets[0]; Object.assign(w, { game: "roll:new", match: "Left Stick (Vendor: 3344 Product: 0201)", nth: 0 }); viewFromGame(84); save(); })));
  await page.waitForTimeout(500); await idle(page, b);
  for (const p of [page, b]) { expect(await names(p)).toEqual(["Aegis Gladius"]); expect(await p.evaluate(() => profile.widgets[0].game)).toBe("roll:new"); }
});

test("a Field of View from the game leaves a Projection layout untouched by the pilot, and a source on its welcome saves no empty profile", async ({ app, page }) => {
  await helper([page]); await app.open({ storage: FOLLOW, query: "?edit" });
  expect(await page.evaluate(() => { viewFromGame(84); writeNow(); return localStorage.getItem("joi.profile"); })).toBe(null);
  await page.evaluate(() => { closeWelcome(); addPreset("ship-aegis-gladius"); setShipLook("proj", { force: true }); stampSetup(); save(); setEditing(false); }); await idle(page);
  expect(await page.evaluate(() => setupUntouched())).toBe(true);
  await page.evaluate(() => viewFromGame(60)); await idle(page); expect(await page.evaluate(() => [activeLayout().look, setupUntouched()])).toEqual(["proj", true]);
});

test("Star Citizen Bindings turned off in another source doesn't stop a setup under way here", async ({ app, page, context }) => {
  await helper([page]); await app.open({ storage: FOLLOW });
  await page.evaluate(() => { gameCfg.on = gb.want = true; saveGameCfg(); });
  const b = await second(app, context, {}); await b.evaluate(() => { gameCfg.on = false; saveGameCfg(); });
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("joi.gameBinds")).on)).toBe(false); await page.waitForTimeout(200);
  expect(await page.evaluate(() => [gameCfg.on, gb.want])).toEqual([true, true]);
});
