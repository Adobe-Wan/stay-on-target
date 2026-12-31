// Speed Wall (AdobeWan, 2026-12-27: "Do it when your Gs are <1.25 and dropping"). Speed and Gs come from the game's telemetry;
// Link is simulated here, with a made-up ship whose thrust fades near its top speed: not verified on hardware.
const { test, expect, APP_BUILD } = require("./fixtures/app");

const KEYS = { id: "l", type: "stick", x: 780, y: 900, label: "Strafe", axisNames: "strafe", axes: {}, inv: {}, push: { x: ["KeyA", "KeyD"], y: ["ControlLeft", "Space"] } };
const FWD = { id: "t", type: "axis", x: 900, y: 900, label: "Throttle", axes: {}, inv: {}, push: { a: ["KeyS", "KeyW"] } };
const V = (settings = { speedWall: true }, widgets = [KEYS, FWD]) => ({ ver: 3, savedAt: 1, settings: { background: "solid", ...settings }, widgets });
const detect = { "joi.shipDetect": JSON.stringify({ on: true, agreed: true, mode: "custom", custom: { pilot: "none", nolayout: "keep", foot: "hide", crew: "show", menu: "show" } }) };
async function link(page) {
  const l = { asked: [] };
  await page.routeWebSocket(/^ws:\/\/localhost:2943\/?$/, ws => {
    l.asked.length = 0;   // each connection starts over: a page that connects twice asks twice
    l.raw = m => ws.send(JSON.stringify(m)); l.close = () => ws.close();
    l.say = (v, g, more) => l.raw({ t: "motion", fly: true, v, g, boost: false, ...more });
    ws.onMessage(t => { const m = JSON.parse(t); if (m.t === "motion") l.asked.push(m.on); });
    l.raw({ t: "hello", v: 1, app: "Stay On Target Link", ver: "3.1.0", page: APP_BUILD }); l.raw({ t: "status", s: "connected" });
  });
  return l;
}
async function open(app, page, o) { await app.open({ storage: detect, ...o }); await expect.poll(() => page.evaluate(() => link.status)).toBe("connected"); }
const signs = page => page.evaluate(() => {
  const lit = [...document.querySelectorAll(".speed-wall")].map(c => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, r = c.getBoundingClientRect(); let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return { n, x: r.x, y: r.y, r: r.right, b: r.bottom }; });
  return { panes: lit.length, drawn: lit.length > 0 && lit.every(l => l.n > 0), boxes: lit };
});
// Flies the detector alone: legs of [directions, seconds, Gs from, Gs to, speed from, speed to]. Returns each change as "right yellow".
const fly = (page, legs, { limit = 1.25, boost = false, early = null } = {}) => page.evaluate(([legs, limit, boost, early]) => {
  const d = wallDetector(), out = []; let t = 10, was = "";
  for (const [dirs, secs, g0, g1, v0, v1] of legs) for (let i = 0, n = Math.round(secs * 60); i < n; i++, t += 1 / 60) {
    const k = i / n; if (i % 3 === 0) d.hear(t, v0 + (v1 - v0) * k, g0 + (g1 - g0) * k, boost);
    const now = d.step(t, dirs, limit, early).filter(s => s.off == null).map(s => s.dir + " " + (s.wall ? "WALL" : s.w < .5 ? "yellow" : "orange") + (s.ease ? " EASE OFF" : "")).join("+");
    if (now !== was) { if (now) out.push(now); was = now; }
  }
  return out;
}, [legs, limit, boost, early]);

test("yellow, orange, then WALL as the Gs fall below 1.25; a higher limit turns red sooner", async ({ app, page }) => {
  await app.open({ profile: V() });
  const run = [[["right"], 2, 14, 14, 0, 270], [["right"], 2, 14, 2, 270, 390], [["right"], 1, 2, 0.4, 390, 395]];
  expect(await fly(page, run)).toEqual(["right yellow", "right orange", "right WALL"]);
  expect(await fly(page, run.slice(0, 2)), "the Gs never got below 1.25").toEqual(["right yellow", "right orange"]);
  expect(await fly(page, run.slice(0, 2), { limit: 3.5 })).toEqual(["right yellow", "right orange", "right WALL"]);
});

