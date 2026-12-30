// Boost Glow (AdobeWan, 2026-12-27: "make it work on the 'active' part of all widgets and glow . Have a subtle 'pulse' effect
// in the direction of the input so it looks like energy ... give them the option to toggle this ... active by default").
// The boost state comes from the game's telemetry; Link is simulated here: not verified on hardware.
const { test, expect } = require("./fixtures/app");

const PED = { id: "Pedals (Vendor: 231d Product: 011f)", axes: [0, -1, -1], buttons: 0 };
const W = (id, o, i) => ({ id, x: 100 + i * 150, y: 400, axes: {}, inv: {}, ...o }), FB = { a: ["KeyS", "KeyW"] };
const V = (glow = true) => ({ ver: 3, savedAt: 1, settings: { background: "solid", ...(glow === undefined ? {} : { boostGlow: glow }) }, widgets: [
  W("stick", { type: "stick", label: "Strafe", push: { x: ["KeyA", "KeyD"], y: ["ControlLeft", "Space"] } }, 0), W("bar", { type: "axis", label: "Throttle", orient: "h", push: FB }, 1), W("up", { type: "axis", label: "Up", push: FB }, 2),
  W("ped", { type: "pedals", label: "Pedals", match: PED.id, axes: { r: 0, bl: 1, br: 2 } }, 3), W("dial", { type: "axis", label: "Dial", orient: "c", push: FB }, 4), W("arc", { type: "axis", label: "Arc", orient: "c", arc: "half", push: FB }, 5),
  W("cap", { type: "button", label: "W", key: "KeyW", shape: "keycap", job: "Throttle Forward" }, 6), W("fire", { type: "button", label: "F", key: "KeyW", shape: "keycap" }, 7), W("roll", { type: "axis", label: "Roll", push: { a: ["KeyQ", "KeyE"] } }, 8)] });
const ON = ["bar", "up", "dial", "arc", "cap"];   // what W pushes; F has no flight job
const on = { "joi.shipDetect": JSON.stringify({ on: true, agreed: true, mode: "custom", custom: { pilot: "show", foot: "show", gunner: "show", menu: "show" } }) };
async function helper(page) {
  const l = {};
  await page.routeWebSocket(/^ws:\/\/localhost:2943\/?$/, ws => {
    l.send = m => ws.send(JSON.stringify(m)); l.close = () => ws.close();
    ws.onMessage(() => {}); l.send({ t: "hello", v: 1, app: "Stay On Target Link", ver: "3.1.0" }); l.send({ t: "status", s: "connected" });
  });
  l.seat = (boost, state = "seated") => l.send({ t: "seat", state, role: state === "seated" ? "pilot" : "", cls: "", name: "", maker: "", vtype: "", landed: false, ...(boost === undefined ? {} : { boost }) });
  return l;
}
const glows = page => page.evaluate(() => profile.widgets.filter(w => runtime[w.id].fx && getComputedStyle(runtime[w.id].fx).display !== "none").map(w => w.id));
const linked = page => expect.poll(() => page.evaluate(() => link.status)).toBe("connected");

