// Quantum Travel (AdobeWan, 2026-12-27: "a kind of 'lightspeed' indicator that replaces the sticks while in Quantum"). The trip
// comes from the game's telemetry; Link is simulated here and the page's clock is stepped: not verified on hardware.
const { test, expect } = require("./fixtures/app");

const W = (id, x, o) => ({ id, x, y: 900, axes: {}, inv: {}, ...o });
const STICKS = [W("l", 780, { type: "stick", label: "Strafe", axisNames: "strafe", push: { x: ["KeyA", "KeyD"], y: ["ControlLeft", "Space"] } }), W("r", 1000, { type: "stick", label: "Pitch / Yaw", axisNames: "flight", push: { x: ["KeyQ", "KeyE"], y: ["KeyS", "KeyW"] } })];
const V = (on = true, widgets = STICKS) => ({ ver: 3, savedAt: 1, settings: { background: "solid", ...(on === null ? {} : { quantumTravel: on }) }, widgets });
const detect = { "joi.shipDetect": JSON.stringify({ on: true, agreed: true, mode: "custom", custom: { pilot: "none", nolayout: "keep", foot: "hide", crew: "show", menu: "show" } }) };
async function link(page, first = { s: "" }) {
  const l = { asked: [] }, full = m => ({ t: "quantum", cal: 0, eta: null, kind: "marker", ...m });
  await page.routeWebSocket(/^ws:\/\/localhost:2943\/?$/, ws => {
    l.raw = m => ws.send(JSON.stringify(m)); l.close = () => ws.close(); l.say = m => l.raw(full(m));
    ws.onMessage(t => { const m = JSON.parse(t); if (m.t === "quantum") { l.asked.push(m.on); if (m.on) l.say(first); } });
    l.raw({ t: "hello", v: 1, app: "Stay On Target Link", ver: "3.1.0" }); l.raw({ t: "status", s: "connected" });
  });
  return l;
}
// Opens the overlay with its clock stopped; go(ms) steps it.
async function open(app, page, o) {
  await app.open({ storage: detect, ...o }); await expect.poll(() => page.evaluate(() => link.status)).toBe("connected");
  await page.clock.install(); await page.clock.pauseAt(new Date(Date.now() + 5000));
}
const go = async (page, ms) => { await page.evaluate(() => 0); await page.waitForTimeout(30); await page.clock.runFor(ms); };
const now = page => page.evaluate(() => {
  const s = $("#stage"), c = document.querySelector("#quantum"); let lit = 0;
  if (c) { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) lit++; }
  return { phase: quantum.phase, cal: +quantum.cal.toFixed(2), lit, drawn: lit > 0, widgets: getComputedStyle(s).visibility === "visible" && +getComputedStyle(s).opacity > 0.5 };
});
// After a trip nothing runs and nothing is left.
const clean = page => page.evaluate(() => ({ phase: quantum.phase, runs: !!(quantum.raf || quantum.timer || quantum.demo), canvas: !!document.querySelector("#quantum"), moved: document.body.classList.contains("quantum-moves"), op: $("#stage").style.opacity + $("#stage").style.visibility, at: [$("#stage").getBoundingClientRect()].every(r => !r.x && !r.y && Math.abs(r.width - innerWidth) < 1), bare: quantum.bare || quantum.away }));
const CLEAN = { phase: "rest", runs: false, canvas: false, moved: false, op: "", at: true, bare: false };

test("switched off, Link isn't asked and nothing is drawn; a layout saved before it has it on", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V(false) });
  l.say({ s: "travel", eta: 60, kind: "world" }); await go(page, 500);
  expect(l.asked).toEqual([]); expect(await clean(page)).toEqual(CLEAN);
  await page.evaluate(() => { delete profile.settings.quantumTravel; rebuildAll(); }); await expect.poll(() => l.asked, "saved before the switch existed").toEqual([true]);
  await page.evaluate(() => { profile.settings.quantumTravel = false; rebuildAll(); }); await expect.poll(() => l.asked).toEqual([true, false]);
});

test("lining up: the outline follows calibration both ways, and goes when the pilot calls it off", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() });
  l.say({ s: "align", cal: 0.3 }); await go(page, 1500); const a = await now(page);
  expect(a).toMatchObject({ phase: "align", cal: 0.3, drawn: true, widgets: true });
  l.say({ s: "align", cal: 0.8 }); await go(page, 1500); const b = await now(page);
  expect(b.cal).toBe(0.8); expect(b.lit).toBeGreaterThan(a.lit);
  l.say({ s: "align", cal: 0.5 }); await go(page, 1500); const c = await now(page);
  expect(c.cal, "the nose drifted off").toBe(0.5); expect(c.lit).toBeLessThan(b.lit);
  l.say({ s: "" }); await go(page, 700); expect(await clean(page)).toEqual(CLEAN);
});

