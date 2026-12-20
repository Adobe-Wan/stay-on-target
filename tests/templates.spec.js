// Templates: two of AdobeWan's own screens as starting points, next to the starter presets. Each builds a finished
// layout at fixed places on the 1920 x 1080 baseline, moves with the canvas, lands on the 4 px grid inside the safe
// margin, starts unbound and walks straight into Bind Inputs.
const { test, expect } = require("./fixtures/app");

const TEMPLATES = [
  { id: "adobewan-minimalist", name: "AdobeWan Minimalist",
    hint: "Two floating sticks either side of the reticle, with Roll and Pedals under it. Outlines only.",
    widgets: [["stick", "Strafe", "strafe"], ["stick", "Pitch / Yaw", "flight"], ["axis", "Roll", undefined], ["pedals", "Pedals", undefined]],
    // Lined up on the crosshair by the gates (alignToReticle): both gate centers at y 540 and 268 px either side of x 960.
    first: "Pedals", reticle: true, at: [[653, 478], [1176, 478], [931, 688], [907, 768]],
    looks: ["Visor HUD", "Visor HUD", "Visor HUD", "Visor HUD"] },
  { id: "adobewan-projections", name: "AdobeWan Projections (Advanced HUD Off)",
    hint: "Small sticks low by the center console with Roll and Rev / Fwd, projected from the dash like the radar.",
    widgets: [["stick", "Strafe", "strafe"], ["stick", "Pitch / Yaw", "flight"], ["axis", "Roll", undefined], ["axis", "Rev / Fwd", undefined]],
    at: [[800, 904], [1020, 904], [932, 864], [904, 948]],
    looks: ["Dash Projector", "Dash Projector", "Hologram", "Dash Projector"] }
];
const TEMPLATE_NAMES = TEMPLATES.map(t => t.name);

// Opens the editor on an empty profile with the welcome closed; manual: Scale 100 % instead of auto, so the canvas
// is the whole viewport.
async function openEmpty(app, page, { manual = false } = {}) {
  const settings = manual ? { scaleMode: "manual", scale: 1 } : {};
  await app.open({ profile: { ver: 3, savedAt: 1, settings, widgets: [] }, query: "?edit" });
  await page.evaluate(() => closeWelcome());
}
const build = (page, id) => page.evaluate(id => {
  addPreset(id);
  const kicker = document.querySelector("#wiz-body .kicker");
  return { kicker: kicker && kicker.textContent, name: activeLayout().name, preset: activeLayout().preset };
}, id);
// Every widget's fields and the box that has to stay on screen (the projector base included).
const state = page => page.evaluate(() => ({
  C: canvasSize(), margin: profile.settings.margin,
  ws: profile.widgets.map(w => { const b = boxOf(w), f = footprintOf(w);
    return { type: w.type, label: w.label, axisNames: w.axisNames, x: w.x, y: w.y, w: b.w, h: b.h, f, unbound: isUnbound(w), holo: !!(w.holo && w.holo.on), base: f.h > b.h }; })
}));
// grid: false for a template lined up on the crosshair by its gates (Minimalist): there the gate, not the box's
// corner, is what lands exactly, so the box may sit a pixel or two off the 4 px grid.
function expectOnGridInMargin(st, tag, grid = true) {
  for (const w of st.ws) {
    if (grid) expect(w.x % 4, `${tag} ${w.label} x on the 4 px grid`).toBe(0);
    if (grid) expect(w.y % 4, `${tag} ${w.label} y on the 4 px grid`).toBe(0);
    expect(w.f.x, `${tag} ${w.label} left`).toBeGreaterThanOrEqual(st.margin);
    expect(w.f.y, `${tag} ${w.label} top`).toBeGreaterThanOrEqual(st.margin);
    expect(w.f.x + w.f.w, `${tag} ${w.label} right`).toBeLessThanOrEqual(st.C.w - st.margin + 0.01);
    expect(w.f.y + w.f.h, `${tag} ${w.label} bottom`).toBeLessThanOrEqual(st.C.h - st.margin + 0.01);
  }
}