test("while the ship boosts, what is pushed glows on every kind of widget and what rests doesn't; nothing changes size", async ({ app, page }) => {
  const l = await helper(page);
  await app.open({ profile: V(), storage: on }); await linked(page);
  const boxes = () => page.evaluate(() => profile.widgets.map(boxOf)), rest = await boxes();
  l.seat(true); await app.frames(6);
  expect(await glows(page), "hands off").toEqual([]); expect(await page.evaluate(() => boost.timer), "nothing runs at rest").toBe(0);
  await page.keyboard.down("KeyW"); await expect.poll(() => glows(page)).toEqual(ON);
  await page.keyboard.down("KeyA"); await expect.poll(() => glows(page)).toEqual(["stick", ...ON]);
  expect(await boxes()).toEqual(rest);
  // The glow is light laid over the widget: it never brings a backdrop, which would hide the track under it.
  expect(await page.evaluate(() => { profile.widgets.forEach(w => { w.bgFit = "input"; }); rebuildAll(); return new Promise(r => setTimeout(() => r([...new Set([...document.querySelectorAll("#stage .boost-fx")].flatMap(c => { const s = getComputedStyle(c); return [s.backgroundColor, s.backgroundImage]; }))]), 300)); })).toEqual(["rgba(0, 0, 0, 0)", "none"]);
  await page.keyboard.up("KeyA"); await expect.poll(() => glows(page)).toEqual(ON);
  l.seat(false); await expect.poll(() => glows(page)).toEqual([]); await expect.poll(() => page.evaluate(() => boost.timer)).toBe(0);
  l.seat(true); await expect.poll(() => glows(page)).toEqual(ON);
  await page.keyboard.up("KeyW"); await expect.poll(() => glows(page)).toEqual([]); await expect.poll(() => page.evaluate(() => boost.timer)).toBe(0);
});

test("the halo shows outside every control, whichever way it is pushed", async ({ app, page }) => {
  await app.open({ profile: V() });
  // Lit pixels outside the drawn part's own thickness, for each widget and each way.
  const lit = await page.evaluate(() => { const out = {};
    for (const key of ["KeyW", "KeyS"]) for (const w of profile.widgets) { keysDown.clear(); keysDown.add(key); const rt = runtime[w.id]; drawWidget(w, rt, null); const a = rt.act; if (!a || !a.box && boostLength(a) < 3) continue;
      const c = makeCanvas(300, 300), g = c._g; g.translate(80, 80); boostPaint(g, a, "#3080ff", 0.4);
      const d = g.getImageData(0, 0, c.width, c.height).data; let soft = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 20 && d[i] < 200) soft++; out[w.id + key] = soft > 150; }
    return out; });
  expect(Object.keys(lit).length).toBe(9); expect(Object.entries(lit).filter(([, v]) => !v)).toEqual([]);
  await page.evaluate(() => { keysDown.clear(); keysDown.add("KeyW"); wake(true); setBoost(true); }); await expect.poll(() => glows(page)).toContain("cap");
  expect(await page.evaluate(() => getComputedStyle(runtime.cap.root).overflow), "a key doesn't cut its halo off").toBe("visible");
});

test("pedals: the rudder glows when it is pushed, toe brakes alone don't", async ({ app, page }) => {
  await app.open({ profile: V(), devices: [PED] });
  await page.evaluate(() => setBoost(true));
  const push = axes => page.evaluate(axes => window.__fakeGP.set(0, { axes }), axes);
  await push({ 1: 1 }); await app.frames(8); expect(await glows(page)).toEqual([]);
  await push({ 0: 0.6 }); await expect.poll(() => glows(page)).toEqual(["ped"]);
  await push({ 0: 0 }); await expect.poll(() => glows(page)).toEqual([]);
});

test("the pulse runs from rest toward the input, whichever way it is pushed", async ({ app, page }) => {
  await app.open({ profile: V() });
  // Where the added light is, along the way each control is pushed, early and late in one pulse.
  const at = (key, id) => page.evaluate(([key, id]) => {
    keysDown.clear(); keysDown.add(key); const w = profile.widgets.find(o => o.id === id), rt = runtime[id]; drawWidget(w, rt, null);
    const c = makeCanvas(200, 200), g = c._g, a = rt.act;
    const light = phase => { g.clearRect(0, 0, 200, 200); g.save(); g.translate(40, 40); boostPaint(g, a, "#3080ff", phase); g.restore();
      const d = g.getImageData(0, 0, c.width, c.height).data, s = c.width / 200; let x = 0, y = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 90 && d[i + 3] > 200) { const p = i / 4; x += p % c.width / s; y += Math.floor(p / c.width) / s; n++; } return [x / n, y / n]; };
    const p = light(0.35), q = light(0.65); return [q[0] - p[0], q[1] - p[1]].map(v => Math.round(v));
  }, [key, id]);
  expect((await at("KeyW", "bar"))[0]).toBeGreaterThan(4); expect((await at("KeyS", "bar"))[0]).toBeLessThan(-4);
  expect((await at("KeyW", "up"))[1]).toBeLessThan(-4); expect((await at("KeyS", "up"))[1]).toBeGreaterThan(4);
  expect((await at("KeyW", "arc"))[0]).toBeGreaterThan(2); expect((await at("KeyS", "arc"))[0]).toBeLessThan(-2);
});

