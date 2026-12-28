// Hull and Shield (AdobeWan, 2026-12-27: "It is high value to a pilot to know how much Hull and Shield their ship has, with a
// percentage"). The numbers come from the game's telemetry; Link is simulated here: not verified on hardware.
const { test, expect, APP_BUILD } = require("./fixtures/app");

const W = (id, x, o) => ({ id, type: "stick", x, y: 900, axes: {}, inv: {}, label: id, ...o });
const V = (settings = { hullShield: true }, theme) => ({ ver: 3, savedAt: 1, settings: { background: "solid", ...settings }, widgets: [W("l", 780, theme && { theme }), W("r", 1000, theme && { theme })] });
const detect = { "joi.shipDetect": JSON.stringify({ on: true, agreed: true, mode: "custom", custom: { pilot: "none", nolayout: "keep", foot: "hide", crew: "show", menu: "show" } }) };
async function link(page) {
  const l = { asked: [] };
  await page.routeWebSocket(/^ws:\/\/localhost:2943\/?$/, ws => {
    l.raw = m => ws.send(JSON.stringify(m)); l.close = () => ws.close();
    l.say = m => l.raw({ t: "condition", shield: null, faces: [], health: null, mode: "scm", ...m });
    ws.onMessage(t => { const m = JSON.parse(t); if (m.t === "condition") l.asked.push(m.on); });
    l.raw({ t: "hello", v: 1, app: "Stay On Target Link", ver: "3.1.0", page: APP_BUILD }); l.raw({ t: "status", s: "connected" });
  });
  return l;
}
const open = async (app, page, o) => { await app.open({ storage: detect, ...o }); await expect.poll(() => page.evaluate(() => link.status)).toBe("connected"); };
// What a viewer sees: null when nothing shows, else each part's name, number, number color, bar color and bar width.
const seen = page => page.evaluate(() => {
  const e = document.querySelector("#hull"); if (!e || getComputedStyle(e).display === "none") return null;
  const out = {};
  for (const p of e.querySelectorAll("[data-part]")) {
    if (getComputedStyle(p).visibility === "hidden") continue;
    const lit = p.querySelector(":scope > .hs-t > .hs-lit"), v = p.querySelector(".hs-v"), n = p.querySelector(".hs-n");
    out[p.dataset.part] = { pct: v.textContent, num: getComputedStyle(v).color, name: n && getComputedStyle(n).color, bar: lit && getComputedStyle(lit).backgroundColor, w: lit && lit.style.width };
  }
  return out;
});
const pcts = async page => { const s = await seen(page); return s && Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.pct])); };
const shows = (page, want) => expect.poll(() => pcts(page)).toEqual(want);
const GREEN = "rgb(69, 226, 155)", BLUE = "rgb(94, 174, 250)", WHITE = "rgb(234, 246, 251)", YELLOW = "rgb(255, 224, 74)", ORANGE = "rgb(255, 147, 38)", RED = "rgb(255, 47, 67)";

test("off until the pilot turns it on: a saved layout looks the same and Link isn't asked", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V({}) });
  l.raw({ t: "condition", shield: 0.5, faces: [0.5], health: 0.5, mode: "scm" }); await page.waitForTimeout(200);
  expect(l.asked).toEqual([]); expect(await page.evaluate(() => document.querySelector("#hull"))).toBeNull();
  await page.evaluate(() => { profile.settings.hullShield = true; rebuildAll(); }); await expect.poll(() => l.asked).toEqual([true]);
  l.say({ shield: 0.62, faces: [0.62], health: 0.84 }); await shows(page, { hull: "84%", shield: "62%" });
  await page.evaluate(() => { profile.settings.hullShield = false; rebuildAll(); }); await expect.poll(() => l.asked).toEqual([true, false]);
  expect(await seen(page)).toBeNull();
});

test("Hull is green and Shield is blue on every maker", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() });
  l.say({ shield: 1, faces: [1], health: 0.7 }); await shows(page, { hull: "70%", shield: "100%" });
  const ids = await page.evaluate(() => MFG_THEMES.map(t => t.id)); expect(ids).toHaveLength(17);
  for (const id of ids) {
    await page.evaluate(id => applyThemeTo(MFG_THEMES.find(t => t.id === id), [], true), id);
    const s = await seen(page); expect([s.hull.name, s.hull.bar, s.shield.name, s.shield.bar, s.hull.num], id).toEqual([GREEN, GREEN, BLUE, BLUE, WHITE]);
  }
});

