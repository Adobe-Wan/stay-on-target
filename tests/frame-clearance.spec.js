// A frame never cuts into a widget's input area (AdobeWan, 2026-12-16: "Don't have AopoA cut off the stick area. Just
// make it rectangular."; 2026-12-17: "I thought I gave explicit instructions that the Aopoa design system does not cut
// into the Inputs"). For every ship in every look, and for every Border Options style at every Position, in Flat and
// Projector, with Background Behind on the whole widget or the input only: the glass covers all four corners of the
// input, and no line of the frame crosses into it.
const { test, expect } = require("./fixtures/app");

test.use({ viewport: { width: 1920, height: 1080 } });

// In the page: problems with each widget's frame against its input area (the canvas).
const audit = () => {
  window.__frameAudit = tag => {
    const out = [];
    for (const w of profile.widgets) {
      const rt = runtime[w.id], root = rt.root, s = root.querySelector(".wframe"); if (!s || !rt.canvas) continue;
      let cx = 0, cy = 0; for (let e = rt.canvas; e && e !== root; e = e.offsetParent) { cx += e.offsetLeft; cy += e.offsetTop; }
      const R = { x: cx - (parseFloat(s.style.left) || 0), y: cy - (parseFloat(s.style.top) || 0), w: rt.canvas.offsetWidth, h: rt.canvas.offsetHeight };
      // The plain edge styles draw on the input's own edge when Background Behind is Input Only: that is the border.
      const edge = ["all", "top", "bottom", "sides", "brackets", "corners", "side-bar"].includes(w.frame.k), tol = edge ? 1.5 : 0;
      const probs = new Set();
      for (const p of s.querySelectorAll("path,rect")) {
        if (p.closest("defs")) continue;
        const st = p.getAttribute("stroke"); if (!st || st === "none" || st.startsWith("rgba(0,0,0")) continue;   // the CRT's scanlines are the screen
        const sw = +(p.getAttribute("stroke-width") || 1) / 2, L = p.getTotalLength();
        for (let d = 0; d <= L; d += 1) { const q = p.getPointAtLength(d);
          if (q.x > R.x + tol + sw && q.x < R.x + R.w - tol - sw && q.y > R.y + tol + sw && q.y < R.y + R.h - tol - sw) { probs.add("a line crosses the input"); break; } }
      }
      const k = w.frame.k;
      if (!["rail", "side-bar", "slant-bar"].includes(k)) {   // those three paint a plain rectangle of glass
        const pe = document.createElementNS("http://www.w3.org/2000/svg", "path"); pe.setAttribute("d", Verseglass.frame.path(k, +s.getAttribute("width"), +s.getAttribute("height"), w.frame.pos || "c")); s.appendChild(pe);
        const pt = s.createSVGPoint();
        for (const [x, y] of [[R.x + 1, R.y + 1], [R.x + R.w - 1, R.y + 1], [R.x + 1, R.y + R.h - 1], [R.x + R.w - 1, R.y + R.h - 1]]) { pt.x = x; pt.y = y; if (!pe.isPointInFill(pt)) probs.add("the glass cuts an input corner"); }
        pe.remove();
      }
      for (const p of probs) out.push(`${tag} ${w.label} (${k}/${w.frame.pos || "c"}${rt.bgIn ? ", Input Only" : ""}): ${p}`);
    }
    return out;
  };
};

test("every ship, every look: no frame cuts into an input", async ({ app, page }) => {
  test.setTimeout(240_000);
  await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit" });
  await page.evaluate(audit);
  const bad = await page.evaluate(() => { closeWelcome(); const out = [];
    for (const pr of SHIP_TEMPLATES) for (const look of LOOK_IDS) { profile.widgets = []; buildShipLook(pr, look); closeWizard(); out.push(...__frameAudit(pr.name + " / " + look)); }
    return out; });
  expect(bad).toEqual([]);
});

test("every Border Options style, every Position, Flat and Projector, whole widget or input only: no frame cuts into an input", async ({ app, page }) => {
  test.setTimeout(240_000);
  await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit" });
  await page.evaluate(audit);
  const bad = await page.evaluate(() => { closeWelcome(); const out = [];
    for (const k of FRAME_IDS) for (const pos of ["l", "c", "r"]) for (const bgFit of ["widget", "input"]) for (const holo of [false, true]) {
      profile.widgets = []; buildShipLook(SHIP_TEMPLATES[0], "panel"); closeWizard();
      for (const w of profile.widgets) { w.frame = { k, pos, wt: 2.5, a: 90 }; w.bgFit = bgFit; if (holo) w.holo = { on: true, tier: "static" }; else delete w.holo; }
      rebuildAll(); out.push(...__frameAudit([k, pos, bgFit, holo ? "Projector" : "Flat"].join(" ")));
    }
    return out; });
  expect(bad).toEqual([]);
});

