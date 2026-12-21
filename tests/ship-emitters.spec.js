// Projection beams start at a real part of the cockpit, never inside the ship's radar (AdobeWan, 2026-12-17, the MISC
// Freelancer: "these emitters are coming from inside the radar"). The radar discs below were measured by eye on each
// ship's cockpit screenshot (Background Images for Edit Mode/Ships, 1920 x 1080): center x / y and the two radii of
// the disc's ellipse. Only ships whose Projection has a beam need one. A ship's radar's own emitter, under its disc,
// is outside the disc and is allowed (AdobeWan, 2026-12-16: "emit from the same place as the radar").
const { test, expect } = require("./fixtures/app");

const RADARS = {
  "MISC Freelancer": [965, 825, 145, 80],
  "Origin 125a": [960, 918, 142, 62],
  "Origin 325a": [960, 937, 166, 93],   // re-measured 2026-12-20 from the 4K cockpit (ring 795-1127 x 845-1030): the old disc sat on the MFD buttons
  "RSI Constellation Mk IV Taurus": [960, 863, 183, 108],
  "RSI Mantis": [960, 905, 200, 125],
  "RSI Perseus": [960, 913, 183, 125],
  "Aegis Gladius": [960, 718, 120, 62],
  "Mirai Guardian": [960, 838, 167, 133],
  "Crusader Intrepid": [960, 688, 110, 42],
  "MISC Starlancer Max": [960, 738, 110, 58],
  "MISC Hull B": [960, 730, 110, 58],
  // AdobeWan, 2026-12-19: "the 890 and the esperia blade's are right on top of their respective radars"
  "Origin 890 Jump": [962, 862, 200, 115],
  "Esperia Blade": [962, 838, 100, 55]
};
// Where a box comes nearest an ellipse's center, in units of the ellipse (under 1: the box covers part of the disc).
const ellipseHit = ([x, y, w, h], [cx, cy, rx, ry]) => { const px = Math.max(x, Math.min(cx, x + w)), py = Math.max(y, Math.min(cy, y + h)); return ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2; };

test("no ship layout widget sits on the ship's radar, in Instrument Panel or Projection", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const boxes = await page.evaluate(() => Object.fromEntries(SHIP_TEMPLATES.map(pr => [pr.name, ["panel", "proj"].flatMap(look => shipLookWidgets(pr, look).map(w => [look, w.label, [w._b.x, w._b.y, w._b.w, w._b.h]]))])));
  const bad = [];
  for (const [name, disc] of Object.entries(RADARS)) for (const [look, label, b] of boxes[name]) if (ellipseHit(b, disc) < 1) bad.push(`${name} ${look}: ${label} at ${b.map(Math.round).join(", ")} is on the radar`);
  expect(bad).toEqual([]);
});

test("no Projection beam starts inside a ship's radar", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const origins = await page.evaluate(() => Object.fromEntries(SHIP_TEMPLATES.map(pr => [pr.name, Object.values(shipProjBoxes(pr).beam || {}).map(v => v.slice(0, 2))])));
  const bad = [];
  for (const [name, [cx, cy, rx, ry]] of Object.entries(RADARS)) {
    expect(origins[name], name).toBeDefined();
    for (const [x, y] of origins[name]) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) bad.push(`${name}: beam starts at ${Math.round(x)}, ${Math.round(y)}, inside the radar`);
  }
  expect(bad).toEqual([]);
});

test("the MISC Freelancer is lit from the console under its radar", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const o = await page.evaluate(() => Object.values(shipProjBoxes(SHIP_TEMPLATES.find(p => p.name === "MISC Freelancer")).beam).map(v => v.slice(0, 2)));
  expect(o.length).toBe(4);
  for (const [, y] of o) expect(y).toBeGreaterThan(905);   // the disc's bottom edge
});