for (const t of TEMPLATES) {
  test.describe(t.name, () => {
    for (const [vw, vh] of [[1920, 1080], [2560, 1440]]) {
      test(`builds its widgets at the measured places at ${vw} x ${vh}, unbound, and starts Bind Inputs`, async ({ app, page }) => {
        await page.setViewportSize({ width: vw, height: vh });
        await openEmpty(app, page);
        const r = await build(page, t.id);
        expect(r.name).toBe(t.name);
        expect(r.preset).toBe(t.id);
        expect(r.kicker).toBe(`Bind Inputs · 1 of ${t.widgets.length} · ${t.first || "Strafe"}`);   // pedals, when there are any, are asked their job first
        const st = await state(page);
        expect([st.C.w, st.C.h].map(Math.round)).toEqual([1920, 1080]);   // auto scale: a 16:9 screen is the 1080p baseline at any size
        expect(st.ws.map(w => [w.type, w.label, w.axisNames])).toEqual(t.widgets);
        // A reticle template places its sticks by where each gate is drawn, which follows the label's measured width,
        // so the box can sit a few px differently with another machine's fonts. The gate symmetry itself is checked
        // in beta4.spec.js; here the boxes only have to be where the template puts them, give or take 8 px.
        if (t.reticle) st.ws.forEach((w, i) => { expect(Math.abs(w.x - t.at[i][0]), w.label + " x").toBeLessThanOrEqual(8); expect(Math.abs(w.y - t.at[i][1]), w.label + " y").toBeLessThanOrEqual(8); });
        else expect(st.ws.map(w => [w.x, w.y])).toEqual(t.at);
        expect(st.ws.every(w => w.unbound)).toBe(true);
        expectOnGridInMargin(st, `${vw}x${vh}`, !t.reticle);
        expect(await page.evaluate(() => document.querySelectorAll("#stage .widget.unbound").length)).toBe(t.widgets.length);
        expect(app.consoleErrors).toEqual([]);
      });
    }

    test("on a 2560 x 1440 canvas (Scale 100 %) the widgets keep their place on the screen, on the grid and inside the margin", async ({ app, page }) => {
      await page.setViewportSize({ width: 2560, height: 1440 });
      await openEmpty(app, page, { manual: true });
      await build(page, t.id);
      const st = await state(page);
      expect(st.C).toEqual({ w: 2560, h: 1440 });
      expectOnGridInMargin(st, "2560x1440 manual", !t.reticle);
      // Each center sits where the baseline center would, scaled with the canvas, give or take the grid and margin.
      st.ws.forEach((w, i) => {
        const [bx, by] = t.at[i];
        expect(Math.abs(w.x + w.w / 2 - (bx + w.w / 2) * 2560 / 1920), w.label + " center x").toBeLessThanOrEqual(t.reticle ? 48 : 4);   // reticle: placed by its gate (beta4.spec.js checks that)
        if (!w.base) expect(Math.abs(w.y + w.h / 2 - (by + w.h / 2) * 1440 / 1080), w.label + " center y").toBeLessThanOrEqual(4);
      });
    });

    test("carries the Cockpit Look fields its tiles set, and survives a reload unchanged", async ({ app, page }) => {
      await openEmpty(app, page);
      await build(page, t.id);
      await page.evaluate(() => closeWizard());
      const looks = await page.evaluate(names => profile.widgets.map((w, i) => {
        const l = LOOK_PRESETS.find(o => o.name === names[i]);
        return { persp: JSON.stringify(w.persp) === JSON.stringify(lookPersp(l)), proj: JSON.stringify(w.proj) === JSON.stringify(lookProj(l)),
          alpha: w.bgAlpha === l.alpha, holo: !!(w.holo && w.holo.on) === !!(l.holo && l.holo.on) };
      }), t.looks);
      for (const [i, l] of looks.entries()) expect(l, `${t.widgets[i][1]}: ${t.looks[i]}`).toEqual({ persp: true, proj: true, alpha: true, holo: true });
      const before = await app.profile();
      // The save is debounced: wait until it has reached storage, not a fixed time (a busy machine is slower).
      await expect.poll(async () => ((await app.storedProfile()) || {}).savedAt, { timeout: 10_000 }).toBeGreaterThanOrEqual(before.savedAt);
      // Compare the reload with what was actually written: a late layout pass can still stamp a widget after the
      // snapshot above, and that write is the one a reload reads.
      const written = await app.storedProfile();
      expect(written.widgets.length).toBe(before.widgets.length);
      await app.reload("?edit");
      const after = await app.profile();
      expect(after.widgets).toEqual(written.widgets);
      expect(after.layouts.list.find(e => e.id === after.layouts.active).name).toBe(t.name);
    });
  });
}