test("a held input that trembles is lit 30 times a second, and a real move lights every pass", async ({ app, page }) => {
  await app.open({ profile: V(), devices: [PED], query: "?transparent" });
  // Glow draws against widget draws while the rudder moves by `wave` around half.
  const lit = wave => page.evaluate(async wave => {
    const n = { glow: 0, draws: 0 }, b = boostPaint, d = drawWidget; window.boostPaint = (...a) => { n.glow++; return b(...a); }; window.drawWidget = (...a) => { n.draws++; return d(...a); };
    let t = 0; const go = setInterval(() => window.__fakeGP.set(0, { axes: { 0: 0.5 + wave * Math.sin(++t) } }), 8);
    setBoost(true); await new Promise(r => setTimeout(r, 300)); n.glow = n.draws = 0; const at = performance.now(); await new Promise(r => setTimeout(r, 1500)); clearInterval(go);
    window.boostPaint = b; window.drawWidget = d; return { ...n, s: (performance.now() - at) / 1000 };
  }, wave);
  const held = await lit(0.006), moved = await lit(0.4);
  await page.evaluate(() => { profile.settings.lighter = true; }); const lighter = await lit(0.4);
  expect(lighter.glow, "Lighter Drawing: at most 30 a second, moving too").toBeLessThanOrEqual(lighter.s * 31 + 2);
  expect(held.draws, "the tremble is drawn").toBeGreaterThan(held.s * 5); expect(held.glow, "the pulse still runs").toBeGreaterThan(held.s * 5); expect(held.glow).toBeLessThanOrEqual(held.s * 31 + 2);
  expect(moved.glow, "the glow stays on the input").toBeGreaterThanOrEqual(moved.draws * 0.9);
});

test("it goes out in a menu, when the link drops and with a Link that doesn't say; off and a saved layout never glow", async ({ app, page }) => {
  const l = await helper(page);
  await app.open({ profile: V(), storage: on }); await linked(page);
  await page.keyboard.down("KeyW");
  for (const off of [() => l.seat(true, "menu"), () => l.send({ t: "status", s: "waiting" }), () => l.seat(undefined)]) {
    l.send({ t: "status", s: "connected" }); l.seat(true); await expect.poll(() => glows(page)).toEqual(ON);
    off(); await expect.poll(() => glows(page)).toEqual([]);
  }
  // Link quits or crashes mid-boost: nothing says "boost off", so the glow has to go with the connection.
  l.send({ t: "status", s: "connected" }); l.seat(true); await expect.poll(() => glows(page)).toEqual(ON);
  l.close(); await expect.poll(() => glows(page), "Link gone").toEqual([]);
  await expect.poll(() => page.evaluate(() => link.status), { timeout: 15000 }).toBe("connected");
  l.seat(true); await expect.poll(() => glows(page)).toEqual(ON);
  await page.evaluate(() => linkDisconnect()); await expect.poll(() => glows(page), "Ship Detection turned off").toEqual([]);
  await page.evaluate(() => linkConnect()); await expect.poll(() => page.evaluate(() => link.status), { timeout: 15000 }).toBe("connected");
  l.send({ t: "status", s: "connected" }); l.seat(true); await expect.poll(() => glows(page)).toEqual(ON);
  for (const v of [false, undefined]) { await page.evaluate(v => { profile.settings.boostGlow = v; }, v); await expect.poll(() => glows(page)).toEqual([]); }
});