test("what isn't a wall stays quiet: a push building up, braking, drifting, engines off, a turn's extra Gs", async ({ app, page }) => {
  await app.open({ profile: V() });
  expect(await fly(page, [[["forward"], 0.4, 0, 20, 0, 40], [["forward"], 2, 20, 20, 40, 400]]), "the push builds up").toEqual([]);
  expect(await fly(page, [[["up"], 2, 14, 14, 0, 270], [["up"], 1, 14, 14, 270, 130], [["up"], 1, 14, 0.5, 130, 60]]), "slowing down").toEqual([]);
  expect(await fly(page, [[["up"], 2, 14, 14, 0, 270], [[], 3, 0, 0, 270, 270]]), "nothing is held").toEqual([]);
  expect(await fly(page, [[["forward"], 5, 0, 0, 0, 0]]), "engines off").toEqual([]);
  expect(await fly(page, [[["down"], 1.5, 10, 10, 50, 120], [[], 1, 0, 0, 120, 120], [["down"], 9, 7, 7, 120, 700]])).not.toContain("down WALL");
});

test("letting go and pushing again at the wall says so; a weak ship isn't always at its wall; two directions share one reading", async ({ app, page }) => {
  await app.open({ profile: V() });
  const top = [[["right"], 2, 14, 14, 0, 270], [["right"], 2, 14, 0.4, 270, 395]];
  expect((await fly(page, [...top, [[], 1, 0, 0, 395, 395], [["right"], 1.5, 0.3, 0.3, 395, 395]])).filter(s => s === "right WALL")).toHaveLength(2);
  expect(await fly(page, [[["up"], 6, 1, 1, 30, 90]]), "a freighter pushing with 1 G").toEqual([]);
  expect(await fly(page, [[["up"], 4, 1, 1, 30, 70], [["up"], 2, 1, 0, 70, 80]])).toContain("up WALL");
  expect(await fly(page, [[["forward", "right"], 2, 24, 24, 0, 400], [["forward", "right"], 2, 24, 0.4, 400, 600]])).toEqual(["forward WALL+right WALL"]);
});

// AdobeWan, 2026-12-28: "focus on keeping people off of the speed wall for the next iteration", then "Build It With Ease Off".
test("Early Warning: without boost it warns before the top speed, with boost red is a quarter of the ship's push", async ({ app, page }) => {
  await app.open({ profile: V() });
  const glad = await page.evaluate(() => WALL_SHIPS.AEGS_Gladius), scm = [[["up"], 2.3, 10, 10, 0, 225], [["up"], 1, 0, 0, 225, 225]], before = scm.slice(0, 1);   // as measured: full push to 225 m/s, then nothing
  expect(await fly(page, before), "today the Gs give no hint").toEqual([]); expect(await fly(page, scm)).toEqual(["up WALL"]);
  expect(await fly(page, before, { early: glad })).toEqual(["up yellow", "up orange EASE OFF"]);
  expect((await fly(page, scm, { early: glad })).at(-1)).toBe("up WALL");
  expect(await fly(page, [[["up"], 1.2, 10, 10, 0, 118]], { early: glad }), "more than a second away").toEqual([]);
  expect(await fly(page, [[["left"], 4, 10, 10, 225, 225]], { early: glad }), "turning at top speed gains none").toEqual([]);
  expect(await fly(page, [[["up"], .8, 10, 10, 150, 222]], { early: glad }), "a push that starts close to it").toContain("up orange EASE OFF");
  expect(await fly(page, before, { early: {} }), "a ship without data").toEqual([]);
  const boosted = [[["forward"], 1.5, 21, 21, 0, 310], [["forward"], 2, 21, 4, 310, 490]];
  expect((await fly(page, boosted, { boost: true })).at(-1)).toBe("forward orange"); expect((await fly(page, boosted, { boost: true, early: {} })).at(-1), "learned in flight").toBe("forward WALL");
  expect(await fly(page, [[["forward"], 1.5, 7, 2, 460, 505]], { boost: true, early: glad }), "known from the start").toContain("forward WALL");
});