// Ship, Look and (when the profile has widgets) Place: Next until the Ships window closes
async function finishShips(page) {
  for (let i = 0; i < 3 && await page.locator("#ships.open").count(); i++) await page.click("#ships [data-ships=next]");
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
}

test.describe("the home screen's Ship Layouts (AdobeWan, 2026-12-17: they replace the Cockpit Layouts)", () => {
  // Since 2026-12-20 (AdobeWan said go to the two-step first setup) the welcome has no Start With a Ship Layout:
  // ship layouts come after binding, in Look and Feel, or from Ship Layouts in the toolbar, as here.
  test("the welcome has no ship button and no Cockpit Layouts; Ship Layouts in the toolbar opens the Ships window", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    await expect(page.locator("#welcome")).toHaveClass(/open/);
    await expect(page.locator("#welcome-title")).toHaveText("Welcome to Stay On Target");
    expect(await page.locator("#welcome-templates, #welcome-templates-title").count()).toBe(0);
    expect(await page.locator("#welcome").innerText()).not.toContain("Cockpit Layouts");
    expect(await page.locator("#welcome-ships-go, #welcome-ships-title").count()).toBe(0);
    // The flight inputs are a list of their own: no template among them.
    expect(await page.evaluate(() => [...document.querySelectorAll("#welcome-presets [data-input]")].map(b => b.dataset.input)))
      .toEqual(["joystick", "throttle", "pedals", "keyboard", "mouse", "controller"]);
    expect(await page.locator("#welcome [data-welcome-preset]").count()).toBe(0);
    await page.evaluate(() => closeWelcome());
    await page.click("#ships-btn");
    await expect(page.locator("#ships")).toHaveClass(/open/);
    await expect(page.locator("#ships-title")).toHaveText("Which Ship Do You Fly?");
    await page.click("#ships-list [data-ship-pick=ship-aegis-gladius]");
    await finishShips(page);
    expect(await page.evaluate(() => [activeLayout().name, profile.widgets.length])).toEqual(["Aegis Gladius", 4]);
  });

  test("New From Template in Profiles has no ship button; a ship from the toolbar becomes a new profile", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    await page.evaluate(() => closeWelcome());
    await page.click("#toolbar [data-act=profiles]");
    await page.click("#new-from-template");
    await expect(page.locator("#welcome-title")).toHaveText("New Profile From a Template");
    await expect(page.locator("#welcome-hw-title")).toHaveText("Select the flight inputs that you use");
    await expect(page.locator('#welcome .foot button:visible')).toHaveText(["Import a Profile", "Cancel", "Blank Profile"]);
    await page.click('#welcome .foot button:has-text("Cancel")');
    await page.click("#ships-btn");
    await page.click("#ships-list [data-ship-pick=ship-drake-cutlass-black]");
    await finishShips(page);
    expect(await page.evaluate(() => profile.layouts.list.map(e => e.name))).toContain("Drake Cutlass Black");
  });
});

// AdobeWan's two cockpit layouts are no longer on the home screen, but a profile made from one keeps working.
test.describe("AdobeWan's cockpit layouts, built directly", () => {
  test("each builds as a profile of its own", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    await page.evaluate(() => { closeWelcome(); addPreset("adobewan-minimalist"); });
    await expect(page.locator("#wiz-body .kicker")).toHaveText("Bind Inputs · 1 of 4 · Pedals");
    expect(await page.evaluate(() => [activeLayout().name, profile.widgets.map(w => w.label)])).toEqual(["AdobeWan Minimalist", ["Strafe", "Pitch / Yaw", "Roll", "Pedals"]]);
    await page.evaluate(() => { closeWizard(); addPreset("adobewan-projections"); closeWizard(); });
    expect(await page.evaluate(() => profile.layouts.list.map(e => e.name))).toEqual(TEMPLATE_NAMES);
  });
});

