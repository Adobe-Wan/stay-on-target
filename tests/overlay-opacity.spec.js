// AdobeWan, 2026-12-19: "all of the overlays seem really transparent?" A widget whose device isn't seen yet (OBS lists
// a device only after its first press) or isn't bound was drawn at 45%, on top of Projection's thin glass. It now keeps
// its full look, on stream and in Edit Mode, and the ship looks' glass keeps its floors.
const { test, expect } = require("./fixtures/app");
test.use({ viewport: { width: 1920, height: 1080 } });
const empty = () => ({ ver: 3, savedAt: 1, settings: {}, widgets: [] });

test("an unbound or unconnected widget is drawn at full opacity, in Edit Mode and on stream", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); addPreset("ship-aegis-gladius"); closeWizard(); });
  const op = () => page.evaluate(() => profile.widgets.map(w => [runtime[w.id].root.classList.contains("offline"), getComputedStyle(runtime[w.id].root).opacity]));
  expect(await op()).toEqual([[true, "1"], [true, "1"], [true, "1"], [true, "1"]]);
  await page.evaluate(() => setEditing(false));
  expect(await op()).toEqual([[true, "1"], [true, "1"], [true, "1"], [true, "1"]]);
});

// Instrument Panel's floor counts the glass and any dark backing under it together: that is how much of the cockpit a
// widget covers. Drake's is 24% amber over a 25% backing, 43% in all, for contrast (AdobeWan, 2026-12-23).
test("every ship look keeps its glass floor: Projection 12%, Instrument Panel 30%, Minimalist's plates 21%", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  const low = await page.evaluate(() => {
    const floor = { proj: 12, panel: 30, minimal: 21 }, out = [];
    for (const pr of SHIP_TEMPLATES) for (const look of LOOK_IDS) for (const w of shipLookWidgets(pr, look)) {
      if (look === "minimal" && w.type === "stick") continue;   // Minimalist's sticks are marks with no glass on purpose
      const back = look === "panel" && w.frame && w.frame.back || 0, cover = 100 - (100 - w.bgAlpha) * (100 - back) / 100;
      if (!(cover >= floor[look])) out.push(`${pr.name} ${look} ${w.label} ${cover}`);
    }
    return out;
  });
  expect(low).toEqual([]);
});

test("Edit Mode marks it with a \"!\" badge, amber when not bound and red when not connected; never on stream or in the Ships previews", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); addPreset("ship-aegis-gladius"); closeWizard(); profile.widgets[0].match = "Gone (Vendor: 0009 Product: 0009)"; profile.widgets[0].nth = 0; profile.widgets[0].axes = { a: 0 }; save(); rebuildAll(); });
  await app.frames(3);
  const badges = () => page.evaluate(() => profile.widgets.map(w => { const b = runtime[w.id].root.querySelector(":scope > .wbadge"); return b ? [getComputedStyle(b).display, b.textContent, b.title, getComputedStyle(b).backgroundColor] : null; }));
  const b = await badges();
  expect(b.map(x => x && x.slice(0, 3))).toEqual([["flex", "!", "Not connected"], ["flex", "!", "Not bound yet"], ["flex", "!", "Not bound yet"], ["flex", "!", "Not bound yet"]]);
  expect(b[0][3]).toBe("rgb(255, 76, 95)"); expect(b[1][3]).toBe("rgb(255, 182, 63)");   // --vg-status-danger, --vg-status-warn
  await page.evaluate(() => setEditing(false));
  expect((await badges()).map(x => x[0])).toEqual(["none", "none", "none", "none"]);
  await page.evaluate(() => { setEditing(true); openShips(); });
  await page.click('#ships-list [data-ship-pick="ship-anvil-arrow"]');
  await page.click("#ships [data-ships=next]");
  await app.frames(3);
  expect((await badges()).every(x => !x || x[0] === "none")).toBe(true);
  await page.click("#ships [data-ships=close]");
  expect(await page.evaluate(() => document.body.classList.contains("ship-preview"))).toBe(false);
});
