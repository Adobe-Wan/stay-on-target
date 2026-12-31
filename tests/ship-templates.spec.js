// Ship layouts: one starting profile per Star Citizen cockpit, measured from AdobeWan's screenshots of each ship
// (2026-12-15). A ship tile builds four unbound flight widgets clear of that cockpit's HUD, MFDs and radar, in the
// maker's MFD colors, and brings the cockpit's keep-clear zones with it. The manufacturer colors re-measured from the
// same screenshots are checked here too.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

// The ships whose names were read from the game's own ship menu or given by AdobeWan, in the order the tiles show them.
const SHIPS = [
  ["ship-aegis-avenger-titan", "Aegis Avenger Titan", "aegis", 11], ["ship-aegis-gladius", "Aegis Gladius", "aegis", 8],
  ["ship-aegis-sabre-raven-ex", "Aegis Sabre Raven EX", "aegis", 8], ["ship-aegis-vanguard-harbinger", "Aegis Vanguard Harbinger", "aegis", 10], ["ship-anvil-arrow", "Anvil Arrow", "anvil", 6],
  ["ship-anvil-f7a-hornet-mk-ii", "Anvil F7A Hornet Mk II", "anvil", 5], ["ship-drake-buccaneer", "Drake Buccaneer", "drake", 7],
  ["ship-drake-corsair", "Drake Corsair", "drake", 11], ["ship-drake-cutlass-black", "Drake Cutlass Black", "drake", 9],
  ["ship-esperia-blade", "Esperia Blade", "esperia", 10], ["ship-esperia-talon", "Esperia Talon", "esperia", 10],
  ["ship-gatac-hyun", "Gatac Hyun", "gatac", 9], ["ship-kruger-l-22-alpha-wolf", "Kruger L-22 Alpha Wolf", "kruger", 6],
  ["ship-misc-prospector", "MISC Prospector", "misc", 9], ["ship-mirai-guardian", "Mirai Guardian", "mirai", 8],
  ["ship-origin-m80", "Origin M80", "origin", 6], ["ship-rsi-constellation-mk-iv-taurus", "RSI Constellation Mk IV Taurus", "rsi", 10],
  ["ship-rsi-mantis", "RSI Mantis", "rsi", 7], ["ship-rsi-perseus", "RSI Perseus", "rsi", 7], ["ship-rsi-scorpius", "RSI Scorpius", "rsi", 8]
];
const LABELS = ["Roll", "Strafe", "Pitch / Yaw", "THR"];
// Where the ship's own cockpit style has a measured glass (Verseglass v3), its widgets sit on that glass.
const GLASS = { "Origin M80": ["#0c1a2a", 60] };
const VID = h.DEV.virpil().id;
const empty = (settings = {}) => ({ ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1, ...settings }, widgets: [] });

test.describe("ship layout tiles", () => {
  test("the Ships window lists every ship once, grouped by maker, makers and ships A to Z; the welcome only points to it", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    await expect(page.locator("#welcome")).toHaveClass(/open/);
    // AdobeWan, 2026-12-17: one list of ships, in the Ships window. Since 2026-12-20 the welcome has no button for it:
    // Pick Your Ship (after binding) and Ship Layouts in the toolbar open it.
    expect(await page.locator("#welcome-ships-go, #welcome-ships-title").count()).toBe(0);
    expect(await page.locator("#welcome [data-welcome-preset^=ship-], #welcome [data-ship-pick]").count()).toBe(0);
    await page.evaluate(() => { closeWelcome(); openShips(); });
    const got = await page.evaluate(() => ({
      groups: [...document.querySelectorAll("#ships-list section")].map(g => [g.querySelector("h4").textContent, [...g.querySelectorAll("button")].map(b => b.getAttribute("aria-label"))]),
      ids: [...document.querySelectorAll("#ships-list button")].map(b => b.dataset.shipPick), all: SHIP_TEMPLATES.map(s => s.id),
      labels: Object.fromEntries(SHIP_TEMPLATES.map(s => [s.name, shipLabel(s)])) }));
    expect(got.ids.length).toBe(72); expect(new Set(got.ids).size).toBe(72); expect([...got.ids].sort()).toEqual([...got.all].sort());
    const makers = got.groups.map(g => g[0]);
    expect(makers).toEqual([...makers].sort((a, b) => a.localeCompare(b)));
    for (const [m, names] of got.groups) expect(names, m).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    for (const s of SHIPS) expect(got.groups.find(g => g[1].includes(got.labels[s[1]])), s[1]).toBeTruthy();   // listed by its label (no variant)
  });

  test("a ship is offered once: ids and names are unique and none repeats a hardware or cockpit template", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    const all = await page.evaluate(() => [...PRESETS, ...SHIP_TEMPLATES].map(p => [p.id, p.name]));
    expect(new Set(all.map(a => a[0])).size).toBe(all.length);
    expect(new Set(all.map(a => a[1])).size).toBe(all.length);
    const tiles = await page.evaluate(() => [...document.querySelectorAll("[data-welcome-preset]")].map(b => b.dataset.welcomePreset));
    expect(new Set(tiles).size, "no template has two tiles").toBe(tiles.length);
  });

  test("every ship's zones pass the profile's own check, its widgets use the Space flight jobs, Roll and Throttle are named", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    const bad = await page.evaluate(() => SHIP_TEMPLATES.flatMap(s => {
      const out = [];
      if ((zoneList(s.zones) || []).length !== s.zones.length || s.zones.length > ZONES_MAX) out.push(s.id + ": a zone fails the check");
      if (!MFG_THEMES.some(t => t.id === s.theme)) out.push(s.id + ": no such maker");
      for (const look of LOOK_IDS) {
        const ws = shipLookWidgets(s, look);
        if (ws.map(w => w.label).join("|") !== "Roll|Strafe|Pitch / Yaw|THR") out.push(s.id + " " + look + ": widgets");
        if (ws.some(w => w.match || w.key || w.mouse || Object.keys(w.axes || {}).length)) out.push(s.id + " " + look + ": a widget is bound");
        // In every look Roll and Throttle carry their names (AdobeWan, 2026-12-16); the sticks show none. Values show,
        // inside the input areas, with no axis letters (AdobeWan, 2026-12-21: "make the % labels appear by default").
        // A small Row (plate rows under 36 px: the Drake rows, the Shiv, the San'tok and the Archimedes, shrunk on
        // AdobeWan's word, 2026-12-21) has no room for names, so its plate shows gauges alone.
        const small = s.look.row && (s.look.row.size < 72 || s.look.row.names === false);   // names false: the Shiv, as AdobeWan set it (2026-12-23)
        if (ws.some(w => w.showValues !== true || w.valueIn !== true || w.showAxisLabels !== false || w.showTitle !== (w.type === "axis" && !small))) out.push(s.id + " " + look + ": names or values");
        if (ws.find(w => w.label === "Roll").arc !== "half") out.push(s.id + " " + look + ": Roll is not a semicircle");
        if (ws.some(w => { const b = w._b; return b.x < 0 || b.y < 0 || b.x + b.w > 1920 || b.y + b.h > 1080; })) out.push(s.id + " " + look + ": off the screen");
        if (ws.some((a, i) => ws.some((b, j) => j > i && a._b.x < b._b.x + b._b.w && b._b.x < a._b.x + a._b.w && a._b.y < b._b.y + b._b.h && b._b.y < a._b.y + a._b.h))) out.push(s.id + " " + look + ": widgets overlap");
      }
      if (/strafe (forward|back)/i.test(JSON.stringify(s))) out.push(s.id + ": names a strafe that is the throttle");
      return out;
    }));
    expect(bad).toEqual([]);
  });
});

