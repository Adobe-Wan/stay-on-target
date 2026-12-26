// Border Options (AdobeWan, 2026-12-16): one control for a widget's border. Its style comes from each maker's own
// projected readouts (Verseglass v3), its tiles are live previews in the widget's colors, and the old Border color
// lives here now, not in Colors. A widget saved before Border Options keeps the plain border it had.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");
const { openMore } = require("./fixtures/panel");

const VID = h.DEV.virpil().id;
const stick = (o = {}) => ({ id: "s1", type: "stick", x: 400, y: 300, label: "Strafe", match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {}, bg: "#1e1a0d", bgAlpha: 60, ...o });
const open = (app, widgets, storage = {}) => app.open({ profile: { ver: 3, savedAt: 1, settings: { background: "solid", bgColor: "#24303c" }, widgets }, devices: [h.DEV.virpil()], query: "?edit",
  storage: { "joi.sections": JSON.stringify({ border: true }), ...storage } });
const styleTab = async page => { await page.evaluate(() => { panelTab = "style"; setSelection([profile.widgets[0].id]); }); await openMore(page); };

test("an old widget keeps its plain CSS border: no frame drawing, the box carries the background", async ({ app, page }) => {
  await open(app, [stick({ border: "#e59a3c" })]);
  const r = await page.evaluate(() => { const e = runtime.s1.root; return { svg: !!e.querySelector(".wframe"), framed: e.classList.contains("framed"), bc: getComputedStyle(e).borderTopColor }; });
  expect(r).toEqual({ svg: false, framed: false, bc: "rgba(229, 154, 60, 0.6)" });
});

test("every style draws its frame over the widget, the background inside it", async ({ app, page }) => {
  const ids = await (async () => { await open(app, [stick()]); return page.evaluate(() => FRAME_IDS); })();
  expect(ids).toEqual(["all", "top", "bottom", "sides", "brackets", "corners", "none", "rail", "inset", "slant-bar", "tag", "bar-brackets", "cap-bar",
    "side-bar", "round-brackets", "hexagon", "crt", "rounded", "slanted", "slab", "notched"]);
  const ws = ids.map((k, i) => stick({ id: "w" + i, x: 40 + (i % 7) * 180, y: 60 + Math.floor(i / 7) * 200, border: "#e59a3c", frame: { k, wt: 2, a: 90 } }));
  await open(app, ws);
  const got = await page.evaluate(() => profile.widgets.map(w => { const e = runtime[w.id].root, s = e.querySelector(".wframe");
    return { k: w.frame.k, svg: !!s, w: s && +s.getAttribute("width"), bw: e.offsetWidth, framed: e.classList.contains("framed"), lines: s ? s.querySelectorAll("path,rect").length : 0, bg: getComputedStyle(e).backgroundColor }; }));
  for (const g of got) {
    expect(g.svg, g.k).toBe(true);
    expect(g.framed, g.k).toBe(true);
    expect(g.w, g.k).toBe(g.bw);   // the frame is the box's size
    expect(g.bg, g.k).toBe("rgba(0, 0, 0, 0)");   // the frame's own path paints the background
    expect(g.lines, g.k).toBeGreaterThan(g.k === "none" ? 0 : 1);
  }
});

test("Position mirrors an asymmetric style: Left and Right draw different lines, Center a third", async ({ app, page }) => {
  await open(app, [stick({ id: "a", frame: { k: "rail", pos: "l" } }), stick({ id: "b", x: 700, frame: { k: "rail", pos: "r" } }), stick({ id: "c", x: 1000, frame: { k: "rail", pos: "c" } })]);
  const d = await page.evaluate(() => ["a", "b", "c"].map(id => runtime[id].root.querySelector(".wframe").innerHTML));
  expect(new Set(d).size).toBe(3);
});