// Every border a ship layout draws: the two sticks', and the one Roll and Throttle share, which belongs to their group.
const shipFrames = page => page.evaluate(() => { window.shipFrames = () => { drawGroups();
  return [...profile.widgets.filter(w => w.frame).map(w => ({ f: w.frame, s: runtime[w.id].root.querySelector(".wframe") })), ...[...document.querySelectorAll(".gplate")].map(e => ({ f: groupStyle(e.dataset.group).frame, s: e.querySelector(":scope > .wframe:last-of-type") }))]; }; });

test("AopoA: a plain rectangle of glass, the slanted bars stand clear of it on the Position side", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit" });
  await shipFrames(page);
  const r = await page.evaluate(() => { closeWelcome();
    buildShipLook(SHIP_TEMPLATES.find(p => p.name === "AopoA Khartu-al"), "proj"); closeWizard();
    return shipFrames().map(({ f, s }) => { const W = +s.getAttribute("width");
      const bars = [...s.querySelectorAll("path")].filter(p => +p.getAttribute("stroke-width") >= 2).map(p => { const L = p.getTotalLength(), xs = [0, L].map(d => p.getPointAtLength(d).x); return [Math.min(...xs), Math.max(...xs)]; });
      return { k: f.k, pos: f.pos || "c", glass: s.querySelector(":scope > rect") && s.querySelector(":scope > rect").getAttribute("rx"), W, bars }; }); });
  expect(r.length).toBe(3);
  for (const w of r) {
    expect(w.k).toBe("slant-bar");
    expect(w.glass).toBe("0");   // square corners
    expect(w.bars.length).toBe(w.pos === "c" ? 2 : 1);
    for (const [x0, x1] of w.bars) expect(x1 < 0 || x0 > w.W, JSON.stringify(w)).toBe(true);   // wholly outside the glass
  }
});

test("concentric corners: a style's inner line keeps an even gap to its outer one (Grey's CRT bezel)", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit" });
  await shipFrames(page);
  const r = await page.evaluate(() => { closeWelcome();
    buildShipLook(SHIP_TEMPLATES.find(p => p.name === "Grey's Shiv"), "panel"); closeWizard();
    return shipFrames().map(({ s }) => {
      const ps = [...s.querySelectorAll("path")].filter(p => p.getAttribute("fill") === "none" && !p.getAttribute("stroke").startsWith("rgba(0,0,0"));
      const radius = p => +p.getAttribute("d").match(/A([\d.]+) /)[1], inset = p => { const t = (p.getAttribute("transform") || "").match(/translate\(([\d.]+)/); return t ? +t[1] : 0; };
      return ps.map(p => ({ r: radius(p), inset: inset(p) })); }); });
  expect(r.length).toBe(3);
  for (const lines of r) {
    expect(lines.length).toBe(2);
    const [o, i] = lines;
    expect(i.r).toBe(o.r - (i.inset - o.inset));   // inner radius = outer radius - the gap
  }
});

// Turns a ship layout just built into the one an earlier version saved: a border and background on each of the two widgets.
const addAsBefore = page => page.evaluate(() => { window.asBefore = tpl => { delete profile.settings.groupStyles;
  for (const w of profile.widgets) { const o = tpl.find(o => o.label === w.label); if (!o) continue; w.frame = o.frame; w.bgAlpha = o.bgAlpha; delete w.inner; }
  rebuildAll(); }; });

