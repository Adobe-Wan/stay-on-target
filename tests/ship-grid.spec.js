// Ship layouts sit on a clean grid (AdobeWan, 2026-12-17): "our preset layouts should require a clean grid", "throttle
// and roll should be aligned since they are rectangular. The joystick inputs should match each other and be square /
// 1:1". Checked for every ship in every look, as data (the boxes each look places) and, for the look a ship starts in,
// as drawn on screen.
const { test, expect } = require("./fixtures/app");

test.use({ viewport: { width: 1920, height: 1080 } });
const on4 = v => Math.abs(v - Math.round(v / 4) * 4) < 0.01;

test("every ship, every look: square matching sticks level at the bottom, one-size Roll and Throttle lined up, edges on the 4 px grid, nothing overlapping", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const all = await page.evaluate(() => SHIP_TEMPLATES.flatMap(pr => LOOK_IDS.map(look => [pr.name + " / " + look, Object.fromEntries(shipLookWidgets(pr, look).map(w => [w.label, w._b]))])));
  expect(all.length).toBe(72 * 3);
  const bad = [];
  for (const [name, b] of all) {
    const s = b.Strafe, f = b["Pitch / Yaw"], r = b.Roll, t = b.THR, p = [];
    if (s.w !== s.h || f.w !== f.h || s.w !== f.w) p.push("sticks not one square size");
    if (s.y + s.h !== f.y + f.h) p.push("stick bottoms not level");
    if (r.w !== t.w || r.h !== t.h) p.push("Roll and Throttle differ in size");
    const stacked = Math.abs(r.x - t.x) < Math.abs(r.y - t.y);
    if (stacked ? r.x !== t.x : r.y !== t.y) p.push("Roll and Throttle not lined up");
    // A Row's sticks are sized by their drawn border to match the plate (AdobeWan, 2026-12-18), so in a Row it is that
    // drawn box, the input grown by the border's reach, that sits on the grid.
    const row = r.x === t.x && r.y + r.h === t.y && s.h < r.h + t.h, d = row ? (r.h + t.h - s.h) / 2 : 0, grow = q => ({ x: q.x - d, y: q.y - d, w: q.w + 2 * d, h: q.h + 2 * d });
    if ([grow(s), grow(f), r, t].some(q => ![q.x, q.y, q.w, q.h].every(on4))) p.push("off the 4 px grid");
    const bs = Object.values(b);
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) { const a = bs[i], c = bs[j]; if (a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h) p.push("widgets overlap"); }
    if (p.length) bad.push(name + ": " + [...new Set(p)].join(", "));
  }
  expect(bad).toEqual([]);
});

test("every ship as built: the two sticks draw one square size, Roll and Throttle draw one size and line up", async ({ app, page }) => {
  test.setTimeout(240_000);
  await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit" });
  const bad = await page.evaluate(() => {
    closeWelcome(); const out = [];
    for (const pr of SHIP_TEMPLATES) {
      profile.widgets = []; buildShipLook(pr, SHIP_LOOK_DEFAULT); closeWizard();
      const b = Object.fromEntries(profile.widgets.map(w => [w.label, boxOf(w)])), s = b.Strafe, f = b["Pitch / Yaw"], r = b.Roll, t = b.THR;
      const gs = profile.widgets.filter(w => w.type === "stick").map(w => { const c = runtime[w.id].canvas; return [c.offsetWidth, c.offsetHeight]; });
      const p = [];
      if (gs[0][0] !== gs[0][1] || gs[1][0] !== gs[1][1] || gs[0][0] !== gs[1][0]) p.push("stick grids " + JSON.stringify(gs));
      if (Math.round(s.w) !== Math.round(f.w) || Math.round(s.h) !== Math.round(f.h)) p.push("stick boxes differ");
      if (Math.round(r.w) !== Math.round(t.w) || Math.round(r.h) !== Math.round(t.h)) p.push(`Roll ${Math.round(r.w)}x${Math.round(r.h)}, Throttle ${Math.round(t.w)}x${Math.round(t.h)}`);
      const stacked = Math.abs(r.x - t.x) < Math.abs(r.y - t.y);
      if (Math.abs(stacked ? r.x - t.x : r.y - t.y) > 0.5) p.push("Roll and Throttle not lined up");
      if (p.length) out.push(pr.name + ": " + p.join(", "));
    }
    return out;
  });
  expect(bad).toEqual([]);
});

