// Auto Layout for a group (AdobeWan, 2026-12-30: "Reference figma for how groups/autolayout can be used for positioning or
// styling"): one gap between a group's parts, kept as they are resized, removed or reordered, with the middle holding still.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

const VID = h.DEV.virpil().id;
const bar = (id, x, y, o = {}) => ({ id, type: "axis", x, y, label: id, match: VID, nth: 0, axes: { a: 2 }, inv: {}, orient: "h", group: "ship", ...o });
const open = (app, widgets, groupStyles) => app.open({ profile: { ver: 3, savedAt: 1, settings: { gridSnap: false, ...(groupStyles && { groupStyles }) }, widgets }, devices: [h.DEV.virpil()], query: "?edit" });
const row = () => [bar("a", 400, 400), bar("b", 800, 400), bar("c", 1200, 400)];
const boxes = (page, ids) => page.evaluate(ids => ids.map(i => boxOf(profile.widgets.find(w => w.id === i))), ids);
const gaps = (bs, p = "x", n = "w") => bs.slice(1).map((b, i) => b[p] - bs[i][p] - bs[i][n]);
const middle = bs => { const x = Math.min(...bs.map(b => b.x)), r = Math.max(...bs.map(b => b.x + b.w)); return (x + r) / 2; };
const pick = (page, ids, tab = "group") => page.evaluate(([ids, tab]) => { panelTab = groupPanelTab = tab; setSelection(ids); }, [ids, tab]);
const flip = page => page.locator("#panel .trow", { hasText: "Auto Layout" }).locator(".lab").click();
const slide = (page, name, v) => page.locator(`#panel input[aria-label="${name}"]`).first().evaluate((r, v) => { r.value = v; r.dispatchEvent(new Event("input")); }, v);
const saved = page => page.evaluate(() => profile.settings.groupStyles);

test("it starts off; on, it keeps one gap round a middle that holds still, and one Undo takes back an edit and what moved", async ({ app, page }) => {
  await open(app, row());
  const start = await boxes(page, ["a", "b", "c"]);
  expect(await saved(page)).toBeUndefined();
  await pick(page, ["a"], "layout"); await slide(page, "Size", 150);
  expect((await boxes(page, ["b", "c"]))).toEqual(start.slice(1));   // off: nothing makes room
  await page.evaluate(() => undo()); await pick(page, ["a", "b", "c"]);
  await flip(page); await slide(page, "Gap", 24);
  expect(await saved(page)).toEqual({ ship: { auto: { dir: "row", gap: 24, align: "c" } } });
  const on = await boxes(page, ["a", "b", "c"]);
  expect(gaps(on)).toEqual([24, 24]);
  expect(Math.abs(middle(on) - middle(start))).toBeLessThanOrEqual(0.5);
  await pick(page, ["a"], "layout");
  for (const v of [120, 160, 200, 250]) await slide(page, "Size", v);
  const big = await boxes(page, ["a", "b", "c"]);
  expect(big[0].w).toBeGreaterThan(on[0].w); expect(gaps(big)).toEqual([24, 24]);
  expect(Math.abs(middle(big) - middle(on))).toBeLessThanOrEqual(1);
  await page.evaluate(() => { hist.at = 0; });
  await slide(page, "Size", 60); await page.evaluate(() => undo());
  expect(await boxes(page, ["a", "b", "c"])).toEqual(big);
  await pick(page, ["b"]); await page.keyboard.press("Delete");
  const two = await boxes(page, ["a", "c"]);
  expect(gaps(two)).toEqual([24]); expect(Math.abs(middle(two) - middle(big))).toBeLessThanOrEqual(1);
  await page.evaluate(() => writeNow()); await app.reload("?edit");
  expect(await boxes(page, ["a", "c"])).toEqual(two); expect((await saved(page)).ship.auto.gap).toBe(24);
});

