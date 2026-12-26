// Bindings that come from Star Citizen. AdobeWan approved it on hardware (2026-12-23: "tested today. Stick detection
// works, binding detection works"). Stay On Target Link is simulated; the readings are what its file gives.
const { test, expect } = require("./support/golden");

const dev = (name, vid, pid, n) => ({ id: `${name} (Vendor: ${vid} Product: ${pid})`, axes: Array(n).fill(0), buttons: 32 });
const LEFT = dev("Left Stick", "3344", "0201", 9), RIGHT = dev("Right Stick", "3344", "40c8", 9), PEDALS = dev("Pedals", "231d", "011f", 3);
const job = (d, i, a, v = false) => ({ d, i, a, v, n: "Controller" });
const JOBS = { pitch: job("3344:40c8", 1, 1), yaw: job("3344:40c8", 1, 0), roll: job("3344:0201", 2, 2), lr: job("3344:0201", 2, 0),
  updown: job("3344:0201", 2, 1, true), fwd: job("231d:011f", 3, 0, true) };

async function link(page) {
  await page.routeWebSocket(/^ws:\/\/localhost:2943\/bindings$/, ws => {
    ws.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "0.2.0", binds: true }));
    ws.send(JSON.stringify({ t: "binds", s: "ok", jobs: JOBS }));
  });
}
async function useBindings(page) {
  await page.getByRole("button", { name: "Use My Star Citizen Bindings" }).click();
  // What it reads is said beside the button since the four-screen setup (2026-12-24): no second dialog.
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
}
async function follows(g) {
  await g.set(0, { axes: { 0: 1, 2: 1 } });
  expect((await g.see("Strafe")).percents, "strafe right").toContain(100);
  expect((await g.see("Roll")).percents, "roll right").toContain(100);
  await g.set(1, { axes: { 0: 1 } });
  expect((await g.see("Pitch / Yaw")).percents, "yaw right").toContain(100);
  await g.set(2, { axes: { 0: -1 } });
  expect((await g.see("Throttle")).percents, "throttle forward, inverted in the game").toContain(100);
}

test.describe("bindings from Star Citizen", () => {
  test("first run: Use My Star Citizen Bindings binds every flight job without moving a control", async ({ g, page }) => {
    await link(page);
    await g.open({ devices: [LEFT, RIGHT, PEDALS] });
    await useBindings(page);
    await follows(g);
  });

  test("a pilot with a layout is offered Star Citizen's bindings in the editor, and keeps the old profile", async ({ g, page }) => {
    await link(page);
    await g.open({ devices: [LEFT, RIGHT, PEDALS], profile: { ver: 3, savedAt: 1, settings: {}, widgets: [{ id: "r1", type: "axis", label: "My Roll", orient: "c", x: 300, y: 300, match: RIGHT.id, nth: 0, axes: { a: 4 }, inv: {} }] } });
    await g.settle();
    await useBindings(page);
    await follows(g);
    await page.waitForTimeout(400);
    const saved = await g.stored();
    expect(saved.layouts.list.length).toBe(2);
    expect(JSON.stringify(saved.layouts.list), "the old profile and its binding are still there").toContain("My Roll");
  });
});
