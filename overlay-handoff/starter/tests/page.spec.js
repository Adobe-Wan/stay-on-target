// The page against a stand-in for the host, in headless Chromium. It can't prove anything about real controllers, the
// real window or G-Sync: see docs/CHECK-ON-YOUR-PC.md in the handoff kit.
const { test, expect } = require("@playwright/test");
const path = require("path");
const { pathToFileURL } = require("url");
const PAGE = pathToFileURL(path.join(__dirname, "../web/overlay.html")).href;

// Opens the page as the app does: ?overlay, window.ipc, and a record of what the page told the host.
async function openInApp(page) {
  await page.addInitScript(() => { window.sent = []; window.ipc = { postMessage: m => window.sent.push(JSON.parse(m)) }; });
  await page.goto(PAGE + "?overlay");
}
const pad = (a, n = 1, b = [0, 1]) => [{ i: 0, id: "Test Stick (Vendor: 231d Product: 0200)", m: "", a, b, n }];

test("tells the host its keys and that it is ready, and says how to begin", async ({ page }) => {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await openInApp(page);
  expect(await page.evaluate(() => sent)).toEqual([{ t: "keys", codes: ["KeyW", "KeyA", "KeyS", "KeyD", "Space"] }, { t: "ready" }]);
  await expect(page.locator("#hint")).toContainText("Ctrl+Alt+O");
  await page.evaluate(() => document.fonts.load('14px "Barlow"'));
  expect(await page.evaluate(() => document.fonts.check('14px "Barlow"'))).toBe(true);
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  expect(errors).toEqual([]);
});

test("draws the host's controllers and drops one that is unplugged", async ({ page }) => {
  await openInApp(page);
  await page.evaluate(p => overlayHost.pads(p), pad([-1, 0, 1]));
  await expect(page.locator(".axis__value")).toHaveText(["0%", "50%", "100%"]);
  await expect(page.locator(".pad__buttons")).toHaveText("Buttons 2");
  await expect(page.locator(".pad__name")).toHaveText("Test Stick");
  const before = await page.locator('[data-id="controllers"]').boundingBox();
  await page.evaluate(p => overlayHost.pads(p), pad([1, 1, -1], 2, [0, 0]));
  await expect(page.locator(".axis__value")).toHaveText(["100%", "100%", "0%"]);
  expect(await page.locator('[data-id="controllers"]').boundingBox()).toEqual(before);
  await page.evaluate(() => overlayHost.pads([]));
  await expect(page.locator(".pad")).toHaveCount(0);
});

test("asks for no frames while nothing moves", async ({ page }) => {
  await openInApp(page);
  await page.evaluate(p => overlayHost.pads(p), pad([0, 0]));
  await page.waitForTimeout(200);
  const frames = await page.evaluate(async () => {
    let n = 0;
    const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = f => { n++; return raf(f); };
    await new Promise(r => setTimeout(r, 500));
    return n;
  });
  expect(frames).toBe(0);
});

test("lights the host's keys and lets go of them", async ({ page }) => {
  await openInApp(page);
  await page.evaluate(() => overlayHost.keys([["KeyW", true]]));
  await expect(page.locator(".key.down")).toHaveText(["W"]);
  await page.evaluate(() => overlayHost.keys([["KeyW", false]]));
  await expect(page.locator(".key.down")).toHaveCount(0);
});

test("edit opens from the host, moves a widget, closes from the page and is remembered", async ({ page }) => {
  await openInApp(page);
  await page.evaluate(() => { overlayHost.edit(true); sent.length = 0; });
  await expect(page.locator("#editor")).toBeVisible();
  const keys = page.locator('[data-id="keys"]'), box = await keys.boundingBox();
  await page.mouse.move(box.x + 8, box.y + 8);
  await page.mouse.down();
  await page.mouse.move(box.x + 208, box.y - 92, { steps: 4 });
  await page.mouse.up();
  await page.locator("#done").click();
  await expect(page.locator("#editor")).toBeHidden();
  expect(await page.evaluate(() => sent)).toEqual([{ t: "edit", on: false }]);
  await page.reload();
  const now = await keys.boundingBox();
  expect([now.x, now.y]).toEqual([box.x + 200, box.y - 100]);
});

test("the ship is off until the player turns it on, then follows the telemetry", async ({ page }) => {
  let sockets = 0;
  await page.routeWebSocket("ws://localhost:2943", ws => {
    sockets++;
    ws.send(JSON.stringify({ t: "hello", v: 1, app: "test", ver: "0" }));
    ws.send(JSON.stringify({ t: "status", s: "connected" }));
    ws.send(JSON.stringify({ t: "seat", state: "seated", role: "pilot", cls: "AEGS_Gladius", name: "Aegis Gladius", maker: "Aegis Dynamics", vtype: "spaceship" }));
  });
  await openInApp(page);
  await page.waitForTimeout(200);
  expect(sockets).toBe(0);
  await page.evaluate(() => overlayHost.edit(true));
  await page.locator("#telemetry").check();
  await expect(page.locator("#ship")).toHaveText("Aegis Gladius");
});

test("works without the host, as in a browser or OBS", async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.locator("#hint")).toBeHidden();
  await page.keyboard.down("KeyW");
  await expect(page.locator(".key.down")).toHaveText(["W"]);
  await page.keyboard.up("KeyW");
  await expect(page.locator(".key.down")).toHaveCount(0);
});
