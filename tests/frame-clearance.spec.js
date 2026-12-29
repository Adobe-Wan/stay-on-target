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

test("AopoA: a plain rectangle of glass, the slanted bars stand clear of it on the Position side", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit" });
  const r = await page.evaluate(() => { closeWelcome();
    buildShipLook(SHIP_TEMPLATES.find(p => p.name === "AopoA Khartu-al"), "proj"); closeWizard();
    return profile.widgets.map(w => { const s = runtime[w.id].root.querySelector(".wframe"), W = +s.getAttribute("width");
      const bars = [...s.querySelectorAll("path")].filter(p => +p.getAttribute("stroke-width") >= 2).map(p => { const L = p.getTotalLength(), xs = [0, L].map(d => p.getPointAtLength(d).x); return [Math.min(...xs), Math.max(...xs)]; });
      return { k: w.frame.k, pos: w.frame.pos || "c", glass: s.querySelector(":scope > rect") && s.querySelector(":scope > rect").getAttribute("rx"), W, bars }; }); });
  for (const w of r) {
    expect(w.k).toBe("slant-bar");
    expect(w.glass).toBe("0");   // square corners
    expect(w.bars.length).toBe(w.pos === "c" ? 2 : 1);
    for (const [x0, x1] of w.bars) expect(x1 < 0 || x0 > w.W, JSON.stringify(w)).toBe(true);   // wholly outside the glass
  }
});

test("concentric corners: a style's inner line keeps an even gap to its outer one (Grey's CRT bezel)", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit" });
  const r = await page.evaluate(() => { closeWelcome();
    buildShipLook(SHIP_TEMPLATES.find(p => p.name === "Grey's Shiv"), "panel"); closeWizard();
    return profile.widgets.map(w => { const s = runtime[w.id].root.querySelector(".wframe");
      const ps = [...s.querySelectorAll("path")].filter(p => p.getAttribute("fill") === "none" && !p.getAttribute("stroke").startsWith("rgba(0,0,0"));
      const radius = p => +p.getAttribute("d").match(/A([\d.]+) /)[1], inset = p => { const t = (p.getAttribute("transform") || "").match(/translate\(([\d.]+)/); return t ? +t[1] : 0; };
      return ps.map(p => ({ r: radius(p), inset: inset(p) })); }); });
  for (const lines of r) {
    expect(lines.length).toBe(2);
    const [o, i] = lines;
    expect(i.r).toBe(o.r - (i.inset - o.inset));   // inner radius = outer radius - the gap
  }
});

// Roll over Throttle is one plate drawn by two widgets. Where one drew over the other, the see-through glass showed twice: a dark band across
// 41 of the 72 ships' plates (seen while checking 3.3.0).
test("Roll and Throttle meet edge to edge on every ship: neither draws its glass over the other", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const got = await page.evaluate(() => SHIP_TEMPLATES.flatMap(t => {
    profile.widgets = []; buildShipLook(t, "panel"); rebuildAll();
    const edge = (join, side) => { const w = profile.widgets.find(w => w.frame && w.frame.join === join); if (!w) return null; const s = document.querySelector(`.widget[data-id="${w.id}"] > .wframe`), r = s.getBoundingClientRect(); return r[side] + (side === "bottom" ? -1 : 1) * r.height / 2; };
    const up = edge("b", "bottom"), low = edge("t", "top"); return up == null ? [] : [[t.name, Math.abs(up - low)]];
  }));
  expect(got.length).toBeGreaterThan(60);
  expect(got.filter(g => g[1] > 0.01)).toEqual([]);
});
