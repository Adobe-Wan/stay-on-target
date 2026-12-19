// AdobeWan, 2026-12-19: "the thruster bar is hard corners on the end, but border radius in the middle- it should be the
// opposite. Border Radius on the outer edges." A bar's fill is square where it leaves the center and round only where
// it meets the track's outer end; the Roll arc's sweep is square at the center too.
const { test, expect } = require("./fixtures/app");
test.use({ viewport: { width: 1920, height: 1080 } });

// Alpha of the canvas pixel at CSS point (x, y), from a fresh draw at value v.
async function alphaAt(page, label, v, pts) {
  return page.evaluate(([label, v, pts]) => {
    const w = profile.widgets.find(o => o.label === label), rt = runtime[w.id], c = rt.canvas, k = c.width / c._w;
    const ink = w.text || profile.settings.text, accent = w.accent || profile.settings.accent;
    if (w.orient === "c") drawHalfDial(c, v, accent, false, rt, "a", ink, false, accent); else drawBar(c, v, accent, false, false, rt, "a", ink, false, accent);
    const g = c.getContext("2d");
    return pts.map(([x, y]) => g.getImageData(Math.floor(x * k), Math.floor(y * k), 1, 1).data[3]);
  }, [label, v, pts]);
}

test("THR: the fill is square at the center and round at the outer end", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [] }, query: "?edit" });
  await page.evaluate(() => { closeWelcome(); addPreset("ship-kruger-l-22-alpha-wolf", { look: "proj" }); closeWizard(); });
  const [W, H] = await page.evaluate(() => { const c = runtime[profile.widgets.find(o => o.label === "THR").id].canvas; return [c._w, c._h]; });
  // Full forward: the corner just past the center on the fill's edge is filled (square); the outer top-right corner is cut (round).
  const [centerCorner, outerCorner, outerMid] = await alphaAt(page, "THR", 1, [[W / 2 + 2, 0], [W - 0.2, 0], [W - 2, H / 2]]);
  expect(centerCorner).toBeGreaterThan(200);
  expect(outerCorner).toBeLessThan(60);
  expect(outerMid).toBeGreaterThan(200);
  // Track ends are round even when empty.
  const [emptyCorner] = await alphaAt(page, "THR", 0, [[0, 0]]);
  expect(emptyCorner).toBeLessThan(12);
});