// The final design spec (2026-12-18): Roll and Throttle are two rows of one plate in a Row (one left edge, one width,
// the rows meeting with no gap, the two names on one edge and the two gauges in one column), widgets in a group 8 px
// apart, and the group mirrored on the cockpit's own HUD center.
test("every ship, every look: a Row's Roll and Throttle are one plate, 8 px gaps, the group mirrored on the ship's HUD center", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const all = await page.evaluate(() => SHIP_TEMPLATES.flatMap(pr => LOOK_IDS.map(look => ({ name: pr.name + " / " + look, cx: hudCx(pr), free: !!(pr.look.cols || pr.look.pcols || pr.look.native || (pr.look.row && (pr.look.row.cx != null || pr.look.row.sticks))), split: !!(pr.look.row && pr.look.row.sticks),
    b: Object.fromEntries(shipLookWidgets(pr, look).map(w => [w.label, { ...w._b, join: w.frame && w.frame.join }])) }))));
  const bad = [];
  for (const { name, cx, free, split, b } of all) {
    const s = b.Strafe, f = b["Pitch / Yaw"], r = b.Roll, t = b.THR, p = [];
    if (r.join || t.join) {   // (split sticks, row.sticks, sit apart from the plate on AdobeWan's word: only the plate is checked)
      if (r.join !== "b" || t.join !== "t") p.push("joins are not Roll above Throttle");
      if (r.x !== t.x || r.w !== t.w || r.y + r.h !== t.y || r.h !== t.h) p.push("not two equal rows of one plate");
      // Sticks are centered on the plate and drawn as tall as it (AdobeWan, 2026-12-18), their borders 8 px from it.
      const d = (r.h + t.h - s.h) / 2;
      if (!split && s.y + s.h === f.y + f.h && s.y + s.h / 2 !== r.y + r.h && !name.endsWith("minimal")) p.push("plate not level with the sticks");
      if (!split && !name.endsWith("minimal") && (r.x - (s.x + s.w + d) < 8 || f.x - d - (r.x + r.w) < 8)) p.push("closer than 8 px");
    }
    const xs = Object.values(b).flatMap(q => [q.x, q.x + q.w]), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
    if (!free && Math.abs(mid - cx) > 1) p.push(`centered on ${mid}, HUD center ${cx}`);
    if (p.length) bad.push(name + ": " + p.join(", "));
  }
  expect(bad).toEqual([]);
});

// "Minimalist's gaps are uneven on the Drake Clipper, Drake Cutter, P-72 and Razor" (known limit of 3.3.0). The five left out stand
// far left of the crosshair on purpose, off the window (AdobeWan, 2026-12-21).
test("Minimalist: Roll and Throttle stand midway between the sticks, both gaps equal", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const got = await page.evaluate(() => SHIP_TEMPLATES.map(pr => { const b = Object.fromEntries(shipLookWidgets(pr, "minimal").map(w => [w.label, w._b])), r = b.Roll, t = b.THR, s = b.Strafe, f = b["Pitch / Yaw"];
    return [pr.name, Math.min(r.x, t.x) - (s.x + s.w), f.x - Math.max(r.x + r.w, t.x + t.w)]; }));
  expect(got.filter(([, l, r]) => l !== r).map(g => g[0]).sort()).toEqual(["ARGO RAFT", "Banu Defender", "Drake Vulture", "Origin 600i", "RSI Mantis"]);
});

test("as built (AdobeWan's mockup, 2026-12-18): each name is centered over its gauge, and both rows share one center line", async ({ app, page }) => {
  test.setTimeout(240_000);
  await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit" });
  const bad = await page.evaluate(() => {
    closeWelcome(); const out = [];
    for (const pr of SHIP_TEMPLATES) for (const look of LOOK_IDS) {
      profile.widgets = []; buildShipLook(pr, look); closeWizard();
      const r = profile.widgets.find(w => w.label === "Roll"), t = profile.widgets.find(w => w.label === "THR");
      if (!(r.frame && r.frame.join)) continue;
      // A small Row (rows under 36 px) shows its gauges without names (AdobeWan, 2026-12-21: shrink Drake's rows and the
      // Archimedes'); only its gauges are checked.
      const at = e => e.getBoundingClientRect(), rt0 = runtime[r.id].root.querySelector(".title"), tt0 = runtime[t.id].root.querySelector(".title");
      if (!rt0 !== !tt0) { out.push(pr.name + " / " + look + ": one name shown, one not"); continue; }
      const rn = rt0 ? at(rt0) : null, tn = tt0 ? at(tt0) : null;
      const rg = at(runtime[r.id].canvas), tg = at(runtime[t.id].canvas), rb = at(runtime[r.id].root), tb = at(runtime[t.id].root);
      const p = [];
      const mid = q => (q.left + q.right) / 2, axis = mid(rb);
      if ([rn, tn, rg, tg].filter(Boolean).some(q => Math.abs(mid(q) - axis) > 1)) p.push("a name or gauge off the plate's center line");
      if (rn && (rn.bottom > rg.top + 0.5 || tn.bottom > tg.top + 0.5)) p.push("a name not above its gauge");
      if (rg.top < rb.top || rg.bottom > rb.bottom || tg.top < tb.top || tg.bottom > tb.bottom) p.push("a gauge outside its row");
      // The gauge reads as a gauge (the M60 report, 2026-12-29: its arc was 16 px, hidden behind a 24 px value, and THR's
      // value was printed on the track). From 32 px rows up the arc also clears "-100%", 4 px each side. The Archimedes' 20 px rows, set by AdobeWan, are the one smaller arc.
      const rv = at(runtime[r.id].root.querySelector(".val")), tv = at(runtime[t.id].root.querySelector(".val"));
      if (rb.height >= 24 && rg.width < (rb.height >= 31 ? rv.width + 8 : 24)) p.push(`Roll arc ${rg.width} px, its value ${rv.width} px`);
      if (rn && tv.top < tg.bottom - 0.5) p.push("the THR value on its track");
      if (p.length) out.push(pr.name + " / " + look + ": " + p.join(", "));
    }
    return out;
  });
  expect(bad).toEqual([]);
});

