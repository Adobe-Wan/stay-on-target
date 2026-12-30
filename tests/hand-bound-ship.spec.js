// Every way a ship layout is placed takes the pilot's own inputs along: first setup, the Ships window (Replace, New
// Profile, This Profile), Ship Detection's switch and a ship on a profile bound by hand through + Add. Pedals, keys and
// mouse buttons come along bound; a stick is matched by what the pilot said it does, never guessed; the look the pilot
// chose last stays; an edited ship layout is not replaced unasked; and one Undo takes each of them back.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");
test.use({ viewport: { width: 1920, height: 1080 } });
const VID = h.DEV.virpil().id;
const bound = o => ({ match: VID, nth: 0, slot: 0, inv: {}, x: 100, y: 100, ...o });
const strafe = (o = {}) => bound({ id: "st", type: "stick", label: "Strafe", axisNames: "strafe", x: 700, y: 900, axes: { x: 0, y: 1 }, ...o });
const flight = (o = {}) => bound({ id: "py", type: "stick", label: "Pitch / Yaw", axisNames: "flight", x: 1060, y: 900, axes: { x: 6, y: 7 }, ...o });
const throttle = (o = {}) => bound({ id: "th", type: "axis", label: "Throttle", x: 860, y: 900, axes: { a: 2 }, ...o });
const roll = (o = {}) => bound({ id: "ro", type: "axis", label: "Roll", orient: "c", x: 940, y: 940, axes: { a: 3 }, ...o });
const pedals = (o = {}) => bound({ id: "pe", type: "pedals", label: "Pedals", axisNames: "yaw", x: 1300, y: 900, axes: { r: 4 }, center: { r: 0.1 }, ...o });
const EXTRAS = [pedals(), { id: "kf", type: "button", label: "F", key: "KeyF", shape: "keycap", x: 1500, y: 900 },
  { id: "mb", type: "button", label: "LMB", key: "MouseLeft", shape: "keycap", x: 1560, y: 900 }, { id: "no", type: "label", label: "My Note", x: 1640, y: 900 }];
const HOSAS = () => [strafe(), throttle(), roll(), flight()];
const save = (widgets, extra = {}) => ({ ver: 3, savedAt: 1, settings: {}, widgets, ...extra });
const open = (app, widgets, extra) => app.open({ profile: save(widgets, extra), devices: [h.DEV.virpil()], query: "?edit" });

const next = page => page.click("#ships [data-ships=next]");
async function place(page, ship, { where, look } = {}) {
  await page.evaluate(() => { tipsSeen.tour = tipsSeen.groups = true; openShips(); });
  await page.click(`#ships-list [data-ship-pick="${ship}"]`);
  await next(page);
  if (look) await page.click(`#ships-step [data-look="${look}"]`);
  await next(page);
  if (where) await page.click(`#ships-step [data-place="${where}"]`);
  if (await page.locator("#ships.open").count()) await next(page);
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
}
const suggested = async (page, ship) => {
  await page.evaluate(() => openShips()); await page.click(`#ships-list [data-ship-pick="${ship}"]`);
  await next(page); await next(page);
  const p = await page.evaluate(() => document.querySelector("#ships-step [data-place][aria-pressed=true]").dataset.place);
  await page.click("#ships [data-ships=close]"); return p;
};
const GLADIUS = "ship-aegis-gladius", ARROW = "ship-anvil-arrow";
const ship = (page, id) => page.evaluate(id => SHIP_TEMPLATES.find(t => t.id === id), id);
// What is on screen: each role's binding, the pilot's other widgets, anything unbound, and whether two boxes overlap.
const state = page => page.evaluate(() => {
  const ws = profile.widgets, r = lookRoles(ws), ax = w => w && !isUnbound(w) ? Object.values(w.axes || {}) : null, four = LOOK_ROLES.map(k => r[k]).filter(Boolean);
  const hit = (a, b) => { const p = boxOf(a), q = boxOf(b); return p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h; };
  return { preset: activeLayout().preset || "", look: activeLayout().look || "", layouts: profile.layouts.list.length, n: ws.length, unbound: ws.filter(isUnbound).length,
    roles: { strafe: ax(r.strafe), flight: ax(r.flight), roll: ax(r.roll), thr: ax(r.thr) }, extras: ws.filter(w => !four.includes(w)).map(w => w.id).sort(),
    overlap: ws.some((a, i) => ws.some((b, j) => j > i && hit(a, b))), off: offscreenWidgets().length };
});
const ALL = { strafe: [0, 1], flight: [6, 7], roll: [3], thr: [2] };