test("a whole trip: the tunnel takes the widgets' place, counts down and gives them back as they were", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() });
  const boxes = () => page.evaluate(() => JSON.stringify([profile.widgets.map(boxOf), profile.widgets.map(w => { const r = runtime[w.id].root.getBoundingClientRect(); return [r.x, r.y, r.width]; })])), was = await boxes();
  await page.evaluate(() => { window.said = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { if (this.canvas.id === "quantum") said.push(t); return f.call(this, t, ...a); }; });
  const said = () => page.evaluate(() => { const t = said.slice(-4).join(""); said.length = 0; return t; });
  l.say({ s: "align", cal: 1, kind: "station" }); await go(page, 900);
  l.say({ s: "travel", cal: 1, eta: 75, kind: "station" }); await go(page, 200);
  expect(await page.evaluate(() => quantum.bare), "the dots left the sticks").toBe(true);
  await go(page, 1900); expect(await now(page)).toMatchObject({ phase: "travel", drawn: true, widgets: false }); expect(await said()).toBe("1:13");
  l.say({ s: "travel", cal: 1, eta: 9, kind: "station" }); await go(page, 1100); expect(await said()).toBe("0:08");
  expect(await page.evaluate(() => quantum.stopAt)).toBe(null);
  await go(page, 7000); expect(await page.evaluate(() => quantum.stopAt && quantum.kind), "the destination grows as the clock runs out").toBe("station");
  l.say({ s: "" }); await go(page, 2500); expect(await clean(page)).toEqual(CLEAN);
  await expect.poll(async () => (await now(page)).widgets).toBe(true); expect(await boxes()).toBe(was);   // the 200 ms fade back runs on the real clock, not the one go() steps
});

// The fade is the same in every frame, so working it out again for each was a quarter of the tunnel's cost.
test("the tunnel's edges fade out, and the fade is made once, not in every frame", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() });
  l.say({ s: "travel", eta: 60 }); await go(page, 3000);
  const got = await page.evaluate(() => {
    const b = document.querySelector("#quantum")._tunnel, n = b.width, d = b.getContext("2d").getImageData(0, 0, n, n).data, at = (x, y) => d[(Math.floor(y * n) * n + Math.floor(x * n)) * 4 + 3];
    const add = CanvasGradient.prototype.addColorStop; window.fades = 0; CanvasGradient.prototype.addColorStop = function (p, c) { if (c === "rgba(0,0,0,0.62)") window.fades++; return add.call(this, p, c); };
    return { middle: at(0.5, 0.5), sides: [at(0.01, 0.5), at(0.99, 0.5), at(0.5, 0.01), at(0.5, 0.99)], pos: quantum.pos };
  });
  expect(got.middle).toBeGreaterThan(100); for (const a of got.sides) expect(a).toBeLessThan(12);
  await go(page, 1000);
  expect(await page.evaluate(() => quantum.pos), "it kept flying").toBeGreaterThan(got.pos); expect(await page.evaluate(() => window.fades)).toBe(0);
});
test("the game still says traveling after the arrival: the sticks stay", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() });
  l.say({ s: "travel", cal: 1, eta: 4, kind: "world" }); await go(page, 7000); expect(await clean(page)).toEqual(CLEAN);
  l.say({ s: "travel", cal: 1, eta: 0, kind: "world" }); await go(page, 500); expect(await clean(page)).toEqual(CLEAN);
  l.say({ s: "" }); l.say({ s: "travel", cal: 1, eta: 40, kind: "world" }); await go(page, 2000); expect((await now(page)).widgets, "the next trip plays").toBe(false);
});

test("a trip cut short or a lost Link gives the sticks back", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() });
  l.say({ s: "travel", cal: 1, eta: 60 }); await go(page, 2500); l.say({ s: "travel", cal: 1, eta: null }); await go(page, 200);
  expect(await page.evaluate(() => [quantum.stopAt, quantum.exitAt > 0]), "no arrival to show").toEqual([null, true]); await go(page, 800); expect(await clean(page)).toEqual(CLEAN);
  l.say({ s: "" }); l.say({ s: "travel", cal: 1, eta: 60 }); await go(page, 2500); expect((await now(page)).widgets).toBe(false);
  l.raw({ t: "status", s: "waiting" }); await expect.poll(() => clean(page)).toEqual(CLEAN);
  l.raw({ t: "status", s: "connected" }); l.say({ s: "travel", cal: 1, eta: 60 }); await go(page, 200); expect((await now(page)).widgets, "the game came back mid-trip: straight to the tunnel").toBe(false);
  l.close(); await expect.poll(() => clean(page)).toEqual(CLEAN);
});

