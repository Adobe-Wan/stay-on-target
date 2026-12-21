// Percent values (AdobeWan, 2026-12-21): shown by default, inside each widget so nothing grows ("You may need to move
// the label + bar inside the widget boxes"); sign, number and percent only, no axis letters. Sticks: up / down on the
// gate's center line at the outer side, left / right at the bottom center (AdobeWan picked this on 2026-12-21). Roll:
// small text under the arc. Throttle: under the bar's center mark, signed when centered. One Show Values switch for
// every widget: the Theme window (V), first setup's Look and Feel step and the Ship Layouts Look step. Saved layouts
// keep what they had. Ship Layouts in the Lite download (no screenshots) keep their tile size and show a layout map.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");
test.use({ viewport: { width: 1920, height: 1080 } });
const VID = h.DEV.virpil().id;
const empty = () => ({ ver: 3, savedAt: 1, settings: {}, widgets: [] });
const gladius = (page, look = "panel") => page.evaluate(l => { closeWelcome(); placeShipLayout(SHIP_TEMPLATES.find(t => t.id === "ship-aegis-gladius"), l, "new"); }, look);

test("a new ship layout shows its values inside each widget, with no axis letters, in every look", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  for (const look of ["panel", "proj", "minimal"]) {
    await gladius(page, look);
    const got = await page.evaluate(() => profile.widgets.map(w => ({ label: w.label, on: w.showValues, inside: w.valueIn, letters: w.showAxisLabels })));
    for (const g of got) expect(g, look + " " + g.label).toEqual({ label: g.label, on: true, inside: true, letters: false });
    const shown = await page.evaluate(() => [...document.querySelectorAll("#stage .vin > .val")].filter(s => s.offsetWidth).length);
    expect(shown, look).toBe(6);   // two per stick, Roll, Throttle
    expect(await page.evaluate(() => document.querySelectorAll("#stage .readout b").length), look).toBe(0);
  }
});

test("values never make a ship layout's widgets bigger: every ship, every look, on and off give the same boxes", async ({ app, page }) => {
  test.setTimeout(120_000);
  await app.open({ profile: { ...empty(), settings: { scaleMode: "manual", scale: 1 } }, query: "?edit" });   // the 1920 x 1080 design size, where plates are tightest
  const bad = await page.evaluate(() => {
    closeWelcome(); const out = [];
    for (const pr of SHIP_TEMPLATES) for (const look of ["panel", "proj", "minimal"]) {
      placeShipLayout(pr, look, "new");
      const size = () => profile.widgets.map(w => { const b = boxOf(w); return Math.round(b.w) + "x" + Math.round(b.h); }).join(" ");
      const on = size(); for (const w of profile.widgets) w.showValues = false; rebuildAll();
      if (size() !== on) out.push(pr.id + " " + look + ": " + on + " vs " + size());
    }
    return out;
  });
  expect(bad).toEqual([]);
});

test("stick values sit inside the gate: up / down at the outer side on the center line, left / right at the bottom center", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await gladius(page);
  const at = await page.evaluate(() => ["Strafe", "Pitch / Yaw"].map(n => {
    const w = profile.widgets.find(x => x.label === n), rt = runtime[w.id], c = rt.canvas.getBoundingClientRect();
    const y = rt.spans.y.getBoundingClientRect(), x = rt.spans.x.getBoundingClientRect();
    return { n, inGate: [y, x].every(r => r.left >= c.left - 1 && r.right <= c.right + 1 && r.top >= c.top - 1 && r.bottom <= c.bottom + 1),
      ySide: y.left - c.left < c.right - y.right ? "left" : "right", yOnLine: y.bottom <= c.top + c.height / 2 + 1 && y.bottom >= c.top + c.height / 2 - 4,
      xCentered: Math.abs((x.left + x.right) / 2 - (c.left + c.right) / 2) < 2, xLow: x.bottom >= c.bottom - 6 };
  }));
  expect(at).toEqual([
    { n: "Strafe", inGate: true, ySide: "left", yOnLine: true, xCentered: true, xLow: true },
    { n: "Pitch / Yaw", inGate: true, ySide: "right", yOnLine: true, xCentered: true, xLow: true }]);
});

test("values read sign, number and percent, and never change the widget's size as the input moves", async ({ app, page }) => {
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await gladius(page);
  await page.evaluate(vid => { const w = profile.widgets.find(x => x.label === "Pitch / Yaw"); Object.assign(w, { match: vid, nth: 0, axes: { x: 0, y: 1 } }); rebuildAll(); }, VID);
  const box = () => page.evaluate(() => { const w = profile.widgets.find(x => x.label === "Pitch / Yaw"), e = runtime[w.id].root; return [e.offsetWidth, e.offsetHeight]; });
  const before = await box();
  await app.play(h.hold(0, 2, 12, { 0: -1, 1: 0.5 }), 4);
  await expect.poll(() => page.evaluate(() => { const rt = runtime[profile.widgets.find(x => x.label === "Pitch / Yaw").id]; return [rt.spans.x.textContent, rt.spans.y.textContent]; })).toEqual(["-100%", "+50%"]);
  expect(await box()).toEqual(before);
});

