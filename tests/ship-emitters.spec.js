// Projection beams start at a real part of the cockpit, never inside the ship's radar (AdobeWan, 2026-12-17, the MISC
// Freelancer: "these emitters are coming from inside the radar"). The radar discs below were measured by eye on each
// ship's cockpit screenshot (Background Images for Edit Mode/Ships, 1920 x 1080): center x / y and the two radii of
// the disc's ellipse. Only ships whose Projection has a beam need one. A ship's radar's own emitter, under its disc,
// is outside the disc and is allowed (AdobeWan, 2026-12-16: "emit from the same place as the radar").
const { test, expect } = require("./fixtures/app");
const fs = require("fs"), path = require("path");

const RADARS = {
  "MISC Freelancer": [965, 825, 145, 80],
  "Origin 125a": [960, 918, 142, 62],
  "Origin 325a": [960, 937, 166, 93],   // re-measured 2026-12-20 from the 4K cockpit (ring 795-1127 x 845-1030): the old disc sat on the MFD buttons
  "RSI Constellation Mk IV Taurus": [960, 863, 183, 108],
  "RSI Mantis": [960, 905, 200, 125],
  "RSI Perseus": [960, 913, 183, 125],
  "Aegis Gladius": [960, 718, 120, 62],
  "Aegis Vanguard Harbinger": [957, 788, 82, 42],   // measured 2026-12-28 on the cockpit picture, as the Ares's
  "Crusader Ares Star Fighter": [960, 837, 92, 62],
  "Mirai Guardian": [960, 838, 167, 133],
  "Crusader Intrepid": [960, 688, 110, 42],
  "MISC Starlancer Max": [960, 738, 110, 58],
  "MISC Hull B": [960, 730, 110, 58],
  // AdobeWan, 2026-12-19: "the 890 and the esperia blade's are right on top of their respective radars"
  "Origin 890 Jump": [962, 862, 200, 115],
  "Esperia Blade": [962, 838, 100, 55],
  // Measured 2026-12-21 on the same pictures, for AdobeWan's review that day ("on the 600i they're smack dab in the
  // middle of the radar", "most of RSI either emits from or obscures the radar"): the disc, not its ring of contacts.
  "Origin M50": [964, 734, 106, 66],   // the radar dome
  "Origin M60": [964, 734, 106, 66],   // the M50's cockpit
  "Origin 600i": [960, 880, 225, 160],
  "RSI Hermes": [960, 870, 180, 105],
  "RSI Aurora Mk II": [960, 870, 180, 105],
  "RSI Salvation": [960, 850, 180, 105],
  "RSI Zeus Mk II CL": [960, 850, 180, 110],
  "Gatac Hyun": [960, 860, 170, 105],
  "Gatac Railen": [955, 905, 180, 105],
  "AopoA Khartu-al": [960, 725, 75, 35],
  "Banu Defender": [960, 760, 90, 45],
  "Grey's Shiv": [958, 843, 104, 64],   // measured 2026-12-23 in flight, where the dash sits 84 px higher than in the cockpit picture
  "Drake Buccaneer": [960, 900, 100, 58]   // the radar and the contact marks round it, re-measured 2026-12-23: the glass above them is empty
};
// The crosshair: a no-go zone (AdobeWan, 2026-12-21: "the M50, 325A and Archimedes they're almost overlapping the
// crosshair, which should be a definite no-no zone"). The reticle is about 36 x 24 px at the ship's HUD center (the
// Minimalist look's cy where a ship sets one, else 540); nothing comes within 40 px of it.
const CROSS = { w: 64, h: 52 };   // half sizes of the zone around the reticle's center
// Where a box comes nearest an ellipse's center, in units of the ellipse (under 1: the box covers part of the disc).
const ellipseHit = ([x, y, w, h], [cx, cy, rx, ry]) => { const px = Math.max(x, Math.min(cx, x + w)), py = Math.max(y, Math.min(cy, y + h)); return ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2; };