test("a new setup has Boost Glow on, with its switch on You're Set and in the Theme window, one choice for every profile", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  expect(await page.evaluate(() => profile.settings.boostGlow)).toBeUndefined();
  await app.pickInputs("wasd-mouse");
  await page.click("#wiz-body .actions .primary");
  await page.click("#ships [data-setup=hand]"); await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]'); await page.click("#ships [data-ships=next]");
  await expect(page.locator("#wiz-title")).toHaveText("You're Set");
  const tile = (root, name) => page.locator(root).getByRole("group", { name: "Boost Glow" }).getByRole("button", { name, exact: true });
  await expect(tile("#wizard", "On")).toHaveAttribute("aria-pressed", "true");
  await tile("#wizard", "Off").click();
  await expect.poll(async () => (await app.profile()).settings.boostGlow).toBe(false);
  await page.click("#wiz-body .actions .primary");
  await page.evaluate(() => { newLayout("Second"); addPreset("hosas"); closeWizard(); });
  expect(await page.evaluate(() => profile.settings.boostGlow), "the pilot's Off holds in the next setup").toBe(false);
  await page.evaluate(() => setEditing(true)); await page.click("#theme-btn");
  await expect(tile("#theme-win", "Off")).toHaveAttribute("aria-pressed", "true");
  await tile("#theme-win", "On").click();
  expect(await page.evaluate(() => { openLayout(profile.layouts.list.find(e => e.id !== profile.layouts.active).id); return profile.settings.boostGlow; })).toBe(true);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce", contextOptions: { reducedMotion: "reduce" } });
  test("the glow holds still", async ({ app, page }) => {
    await app.open({ profile: V() });
    const same = await page.evaluate(async () => { keysDown.add("KeyW"); wake(true); setBoost(true); await new Promise(r => setTimeout(r, 400)); const a = runtime.bar.fx.toDataURL(); await new Promise(r => setTimeout(r, 300)); return !runtime.bar.fx.hidden && a === runtime.bar.fx.toDataURL(); });
    expect(same).toBe(true);
  });
});

test("the glow and the key names take their colors and fades from Verseglass", async ({ app, page }) => {
  await app.open({ profile: V(), storage: on });
  const r = await page.evaluate(() => {
    const css = [...document.styleSheets].flatMap(s => [...s.cssRules]).filter(x => /\.kn\b/.test(x.selectorText || "")).map(x => x.style.color).filter(Boolean);
    const root = getComputedStyle(document.documentElement), ms = n => parseFloat(root.getPropertyValue(n));
    return { hex: /#[0-9a-f]{3,8}\b/i.test(boostPaint.toString() + boostRow.toString()), css, fades: [BOOST_IN, BOOST_OUT, BOOST_MS, GLOW_SM, GLOW_MD, GLOW_LG], tokens: ["duration-base", "duration-slow", "duration-pulse", "glow-sm", "glow-md", "glow-lg"].map(n => ms("--vg-" + n)) };
  });
  expect(r.hex).toBe(false);
  expect(r.css.length).toBeGreaterThan(1);
  for (const c of r.css) expect(c).toContain("var(--");
  expect(r.fades).toEqual(r.tokens);
});

test("the pulse shows on every manufacturer's color, as a brighter version of that color", async ({ app, page }) => {
  await app.open({ profile: V() });
  const weak = await page.evaluate(() => MFG_THEMES.map(t => {
    const c = makeCanvas(200, 60), g = c._g, s = c.width / 200, a = { x0: 0, y0: 0, x1: 140, y1: 0, w: 16, ends: [0, 0] };
    g.translate(30, 30); boostPaint(g, a, t.colors.accent, 0.5);   // the band is halfway along
    const px = x => [...g.getImageData(Math.round((30 + x) * s), Math.round(30 * s), 1, 1).data], rest = px(8), lit = px(70);
    const more = lit.slice(0, 3).map((v, i) => v - rest[i]);
    return [t.id, more, more.every(v => v >= 0) && more[0] + more[1] + more[2] >= 100];
  }).filter(r => !r[2]));
  expect(weak).toEqual([]);
});