// What the app shows for a ship whose cockpit was captured in one variant (AdobeWan, 2026-12-21: "Generalize the labels
// both in the app and in the collage. E.g. just call it the 'Aurora Mk I' and don't specify variants, 'RSI Zeus Mk II'").
const SHOWN = { "Aegis Avenger Titan": "Aegis Avenger", "Aegis Sabre Raven EX": "Aegis Sabre", "Aegis Vanguard Harbinger": "Aegis Vanguard",
  "Anvil F7A Hornet Mk II": "Anvil Hornet Mk II", "Drake Cutlass Black": "Drake Cutlass", "Kruger L-22 Alpha Wolf": "Kruger Wolf",
  "RSI Constellation Mk IV Taurus": "RSI Constellation Mk IV" };
test.describe("building a ship layout", () => {
  test.use({ viewport: { width: 1920, height: 1080 } });
  for (const [id, name, theme, zones] of SHIPS) {
    test(`${name}: four unbound widgets in one group named for the ship, where its default look, Instrument Panel, puts them, ${zones} zones, in ${theme} colors`, async ({ app, page }) => {
      await app.open({ profile: empty(), query: "?edit" });
      await page.evaluate(() => { closeWelcome(); openShips(); });
      // Ship, Look, then done: an empty profile has nothing to place beside, so Place is skipped (spec, 2026-12-18)
      await page.click(`#ships-list button[data-ship-pick="${id}"]`);
      await page.click("#ships [data-ships=next]");
      // Instrument Panel is the default and the recommended look (AdobeWan, 2026-12-19: head tracking moves Projection)
      await expect(page.locator('#ships-step [data-look="panel"]')).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator('#ships-step [data-look="panel"] .rec')).toHaveText(" Recommended");
      await page.click("#ships [data-ships=next]");
      await expect(page.locator("#ships")).not.toHaveClass(/open/);
      // No Bind Inputs after placing: the Group says how many are left to bind
      await expect(page.locator("#wizard")).toBeHidden();
      await expect(page.locator("#layers .tobind").first()).toHaveText("4 to bind");
      const got = await page.evaluate(id => {
        const pr = SHIP_TEMPLATES.find(s => s.id === id), C = canvasSize(), boxes = shipLookWidgets(pr, "panel").map(w => w._b);
        return { name: activeLayout().name, look: activeLayout().look, layouts: profile.layouts.list.length, canvas: [C.w, C.h], labels: profile.widgets.map(w => w.label), theme: profile.settings.theme,
          unbound: profile.widgets.every(isUnbound), zones: (profile.settings.zones || []).length,
          // each widget's box is centered where the look's box is (to the pixel), whatever its own size
          placed: profile.widgets.every((w, i) => { const b = boxOf(w), t = boxes[i]; return Math.abs(b.x + b.w / 2 - (t.x + t.w / 2)) <= 1 && Math.abs(b.y + b.h / 2 - (t.y + t.h / 2)) <= 1; }),
          framed: profile.widgets.every(w => !!(w.frame || onPlate(w) && groupStyle(w.inner[0]).frame) && w.bgFit === "widget"),   // Roll and Throttle share their group's
          // Instrument Panel is flat: no Projector on any widget
          projector: profile.widgets.some(w => holoOf(w).on), group: new Set(profile.widgets.map(w => w.group)).size === 1 && profile.settings.groupNames[profile.widgets[0].group],
          inside: profile.widgets.every(w => { const b = boxOf(w); return b.x >= 0 && b.y >= 0 && b.x + b.w <= C.w && b.y + b.h <= C.h; }),
          overlap: profile.widgets.some((a, i) => profile.widgets.some((b, j) => { if (j <= i) return false; const p = boxOf(a), q = boxOf(b); return p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h; })) };
      }, id);
      const shown = SHOWN[name] || name;   // the profile and the group take the ship's name without its variant (AdobeWan, 2026-12-21)
      expect(got).toEqual({ name: shown, look: "panel", layouts: 1, canvas: [1920, 1080], labels: LABELS, theme, unbound: true, zones, placed: true, framed: true, projector: false, group: shown.replace(/^\S+\s+/, ""), inside: true, overlap: false });
    });
  }
  test("the Look switch rebuilds the layout in each look and keeps the bindings", async ({ app, page }) => {
    await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
    await page.evaluate(vid => { closeWelcome(); addPreset("ship-aegis-avenger-titan"); closeWizard(); const s = profile.widgets.find(w => w.label === "Strafe"); s.match = vid; s.nth = 0; s.axes = { x: 0, y: 1 }; }, VID);
    for (const look of ["minimal", "proj", "panel"]) {
      const got = await page.evaluate(look => { setShipLook(look); const s = profile.widgets.find(w => w.label === "Strafe");
        return { look: activeLayout().look, n: profile.widgets.length, axes: s.axes, match: s.match, face: s.face || "", projector: profile.widgets.filter(w => holoOf(w).on).length, emitters: (profile.settings.emitters || []).length }; }, look);
      expect(got.look).toBe(look); expect(got.n).toBe(4); expect(got.axes).toEqual({ x: 0, y: 1 }); expect(got.match).toBe(VID);
      if (look === "minimal") expect(got.face).toBe("ticks");
      // Projection is the Projector on all four; nothing is drawn outside the app's own settings.
      expect([got.projector, got.emitters]).toEqual([look === "proj" ? 4 : 0, 0]);
    }
  });
  test("Minimalist puts the two sticks the same distance either side of the crosshair (the ship's own HUD center), level with it", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    const bad = await page.evaluate(() => SHIP_TEMPLATES.filter(s => { const b = shipLookBoxes(s, "minimal"), cx = hudCx(s), cy = s.look.cy ?? 540;
      const l = b.strafe, r = b.flight; return Math.abs((cx - (l[0] + l[2] / 2)) - ((r[0] + r[2] / 2) - cx)) > 0.5 || Math.abs(l[1] + l[3] / 2 - cy) > 0.5 || Math.abs(r[1] + r[3] / 2 - cy) > 0.5; }).map(s => s.id));
    expect(bad).toEqual([]);
  });
  test("Projection aims each widget's Projector at the ship's own emitter, with no base disc drawn, and it survives a reload", async ({ app, page }) => {
    await app.open({ profile: empty(), query: "?edit" });
    await page.evaluate(() => { closeWelcome(); addPreset("ship-anvil-f7a-hornet-mk-ii", { look: "proj" }); closeWizard(); });
    await page.waitForTimeout(300);
    const aimed = () => page.evaluate(() => { const C = canvasSize(), aims = shipLookWidgets(shipOf(activeLayout()), "proj").map(w => w._aim);
      return profile.widgets.map((w, i) => { const rt = runtime[w.id], h = holoOf(w), bx = w.x + rt.holoBase0.x + h.base.dx, by = w.y + rt.holoBase0.y + h.base.dy;
        return [w.label, h.on, !!h.base.hidden, h.rays > 0, Math.round(Math.hypot(bx - aims[i].x * C.w / DESIGN_W, by - aims[i].y * C.h / DESIGN_H))]; }); });
    const got = await aimed();
    for (const [label, on, hidden, rays, off] of got) { expect(on, label).toBe(true); expect(hidden, label).toBe(true); expect(rays, label).toBe(true); expect(off, label + " base on the emitter").toBeLessThanOrEqual(2); }
    await page.waitForTimeout(300);
    await app.reload();
    expect(await aimed()).toEqual(got);
  });
});