test("from half down each blends yellow, orange, red; the names keep their colors", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() });
  for (const [v, pct, color] of [[0.51, "51%", null], [0.5, "50%", YELLOW], [0.375, "38%", "rgb(255, 186, 56)"], [0.25, "25%", ORANGE], [0.125, "13%", "rgb(255, 97, 53)"], [0, "0%", RED]]) {
    l.say({ shield: v, faces: [v], health: v }); await shows(page, { hull: pct, shield: pct }); const s = await seen(page);
    expect([s.hull.num, s.hull.bar, s.shield.num, s.shield.bar], pct).toEqual(color ? [color, color, color, color] : [WHITE, GREEN, WHITE, BLUE]);
    expect([s.hull.name, s.shield.name]).toEqual([GREEN, BLUE]);
  }
});

test("the bar: both halves drain right to left, a full Shield leaves the Hull's gap, and the boxes never move", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() });
  const boxes = () => page.evaluate(() => [...document.querySelectorAll("#hull, #hull .hs-part, #hull .hs-t, #hull .hs-n")].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(n => +n.toFixed(2)).join(" "); }));
  l.say({ shield: 1, faces: [1], health: 0.4 }); await shows(page, { hull: "40%", shield: "100%" }); const was = await boxes();
  const at = () => page.evaluate(() => ["hull", "shield"].map(k => { const t = document.querySelector(`#hull .hs-${k} .hs-t`), r = t.getBoundingClientRect(), f = t.querySelector(".hs-lit").getBoundingClientRect(); return [f.left - r.left, f.width / r.width].map(n => +n.toFixed(2)); }));
  expect(await at()).toEqual([[0, 0.4], [0, 1]]);
  l.say({ shield: 0.05, faces: [0.05], health: 0.4 }); await shows(page, { hull: "40%", shield: "5%" });
  expect(await at()).toEqual([[0, 0.4], [0, 0.05]]); expect(await boxes()).toEqual(was);
  l.say({ shield: null, health: 1 }); await shows(page, { hull: "100%" }); expect(await boxes(), "a ship with no shield keeps Hull where it was").toEqual(was);
});

test("the last hit stays white for a moment, then closes; recharging and reduced motion show at once", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() });
  const hit = () => page.evaluate(() => { const t = document.querySelector("#hull .hs-shield .hs-t"); return +(t.querySelector(".hs-hit").getBoundingClientRect().width / t.getBoundingClientRect().width).toFixed(2); });
  l.say({ shield: 1, faces: [1], health: 1 }); await shows(page, { hull: "100%", shield: "100%" });
  l.say({ shield: 0.6, faces: [0.6], health: 1 }); await shows(page, { hull: "100%", shield: "60%" }); expect(await hit()).toBeGreaterThan(0.6);
  await expect.poll(hit).toBe(0.6);
  l.say({ shield: 0.9, faces: [0.9], health: 1 }); await shows(page, { hull: "100%", shield: "90%" }); expect(await hit()).toBe(0.9);
  await page.emulateMedia({ reducedMotion: "reduce" });
  l.say({ shield: 0.2, faces: [0.2], health: 1 }); await shows(page, { hull: "100%", shield: "20%" }); expect(await hit()).toBe(0.2);
});

test("beside the ship diagram: words for the state, and one number per face only when the ship has four", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "ship" }) });
  const words = () => page.evaluate(() => [...document.querySelectorAll("#hull .hs-part > .hs-w")].map(e => e.textContent));
  l.say({ shield: 0.44, faces: [0.44], health: 0.18 }); await shows(page, { hull: "18%", shield: "44%" }); expect(await words()).toEqual(["Low", "Critical"]);
  l.say({ shield: 0, faces: [0, 0], health: 0.8 }); await shows(page, { hull: "80%", shield: "0%" }); expect(await words()).toEqual(["Down", ""]);
  l.say({ shield: 0.44, faces: [0.9, 0.1, 0.35, 0.41], health: 0.8 });
  await shows(page, { shield: "44%", face0: "90%", face1: "10%", face2: "35%", face3: "41%", hull: "80%" });
  const s = await seen(page); expect(s.face0.bar, "a healthy face keeps blue under a low total").toBe(BLUE); expect(s.face1.bar).not.toBe(BLUE); expect(s.face1.num).toBe(WHITE);
  await page.evaluate(() => { profile.settings.hullPlace = "bar"; hullPaint(); }); await shows(page, { hull: "80%", shield: "44%" });
});

test("what the game doesn't say is never drawn as 0, and odd messages are read with care", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() });
  l.say({}); await page.waitForTimeout(150); expect(await seen(page)).toBeNull();
  l.say({ shield: "0.5", faces: "x", health: 0.004 }); await shows(page, { hull: "1%" });   // a sliver is not gone
  l.say({ shield: 7, faces: [1, 1, 1, 1, 1, 1], health: 0.999 }); await shows(page, { hull: "99%", shield: "100%" });
  l.say({ shield: -1, faces: [null], health: {} }); await expect.poll(() => seen(page)).toBeNull();
});

