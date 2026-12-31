// A ship layout is a set of values for controls the pilot can see (AdobeWan, 2026-12-17: "The templates are supposed
// to be applications of the in-app settings... You should be able to achieve their look and feel with the in-app
// settings"). Every field a ship layout writes has a panel control, its value is one that control can set, and
// looking at the panel writes nothing.
const { test, expect } = require("./fixtures/app");
const { MORE_OPEN } = require("./fixtures/panel");

test.use({ viewport: { width: 1920, height: 1080 } });
const ALL_SECTIONS = JSON.stringify({ ...MORE_OPEN, ...Object.fromEntries(["arrange", "border", "box", "detail", "device", "effects", "layout", "look", "pos", "projector", "rows", "show", "text", "theme"].map(k => [k, true])) });

// Every field a ship layout sets, and the control (its accessible name, or its words) that writes it.
const CONTROLS = {
  x: "Left edge in pixels", y: "Top edge in pixels", boxW: "Width in pixels", boxH: "Height in pixels",
  showTitle: "Name", showValues: "Values", showAxisLabels: "Axis labels", valueLayout: "Place values", valueIn: "Place value", valueSide: "Side for the", axisNames: "Axis names",
  orient: "Display", arc: "Half Circle", "dims.cd": "Dial size", "dims.box": "Stick area", "dims.bw": "Height", "dims.bh": "Width",
  "fonts.title.s": "Size", pad: "Padding", grid: "Grid lines", cross: "Bold Center Lines", outline: "Outer Border", face: "Stick face", dot: "Dot size",
  accent: "Highlight", text: "Text", bg: "Background", bgAlpha: "Background opacity", theme: "Ship manufacturers", bgFit: "Background Behind",
  border: "Border color", "frame.k": "Maker Styles", "frame.wt": "Border weight", "frame.a": "Border opacity", "frame.pos": "Position",
  "frame.dots": "Corner Dots", "frame.ds": "Corner dot size", "frame.join": "Border joins", titlePos: "Name position", "frame.c2": "Second Color", "frame.grad": "Fill Fades Upward", "frame.glow": "Line glow", "frame.back": "Dark backing",
  "persp.rx": "Tilt", "persp.ry": "Turn", "persp.rz": "Rotate", "persp.sx": "Skew X", "persp.sy": "Skew Y", "persp.d": "Perspective",
  "proj.glow": "Glow", "proj.scan": "Scanlines",
  "holo.on": "Display mode", "holo.tier": "Projector motion", "holo.intensity": "Intensity", "holo.base.side": "Projector position",
  "holo.base.dx": "Move left or right", "holo.base.dy": "Move up or down", "holo.base.size": "Base size", "holo.base.hidden": "Show Base",
  "holo.rays": "Rays", "holo.rayMode": "Rays reach", "holo.cone": "Cone", "holo.falloff": "Fade toward base"
};
// Set when the widget is made, not by a setting: what kind of widget it is, its name (the name field) and the build's
// own placement notes, which buildShipLook removes before the widget is saved.
const NOT_SETTINGS = ["type", "label", "_b.x", "_b.y", "_b.w", "_b.h", "_aim.x", "_aim.y"];

const pathsOf = (o, pre = "") => Object.entries(o).flatMap(([k, v]) => v && typeof v === "object" && !Array.isArray(v) ? pathsOf(v, pre + k + ".") : [pre + k]);

test("every field a ship layout sets, in every look, has a panel control, and that control is in the panel", async ({ app, page }) => {
  test.setTimeout(240_000);
  await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit", storage: { "joi.sections": ALL_SECTIONS } });
  const uses = await page.evaluate(() => SHIP_TEMPLATES.flatMap(pr => LOOK_IDS.flatMap(look => shipLookWidgets(pr, look).map(w => [pr.name, look, w.label, w]))));
  const seen = new Map();
  for (const [ship, look, label, w] of uses) for (const p of pathsOf(w)) if (!seen.has(p)) seen.set(p, [ship, look, label]);
  const unknown = [...seen.keys()].filter(p => !CONTROLS[p] && !NOT_SETTINGS.includes(p));
  expect(unknown, "fields a ship layout sets that no control writes").toEqual([]);
  // For each field, the first ship widget that uses it shows its control in the panel.
  const missing = [];
  for (const [p, [ship, look, label]] of seen) {
    if (!CONTROLS[p]) continue;
    const found = await page.evaluate(([ship, look, label, words]) => {
      closeWelcome(); profile.widgets = []; buildShipLook(SHIP_TEMPLATES.find(s => s.name === ship), look); closeWizard();
      const w = profile.widgets.find(o => o.label === label), row = w.inner ? groupMembers(w.inner[0]).map(o => o.id) : [];   // Roll and Throttle's border is their group's
      return ["layout", "style", "group"].some(tab => { if (tab === "group" && !row.length) return false; panelTab = groupPanelTab = tab; setSelection(tab === "group" ? row : [w.id]);
        return [...document.querySelectorAll("#panel .sec-b *")].some(e => (e.getAttribute("aria-label") || "").startsWith(words) || (e.children.length === 0 && e.textContent.trim().startsWith(words))); });
    }, [ship, look, label, CONTROLS[p]]);
    if (!found) missing.push(`${p} (${ship}, ${look}, ${label}): no "${CONTROLS[p]}" in the panel`);
  }
  expect(missing).toEqual([]);
});

test("every value a ship layout sets is one its control can set (inside the slider's range)", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const bad = await page.evaluate(() => { const out = [];
    const range = { "dims.cd": DIAL_PX, "dims.box": STICK_PX, "dims.bh": BAR_PX, "dims.bw": [THICK_MIN, BAR_PX[1]], dot: [2, 12], "frame.glow": [0, 4], "frame.back": [0, 100], "frame.a": [0, 100], "frame.wt": [0.5, 8], "frame.ds": [1, 6], bgAlpha: [0, 100], pad: [0, 48] };
    const get = (o, p) => p.split(".").reduce((a, k) => a && a[k], o);
    for (const pr of SHIP_TEMPLATES) for (const look of LOOK_IDS) for (const w of shipLookWidgets(pr, look))
      for (const [p, [lo, hi]] of Object.entries(range)) { const v = get(w, p); if (v != null && (v < lo || v > hi)) out.push(`${pr.name} / ${look} / ${w.label}: ${p} ${v} outside ${lo} to ${hi}`); }
    return out; });
  expect(bad).toEqual([]);
});

test("looking at every tab of a ship layout's widgets writes nothing to them", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit", storage: { "joi.sections": ALL_SECTIONS } });
  const changed = await page.evaluate(() => { closeWelcome(); const out = [];
    for (const name of ["Aegis Sabre Raven EX", "Drake Corsair", "Origin M80"]) for (const look of LOOK_IDS) {
      profile.widgets = []; buildShipLook(SHIP_TEMPLATES.find(s => s.name === name), look); closeWizard(); save();
      for (const w of profile.widgets) { const before = JSON.stringify(w);
        for (const tab of ["layout", "style", "input"]) { panelTab = groupPanelTab = tab; setSelection([w.id]); }
        const after = JSON.stringify(profile.widgets.find(o => o.id === w.id)); if (after !== before) out.push(`${name} / ${look} / ${w.label}: ${before} -> ${after}`); }
    }
    return out; });
  expect(changed).toEqual([]);
});