test("drag or an arrow key changes the order, dragging the whole group moves it, and stacking keeps the order", async ({ app, page }) => {
  await open(app, row(), { ship: { auto: { dir: "row", gap: 16, align: "c" } } });
  const order = () => page.evaluate(() => [...profile.widgets].sort((a, b) => a.x - b.x || a.y - b.y).map(w => w.id).join(""));
  const center = id => page.evaluate(id => { const r = runtime[id].root.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, id);
  await pick(page, ["a", "b", "c"]); await slide(page, "Gap", 20);
  const mid = middle(await boxes(page, ["a", "b", "c"]));
  await page.evaluate(() => setSelection(["a"]));
  const a = await center("a"), b = await center("b");
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move((a.x + b.x) / 2, a.y + 30, { steps: 4 }); await page.mouse.move(b.x + 20, a.y + 30, { steps: 6 });
  expect(await page.evaluate(() => boxOf(profile.widgets[1]).x < boxOf(profile.widgets[0]).x)).toBe(true);   // b made room already
  await page.mouse.up();
  expect(await order()).toBe("bac"); let bs = await boxes(page, ["b", "a", "c"]);
  expect(gaps(bs)).toEqual([20, 20]); expect(new Set(bs.map(b => b.y + b.h / 2)).size).toBe(1); expect(Math.abs(middle(bs) - mid)).toBeLessThanOrEqual(1);
  await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press("ArrowRight");
  expect(await order()).toBe("bca");
  await page.keyboard.press("ArrowUp"); expect(await order()).toBe("bca");
  await page.evaluate(() => setSelection(["a", "b", "c"]));
  const was = await boxes(page, ["b", "c", "a"]);
  await page.keyboard.press("Shift+ArrowUp"); await page.keyboard.press("ArrowRight");
  expect(await boxes(page, ["b", "c", "a"])).toEqual(was.map(b => ({ ...b, x: b.x + 1, y: b.y - 10 })));
  await pick(page, ["a", "b", "c"]); await page.locator('#panel [aria-label="Direction"] [data-v="col"]').click();
  bs = await boxes(page, ["b", "c", "a"]); expect(gaps(bs, "y", "h")).toEqual([20, 20]);
  await page.locator('#panel [aria-label="Alignment"] [data-v="s"]').click();
  expect(new Set((await boxes(page, ["b", "c", "a"])).map(b => b.x)).size).toBe(1);
});

test("a group in the group counts with its background, and nothing moves outside Edit Mode", async ({ app, page }) => {
  const ws = [bar("a", 300, 400), bar("r", 700, 380, { inner: ["mid"] }), bar("t", 700, 480, { inner: ["mid"] }), bar("c", 1100, 400)];
  await open(app, ws, { ship: { auto: { dir: "row", gap: 12, align: "c" } }, mid: { on: true, pad: 8, auto: { dir: "col", gap: 0, align: "c" } } });
  const loaded = await boxes(page, ["a", "r", "t", "c"]); expect(loaded.map(b => b.x)).toEqual([300, 700, 700, 1100]);   // opening moves nothing
  await pick(page, ["r", "t"]); await slide(page, "Padding", 16);
  const parts = () => page.evaluate(() => partsOf("ship").map(u => u.b).sort((a, b) => a.x - b.x));
  expect(gaps(await parts())).toEqual([12, 12]);
  await pick(page, ["r"], "layout"); await slide(page, "Size", 180);
  expect(gaps(await parts())).toEqual([12, 12]); expect(gaps(await boxes(page, ["r", "t"]), "y", "h").every(g => g >= 0)).toBe(true);
  const before = await boxes(page, ["a", "r", "t", "c"]);
  await page.evaluate(() => { setEditing(false); profile.widgets[0].size = 2; refreshWidget(profile.widgets[0]); save(); });
  expect((await boxes(page, ["r", "t", "c"]))).toEqual(before.slice(1));
});

test("Auto Layout stands in for Arrange on a group, and what it decides can't be set elsewhere", async ({ app, page }) => {
  await open(app, row()); await pick(page, ["a", "b", "c"], "layout");
  await expect(page.locator("#sec-arrange")).toHaveCount(0); await expect(page.locator("#sec-rows")).toHaveCount(1);
  await expect(page.locator('#panel [aria-label="Align to screen"] button:enabled')).toHaveCount(6);   // a whole group is one object
  await pick(page, ["a", "b", "c"]); await flip(page); await pick(page, ["a", "b", "c"], "layout");
  await expect(page.locator("#sec-rows")).toHaveCount(0); await expect(page.locator('#panel [aria-label="Align to screen"] button:enabled')).toHaveCount(6);
  await expect(page.locator('#panel [data-pos="x"]')).toBeEnabled();
  await pick(page, ["a"], "layout"); await expect(page.locator('#panel [data-pos="x"]')).toBeDisabled();
  await expect(page.locator("#panel")).toContainText("Auto Layout on Group of 3 sets the position");
  await pick(page, ["a", "b", "c"]); await flip(page); expect(await saved(page)).toBeUndefined();
});

test("a ship's group: turning it on moves nothing much, and a Display Style switch keeps the ship's own spots", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [] }, devices: [h.DEV.virpil()], query: "?edit", storage: { "joi.game": "space" } });
  await page.evaluate(() => { closeWelcome(); addPreset("ship-aegis-gladius"); closeWizard(); });
  const spots = () => page.evaluate(() => Object.fromEntries(profile.widgets.map(w => [w.label, [w.x, w.y]]))), all = () => page.evaluate(() => { panelTab = "group"; setSelection(profile.widgets.map(w => w.id)); });
  const plain = {}; for (const k of ["proj", "panel"]) { await page.evaluate(k => setShipLook(k, { force: true, keep: true }), k); plain[k] = await spots(); }
  await all(); await flip(page);
  const on = await spots(); for (const k in on) for (const i of [0, 1]) expect(Math.abs(on[k][i] - plain.panel[k][i])).toBeLessThanOrEqual(8);
  await page.evaluate(() => setShipLook("proj", { force: true, keep: true })); expect(await spots()).toEqual(plain.proj);
  expect(await page.evaluate(() => Object.values(profile.settings.groupStyles).some(s => s.auto))).toBe(true);
});