test.describe("the Look switch keeps the pilot's work (Fable review, 2026-12-17)", () => {
  test.use({ viewport: { width: 1920, height: 1080 } });
  const spot = page => page.evaluate(() => profile.widgets.map(w => [w.label, w.type, w.x, w.y]));
  test("widgets the pilot added stay, where they are, through every look; no question when nothing was moved", async ({ app, page }) => {
    await app.open({ profile: empty(), query: "?edit" });
    await page.evaluate(() => { closeWelcome(); addPreset("ship-aegis-gladius"); closeWizard(); profile.widgets.push({ ...newWidgetBase(), type: "label", label: "My Note", x: 100, y: 120 }); rebuildAll(); saveStep(); });
    for (const look of ["minimal", "proj", "panel"]) {
      expect(await page.evaluate(look => setShipLook(look), look)).toBe(true);
      await expect(page.locator("#confirm")).not.toHaveClass(/open/);
      const ws = await spot(page);
      expect(ws.length).toBe(5);
      expect(ws.filter(w => w[1] === "label").map(w => [w[2], w[3]])).toEqual([[100, 120]]);
    }
  });
  test("if the pilot moved a look's widget, the switch asks first; Cancel changes nothing, Switch Look puts it back and Undo restores", async ({ app, page }) => {
    await app.open({ profile: empty(), query: "?edit" });
    await page.evaluate(() => { closeWelcome(); addPreset("ship-aegis-gladius", { look: "proj" }); closeWizard(); const s = profile.widgets.find(w => w.label === "Strafe"); s.x -= 200; positionWidget(s); saveStep(); });
    const moved = await spot(page);
    page.evaluate(() => { window.lookDone = setShipLook("minimal"); });
    await expect(page.locator("#confirm")).toHaveClass(/open/);
    await expect(page.locator("#confirm-title")).toHaveText("Switch to Minimalist?");
    await expect(page.locator("#confirm-body")).toContainText("Strafe has moved from where this look put it.");
    await page.click("#confirm [data-confirm=no]");
    expect(await page.evaluate(async () => [await window.lookDone, activeLayout().look])).toEqual([false, "proj"]);
    expect(await spot(page)).toEqual(moved);
    page.evaluate(() => { window.lookDone = setShipLook("minimal"); });
    await page.click("#confirm [data-confirm=yes]");
    expect(await page.evaluate(async () => [await window.lookDone, activeLayout().look])).toEqual([true, "minimal"]);
    expect(await page.evaluate(() => movedLookWidgets(shipOf(activeLayout()), "minimal").length)).toBe(0);
    await page.keyboard.press("Control+z");
    expect(await page.evaluate(() => activeLayout().look)).toBe("proj");
    expect(await spot(page)).toEqual(moved);
  });
});