test("no ship layout widget sits on the ship's radar, in Instrument Panel or Projection", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const boxes = await page.evaluate(() => Object.fromEntries(SHIP_TEMPLATES.map(pr => [pr.name, ["panel", "proj"].flatMap(look => shipLookWidgets(pr, look).map(w => [look, w.label, [w._b.x, w._b.y, w._b.w, w._b.h]]))])));
  const bad = [];
  for (const [name, disc] of Object.entries(RADARS)) for (const [look, label, b] of boxes[name]) if (ellipseHit(b, disc) < 1) bad.push(`${name} ${look}: ${label} at ${b.map(Math.round).join(", ")} is on the radar`);
  expect(bad).toEqual([]);
});

// Projection's glass rule (design spec, 2026-12-18): over ground brighter than the game's own glass, a dark backing comes first, so names and values
// can be read. These pairs sit on a bright part of their dash, measured on each cockpit picture where the row is placed now (2026-12-29): the 90th
// percentile of luminance x 1000, far over the rule's 30. With the numbers from before the rows moved, each had no backing or too little.
const BRIGHT_GROUND = [["Origin 890 Jump", "Roll", 793], ["Origin 890 Jump", "THR", 793], ["Esperia Stinger", "Roll", 813], ["Esperia Stinger", "Strafe", 856], ["ARGO RAFT", "Roll", 672],
  ["ARGO RAFT", "Pitch / Yaw", 183], ["C.O. Mustang Alpha", "THR", 444], ["C.O. Mustang Alpha", "Strafe", 342], ["Drake Cutlass Black", "Strafe", 330], ["AopoA Khartu-al", "Pitch / Yaw", 180],
  ["Origin 325a", "Roll", 146], ["Gatac Railen", "Strafe", 159], ["RSI Constellation Mk IV Taurus", "Strafe", 114], ["Kruger P-72 Archimedes", "THR", 109], ["Drake Cutter", "THR", 111]];
test("Projection puts a dark backing under a pair that sits on a bright part of its dash", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const backs = await page.evaluate(() => Object.fromEntries(SHIP_TEMPLATES.map(pr => [pr.name, Object.fromEntries(shipLookWidgets(pr, "proj").map(w => [w.label, w.frame.back || 0]))])));
  const bad = [];
  for (const [ship, label, ground] of BRIGHT_GROUND) {
    const want = Math.min(70, Math.round((1 - 1.3 * 30 / ground) * 100));   // the rule: 1 - 1.3 x target / ground, at most 70%
    if (!(backs[ship][label] >= want - 2)) bad.push(`${ship} ${label}: backing ${backs[ship][label]}%, its ground of ${ground} needs ${want}%`);
  }
  expect(bad).toEqual([]);
});