const ROUTES = {
  "New Profile": (page, id) => place(page, id, { where: "new" }),
  "Ship Detection's switch": async (page, id) => { const pr = await ship(page, id); await page.evaluate(id => linkSwitch(ALL_SHIP_TEMPLATES.find(t => t.id === id)), pr.id); }
};
for (const [name, go] of Object.entries(ROUTES)) test(`${name}: pedals, keys, mouse buttons and labels come along bound to a first and a second ship, and Undo takes each back`, async ({ app, page }) => {
  await open(app, [...HOSAS(), ...EXTRAS]);
  const snap = () => page.evaluate(() => snapOf()), start = await snap();
  await go(page, GLADIUS);
  const one = { preset: GLADIUS, look: "panel", layouts: 2, n: 8, unbound: 0, roles: ALL, extras: ["kf", "mb", "no", "pe"], overlap: false, off: 0 };
  expect(await state(page)).toEqual(one);
  // The pilot's own axis words and binding, untouched; the ship's colors.
  expect(await page.evaluate(() => { const w = profile.widgets.find(w => w.id === "pe"); return [w.axisNames, w.axes, w.match, w.center, w.theme]; })).toEqual(["yaw", { r: 4 }, VID, { r: 0.1 }, "aegis"]);
  const mid = await snap();
  await go(page, ARROW);
  expect(await state(page)).toEqual({ ...one, preset: ARROW, layouts: 3 });
  await page.evaluate(() => undo());
  expect(JSON.parse(await snap())).toEqual(JSON.parse(mid));
  await page.evaluate(() => undo());
  expect(JSON.parse(await snap()).widgets).toEqual(JSON.parse(start).widgets);
  expect(await page.evaluate(() => profile.layouts.list.length)).toBe(1);
});

for (const caps of [false, true]) test(`WASD and mouse${caps ? " as keycaps" : ""}: the switch to a second ship keeps the mouse on Pitch / Yaw and the keys, with nothing unbound`, async ({ app, page }) => {
  await app.open({ profile: save([]), query: "?edit" });
  await page.evaluate(caps => { closeWelcome(); tipsSeen.tour = tipsSeen.groups = true; addPreset("wasd-mouse"); closeWizard(); if (caps) setKeyCaps(true); }, caps);
  for (const id of [GLADIUS, ARROW]) {
    await page.evaluate(id => linkSwitch(SHIP_TEMPLATES.find(t => t.id === id)), id);
    expect(await page.evaluate(() => [lookRoles(profile.widgets).flight.mouse, profile.widgets.filter(w => w.key || w.push).length, profile.widgets.length])).toEqual(caps ? [true, 8, 9] : [true, 3, 4]);
    expect(await state(page)).toMatchObject({ preset: id, unbound: 0, overlap: false, off: 0 });
  }
});

for (const where of ["new", "swap"]) test(`a widget the pilot put far from the ship's group stays there on the next ship; one beside the group moves with it (${where})`, async ({ app, page }) => {
  await open(app, [...HOSAS(), pedals()]);
  await place(page, GLADIUS, { where: "mine" });
  await page.evaluate(() => { profile.widgets.push({ ...newWidgetBase(), id: "far", type: "label", label: "My Channel", x: 40, y: 40 }); rebuildAll(); saveStep(); });
  await place(page, "ship-argo-raft", { where });
  const got = await page.evaluate(() => { const at = id => profile.widgets.find(w => w.id === id), g = unionBox(LOOK_ROLES.map(k => lookRoles(profile.widgets)[k])), p = boxOf(at("pe"));
    return { far: [at("far").x, at("far").y], gap: Math.max(p.x - g.x - g.w, g.x - p.x - p.w) }; });
  expect(got.far).toEqual([40, 40]);
  expect(got.gap).toBeGreaterThanOrEqual(8); expect(got.gap).toBeLessThanOrEqual(24);
});