test("opened mid-trip it shows the tunnel at once; the editor and a hidden overlay show none", async ({ app, page }) => {
  await link(page, { s: "travel", cal: 1, eta: 90, kind: "world" }); await open(app, page, { profile: V() });
  await go(page, 100); expect(await now(page)).toMatchObject({ phase: "travel", drawn: true, widgets: false });
  await page.evaluate(() => setEditing(true)); await go(page, 100); expect(await clean(page)).toEqual(CLEAN);
  await page.evaluate(() => setEditing(false)); await go(page, 100); expect((await now(page)).widgets).toBe(false);
  await page.evaluate(() => linkSetHidden(true)); await go(page, 300); expect(await clean(page)).toEqual(CLEAN);
  await page.evaluate(() => linkSetHidden(false)); await go(page, 300); expect((await now(page)).widgets).toBe(false);
});

test("one stick, no stick, no widgets and odd messages", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V(true, [STICKS[0]]) });
  const key = W("k", 900, { type: "button", label: "W", key: "KeyW", shape: "keycap" });
  for (const ws of [[STICKS[0]], [key], []]) {
    await page.evaluate(ws => { profile.widgets = JSON.parse(ws); rebuildAll(); }, JSON.stringify(ws));
    l.say({ s: "align", cal: 0.6 }); await go(page, 500); expect((await now(page)).drawn).toBe(true);
    l.say({ s: "travel", cal: 1, eta: 60, kind: "rocks" }); await go(page, 300); await go(page, 2000); expect((await now(page)).drawn).toBe(true);
    l.say({ s: "" }); await go(page, 2000); expect(await clean(page)).toEqual(CLEAN);
  }
  for (const m of [{ s: "warp" }, { s: 7, cal: "x" }, { s: {}, kind: [] }]) l.say(m);
  await go(page, 100); expect(await clean(page)).toEqual(CLEAN);
  l.say({ s: "align", cal: 1e9, eta: -4, kind: "constructor" }); await go(page, 1500); expect(await page.evaluate(() => [quantum.cal, quantum.src.eta, quantum.src.kind])).toEqual([1, null, "marker"]);
});

test("reduced motion: the outline and a still tunnel with the time, nothing flies", async ({ app, page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const l = await link(page); await open(app, page, { profile: V() });
  l.say({ s: "align", cal: 0.5 }); await go(page, 600); expect(await now(page)).toMatchObject({ cal: 0.5, drawn: true, widgets: true });
  l.say({ s: "travel", cal: 1, eta: 60 }); await go(page, 600); const pos = await page.evaluate(() => quantum.pos); await go(page, 1000);
  expect(await now(page)).toMatchObject({ drawn: true, widgets: false }); expect(await page.evaluate(() => quantum.pos)).toBe(pos);
  l.say({ s: "" }); await go(page, 1000); expect(await clean(page)).toEqual(CLEAN);
});

test("every ship layout: its maker's own style, on the screen and off the crosshair, and no larger to draw in 4K", async ({ app, page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 }); await app.open({ profile: V() });
  const bad = await page.evaluate(() => { const out = [], ids = Object.keys(quantumArt.M);
    for (const look of ["panel", "minimal"]) for (const t of ALL_SHIP_TEMPLATES.filter(t => t.ship)) {
      profile.layouts.list = profile.layouts.list.filter(e => e.id === profile.layouts.active); placeShip(t, look, "new");
      const g = quantumGeo(), r = g.z * 0.36, x = Math.abs(g.x - 960), y = Math.abs(g.y - 540);
      if (!ids.includes(g.id) || g.x < r || g.y < r || g.x + r > 1920 || g.y + r > 1080 || x < r + 64 && y < r + 52) out.push([look, t.id, g.id, g.x, g.y, g.z].join(" "));
    } return out; });
  expect(bad).toEqual([]);
  await page.setViewportSize({ width: 3840, height: 2160 }); await app.frames(3);
  const px = await page.evaluate(() => { quantum.geo = quantumGeo(); quantumCanvas(0.5, false); const r = [quantum.geo.z, quantum.el.width]; quantumReset(); return r; });
  expect(px[0]).toBeGreaterThan(400); expect(px[1]).toBeLessThanOrEqual(640);
});