// AdobeWan, 2026-12-23, after the Shiv's row landed on its radar: "I prefer this on the shiv, making them a bit more
// opaque. Like those existing elements were purpose-built to house this. The middle 'rectangle' doesn't seem to do
// anything." Measured in flight, where the dash sits about 84 px higher than in the cockpit picture.
test("the Shiv's row is housed in its console: it covers the two round gauges and the strip, off the window and the radar screen, on darker glass", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const looks = await page.evaluate(() => { const pr = SHIP_TEMPLATES.find(t => t.name === "Grey's Shiv");
    return ["panel", "proj"].map(look => Object.fromEntries(shipLookWidgets(pr, look).map(w => [w.label, { ...w._b, alpha: w.bgAlpha, back: w.frame.back || 0, named: w.showTitle }]))); });
  for (const b of looks) {
    const s = b.Strafe, f = b["Pitch / Yaw"], r = b.Roll, t = b.THR;
    const d = (r.h + t.h - s.h) / 2;   // the border's reach past a stick's input: it is drawn as tall as the plate
    for (const [q, x0, x1] of [[s, 849, 896], [f, 1022, 1068]]) { expect(q.x - d).toBeLessThanOrEqual(x0); expect(q.x + q.w + d).toBeGreaterThanOrEqual(x1); }   // each stick over its gauge's housing
    expect(r.x).toBeLessThanOrEqual(908); expect(r.x + r.w).toBeGreaterThanOrEqual(1011);   // the plate over the whole strip
    for (const q of [s, f, r, t]) { expect(q.y).toBeGreaterThanOrEqual(658); expect(q.y + q.h).toBeLessThanOrEqual(749); }   // the console's top edge, and the radar screen's
    expect([r.named, t.named]).toEqual([false, false]);
  }
  for (const q of Object.values(looks[0])) expect(q.alpha).toBe(90);
  for (const q of Object.values(looks[1])) expect(q.back).toBeGreaterThanOrEqual(80);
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

// The light's path, not only its start: the beam from the emitter to the widget's facing edge (the edge its rays land
// on, as aimBaseAt picks it) must not cross a radar or the crosshair.
function cone(beam, [x, y, w, h]) {
  const [ax, ay] = beam, mx = x + w / 2, my = y + h / 2;
  const side = Math.abs(ay - my) * w < Math.abs(ax - mx) * h;
  const e = side ? (ax < mx ? [[x, y], [x, y + h]] : [[x + w, y], [x + w, y + h]]) : ay > my ? [[x, y + h], [x + w, y + h]] : [[x, y], [x + w, y]];
  const pts = [];
  for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12 - i; j++) { const a = i / 12, b = j / 12, c = 1 - a - b; pts.push([ax * c + e[0][0] * a + e[1][0] * b, ay * c + e[0][1] * a + e[1][1] * b]); }
  return pts;
}
const SHIPS_LIT = () => SHIP_TEMPLATES.map(pr => {
  const b = shipLight(shipProjBoxes(pr), pr), ws = shipLookWidgets(pr, "proj");
  return { name: pr.name, look: pr.look, hud: hudCx(pr), beams: ws.map(w => ({ label: w.label, box: [w._b.x, w._b.y, w._b.w, w._b.h], aim: w._aim ? [w._aim.x, w._aim.y] : null })),
    panel: shipLookWidgets(pr, "panel").map(w => ({ label: w.label, box: [w._b.x, w._b.y, w._b.w, w._b.h] })), named: Object.keys(b.beam) };
});

test("no Projection beam crosses a ship's radar on its way to the widget", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const ships = await page.evaluate(SHIPS_LIT);
  const bad = [];
  for (const s of ships) {
    const disc = RADARS[s.name]; if (!disc) continue;
    for (const w of s.beams) if (w.aim) {
      const [cx, cy, rx, ry] = disc, hit = cone(w.aim, w.box).find(([x, y]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1);
      if (hit) bad.push(`${s.name}: the beam to ${w.label} crosses the radar at ${hit.map(Math.round).join(", ")}`);
    }
  }
  expect(bad).toEqual([]);
});

test("no ship layout widget or beam comes near the crosshair, in Instrument Panel or Projection", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const ships = await page.evaluate(SHIPS_LIT);
  const bad = [];
  for (const s of ships) {
    const [cx, cy] = [s.look.cx ?? s.hud, s.look.cy ?? 540], inZone = ([x, y]) => Math.abs(x - cx) < CROSS.w && Math.abs(y - cy) < CROSS.h;
    const boxHit = ([x, y, w, h]) => x < cx + CROSS.w && x + w > cx - CROSS.w && y < cy + CROSS.h && y + h > cy - CROSS.h;
    for (const w of s.panel) if (boxHit(w.box)) bad.push(`${s.name} Instrument Panel: ${w.label} at ${w.box.map(Math.round).join(", ")}`);
    for (const w of s.beams) {
      if (boxHit(w.box)) bad.push(`${s.name} Projection: ${w.label} at ${w.box.map(Math.round).join(", ")}`);
      if (w.aim && cone(w.aim, w.box).some(inZone)) bad.push(`${s.name} Projection: the beam to ${w.label} crosses the crosshair`);
    }
  }
  expect(bad).toEqual([]);
});