test.describe("a new profile after a ship layout", () => {
  test("starts with no projector rigs, no emitter hardware and no group names from the ship", async ({ app, page }) => {
    await app.open({ profile: empty(), query: "?edit" });
    await page.evaluate(() => { closeWelcome(); addPreset("ship-drake-cutlass-black", { look: "proj" }); closeWizard(); });
    expect(await page.evaluate(() => document.querySelectorAll(".holo-rig").length)).toBe(4);
    await page.evaluate(() => addBlankLayout());
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => [profile.settings.emitters, profile.settings.groupNames, profile.widgets.length, document.querySelectorAll(".holo-rig, #beams").length])).toEqual([undefined, undefined, 0, 0]);
    await app.reload();
    expect(await page.evaluate(() => [activeLayout().name, profile.settings.emitters, profile.settings.groupNames])).toEqual(["New Profile", undefined, undefined]);
  });
});

test.describe("a ship layout and the profiles a pilot already has", () => {
  test("zones the pilot drew on an empty profile are kept: the ship becomes a new profile", async ({ app, page }) => {
    const mine = [{ x: 0.1, y: 0.1, w: 0.2, h: 0.2 }];
    await app.open({ profile: empty({ zones: mine }), query: "?edit" });
    await page.evaluate(() => { closeWelcome(); addPreset("ship-anvil-arrow"); });
    const got = await page.evaluate(() => { const names = profile.layouts.list.map(e => e.name), n = profile.settings.zones.length; openLayout(profile.layouts.list[0].id); return { names, n, first: profile.settings.zones, widgets: profile.widgets.length }; });
    expect(got.names.length).toBe(2); expect(got.names[1]).toBe("Anvil Arrow"); expect(got.n).toBe(6);
    expect(got.first).toEqual(mine); expect(got.widgets).toBe(0);
  });

  test("bindings come along from the current profile, and that profile keeps its colors and has no zones added", async ({ app, page }) => {
    const before = { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1, accent: "#4fd1ff", text: "#ffffff", panel: "#121212" },
      widgets: [{ id: "s1", type: "stick", x: 400, y: 300, label: "Strafe", axisNames: "strafe", match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {}, accent: "#4fd1ff", text: "#ffffff", bg: "#121212" }] };
    await app.open({ profile: before, devices: [h.DEV.virpil()], query: "?edit" });
    await page.evaluate(() => addPreset("ship-drake-cutlass-black"));
    const got = await page.evaluate(() => {
      const strafe = profile.widgets.find(w => w.label === "Strafe"), now = { name: activeLayout().name, bound: strafe.match, axes: strafe.axes, zones: profile.settings.zones.length, theme: profile.settings.theme };
      openLayout(profile.layouts.list[0].id);
      return { ...now, old: { widgets: profile.widgets.map(w => [w.label, w.accent, w.x, w.y]), zones: profile.settings.zones, accent: profile.settings.accent } };
    });
    expect(got).toEqual({ name: "Drake Cutlass", bound: VID, axes: { x: 0, y: 1 }, zones: 9, theme: "drake",
      old: { widgets: [["Strafe", "#5fd8f5", 400, 300]], zones: undefined, accent: "#5fd8f5" } });   // the Default accent, as Verseglass has it now
  });

  // AdobeWan, 2026-12-18: "after I map my controls and switch to a ship layout, it clears out my binding for
  // throttle." A ship's THR bar matched neither a Throttle widget nor a "Throttle" bar, so its binding was dropped.
  for (const [kind, thr] of [["a Throttle widget", { type: "throttle", label: "Throttle", axes: { t: 2 }, inv: { t: true } }],
    ["a Throttle bar", { type: "axis", label: "Throttle", axes: { a: 2 }, inv: { a: true } }]]) {
    test(`a ship layout keeps the binding of ${kind} on its THR bar, through New Profile and every Look`, async ({ app, page }) => {
      const before = { ver: 3, savedAt: 1, settings: {}, widgets: [{ id: "t1", x: 400, y: 300, match: VID, nth: 0, ...thr },
        { id: "s1", type: "stick", x: 600, y: 300, label: "Pitch / Yaw", axisNames: "flight", match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {} }] };
      await app.open({ profile: before, devices: [h.DEV.virpil()], query: "?edit" });
      await page.evaluate(() => addPreset("ship-aegis-gladius"));
      const thrOf = () => page.evaluate(() => { const w = profile.widgets.find(o => o.label === "THR"); return w && { match: w.match, axes: w.axes, inv: w.inv, unbound: isUnbound(w) }; });
      const want = { match: VID, axes: { a: 2 }, inv: { a: true }, unbound: false };
      expect(await thrOf()).toEqual(want);
      for (const look of ["panel", "minimal", "proj"]) {
        await page.evaluate(l => setShipLook(l, { force: true }), look);
        const got = await thrOf();
        if (got) expect(got, look).toEqual(want);
        else expect(await page.evaluate(() => { const r = lookRoles(profile.widgets).thr; return { match: r.match, unbound: isUnbound(r) }; }), look).toEqual({ match: VID, unbound: false });
      }
      await page.evaluate(() => resetToShipLayout(profile.widgets));
      expect(await thrOf()).toEqual(want);
    });
  }

  test("a ship layout survives Download and Import unchanged", async ({ app, page }) => {
    await app.open({ profile: empty(), query: "?edit" });
    await page.evaluate(() => { closeWelcome(); addPreset("ship-rsi-scorpius"); closeWizard(); });
    const same = await page.evaluate(() => {
      // Field order aside (import writes the fields in its own order), nothing may differ.
      const sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;
      const snap = () => JSON.stringify(sorted({ w: profile.widgets, z: profile.settings.zones, t: profile.settings.theme }));
      const a = snap(), n = profile.settings.zones.length;
      importProfileText(JSON.stringify(profile));
      return [n, a === snap()];
    });
    expect(same).toEqual([8, true]);
  });
});