test("a Field of View change moves the ship's group in one piece, resized or short of a widget too, and back", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [] }, devices: [h.DEV.virpil()], query: "?edit", storage: { "joi.game": "space" } });
  await page.evaluate(() => { closeWelcome(); addPreset("ship-aegis-gladius"); closeWizard(); });
  const spots = () => page.evaluate(() => profile.widgets.map(w => [w.x, w.y])), view = v => page.evaluate(v => { if (v) profile.settings.viewFov = v; else delete profile.settings.viewFov; viewChanged(); }, v);
  const plain = await spots(); await view(83.976); const far = await spots(); await view();
  const d = [0, 1].map(i => far[0][i] - plain[0][i]); expect(Math.abs(d[1])).toBeGreaterThan(20);
  const both = async () => {   // every widget by the same step, about as far as without Auto Layout, and back
    const a = await spots(); await view(83.976); const b = await spots(), by = b.map((p, i) => [p[0] - a[i][0], p[1] - a[i][1]]);
    for (const x of by) { expect(x).toEqual(by[0]); for (const i of [0, 1]) expect(Math.abs(x[i] - d[i])).toBeLessThanOrEqual(4); }
    await view(); expect(await spots()).toEqual(a);
  };
  await page.evaluate(() => { panelTab = "group"; setSelection(profile.widgets.map(w => w.id)); }); await flip(page); await slide(page, "Gap", 24); await both();
  await page.evaluate(() => { const w = profile.widgets.find(w => w.type === "stick"); w.size = 1.4; refreshKeepingCenters([w]); save(); }); await both();
  await page.evaluate(() => { setSelection([profile.widgets.find(w => w.type === "stick").id]); deleteSelected(); }); await both();
  await page.evaluate(() => { moveWidgets(profile.widgets, 200, 0); save(); });   // moved by hand: the pilot's place stays
  const mine = await spots(); await view(83.976); expect(await spots()).toEqual(mine);
});
