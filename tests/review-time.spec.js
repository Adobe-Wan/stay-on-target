// Review counts the time an input is held, including the position it is still sitting at when Review opens.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");
const VID = h.DEV.virpil().id;

test("time held at full and at idle are both counted, up to the moment Review reads them", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [
    { id: "s", type: "stick", x: 100, y: 100, label: "S", match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {} },
    { id: "t", type: "throttle", x: 400, y: 100, label: "T", match: VID, nth: 0, axes: { t: 2 }, inv: {} }] }, devices: [h.DEV.virpil()] });
  // The throttle is set once and held while the stick keeps moving, as in flight.
  const hold = (tv, ms) => page.evaluate(async ([tv, ms]) => { const t0 = performance.now(); let i = 0;
    window.__fakeGP.set(0, { axes: { 2: tv } });
    while (performance.now() - t0 < ms) { window.__fakeGP.set(0, { axes: { 0: Math.sin(i++ / 5) * 0.5 } }); await new Promise(r => setTimeout(r, 16)); } }, [tv, ms]);
  await hold(1, 1500); await hold(-1, 1500);
  const st = await page.evaluate(() => reviewStats(profile.widgets[1]));
  expect(st.total).toBeGreaterThan(2.4);
  expect(st.full).toBeGreaterThan(0.35); expect(st.full).toBeLessThan(0.65);
  expect(st.rest).toBeGreaterThan(0.35); expect(st.rest).toBeLessThan(0.65);
});