test.describe("manufacturer colors re-measured 2026-12-15", () => {
  const APPROVED = {
    aegis: { primary: "#CDE2EC", accent: "#92C1DA", background: "#0A1B2E" }, anvil: { primary: "#B4F2E9", accent: "#84E0C8", background: "#18242A" },
    drake: { primary: "#F0A77A", accent: "#E9A23B", background: "#1E1A0D" }, mirai: { primary: "#85C4FF", accent: "#369DF7", background: "#030321" },
    rsi: { primary: "#E6EAF2", accent: "#8799CC", background: "#151921" },
    // Measured again and confirmed as they were.
    esperia: { primary: "#FFFFFF", accent: "#F53137", background: "#14080A" }, gatac: { primary: "#D0CCFF", accent: "#8A5CF5", background: "#0C0E33" },
    kruger: { primary: "#F2F0DA", accent: "#7FDBC3", background: "#0B1211" }, misc: { primary: "#FCDD92", accent: "#55EDE3", background: "#141614" },
    // Measured again 2026-12-26 from six Origin cockpits; the M80's red glass had grayed the old values (AdobeWan approved).
    origin: { primary: "#EBFDFF", accent: "#68B1FA", background: "#06111F" }
  };
  test("the theme list holds the approved values, 17 makers as before", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    const got = await page.evaluate(() => Object.fromEntries(MFG_THEMES.map(t => [t.id, t.colors])));
    expect(Object.keys(got).length).toBe(17);
    for (const id in APPROVED) expect(got[id], id).toEqual(APPROVED[id]);
  });

  test("a profile saved with the old Mirai colors still looks the same; picking Mirai again gives the new ones", async ({ app, page }) => {
    const old = { accent: "#36bdf7", text: "#85e0ff", bg: "#0b0b0f", border: "#1a3066", theme: "mirai" };
    await app.open({ profile: { ver: 3, savedAt: 1, settings: { accent: old.accent, text: old.text, panel: old.bg, border: old.border, theme: "mirai" },
      widgets: [{ id: "s1", type: "stick", x: 400, y: 300, label: "Stick", match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {}, ...old }] }, devices: [h.DEV.virpil()], query: "?edit" });
    const pick = () => page.evaluate(() => { const w = profile.widgets[0]; return { accent: w.accent, text: w.text, bg: w.bg, border: w.border, theme: w.theme }; });
    expect(await pick()).toEqual(old);
    await page.evaluate(() => applyThemeTo(MFG_THEMES.find(t => t.id === "mirai"), profile.widgets, true));
    expect(await pick()).toEqual({ accent: "#369df7", text: "#85c4ff", bg: "#030321", border: "#1a3066", theme: "mirai" });
  });
});

// Maker border styles, Verseglass v3 (2026-12-17, design-system/themes/mfd-themes.json `stroke`; newest flight-ready
// ship sets a maker's style, AdobeWan 2026-12-17). Border Options draws the frames (border-options.spec.js); glass is
// used by the ship layouts.
test.describe("maker border styles v3", () => {
  // [Verseglass style, weight px, line color, ink, glass color, glass %]. Drake's amber glass is part of its Verseglass
  // definition; the app uses it in the looks only (shipLookColors).
  const V3 = {
    aegis: ["rail", 1, "#6EDFF3"], anvil: ["inset", 1, "#39BBA9", "#3BC4AE", "#0C1A20", 85],
    aopoa: ["slant-bar", 2.5, "#22DCFE", "#BCFF28", "#0B3A44", 30], argo: ["tag", 2, "#F4EC8B", "#F4EC8B"],
    banu: ["bar-brackets", 2, "#FB7B3B", "#FCFF4A", "#3A140A", 35], consolidated: ["cap-bar", 1, "#E8F2F2", "#EEFF6F", "#3E4C52", 45],
    crusader: ["side-bar", 2.5, "#15A2E8", "#20DCFE", "#0A2C44", 30], drake: ["brackets", 1.5, "#E59A3C", undefined, "#C47412", 30],
    esperia: ["round-brackets", 2, "#FC7057"], gatac: ["hexagon", 1, "#776EFF"],
    greys: ["crt", 3, "#2B2E27", "#BEFA94", "#0F2A12", 88], kruger: ["rounded", 2, "#95FDDC"],
    mirai: ["slanted", 1, "#3AC2EE"], misc: ["round-brackets", 3, "#F1D256"],
    origin: ["round-brackets", 1, "#68B1FA", undefined, "#0C1A2A", 60], rsi: ["slab", 1, "#E6E8F5", "#E6E8F5", "#1A1D2A", 80]
  };
  const GENS = {
    "anvil.legacy": ["brackets", 1.5, "#5FFAEE"], "esperia.stinger": ["cap-bar", 3, "#A873F9", "#D9C8FF", "#2A1050", 55],
    "rsi.legacy": ["notched", 2, "#C3E4FF"], "rsi.classic": ["round-brackets", 2, "#A2ACE9"]
  };
  // Each ship layout and the generation of its own cockpit (Verseglass "Older cockpit generations"); "" is the maker's newest style.
  const SHIP_GEN = { "Anvil Arrow": "legacy", "Anvil F7A Hornet Mk II": "legacy", "RSI Mantis": "legacy", "RSI Perseus": "legacy",
    "RSI Constellation Mk IV Taurus": "classic", "RSI Scorpius": "classic" };
  const row = f => f && [f.style, f.weight, f.color, f.ink, f.glass && f.glass.color, f.glass && f.glass.alpha].filter((v, i, a) => a.slice(i).some(x => x !== undefined));

  test("every maker with a cockpit capture has its v3 style in Verseglass; Greycat has none yet", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    const got = await page.evaluate(() => ({ makers: MFG_THEMES.map(t => t.id), frames: JSON.parse(JSON.stringify(Verseglass.frame.makers)) }));
    expect(Object.keys(got.frames).sort()).toEqual(got.makers.filter(id => id !== "greycat").sort());
    for (const id in V3) expect(row(got.frames[id]), id).toEqual(V3[id]);
    for (const k in GENS) { const [id, gen] = k.split("."); expect(row(got.frames[id].generations[gen]), k).toEqual(GENS[k]); }
    const gens = Object.entries(got.frames).flatMap(([id, f]) => Object.keys(f.generations || {}).map(g => id + "." + g)).sort();
    expect(gens).toEqual(Object.keys(GENS).sort());
  });

  test("each ship layout uses its own cockpit's generation, and only a style with glass changes its background", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    // The 20 ships of the Dec 15 captures; the Dec 16 ones are checked in the plan's table.
    const names = SHIPS.map(s => s[1]);
    const got = await page.evaluate(names => SHIP_TEMPLATES.filter(s => names.includes(s.name)).map(s => ({ name: s.name, theme: s.theme, gen: s.gen || "", stroke: (shipFrame(s) || {}).color,
      bg: shipLookColors(s, "panel").bg, alpha: [...new Set(s.widgets.map(w => w.bgAlpha))] })), names);
    expect([...got.map(s => s.name)].sort()).toEqual([...names].sort());
    for (const s of got) {
      const gen = SHIP_GEN[s.name] || "";
      expect(s.gen, s.name).toBe(gen);
      expect(s.stroke, s.name).toBe((gen ? GENS[s.theme + "." + gen] : V3[s.theme])[2]);
      // Instrument Panel's glass: the style's own measured glass, Drake's amber glass, else the MFD color at 60%
      // (Drake's amber at 24% over a dark backing, for contrast: AdobeWan, 2026-12-23; the Blade at 92% over its lamps, on AdobeWan's word: 80% on 2026-12-18, then 2026-12-21 "make them a little more
      // opaque so they are not blinded by the cockpit lights").
      const [bg, alpha] = GLASS[s.name] || (s.theme === "drake" ? ["#c47412", 24] : [null, s.name === "Esperia Blade" ? 92 : 60]);
      expect(s.alpha, s.name).toEqual([alpha]);
      if (bg) expect(s.bg, s.name).toBe(bg);
      else expect(s.bg, s.name).toBe(await page.evaluate(id => themeColors(MFG_THEMES.find(t => t.id === id)).bg, s.theme));
    }
  });

  test("setting up a ship on widgets you have gives them its glass color and keeps their opacity; the Theme window still gives the MFD colors", async ({ app, page }) => {
    await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [{ id: "s1", type: "stick", x: 400, y: 300, label: "Stick", match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {}, bg: "#121212", bgAlpha: 40 }] },
      devices: [h.DEV.virpil()], query: "?edit" });
    const pick = () => page.evaluate(() => { const w = profile.widgets[0]; return { bg: w.bg, bgAlpha: w.bgAlpha, theme: w.theme }; });
    await page.evaluate(() => applyShipHere(SHIP_TEMPLATES.find(s => s.name === "Origin M80")));
    expect(await pick()).toEqual({ bg: "#0c1a2a", bgAlpha: 40, theme: "origin" });
    expect(await page.evaluate(() => profile.settings.panel)).toBe("#0c1a2a");
    await page.evaluate(() => applyThemeTo(MFG_THEMES.find(t => t.id === "origin"), profile.widgets, false));
    expect(await pick()).toEqual({ bg: "#06111f", bgAlpha: 40, theme: "origin" });
  });
});