// Design spec, 2026-12-18: "Minimalist and Instrument Panel border never under 50%; Instrument Panel reuses the
// Projection boxes".
test("Instrument Panel sits on the Projection boxes, and no border outside Projection is under 50%", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const bad = await page.evaluate(() => SHIP_TEMPLATES.flatMap(s => {
    const out = [], P = shipLookWidgets(s, "proj").map(w => w._b), I = shipLookWidgets(s, "panel");
    I.forEach((w, i) => { if (JSON.stringify(w._b) !== JSON.stringify(P[i])) out.push(s.id + " " + w.label + ": panel box differs"); });
    for (const look of ["panel", "minimal"]) for (const w of shipLookWidgets(s, look)) if (w.frame && w.frame.a < 50) out.push(s.id + " " + look + " " + w.label + ": border " + w.frame.a + "%");
    return out;
  }));
  expect(bad).toEqual([]);
});

// AdobeWan, 2026-12-18: "scale up the joystick inputs so that they are the same height as the throttle + roll input on
// projection view. Maintain their aspect ratio, and target 4-8px of spacing between them. Right now there is slight
// overlap". Measured as drawn, border included, on every ship whose Projection is a Row.
test.describe("Projection Row: sticks as tall as the Roll + Throttle plate, 4 to 8 px from it", () => {
  test.use({ viewport: { width: 1920, height: 1080 } });
  test("every ship", async ({ app, page }) => {
    test.setTimeout(120_000);
    await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit" });
    await page.evaluate(() => closeWelcome());
    const bad = await page.evaluate(async () => {
      const out = [], drawn = w => { const r = runtime[w.id].root, f = r.querySelector(":scope > .wframe, :scope > .holo-in > .wframe"), a = r.getBoundingClientRect();
        if (!f) return a; const b = f.getBoundingClientRect(); return { left: Math.min(a.left, b.left), right: Math.max(a.right, b.right), top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom) }; };
      for (const pr of SHIP_TEMPLATES) {
        if (pr.look.native || !shipLookWidgets(pr, "proj").some(w => w.frame && w.frame.join)) continue;
        const split = !!(pr.look.row && pr.look.row.sticks);   // sticks apart from the plate (AdobeWan, 2026-12-21): no gap to measure
        profile.widgets = []; buildShipLook(pr, "proj");
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const R = lookRoles(profile.widgets), s = drawn(R.strafe), f = drawn(R.flight), roll = drawn(R.roll), thr = drawn(R.thr);
        const plate = { left: Math.min(roll.left, thr.left), right: Math.max(roll.right, thr.right), top: roll.top, bottom: thr.bottom };
        const h = x => Math.round(x.bottom - x.top), gl = Math.round(plate.left - s.right), gr = Math.round(f.left - plate.right);
        // Within 2 px: Grey's CRT bezel on Roll reaches 2 px above the plate's own box.
        // A small Row (row.size under 64, 2026-12-21): the Kruger and Grey's bezels reach a few px past a 40 to 48 px plate, so 6 px.
        const small = !!(pr.look.row && pr.look.row.size < 64), tol = small ? 6 : 2;
        if (Math.abs(h(s) - h(plate)) > tol || Math.abs(h(f) - h(plate)) > tol) out.push(`${pr.name}: sticks ${h(s)}/${h(f)} px, plate ${h(plate)} px`);
        if (!split && Math.abs(Math.round((s.top + s.bottom) - (plate.top + plate.bottom))) > tol) out.push(`${pr.name}: sticks not level with the plate`);
        if (!split && (gl < 4 || gl > 8 || gr < 4 || gr > 8)) out.push(`${pr.name}: gaps ${gl} / ${gr} px`);
        // A small Row (row.size under 64, on AdobeWan's word, 2026-12-21) may go down to 24 px stick inputs (their
        // frames add the rest).
        const sw = Math.round(R.strafe.dims.box), least = small ? 24 : 48;
        if (Math.abs(runtime[R.strafe.id].canvas.offsetWidth - runtime[R.strafe.id].canvas.offsetHeight) > 0 || sw < least) out.push(`${pr.name}: stick not square or too small`);
      }
      return out;
    });
    expect(bad).toEqual([]);
  });
});

