// Reset to Ship Layout (design spec, 2026-12-18: "Add Reset to Ship Layout on a widget that came from one, so trying a
// setting is safe"): the button puts back what the look set, keeps the binding, and is one Undo step.
const { test, expect } = require("./fixtures/app");
test.use({ viewport: { width: 1920, height: 1080 } });

test("trying settings on a ship layout's widget, then Reset to Ship Layout, gives the look's widget back with its binding", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [] }, query: "?edit" });
  await page.evaluate(() => { closeWelcome(); openShips(); });
  await page.click('#ships-list button[data-ship-pick="ship-anvil-f7a-hornet-mk-ii"]');
  await page.click("#ships [data-ships=next]");
  await page.click("#ships [data-ships=next]");
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  const snap = () => page.evaluate(() => { const w = profile.widgets.find(w => w.label === "Roll"); const o = JSON.parse(JSON.stringify(w)); return { o, box: boxOf(w) }; });
  const before = await snap();
  await page.evaluate(() => { const w = profile.widgets.find(w => w.label === "Roll"); w.match = "Fake Stick (Vendor: 1234 Product: 5678)"; w.axes = { a: 3 };
    w.border = "#ff0000"; w.frame = { ...w.frame, k: "hexagon" }; w.boxW = 200; w.x += 40; refreshWidget(w); positionWidget(w); saveStep(); setSelection([w.id]); });
  await page.getByRole("button", { name: "Reset to Ship Layout" }).click();
  const after = await snap();
  expect(after.o.match).toBe("Fake Stick (Vendor: 1234 Product: 5678)");
  expect(after.o.axes).toEqual({ a: 3 });
  const strip = o => { const c = { ...o }; for (const k of ["match", "axes", "nth", "slot", "inv"]) delete c[k]; return c; };
  expect(strip(after.o)).toEqual(strip(before.o));
  expect(after.box).toEqual(before.box);
  await page.keyboard.press("Control+z");
  expect(await page.evaluate(() => profile.widgets.find(w => w.label === "Roll").border)).toBe("#ff0000");
});

test("a widget that did not come from a ship layout has no Reset to Ship Layout", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [{ id: "s1", type: "stick", x: 400, y: 300, label: "Stick", axes: {}, inv: {} }] }, query: "?edit" });
  await page.evaluate(() => { setSelection([profile.widgets[0].id]); });
  await expect(page.getByRole("button", { name: "Reset to Ship Layout" })).toHaveCount(0);
});
