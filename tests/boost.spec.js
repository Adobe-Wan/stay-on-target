// Glow on Boost (AdobeWan, 2026-12-27: "make bars that represent 'throttle' 'Glow' or have an activated effect when boost is being
// pressed"). The boost state comes from the game's telemetry; Link is simulated here: not verified on hardware.
const { test, expect } = require("./fixtures/app");

const W = (id, o, i) => ({ id, x: 100 + i * 150, y: 400, axes: {}, inv: {}, boost: true, ...o });
const V = () => ({ ver: 3, savedAt: 1, settings: { background: "solid" }, widgets: [W("bar", { type: "axis", label: "Throttle", push: { a: ["KeyS", "KeyW"] } }, 0), W("thr", { type: "throttle", label: "Main", push: { t: ["KeyS", "KeyW"] } }, 1),
  W("dial", { type: "axis", label: "THR", orient: "c", push: { a: ["KeyS", "KeyW"] } }, 2), W("ped", { type: "pedals", label: "Pedals", axisNames: "fwd" }, 3), W("roll", { type: "axis", label: "Roll", push: { a: ["KeyQ", "KeyE"] } }, 4), W("yaw", { type: "pedals", label: "Pedals", axisNames: "yaw" }, 5),
  { ...W("old", { type: "axis", label: "Throttle", push: { a: ["KeyS", "KeyW"] } }, 6), boost: undefined }] });
const on = { "joi.shipDetect": JSON.stringify({ on: true, agreed: true, mode: "custom", custom: { pilot: "show", foot: "show", gunner: "show", menu: "show" } }) };
async function helper(page) {
  const l = {};
  await page.routeWebSocket(/^ws:\/\/localhost:2943\/?$/, ws => {
    l.send = m => ws.send(JSON.stringify(m));
    ws.onMessage(() => {}); l.send({ t: "hello", v: 1, app: "Stay On Target Link", ver: "3.1.0" }); l.send({ t: "status", s: "connected" });
  });
  l.seat = (boost, state = "seated") => l.send({ t: "seat", state, role: state === "seated" ? "pilot" : "", cls: "", name: "", maker: "", vtype: "", landed: false, ...(boost === undefined ? {} : { boost }) });
  return l;
}
const glows = page => page.evaluate(() => profile.widgets.filter(w => runtime[w.id].canvas.classList.contains("boosting")).map(w => w.id));

test("every Throttle glows while the ship boosts, whatever its shape, and nothing changes size; a saved one stays as it was", async ({ app, page }) => {
  const l = await helper(page);
  await app.open({ profile: V(), storage: on });
  await expect.poll(() => page.evaluate(() => link.status)).toBe("connected");
  const boxes = () => page.evaluate(() => profile.widgets.map(boxOf)), rest = await boxes(), pic = () => page.evaluate(() => runtime.bar.canvas.toDataURL());
  await page.keyboard.down("KeyW"); await app.frames(4); const dull = await pic();
  l.seat(true); await expect.poll(() => glows(page)).toEqual(["bar", "thr", "dial", "ped"]);
  await app.frames(4); expect(await pic(), "the bar itself is drawn hot").not.toBe(dull); expect(await boxes()).toEqual(rest);
  l.seat(false); await expect.poll(() => glows(page)).toEqual([]);
  await app.frames(4); expect(await pic()).toBe(dull);
});

test("it goes out in a menu, when the link drops and with a Link that doesn't say", async ({ app, page }) => {
  const l = await helper(page);
  await app.open({ profile: V(), storage: on });
  await expect.poll(() => page.evaluate(() => link.status)).toBe("connected");
  for (const off of [() => l.seat(true, "menu"), () => l.send({ t: "status", s: "waiting" }), () => l.seat(undefined)]) {
    l.send({ t: "status", s: "connected" }); l.seat(true); await expect.poll(async () => (await glows(page)).length).toBe(4);
    off(); await expect.poll(() => glows(page)).toEqual([]);
  }
});

test("a new Throttle has it on; the switch shows the glow for a moment and is kept", async ({ app, page }) => {
  await app.open({ profile: V(), query: "?edit" });
  await page.evaluate(() => { setSelection(["old"]); renderPanel(); });
  const row = page.locator("#panel .trow", { hasText: "Glow on Boost" });
  await expect(row).toHaveCount(1);
  await row.locator(".lab").click();
  await expect.poll(() => glows(page)).toContain("old"); await expect.poll(() => glows(page), { timeout: 4000 }).toEqual([]);
  expect((await app.profile()).widgets.find(w => w.id === "old").boost).toBe(true);
  await page.evaluate(() => { setSelection(["roll"]); renderPanel(); });
  await expect(row).toHaveCount(0);
  await page.evaluate(() => { closeWelcome(); addPreset("hosas"); });
  expect(await page.evaluate(() => profile.widgets.filter(flysThrottle).map(w => w.boost))).toEqual([true]);
});