// AdobeWan, 2026-12-28: "Can we file these under something like 'experimental features' that users have to opt in for?"
test("Early Warning is off for everyone until its one switch, in Settings under Experimental Features; it takes Red Below's place, and its ship data counts in SCM only", async ({ app, page }) => {
  await app.open({ profile: V(), storage: detect });
  expect(await page.evaluate(() => [wallEarly(), wallKnown(), SHARED_SETTINGS.includes("speedWallEarly")])).toEqual([false, null, true]);
  await page.evaluate(() => { setEditing(true); toggleThemeWin(true); setSelection([], "settings"); });
  const early = page.getByRole("checkbox", { name: "Early Warning" }).or(page.getByRole("switch", { name: "Early Warning" })), red = page.locator("#theme-win").getByRole("group", { name: "Red Below" });
  await expect(early).toHaveCount(1); await expect(page.getByText("Experimental Features", { exact: true })).toBeVisible();
  await expect(red).toBeVisible(); await page.locator(".trow .lab", { hasText: "Early Warning" }).click(); await expect(red).toBeHidden();
  await expect.poll(async () => (await app.profile()).settings.speedWallEarly).toBe(true);
  expect(await page.evaluate(() => [["AEGS_Gladius", "scm"], ["AEGS_Gladius", "nav"], ["AEGS_Gladius", null], ["ANVL_Arrow", "scm"], ["constructor", "scm"]].map(([cls, mode]) => { wall.cls = cls; wall.mode = mode; const k = wallKnown(); return [k.top || 0, !!k.push]; }))).toEqual([[225, true], [0, true], [0, true], [0, false], [0, false]]);
  const px = await page.evaluate(() => [false, true].map(ease => { wallDraw([{ dir: "right", w: .7, wall: false, wallAt: -1, ease, off: null, a: 1 }], 1); const c = wall.els[0], d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && d[i + 2] > 180) n++; wallDraw([], 0); return n; }));
  expect(px[0], "the glow alone").toBe(0); expect(px[1], "the words").toBeGreaterThan(100);
  const cut = await page.evaluate(() => ["right", "left", "up", "down", "forward", "back"].flatMap(dir => wallArt.panes(dir, 1920, 1080).flatMap((p, i) => {   // letters that touch the end of their pane are cut off
    const cv = document.createElement("canvas"); cv.width = p.w; cv.height = p.h; const c = cv.getContext("2d"); wallArt.paint(c, p, { dir, w: .7, wall: false, wallAt: -1, ease: true, off: null, a: 1 }, 1, 1, true);
    const d = c.getImageData(0, 0, p.w, p.h).data, lit = x => { for (let y = 0; y < p.h; y++) { const k = (y * Math.ceil(p.w) + x) * 4; if (d[k + 3] > 200 && d[k + 2] > 180) return true; } return false; }; return lit(0) || lit(Math.floor(p.w) - 1) ? [dir + i] : []; })));
  expect(cut).toEqual([]);
});

test("off to begin with: Link isn't asked and nothing is drawn; the switch asks, and off stops at once", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V({}) });
  expect(await page.evaluate(() => [wallOn(), wallLimit()])).toEqual([false, 1.25]);
  l.say(300, 14); await page.waitForTimeout(200); expect(l.asked).toEqual([]); expect((await signs(page)).panes).toBe(0);
  await page.evaluate(() => { setEditing(true); toggleThemeWin(true); });
  const row = page.locator("#theme-win .boost-row", { hasText: "Speed Wall Indicators" }), red = page.locator("#theme-win").getByRole("group", { name: "Red Below" });
  await expect(red).toBeHidden();
  await row.getByRole("group", { name: "Speed Wall Indicators" }).getByRole("button", { name: "On", exact: true }).click(); await expect.poll(() => l.asked).toEqual([true]);
  await expect(red.getByRole("button", { name: "1.25 G" })).toHaveAttribute("aria-pressed", "true");
  await red.getByRole("button", { name: "3.5 G" }).click(); await expect.poll(async () => { const s = (await app.profile()).settings; return [s.speedWall, s.speedWallG]; }).toEqual([true, 3.5]);
  expect(await page.evaluate(() => ["speedWall", "speedWallG"].every(k => SHARED_SETTINGS.includes(k)))).toBe(true);
  await row.getByRole("group", { name: "Speed Wall Indicators" }).getByRole("button", { name: "Off", exact: true }).click(); await expect.poll(() => l.asked).toEqual([true, false]);
});