// AdobeWan, 2026-12-21: "these ones seem sub-optimal since they aren't emitting from a dash". A beam starts at a part of
// the cockpit the ship names (its emitter, vent, lit strip or dash edge) or below the screen's bottom edge, never at a
// point in mid-air under the widget.
test("every Projection beam starts at a named part of the cockpit or below the screen, never in mid-air", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const ships = await page.evaluate(SHIPS_LIT);
  const bad = [];
  for (const s of ships) {
    const L = s.look, ev = ((L.row || L.pcols || L.cols || L.split || {}).ev), real = L.em && L.em.k === "real";
    for (const w of s.beams) if (w.aim) {
      const [, y] = w.aim;
      if (y === 1080) continue;
      if (L.lit && L.lit.y === y) continue;
      if (ev && ev[1] === y) continue;
      if (real && L.em.at[1] === y) continue;
      if (L.lens && L.lens[1] === y) continue;
      bad.push(`${s.name}: the beam to ${w.label} starts at ${w.aim.map(Math.round).join(", ")}, which the ship does not name`);
    }
  }
  expect(bad).toEqual([]);
});

// AdobeWan, 2026-12-28: "on the gladius they come up from the bottom now instead of from the radar", then "they should
// have been able to 'emit' from the same place that the beams that make up the radar emit from, so they would look like
// part of the cockpit". A distance limit had dropped the lens on these three; the rows sit 53 to 118 px under it.
test("the Gladius, Vanguard and Ares are lit from the lens their radar is projected from, every beam from that one point", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const ships = Object.fromEntries((await page.evaluate(SHIPS_LIT)).map(s => [s.name, s]));
  for (const [name, lens] of [["Aegis Gladius", [959, 862]], ["Aegis Vanguard Harbinger", [957, 858]], ["Crusader Ares Star Fighter", [960, 943]]])
    expect(ships[name].beams.map(w => w.aim), name).toEqual([lens, lens, lens, lens]);
});

// AdobeWan, 2026-12-28, the Hornet: "distracting and messy when you can't see the ship's dash", "natural projector beams
// that are subtle based on the in-game projectors"; they picked the wide soft haze.
test("a ship lit from its own emitter gets the soft haze, no lines, wedge or dot; the strips and the bottom edge keep their rays, and so does a saved layout", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const modes = await page.evaluate(() => Object.fromEntries(SHIP_TEMPLATES.map(pr => [pr.name, [...new Set(shipLookWidgets(pr, "proj").filter(w => w._aim).map(w => w.holo.rayMode))].join()])));
  expect(Object.keys(modes).filter(n => modes[n] === "haze").sort()).toEqual(["Aegis Gladius", "Aegis Sabre Raven EX", "Aegis Vanguard Harbinger", "Anvil Arrow", "Anvil F7A Hornet Mk II",
    "Crusader Ares Star Fighter", "Esperia Talon", "Kruger L-22 Alpha Wolf", "MISC Freelancer", "Origin 125a", "Origin 325a", "Origin M80", "RSI Scorpius"]);
  expect([modes["MISC Hull B"], modes["Origin 600i"]]).toEqual(["edge", "edge"]);
  const rigs = () => page.evaluate(() => [...document.querySelectorAll(".holo-rig")].map(r => { const h = r.querySelector(".holo-haze"), seen = s => getComputedStyle(r.querySelector(s)).display !== "none";
    return { haze: !!h && getComputedStyle(h).backgroundImage.startsWith("conic-gradient"), lines: r.querySelectorAll("line").length, cone: seen(".holo-cone"), base: seen(".holo-base") }; }));
  await page.evaluate(() => { closeWelcome(); addPreset("ship-anvil-f7a-hornet-mk-ii", { look: "proj" }); });
  expect(await rigs()).toEqual(Array(4).fill({ haze: true, lines: 0, cone: false, base: false }));
  await app.reload();
  expect(await rigs()).toEqual(Array(4).fill({ haze: true, lines: 0, cone: false, base: false }));
  // Hornet layouts saved before the haze: Near Edge rays and a cone, still drawn
  await page.evaluate(() => { for (const w of profile.widgets) w.holo.rayMode = "edge"; saveStep(); });
  await app.reload();
  for (const r of await rigs()) { expect(r.haze).toBe(false); expect(r.lines).toBeGreaterThan(0); expect(r.cone).toBe(true); }
});

