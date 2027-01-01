// A picked group is resized by its corners: its widgets and the space between them scale, padding doesn't (AdobeWan,
// 2026-12-31: "Keep the padding fixed").
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

const VID = h.DEV.virpil().id;
const base = (id, x, y, more) => ({ id, x, y, label: id, match: VID, nth: 0, inv: {}, group: "ship", showValues: false, showTitle: false, ...more });
const stick = (id, x, more = {}) => base(id, x, 400, { type: "stick", axes: { x: 0, y: 1 }, pad: 8, boxW: 120, boxH: 120, dims: { d: 96 }, ...more });
const bar = (id, y, more = {}) => base(id, 700, y, { type: "axis", axes: { a: 2 }, orient: "h", pad: 8, boxW: 120, boxH: 48, inner: ["row"], ...more });
const open = (app, styles, ws = [stick("left", 540), bar("roll", 400), bar("thr", 460), stick("right", 860)]) => app.open({ profile: { ver: 3, savedAt: 1,
  settings: { scaleMode: "manual", scale: 1, gridSnap: false, groupStyles: styles }, widgets: ws }, devices: [h.DEV.virpil()], query: "?edit" });
const boxes = page => page.evaluate(() => Object.fromEntries([...profile.widgets.map(w => [w.id, boxOf(w)]), ...Object.keys(profile.settings.groupStyles).map(g => ["#" + g, groupBox(g)])]));
const pick = (page, ids) => page.evaluate(ids => setSelection(ids || profile.widgets.map(w => w.id)), ids);
const pull = async (page, corner, dx, dy, key) => {
  const b = await page.locator(`#resize i[data-c=${corner}]`).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y); await page.mouse.down(); if (key) await page.keyboard.down(key); await page.mouse.move(x + dx, y + dy, { steps: 4 }); await page.mouse.up(); if (key) await page.keyboard.up(key);
};
const right = b => b.x + b.w, low = b => b.y + b.h, near = (a, b, d = 1) => expect(Math.abs(a - b), `${a} and ${b}`).toBeLessThanOrEqual(d);

for (const [name, dx] of [["bigger", 180], ["smaller", -150]]) test(`a corner makes the whole group ${name}: spacing scales, padding and the opposite corner stay, and one Undo puts it back`, async ({ app, page }) => {
  await open(app, { ship: { on: true, pad: 16 }, row: { on: true, pad: 12 } }); await pick(page);
  const a = await boxes(page), saved = await page.evaluate(() => JSON.stringify([profile.widgets, profile.settings.groupStyles]));
  await pull(page, "se", dx, dx > 0 ? 0 : -400); const b = await boxes(page), k = await page.evaluate(() => profile.widgets[0].size);
  expect(dx > 0 ? k > 1.2 : k < 0.8).toBe(true);
  near(b["#ship"].w, a["#ship"].w + dx, 4); near(b["#ship"].x, a["#ship"].x, 0); near(b["#ship"].y, a["#ship"].y, 0);
  near(b.left.w, (120 - 16) * k + 16, 2);   // its own padding too
  near(b.left.x - b["#ship"].x, 16); near(right(b["#ship"]) - right(b.right), 16);
  near(b.roll.x - b["#row"].x, 12); near(b.roll.y - b["#row"].y, 12); near(low(b["#row"]) - low(b.thr), 12);
  const gap = o => [o["#row"].x - right(o.left), o.right.x - right(o["#row"])];
  near(gap(b)[0], gap(a)[0] * k); near(gap(b)[1], gap(b)[0], 0); near(b.thr.y - low(b.roll), (a.thr.y - low(a.roll)) * k);
  expect(await page.evaluate(() => Object.values(profile.settings.groupStyles).map(s => s.pad))).toEqual([16, 12]);
  await page.evaluate(() => undo()); expect(await page.evaluate(() => JSON.stringify([profile.widgets, profile.settings.groupStyles]))).toBe(saved);
});

test("the other corners, Ctrl from the center, the limits, and an inner group by itself", async ({ app, page }) => {
  await open(app, { ship: { on: true, pad: 16 }, row: { on: true, pad: 12 } }); await pick(page);
  await expect(page.locator("#resize i:visible")).toHaveCount(4);
  let a = await boxes(page); await pull(page, "nw", -100, 0); let b = await boxes(page);
  near(right(b["#ship"]), right(a["#ship"]), 0); near(low(b["#ship"]), low(a["#ship"]), 0); near(b["#ship"].x, a["#ship"].x - 100, 4);
  a = b; await pull(page, "se", -40, -400, "Control"); b = await boxes(page);
  near(b["#ship"].x + b["#ship"].w / 2, a["#ship"].x + a["#ship"].w / 2); near(b["#ship"].w, a["#ship"].w - 80, 4);
  await pull(page, "se", -2000, -2000); expect(await page.evaluate(() => Math.min(...profile.widgets.map(w => w.size)))).toBe(0.5);
  await pick(page, ["roll", "thr"]); a = await boxes(page); await pull(page, "se", 60, 0); b = await boxes(page);
  expect([b.left, b.right]).toEqual([a.left, a.right]); expect(b.roll.w).toBeGreaterThan(a.roll.w); near(b["#row"].x, a["#row"].x, 0);
});

test("an Auto Layout group scales its gap, and nothing moves on when the corner is let go or the page reloads", async ({ app, page }) => {
  await open(app, { ship: { on: true, pad: 16, auto: { dir: "row", gap: 24, align: "c" } }, row: { on: true, pad: 12, auto: { dir: "col", gap: 16, align: "c" } } }); await pick(page);
  await page.evaluate(() => { for (const g of ["row", "ship"]) { autoSeen.delete(g); layOutGroup(g); } save(); placeResize(); });
  await pull(page, "se", 200, 0); const b = await boxes(page), k = await page.evaluate(() => profile.widgets[0].size), gaps = await page.evaluate(() => ["ship", "row"].map(g => autoOf(g).gap));
  near(gaps[0], 24 * k, 0.6); near(gaps[1], 16 * k, 0.6); expect(k).toBeGreaterThan(1.2);
  near(b["#row"].x - right(b.left), gaps[0], 0); near(b.thr.y - low(b.roll), gaps[1], 0);
  await page.evaluate(() => save()); expect(await boxes(page)).toEqual(b);
  await app.flushSave(); await app.reload("?edit"); expect(await boxes(page)).toEqual(b);
});

test("Reset to Ship Layout gives a resized ship its own size back", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit" });
  await page.evaluate(() => { closeWelcome(); addPreset("ship-aegis-gladius"); closeWizard(); setSelection(profile.widgets.map(w => w.id)); });
  const look = () => page.evaluate(() => profile.widgets.map(w => [w.label, boxOf(w), w.size || 1])), a = await look();
  await pull(page, "nw", -140, 0); expect(await look()).not.toEqual(a);
  await page.locator("#panel button", { hasText: "Reset to Ship Layout" }).click(); if (await page.locator("#confirm [data-confirm=yes]").isVisible()) await page.click("#confirm [data-confirm=yes]");
  expect(await look()).toEqual(a);
});
