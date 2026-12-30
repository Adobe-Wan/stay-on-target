// Hide Behind the mobiGlas (AdobeWan, 2026-12-30: "Build a test version"). In-Game or Link looks for the mobiGlas at the bottom
// of the game's screen (link/src/mobiglas.rs, with its own tests); here a stand-in says what they saw. Not verified on hardware.
const { test, expect, readFixture, APP_BUILD } = require("./fixtures/app");
const VALID = JSON.parse(readFixture("valid.json"));
const detect = { "joi.shipDetect": JSON.stringify({ on: true, agreed: true, mode: "custom", custom: { pilot: "none", nolayout: "keep", foot: "hide", crew: "show", menu: "show" } }) };
const EXTRAS = { hullShield: true };
const profile = settings => ({ ...VALID, settings: { ...VALID.settings, ...settings } });
// Everything of the overlay a pilot can see: the widgets, Hull and Shield, and the drawings that live outside the stage.
const seen = page => page.evaluate(() => ["#stage", "#hull", "#quantum", ".speed-wall"].filter(s => { const e = document.querySelector(s); if (!e) return false; const c = getComputedStyle(e); return c.display !== "none" && c.visibility !== "hidden"; }));
const hidden = page => expect.poll(() => seen(page)).toEqual([]);
const shown = page => expect.poll(async () => (await seen(page)).includes("#stage")).toBe(true);
const turn = (page, on) => page.evaluate(on => { profile.settings.behindMobiglas = on; rebuildAll(); }, on);

async function link(page, o = {}) {
  const l = { asked: [], calls: 0, woke: 0 };   // asked: on this connection. The fixture may load the page twice
  await page.routeWebSocket(/^ws:\/\/localhost:2943\/?$/, ws => {
    l.asked = []; l.calls++; l.raw = m => ws.send(JSON.stringify(m)); l.say = s => l.raw({ t: "mobiglas", s }); l.close = () => ws.close();
    ws.onMessage(t => { const m = JSON.parse(t); if (m.t === "mobiglas" && m.wake) l.woke++; else if (m.t === "mobiglas") { l.asked.push(m.on); if (m.on && !o.old) l.say("looking"); } });
    l.raw({ t: "hello", v: 1, app: "Stay On Target Link", ver: "3.3.0", page: APP_BUILD }); l.raw({ t: "status", s: "connected" });
  });
  return l;
}
const open = async (app, page, settings) => { await app.open({ storage: detect, profile: profile(settings) }); await expect.poll(() => page.evaluate(() => window.eval("link.status"))).toBe("connected"); };

test("OBS: off until the pilot turns it on; then it hides while the mobiGlas is open and comes back when it isn't", async ({ app, page }) => {
  const l = await link(page); await open(app, page, EXTRAS);
  l.say("open"); await page.waitForTimeout(150);
  expect(l.asked).toEqual([]); await shown(page);
  await turn(page, true); await expect.poll(() => l.asked).toEqual([true]);
  l.raw({ t: "condition", shield: 1, faces: [1], health: 1, mode: "scm" });
  await page.evaluate(() => { const c = document.createElement("canvas"); c.className = "speed-wall"; document.querySelector("#stage").after(c); });
  await expect.poll(async () => (await seen(page)).join()).toContain(".speed-wall");
  l.say("open"); await hidden(page);
  l.say("closed"); await shown(page);
  l.say("open"); await hidden(page);
  await turn(page, false); await shown(page); await expect.poll(() => l.asked).toEqual([true, false]);
});

test("OBS: it never stays hidden: Link closing, or no longer able to see, brings it back, and Link is asked again", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { behindMobiglas: true });
  await expect.poll(() => l.asked).toEqual([true]);
  l.say("open"); await hidden(page); l.say("blind"); await shown(page);
  l.say("open"); await hidden(page); const calls = l.calls; l.close(); await shown(page);
  await expect.poll(() => [l.calls, ...l.asked], { timeout: 15000 }).toEqual([calls + 1, true]);
  l.say("open"); await hidden(page);
});

test("In-Game: the app is asked over its own channel, and the editor always shows the overlay", async ({ app, page }) => {
  await page.addInitScript(() => { window.__said = []; window.ipc = { postMessage: m => window.__said.push(JSON.parse(m)) }; });
  await app.open({ query: "?ingame", profile: profile({ behindMobiglas: true }) });
  expect(await page.evaluate(() => __said.filter(m => m.t === "mobiglas").map(m => m.on))).toEqual([true]);
  await page.evaluate(() => sotInGame.mobiglas("open")); await hidden(page);
  await page.evaluate(() => setEditing(true)); await shown(page);
  await page.evaluate(() => sotInGame.mobiglas("looking")); await page.evaluate(() => setEditing(false)); await shown(page);
});

const STICK = { id: "Right Stick (Vendor: 3344 Product: 40c8)", axes: [0, 0, 0, 0, 0, 0], buttons: 20 };
test("a stick's button that opens the mobiGlas starts the looking: once a press, only while the switch is on, and never hides anything by itself", async ({ app, page }) => {
  const l = await link(page); await app.open({ storage: detect, devices: [STICK], profile: profile({ behindMobiglas: true }) });
  await expect.poll(() => l.asked).toEqual([true]);
  l.raw({ t: "mobiglas", pads: [{ b: "b4", w: [], x: [], d: "3344:40c8", i: 2 }, { b: "b8", w: ["b4"], x: [], d: "gp" }] });
  await expect.poll(() => page.evaluate(() => window.eval("mobiglas.pads.length"))).toBe(2);
  const push = v => page.evaluate(v => window.__fakeGP.set(0, { buttons: { 4: v } }), v);
  await push(0); await page.waitForTimeout(400); expect(l.woke).toBe(0);
  await push(1); await expect.poll(() => l.woke).toBe(1); await page.waitForTimeout(400); expect(l.woke).toBe(1); await shown(page);
  await push(0); await page.waitForTimeout(400); await push(1); await expect.poll(() => l.woke).toBe(2);
  await turn(page, false); await push(0); await page.waitForTimeout(400); await push(1); await page.waitForTimeout(400); expect(l.woke).toBe(2);
});

test("the switch is in Experimental Features, says what it looks at, and says what is missing", async ({ app, page }) => {
  await link(page, { old: true }); await open(app, page, {});
  await page.evaluate(() => { setEditing(true); setSelection([], "settings"); });
  const row = page.locator("#panel .trow", { hasText: "Hide Behind the mobiGlas" });
  await expect(row.locator("input")).not.toBeChecked(); await expect(page.locator("#mobiglas-status")).toHaveCount(0);
  await expect(page.locator("#panel")).toContainText("never saved or sent");
  await expect(page.locator("#mobiglas-use")).toContainText("uses some of your processor and graphics card");
  await row.locator(".lab").click(); await expect(page.locator("#mobiglas-status")).toHaveText("Needs the newest Stay On Target Link.");
  expect(await page.evaluate(() => window.eval("LINK_READS").some(r => r[0].startsWith("Hide Behind the mobiGlas")))).toBe(true);
});