test("Show Values in the Theme window turns every widget's values off and on, is one Undo step, and V does the same", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await gladius(page);
  await page.evaluate(() => toggleThemeWin(true));
  const box = page.locator("#theme-win input[data-values-all]");
  await expect(box).toBeChecked();
  await box.uncheck();
  expect(await page.evaluate(() => ({ all: profile.widgets.every(w => w.showValues === false), pref: profile.settings.showValues }))).toEqual({ all: true, pref: false });
  expect(await page.evaluate(() => document.querySelectorAll("#stage .vin > .val").length)).toBe(0);
  await page.keyboard.press("Control+z");
  await expect.poll(() => page.evaluate(() => profile.widgets.every(w => w.showValues !== false))).toBe(true);
  await page.evaluate(() => toggleThemeWin(false));
  await page.mouse.click(400, 300);
  await page.keyboard.press("v");
  await expect.poll(() => page.evaluate(() => profile.widgets.every(w => w.showValues === false))).toBe(true);
  await page.keyboard.press("v");
  await expect.poll(() => page.evaluate(() => profile.widgets.every(w => w.showValues === true && w.valueIn))).toBe(true);
});

test("turning values on puts them inside a quiet widget, so a saved tight layout doesn't grow; a saved layout loads as it was", async ({ app, page }) => {
  const st = (id, label, axisNames, x, extra) => ({ id, type: "stick", label, axisNames, x, y: 900, axes: {}, inv: {}, showValues: false, showAxisLabels: false, dims: { box: 80 }, ...extra });
  await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [st("a", "Strafe", "strafe", 860, { valueSide: "left" }), st("b", "Pitch / Yaw", "flight", 952)] }, query: "?edit" });
  expect(await page.evaluate(() => profile.widgets.map(w => w.showValues))).toEqual([false, false]);
  const size = () => page.evaluate(() => profile.widgets.map(w => { const b = boxOf(w); return [Math.round(b.w), Math.round(b.h)]; }));
  const was = await size();
  await page.evaluate(() => setValuesAll(true));
  expect(await page.evaluate(() => profile.widgets.map(w => [w.showValues, w.valueIn]))).toEqual([[true, true], [true, true]]);
  expect(await size()).toEqual(was);
});

test("first setup's Look and Feel step has Show Values, on by default; turning it off hides every value", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  await page.evaluate(vid => {
    closeWelcome(); tipsSeen.tour = true; addPreset("hotas");
    let i = 0;
    for (const w of profile.widgets) if (isUnbound(w) && !w.key) { w.match = vid; w.nth = 0; w.axes = w.type === "stick" ? { x: i++, y: i++ } : w.type === "throttle" ? { t: i++ } : { a: i++ }; }
    closeWizard(); layoutFork = true; save(); rebuildAll(); queueDone();
  }, VID);
  await page.click('#wizard [data-fork="next"]');
  const box = page.locator("#wizard input[data-values-all]");
  await expect(box).toBeChecked();
  await expect(page.locator("#wizard .values-all label")).toContainText("Show Values");
  await box.uncheck();
  expect(await page.evaluate(() => profile.widgets.filter(w => w.type !== "button" && w.type !== "label").every(w => w.showValues === false))).toBe(true);
});

test("the Ship Layouts Look step's Show Values sets the layout being placed, and Place saves the choice", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); openShips(); });
  await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]');
  await page.click("#ships [data-ships=next]");
  const box = page.locator("#ships input[data-values-all]");
  await expect(box).toBeChecked();
  await box.uncheck();
  expect(await page.evaluate(() => profile.widgets.every(w => w.showValues === false))).toBe(true);   // the preview follows
  await page.click("#ships [data-ships=next]");
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  expect(await page.evaluate(() => ({ off: profile.widgets.every(w => w.showValues === false), pref: profile.settings.showValues, n: profile.widgets.length }))).toEqual({ off: true, pref: false, n: 4 });
});

test("Lite download: with no cockpit screenshots, every ship tile keeps its 16:9 picture and nothing overlaps", async ({ app, page }) => {
  await page.route(/\/Ships\/[^/]+\.jpg$/, r => r.abort());
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); openShips(); });
  await page.waitForTimeout(500);
  // Tiles load their pictures lazily: walk every tile into view, so each missing screenshot has been asked for.
  for (const t of await page.locator("#ships-list .thumb").all()) await t.scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => document.querySelectorAll("#ships-list .thumb img").length), { timeout: 5000 }).toBe(0);
  const got = await page.evaluate(() => {
    const thumbs = [...document.querySelectorAll("#ships-list .thumb")], imgs = document.querySelectorAll("#ships-list .thumb img").length;
    const ratio = thumbs.map(t => Math.round(t.offsetWidth / t.offsetHeight * 100) / 100);
    const secs = [...document.querySelectorAll("#ships-list section")];
    let overlap = 0;
    for (let i = 0; i + 1 < secs.length; i++) {
      const bottom = Math.max(...[...secs[i].querySelectorAll("button")].map(b => b.getBoundingClientRect().bottom)), next = secs[i + 1].querySelector("h4").getBoundingClientRect().top;
      if (bottom > next) overlap++;
    }
    return { n: thumbs.length === SHIP_TEMPLATES.length, maps: document.querySelectorAll("#ships-list .thumb svg rect").length > thumbs.length, imgs, ratios: [...new Set(ratio)], overlap };
  });
  expect(got).toEqual({ n: true, maps: true, imgs: 0, ratios: [1.78], overlap: 0 });
});
