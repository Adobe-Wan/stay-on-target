// Swapping a ship layout between Instrument Panel and Projection (AdobeWan, 2026-12-22: "need to be able to swap between
// instrument panels and projections more easily"): Display Style
// at the top of the left panel, or X, and the pilot's layout stays.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");
const empty = (settings = {}) => ({ ver: 3, savedAt: 1, widgets: [], settings });
const VID = h.DEV.virpil().id;
test.use({ viewport: { width: 1920, height: 1080 } });

const ship = async (app, page, id, look = "panel") => {
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await page.evaluate(([id, look]) => { closeWelcome(); addPreset(id, { look }); closeWizard(); setSelection([]); document.activeElement.blur(); }, [id, look]);
};
const look = page => page.evaluate(() => activeLayout().look);
const widgets = page => page.evaluate(() => JSON.parse(JSON.stringify(profile.widgets)));

test("X swaps Instrument Panel and Projection and back; every widget returns exactly as it was, and each swap is one Undo", async ({ app, page }) => {
  await ship(app, page, "ship-aegis-gladius");
  const panel = await widgets(page);
  await page.keyboard.press("x");
  expect(await look(page)).toBe("proj");
  await expect(page.locator("#toast")).toContainText("Projection. X swaps back.");
  await expect(page.locator('#layers [data-look-set="proj"]')).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => profile.widgets.every(w => holoOf(w).on))).toBe(true);
  await page.keyboard.press("x");
  expect(await look(page)).toBe("panel");
  expect(await widgets(page)).toEqual(panel);
  await page.keyboard.press("Control+z");
  expect(await look(page)).toBe("proj");
});

test("a swap keeps moved, resized, recolored, renamed, bound and removed widgets as the pilot left them, and asks nothing", async ({ app, page }) => {
  await ship(app, page, "ship-aegis-gladius");
  await page.evaluate(vid => {
    const s = profile.widgets.find(w => w.label === "Strafe"), r = profile.widgets.find(w => w.label === "Roll");
    Object.assign(s, { x: s.x - 200, y: s.y - 40, accent: "#ff00aa", label: "My Strafe", match: vid, nth: 0, axes: { x: 0, y: 1 }, inv: { y: true }, bgAlpha: 91 });
    s.dims.box += 24; groupStyle(r.inner[0]).frame.k = "corners"; r.frame = { k: "inset", wt: 2, a: 80 };
    profile.widgets = profile.widgets.filter(w => w.label !== "THR"); rebuildAll(); saveStep();
  }, VID);
  // Everything but the light the look owns: glass, border light, tilt and Projector
  const kept = async () => (await widgets(page)).map(w => { const f = w.frame; for (const k of ["bgAlpha", "holo", "persp", "frame"]) delete w[k]; return { ...w, k: f.k, wt: f.wt, pos: f.pos }; }).concat(await page.evaluate(() => Object.values(profile.settings.groupStyles).map(st => st.frame.k)));
  const before = await kept();
  for (const to of ["proj", "panel"]) {
    await page.click(`#layers [data-look-set="${to}"]`);
    expect(await look(page)).toBe(to);
    await expect(page.locator("#confirm")).not.toHaveClass(/open/);
    expect(await kept()).toEqual(before);
    expect(await page.evaluate(() => profile.widgets.find(w => w.label === "My Strafe").bgAlpha)).toBe(91);
  }
});

test("on every ship a swap in place gives the same widgets as placing the ship in that look", async ({ app, page }) => {
  await ship(app, page, "ship-aegis-gladius");
  const bad = await page.evaluate(() => {
    const bad = [], snap = () => JSON.stringify(profile.widgets.map(w => Object.entries({ ...w, id: "", group: "" }).map(([k, v]) => [k, v && typeof v === "object" ? Object.entries(v).sort() : v]).sort()));
    for (const s of SHIP_TEMPLATES) {
      addPreset(s.id, { look: "panel" }); setShipLook("proj"); const swapped = snap();
      setShipLook("proj", { force: true }); if (snap() !== swapped) bad.push(s.id);
    }
    return bad;
  });
  expect(bad).toEqual([]);
});

// AdobeWan, 2026-12-28: "some of my manually configured projector emitter positions got wiped".
const bases = page => page.evaluate(() => profile.widgets.map(w => { const rt = runtime[w.id], b = holoOf(w).base; return holoOf(w).on ? [Math.round(w.x + rt.holoBase0.x + b.dx), Math.round(w.y + rt.holoBase0.y + b.dy)] : null; }));
test("an emitter moved by hand comes back where the pilot put it, after X, Minimalist and a reload; Reset to Ship Layout puts back the ship's", async ({ app, page }) => {
  await ship(app, page, "ship-aegis-gladius", "proj");
  const HAND = Array(4).fill([900, 800]), LENS = Array(4).fill([959, 862]);
  expect(await bases(page)).toEqual(LENS);
  await page.evaluate(() => { for (const w of profile.widgets) aimBaseAt(w, 900, 800); saveStep(); });
  await page.keyboard.press("x");
  expect(await bases(page)).toEqual([null, null, null, null]);   // Instrument Panel has no beams
  await app.reload("?edit");
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("x");
  expect(await bases(page)).toEqual(HAND);
  for (const to of ["minimal", "panel", "proj"]) { await page.click(`[data-look-set="${to}"]`); expect(await look(page)).toBe(to); }
  expect(await bases(page)).toEqual(HAND);
  await page.evaluate(() => resetToShipLayout(profile.widgets));
  expect(await bases(page)).toEqual(LENS);
});