// AdobeWan, 2026-12-18 (F7A Hornet Mk II): "fix instances like this on the f7a hornet layout where the thrust and roll
// are stacked but they are different sizes", then "more like this" (a mockup: each name centered over its gauge, the
// arc and the track on one center line). Wherever Roll and Throttle are stacked, in any look, measured both as boxes
// and as drawn ink (Instrument Panel and Minimalist; Projection's glow
// widens the ink, and its boxes are the Instrument Panel's).
test("every ship, every look: stacked Roll and Throttle gauges are centered on one line, as drawn", async ({ app, page }) => {
  test.setTimeout(240_000);
  await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit" });
  const bad = await page.evaluate(async () => {
    closeWelcome(); const out = [];
    const ink = cv => { const g = cv.getContext("2d"), d = g.getImageData(0, 0, cv.width, cv.height).data, k = cv.getBoundingClientRect().width / cv.width; let a = cv.width, b = -1;
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 20) { if (x < a) a = x; if (x > b) b = x; }
      const left = cv.getBoundingClientRect().left; return b < 0 ? null : [left + a * k, left + (b + 1) * k]; };
    for (const pr of SHIP_TEMPLATES) for (const look of LOOK_IDS) {
      profile.widgets = []; buildShipLook(pr, look); closeWizard();
      const R = lookRoles(profile.widgets), rc = runtime[R.roll.id].canvas, tc = runtime[R.thr.id].canvas;
      const rg = rc.getBoundingClientRect(), tg = tc.getBoundingClientRect();
      const stacked = rg.left < tg.right && tg.left < rg.right && (rg.bottom <= tg.top || tg.bottom <= rg.top);
      if (!stacked) continue;
      const p = [];
      if (Math.abs((rg.left + rg.right) - (tg.left + tg.right)) > 1) p.push(`gauge boxes ${Math.round(rg.left)}+${Math.round(rg.width)} and ${Math.round(tg.left)}+${Math.round(tg.width)} off one center line`);
      if (look !== "proj") {
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const a = ink(rc), b = ink(tc);
        if (!a || !b) p.push("a gauge draws nothing");
        // The mockup's arc is narrower than the Throttle track: both are drawn centered on one line, the arc filling
        // its own box edge to edge.
        else if (Math.abs((a[0] + a[1]) - (b[0] + b[1])) > 2 || Math.abs(a[0] - rg.left) > 1 || Math.abs(a[1] - rg.right) > 1) p.push(`drawn ${a.map(Math.round)} vs ${b.map(Math.round)}`);
      }
      if (p.length) out.push(pr.name + " / " + look + ": " + p.join(", "));
    }
    return out;
  });
  expect(bad).toEqual([]);
});

// AdobeWan, 2026-12-18: "using the above paint mockup as the inspiration, make that the preferred layout for the Glass
// and Projection layouts. Joysticks left and right, roll and thrust stacked in the middle." The one exception is the
// Mirai Razor, where a centered Row would sit on its MFD, its radar well or the crosshair.
test("Instrument Panel and Projection: every ship but the Razor is sticks left and right, Roll over Throttle between them", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const bad = await page.evaluate(() => SHIP_TEMPLATES.flatMap(pr => ["panel", "proj"].map(look => {
    const b = Object.fromEntries(shipLookWidgets(pr, look).map(w => [w.label, w._b])), s = b.Strafe, f = b["Pitch / Yaw"], r = b.Roll, t = b.THR;
    const ok = r.x === t.x && r.y + r.h === t.y && s.x + s.w < r.x && f.x > r.x + r.w;
    return ok === (pr.name !== "Mirai Razor") ? null : pr.name + " / " + look;
  }).filter(Boolean)));
  expect(bad).toEqual([]);
});