test.describe("sticks added by hand", () => {
  const plain = o => ({ axisNames: undefined, ...o });
  for (const where of ["mine", "new"]) test(`named for their job, they take the ship's spots with their bindings (${where})`, async ({ app, page }) => {
    await open(app, [strafe(plain({ label: "strafe stick" })), throttle(), roll({ orient: "h", label: "My Roll" }), flight(plain())]);
    await place(page, GLADIUS, { where });
    expect(await state(page)).toMatchObject({ n: 4, unbound: 0, roles: ALL, extras: [] });
  });

  for (const where of ["mine", "new"]) test(`with no job named, they stay the pilot's own, bound, with no unbound set beside them (${where})`, async ({ app, page }) => {
    await open(app, [strafe(plain({ label: "Stick" })), throttle(), roll(), flight(plain({ label: "Stick" }))]);
    await place(page, GLADIUS, { where });
    expect(await state(page)).toMatchObject({ n: 4, unbound: 0, extras: ["py", "st"], roles: { strafe: null, flight: null, roll: [3], thr: [2] }, overlap: false, off: 0 });
    expect(await page.evaluate(() => profile.widgets.filter(w => w.type === "stick").map(w => [w.label, w.axisNames ?? null, w.axes]))).toEqual([["Stick", null, { x: 0, y: 1 }], ["Stick", null, { x: 6, y: 7 }]]);
  });

  test("the job the pilot gave the same axes in another profile counts", async ({ app, page }) => {
    const other = { id: "older", name: "Older", settings: {}, widgets: HOSAS() };
    await open(app, [strafe(plain({ label: "Stick" })), flight(plain({ label: "Stick 2" }))], { layouts: { active: "now", list: [{ id: "now", name: "Now" }, other] } });
    await place(page, GLADIUS, { where: "mine" });
    expect(await state(page)).toMatchObject({ n: 2, unbound: 0, roles: { strafe: [0, 1], flight: [6, 7], roll: null, thr: null } });
  });

  test("a bound stick takes the spot of the ship's own unbound one", async ({ app, page }) => {
    await app.open({ profile: save([]), devices: [h.DEV.virpil()], query: "?edit" });
    await page.evaluate(() => { closeWelcome(); addPreset("ship-aegis-gladius"); });
    await page.evaluate(w => { delete w.axisNames; profile.widgets.push({ ...newWidgetBase(), ...w }); rebuildAll(); saveStep(); }, strafe());
    await page.evaluate(id => placeShipLayout(SHIP_TEMPLATES.find(t => t.id === id), "panel", "swap"), ARROW);
    expect(await state(page)).toMatchObject({ n: 4, roles: { strafe: [0, 1], flight: null }, extras: [] });
  });

  test("a bar for another job never becomes the Throttle, and a Yaw dial never the Roll, on any look", async ({ app, page }) => {
    await open(app, [flight(), bound({ id: "zo", type: "axis", label: "Zoom", axes: { a: 5 }, x: 300 }), bound({ id: "ya", type: "axis", label: "Yaw", orient: "c", axes: { a: 4 }, x: 400 })]);
    await place(page, GLADIUS, { where: "mine" });
    const want = { n: 3, unbound: 0, extras: ["ya", "zo"], roles: { strafe: null, flight: [6, 7], roll: null, thr: null } };
    expect(await state(page)).toMatchObject(want);
    await page.evaluate(() => setShipLook("minimal", { force: true, keep: true }));
    expect(await state(page)).toMatchObject(want);
  });
});