test("in flight: the held key's edge warns, says WALL, and it all goes when the pilot lets go, lands, edits or loses Link", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() }); await expect.poll(() => l.asked).toEqual([true]);
  const at = () => page.evaluate(() => wall.held.join()), state = () => page.evaluate(() => wall.els.length ? wall.det.step(performance.now() / 1000, wall.held, wallLimit()).some(s => s.wall) ? "wall" : "near" : "none");
  const hit = async () => { await page.keyboard.down("KeyD"); for (let i = 0; i < 24; i++) { l.say(i * 13, 14); await page.waitForTimeout(50); } for (let i = 0; i < 8; i++) { l.say(312 + i, 6); await page.waitForTimeout(50); } };
  await hit(); expect(await at()).toBe("right"); await expect.poll(state).toBe("near");
  let s = await signs(page); expect(s).toMatchObject({ panes: 1, drawn: true }); const size = page.viewportSize(); expect(Math.abs(s.boxes[0].r - size.width)).toBeLessThanOrEqual(1); expect(s.boxes[0].x).toBeGreaterThan(size.width * .75);
  l.say(320.5, 0.6); await expect.poll(state).toBe("wall");
  await page.keyboard.up("KeyD"); await expect.poll(() => signs(page).then(x => x.panes), "let go").toBe(0);
  await page.keyboard.down("KeyD"); await expect.poll(state, "pushed again at the wall").toBe("wall");
  l.raw({ t: "motion", fly: false, v: 0, g: 0, boost: false }); await expect.poll(() => signs(page).then(x => x.panes), "landed").toBe(0);
  l.say(321, 0.6); await expect.poll(state).toBe("wall");
  await page.evaluate(() => setEditing(true)); await expect.poll(() => signs(page).then(x => x.panes), "the editor").toBe(0);
  await page.evaluate(() => setEditing(false)); l.say(321.5, 0.6); await page.keyboard.down("KeyD"); await expect.poll(state).toBe("wall");
  l.close(); await expect.poll(() => signs(page).then(x => x.panes), "Link is gone").toBe(0);
  expect(await page.evaluate(() => [wall.fly, wall.timer])).toEqual([false, 0]);
});

test("NAV mode is silent, and coming back to SCM isn't; a Link that doesn't tell the mode still works", async ({ app, page }) => {
  await app.open({ profile: V() });
  const fly = await page.evaluate(() => { link.motionSent = true; wall.det.full.set("right", 14); return ["nav", "scm", "stealth", "", undefined].map(mode => { linkMessage(JSON.stringify({ t: "motion", fly: true, v: 400, g: 0.2, boost: true, mode })); return [wall.fly, wall.det.full.get("right")]; }); });
  expect(fly, "and what it learned about the ship stays").toEqual([[false, 14], [true, 14], [true, 14], [true, 14], [true, 14]]);
});

test("the hit flashes once, then the glow settles while the push is held", async ({ app, page }) => {
  await app.open({ profile: V() });
  const light = await page.evaluate(() => ["right", "forward", "back"].map(dir => [.02, .7, 2, 4].map(age => { wallDraw([{ dir, w: 1, wall: true, wallAt: 1, off: null, a: 1 }], 1 + age); let n = 0; for (const c of wall.els) { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) n += d[i]; } return n; })));
  for (const [hit, held, calm, later] of light) { expect(hit).toBeGreaterThan(held * 1.1); expect(held).toBeGreaterThan(calm * 1.3); expect(calm).toBeGreaterThan(0); expect(Math.abs(later / calm - 1), "no more pulsing").toBeLessThan(.1); }
});