// AdobeWan, 2026-12-21, by ship: these lose the beams that crossed a radar or a screen, or take them from the lit parts
// of their dash.
test("AdobeWan's notes of 2026-12-21: Buccaneer, Starlancer, Hull B, 600i, M50, 325A, Archimedes and the RSI ships", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const ships = Object.fromEntries((await page.evaluate(SHIPS_LIT)).map(s => [s.name, s]));
  const aims = n => ships[n].beams.filter(w => w.aim).map(w => Math.round(w.aim[1]));
  // Moved to the dash at the bottom edge later that day ("avoid having the widgets obscuring any of the 'window'"):
  // lit from below the screen, never out of the radar screen.
  for (const n of ["Origin 600i", "Origin M50", "RSI Constellation Mk IV Taurus", "RSI Mantis"]) expect(aims(n), n).toEqual([1080, 1080, 1080, 1080]);
  expect(aims("RSI Perseus")).toEqual([]);   // its row sits on the crossbar above the radar
  expect(aims("MISC Starlancer Max")).toEqual([888, 888, 888, 888]);   // the lit yellow strip on the dash
  expect(aims("MISC Hull B")).toEqual([834, 834, 834, 834]);   // the strip itself, where its radar's rays meet the dash: 868 was 34 px under it, on the dark dash (2026-12-29)
  expect(aims("Origin 325a")).toEqual([722, 722, 722, 722]);   // the amber lamp on the frame over the row, where its cockpit picture shows it
  // Later still, on the window sheets: the Buccaneer back up on its dash panel, smaller, and the Archimedes between its
  // 0 m/s and AB readouts. Both sit on the dash, so no beam.
  expect(aims("Drake Buccaneer")).toEqual([]);
  expect(aims("Kruger P-72 Archimedes")).toEqual([]);
  for (const n of ["RSI Aurora Mk I MR", "RSI Scorpius"]) expect(aims(n).length, n).toBe(4);   // AdobeWan: these "look good", unchanged
});

// AdobeWan, 2026-12-21: "The hurricane they're still up by the crosshair. We want to avoid having the widgets obscuring
// any of the 'window' - especially near the cockpit where players need to aim." These ships had their row over the
// window; it now sits on the dash (or, with no dash in view, on the screen's bottom edge), well below where the pilot aims.
const OFF_WINDOW = ["Aegis Hammerhead", "Anvil Hurricane", "AopoA Khartu-al", "ARGO RAFT", "Banu Defender",
  "C.O. Mustang Alpha", "Drake Clipper", "Drake Golem", "Drake Vulture", "Esperia Blade", "Esperia Stinger", "Mirai Fury",
  "Mirai Guardian", "MISC Prospector", "MISC Reliant Tana", "Origin 600i", "Origin M50", "RSI Constellation Mk IV Taurus", "RSI Mantis"];
// (The Shiv left this list on 2026-12-23: AdobeWan housed it in its console, whose top edge is at y 658 in flight. Its own test is above.)
test("AdobeWan's window rule of 2026-12-21: the ships whose row sat over the window now keep it low, on the dash or the bottom edge", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const tops = await page.evaluate(names => names.map(n => { const pr = SHIP_TEMPLATES.find(t => t.name === n);
    return [n, Math.min(...["panel", "proj"].flatMap(look => shipLookWidgets(pr, look).map(w => w._b.y)))]; }), OFF_WINDOW);
  expect(tops.filter(([, y]) => y < 780).map(([n, y]) => `${n}: top at ${y}`)).toEqual([]);
});

// AdobeWan, 2026-12-29: "The Drake Golem OX widgets are placed off to the left, seems like they could be centered and affixed
// to the bottom", with a screenshot of the row where they put it. The window's lower frame is at y 948 there.
test("the Drake Golem's row sits at the bottom center, under the window, where AdobeWan put it", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const rows = await page.evaluate(() => ["panel", "proj"].map(look => { const b = boxAround(shipLookWidgets(SHIP_TEMPLATES.find(t => t.name === "Drake Golem"), look).map(w => w._b)); return [b.x + b.w / 2, b.y, b.y + b.h]; }));
  expect(rows).toEqual([[960, 976, 1056], [960, 976, 1056]]);
});