test("the next ship starts in the look the pilot chose last, by hand and by Ship Detection; before any choice, Instrument Panel", async ({ app, page }) => {
  await open(app, HOSAS());
  await page.evaluate(id => linkSwitch(SHIP_TEMPLATES.find(t => t.id === id)), GLADIUS);
  expect((await state(page)).look).toBe("panel");
  await page.evaluate(() => { setSelection([]); document.activeElement.blur(); });
  await page.click('[data-look-set="proj"]');
  await page.evaluate(id => linkSwitch(SHIP_TEMPLATES.find(t => t.id === id)), ARROW);
  expect((await state(page)).look).toBe("proj");
  await place(page, "ship-argo-raft", { where: "new", look: "minimal" });
  await app.flushSave(); await app.reload("?edit");
  await page.evaluate(() => openShips()); await page.click('#ships-list [data-ship-pick="ship-drake-corsair"]'); await next(page);
  await expect(page.locator('#ships-step [data-look="minimal"]')).toHaveAttribute("aria-pressed", "true");
  await page.click('#ships-step [data-look="panel"]');   // tried, then Cancel: not a choice
  await page.click("#ships [data-ships=close]");
  await page.evaluate(() => linkSwitch(SHIP_TEMPLATES.find(t => t.id === "ship-drake-corsair")));
  expect((await state(page)).look).toBe("minimal");
});

test("the Ships window suggests Replace on a ship layout as it was placed, and New Profile once the pilot changed it", async ({ app, page }) => {
  await open(app, [...HOSAS(), pedals()]);
  await place(page, GLADIUS, { where: "mine" });
  await app.flushSave(); await app.reload("?edit");
  expect(await suggested(page, ARROW)).toBe("swap");
  expect(await suggested(page, GLADIUS)).toBe("replace");
  await page.click('[data-look-set="minimal"]');   // a look is a choice of the layout, not a change to it
  await page.evaluate(() => setValuesAll(false));
  expect(await suggested(page, ARROW)).toBe("swap");
  for (const edit of ["accent", "x"]) {
    await page.evaluate(k => { const w = lookRoles(profile.widgets).strafe; if (k === "x") w.x += 40; else w.accent = "#ff00aa"; rebuildAll(); saveStep(); }, edit);
    expect(await suggested(page, ARROW), edit).toBe("new");
    expect(await suggested(page, GLADIUS), edit).toBe("new");
    await page.evaluate(() => undo());
    expect(await suggested(page, ARROW)).toBe("swap");
  }
  // The pilot's own widget in colors of its own: Replace would paint it in the ship's.
  await page.evaluate(() => { profile.widgets.find(w => w.id === "pe").accent = "#ff00aa"; rebuildAll(); saveStep(); });
  expect(await suggested(page, ARROW)).toBe("new");
});

test("a ship layout saved before this was kept: Replace while its widgets are where it put them, New Profile once moved", async ({ app, page }) => {
  await open(app, HOSAS());
  await place(page, GLADIUS, { where: "mine" });
  await page.evaluate(() => { delete activeLayout().made; saveStep(); });
  expect(await suggested(page, ARROW)).toBe("swap");
  await page.evaluate(() => { lookRoles(profile.widgets).strafe.x += 40; rebuildAll(); saveStep(); });
  expect(await suggested(page, ARROW)).toBe("new");
});

for (const where of ["mine", "here", "swap", "replace"]) test(`Undo after ${where} puts everything back`, async ({ app, page }) => {
  await open(app, [...HOSAS(), pedals()]);
  if (where === "swap" || where === "replace") await place(page, GLADIUS, { where: "mine" });
  const snap = () => page.evaluate(() => JSON.parse(snapOf())), was = await snap();
  await place(page, where === "swap" ? ARROW : GLADIUS, { where, look: "minimal" });
  expect((await state(page)).look).toBe("minimal");
  await page.evaluate(() => undo());
  const now = await snap(), same = s => ({ widgets: s.widgets, preset: s.layouts.list[0].preset, name: s.layouts.list[0].name, zones: s.settings.zones, accent: s.settings.accent, names: s.settings.groupNames, values: s.settings.showValues });
  expect(same(now)).toEqual(same(was));
});