// AdobeWan, 2026-12-31, on the Golem OX: "for ships that sit against the bottom edge, the quantum spooling ring is off center ...
// can we move the widgets up on the affected layouts?" The row's own middle is measured on its grids, as drawn.
const row = page => page.evaluate(() => { const r = profile.widgets.filter(w => w.type === "stick").map(w => runtime[w.id].canvas.getBoundingClientRect()), g = quantum.geo;
  const y = (Math.min(...r.map(b => b.top)) + Math.max(...r.map(b => b.bottom))) / 2; return { y, off: g ? y - g.y : null, saved: JSON.stringify(profile.widgets) }; });
test("a row at the bottom edge rises to the middle of its outline while the drive spools, and goes back", async ({ app, page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 }); const l = await link(page); await open(app, page, { profile: V() });
  await page.evaluate(() => { placeShip(ALL_SHIP_TEMPLATES.find(t => /Golem OX/.test(t.name)) || ALL_SHIP_TEMPLATES.find(t => /Golem/.test(t.name)), "panel", "new"); });
  const was = await row(page);
  l.say({ s: "align", cal: 0.5 }); await go(page, 200); const half = await row(page); expect(half.y, "it glides").toBeLessThan(was.y); expect(half.off).toBeGreaterThan(3);
  await go(page, 1300); const up = await row(page); expect(Math.abs(up.off)).toBeLessThan(1); expect(was.y - up.y).toBeGreaterThan(30); expect(up.saved, "the layout itself stays").toBe(was.saved);
  l.say({ s: "" }); await go(page, 1200); expect(await row(page), "called off").toEqual(was); expect(await clean(page)).toEqual(CLEAN);
  l.say({ s: "align", cal: 1 }); await go(page, 1500); l.say({ s: "travel", cal: 1, eta: 60 }); await go(page, 3000); expect(await now(page)).toMatchObject({ phase: "travel", widgets: false });
  l.say({ s: "" }); await go(page, 1500); expect(await row(page), "after the jump").toEqual(was); expect(await clean(page)).toEqual(CLEAN);
});

test("a row moved to the edge by hand rises too, and a widget at the top of the screen stays where it is", async ({ app, page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 }); const l = await link(page);
  await open(app, page, { profile: V(true, [...STICKS.map(w => ({ ...w, y: 960 })), W("n", 900, { type: "label", y: 4, label: "Top" })]) });
  const top = () => page.evaluate(() => runtime.n.root.getBoundingClientRect().top), at = await top();
  l.say({ s: "align", cal: 0.5 }); await go(page, 1500); const up = await row(page); expect(Math.abs(up.off)).toBeLessThan(1); expect(up.y).toBeLessThan(970); expect(await top()).toBe(at);
});

test("every ship at the edge: the lifted row is in the middle of its outline, on the screen and clear of the crosshair", async ({ app, page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 }); await app.open({ profile: V() });
  const got = await page.evaluate(() => { const bad = []; let n = 0;
    for (const look of ["panel", "projection", "minimal"]) for (const t of ALL_SHIP_TEMPLATES.filter(t => t.ship)) {
      profile.layouts.list = profile.layouts.list.filter(e => e.id === profile.layouts.active); placeShip(t, look, "new");
      const box = () => profile.widgets.map(w => { const r = runtime[w.id].root.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }), was = JSON.stringify(box());
      const g = quantum.geo = quantumGeo(); quantumLift(1); if (g.lift[1]) n++;
      const c = g.sticks.map(s => runtime[s.w.id].canvas.getBoundingClientRect()), y = (Math.min(...c.map(b => b.top)) + Math.max(...c.map(b => b.bottom))) / 2;
      if (g.lift[1] && (Math.abs(y - g.y) > 1 || box().some(([a, b, c, d]) => a < 0 || b < 0 || c > 1920 || d > 1080 || a < 1020 && c > 900 && b < 600 && d > 480))) bad.push([look, t.id, y, g.y].join(" "));
      quantumLift(0); if (JSON.stringify(box()) !== was) bad.push([look, t.id, "not back"].join(" "));
    } quantumReset(); return { n, bad }; });
  expect(got.bad).toEqual([]); expect(got.n).toBeGreaterThan(100);
});

test("a new setup has Quantum Travel on, with its switch on You're Set, and the pilot's Off holds", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  expect(await page.evaluate(() => profile.settings.quantumTravel)).toBeUndefined();
  await app.pickInputs("wasd-mouse");
  await page.click("#wiz-body .actions .primary");
  await page.click("#ships [data-setup=hand]"); await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]'); await page.click("#ships [data-ships=next]");
  await expect(page.locator("#wiz-title")).toHaveText("You're Set");
  const tile = name => page.locator("#wizard").getByRole("group", { name: "Quantum Travel" }).getByRole("button", { name, exact: true });
  await expect(tile("On")).toHaveAttribute("aria-pressed", "true");
  await tile("Off").click(); await expect.poll(async () => (await app.profile()).settings.quantumTravel).toBe(false);
  await page.click("#wiz-body .actions .primary");
  expect(await page.evaluate(() => { newLayout("Second"); addPreset("hosas"); closeWizard(); return profile.settings.quantumTravel; })).toBe(false);
});