// AdobeWan's pinned notes on the window sheets, 2026-12-21. Drake: "These were actually fine if they were just a bit
// smaller. Shrink them so they are short enough that they line up with the panel right before the glass" and "same rules
// as buccaneer apply to all of drake. Because their non-advanced HUD projects up ever so slightly we can do the same, just
// reduce the size." Archimedes: "Shrink them and make them fit between the 0 m/s and afterburner widgets." These rows sit
// on the dash top, above the 780 line, so they must stay small: 48 px plates or less, below the crosshair zone.
const DASH_TOP = { "Drake Buccaneer": 56, "Drake Cutlass Black": 48, "Drake Cutter": 44, "Drake Ironclad Command Module": 48,
  "Kruger P-72 Archimedes": 40 };
test("AdobeWan's pinned notes of 2026-12-21: Drake and Archimedes rows sit small on the dash top", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const got = await page.evaluate(names => names.map(n => { const pr = SHIP_TEMPLATES.find(t => t.name === n), ws = shipLookWidgets(pr, "panel");
    return [n, Math.max(...ws.map(w => w._b.h)), Math.min(...ws.map(w => w._b.y))]; }), Object.keys(DASH_TOP));
  for (const [n, h, top] of got) { expect(h, n).toBeLessThanOrEqual(DASH_TOP[n] + 32); expect(top, n).toBeGreaterThan(600); }
});

// AdobeWan, 2026-12-23: "on the Drake Ships, when we shrank the widgets, shrink the size of the dots as well as the borders
// so they look less 'chunky'", then "do the same border thickness changes to the other drake ships". Every other maker keeps
// the weights it had. 2026-12-29: "update drakes corners to be less thick": 1.5 px at every size.
test("every Drake ship draws thinner borders and smaller dots, the smallest rows the smallest; other makers keep theirs", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const got = await page.evaluate(() => ALL_SHIP_TEMPLATES.flatMap(pr => LOOK_IDS.map(look => {
    const ws = shipLookWidgets(pr, look), by = l => ws.find(w => w.label === l), fr = ws.filter(w => w.frame);
    return { ship: pr.name, look, drake: pr.theme === "drake", row: by("Roll")._b.h + by("THR")._b.h, maker: (shipFrame(pr) || { spec: {} }).spec.weight,
      dot: [...new Set(ws.filter(w => w.type === "stick").map(w => w.dot))], wt: [...new Set(fr.map(w => w.frame.wt))], ds: [...new Set(fr.map(w => w.frame.ds ?? 3))] };
  })));
  const small = { 48: { dot: 3, wt: 1.5, ds: 2 }, 56: { dot: 4, wt: 1.5, ds: 2 }, 64: { dot: 4, wt: 1.5, ds: 2 }, 80: { dot: 4, wt: 1.5, ds: 2 } }, sizes = new Set();
  for (const g of got) {
    const n = `${g.ship} / ${g.look}`, want = g.drake ? small[g.row] : { dot: 5, wt: g.maker, ds: 3 };
    if (g.drake) sizes.add(g.row);
    expect(g.dot, n).toEqual([g.look === "minimal" ? 4 : want.dot]);   // Minimalist's sticks are full size on every ship
    if (g.wt.length) { expect(g.wt, n).toEqual([want.wt]); expect(g.ds, n).toEqual([want.ds]); }
  }
  expect([...sizes].sort((a, b) => a - b)).toEqual([48, 56, 80]);
});

