// AdobeWan, 2026-12-17: switching Values or axis labels on moved the widget and broke a grid the pilot had built.
// Rule: every switch or choice that adds to a widget's layout (Name, Values, Axis labels, where the values sit, the
// axis names, the text size) keeps the input area (grid, bar, dial, rudder) exactly where it was on screen. The box
// grows outward round it and may overlap a neighbor; the pilot fixes that. Golden-style: one check per control.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");
const { openMore } = require("./fixtures/panel");

const VID = h.DEV.virpil().id;
const quiet = { showTitle: false, showValues: false, showAxisLabels: false };
const W = {
  stick: { id: "w", type: "stick", x: 600, y: 300, label: "Stick", match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {}, ...quiet },
  bar: { id: "w", type: "axis", orient: "h", x: 600, y: 300, label: "Throttle", match: VID, nth: 0, axes: { a: 2 }, inv: {}, ...quiet },
  dial: { id: "w", type: "axis", orient: "c", x: 600, y: 300, label: "Roll", match: VID, nth: 0, axes: { a: 3 }, inv: {}, ...quiet },
  pedals: { id: "w", type: "pedals", x: 600, y: 300, label: "Pedals", match: VID, nth: 0, axes: { r: 5 }, inv: {}, ...quiet }
};
const open = (app, w) => app.open({ profile: { ver: 3, savedAt: 1, settings: { background: "solid", bgColor: "#24303c" }, widgets: [w] }, devices: [h.DEV.virpil()], query: "?edit" });
// Where the input area's top-left corner is, and its size. A box centered round its content can put the area on a
// half pixel, so "the same place" means within 1 px; the moves AdobeWan saw were 10 px and more.
const area = page => page.evaluate(() => { const b = inputBox(profile.widgets[0]); return [b.x, b.y, b.w, b.h]; });
const same = (a, b, what) => expect(Math.max(...a.map((v, i) => Math.abs(v - b[i]))), what).toBeLessThanOrEqual(1);
const sw = (page, label) => page.evaluate(label => [...document.querySelectorAll("#panel .trow")].find(t => t.querySelector(".lab").firstChild.textContent === label).querySelector("input").click(), label);

for (const kind of Object.keys(W)) {
  test(`${kind}: Name, Values and Axis labels on and off leave the input area where it is`, async ({ app, page }) => {
    await open(app, W[kind]);
    await page.evaluate(() => { setEditing(true); setPanelTab("layout"); setSelection(["w"]); });
    const at = await area(page);
    for (const label of ["Name", "Values", "Axis labels"]) {
      const has = await page.evaluate(label => [...document.querySelectorAll("#panel .trow")].some(t => t.querySelector(".lab").firstChild.textContent === label), label);
      if (!has) continue;
      await sw(page, label);
      same(await area(page), at, `${label} on`);
    }
    // all three on: the box has grown round the input area
    expect(await page.evaluate(() => { const b = boxOf(profile.widgets[0]), i = inputBox(profile.widgets[0]); return b.w * b.h > i.w * i.h; })).toBe(true);
    for (const label of ["Name", "Values", "Axis labels"]) {
      const has = await page.evaluate(label => [...document.querySelectorAll("#panel .trow")].some(t => t.querySelector(".lab").firstChild.textContent === label), label);
      if (!has) continue;
      await sw(page, label);
      same(await area(page), at, `${label} off`);
    }
  });
}

test("stick: where the values sit, the axis names and the text size leave the input area where it is", async ({ app, page }) => {
  await open(app, { ...W.stick, showValues: true, showAxisLabels: true, showTitle: true });
  await page.evaluate(() => { setEditing(true); setPanelTab("layout"); setSelection(["w"]); }); await openMore(page);
  const at = await area(page);
  for (const [aria, v] of [["Place values", "axes"], ["Side for the up and down value", "left"], ["Side for the left and right value", "above"], ["Axis names", "strafe"], ["Place values", "below"]]) {
    await page.click(`#panel .tiles[aria-label="${aria}"] button[data-v="${v}"]`);
    same(await area(page), at, `${aria}: ${v}`);
  }
  await page.click('#panel .tiles[aria-label="Text font"] button:not([aria-pressed="true"])');
  same(await area(page), at, "text font");
});

test("bar: Place value above, left, right and back leaves the bar where it is", async ({ app, page }) => {
  await open(app, { ...W.bar, showValues: true });
  await page.evaluate(() => { setEditing(true); setPanelTab("layout"); setSelection(["w"]); }); await openMore(page);
  const at = await area(page);
  for (const v of ["above", "left", "right", "below"]) {
    await page.click(`#panel .tiles[aria-label="Place value"] button[data-v="${v}"]`);
    same(await area(page), at, v);
  }
});