test("the switch in the Theme window is kept and shared, and Preview a Jump plays over the layout and leaves it as it was", async ({ app, page }) => {
  await app.open({ profile: V(null) }); await page.evaluate(() => { setEditing(true); toggleThemeWin(true); });
  const row = page.locator("#theme-win .boost-row", { hasText: "Quantum Travel" });
  await expect(row.getByRole("button", { name: "Off", exact: true })).toHaveAttribute("aria-pressed", "false");
  await row.getByRole("button", { name: "Off", exact: true }).click(); await expect.poll(async () => (await app.profile()).settings.quantumTravel).toBe(false);
  await row.getByRole("button", { name: "On", exact: true }).click(); await expect.poll(async () => (await app.profile()).settings.quantumTravel).toBe(true);
  expect(await page.evaluate(() => SHARED_SETTINGS.includes("quantumTravel"))).toBe(true);
  const was = await page.evaluate(() => JSON.stringify(profile.widgets));
  await row.getByRole("button", { name: "Preview a Jump" }).click(); await expect.poll(() => page.evaluate(() => quantum.phase)).toBe("align");
  await expect.poll(() => page.evaluate(() => quantum.away), { timeout: 15_000 }).toBe(true);
  await page.evaluate(() => setEditing(false)); await expect.poll(() => clean(page)).toEqual(CLEAN);
  expect(await page.evaluate(() => JSON.stringify(profile.widgets))).toBe(was);
});

// AdobeWan, 2026-12-29: "I was on Origin, changed to Gatac, and the 'portal' visual did not update".
test("a maker's theme picked by hand changes the portal, in the middle of a trip too, whatever ship the layout or the seat has", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() });
  const pick = t => page.evaluate(t => { setEditing(true); applyThemeTo(MFG_THEMES.find(m => m.id === t), [], true); setEditing(false); }, t), portal = () => page.evaluate(() => quantum.geo && quantum.geo.id);
  await page.evaluate(() => { placeShip(ALL_SHIP_TEMPLATES.find(t => t.id === "ship-origin-m80"), "panel", "new"); setEditing(false); });
  l.raw({ t: "seat", state: "seated", role: "pilot", cls: "ORIG_M80", name: "M80", maker: "Origin Jumpworks", vtype: "spaceship" });
  l.say({ s: "travel", eta: 60, kind: "world" }); await go(page, 500); expect(await portal()).toBe("origin");
  for (const t of ["gatac", "drake", "origin"]) { await pick(t); l.say({ s: "travel", eta: 50, kind: "world" }); await go(page, 500); expect(await portal(), t).toBe(t); }
  expect(await page.evaluate(() => { delete activeLayout().preset; applyThemeTo(MFG_THEMES.find(m => m.id === "gatac"), [], true); return quantumMaker(); }), "no ship layout, still in the M80").toBe("gatac");
});

test("every maker's colors are Verseglass tokens; the glow and the timings too", async ({ app, page }) => {
  await app.open({ profile: V(null) });
  const off = await page.evaluate(() => Object.keys(quantumArt.M).flatMap(id => {
    const t = MFG_THEMES.find(o => o.id === id), b = VGF.makers[id], m = quantumArt.style(id, "#ffffff");
    const set = [...Object.values(t.colors), t.border, b.color, b.ink, b.accent2, b.glass && b.glass.color].filter(Boolean);
    if (m.hot !== MFG_GLOW[id].hot || m.fill[1] !== MFG_GLOW[id].glass) return [id + " glow"];
    return ["line", "ink", "dark"].map(k => [k, m[k]]).concat([["fill", m.fill[0]]]).filter(([, v]) => !set.includes(v)).map(e => [id, ...e].join(" "));
  }));
  expect(off).toEqual([]);
  // Written as names, so a color changed in Verseglass changes here too.
  const src = await page.evaluate(() => Object.values(quantumArt.M).flatMap(m => [m.line, m.ink, m.fill]).filter(v => /^#/.test(v || "")));
  expect(src).toEqual([]);
  expect(await page.evaluate(() => [QT.OPEN, QT.DUR, QT.JUMP, QT.SLOW, QT.HOLD, QT.BACK])).toEqual([0.46, 0.75, 1.5, 1.5, 0.18, 0.75]);
});