test("every ship layout is still that ship's, unchanged, after a reload", async ({ app, page }) => {
  await open(app, HOSAS());
  const lost = await page.evaluate(() => {
    const start = JSON.stringify(profile), out = [];
    for (const t of ALL_SHIP_TEMPLATES) {
      Object.assign(profile, normalize(JSON.parse(start))); rebuildAll(); placeShip(t, "panel", "mine");
      Object.assign(profile, normalize(JSON.parse(JSON.stringify(profile)))); rebuildAll();
      if (shipOf(activeLayout()) !== t || !setupUntouched()) out.push(t.id);
    }
    return out;
  });
  expect(lost).toEqual([]);
});

// The Ships window says it: "A ship you pick here shows until you sit in another."
test("a ship picked by hand stays when the editor closes, though Ship Detection held a switch back meanwhile", async ({ app, page }) => {
  await page.routeWebSocket(/^ws:\/\/localhost:2943\/?$/, s => {
    s.onMessage(() => {}); s.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "2.1.2" })); s.send(JSON.stringify({ t: "status", s: "connected" }));
    s.send(JSON.stringify({ t: "seat", state: "seated", role: "pilot", cls: "ORIG_M80", name: "M80", maker: "Origin Jumpworks", vtype: "spaceship" }));
  });
  await app.open({ profile: save(HOSAS()), devices: [h.DEV.virpil()], query: "?edit", storage: { "joi.shipDetect": JSON.stringify({ on: true, agreed: true, mode: "auto" }) } });
  await expect(page.locator("#ship-offer")).toBeVisible();
  await place(page, GLADIUS, { where: "mine" });
  await expect(page.locator("#ship-offer")).toBeHidden();
  await page.evaluate(() => setEditing(false)); await page.waitForTimeout(2500);
  expect(await page.evaluate(() => [activeLayout().preset, profile.layouts.list.length])).toEqual([GLADIUS, 1]);
});

