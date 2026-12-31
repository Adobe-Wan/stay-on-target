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
    for (const k of FRAME_IDS) for (const pos of ["l", "c", "r"]) for (const x of [{}, { dots: true }, { dots: true, ds: 2 }, { grad: true, glow: 0.6, back: 30 }, { c2: "#123456" }, { cs: 0 }, { cs: 16, back: 30 }]) {
      const f = { k, pos, wt: 2, a: 80, r: 4, ...x }, o = { c: "#6edff3", ink: "#bcff28", fill: "rgba(1,2,3,0.5)", fillHex: "#010203", fillA: 0.5 };
      Verseglass.frame.resetIds(); const a = frameSvg(f, 96, 48, o);
      Verseglass.frame.resetIds(); const b = Verseglass.frame.svg({ style: k, position: P[pos], weight: 2, opacity: 80, radius: 4, corner: x.cs, dots: !!x.dots, dotSize: x.ds || 3, accent2: x.c2, fade: !!x.grad, glow: x.glow, backing: x.back },
        96, 48, { color: o.c, ink: o.ink, fill: o.fill, fillColor: o.fillHex, fillAlpha: o.fillA, idPrefix: "f", className: "wframe" });
      if (a !== b) out.push(JSON.stringify(f));
      if (frameOutset(f, 96, 48) !== Verseglass.frame.outset({ style: k, position: P[pos], weight: 2, radius: 4, corner: x.cs }, 96, 48)) out.push("outset " + JSON.stringify(f));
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

// AdobeWan, 2026-12-30, approving "an adjustable corner size on every border style, today's sizes as the defaults".
test("Corner size changes a maker border's corners on a widget and a group, starts at the maker's size, and saves nothing there", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit", storage: { "joi.sections": JSON.stringify({ style: true, border: true }) } });
  await page.evaluate(() => { closeWelcome(); buildShipLook(SHIP_TEMPLATES.find(p => p.name === "RSI Mantis"), "panel"); closeWizard(); });
  const at = (ids, tab) => page.evaluate(([ids, tab]) => { panelTab = groupPanelTab = tab; setSelection(profile.widgets.filter(w => ids.includes(w.label)).map(w => w.id)); }, [ids, tab]);
  const slider = page.locator('#panel input[aria-label="Corner size"]'), set = v => slider.evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); }, v);
  const art = sel => page.evaluate(sel => { drawGroups(); return document.querySelector(sel).innerHTML.replace(/id="[^"]*"|url\([^)]*\)/g, ""); }, sel);
  const stick = await page.evaluate(() => `.widget[data-id="${profile.widgets.find(w => w.label === "Strafe").id}"] .wframe`);
  for (const [ids, tab, sel, get] of [[["Strafe"], "style", stick, () => profile.widgets.find(w => w.label === "Strafe").frame.cs], [["Roll", "THR"], "group", ".gplate", () => Object.values(profile.settings.groupStyles)[0].frame.cs]]) {
    await at(ids, tab);
    expect(+await slider.inputValue()).toBe(5);   // RSI's older generation: notched 5 px
    const before = await art(sel);
    await set(14); expect(await page.evaluate(get)).toBe(14); expect(await art(sel)).not.toBe(before);
    await set(5); expect(await page.evaluate(get)).toBe(undefined); expect(await art(sel)).toBe(before);
  }
  // A style without corners of its own has no such slider, and a new style starts at its own size.
  await at(["Strafe"], "style"); await set(20);
  await page.locator('#panel [data-v="tag"]').evaluate(b => b.click()); expect(+await slider.inputValue()).toBe(5); expect(await page.evaluate(() => profile.widgets.find(w => w.label === "Strafe").frame.cs)).toBe(undefined);
  await page.locator('#panel [data-v="top"]').evaluate(b => b.click()); await expect(slider).toHaveCount(0);
  expect(await page.evaluate(() => pickFields({ cs: 900, k: "tag" }, FRAME_CHECK))).toEqual({ cs: 24, k: "tag" });
});