// AdobeWan, 2026-12-17: "The keep clear is advice/a warning. Not a rule. Keep them hidden. But on the custom
// configuration wizard, show them."
test.describe("keep-clear zones are advice", () => {
  const zoneState = page => page.evaluate(() => ({ on: document.body.classList.contains("zones-on"), covering: checkZones(), warn: !!document.querySelector("#zone-warn"), zones: zonesOf().length }));
  test("a ship layout keeps its zones, hidden, with no warning; Show Keep-Clear Zones brings both back", async ({ app, page }) => {
    await app.open({ profile: empty(), query: "?edit" });
    await page.evaluate(() => { addPreset("ship-aegis-avenger-titan"); closeWizard(); renderPanel(); });
    expect(await zoneState(page)).toEqual({ on: false, covering: 0, warn: false, zones: 11 });
    await page.click("#bg-menu-btn");
    await page.locator("#bg-menu button", { hasText: "Show Keep-Clear Zones" }).click();
    const st = await zoneState(page);
    expect(st.on).toBe(true); expect(st.covering).toBeGreaterThan(0); expect(st.warn).toBe(true);
  });
  test("Choose Ship on your own widgets shows the zones it moved them to fit", async ({ app, page }) => {
    await app.open({ profile: empty(), query: "?edit" });
    await page.evaluate(() => { addPreset("ship-aegis-gladius"); closeWizard(); });
    expect((await zoneState(page)).on).toBe(false);
    await page.evaluate(() => { newLayout("Mine"); profile.widgets = [{ ...newWidgetBase(), id: "s1", type: "stick", label: "Stick", x: 400, y: 300, axes: {}, inv: {} }]; rebuildAll();
      applyShipHere(SHIP_TEMPLATES.find(s => s.name === "Origin M80")); });
    expect(await zoneState(page)).toMatchObject({ on: true, zones: 6 });
  });
});