// Yaw, roll or throttle on pedals, or strafe on two devices: the pilot's controls still fill the ship's own row. A stick
// widget reads one device, so its spot holds one bar for each job, in the stick's frame.
test.describe("jobs on pedals and on two devices", () => {
  const PED = "T-Rudder (Vendor: 231d Product: 011f)", bar = (id, label, a, o = {}) => bound({ id, type: "axis", label, axes: { a }, ...o });
  const feet = (axisNames, o = {}) => pedals({ match: PED, axisNames, axes: { r: 0 }, inv: { r: true }, ...o }), toes = { axes: { r: 0, bl: 1, br: 2 } };
  const CASES = {
    "yaw on pedals": { ws: [strafe(), bar("pi", "Pitch", 7, { orient: "v" }), roll(), throttle(), feet("yaw")], spots: { strafe: [0, 1], roll: [3], thr: [2], pitch: [7], yaw: [0] }, extras: [] },
    "yaw on pedals with toe brakes": { ws: [strafe(), bar("pi", "Pitch", 7, { orient: "v" }), roll(), throttle(), feet("yaw", toes)], spots: { strafe: [0, 1], roll: [3], thr: [2], pitch: [7] }, extras: ["pe"] },
    "roll on pedals": { ws: [strafe(), flight(), throttle(), feet("roll")], spots: { ...ALL, roll: [0] }, extras: [] },
    "roll on pedals with toe brakes": { ws: [strafe(), flight(), throttle(), feet("roll", toes)], spots: { strafe: [0, 1], flight: [6, 7], thr: [2] }, extras: ["pe"] },
    "throttle on pedals": { ws: [strafe(), flight(), roll(), feet("fwd")], spots: { ...ALL, thr: [0] }, extras: [] },
    "strafe on two devices": { ws: [bar("sx", "Strafe", 0, { orient: "h" }), bar("sy", "Up / Down", 1, { orient: "v", match: PED }), flight(), roll(), throttle()], spots: { flight: [6, 7], roll: [3], thr: [2], lr: [0], updown: [1] }, extras: [] }
  };
  const read = page => page.evaluate(() => { const r = lookRoles(profile.widgets), mine = LOOK_SPOTS.filter(k => r[k]); return { spots: Object.fromEntries(mine.map(k => [k, Object.values(r[k].axes)])), extras: profile.widgets.filter(w => !mine.some(k => r[k] === w)).map(w => w.id), unbound: profile.widgets.filter(isUnbound).length }; });

  for (const [name, c] of Object.entries(CASES)) test(`${name}: every job in its spot, kept through a look switch, the next ship and a reload`, async ({ app, page }) => {
    await open(app, c.ws);
    const want = { spots: c.spots, extras: c.extras, unbound: 0 };
    await place(page, GLADIUS, { where: "mine" });
    expect(await read(page)).toEqual(want);
    if (/^(roll|throttle) on pedals$/.test(name)) expect(await page.evaluate(k => { const w = lookRoles(profile.widgets)[k]; return [w.type, w.inv, w.center]; }, name.startsWith("roll") ? "roll" : "thr")).toEqual(["axis", { a: true }, { a: 0.1 }]);
    expect(await page.evaluate(() => setupUntouched())).toBe(true);
    for (const look of ["proj", "minimal", "panel"]) {
      await page.evaluate(() => { setSelection([]); document.activeElement.blur(); });
      await page.click(`[data-look-set="${look}"]`);
      await expect(page.locator("#confirm"), `${look}: nothing was moved by the pilot, so nothing is asked`).not.toHaveClass(/open/);
      expect(await read(page), look).toEqual(want);
    }
    await place(page, ARROW, { where: "swap" });
    expect(await read(page)).toEqual(want);
    await app.flushSave(); await app.reload("?edit");
    expect(await read(page)).toEqual(want);
    expect(await page.evaluate(() => setupUntouched())).toBe(true);
  });

  // Their percent hangs below their bar, and on 38 ships at 1080p the bottom of the screen cut it (known limit of 3.3.0). valueIn and
  // bgFit are what setup by hand gives them.
  test("pedals with toe brakes, set up by hand: their percent is wholly on the screen, on every ship, look and Field of View", async ({ app, page }) => {
    await open(app, [strafe(), flight(), roll(), throttle(), feet("yaw", { ...toes, valueIn: true, showValues: true, bgFit: "input", showTitle: false, showAxisLabels: false, dims: { rw: 172, rh: 12, cd: 40 } })]);
    const got = await page.evaluate(() => {
      closeWelcome(); const cut = [], ws = JSON.stringify(profile.widgets); let seen = 0, hung = 0;
      const look1 = at => { const e = runtime.pe.root, v = [...e.querySelectorAll(".val")].map(x => x.getBoundingClientRect()).filter(q => q.height); seen += v.length > 0; hung += v.some(q => q.bottom > e.getBoundingClientRect().bottom + 1); for (const q of v) if (q.bottom > innerHeight) cut.push(`${at}: ${Math.round(q.bottom - innerHeight)} px`); };
      for (const look of LOOK_IDS) for (const pr of SHIP_TEMPLATES) {
        profile.widgets = JSON.parse(ws); Object.assign(activeLayout(), { preset: null, look: null }); delete profile.settings.viewFov; rebuildAll(); placeShip(pr, look, "mine"); look1(`${pr.name} ${look}`);
        if (look === "panel") { profile.settings.viewFov = fovStored(85); viewChanged(); look1(`${pr.name} ${look} FOV 85`); }
      }
      return { cut, seen, hung, n: SHIP_TEMPLATES.length };
    });
    expect(got.cut).toEqual([]); expect([got.seen, got.hung], "the percent shows, below the bar, every time").toEqual([got.n * 4, got.n * 4]);
  });

  test("on every ship and look the bars stay in the stick's frame, with their values, and the row stays as wide", { tag: "@full" }, async ({ app, page }) => {
    test.setTimeout(120_000);
    await app.open({ profile: save([], { settings: { scaleMode: "manual", scale: 1 } }), query: "?edit" });
    const bad = await page.evaluate(cases => {
      closeWelcome(); const out = [], box = w => { const b = boxOf(w), f = runtime[w.id].root.querySelector(".wframe"); if (!f || w.type !== "stick") return b; const m = frameOutset(w.frame, b.w, b.h); return { x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m }; };
      const lay = (pr, look, ws) => { profile.widgets = JSON.parse(JSON.stringify(ws)).map(w => ({ ...newWidgetBase(), ...w })); const e = activeLayout(); e.preset = ""; delete e.made; rebuildAll(); placeShip(pr, look, "mine"); return lookRoles(profile.widgets); };
      const full = [["strafe", "stick", "Strafe", { x: 0, y: 1 }], ["flight", "stick", "Pitch / Yaw", { x: 6, y: 7 }], ["", "axis", "Roll", { a: 3 }, "c"], ["", "axis", "Throttle", { a: 2 }, "h"]].map(([axisNames, type, label, axes, orient], i) => ({ id: "f" + i, type, label, axes, inv: {}, match: "x", nth: 0, x: 9, y: 9, ...(axisNames ? { axisNames } : { orient }) }));
      for (const pr of SHIP_TEMPLATES) for (const look of LOOK_IDS) {
        const F = lay(pr, look, full), at = { strafe: box(F.strafe), flight: box(F.flight) };
        for (const [name, ws] of cases) {
          const r = lay(pr, look, ws), tag = `${pr.name} ${look} ${name}`;
          for (const [s, js] of [["strafe", ["lr", "updown"]], ["flight", ["yaw", "pitch"]]]) {
            const ps = js.map(j => r[j]).filter(Boolean); if (!ps.length) continue;
            const u = unionBox(ps), a = at[s]; if (["x", "y", "w", "h"].some(k => Math.abs(u[k] - a[k]) > 2)) out.push(`${tag}: ${JSON.stringify(u)} is not the stick's ${JSON.stringify(a)}`);
            if (ps.length === 2 && boxesHit(boxOf(ps[0]), boxOf(ps[1]))) out.push(tag + ": the bars overlap");
            for (const w of ps) { const R = runtime[w.id].root.getBoundingClientRect(); for (const e of runtime[w.id].root.querySelectorAll("canvas, .val")) { const q = e.getBoundingClientRect(); if (q.left < R.left - 1 || q.right > R.right + 1 || q.top < R.top - 1 || q.bottom > R.bottom + 1) out.push(`${tag}: ${w.label} ${e.className} sticks out`); } }
          }
        }
      }
      return out;
    }, Object.entries(CASES).filter(([n]) => /yaw|strafe/.test(n)).map(([n, c]) => [n, c.ws]));
    expect(bad.slice(0, 12)).toEqual([]);
  });

  test("yaw moved to the pedals on a placed ship: both bars take the stick's spot, in the pilot's color, and Undo gives the stick back", async ({ app, page }) => {
    await app.open({ profile: save(HOSAS()), devices: [h.DEV.virpil(), { id: PED, axes: [0, 0, 0], buttons: 2 }], query: "?edit" });
    await place(page, GLADIUS, { where: "mine" });
    const was = await page.evaluate(() => { const w = lookRoles(profile.widgets).flight; w.accent = "#ff00aa"; rebuildAll(); saveStep(); setSelection([w.id]); return boxOf(w); });
    await page.click("#panel .bind-row button");
    await app.play(h.throwAxis(1, 5, 0, 0, 1), 20);
    await page.locator("#wiz-body button", { hasText: "It's on Another Device" }).click();
    await app.play(h.throwAxis(0, 5, 7, 0, -1), 20);
    await expect(page.locator("#wizard")).not.toHaveClass(/open/);
    const got = await page.evaluate(() => { const r = lookRoles(profile.widgets); return { u: unionBox([r.yaw, r.pitch]), c: [r.yaw.accent, r.pitch.accent], g: new Set(profile.widgets.map(w => w.group)).size, yaw: r.yaw.match }; });
    expect(Math.abs(got.u.x - was.x) + Math.abs(got.u.y - was.y)).toBeLessThanOrEqual(6);
    expect(got).toMatchObject({ c: ["#ff00aa", "#ff00aa"], g: 1, yaw: PED });
    await page.evaluate(() => undo());
    expect(await page.evaluate(() => lookRoles(profile.widgets).flight.type)).toBe("stick");
  });
});
