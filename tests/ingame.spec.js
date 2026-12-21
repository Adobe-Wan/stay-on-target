// Stay On Target In-Game (ingame/): the same page in a transparent, click-through window over the game, without OBS
// (AdobeWan, 2026-12-20: "Start development on the overlay standalone EXE version that does not use OBS ... make sure
// that the anti-aliasing/quality on the widgets is nice and smooth. I use 4K - but we need to support 1440p, 1080p,
// 3440x1440, and super ultrawide resolutions."). The app opens the page with ?ingame and gives it window.ipc; here a
// stand-in records what the page tells the app. The window itself (click-through, focus, G-Sync) needs Windows and is
// covered by the test steps on AdobeWan's PC, not here.
const { test, expect } = require("./fixtures/app");

const fakeIpc = page => page.addInitScript(() => {
  window.__said = [];
  window.ipc = { postMessage: m => window.__said.push(JSON.parse(m)) };
});
const said = page => page.evaluate(() => window.__said);
const SHIP = "ship-kruger-l-22-alpha-wolf";

test("in-game mode: transparent in the editor too, no cockpit capture, says ready and edit to the app", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame&edit" });
  await expect(page.locator("body")).toHaveClass(/ingame/);
  await expect(page.locator("body")).not.toHaveClass(/preview/);
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  await expect(page.locator("#capture-btn")).toBeHidden();
  await expect(page.locator("#preview-chip")).toBeHidden();
  const s = await said(page);
  expect(s).toContainEqual({ t: "edit", on: true });
  expect(s).toContainEqual({ t: "ready" });
  await page.evaluate(() => setEditing(false));
  expect((await said(page)).at(-1)).toEqual({ t: "edit", on: false });
  // The app's Edit Layout hotkey opens the editor through sotInGame.edit; it doesn't echo a second message.
  await page.evaluate(() => sotInGame.edit(true));
  await expect(page.locator("body")).toHaveClass(/editing/);
});

test("without ?ingame, or without the app, nothing changes: the OBS and browser page is as before", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?edit" });
  await expect(page.locator("body")).not.toHaveClass(/ingame/);
  await expect(page.locator("#capture-btn")).toBeVisible();
  expect(await said(page)).toEqual([]);
  expect(await page.evaluate(() => typeof window.sotInGame)).toBe("undefined");
});

test("keycaps: the page asks for just its widgets' keys, and the app's key changes light them", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame&edit" });
  await page.evaluate(() => { closeWelcome(); addWasd(); setEditing(false); });
  const keys = (await said(page)).filter(m => m.t === "keys").at(-1);
  expect(keys.codes).toEqual(["KeyA", "KeyD", "KeyS", "KeyW"]);
  await page.evaluate(() => sotInGame.keys([["KeyW", true]]));
  await expect.poll(() => page.evaluate(() => keysDown.has("KeyW"))).toBe(true);
  await page.evaluate(() => sotInGame.keys([["KeyW", false], [5, true], "bad"]));
  await expect.poll(() => page.evaluate(() => keysDown.size)).toBe(0);
});

for (const [w, h, dpr] of [[1920, 1080, 1], [2560, 1440, 1], [3440, 1440, 1], [5120, 1440, 1], [3840, 2160, 1], [3840, 2160, 1.5], [2560, 1440, 1.25]]) test.describe(`${w} x ${h} at ${dpr}x`, () => {
  test.use({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  test("widget drawings sit on whole screen pixels, one bitmap pixel per screen pixel", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    await page.evaluate(id => { closeWelcome(); addPreset(id, { look: "panel" }); closeWizard(); setEditing(false); }, SHIP);
    await page.waitForTimeout(200);
    const r = await page.evaluate(() => {
      const d = devicePixelRatio, out = [];
      for (const c of document.querySelectorAll("#stage canvas")) {
        const b = c.getBoundingClientRect(); if (!b.width) continue;
        out.push({ x: b.x * d, y: b.y * d, w: b.width * d, bw: c.width });
      }
      return out;
    });
    expect(r.length).toBeGreaterThan(0);
    const bad = r.filter(c => Math.abs(c.x - Math.round(c.x)) > 0.02 || Math.abs(c.y - Math.round(c.y)) > 0.02 || Math.abs(c.w - c.bw) > 0.05);
    expect(bad).toEqual([]);
  });
});

// The game draws the cockpit the same height on a wider screen and adds view at the sides, so a ship layout keeps its
// place on the cockpit: same distance from the middle and from the bottom, in screen heights, as on 16:9.
test.describe("ultrawide ship layout", () => {
  const spot = async (page, w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(id => { addPreset(id, { look: "panel" }); closeWizard(); }, SHIP);
    await page.waitForTimeout(150);
    return page.evaluate(() => {
      const C = canvasSize(), u = unionBox(profile.widgets.filter(x => x.group));
      return { dx: (u.x + u.w / 2 - C.w / 2) / C.h, bottom: (C.h - u.y - u.h) / C.h, w: u.w / C.h };
    });
  };
  test("3440 x 1440 and 5120 x 1440 put it where 16:9 does, not stretched outward", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    await page.evaluate(() => closeWelcome());
    const base = await spot(page, 1920, 1080);
    for (const [w, h] of [[3440, 1440], [5120, 1440]]) {
      const s = await spot(page, w, h);
      expect(Math.abs(s.dx - base.dx), `${w} x ${h} middle`).toBeLessThan(0.01);
      expect(Math.abs(s.bottom - base.bottom), `${w} x ${h} bottom`).toBeLessThan(0.01);
      expect(Math.abs(s.w - base.w), `${w} x ${h} width`).toBeLessThan(0.01);
    }
  });
});