// AdobeWan, 2026-12-23: "need to increase the contrast of the instrument panel drake widgets by about 20%". Text contrast
// (WCAG ratio) over each cockpit picture, against the 30% amber with no backing it had: about 20% more on average, more
// on every ship. Projection and Minimalist keep their own light.
test("Drake's Instrument Panel text stands out about 20% more than on plain 30% amber, on every Drake cockpit", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const ships = await page.evaluate(() => SHIP_TEMPLATES.filter(p => p.theme === "drake").map(p => ({ name: p.name, ws: shipLookWidgets(p, "panel"),
    other: ["minimal", "proj"].map(l => shipLookWidgets(p, l).filter(w => w.type === "axis").map(w => w.bgAlpha)) })));
  const gains = [];
  for (const { name, ws, other } of ships) {
    for (const w of ws) expect([w.bgAlpha, w.frame.back], name).toEqual([24, 25]);
    expect(other[0], name).toEqual([21, 21]);
    const jpg = "data:image/jpeg;base64," + fs.readFileSync(path.join(__dirname, "..", "Background Images for Edit Mode", "Ships", name + ".jpg")).toString("base64");
    const gain = await page.evaluate(async ([jpg, ws]) => {
      const img = new Image(); img.src = jpg; await img.decode();
      const c = document.createElement("canvas"); c.width = 1920; c.height = 1080; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, 1920, 1080);
      const lin = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4, L = p => 0.2126 * lin(p[0]) + 0.7152 * lin(p[1]) + 0.0722 * lin(p[2]);
      const over = (p, q, a) => p.map((v, i) => v * (1 - a) + q[i] * a);
      let now = 0, was = 0;
      for (const w of ws) { const d = g.getImageData(w._b.x, w._b.y, w._b.w, w._b.h).data, ink = L(hexRgb(w.text)) + 0.05, amber = hexRgb(w.bg);
        for (let i = 0; i < d.length; i += 16) { const p = [d[i], d[i + 1], d[i + 2]];
          now += ink / (L(over(over(p, [2, 6, 12], w.frame.back / 100), amber, w.bgAlpha / 100)) + 0.05); was += ink / (L(over(p, amber, 0.3)) + 0.05); } }
      return now / was;
    }, [jpg, ws]);
    expect(gain, name).toBeGreaterThan(1.09);   // 1.0999 is all there is on black (the Golem, 2026-12-29): the lighter amber's share, with nothing behind it to darken
    gains.push(gain);
  }
  const mean = gains.reduce((a, b) => a + b, 0) / gains.length;
  expect(mean).toBeGreaterThan(1.15); expect(mean).toBeLessThan(1.25);
});

// AdobeWan, 2026-12-23, on the Buccaneer: "scale them so they are more in line with the two UI elements on either side of
// them. Want it to look like a single system." Boxes are x, y, w, h.
// Fitted to the picture first, it was "still way too low" in flight (AdobeWan, 2026-12-26): there the dash sits about 72 px
// higher. So the boxes and the radar's topmost contact mark are the ones in that in-flight capture, in 1920 x 1080.
test("the Buccaneer's row sits between the game's speed and afterburner boxes as they are in flight: as tall, level, and clear of the radar", async ({ app, page }) => {
  const SPEED = [774, 728, 73, 56], BURNER = [1077, 730, 72, 56], RADAR_TOP = 785;
  await app.open({ query: "?edit" });
  for (const look of ["panel", "proj"]) {
    const b = await page.evaluate(look => Object.fromEntries(shipLookWidgets(SHIP_TEMPLATES.find(p => p.name === "Drake Buccaneer"), look).map(w => [w.label, w._b])), look);
    const top = b.Roll.y, bottom = b.THR.y + b.THR.h, left = b.Strafe.x, right = b["Pitch / Yaw"].x + b["Pitch / Yaw"].w;
    for (const [, y, , h] of [SPEED, BURNER]) { expect(Math.abs(top - y), look).toBeLessThanOrEqual(2); expect(Math.abs(bottom - (y + h)), look).toBeLessThanOrEqual(2); }
    expect(bottom, look).toBeLessThanOrEqual(RADAR_TOP);
    for (const g of [left - (SPEED[0] + SPEED[2]), BURNER[0] - right]) { expect(g, look).toBeGreaterThanOrEqual(8); expect(g, look).toBeLessThanOrEqual(16); }
  }
});