test("Border Options: the Border color lives here alone, tiles are live previews, a pick redraws and saves", async ({ app, page }) => {
  await open(app, [stick({ border: "#e59a3c" })]);
  await styleTab(page);
  const panel = page.locator("#panel");
  await expect(panel.locator(".sec-t", { hasText: "Border Options" })).toHaveCount(1);
  // One way in: the Colors grid no longer has a Border color; Border Options has the only one.
  await expect(panel.locator("#sec-theme .ccell", { hasText: /^Border/ })).toHaveCount(0);
  await expect(panel.locator('#sec-border button[aria-label^="Border color"]')).toHaveCount(1);
  const tiles = panel.locator("#sec-border .frame-tile");
  await expect(tiles).toHaveCount(21);
  await expect(tiles.filter({ hasText: /^All$/ })).toHaveAttribute("aria-pressed", "true");
  // The tiles draw in the widget's own border color.
  expect(await tiles.first().innerHTML()).toContain("rgba(229,154,60");
  await tiles.filter({ hasText: /^Brackets$/ }).click();
  expect(await page.evaluate(() => profile.widgets[0].frame)).toEqual({ k: "brackets" });
  await expect(page.locator('#stage .widget[data-id="s1"] .wframe')).toHaveCount(1);
  await panel.locator(".trow", { hasText: "Corner Dots" }).locator("input").check({ force: true });
  expect(await page.evaluate(() => profile.widgets[0].frame)).toEqual({ k: "brackets", dots: true });
  // Corner dot size shows with the dots on; 3 px is the default and is not saved.
  const dotSize = page.getByRole("slider", { name: "Corner dot size" }), dot = page.locator('#stage .widget[data-id="s1"] .wframe rect[width="2"][height="2"]');
  await expect(dotSize).toHaveValue("3");
  await dotSize.fill("2");
  await expect(dot).toHaveCount(4);
  expect(await page.evaluate(() => profile.widgets[0].frame)).toEqual({ k: "brackets", dots: true, ds: 2 });
  await dotSize.fill("3");
  // Position only shows for a style that has sides to mirror.
  await expect(panel.locator(".crow", { hasText: "Position" })).toHaveCount(0);
  await panel.locator("#sec-border .frame-tile", { hasText: /^Rail$/ }).click();
  await expect(panel.locator("#sec-border .crow", { hasText: "Position" })).toHaveCount(1);
  await page.waitForTimeout(300);   // the save is debounced
  await app.reload("?edit");
  expect(await page.evaluate(() => profile.widgets[0].frame)).toEqual({ k: "rail", dots: true });
  await expect(page.locator('#stage .widget[data-id="s1"] .wframe')).toHaveCount(1);
});

test("a frame survives export and import, and junk in it is dropped", async ({ app, page }) => {
  await open(app, [stick()]);
  const w = await page.evaluate(() => normalizeWidget({ id: "x", type: "stick", x: 0, y: 0, frame: { k: "hexagon", pos: "l", wt: 2.5, a: 70, dots: true, ds: 2, c2: "#fe9988", junk: 1 } }));
  expect(w.frame).toEqual({ k: "hexagon", pos: "l", wt: 2.5, a: 70, dots: true, ds: 2, c2: "#fe9988" });
  const bad = await page.evaluate(() => normalizeWidget({ id: "x", type: "stick", x: 0, y: 0, frame: { k: "<script>", wt: 99, a: -5 } }));
  expect(bad.frame).toEqual({ wt: 8, a: 0 });
});

test("a widget never changes size while its input moves, with a frame on", async ({ app, page }) => {
  await open(app, [stick({ frame: { k: "cap-bar", wt: 2 } })]);
  const size = () => page.evaluate(() => [runtime.s1.root.offsetWidth, runtime.s1.root.offsetHeight]);
  const a = await size();
  await page.evaluate(() => window.__fakeGP.set(0, { axes: [1, -1] }));
  await app.frames(4);
  expect(await size()).toEqual(a);
});
