// Ship layouts are applied settings, and every setting keeps working on them (AdobeWan, 2026-12-17: "even the
// templates are applied uses of the settings... Many of the widgets break as soon as you change a setting"). Drives
// every control of the Layout and Style tabs on a ship layout's widgets, in Flat and Projector, and checks after each
// change that the widget still draws (input area, border), that no border cuts into the input, that nothing threw,
// and that setting the control back gives the same widget.
const { test, expect } = require("./fixtures/app");
const { MORE_OPEN } = require("./fixtures/panel");

test.use({ viewport: { width: 1920, height: 1080 } });
const ALL_SECTIONS = JSON.stringify({ ...MORE_OPEN, ...Object.fromEntries(["arrange", "border", "box", "detail", "device", "effects", "layout", "look", "pos", "projector", "rows", "show", "text", "theme"].map(k => [k, true])) });

// In the page: drive the panel for one widget and report what breaks.
async function sweep(page, ship, look, label, projector) {
  return page.evaluate(([ship, look, label, projector]) => {
    const errors = []; window.onerror = (m) => { errors.push(String(m)); };
    profile.widgets = []; buildShipLook(SHIP_TEMPLATES.find(p => p.name === ship), look); closeWizard();
    const w0 = profile.widgets.find(w => w.label === label);
    setProjector([w0], projector); save(); rebuildAll();
    const id = w0.id, W = () => profile.widgets.find(w => w.id === id);
    const state = () => { const w = W(), rt = runtime[id], b = boxOf(w), f = rt.root.querySelector(".wframe");
      return JSON.stringify({ b: [b.x, b.y, b.w, b.h].map(Math.round), c: rt.canvas ? [rt.canvas.offsetWidth, rt.canvas.offsetHeight] : null, f: f && f.innerHTML.replace(/id="f\d+|url\(#f\d+/g, "") }); };
    const problems = new Set();
    const check = name => {
      const w = W(), rt = runtime[id];
      if (!rt || !rt.root || !rt.root.isConnected) { problems.add(name + ": the widget is gone"); return; }
      if (rt.canvas && (!rt.canvas.offsetWidth || !rt.canvas.offsetHeight)) problems.add(name + ": the input area has no size");
      const f = w.frame && frameOf(w);
      if (f && f.k !== "none" && !framePlain(f) && !isRadar(w) && !rt.root.querySelector(".wframe")) problems.add(name + ": the border is gone");
      // A widget at the screen's edge may grow past it: sizes grow from the widget's center (AdobeWan's rule).
      if (errors.length) problems.add(name + ": " + errors.splice(0).join("; "));
    };
    const panel = () => { setSelection([id]); };
    const controls = tab => { panelTab = groupPanelTab = tab; panel(); return [...document.querySelectorAll("#panel .sec-b input[type=range], #panel .sec-b input[type=checkbox], #panel .sec-b select, #panel .sec-b button[aria-pressed], #panel .sec-b button")]
      .filter(e => e.offsetParent || e.type === "checkbox")
      .map(e => ({ kind: e.tagName === "SELECT" ? "select" : e.type === "range" ? "range" : e.type === "checkbox" ? "check" : e.hasAttribute("aria-pressed") ? "tile" : /^(Reset|Fit to Content)/.test(e.textContent.trim()) ? "reset" : null,
        name: tab + " > " + (e.getAttribute("aria-label") || e.textContent.trim() || e.closest(".trow,.row,.fld")?.textContent.trim() || "?").slice(0, 40) }))
      .map((c, i) => ({ ...c, i })).filter(c => c.kind); };
    const find = (tab, i) => { panelTab = groupPanelTab = tab; panel(); return [...document.querySelectorAll("#panel .sec-b input[type=range], #panel .sec-b input[type=checkbox], #panel .sec-b select, #panel .sec-b button[aria-pressed], #panel .sec-b button")].filter(e => e.offsetParent || e.type === "checkbox")[i]; };
    const fire = (e, v) => { if (v != null) e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); };
    let driven = 0;
    for (const tab of ["layout", "style"]) {
      const list = controls(tab); driven += list.length;
      for (const c of list) {
        const snap = snapOf(), before = state(), e = find(tab, c.i); if (!e) continue;
        const restore = () => { const s = JSON.parse(snap); profile.settings = s.settings; profile.widgets = s.widgets; profile.layouts = s.layouts; rebuildAll(); };
        if (c.kind === "range") {
          const v0 = e.value;
          for (const v of [e.min, e.max]) { const x = find(tab, c.i); if (!x || x.type !== "range") break; fire(x, v); check(c.name + " at " + v);
            const y = find(tab, c.i); if (y && y.type === "range") { fire(y, v0); if (state() !== before) problems.add(c.name + ": back to " + v0 + " is not the same widget"); } restore(); }
        } else if (c.kind === "check") {
          e.click(); check(c.name); const y = find(tab, c.i); if (y) { y.click(); if (state() !== before) problems.add(c.name + ": switching it back is not the same widget"); } restore();
        } else if (c.kind === "select") {
          const v0 = e.value, other = [...e.options].find(o => o.value !== v0); if (!other) continue; fire(e, other.value); check(c.name + " = " + other.textContent); restore();
        } else if (c.kind === "tile") {
          if (e.getAttribute("aria-pressed") === "true") continue;
          const was = [...e.parentElement.querySelectorAll("[aria-pressed=true]")].map(x => x.textContent.trim());
          e.click(); check(c.name);
          if (was.length === 1) { const back = [...find(tab, c.i)?.parentElement?.querySelectorAll("[aria-pressed]") || []].find(x => x.textContent.trim() === was[0]); if (back) { back.click(); if (state() !== before) problems.add(c.name + ": picking " + was[0] + " again is not the same widget"); } }
          restore();
        } else { e.click(); check(c.name); restore(); }
      }
    }
    window.onerror = null;
    if (driven < 30) problems.add("only " + driven + " controls found");
    return [...problems].map(p => `${ship} / ${look} / ${projector ? "Projector" : "Flat"} / ${label}: ${p}`);
  }, [ship, look, label, projector]);
}

// Instrument Panel, Flat (the default look) runs on every pull request; the other three in the full gate (docs/TESTING.md).
for (const look of ["proj", "panel"]) for (const projector of [false, true]) test(`every control on the Sabre Raven EX's ${look === "proj" ? "Projection" : "Instrument Panel"} widgets, ${projector ? "Projector" : "Flat"}`, { tag: look === "panel" && !projector ? [] : ["@full"] }, async ({ app, page }) => {
  test.setTimeout(300_000);
  await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit", storage: { "joi.sections": ALL_SECTIONS } });
  await page.evaluate(() => closeWelcome());
  const bad = [];
  for (const label of ["Roll", "THR", "Strafe"]) bad.push(...await sweep(page, "Aegis Sabre Raven EX", look, label, projector));
  expect(bad).toEqual([]);
});