// AdobeWan, 2026-12-17: "we need a path for the user to get back to the layout picker". Ships in the toolbar (S)
// opens the ship layouts at any time, grouped by maker, with a search; a pick starts a new profile.
test.describe("the Ship Layouts window", () => {
  test("Ships in the toolbar and S open it; find narrows it; a pick starts a new profile and marks the one in use", async ({ app, page }) => {
    await app.open({ profile: empty(), query: "?edit" });
    await page.evaluate(() => { closeWelcome(); addPreset("ship-aegis-gladius"); closeWizard(); });
    await page.click("#ships-btn");
    await expect(page.locator("#ships")).toHaveClass(/open/);
    await expect(page.locator("#ships-count")).toHaveText("72 ships");
    await expect(page.locator('#ships-list button[aria-current="true"]')).toHaveAttribute("aria-label", "Aegis Gladius, in use");
    await page.fill("#ships-find", "drake");
    await expect(page.locator("#ships-list h4")).toHaveText(["Drake Interplanetary"]);
    await page.keyboard.press("Escape");
    await expect(page.locator("#ships")).not.toHaveClass(/open/);
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press("s");
    await expect(page.locator("#ships")).toHaveClass(/open/);
    await page.click('#ships-list button[aria-label="Drake Cutlass"]');
    await page.click("#ships [data-ships=next]");
    await page.click("#ships [data-ships=next]");
    // The profile has widgets, so Place asks where. It holds another ship's layout, so replacing that one is the
    // default (AdobeWan, 2026-12-19: two ship layouts stacked); New Profile is still there.
    await expect(page.locator('#ships-step [data-place="swap"]')).toHaveAttribute("aria-pressed", "true");
    await page.click('#ships-step [data-place="new"]');
    await expect(page.locator('#ships-step [data-place="new"]')).toHaveAttribute("aria-pressed", "true");
    await page.click("#ships [data-ships=next]");
    await expect(page.locator("#ships")).not.toHaveClass(/open/);
    expect(await page.evaluate(() => [profile.layouts.list.map(e => e.name), activeLayout().name])).toEqual([["Aegis Gladius", "Drake Cutlass"], "Drake Cutlass"]);
  });
});

// AdobeWan, 2026-12-17: "In the non-lite version, when the user chooses a ship layout, place the screenshot of that
// ship layout for reference." The Full download has Background Images for Edit Mode/Ships; Lite has none.
// Finding 6 of the 3.3.0 walkthrough: + Add dropped a new widget on the ship's Roll and Throttle gauges.
test.describe("a widget added to a ship layout", () => {
  test.use({ viewport: { width: 1920, height: 1080 } });
  test("goes beside the ship's gauges on every ship, in every look, and moves none of them", async ({ app, page }) => {
    await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [] }, query: "?edit" });
    const bad = await page.evaluate(() => {
      const out = [], C = canvasSize(), spots = ws => JSON.stringify(ws.map(w => [w.x, w.y])); closeWelcome();
      for (const pr of SHIP_TEMPLATES) for (const look of ["panel", "proj", "minimal"]) {
        profile.widgets = []; rebuildAll(); placeShipLayout(pr, look, "here");
        const ship = profile.widgets.slice(), was = spots(ship), say = why => out.push(`${pr.name} ${look}: ${why}`);
        for (const label of ["Boost", "Gear"]) addAndPlace({ ...newWidgetBase(), type: "button", label, key: "KeyN", button: 0, shape: "keycap" });
        addWasd();
        if (spots(ship) !== was) say("a gauge moved");
        const all = profile.widgets.map(w => ({ w, b: boxOf(w) }));
        for (const [i, { w, b }] of all.entries()) {
          if (ship.includes(w)) continue;
          for (const o of all.slice(0, i)) if (boxesHit(b, o.b)) say(`${w.label} on ${o.w.label}`);
          if (b.x < 0 || b.y < 0 || b.x + b.w > C.w || b.y + b.h > C.h) say(`${w.label} off the screen`);
        }
      }
      return out;
    });
    expect(bad).toEqual([]);
  });

  test("the pilot is told, and one Ctrl+Z takes it back", async ({ app, page }) => {
    await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [] }, query: "?edit" });
    await page.evaluate(() => { closeWelcome(); placeShipLayout(SHIP_TEMPLATES.find(t => t.name === "Aegis Gladius"), "panel", "here"); });
    const n = await page.evaluate(() => profile.widgets.length);
    await page.evaluate(() => addMouse());
    await expect(page.locator("#toast")).toHaveText("Placed beside your other widgets, so it covers none of them.");
    await page.keyboard.press("Control+z");
    expect(await page.evaluate(() => profile.widgets.length)).toBe(n);
  });
});

