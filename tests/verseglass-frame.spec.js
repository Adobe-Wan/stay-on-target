// Maker borders come from Verseglass (AdobeWan, 2026-12-17: borders belong to the design system, so any product can use
// them). The app inlines the Verseglass Maker Borders renderer once and keeps no copy of its own; a saved frame
// (w.frame) keeps its format and draws through a small adapter, so profiles saved before the switch look the same.
const { test, expect } = require("./fixtures/app");
const fs = require("fs"), path = require("path");
const HTML = fs.readFileSync(path.join(__dirname, "..", "StayOnTarget.html"), "utf8");

test("the inlined Verseglass block names the version it carries, and the app keeps no renderer of its own", async ({ app, page }) => {
  const m = HTML.match(/\/\* verseglass:maker-borders (\d+\.\d+\.\d+) start \*\/[\s\S]*?\/\* verseglass:maker-borders end \*\//);
  expect(m, "inlined block with start and end markers").toBeTruthy();
  expect(HTML.match(/verseglass:maker-borders \d/g)).toHaveLength(1);
  for (const gone of ["MAKER_FRAMES", "MAKER_FRAME_KIND", "function framePath", "function frameLines", "frameSvgBody", "frameSeq"]) expect(HTML, gone).not.toContain(gone);
  await app.open({ query: "?edit" });
  expect(await page.evaluate(() => Verseglass.frame.version)).toBe(m[1]);
});

test("a saved frame draws exactly what Verseglass draws for the same spec", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const bad = await page.evaluate(() => { const out = [], P = { l: "left", c: "center", r: "right" };
    for (const k of FRAME_IDS) for (const pos of ["l", "c", "r"]) for (const x of [{}, { dots: true }, { dots: true, ds: 2 }, { grad: true, glow: 0.6, back: 30 }, { c2: "#123456" }]) {
      const f = { k, pos, wt: 2, a: 80, r: 4, ...x }, o = { c: "#6edff3", ink: "#bcff28", fill: "rgba(1,2,3,0.5)", fillHex: "#010203", fillA: 0.5 };
      Verseglass.frame.resetIds(); const a = frameSvg(f, 96, 48, o);
      Verseglass.frame.resetIds(); const b = Verseglass.frame.svg({ style: k, position: P[pos], weight: 2, opacity: 80, radius: 4, dots: !!x.dots, dotSize: x.ds || 3, accent2: x.c2, fade: !!x.grad, glow: x.glow, backing: x.back },
        96, 48, { color: o.c, ink: o.ink, fill: o.fill, fillColor: o.fillHex, fillAlpha: o.fillA, idPrefix: "f", className: "wframe" });
      if (a !== b) out.push(JSON.stringify(f));
      if (frameOutset(f, 96, 48) !== Verseglass.frame.outset({ style: k, position: P[pos], weight: 2, radius: 4 }, 96, 48)) out.push("outset " + JSON.stringify(f));
    }
    return out; });
  expect(bad).toEqual([]);
});

test("a ship layout's frames and colors come from its maker in Verseglass", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit" });
  const r = await page.evaluate(() => { closeWelcome();
    const pick = name => { const pr = SHIP_TEMPLATES.find(p => p.name === name); profile.widgets = []; buildShipLook(pr, "panel"); closeWizard(); return profile.widgets.map(w => { const f = w.frame || groupStyle(w.inner[0]).frame; return { k: f.k, border: w.border, dots: !!f.dots }; }); };
    return { argo: pick("ARGO RAFT"), mantis: pick("RSI Mantis"), drake: shipLookColors(SHIP_TEMPLATES.find(p => p.theme === "drake"), "panel"), drakeBase: shipColors(SHIP_TEMPLATES.find(p => p.theme === "drake")).bg,
      vgDrake: Verseglass.frame.makers.drake.glass, drakeMfd: themeColors(MFG_THEMES.find(t => t.id === "drake")).bg }; });
  for (const w of r.argo) expect(w).toEqual({ k: "tag", border: "#f4ec8b", dots: false });
  for (const w of r.mantis) expect(w.k).toBe("notched");   // RSI's older generation
  expect(r.drake.bg).toBe(r.vgDrake.color.toLowerCase());   // the looks put Drake's amber glass behind the readouts
  expect(r.drake.bgAlpha).toBeLessThan(r.vgDrake.alpha);   // thinner in Instrument Panel, for contrast (ship-emitters.spec.js)
  expect(r.drakeBase).toBe(r.drakeMfd);   // a Drake ship's base colors stay its MFD set
});