test("odd messages are ignored, and sticks, throttles and keycaps say which way by their job", async ({ app, page }) => {
  await app.open({ profile: V(), devices: [] });
  const got = await page.evaluate(() => { link.motionSent = true; const out = [];
    for (const m of [{ v: "x", g: 1 }, { v: 1, g: -4 }, { v: 1e9, g: 1 }, { v: {}, g: [] }]) { linkMessage(JSON.stringify({ t: "motion", fly: true, ...m })); out.push(wall.fly); } return out; });
  expect(got).toEqual([false, false, false, false]);
  const ways = await page.evaluate(() => { const pad = { axes: [1, 0.9, -1, 1], buttons: [] }, w = (o, axes) => ({ id: "x" + Math.random(), axes, inv: {}, match: "m", ...o }), read = ws => { profile.widgets = ws; rebuildAll(); const real = deviceOf; try { deviceOf = () => pad; wallInputs(); return wall.held.join(); } finally { deviceOf = real; } };
    return [read([w({ type: "stick", axisNames: "strafe", label: "Strafe" }, { x: 0, y: 1 })]), read([w({ type: "stick", axisNames: "flight", label: "Pitch / Yaw" }, { x: 0, y: 1 })]),
      read([w({ type: "throttle", label: "Throttle" }, { t: 3 })]), read([w({ type: "throttle", label: "Throttle" }, { t: 2 })]), read([w({ type: "pedals", axisNames: "fwd", label: "Pedals" }, { r: 2 })])]; });
  expect(ways, "a throttle's low end is no thrust").toEqual(["right,up", "", "forward", "", "back"]);
});

test("each sign stays at the edge of the screen, clear of the middle, at every size", async ({ app, page }) => {
  await app.open({ profile: V() });
  const bad = await page.evaluate(() => [[1920, 1080], [1440, 1080], [2523, 1080], [1920, 1200]].flatMap(([W, H]) => ["right", "left", "up", "down", "forward", "back"].flatMap(d => wallArt.panes(d, W, H).flatMap(p => {   // sizes as wallDraw gives them, on a 1920 x 1080 screen scaled to fit
    const inside = p.x >= 0 && p.y >= 0 && p.x + p.w <= W && p.y + p.h <= H, edge = Math.min(p.x, W - p.x - p.w, p.y, H - p.y - p.h), middle = p.x < W / 2 + 144 && p.x + p.w > W / 2 - 144 && p.y < H / 2 + 144 && p.y + p.h > H / 2 - 144;
    return inside && edge === 0 && !middle ? [] : [[W, H, d, p.x, p.y, p.w, p.h].join()]; }))));
  expect(bad).toEqual([]);
});

test("its colors are Verseglass's alert tokens; Preview shows all six, leaves the layout alone and ends by itself", async ({ app, page }) => {
  await app.open({ profile: V({}) });
  expect(await page.evaluate(() => Object.fromEntries(Object.entries(wallArt.C).map(([k, v]) => [k, "#" + v.map(n => n.toString(16).padStart(2, "0")).join("").toUpperCase() === vgToken("--vg-alert-" + k)])))).toEqual({ near: true, close: true, wall: true, hot: true });
  expect(await page.evaluate(() => wallArt.panes("right", 1920, 1080)[0].w), "a third deeper than the wash, for the flash").toBe(await page.evaluate(() => vgNum("--vg-glow-wash") * 4 / 3));
  await page.evaluate(() => { setEditing(true); toggleThemeWin(true); }); const was = await page.evaluate(() => JSON.stringify(profile.widgets));
  await page.getByRole("button", { name: "Preview the Speed Wall" }).click(); await expect.poll(() => signs(page).then(s => s.panes && s.drawn)).toBe(true);
  const seen = await page.evaluate(() => { const set = new Set(); for (let t = .1; t < 15; t += .2) for (const s of wallDemo(t) || []) set.add(s.dir + (s.wall ? " WALL" : "")); return [set.size, wallDemo(14.5)]; }); expect(seen).toEqual([12, null]);
  await page.evaluate(() => { wall.demo.at -= 14.5; }); await expect.poll(() => page.evaluate(() => [wall.demo, wall.els.length, wall.timer])).toEqual([null, 0, 0]);
  expect(await page.evaluate(() => JSON.stringify(profile.widgets))).toBe(was);
});

test("reduced motion: the word stands still, and nothing flashes, settles or sparks", async ({ app, page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await app.open({ profile: V() });
  const same = await page.evaluate(() => { const shot = t => { wallDraw([{ dir: "right", w: 1, wall: true, wallAt: 1, off: null, a: 1 }], t); return wall.els[0].toDataURL(); }; return [shot(1.1) === shot(1.4), shot(1.4) === shot(2.3)]; });
  expect(same).toEqual([true, true]);
});