test.describe("the ship's cockpit behind the editor", () => {
  test("every ship layout has its cockpit screenshot in the Full download's Ships folder", async () => {
    const fs = require("fs"), path = require("path");
    const html = fs.readFileSync(path.join(__dirname, "..", "StayOnTarget.html"), "utf8");
    const names = [...html.matchAll(/\{ id: "ship-[^"]+", name: "([^"]+)"/g)].map(m => m[1]);
    expect(names.length).toBe(72);
    // A ship with no screenshot of its own names the near-identical cockpit it shows (shot: the M60 shows the M50's).
    const shot = n => (html.match(new RegExp(`name: "${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}", shot: "([^"]+)"`)) || [])[1] || n;
    const missing = names.filter(n => !fs.existsSync(path.join(__dirname, "..", "Background Images for Edit Mode", "Ships", shot(n) + ".jpg")));
    expect(missing).toEqual([]);
  });
  test("picking a ship puts its cockpit behind the editor and it is still there after a reload", async ({ app, page }) => {
    await app.open({ profile: empty(), query: "?edit" });
    await page.evaluate(() => { closeWelcome(); addPreset("ship-aopoa-san-tok-yai"); closeWizard(); });
    await expect.poll(() => page.evaluate(() => refImage)).toBe("Background Images for Edit Mode/Ships/AopoA San'tok.yai.jpg");
    expect(await page.evaluate(() => document.body.style.backgroundImage)).toContain("Ships/AopoA%20San'tok.yai.jpg");
    await app.reload();
    expect(await page.evaluate(() => refImage)).toBe("Background Images for Edit Mode/Ships/AopoA San'tok.yai.jpg");
  });
  test("the pilot's own cockpit capture is never replaced by a ship's screenshot", async ({ app, page }) => {
    await app.open({ profile: empty(), query: "?edit" });
    const mine = await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 320; c.height = 180; const g = c.getContext("2d"); g.fillStyle = "#335577"; g.fillRect(0, 0, 320, 180); g.fillStyle = "#ffcc00"; g.fillRect(100, 60, 120, 60);
      const d = c.toDataURL("image/jpeg"); closeWelcome(); useCapture(d, "your screenshot"); return refImage; });
    expect(mine).toMatch(/^data:image\//);
    await page.evaluate(() => { addPreset("ship-aopoa-san-tok-yai"); closeWizard(); });
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => refImage)).toBe(mine);
    await page.evaluate(() => openShips());
    await page.locator("#ships-list [data-ship-pick=ship-aegis-gladius]").click();
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => refImage)).toBe(mine);
    await app.reload();
    expect(await page.evaluate(() => refImage)).toBe(mine);
  });
  test("a ship's screenshot replaces a shipped sample or another ship's screenshot", async ({ app, page }) => {
    await app.open({ profile: empty(), query: "?edit" });
    await page.evaluate(() => { closeWelcome(); addPreset("ship-aopoa-san-tok-yai"); closeWizard(); });
    await expect.poll(() => page.evaluate(() => refImage)).toBe("Background Images for Edit Mode/Ships/AopoA San'tok.yai.jpg");
    await page.evaluate(() => { addPreset("ship-aegis-gladius"); closeWizard(); });
    await expect.poll(() => page.evaluate(() => refImage)).toBe("Background Images for Edit Mode/Ships/Aegis Gladius.jpg");
  });
  // Finding 7 of the 3.3.0 walkthrough: Ctrl+Z after another ship kept the new ship's cockpit behind the old widgets.
  test("Undo and Redo of a ship take its cockpit picture along, also after a reload", async ({ app, page }) => {
    await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [] }, query: "?edit" });
    const pic = () => page.evaluate(() => decodeURI(document.body.style.backgroundImage).replace(/^.*\/|"\)$/g, "")), place = (name, how) => page.evaluate(([name, how]) => { closeWelcome(); placeShipLayout(SHIP_TEMPLATES.find(t => t.name === name), "panel", how); }, [name, how]);
    await expect.poll(pic).toBe("16by9.jpg");
    await place("Aegis Gladius", "here"); await expect.poll(pic).toBe("Aegis Gladius.jpg");
    await place("Drake Cutlass Black", "swap"); await expect.poll(pic).toBe("Drake Cutlass Black.jpg");
    await page.keyboard.press("Control+z"); await expect.poll(pic).toBe("Aegis Gladius.jpg");
    await page.reload(); await expect.poll(pic).toBe("Aegis Gladius.jpg");
    await place("Drake Cutlass Black", "swap"); await expect.poll(pic).toBe("Drake Cutlass Black.jpg");
    await page.keyboard.press("Control+z"); await expect.poll(pic).toBe("Aegis Gladius.jpg");
    await page.keyboard.press("Control+y"); await expect.poll(pic).toBe("Drake Cutlass Black.jpg");
    // A picture the pilot picked since is theirs: Undo leaves it.
    await page.evaluate(() => useSample(SAMPLES.find(s => s.file === "21by9.jpg"))); await page.keyboard.press("Control+z");
    await page.waitForTimeout(300); expect(await pic()).toBe("21by9.jpg");
  });

  test("Undo of the first ship brings back the picture from before it, No Background too", async ({ app, page }) => {
    await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [] }, query: "?edit" });
    const pic = () => page.evaluate(() => decodeURI(document.body.style.backgroundImage).replace(/^.*\/|"\)$/g, ""));
    for (const [before, now] of [["useSample(SAMPLES.find(s => s.file === '21by9.jpg'))", "21by9.jpg"], ["clearReference()", ""]]) {
      await page.evaluate(before);
      await page.evaluate(() => { closeWelcome(); placeShipLayout(SHIP_TEMPLATES.find(t => t.name === "Aegis Gladius"), "panel", "here"); });
      await expect.poll(pic).toBe("Aegis Gladius.jpg");
      await page.keyboard.press("Control+z"); await expect.poll(pic).toBe(now);
    }
  });

  test("without the Ships folder (Lite) the background stays as it was", async ({ app, page }) => {
    await app.open({ profile: empty(), query: "?edit" });
    const before = await page.evaluate(() => refImage);
    await page.evaluate(() => { closeWelcome(); const pr = { ...SHIP_TEMPLATES[0], name: "No Such Ship" }; useShipShot(pr); });
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => refImage)).toBe(before);
  });
});

// AdobeWan, 2026-12-17, on the Kruger L-22 Alpha Wolf: "when switching to Projection, it actually changes colors".
// A Look changes the layout and the lighting, never the colors: accent, text, border and glass color stay the theme's.
test("switching the Look keeps every ship's colors", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  const bad = await page.evaluate(() => { const out = [];
    for (const pr of SHIP_TEMPLATES) {
      // Minimalist draws no border round the sticks: a border it does draw is the theme's.
      const col = look => Object.fromEntries(shipLookWidgets(pr, look).map(w => [w.label, w]));
      const p = col("panel");
      for (const look of ["minimal", "proj"]) for (const [k, w] of Object.entries(col(look))) for (const f of ["accent", "text", "border", "bg"])
        if (w[f] !== undefined && w[f] !== p[k][f]) out.push(`${pr.name} ${look} ${k} ${f}: ${w[f]}, Instrument Panel ${p[k][f]}`);
    }
    return out; });
  expect(bad).toEqual([]);
});

// AdobeWan, 2026-12-17, the Sabre Raven EX: "the Roll and throttle text looks extremely fuzzy". A static Projector's
// content is not promoted to its own layer, which would be drawn at 1x and then stretched through the tilt.
test("Projection text stays in the widget's own layer, so the tilt does not resample it", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [] }, query: "?edit" });
  const wc = await page.evaluate(() => { closeWelcome(); buildShipLook(SHIP_TEMPLATES.find(p => p.name === "Aegis Sabre Raven EX"), "proj"); closeWizard();
    return profile.widgets.map(w => getComputedStyle(runtime[w.id].root.querySelector(".holo-in")).willChange); });
  expect(wc).toEqual(["auto", "auto", "auto", "auto"]);
});