// Roll over Throttle is one plate. It belongs to their group (AdobeWan, 2026-12-30: "Nested group/container: roll +
// Throttle, styled for a shared background plus border"); in layouts saved before that, the two widgets draw half each.
// Where one half drew over the other, the see-through glass showed twice: a dark band across 41 of the 72 ships' plates
// (seen while checking 3.3.0).
test("Roll and Throttle share one background on every ship, and the halves of a saved layout meet edge to edge", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  await addAsBefore(page);
  const got = await page.evaluate(() => SHIP_TEMPLATES.flatMap(t => {
    const tpl = shipLookWidgets(t, "panel").filter(w => w.frame && w.frame.join); if (!tpl.length) return [];
    profile.widgets = []; buildShipLook(t, "panel"); drawGroups();
    const row = profile.widgets.filter(w => tpl.some(o => o.label === w.label)), plates = document.querySelectorAll(".gplate");
    const plain = plates.length === 1 && row.every(w => !w.frame && w.bgAlpha === 0 && !runtime[w.id].root.querySelector(".wframe")), b = plates[0] && plates[0].getBoundingClientRect();
    asBefore(tpl);
    const old = row.map(w => runtime[w.id].root.querySelector(".wframe").getBoundingClientRect()), near = (p, q) => Math.abs(p - q) < 0.5;
    const one = plain && near(b.top, old[0].top) && near(b.bottom, old[1].bottom) && near(b.left, old[0].left) && near(b.right, old[0].right);
    const edge = (join, side) => { const w = profile.widgets.find(w => w.frame && w.frame.join === join); if (!w) return null; const s = document.querySelector(`.widget[data-id="${w.id}"] > .wframe`), r = s.getBoundingClientRect(); return r[side] + (side === "bottom" ? -1 : 1) * r.height / 2; };
    const up = edge("b", "bottom"), low = edge("t", "top"); return up == null ? [] : [[t.name, Math.abs(up - low), one]];
  }));
  expect(got.length).toBeGreaterThan(60);
  expect(got.filter(g => g[1] > 0.01 || !g[2])).toEqual([]);
});

// "refactor the existing manufacturer widgets without changing their appearance" (AdobeWan, 2026-12-30). One ship of each
// maker, in every look, drawn both ways. AopoA's slanted bars differ on purpose: their upper halves used to be under the
// sticks' glass and the lower halves over it, and now all of each bar is over it.
test("a ship layout looks the same with Roll and Throttle's background on their group as it did with half on each", async ({ app, page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await app.open({ query: "?edit" });
  await addAsBefore(page);
  await page.addStyleTag({ content: "body { background: linear-gradient(90deg, #223, #889) !important }" });
  const ships = await page.evaluate(() => { closeWelcome(); const seen = new Set(); return SHIP_TEMPLATES.filter(t => t.theme !== "aopoa" && shipLookWidgets(t, "panel").some(w => w.frame && w.frame.join) && !seen.has(t.theme) && seen.add(t.theme)).map(t => t.id); });
  expect(ships.length).toBeGreaterThan(12);
  const shot = async clip => "data:image/png;base64," + (await page.screenshot({ clip })).toString("base64");
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const bad = [];
  for (const id of ships) for (const look of ["panel", "minimal", "proj"]) {
    const clip = await page.evaluate(([id, look]) => { profile.widgets = []; buildShipLook(SHIP_TEMPLATES.find(t => t.id === id), look); closeWizard(); setEditing(false);
      const rs = profile.widgets.filter(w => w.inner).map(w => runtime[w.id].root.getBoundingClientRect()); if (!rs.length) return null;
      const x = Math.min(...rs.map(r => r.left)) - 24, y = Math.min(...rs.map(r => r.top)) - 24; return { x, y, width: Math.max(...rs.map(r => r.right)) + 24 - x, height: Math.max(...rs.map(r => r.bottom)) + 24 - y }; }, [id, look]);
    if (!clip) continue;
    await frames(); const now = await shot(clip);
    await page.evaluate(([id, look]) => asBefore(shipLookWidgets(SHIP_TEMPLATES.find(t => t.id === id), look)), [id, look]);
    await frames(); const old = await shot(clip);
    await page.evaluate(() => { document.querySelector("#stage").style.visibility = "hidden"; }); const empty = await shot(clip); await page.evaluate(() => { document.querySelector("#stage").style.visibility = ""; });
    const [most, drawn] = await page.evaluate(async pics => { const data = await Promise.all(pics.map(async src => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; }));
      let m = 0; for (let i = 0; i < data[0].length; i++) m = Math.max(m, Math.abs(data[0][i] - data[1][i])); return [m, data[0].some((v, i) => Math.abs(v - data[2][i]) > 60)]; }, [now, old, empty]);
    expect(drawn, `${id} ${look} is in the picture`).toBe(true);
    if (most > 32) bad.push([id, look, most]);   // of 255: a line on a half pixel may land a shade lighter or darker
    test.info().annotations.push({ type: "difference", description: `${id} ${look} ${most}` });
  }
  expect(bad).toEqual([]);
});
