// Keycap widgets while you fly, in OBS (AdobeWan, 2026-12-21: "can we really not display key presses? There has to be
// a way."): Stay On Target Link reads only the keys the layout's keycap widgets show and sends their up / down
// changes. A simulated Link (Playwright's WebSocket route) stands in; the real helper reading keys while Star Citizen
// has focus is NOT verified here (not verified on hardware).
const { test, expect } = require("./fixtures/app");

const LINK = /^ws:\/\/localhost:2943\/?$/;
const ON = { "joi.shipDetect": JSON.stringify({ on: true, agreed: true }) };
const key = (id, code, x) => ({ id, type: "button", label: code.replace(/^Key/, ""), key: code, button: 0, shape: "keycap", x, y: 900 });
const wasd = () => ({ ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [key("w", "KeyW", 900), key("s", "KeyS", 960), key("sp", "Space", 1020)] });
async function helper(page) {
  const h = { sent: [], ws: null };
  await page.routeWebSocket(LINK, ws => {
    h.ws = ws; ws.onMessage(m => h.sent.push(JSON.parse(m)));
    ws.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "0.2.0" }));
    ws.send(JSON.stringify({ t: "status", s: "connected" }));
  });
  h.send = m => h.ws.send(JSON.stringify(m));
  return h;
}
const lit = page => page.evaluate(() => profile.widgets.filter(w => keysDown.has(w.key)).map(w => w.key).sort());

test("with Ship Detection on, the overlay asks Link for its keycaps' keys only, and lights them from Link's changes", async ({ app, page }) => {
  const link = await helper(page);
  await app.open({ profile: wasd(), storage: ON });
  await expect.poll(() => link.sent.find(m => m.t === "watch")).toEqual({ t: "watch", codes: ["KeyS", "KeyW", "Space"] });
  link.send({ t: "kd", c: "KeyW", d: true });
  await expect.poll(() => lit(page)).toEqual(["KeyW"]);
  await expect.poll(() => page.evaluate(() => runtime.w.root.classList.contains("on"))).toBe(true);   // the keycap lights
  link.send({ t: "kd", c: "KeyQ", d: true });   // not on this layout: ignored
  link.send({ t: "kd", c: "KeyW", d: false });
  await expect.poll(() => lit(page)).toEqual([]);
});

test("Show Keys While You Fly off sends an empty list and ignores key messages; Link going away releases held keys", async ({ app, page }) => {
  const link = await helper(page);
  await app.open({ profile: wasd(), storage: ON });
  await expect.poll(() => link.sent.some(m => m.t === "watch")).toBe(true);
  link.send({ t: "kd", c: "Space", d: true });
  await expect.poll(() => lit(page)).toEqual(["Space"]);
  await page.evaluate(() => { linkCfg.keys = false; saveLink(); linkSendWatch(); linkReleaseKeys(); });
  await expect.poll(() => link.sent.filter(m => m.t === "watch").at(-1)).toEqual({ t: "watch", codes: [] });
  expect(await lit(page)).toEqual([]);
  link.send({ t: "kd", c: "KeyW", d: true });
  await page.waitForTimeout(300);
  expect(await lit(page)).toEqual([]);
  await page.evaluate(() => { linkCfg.keys = true; linkSendWatch(); });
  link.send({ t: "kd", c: "KeyW", d: true });
  await expect.poll(() => lit(page)).toEqual(["KeyW"]);
  await page.evaluate(() => link.ws.close());
  await expect.poll(() => lit(page)).toEqual([]);
});

test("Ship Detection off: the page never opens the link, even with keycaps", async ({ app, page }) => {
  let opened = 0; await page.routeWebSocket(LINK, () => { opened++; });
  await app.open({ profile: wasd() });
  await page.waitForTimeout(500);
  expect(opened).toBe(0);
});