test("a layout saved while the Gladius was lit from below the screen takes the lens on the next swap: that was the app's spot, not the pilot's", async ({ app, page }) => {
  await ship(app, page, "ship-aegis-gladius", "proj");
  await page.evaluate(() => { for (const w of profile.widgets) { const b = boxOf(w); aimBaseAt(w, b.x + b.w / 2, 1080); } saveStep(); });
  await page.keyboard.press("x"); await page.keyboard.press("x");
  expect(await bases(page)).toEqual(Array(4).fill([959, 862]));
});

test("X only acts on a ship layout in Edit Mode, and not while typing; from Minimalist it goes to Instrument Panel", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); document.activeElement.blur(); });
  await page.keyboard.press("x");
  await expect(page.locator("#toast")).toContainText("Pick your ship with Ship Layouts (S) first.");
  await page.evaluate(() => { addPreset("ship-anvil-arrow", { look: "minimal" }); closeWizard(); setSelection([]); document.activeElement.blur(); });
  await page.keyboard.press("x");
  expect(await look(page)).toBe("panel");
  await page.evaluate(() => setSelection([profile.widgets[0].id]));
  await page.locator("#panel input[type=text]").first().focus();
  await page.keyboard.press("x");
  expect(await look(page)).toBe("panel");
  await page.evaluate(() => { document.activeElement.blur(); setEditing(false); });
  await page.keyboard.press("x");
  expect(await look(page)).toBe("panel");
});

test("Display Style: three buttons at the top of the left panel, only with a ship layout, and nowhere else", async ({ app, page }) => {
  await ship(app, page, "ship-aegis-gladius");
  await expect(page.locator("#look-title")).toHaveText("Display Style");
  await expect(page.locator("[data-look-set]")).toHaveText(["Instrument Panel", "Projection", "Minimalist"]);
  await expect(page.locator("#layers [role=listbox] [data-look-set]")).toHaveCount(0);
  // From the keyboard, the button pressed keeps the focus
  await page.locator('[data-look-set="panel"]').focus();
  await page.keyboard.press("Tab"); await page.keyboard.press("Enter");
  expect(await look(page)).toBe("proj");
  await expect(page.locator('[data-look-set="proj"]')).toBeFocused();
  await page.evaluate(() => addBlankLayout());
  await expect(page.locator("[data-look-set]")).toHaveCount(0);
});

test("through Minimalist and back, bindings, names, colors, added and removed widgets stay", async ({ app, page }) => {
  await ship(app, page, "ship-aegis-gladius");
  await page.evaluate(vid => {
    const s = profile.widgets.find(w => w.label === "Strafe");
    Object.assign(s, { accent: "#ff00aa", text: "#00ffaa", label: "My Strafe", match: vid, nth: 0, axes: { x: 0, y: 1 } });
    profile.widgets = profile.widgets.filter(w => w.label !== "THR");
    profile.widgets.push({ ...newWidgetBase(), type: "label", label: "My Note", x: 100, y: 120 }); rebuildAll(); saveStep();
  }, VID);
  for (const to of ["minimal", "proj", "minimal", "panel"]) {
    await page.click(`[data-look-set="${to}"]`);
    expect(await look(page)).toBe(to);
    const ws = await widgets(page), s = ws.find(w => w.label === "My Strafe");
    expect(ws.map(w => w.label).sort()).toEqual(["My Note", "My Strafe", "Pitch / Yaw", "Roll"]);
    expect([s.accent, s.text, s.match, s.axes]).toEqual(["#ff00aa", "#00ffaa", VID, { x: 0, y: 1 }]);
  }
});

test("the left panel is as tall as its layers; only a list too long for the screen scrolls, with Display Style still in view", async ({ app, page }) => {
  await ship(app, page, "ship-aegis-gladius");
  const m = () => page.evaluate(() => { const b = document.querySelector("#layers"), l = b.querySelector("[role=listbox]"), r = b.getBoundingClientRect(); return { bottom: r.bottom, last: l.lastElementChild.getBoundingClientRect().bottom, scrolls: l.scrollHeight > l.clientHeight, outer: b.scrollHeight > b.clientHeight }; });
  const few = await m();
  expect(few.scrolls).toBe(false);
  expect(few.bottom - few.last).toBeLessThanOrEqual(16);
  expect(few.bottom).toBeLessThan(540);
  await page.evaluate(() => { for (let i = 0; i < 40; i++) profile.widgets.push({ ...newWidgetBase(), type: "label", label: "Note " + i, x: 100, y: 120 }); rebuildAll(); renderPanel(); });
  const many = await m();
  expect([many.scrolls, many.outer]).toEqual([true, false]);
  expect(many.bottom).toBeLessThanOrEqual(1080);
  await page.evaluate(() => { document.querySelector("#layers [role=listbox]").scrollTop = 300; renderLayers(); });
  expect(await page.evaluate(() => document.querySelector("#layers [role=listbox]").scrollTop)).toBe(300);
  await expect(page.locator('[data-look-set="proj"]')).toBeInViewport();
});