test("NAV mode: a shield that is down raises no alarm", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "ship" }) });
  l.say({ shield: 0, faces: [0], health: 1, mode: "nav" }); await shows(page, { hull: "100%", shield: "0%" });
  expect((await seen(page)).shield.num).toBe(WHITE); await expect(page.locator("#hull")).toHaveClass(/calm/); await expect(page.locator("#hull")).not.toContainText("Down");
  l.say({ shield: 0, faces: [0], health: 1 }); await expect.poll(async () => (await seen(page)).shield.num).toBe(RED); await expect(page.locator("#hull")).not.toHaveClass(/calm/);
});

test("it goes with the ship: gone on foot, in Quantum, while the overlay hides and when Link stops", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() }); const full = { shield: 0.8, faces: [0.8], health: 0.8 }, both = { hull: "80%", shield: "80%" };
  l.say(full); await shows(page, both); l.say({}); await expect.poll(() => seen(page)).toBeNull();
  l.say(full); await shows(page, both); await page.evaluate(() => quantumAway(true)); expect(await seen(page)).toBeNull();
  await page.evaluate(() => quantumAway(false)); await shows(page, both);
  await page.evaluate(() => document.body.classList.add("link-hidden")); expect(await seen(page)).toBeNull();
  await page.evaluate(() => document.body.classList.remove("link-hidden")); await shows(page, both);
  l.raw({ t: "status", s: "waiting" }); await expect.poll(() => seen(page)).toBeNull();
  l.raw({ t: "status", s: "connected" }); l.say(full); await shows(page, both); l.close(); await expect.poll(() => seen(page)).toBeNull();
});

test("every position is on the screen and scales with it, whatever the editor's text size", async ({ app, page }) => {
  await open(app, page, { profile: V(), ...(await link(page), {}) });
  const box = () => page.evaluate(() => { hull.shield = hull.health = 1; hull.faces = [1, 1, 1, 1]; hullPaint(); const r = document.querySelector("#hull").getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  for (const place of ["bar", "ship", "hud"]) {
    await page.evaluate(p => { profile.settings.hullPlace = p; }, place);
    await page.setViewportSize({ width: 1920, height: 1080 }); await app.frames(3); const a = await box();
    await page.setViewportSize({ width: 3840, height: 2160 }); await app.frames(3); const b = await box();
    for (let i = 0; i < 4; i++) expect(Math.abs(b[i] - 2 * a[i]), `${place} at 4K`).toBeLessThan(3);
    await page.setViewportSize({ width: 3440, height: 1440 }); await app.frames(3); const u = await box();
    expect(u[0] >= 0 && u[1] >= 0 && u[0] + u[2] <= 3440 && u[1] + u[3] <= 1440, place + " on ultrawide").toBe(true);
    expect(Math.abs((u[0] - 1720) - (a[0] - 960) * 4 / 3), "as far from the crosshair").toBeLessThan(3);
    await page.setViewportSize({ width: 1920, height: 1080 }); await page.evaluate(() => { profile.settings.uiScale = "1.5"; applySettings(); }); await app.frames(3);
    const t = await box(); for (let i = 0; i < 4; i++) expect(Math.abs(t[i] - a[i]), `${place}, large editor text`).toBeLessThan(1.5);
    await page.evaluate(() => { profile.settings.uiScale = "auto"; applySettings(); });
  }
});

test("the switch and Position are in the Theme window, kept and shared, with a sample to place it by", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V({}) }); await page.evaluate(() => { setEditing(true); toggleThemeWin(true); });
  const row = page.locator("#theme-win .boost-row", { hasText: "Status Overlays" }), tile = n => row.getByRole("button", { name: n, exact: true });
  await expect(tile("Off")).toHaveAttribute("aria-pressed", "true"); await expect(tile("Bar")).toBeHidden(); expect(await seen(page)).toBeNull();
  await tile("On").click(); await expect.poll(() => l.asked).toEqual([true]); await shows(page, { hull: "84%", shield: "62%" });
  await expect(tile("Bar")).toHaveAttribute("aria-pressed", "true"); await tile("Crosshair").click(); await expect(page.locator("#hull")).toHaveClass("at-hud");
  await expect.poll(async () => { const s = (await app.profile()).settings; return [s.hullShield, s.hullPlace]; }).toEqual([true, "hud"]);
  expect(await page.evaluate(() => ["hullShield", "hullPlace"].every(k => SHARED_SETTINGS.includes(k)))).toBe(true);
  await page.evaluate(() => setEditing(false)); expect(await seen(page), "the sample never goes on stream").toBeNull();
  await page.evaluate(() => { profile.settings.hullPlace = "nowhere"; save(); }); expect(await page.evaluate(() => normalize({ ver: 3, widgets: [], settings: { hullPlace: "nowhere", hullShield: "yes" } }).settings.hullPlace)).toBeUndefined();
});
