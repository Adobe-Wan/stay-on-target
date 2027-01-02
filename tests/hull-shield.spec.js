// Hull and Shield (AdobeWan, 2026-12-27: "It is high value to a pilot to know how much Hull and Shield their ship has, with a
// percentage"). The numbers come from the game's telemetry; Link is simulated here: not verified on hardware.
const { test, expect, APP_BUILD } = require("./fixtures/app");

const W = (id, x, o) => ({ id, type: "stick", x, y: 900, axes: {}, inv: {}, label: id, ...o });
const V = (settings = { hullShield: true }, theme) => ({ ver: 3, savedAt: 1, settings: { background: "solid", ...settings }, widgets: [W("l", 780, theme && { theme }), W("r", 1000, theme && { theme })] });
const detect = { "joi.shipDetect": JSON.stringify({ on: true, agreed: true, mode: "custom", custom: { pilot: "none", nolayout: "keep", foot: "hide", crew: "show", menu: "show" } }) };
async function link(page) {
  const l = { asked: [] };
  await page.routeWebSocket(/^ws:\/\/localhost:2943\/?$/, ws => {
    l.raw = m => ws.send(JSON.stringify(m)); l.close = () => ws.close();
    l.say = m => l.raw({ t: "condition", shield: null, faces: [], health: null, mode: "scm", ...m });
    ws.onMessage(t => { const m = JSON.parse(t); if (m.t === "condition") l.asked.push(m.on); });
    l.raw({ t: "hello", v: 1, app: "Stay On Target Link", ver: "3.1.0", page: APP_BUILD }); l.raw({ t: "status", s: "connected" });
  });
  return l;
}
const open = async (app, page, o) => { await app.open({ storage: detect, ...o }); await expect.poll(() => page.evaluate(() => link.status)).toBe("connected"); };
// What a viewer sees: null when nothing shows, else each part's name, number, number color, bar color and bar width.
const seen = page => page.evaluate(() => {
  const e = document.querySelector("#hull"); if (!e || getComputedStyle(e).display === "none") return null;
  const out = {};
  for (const p of e.querySelectorAll("[data-part]")) {
    if (getComputedStyle(p).visibility === "hidden") continue;
    const lit = p.querySelector(":scope > .hs-t > .hs-lit"), v = p.querySelector(".hs-v"), n = p.querySelector(".hs-n"), t = p.querySelector(":scope > .hs-t");
    out[p.dataset.part] = { pct: v.textContent, num: getComputedStyle(v).color, name: n && getComputedStyle(n).color, gone: t && getComputedStyle(t, "::after").backgroundColor, bar: lit && getComputedStyle(lit).backgroundColor, w: lit && lit.style.width };
  }
  return out;
});
const pcts = async page => { const s = await seen(page); return s && Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.pct])); };
const shows = (page, want) => expect.poll(() => pcts(page)).toEqual(want);
const GREEN = "rgb(103, 168, 96)", BLUE = "rgb(189, 243, 255)", WHITE = "rgb(234, 246, 251)", YELLOW = "rgb(255, 224, 74)", ORANGE = "rgb(255, 147, 38)", RED = "rgb(255, 47, 67)";

test("off until the pilot turns it on: a saved layout looks the same and Link isn't asked", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V({}) });
  l.raw({ t: "condition", shield: 0.5, faces: [0.5], health: 0.5, mode: "scm" }); await page.waitForTimeout(200);
  expect(l.asked).toEqual([]); expect(await page.evaluate(() => document.querySelector("#hull"))).toBeNull();
  await page.evaluate(() => { profile.settings.hullShield = true; rebuildAll(); }); await expect.poll(() => l.asked).toEqual([true]);
  l.say({ shield: 0.62, faces: [0.62], health: 0.84 }); await shows(page, { hull: "84%", shield: "62%" });
  await page.evaluate(() => { profile.settings.hullShield = false; rebuildAll(); }); await expect.poll(() => l.asked).toEqual([true, false]);
  expect(await seen(page)).toBeNull();
});

test("Hull is green and Shield is blue on every maker", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() });
  l.say({ shield: 1, faces: [1], health: 0.7 }); await shows(page, { hull: "70%", shield: "100%" });
  const ids = await page.evaluate(() => MFG_THEMES.map(t => t.id)); expect(ids).toHaveLength(17);
  for (const id of ids) {
    await page.evaluate(id => applyThemeTo(MFG_THEMES.find(t => t.id === id), [], true), id);
    const s = await seen(page); expect([s.hull.bar, s.shield.bar, s.hull.num], id).toEqual([GREEN, BLUE, WHITE]);
  }
});

test("from half down each blends yellow, orange, red; what is gone is red, and there are no names", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() });
  for (const [v, pct, color] of [[1, "100%", null], [0.51, "51%", null], [0.5, "50%", YELLOW], [0.375, "38%", "rgb(255, 186, 56)"], [0.25, "25%", ORANGE], [0.125, "13%", "rgb(255, 97, 53)"], [0, "0%", RED]]) {
    l.say({ shield: v, faces: [v], health: v }); await shows(page, { hull: pct, shield: pct }); const s = await seen(page);
    expect([s.hull.num, s.hull.bar, s.shield.num, s.shield.bar], pct).toEqual(color ? [color, color, color, color] : [WHITE, GREEN, WHITE, BLUE]);
    // AdobeWan, 2026-12-28: "make it full strength": nothing dims the bars, undamaged either.
    expect(await page.evaluate(() => [...document.querySelectorAll("#hull, #hull .hs-t")].map(e => +getComputedStyle(e).opacity)), pct).toEqual([1, 1, 1]);
    expect([s.hull.gone, s.shield.gone, s.hull.name, s.shield.name]).toEqual([RED, RED, null, null]);
  }
});

test("the bar: both drain right to left, a full Shield leaves the Hull's gap, and the boxes never move", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() });
  const boxes = () => page.evaluate(() => [...document.querySelectorAll("#hull, #hull .hs-part, #hull .hs-t, #hull .hs-v")].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(n => +n.toFixed(2)).join(" "); }));
  l.say({ shield: 1, faces: [1], health: 0.4 }); await shows(page, { hull: "40%", shield: "100%" }); const was = await boxes();
  const at = () => page.evaluate(() => ["hull", "shield"].map(k => { const t = document.querySelector(`#hull .hs-${k} .hs-t`), r = t.getBoundingClientRect(), f = t.querySelector(".hs-lit").getBoundingClientRect(); return [f.left - r.left, f.width / r.width].map(n => +n.toFixed(2)); }));
  expect(await at()).toEqual([[0, 0.4], [0, 1]]);
  l.say({ shield: 0.05, faces: [0.05], health: 0.4 }); await shows(page, { hull: "40%", shield: "5%" });
  expect(await at()).toEqual([[0, 0.4], [0, 0.05]]); expect(await boxes()).toEqual(was);
  l.say({ shield: null, health: 1 }); await shows(page, { hull: "100%" }); expect(await boxes(), "a ship with no shield keeps Hull where it was").toEqual(was);
});

test("the last hit stays for a moment, then closes, and another ship is no hit; recharging and reduced motion show at once", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() });
  const hit = () => page.evaluate(() => { const t = document.querySelector("#hull .hs-shield .hs-t"); return +(t.querySelector(".hs-hit").getBoundingClientRect().width / t.getBoundingClientRect().width).toFixed(2); });
  l.say({ shield: 1, faces: [1], health: 1 }); await shows(page, { hull: "100%", shield: "100%" });
  l.say({ shield: 0.6, faces: [0.6], health: 1 }); await shows(page, { hull: "100%", shield: "60%" }); expect(await hit()).toBeGreaterThan(0.6);
  await expect.poll(hit).toBe(0.6);
  l.say({ shield: 0.9, faces: [0.9], health: 1 }); await shows(page, { hull: "100%", shield: "90%" }); expect(await hit()).toBe(0.9);
  l.say({}); await expect.poll(() => seen(page)).toBeNull();   // out of one ship, into another
  l.say({ shield: 0.4, faces: [0.4], health: 1 }); await shows(page, { hull: "100%", shield: "40%" }); expect(await hit()).toBe(0.4);
  await page.emulateMedia({ reducedMotion: "reduce" });
  l.say({ shield: 0.2, faces: [0.2], health: 1 }); await shows(page, { hull: "100%", shield: "20%" }); expect(await hit()).toBe(0.2);
});

// AdobeWan, 2026-12-29, on the mockup of every maker: "Segment the Shield into 5 and the HP into 10", "don't make the shields vertically
// slanted", "polish the manufacturer borders so they look nice and don't overlap".
// Then: "Widgets whole border + background, but make the radius and border thickness reflect the widgets."
test("the ship's own widget border and glass go around the bars on every ship, clear of the bars and the percents", async ({ app, page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 }); await link(page); await open(app, page, { profile: V() });
  const got = await page.evaluate(() => [null, ...SHIP_TEMPLATES].map(t => {
    activeLayout().preset = t ? t.id : null; Object.assign(hull, { health: 1, shield: 1, faces: [1] }); hullPaint();
    const e = document.querySelector("#hull"), box = b => { const r = b.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, svg = e.querySelector(".hs-frame svg");
    const own = [...e.querySelectorAll(".hs-t, .hs-v")].map(box); let near = 1e9; const all = [1e9, 1e9, -1e9, -1e9];
    // The nearest any line comes to a bar or a percent, walking along it. Grey's scan lines lie behind the bars on purpose.
    for (const p of svg.querySelectorAll('[stroke-width]:not([stroke^="rgba(0,0,0"])')) for (let i = 0, n = p.getTotalLength(), m = p.getScreenCTM(), w = p.getAttribute("stroke-width") / 2; i <= n; i += 0.5) {
      const q = p.getPointAtLength(i).matrixTransform(m); all[0] = Math.min(all[0], q.x - w); all[1] = Math.min(all[1], q.y - w); all[2] = Math.max(all[2], q.x + w); all[3] = Math.max(all[3], q.y + w);
      for (const [l, t, r, b] of own) near = Math.min(near, Math.hypot(Math.max(l - q.x, 0, q.x - r), Math.max(t - q.y, 0, q.y - b)) - w);
    }
    const w = t && shipLookWidgets(t, "panel").find(w => w.frame), html = svg.outerHTML;
    return { name: t ? t.name : "no ship", near, all, size: [e.offsetWidth, e.offsetHeight], like: !w || w.frame.k === "cap-bar" || html.includes(`stroke-width="${w.frame.wt}"`), glass: !w || html.includes(`fill="${hexA(w.bg, w.bgAlpha / 100)}"`) };
  }));
  for (const g of got) {
    expect(g.near, g.name + ": clear of the bars and the percents").toBeGreaterThanOrEqual(2); expect(g.size, g.name).toEqual([248, 36]);
    expect(Math.abs(g.all[0] + g.all[2] - 1920), g.name + ": left and right mirror each other").toBeLessThan(0.5);
    expect([g.like, g.glass], g.name + ": the line weight and the glass of its flight widgets").toEqual([true, true]);
    expect(g.all[3], g.name + ": above Arena Commander's score tally").toBeLessThan(706);
  }
  const seg = await page.evaluate(() => ["shield", "hull"].map(k => { const t = document.querySelector(`#hull .hs-${k} .hs-t`), w = parseFloat(getComputedStyle(t).getPropertyValue("--hs-seg")); return t.offsetWidth / w; }));
  expect(seg, "Shield in 5, Hull in 10, all equally long").toEqual([5, 10]);
});

// AdobeWan, 2026-12-29: "when changing to a different ship theme manually - the old auto assigned theme did not change on the HP Bar".
test("a theme or ship layout picked by hand reaches the bar's border, whatever ship the pilot sits in", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() }); const sit = (cls, name, maker) => l.raw({ t: "seat", state: "seated", role: "pilot", cls, name, maker, vtype: "spaceship" });
  const frame = () => page.evaluate(() => { const f = document.querySelector("#hull .hs-frame"); return { shape: f.dataset.style, svg: f.innerHTML.toLowerCase() }; });
  const wants = (id, theme) => page.evaluate(([id, theme]) => { const own = SHIP_TEMPLATES.find(t => t.id === id), m = makerFrame(shipFrame(own), "c", true); return { shape: m.frame.k, color: hexA(theme ? themeColors(MFG_THEMES.find(t => t.id === theme)).border : m.border, 1).replace(/[^,]*$/, "") }; }, [id, theme]);
  const layout = (id, theme) => page.evaluate(([id, theme]) => { const t = SHIP_TEMPLATES.find(t => t.id === id); setEditing(true); profile.widgets = []; buildShipLook(t, "panel"); closeWizard(); activeLayout().preset = t.id; profile.settings.theme = theme; hullPaint(); }, [id, theme]);
  const pick = theme => page.evaluate(id => applyThemeTo(MFG_THEMES.find(t => t.id === id), [], true), theme);
  await layout("ship-aegis-gladius", "aegis"); sit("AEGS_Gladius", "Gladius", "Aegis Dynamics"); l.say({ shield: 1, health: 1 }); await shows(page, { hull: "100%", shield: "100%" });
  const auto = await frame(), own = await wants("ship-aegis-gladius"); expect(auto.shape).toBe(own.shape); expect(auto.svg).toContain(own.color);
  for (const theme of ["drake", "anvil"]) {   // picked in the Theme window: its colors, on the shape the widgets keep
    await pick(theme); const f = await frame(), w = await wants("ship-aegis-gladius", theme);
    expect(f.shape).toBe(w.shape); expect(f.svg, theme).toContain(w.color); expect(f.svg).not.toBe(auto.svg);
    await page.evaluate(() => setEditing(false)); expect(await frame(), "in flight too").toEqual(f); await page.evaluate(() => setEditing(true));
  }
  await layout("ship-drake-buccaneer", "drake"); await page.evaluate(() => setEditing(false));
  const bucc = await wants("ship-drake-buccaneer"); expect((await frame()).shape, "another ship's layout, still in the Gladius").toBe(bucc.shape);
  await page.evaluate(() => { delete activeLayout().preset; delete profile.settings.theme; hullPaint(); }); expect((await frame()).shape, "no ship layout, no theme: the ship the pilot sits in").toBe(own.shape);
  await pick("drake"); expect((await frame()).shape, "no ship layout, a theme picked").toBe(bucc.shape);
});

test("beside the ship diagram: words for the state, and one number per face only when the ship has four", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "ship" }) });
  const words = () => page.evaluate(() => [...document.querySelectorAll("#hull .hs-part > .hs-w")].map(e => e.textContent));
  l.say({ shield: 0.44, faces: [0.44], health: 0.18 }); await shows(page, { hull: "18%", shield: "44%" }); expect(await words()).toEqual(["Low", "Critical"]);
  l.say({ shield: 0, faces: [0, 0], health: 0.8 }); await shows(page, { hull: "80%", shield: "0%" }); expect(await words()).toEqual(["Down", ""]);
  l.say({ shield: 0.44, faces: [0.9, 0.1, 0.35, 0.41], health: 0.8 });
  await shows(page, { shield: "44%", face0: "90%", face1: "10%", face2: "35%", face3: "41%", hull: "80%" });
  const s = await seen(page); expect(s.face0.bar, "a healthy face keeps blue under a low total").toBe(BLUE); expect(s.face1.bar).not.toBe(BLUE); expect(s.face1.num).toBe(WHITE);
  await page.evaluate(() => { profile.settings.hullPlace = "bar"; hullPaint(); }); await shows(page, { hull: "80%", shield: "44%" });
});

test("what the game doesn't say is never drawn as 0, and odd messages are read with care", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() });
  l.say({}); await page.waitForTimeout(150); expect(await seen(page)).toBeNull();
  l.say({ shield: "0.5", faces: "x", health: 0.004 }); await shows(page, { hull: "1%" });   // a sliver is not gone
  l.say({ shield: 7, faces: [1, 1, 1, 1, 1, 1], health: 0.999 }); await shows(page, { hull: "99%", shield: "100%" });
  l.say({ shield: -1, faces: [null], health: {} }); await expect.poll(() => seen(page)).toBeNull();
});

// "Telemetry will tell us when they enter mining or salvage modes - I would think the health could be hidden for those" (AdobeWan, 2026-12-29).
test("steps aside in mining and salvage modes; only Arcs, which the scan readouts sit on, hide while scanning", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "arcs" }) });
  const both = { hull: "80%", shield: "90%" }, say = work => l.say({ shield: 0.9, health: 0.8, work }), gone = why => expect.poll(() => seen(page), why).toBeNull();
  for (const place of ["arcs", "sides", "bar", "ship", "hud"]) {
    await page.evaluate(p => { profile.settings.hullPlace = p; hullPaint(); }, place);
    for (const work of ["mine", "salvage"]) { say(""); await shows(page, both); say(work); await gone(`${place}, ${work}`); }
    say("scan"); if (place === "arcs") await gone("arcs, scan"); else await shows(page, both);
  }
  say("mine"); await gone("back in mining"); await page.evaluate(() => setEditing(true)); await shows(page, both);   // Edit Mode shows it, to be placed
  await page.evaluate(() => setEditing(false)); await gone("in flight again"); l.say({ shield: 0.9, health: 0.8 }); await shows(page, both);   // an older Link doesn't say
});

test("NAV mode: a shield that is down raises no alarm", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "ship" }) });
  l.say({ shield: 0, faces: [0], health: 1, mode: "nav" }); await shows(page, { hull: "100%", shield: "0%" });
  expect((await seen(page)).shield.num).toBe(WHITE); await expect(page.locator("#hull")).not.toContainText("Down");
  l.say({ shield: 0, faces: [0], health: 1 }); await expect.poll(async () => (await seen(page)).shield.num).toBe(RED);
});

test("it goes with the ship: gone on foot, in Quantum, while the overlay hides and when Link stops", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V() }); const full = { shield: 0.8, faces: [0.8], health: 0.8 }, both = { hull: "80%", shield: "80%" };
  l.say(full); await shows(page, both); l.say({}); await expect.poll(() => seen(page)).toBeNull();
  l.say(full); await shows(page, both); await page.evaluate(() => quantumAway(true)); expect(await seen(page)).toBeNull();
  await page.evaluate(() => quantumAway(false)); await shows(page, both);
  await page.evaluate(() => document.body.classList.add("link-hidden")); expect(await seen(page)).toBeNull();
  await page.evaluate(() => document.body.classList.remove("link-hidden")); await shows(page, both);
  l.raw({ t: "status", s: "waiting" }); await expect.poll(() => seen(page)).toBeNull();
  l.raw({ t: "status", s: "connected" }); l.say(full); await shows(page, both); l.close(); await expect.poll(() => seen(page)).toBeNull();
});

test("every position is on the screen and scales with it, whatever the editor's text size", async ({ app, page }) => {
  await open(app, page, { profile: V(), ...(await link(page), {}) });
  const box = () => page.evaluate(() => { hull.shield = hull.health = 1; hull.faces = [1, 1, 1, 1]; hullPaint(); const r = document.querySelector("#hull").getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  for (const place of ["arcs", "sides", "bar", "ship", "hud"]) {
    await page.evaluate(p => { profile.settings.hullPlace = p; }, place);
    await page.setViewportSize({ width: 1920, height: 1080 }); await app.frames(3); const a = await box();
    await page.setViewportSize({ width: 3840, height: 2160 }); await app.frames(3); const b = await box();
    for (let i = 0; i < 4; i++) expect(Math.abs(b[i] - 2 * a[i]), `${place} at 4K`).toBeLessThan(3);
    await page.setViewportSize({ width: 3440, height: 1440 }); await app.frames(3); const u = await box();
    expect(u[0] >= 0 && u[1] >= 0 && u[0] + u[2] <= 3440 && u[1] + u[3] <= 1440, place + " on ultrawide").toBe(true);
    expect(Math.abs((u[0] - 1720) - (a[0] - 960) * 4 / 3), "as far from the crosshair").toBeLessThan(3);
    await page.setViewportSize({ width: 1920, height: 1080 }); await page.evaluate(() => { profile.settings.uiScale = "1.5"; applySettings(); }); await app.frames(3);
    const t = await box(); for (let i = 0; i < 4; i++) expect(Math.abs(t[i] - a[i]), `${place}, large editor text`).toBeLessThan(1.5);
    await page.evaluate(() => { profile.settings.uiScale = "auto"; applySettings(); });
  }
});

test("the switch and Position are in the Theme window, kept and shared, with a sample to place it by", async ({ app, page }) => {
  const l = await link(page); await open(app, page, { profile: V({}) }); await page.evaluate(() => { setEditing(true); toggleThemeWin(true); });
  const row = page.locator("#theme-win .boost-row", { hasText: "Status Overlays" }), tile = n => row.getByRole("button", { name: n, exact: true });
  await expect(tile("Off")).toHaveAttribute("aria-pressed", "true"); await expect(tile("Arcs")).toBeHidden(); expect(await seen(page)).toBeNull();
  await tile("On").click(); await expect.poll(() => l.asked).toEqual([true]); await shows(page, { hull: "84%", shield: "62%" });
  await expect(tile("Arcs"), "where it starts").toHaveAttribute("aria-pressed", "true"); await tile("Crosshair").click(); await expect(page.locator("#hull")).toHaveClass("at-hud");
  await expect.poll(async () => { const s = (await app.profile()).settings; return [s.hullShield, s.hullPlace]; }).toEqual([true, "hud"]);
  expect(await page.evaluate(() => ["hullShield", "hullPlace"].every(k => SHARED_SETTINGS.includes(k)))).toBe(true);
  await page.evaluate(() => setEditing(false)); expect(await seen(page), "the sample never goes on stream").toBeNull();
  await page.evaluate(() => { profile.settings.hullPlace = "nowhere"; save(); }); expect(await page.evaluate(() => normalize({ ver: 3, widgets: [], settings: { hullPlace: "nowhere", hullShield: "yes" } }).settings.hullPlace)).toBeUndefined();
});

// AdobeWan, 2026-12-28: "The Hull and Shield bars are not horizontally centered by default and they appear to be like..different
// sizes?" It sat 4 px left (8 px in 4K). The earlier tests compared the bar with itself on other screens, never with the crosshair.
test("the bar is centered on the crosshair, and Hull and Shield are equally long", async ({ app, page }) => {
  await link(page); await open(app, page, { profile: V() });
  for (const [width, height] of [[1920, 1080], [2560, 1440], [3840, 2160], [3440, 1440], [1280, 720]]) {
    await page.setViewportSize({ width, height }); await app.frames(3);
    for (const [h, s] of [[1, 1], [0.97, 0], [0, 0.5]]) {
      const b = await page.evaluate(([h, s]) => { hull.health = h; hull.shield = s; hull.faces = [s]; hullPaint(); return ["hull", "shield"].map(k => { const r = document.querySelector(`#hull .hs-${k} .hs-t`).getBoundingClientRect(); return { l: r.left - innerWidth / 2, r: r.right - innerWidth / 2, w: r.width, h: r.height, y: r.top }; }); }, [h, s]);
      const at = `${width} x ${height}, Hull ${h}, Shield ${s}`;
      expect(Math.abs(b[0].l + b[1].r), "outer ends, " + at).toBeLessThan(0.1); expect(Math.abs(b[0].r + b[1].l), "inner ends, " + at).toBeLessThan(0.1);
      expect(Math.abs(b[0].w - b[1].w), "same width, " + at).toBeLessThan(0.1);
    }
  }
  // What is gone is dim red over the bar's whole length, so an empty one reads as long as a full one.
  expect(await page.evaluate(() => ["hull", "shield"].map(k => getComputedStyle(document.querySelector(`#hull .hs-${k} .hs-t`), "::after").width))).toEqual(["160px", "160px"]);
});

// "Make them also editable elements like the inputs, so I could move them myself when this kind of thing happens."
test.describe("editing it like a widget", () => {
  const rect = page => page.evaluate(() => { const r = document.querySelector("#hull").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const at = async app => (await app.profile()).settings.hullAt;
  const start = async (app, page, settings) => {
    await page.setViewportSize({ width: 1920, height: 1080 }); const l = await link(page); await open(app, page, { profile: V({ hullShield: true, gridSnap: false, hullAsked: true, ...settings }) });
    await page.evaluate(() => { setEditing(true); }); await shows(page, { hull: "84%", shield: "62%" }); return l;
  };
  const drag = async (page, from, to, free) => { await page.mouse.move(...from); await page.mouse.down(); if (free) await page.keyboard.down("Control"); await page.mouse.move(...to, { steps: 4 }); await page.mouse.up(); if (free) await page.keyboard.up("Control"); };

  test("drag moves it, it snaps to the center, it stays where it was put in flight and in every profile, and Undo brings it back", async ({ app, page }) => {
    const l = await start(app, page), a = await rect(page);
    await drag(page, [a.x + 30, a.y + 8], [a.x + 137, a.y + 59], true); const b = await rect(page);
    expect([b.x - a.x, b.y - a.y, b.w]).toEqual([107, 51, a.w]); await expect.poll(() => at(app)).toEqual({ bar: { x: 995, y: 665, size: 1 } });
    await expect(page.locator("#hull")).toHaveClass(/selected/); await expect(page.locator("#panel h3").first()).toHaveText("Hull and Shield");
    await page.waitForTimeout(450);   // two quick drags count as one Undo step (HISTORY_MERGE_MS)
    await drag(page, [b.x + 30, b.y + 8], [b.x + 30 - 104, b.y + 8]); expect((await rect(page)).x, "3 px off: the guide pulls it to the center").toBe(836);
    await page.keyboard.press("Control+z"); await expect.poll(async () => (await rect(page)).x).toBe(b.x);
    await page.evaluate(() => setEditing(false)); l.say({ shield: 0.5, faces: [0.5], health: 0.9 }); await shows(page, { hull: "90%", shield: "50%" }); expect(await rect(page), "the same place in flight").toEqual(b);
    await page.evaluate(() => newLayout("Second")); expect(await page.evaluate(() => profile.settings.hullAt.bar.x)).toBe(995);
    await app.flushSave(); const saved = await app.storedProfile(); expect(await page.evaluate(p => normalize(p).settings.hullAt.bar, saved), "saved, and read back").toEqual({ x: 995, y: 665, size: 1 });
  });

  test("dragged to the center or sent there by the button, it is on the center exactly, with the overlay's own size set by hand too", async ({ app, page }) => {
    await start(app, page, { scaleMode: "manual", scale: 1.3 }); const off = async () => { const r = await rect(page); return Math.abs(r.x + r.w / 2 - 960); };
    await page.evaluate(() => { profile.widgets.forEach((w, i) => { w.x = 40 + i * 200; }); rebuildAll(); });   // a stick's edge near the center would be the closer snap, depending on the PC's fonts
    const a = await rect(page); await drag(page, [a.x + 60, a.y + 8], [a.x + 260, a.y + 78]); expect(await off()).toBeGreaterThan(50);
    const b = await rect(page); await drag(page, [b.x + 60, b.y + 8], [836 + 62, b.y + 8]); expect(await off(), "dragged").toBeLessThan(0.05);
    await page.keyboard.press("ArrowRight"); expect(await off()).toBeCloseTo(1.3, 1);
    await page.locator("#panel").getByRole("button", { name: "Center horizontally on screen" }).click(); expect(await off(), "the button").toBeLessThan(0.05);
  });

  test("arrow keys, X and Y, Size, a corner handle and Reset Position and Size", async ({ app, page }) => {
    await start(app, page); const a = await rect(page);
    await page.locator("#layers .lrow", { hasText: "Hull and Shield" }).click(); await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press("ArrowRight"); await page.keyboard.press("Shift+ArrowDown"); expect(await rect(page)).toMatchObject({ x: a.x + 1, y: a.y + 10 });
    const x = page.locator('#ui input[data-pos="x"]'); await expect(x).toHaveValue("837"); await x.fill("700"); await x.press("Enter"); expect((await rect(page)).x).toBe(700);
    const b = await rect(page), se = await page.locator('#resize i[data-c="se"]').boundingBox(), c = [se.x + se.width / 2, se.y + se.height / 2];
    await drag(page, c, [c[0] + 124, c[1]]); const d = await rect(page); expect([d.x, d.y, d.w]).toEqual([b.x, b.y, 372]); expect((await at(app)).bar.size).toBe(1.5);
    await page.locator("#panel").getByRole("button", { name: "Center horizontally on screen" }).click(); expect((await rect(page)).x + 186).toBe(960);
    await page.evaluate(() => { hullItem.size = 1; }); const e = await rect(page); expect([e.x, e.w], "Size keeps its center").toEqual([836, 248]);
    await page.locator("#panel").getByRole("button", { name: "Reset Position and Size" }).click(); expect(await rect(page)).toEqual(a); await expect.poll(() => at(app)).toBeUndefined();
  });

  test("each Position keeps its own place, it scales with the screen, and a manual overlay scale changes nothing", async ({ app, page }) => {
    await start(app, page, { hullAt: { bar: { x: 700, y: 500, size: 1.5 }, ship: { x: 100, y: 200, size: 1 }, nope: { x: 1, y: 1 }, hud: { x: "far", y: 2 } } });
    expect(await page.evaluate(() => Object.keys(profile.settings.hullAt)), "odd entries are dropped").toEqual(["bar", "ship"]);
    const a = await rect(page); expect([a.x, a.y, a.w], "a spot picked in v3.2.0, whose box was 144 x 24, keeps the middle of its bars").toEqual([700 + 1.5 * (72 - 124), 500 + 1.5 * (12 - 18), 372]);
    await page.evaluate(() => { profile.settings.scaleMode = "manual"; profile.settings.scale = 1.3; rebuildAll(); }); const m = await rect(page); for (const k of ["x", "y", "w", "h"]) expect(Math.abs(m[k] - a[k]), k).toBeLessThan(0.5);
    await drag(page, [m.x + 30, m.y + 8], [m.x + 130, m.y + 48], true); const n = await rect(page); expect(Math.abs(n.x - m.x - 100)).toBeLessThan(1.5); expect(Math.abs(n.y - m.y - 40)).toBeLessThan(1.5);
    await page.evaluate(() => { profile.settings.hullPlace = "ship"; hullPaint(); }); expect((await rect(page)).x).toBeCloseTo(100, 0);
    await page.evaluate(() => { profile.settings.hullPlace = "hud"; hullPaint(); }); expect((await rect(page)).x).toBeCloseTo(1308, 0);
  });

  // AdobeWan, 2026-12-29: "ask the user whether they wish to move them only for one layout or for all", then "put the health indicators in the layer
  // UI on an 'All Interfaces' Group" and "a user may not remember weeks after the fact that they moved a thing".
  const own = page => page.evaluate(() => [profile.settings.hullOwn, profile.settings.hullAt].map(v => v === undefined ? null : JSON.parse(JSON.stringify(v))));
  const layers = page => page.evaluate(() => { renderLayers(); return [...document.querySelectorAll("#layers .lhead, #layers .lrow")].map(e => e.matches(".lhead") ? "# " + e.textContent : e.querySelector(".nm").textContent + (e.querySelector(".moved") ? " (Moved)" : "")); });
  const scope = (page, name) => page.locator("#panel").getByRole("group", { name: "Where Hull and Shield moves count" }).getByRole("button", { name });
  const go = (page, name) => page.evaluate(n => { switchLayout(profile.layouts.list.find(e => e.name === n).id); }, name);
  const row = page => page.locator('#layers .lrow[data-id="@hull"]'), named = page => page.evaluate(() => { activeLayout().name = "First"; });

  test("Layers shows it under All Profiles, marked once it is moved; dragged under the profile's name it gets its own spot there", async ({ app, page }) => {
    await start(app, page); await named(page); const a = await rect(page), x = async () => (await rect(page)).x - a.x;
    expect((await layers(page)).slice(0, 3)).toEqual(["# All Profiles", "Hull and Shield", "Hull"]);
    await drag(page, [a.x + 30, a.y + 8], [a.x + 130, a.y + 58], true); const spot = { bar: { x: 988, y: 664, size: 1 } };
    expect(await own(page)).toEqual([null, spot]); expect((await layers(page))[1]).toBe("Hull and Shield (Moved)");
    await page.evaluate(() => { duplicateLayout(profile.layouts.active); activeLayout().name = "Second"; }); expect(await x(), "it counts in every profile").toBe(100);
    await row(page).dragTo(page.locator('#layers .lhead[data-scope="one"]')); expect(await x(), "nothing moves on the screen").toBe(100); expect(await own(page)).toEqual([spot, spot]);
    expect((await layers(page)).slice(0, 3)).toEqual(["# All Profiles", "# Second", "Hull and Shield (Moved)"]); await page.evaluate(() => { hullMove({ x: hullSpot().x + 50 }); save(); });
    await go(page, "First"); expect(await x(), "the others stay").toBe(100); await page.evaluate(() => { hullMove({ x: hullSpot().x - 80 }); save(); }); await go(page, "Second"); expect(await x(), "and so does its own spot").toBe(150);
    await app.flushSave(); const saved = await app.storedProfile(); expect(await page.evaluate(p => { const n = normalize(p); return [n.settings.hullOwn.bar.x, n.settings.hullAt.bar.x]; }, saved), "saved, and read back").toEqual([1038, 908]);
    await row(page).dragTo(page.locator('#layers .lhead[data-scope="all"]')); expect((await own(page))[0]).toBeNull(); await go(page, "First"); expect(await x(), "back under All Profiles, its spot is everyone's").toBe(150);
  });

  test("the first move asks once, This Profile or All Profiles; no other profile changes before the answer, and one Undo takes the move back", async ({ app, page }) => {
    await start(app, page, { hullAsked: undefined }); const a = await rect(page), ask = page.locator("#confirm.open"), spot = { bar: { x: 988, y: 664, size: 1 } }; await page.waitForTimeout(450);
    await page.mouse.click(a.x + 30, a.y + 8); await page.waitForTimeout(900); await expect(ask, "a click asks nothing").toHaveCount(0);
    await page.mouse.move(a.x + 30, a.y + 8); await page.mouse.down(); await page.keyboard.down("Alt"); await page.mouse.move(a.x + 130, a.y + 58, { steps: 4 }); await page.waitForTimeout(1000);
    await expect(ask, "not while the hand is on it").toHaveCount(0); await page.mouse.up(); await page.keyboard.up("Alt"); await expect(ask).toBeVisible(); expect(await own(page)).toEqual([spot, null]);
    await ask.getByRole("button", { name: "All Profiles" }).click(); await expect.poll(() => own(page)).toEqual([null, spot]); expect((await layers(page))[1]).toBe("Hull and Shield (Moved)");
    await page.evaluate(() => { undo(); }); expect(await rect(page), "one Undo").toEqual(a);
    await page.evaluate(() => { setSelection(["@hull"]); hullMove({ x: 300 }); save(); }); await ask.getByRole("button", { name: "This Profile" }).click(); await expect.poll(async () => (await own(page)).map(o => !!o)).toEqual([true, false]);
    await page.evaluate(() => { hullMove({ x: 400 }); save(); }); await page.waitForTimeout(900); await expect(ask, "asked once").toHaveCount(0);
  });

  test("the side panel's switch does the same, Reset takes back only the spot in use, and Undo takes the switch back", async ({ app, page }) => {
    await start(app, page, { hullAt: { bar: { x: 988, y: 664, size: 1 } } }); await named(page); await page.evaluate(() => { duplicateLayout(profile.layouts.active); activeLayout().name = "Second"; setSelection(["@hull"]); }); const x0 = (await rect(page)).x;
    await expect(scope(page, "All Profiles")).toHaveAttribute("aria-pressed", "true"); await scope(page, "This Profile").click(); await expect(scope(page, "This Profile")).toHaveAttribute("aria-pressed", "true");
    expect((await layers(page))[2]).toBe("Hull and Shield (Moved)"); await page.waitForTimeout(450); await page.evaluate(() => { hullMove({ x: hullSpot().x + 50 }); save(); }); await page.waitForTimeout(450);
    await scope(page, "All Profiles").click(); expect((await own(page))[1].bar.x).toBe(1038); await page.evaluate(() => { undo(); }); expect((await own(page)).map(o => o.bar.x)).toEqual([1038, 988]);
    await page.evaluate(() => { setSelection(["@hull"]); }); const reset = page.locator("#panel").getByRole("button", { name: "Reset Position and Size" });
    await reset.click(); expect((await rect(page)).x, "back to the shared spot").toBe(x0); await reset.click(); expect(await own(page)).toEqual([null, null]); expect((await layers(page))[1]).toBe("Hull and Shield");
  });

  // AdobeWan, 2026-12-29: "Any layers that are grouped should have the contained items within", then "select the combined and have an option to
  // 'separate hull and shields' into two layers".
  const press = (page, name) => page.locator("#panel").getByRole("button", { name, exact: true }).click();
  const drawn = page => page.evaluate(() => Object.fromEntries(["hull", "shield"].map(k => { const r = document.querySelector(`#hull .hs-${k} :is(.hs-t, .hs-sign, .hs-v)`).getBoundingClientRect(); return [k, [r.x, r.y, r.width].map(v => Math.round(v * 10) / 10)]; })));

  test("Layers folds Hull and Shield open to its two parts, and each row picks its own", async ({ app, page }) => {
    await start(app, page); await named(page);
    expect((await layers(page)).slice(0, 5)).toEqual(["# All Profiles", "Hull and Shield", "Hull", "Shield", "# First"]);
    await page.locator('#layers .lrow[data-id="@hull.shield"]').click(); expect(await page.evaluate(() => [...selected])).toEqual(["@hull.shield"]);
    expect(await page.evaluate(() => [...document.querySelectorAll('#layers .lrow.sel')].map(r => r.dataset.id))).toEqual(["@hull.shield"]);
    await page.locator('#layers .lrow[data-id="@hull"]').click(); expect(await page.evaluate(() => [...document.querySelectorAll('#layers .lrow.sel')].map(r => r.dataset.id)), "as a group's rows: its own is lit").toEqual(["@hull"]);
    await page.locator('#layers [data-fold="@hull"]').click(); expect((await layers(page)).slice(0, 3)).toEqual(["# All Profiles", "Hull and Shield", "# First"]);
  });

  for (const place of ["arcs", "sides", "bar", "ship", "hud"]) test(`separated on ${place}: nothing jumps, one is dragged and resized without the other, it holds in flight and saved, and Combine brings the pair back`, async ({ app, page }) => {
    const l = await start(app, page, { hullPlace: place, smartGuides: false }); const say = () => l.say({ shield: 0.6, faces: [0.6], health: 0.8 }); say(); await shows(page, { hull: "80%", shield: "60%" });
    await page.evaluate(() => setSelection(["@hull"])); const a = await drawn(page); await press(page, "Separate Hull and Shield"); const b = await drawn(page);
    expect(b.hull, "Hull stays").toEqual(a.hull); expect(b.shield, "so does Shield, but for the room its own border needs on the bar").toEqual([a.shield[0], a.shield[1] - (place === "bar" ? 20 : 0), a.shield[2]]);
    expect((await layers(page)).slice(1, 3)).toEqual(["Hull", "Shield"]);
    const grab = await page.evaluate(() => { const e = document.querySelector("#hull .hs-shield :is(.hs-v)"), r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await drag(page, grab, [grab[0] - 60, grab[1] + 90], true); const c = await drawn(page);
    expect(await page.evaluate(() => [...selected])).toEqual(["@hull.shield"]); expect(c.hull, "Hull doesn't move").toEqual(b.hull);
    expect(Math.abs(c.shield[0] - b.shield[0] + 60)).toBeLessThan(1); expect(Math.abs(c.shield[1] - b.shield[1] - 90)).toBeLessThan(1);
    expect((await layers(page)).slice(1, 3)).toEqual(["Hull", "Shield (Moved)"]);
    await page.evaluate(() => { const o = hullOf("@hull.shield"); o.size = 1.5; save(); syncSelectionClasses(); }); const d = await drawn(page); expect(d.shield[2] / c.shield[2]).toBeCloseTo(1.5, 1); expect(d.hull).toEqual(b.hull);
    const box = await page.evaluate(() => { const r = document.querySelector("#hull .hs-shield > .hs-box").getBoundingClientRect(), h = document.querySelector("#resize").getBoundingClientRect(); return [r.x - h.x, r.y - h.y, r.width - h.width, r.height - h.height].map(Math.abs); });
    for (const v of box) expect(v, "the handles are on what is drawn").toBeLessThan(1);
    await page.evaluate(() => setEditing(false)); expect(await drawn(page), "the same in flight").toEqual(d);
    await app.flushSave(); const saved = await app.storedProfile(); expect(await page.evaluate(([p, k]) => normalize(p).settings.hullAt[k].parts, [saved, place])).toEqual({ hull: {}, shield: { x: expect.any(Number), y: expect.any(Number), size: 1.5 } });
    await page.evaluate(() => { setEditing(true); setSelection(["@hull.shield"]); }); await press(page, "Reset Position and Size"); expect(await drawn(page)).toEqual(b);
    await press(page, "Combine Hull and Shield"); expect(await drawn(page)).toEqual(a); expect(await own(page)).toEqual([null, null]);
  });

  // AdobeWan, 2026-12-30: "I can't right click them to ungroup in the ingame version, and double clicking on the elements should select the sub-elements", "the 'all
  // profiles' elements don't follow the same rules", and on the card, for a part moved by itself: "Stay grouped".
  const picked = page => page.evaluate(() => [...selected]), menu = page => page.evaluate(() => [...document.querySelectorAll("#ctx button")].map(b => b.childNodes[0].textContent));
  const on = (page, k) => page.evaluate(k => { const r = document.querySelector(`#hull .hs-${k} > .hs-v, #hull .hs-${k} .hs-v`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, k);
  const near = (a, b, why) => a.forEach((v, i) => expect(Math.abs(v - b[i]), `${why}: ${a} and ${b}`).toBeLessThan(0.3));
  for (const place of ["arcs", "sides", "bar", "ship", "hud"]) test(`a group like any other on ${place}: double-click picks one part, moved alone it stays grouped, the pair moves both, Esc steps out`, async ({ app, page }) => {
    const l = await start(app, page, { hullPlace: place, smartGuides: false }); await named(page); l.say({ shield: 0.6, faces: [0.6], health: 0.8 }); await shows(page, { hull: "80%", shield: "60%" }); await page.evaluate(() => setSelection([]));
    const s0 = await on(page, "shield"), a = await drawn(page); await page.mouse.click(...s0); expect(await picked(page), "one click: the pair").toEqual(["@hull"]); await page.waitForTimeout(600);
    await page.evaluate(() => setSelection([])); await page.mouse.dblclick(...s0); expect(await picked(page)).toEqual(["@hull.shield"]); expect(await drawn(page), "picking moves nothing").toEqual(a);
    await page.mouse.click(...await on(page, "hull")); expect(await picked(page), "inside, a click picks the other part").toEqual(["@hull.hull"]); await page.mouse.click(...s0);
    const fits = await page.evaluate(() => { const b = document.querySelector("#hull .hs-shield .hs-box").getBoundingClientRect(), z = document.querySelector("#resize").getBoundingClientRect(); return [b.x - z.x, b.y - z.y, b.width - z.width].map(Math.abs); }); for (const v of fits) expect(v, "the handles are on its outline: " + fits + await picked(page)).toBeLessThan(3);
    await drag(page, s0, [s0[0] - 40, s0[1] - 60], true); const b = await drawn(page); near(b.shield, [a.shield[0] - 40, a.shield[1] - 60, a.shield[2]], "Shield follows the hand"); near(b.hull, a.hull, "Hull stays");
    expect(await page.evaluate(() => [!!hullSplit(), hullIds()])).toEqual([false, ["@hull"]]); expect((await layers(page)).slice(0, 4)).toEqual(["# All Profiles", "Hull and Shield (Moved)", "Hull", "Shield (Moved)"]);
    await page.keyboard.press("Escape"); expect(await picked(page), "back to the pair").toEqual(["@hull"]); await page.keyboard.press("Shift+ArrowRight"); let c = await drawn(page); for (const k of ["hull", "shield"]) near(c[k], [b[k][0] + 10, b[k][1], b[k][2]], k + " moves with the pair");
    const h = await on(page, "hull"); await page.waitForTimeout(600); await drag(page, h, [h[0] + 30, h[1] - 20], true); const d = await drawn(page); for (const k of ["hull", "shield"]) near(d[k], [c[k][0] + 30, c[k][1] - 20, c[k][2]], k + " dragged with the pair");
    const gap = v => [v.shield[0] - v.hull[0], v.shield[1] - v.hull[1]], size = await page.evaluate(() => { const o = hullOf("@hull"), was = o.size; o.size = was * 1.2; save(); return o.size / was; }); c = await drawn(page); for (const i of [0, 1]) expect(Math.abs(gap(c)[i] - gap(d)[i] * size), "one growth for both").toBeLessThan(0.8);
    await app.flushSave(); const saved = await app.storedProfile(); const kept = await page.evaluate(([p, q]) => [normalize(p).settings.hullAt[q], profile.settings.hullAt[q]], [saved, place]); expect(kept[0].grouped).toBe(true); expect(kept[0], "saved, and read back").toEqual(kept[1]);
    await page.evaluate(() => { setSelection([]); setEditing(false); }); l.say({ shield: 0.6, faces: [0.6], health: 0.8 }); near((await drawn(page)).shield, c.shield, "the same in flight"); await page.evaluate(() => setEditing(true));
    await page.evaluate(() => setSelection(["@hull.shield"])); await page.keyboard.press("Control+Shift+g"); expect(await page.evaluate(() => !!hullSplit())).toBe(true); expect(await picked(page), "still Shield").toEqual(["@hull.shield"]); const e = await drawn(page); for (const k of ["hull", "shield"]) near(e[k], c[k], k + ": separating moves nothing");
    await page.keyboard.press("Control+g"); expect(await page.evaluate(() => [hullParts(), hullIds()])).toEqual([null, ["@hull"]]);
  });

  for (const app2 of ["OBS", "In-Game"]) test(`right-click in ${app2}, on the canvas, on the handles and in Layers: Separate and the other actions, as on a group`, async ({ app, page }) => {
    if (app2 === "In-Game") await page.addInitScript(() => { window.ipc = { postMessage() {} }; });
    await page.setViewportSize({ width: 1920, height: 1080 }); const l = await link(page);
    await open(app, page, { profile: V({ hullShield: true, hullPlace: "arcs", hullAsked: true }), query: app2 === "In-Game" ? "?ingame&edit" : "?edit" }); expect(await page.evaluate(() => IN_GAME)).toBe(app2 === "In-Game");
    await page.evaluate(() => setEditing(true)); l.say({ shield: 0.6, health: 0.8 }); await shows(page, { hull: "80%", shield: "60%" }); await page.evaluate(() => setSelection([]));
    const s0 = await on(page, "shield"), tail = ["Bring to Front", "Send to Back", "Turn Off Status Overlays"], all = ["Rename", "Select Just Shield", "Separate Hull and Shield", "Reset Position and Size", ...tail], alone = all.filter(n => !/^Select/.test(n)); await page.mouse.click(...s0, { button: "right" }); expect(await picked(page)).toEqual(["@hull"]); expect(await menu(page)).toEqual(all);
    await page.locator("#ctx button", { hasText: "Select Just Shield" }).click(); expect(await picked(page)).toEqual(["@hull.shield"]); await page.mouse.click(...s0, { button: "right" }); expect(await picked(page)).toEqual(["@hull.shield"]); expect(await menu(page)).toEqual(["Rename", "Separate Hull and Shield", ...tail]); await page.keyboard.press("Escape");
    await page.evaluate(() => setSelection(["@hull"])); const z = await page.evaluate(() => { const r = document.querySelector("#resize i[data-c=se]").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await page.mouse.click(...z, { button: "right" }); expect(await menu(page), "on a handle").toEqual(all); await page.keyboard.press("Escape");
    await page.keyboard.press("Shift+F10"); expect(await menu(page), "Shift+F10").toEqual(alone); await page.keyboard.press("Escape"); await page.evaluate(() => setSelection([]));
    await page.locator('#layers .lrow[data-id="@hull"]').click({ button: "right" }); expect(await menu(page), "its row").toEqual(alone); await page.locator("#ctx button", { hasText: "Separate" }).click(); expect(await page.evaluate(() => hullIds().length)).toBe(2);
    await page.mouse.click(...await on(page, "shield"), { button: "right" }); expect(await picked(page)).toEqual(["@hull.shield"]); expect(await menu(page)).toEqual(["Rename", "Combine Hull and Shield", "Reset Position and Size", ...tail]); await page.locator("#ctx button", { hasText: "Combine" }).click(); expect(await picked(page)).toEqual(["@hull"]);
  });

  test("Reset on a part takes back only its own move, and the last one makes the pair whole; Undo takes back a part's first move", async ({ app, page }) => {
    await start(app, page, { hullPlace: "bar" }); await named(page); const a = await drawn(page); await page.evaluate(() => { setSelection(["@hull.shield"]); }); await page.waitForTimeout(450); await page.keyboard.press("Shift+ArrowUp"); expect(await drawn(page)).toEqual({ hull: a.hull, shield: [a.shield[0], a.shield[1] - 10, a.shield[2]] });
    await page.keyboard.press("Control+z"); expect(await drawn(page)).toEqual(a); await page.keyboard.press("Control+y"); await page.evaluate(() => setSelection(["@hull.shield"])); await press(page, "Reset Position and Size"); expect(await drawn(page)).toEqual(a); expect(await page.evaluate(() => profile.settings.hullAt)).toBeUndefined();
  });

  test("a pair the pilot moved separates where it is and combines back there, and Undo takes the button back", async ({ app, page }) => {
    await start(app, page, { hullPlace: "arcs", hullAt: { arcs: { x: 700, y: 300, size: 1.2 } } }); await page.evaluate(() => setSelection(["@hull"])); const a = await drawn(page);
    await press(page, "Separate Hull and Shield"); expect(await drawn(page)).toEqual(a);
    await page.waitForTimeout(450); await page.evaluate(() => { const o = hullOf("@hull.hull"); o.x -= 200; save(); }); expect(await drawn(page)).not.toEqual(a); await page.waitForTimeout(450);
    await press(page, "Combine Hull and Shield"); expect(await drawn(page)).toEqual(a); expect((await own(page))[1]).toEqual({ arcs: { x: 700, y: 300, size: 1.2 } });
    await page.evaluate(() => { undo(); }); expect(await page.evaluate(() => hullIds().length), "separated again").toBe(2); expect(await page.evaluate(() => [...selected].every(id => hullIds().includes(id)))).toBe(true);
  });

  test("separated before any move: the first move of one part asks as ever, and dragging either row in Layers takes both along", async ({ app, page }) => {
    await start(app, page, { hullPlace: "arcs", hullAsked: undefined }); await named(page); await page.evaluate(() => setSelection(["@hull"])); await press(page, "Separate Hull and Shield");
    const ask = page.locator("#confirm.open"); await page.waitForTimeout(900); await expect(ask, "the button asks nothing").toHaveCount(0);
    await page.evaluate(() => { hullOf("@hull.shield").x += 40; save(); }); await ask.getByRole("button", { name: "All Profiles" }).click(); const spot = { arcs: { parts: { hull: {}, shield: { x: 1100, y: expect.any(Number), size: 1 } } } };
    await expect.poll(() => own(page)).toEqual([null, spot]); const a = await drawn(page);
    await page.locator('#layers .lrow[data-id="@hull.hull"]').dragTo(page.locator('#layers .lhead[data-scope="one"]')); expect(await own(page)).toEqual([spot, spot]); expect(await drawn(page)).toEqual(a);
    expect((await layers(page)).slice(0, 4)).toEqual(["# All Profiles", "# First", "Hull", "Shield (Moved)"]);
  });

  test("separated in one profile, the others keep the pair, and so does another Position", async ({ app, page }) => {
    await start(app, page, { hullPlace: "arcs", hullAt: { arcs: { parts: { hull: { x: 600, y: 420, size: 1 }, shield: "odd" } } } }); await named(page);
    expect(await page.evaluate(() => hullSplit())).toEqual({ hull: { x: 600, y: 420, size: 1 }, shield: {} });
    await page.evaluate(() => { duplicateLayout(profile.layouts.active); activeLayout().name = "Second"; setSelection(["@hull.hull"]); }); await scope(page, "This Profile").click();
    await press(page, "Combine Hull and Shield"); expect(await page.evaluate(() => hullSplit()), "combined here, though every profile's are separated").toBeNull();
    await go(page, "First"); expect(await page.evaluate(() => !!hullSplit())).toBe(true); await page.evaluate(() => { profile.settings.hullPlace = "bar"; hullPaint(); }); expect(await page.evaluate(() => hullSplit())).toBeNull();
  });

  test("separated on the bar, each has the ship's own border, and no two of them touch on any ship", async ({ app, page }) => {
    await start(app, page, { hullAt: { bar: { parts: { hull: {}, shield: {} } } } });
    const bad = await page.evaluate(() => [null, ...SHIP_TEMPLATES].filter(t => {
      activeLayout().preset = t ? t.id : null; hullPaint(); const f = [...document.querySelectorAll("#hull .hs-part > .hs-frame svg")]; if (f.length !== 2) return true;
      const [s, h] = f.map(v => { let top = 1e9, bottom = -1e9; for (const p of v.querySelectorAll('[stroke-width]:not([stroke^="rgba(0,0,0"])')) { const r = p.getBoundingClientRect(), w = p.getAttribute("stroke-width") / 2; top = Math.min(top, r.top - w); bottom = Math.max(bottom, r.bottom + w); } return { top, bottom }; });
      return s.bottom > h.top;
    }).map(t => t ? t.name : "no ship"));
    expect(bad).toEqual([]);
  });

  // AdobeWan, 2026-12-29: "make the number of segments and bar width configurable. As default, make the side bars as thin as the arc bars are currently."
  const bars = page => page.evaluate(() => Object.fromEntries(["hull", "shield"].map(k => { const p = document.querySelector("#hull .hs-" + k), t = p.querySelector(".hs-t"), line = !t && p.querySelector(".hs-lit"), cs = e => getComputedStyle(e);
    const across = e => { const b = e.getBBox(); let n = 0; for (let x = b.x; x < b.x + b.width; x += 0.05) n += e.isPointInFill(new DOMPoint(x, 0)); return Math.round(n / 20); };   // as drawn, at the arc's middle
    return [k, { n: line ? (p.querySelector(".hs-cuts").getAttribute("d").match(/M/g) || []).length + 1 : Math.round((t.offsetWidth) / parseFloat(cs(p).getPropertyValue("--hs-seg"))), w: line ? across(p.querySelector(".hs-gone")) : t.offsetHeight }]; })));
  const slide = (page, name, v) => page.locator("#panel").getByRole("slider", { name, exact: true }).fill(String(v));

  test("Sides picked now are as thin as Arcs; a layout that had them keeps its 8 px until Sides is picked again", async ({ app, page }) => {
    await start(app, page, { hullPlace: "sides" }); expect(await bars(page)).toEqual({ hull: { n: 10, w: 8 }, shield: { n: 5, w: 8 } });
    await page.click("#theme-btn"); await page.locator('#theme-win [aria-label="Status Overlays Position"] [data-v="sides"]').click(); expect(await bars(page)).toEqual({ hull: { n: 10, w: 4 }, shield: { n: 5, w: 4 } });
    expect(await page.evaluate(() => normalize(JSON.parse(JSON.stringify(profile))).settings.hullBars)).toEqual({ sides: { hull: { w: 4 }, shield: { w: 4 } } });
    await page.evaluate(() => setSelection(["@hull"])); const pick = page.locator('#panel [aria-label="Hull and Shield Look"]'), w = async look => { await pick.locator(`[data-v="${look}"]`).click(); return page.evaluate(() => ["hull", "shield"].map(k => hullBar(k).w)); };   // each look has its own width
    expect([await w("ring"), await w("gauge"), await w("band")]).toEqual([[3, 3], [4, 4], [4, 4]]);
    await page.locator('#theme-win [aria-label="Status Overlays Position"] [data-v="bar"]').click(); await expect(pick, "Bar has one look").toHaveCount(0);
  });

  // "put the 'Look' controls for the hull and shield in the menu when you have hull, shield, and hull and shield layers selected" (AdobeWan, 2026-12-31).
  test("Look is in the panel of Hull, of Shield and of both, on either tab, and nowhere else", async ({ app, page }) => {
    await start(app, page, { hullPlace: "arcs", hullLine: "ring" }); const tiles = page.locator('[aria-label="Hull and Shield Look"]'), on = tiles.locator('[aria-pressed="true"], [aria-checked="true"]');
    await page.click("#theme-btn"); await expect(page.locator("#theme-win .boost-row .tiles")).not.toHaveCount(0); await expect(page.locator("#theme-win").getByText("Gauge", { exact: true })).toHaveCount(0); await page.keyboard.press("Escape");
    for (const [split, ids, look] of [[false, ["@hull"], "gauge"], [true, ["@hull.hull"], "band"], [true, ["@hull.shield"], "ring"], [true, ["@hull.hull", "@hull.shield"], "gauge"]]) {
      await page.evaluate(([split, ids]) => { if (!!hullSplit() !== split) hullToggle(); setSelection(ids); }, [split, ids]);
      for (const name of ids.length > 1 ? ["Layout"] : ["Style", "Layout"]) { await page.locator("#panel [role=tab]", { hasText: name }).click(); await expect(tiles, ids + " " + name).toHaveCount(1); }
      await tiles.locator(`[data-v="${look}"]`).click(); await expect(on).toHaveAttribute("data-v", look); expect(await page.evaluate(() => ["hull", "shield"].map(k => document.querySelector("#hull .hs-" + k).className.match(/hs-(ring|band|gauge)/)[1]))).toEqual([look, look]);
    }
  });

  for (const place of ["arcs", "sides", "bar", "ship"]) test(`Segments and Bar Width on ${place}: one width for the pair, its own for each part once separated, and Reset Bars`, async ({ app, page }) => {
    await start(app, page, { hullPlace: place }); await page.evaluate(() => { hullThin(); hullPaint(); setSelection(["@hull"]); }); const a = await bars(page), r = await rect(page);
    await slide(page, "Hull Segments", 4); await slide(page, "Shield Segments", 1); await slide(page, "Bar Width", 6); expect(await bars(page)).toEqual({ hull: { n: 4, w: 6 }, shield: { n: 1, w: 6 } });
    if (place === "bar") { const q = await rect(page); expect([q.x, q.w, q.y + q.h], "centered as before, its lower edge where it was").toEqual([r.x, r.w, r.y + r.h]); }
    await press(page, "Separate Hull and Shield"); await slide(page, "Bar Width", 11); expect(await bars(page), "Hull is selected").toEqual({ hull: { n: 4, w: 11 }, shield: { n: 1, w: 6 } });
    await page.locator('#layers .lrow[data-id="@hull.shield"]').click(); await slide(page, "Segments", 9); expect((await bars(page)).shield).toEqual({ n: 9, w: 6 });
    await app.flushSave(); const saved = await app.storedProfile(); expect(await page.evaluate(([p, k]) => normalize(p).settings.hullBars[k], [saved, place])).toEqual({ hull: { n: 4, w: 11 }, shield: { n: 9, w: 6 } });
    await press(page, "Reset Bars"); expect(await bars(page), "only Shield's").toEqual({ hull: { n: 4, w: 11 }, shield: a.shield });
    expect(await page.evaluate(k => normalize({ ...profile, settings: { ...profile.settings, hullBars: { [k]: { hull: { n: 99, w: "wide" }, shield: "x" }, hud: { hull: { n: 2 } } } } }).settings.hullBars, place), "odd values are held to the limits or dropped").toEqual({ [place]: { hull: { n: 20 } } });
  });

  test("the numbers by the crosshair have no bars to set", async ({ app, page }) => {
    await start(app, page, { hullPlace: "hud" }); await page.evaluate(() => setSelection(["@hull"])); await expect(page.locator("#panel").getByRole("button", { name: "Separate Hull and Shield" })).toBeVisible(); await expect(page.locator("#sec-hullbars")).toHaveCount(0);
  });

  test("a corner of Arcs and Sides resizes them around the crosshair", async ({ app, page }) => {
    await start(app, page, { hullPlace: "arcs", smartGuides: false });
    for (const place of ["arcs", "sides"]) {
      await page.evaluate(p => { profile.settings.hullPlace = p; hullPaint(); setSelection(["@hull"]); placeResize(); }, place); const b = await rect(page), se = await page.locator('#resize i[data-c="se"]').boundingBox(), c = [se.x + 4, se.y + 4];
      await drag(page, c, [c[0] - 60, c[1] - 40]); const d = await rect(page); expect(d.w, place).toBeLessThan(b.w); expect(d.x + d.w / 2, place).toBeCloseTo(960, 1); expect(d.y + d.h / 2, place).toBeCloseTo(540, 1);
    }
  });

  test("there is one of it, so no Duplicate, and it joins no group of widgets; Delete turns it off and Undo turns it on", async ({ app, page }) => {
    await start(app, page); const was = await page.evaluate(() => JSON.stringify(profile.widgets)), box = await rect(page);
    await page.mouse.click(box.x + 30, box.y + 8); await page.keyboard.press("Control+d"); await page.keyboard.press("Control+g"); await page.keyboard.press("Control+]");
    expect(await page.evaluate(() => [...selected])).toEqual(["@hull"]);
    await page.locator('.widget[data-id="l"]').click({ modifiers: ["Shift"] }); expect(await page.evaluate(() => [...selected].sort())).toEqual(["@hull", "l"]); await page.keyboard.press("Control+g"); expect(await page.evaluate(() => profile.widgets.some(w => w.group))).toBe(false); await page.keyboard.press("Escape");
    await page.mouse.click(box.x + 30, box.y + 8); await page.keyboard.press("Delete"); expect(await seen(page)).toBeNull(); await expect(page.locator("#layers .lrow", { hasText: "Hull and Shield" })).toHaveCount(0);
    expect(await page.evaluate(() => JSON.stringify(profile.widgets))).toBe(was); expect(await page.evaluate(() => profile.settings.hullShield)).toBe(false);
    await page.keyboard.press("Control+z"); await shows(page, { hull: "84%", shield: "62%" });
    await page.evaluate(() => setEditing(false)); expect(await page.evaluate(() => getComputedStyle(document.querySelector("#hull")).pointerEvents), "clicks pass through in flight").toBe("none");
  });
});

// AdobeWan, 2026-12-30: "hull and shield becomes editable like the other widgets".
test.describe("a name, a style, an order and a selection like any widget's", () => {
  const start = async (app, page, settings) => {
    await page.setViewportSize({ width: 1920, height: 1080 }); const l = await link(page); await open(app, page, { profile: V({ hullShield: true, gridSnap: false, smartGuides: false, hullAsked: true, ...settings }) });
    await page.evaluate(() => { setEditing(true); }); await shows(page, { hull: "84%", shield: "62%" }); return l;
  };
  const pick = (page, ...ids) => page.evaluate(ids => setSelection(ids), ids), set = page => page.evaluate(() => JSON.parse(JSON.stringify(profile.settings)));
  const rects = page => page.evaluate(() => Object.fromEntries([["hull", document.querySelector("#hull")], ...[...document.querySelectorAll("#stage .widget")].map(e => [e.dataset.id, e])].map(([k, e]) => { const r = e.getBoundingClientRect(); return [k, [r.x, r.y]]; })));
  const front = page => page.evaluate(() => { const a = document.querySelector("#hull"), w = document.querySelector('.widget[data-id="l"]'); return a.parentNode.id + (a.compareDocumentPosition(w) & 4 ? " behind" : " in front"); });
  const tab = (page, name) => page.locator("#panel [role=tab]", { hasText: name }).click();

  test("Rename: in the panel, with F2 in Layers and on the screen, in every profile; empty is its own name again", async ({ app, page }) => {
    await start(app, page, { hullPlace: "hud" }); await pick(page, "@hull.hull"); await page.locator("#panel .p-head input").fill("Hit Points");
    const names = () => page.locator("#hull .hs-n").allInnerTexts(); await expect.poll(async () => (await names()).map(n => n.toLowerCase())).toEqual(["shield", "hit points"]);
    const clear = await page.evaluate(() => [...document.querySelectorAll("#hull .hs-l")].map(l => { const n = l.querySelector(".hs-n"), r = document.createRange(); r.selectNodeContents(n); return l.querySelector(".hs-v").getBoundingClientRect().left - r.getBoundingClientRect().right; })); expect(Math.min(...clear), "a long name never runs into its percent").toBeGreaterThan(3);
    await expect(page.locator('#layers .lrow[data-id="@hull.hull"]')).toContainText("Hit Points");
    await pick(page, "@hull"); await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press("F2"); await page.keyboard.type("My Ship"); await page.keyboard.press("Enter"); await expect(page.locator('#layers .lrow[data-id="@hull"]')).toContainText("My Ship");
    await page.evaluate(() => newLayout("Second")); expect((await set(page)).hullNames).toEqual({ hull: "Hit Points", pair: "My Ship" });
    await pick(page, "@hull.hull"); await page.locator("#panel .p-head input").fill(""); expect((await set(page)).hullNames).toEqual({ pair: "My Ship" });
  });

  test("Style: nothing is drawn until it is asked for; a background goes behind it, also in flight, and Reset Style takes it away", async ({ app, page }) => {
    const l = await start(app, page, { hullPlace: "ship" }), plate = page.locator("#hull > .hs-plate"); await expect(page.locator("#hull .hs-plate")).toHaveCount(0);
    await pick(page, "@hull"); await tab(page, "Style"); await page.locator("#panel .trow", { hasText: "Behind both" }).locator(".lab").click(); await expect(plate).toHaveCount(1);
    const at = () => page.evaluate(() => { const a = document.querySelector("#hull"), p = document.querySelector("#hull > .hs-plate"); return [p.offsetLeft, p.offsetTop, p.offsetLeft + p.offsetWidth - a.offsetWidth, p.offsetTop + p.offsetHeight - a.offsetHeight]; }); expect(await at(), "8 px of padding all around").toEqual([-8, -8, 8, 8]);
    await page.evaluate(() => { hullPlate().bg = "#123456"; hullPlate().bgAlpha = 100; hullPlate("hull").on = true; hullPaint(); save(); setEditing(false); }); l.say({ shield: 0.5, faces: [0.5], health: 0.9 }); await shows(page, { hull: "90%", shield: "50%" });
    expect(await at()).toEqual([-8, -8, 8, 8]); await expect(page.locator("#hull .hs-plate")).toHaveCount(2); expect(await page.evaluate(() => document.querySelector("#hull > .hs-plate").innerHTML.replace(/\s/g, "").includes("18,52,86"))).toBe(true);
    const saved = await page.evaluate(() => normalize(JSON.parse(snapOf())).settings.hullPlates); expect(saved).toEqual({ pair: { on: true, bg: "#123456", bgAlpha: 100 }, hull: { on: true } });
    await page.evaluate(() => { setEditing(true); setSelection(["@hull"]); }); await tab(page, "Style"); await page.locator("#panel").getByRole("button", { name: "Reset Style" }).click(); await expect(plate).toHaveCount(0); expect((await set(page)).hullPlates).toEqual({ hull: { on: true } });
  });

  test("on Arcs and Sides a background for both goes behind each, mirrored, and never over the crosshair; one can have its own", async ({ app, page }) => {
    await start(app, page, { hullPlates: { pair: { on: true, bgAlpha: 100 } } });
    for (const place of ["arcs", "sides"]) for (const line of ["ring", "band", "gauge"]) {
      const got = await page.evaluate(([p, l]) => { profile.settings.hullPlace = p; profile.settings.hullLine = l; hullPaint(); return [...document.querySelectorAll("#hull .hs-plate")].map(e => { const r = e.getBoundingClientRect(), t = e.parentNode.querySelector(".hs-lit").getBoundingClientRect(); return { l: r.left - 960, r: r.right - 960, t: r.top, b: r.bottom, over: r.left < t.left && r.right > t.right && r.top < t.top && r.bottom > t.bottom }; }); }, [place, line]);
      expect(got, place + line).toHaveLength(2); expect(got[0].l).toBeCloseTo(-got[1].r, 1); expect(got[0].r).toBeCloseTo(-got[1].l, 1); expect(Math.min(...got.map(g => Math.min(Math.abs(g.l), Math.abs(g.r))))).toBeGreaterThan(64); expect(got.every(g => g.over)).toBe(true);
    }
    await page.evaluate(() => { hullPlate("hull").on = false; hullPaint(); }); await expect(page.locator("#hull .hs-plate")).toHaveCount(1); expect(await page.evaluate(() => hullPlate("shield").on)).toBe(true);
  });

  test("Corner size starts at the corners Hull and Shield has and moves them, its background included; back there, nothing is left of it", async ({ app, page }) => {
    await page.addInitScript(() => localStorage.setItem("joi.sections", JSON.stringify({ border: true }))); await start(app, page, { hullPlace: "bar" });
    const slider = page.locator('#panel input[aria-label="Corner size"]'), to = v => slider.evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); }, v);
    const cut = () => page.evaluate(() => [...new Set([...document.querySelectorAll("#hull > .hs-plate path")].map(p => p.getAttribute("d")).filter(d => d.endsWith("Z")).map(d => +d.match(/^M([\d.]+)/)[1]))]), saved = () => page.evaluate(() => (hullPlates().pair.frame || {}).cs);
    for (const [k, own] of [["hexagon", 8], ["notched", 5]]) {   // Gatac's hexagon has four 8 px cuts here, not Verseglass's 14 px points
      await page.evaluate(k => { hullPlate().on = true; hullPlate().frame = { k }; hullPaint(); setSelection([]); setSelection(["@hull"]); }, k); await tab(page, "Style");
      expect(+await slider.inputValue(), k).toBe(own); expect(await cut(), k).toContain(own);
      await to(12); expect(await saved(), k).toBe(12); expect(await cut(), k).toContain(12); expect(await cut(), k).not.toContain(own);
      await to(own); expect(await saved(), k).toBe(undefined); expect(await cut(), k).toContain(own);
    }
  });

  test("on Bar the style starts from the ship's own border on every maker: one change keeps the rest where it was, and it can be turned off", async ({ app, page }) => {
    await start(app, page, { hullPlace: "bar" }); const bad = await page.evaluate(() => {
      const out = [], box = q => { const e = document.querySelector(q); if (!e) return null; const r = e.querySelector("svg.wframe, svg").getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(v => Math.round(v * 10) / 10); };
      for (const t of SHIP_TEMPLATES) for (const apart of [false, true]) {
        activeLayout().preset = t.id; delete profile.settings.hullPlates; profile.settings.hullAt = apart ? { bar: { parts: { hull: {}, shield: {} } } } : undefined; hullPaint();
        const q = apart ? "#hull .hs-hull > " : "#hull > ", was = box(q + ".hs-frame"), k = apart ? "hull" : null; hullPlate(k).bgAlpha = 90; hullPaint(); const now = box(q + ".hs-plate"); if (!was || !now || was.some((v, i) => Math.abs(v - now[i]) > 0.2) || document.querySelector(q + ".hs-frame")) out.push([t.name, apart, was, now]);
        hullPlate(k).on = false; hullPaint(); if (document.querySelector(q + ":is(.hs-plate, .hs-frame)")) out.push([t.name, apart, "off"]);
      }
      return out;
    }); expect(bad).toEqual([]);
  });

  test("order: Send to Back puts it behind the widgets in this profile, on the screen, in Layers and in flight; Bring to Front takes it back", async ({ app, page }) => {
    const l = await start(app, page); expect(await front(page)).toBe("stage in front"); const a = (await rects(page)).hull; await pick(page, "@hull"); await page.keyboard.press("Control+[");
    expect(await front(page)).toBe("stage behind"); expect((await set(page)).hullBehind).toBe("l"); const rows = () => page.locator("#layers .lrow:not(.member)").evaluateAll(r => r.map(e => e.dataset.id)); expect(await rows()).toEqual(["r", "l", "@hull"]);
    await page.evaluate(() => { document.activeElement.blur(); setEditing(false); }); l.say({ shield: 0.5, faces: [0.5], health: 0.9 }); await shows(page, { hull: "90%", shield: "50%" }); expect(await front(page)).toBe("stage behind"); const f = (await rects(page)).hull; expect(Math.hypot(f[0] - a[0], f[1] - a[1]), "the same place in flight").toBeLessThan(0.05);
    await page.evaluate(() => { profile.settings.inputOverlays = false; inputsApply(); }); expect(await seen(page), "Input Overlays Off keeps it").not.toBeNull(); expect(await page.evaluate(() => document.querySelector("#hull").checkVisibility())).toBe(true); await page.evaluate(() => { profile.settings.inputOverlays = true; inputsApply(); setEditing(true); });
    await page.evaluate(() => { setSelection(["l"]); deleteSelected(); }); expect((await set(page)).hullBehind, "the widget it was behind is gone: the next one").toBe("r"); await page.evaluate(() => undo()); expect((await set(page)).hullBehind).toBe("l");
    await page.evaluate(() => { newLayout("Second"); }); expect((await set(page)).hullBehind, "an order is one profile's").toBeUndefined(); await page.evaluate(() => { undo(); switchLayout(profile.layouts.list[0].id); });
    await pick(page, "@hull"); await page.keyboard.press("Control+]"); expect(await front(page)).toBe("stage in front"); expect((await set(page)).hullBehind).toBeUndefined();
  });

  test("order: dragged in Layers, it goes in front of or behind the row it is dropped on, a widget goes behind it, and All Profiles takes it back", async ({ app, page }) => {
    await start(app, page, { hullAt: { bar: { x: 900, y: 600, size: 1 }, arcs: { x: 700, y: 300, size: 1.2 } } }); const row = id => page.locator(`#layers .lrow[data-id="${id}"]`), rows = () => page.locator("#layers .lrow:not(.member)").evaluateAll(r => r.map(e => e.dataset.id)), a = (await rects(page)).hull;
    const drop = async (from, to, y) => { const b = await to.boundingBox(); await from.dragTo(to, { targetPosition: { x: 40, y: y * b.height } }); };
    await drop(row("@hull"), row("l"), 0.2); expect(await rows()).toEqual(["r", "@hull", "l"]); expect((await set(page)).hullBehind).toBe("r"); expect((await rects(page)).hull, "nothing moves").toEqual(a); expect((await set(page)).hullOwn.arcs, "its other positions come along").toEqual({ x: 700, y: 300, size: 1.2 });
    await drop(row("r"), row("@hull"), 0.8); expect(await rows()).toEqual(["@hull", "r", "l"]); await drop(row("l"), row("@hull"), 0.2); expect(await rows()).toEqual(["l", "@hull", "r"]); expect(await front(page)).toBe("stage behind");
    await drop(row("@hull"), page.locator('#layers .lhead[data-scope="all"]'), 0.5); expect(await rows()).toEqual(["@hull", "l", "r"]); const s = await set(page); expect([s.hullBehind, s.hullOwn, s.hullAt]).toEqual([undefined, undefined, { bar: { x: 900, y: 600, size: 1 }, arcs: { x: 700, y: 300, size: 1.2 } }]);
  });

  test("order: a group's background never covers it by itself, and a widget brought to the front stays behind it", async ({ app, page }) => {
    await start(app, page); await page.evaluate(() => { for (const w of profile.widgets) w.group = "g1"; profile.settings.groupStyles = { g1: { on: true } }; rebuildAll(); }); await expect(page.locator(".gplate")).toHaveCount(1);
    const last = () => page.evaluate(() => [...document.querySelectorAll("#stage > :is(.gplate, .widget, #hull)")].map(e => e.id || e.dataset.id || "plate")); expect(await last()).toEqual(["plate", "l", "r", "hull"]);
    await page.evaluate(() => { setSelection(["l"]); restack(true); }); await expect.poll(last).toEqual(["plate", "r", "l", "hull"]); expect((await set(page)).hullBehind).toBeUndefined();
    await page.evaluate(() => { setSelection(["@hull"]); restack(false); }); await expect.poll(last, "behind the group's background too").toEqual(["hull", "plate", "r", "l"]); await page.evaluate(() => rebuildAll()); await expect.poll(last).toEqual(["hull", "plate", "r", "l"]);
  });

  test("order on a ship layout: behind all of it, the inner group's background too, or in front of all of it", async ({ app, page }) => {
    await start(app, page); await page.evaluate(() => { addPreset("ship-rsi-hermes", { look: "panel" }); closeWizard(); Object.assign(profile.settings, { hullShield: true, hullAsked: true }); rebuildAll(); });
    const where = () => page.evaluate(() => { const all = [...document.querySelectorAll("#stage > :is(.gplate, .widget, .holo-rig, #hull)")]; return [all.findIndex(e => e.id === "hull"), all.length - 1, all.filter(e => e.matches(".gplate")).length]; });
    const [at, last, plates] = await where(); expect(at).toBe(last); expect(plates).toBeGreaterThan(0);
    await page.evaluate(() => { setSelection(["@hull"]); restack(false); }); await expect.poll(async () => (await where())[0]).toBe(0); await page.evaluate(() => drawGroups()); expect((await where())[0]).toBe(0);
    await page.evaluate(() => restack(true)); await expect.poll(async () => (await where())[0]).toBe(last);
  });

  test("selected with widgets, it moves, nudges and lines up with them, and one Undo takes all of it back with the selection", async ({ app, page }) => {
    await start(app, page); const a = await rects(page), box = await page.locator("#hull").boundingBox();
    await page.mouse.click(box.x + 60, box.y + 8); await page.locator('.widget[data-id="l"]').click({ modifiers: ["Shift"] }); expect(await page.evaluate(() => [...selected].sort())).toEqual(["@hull", "l"]);
    await page.mouse.move(box.x + 60, box.y + 8); await page.mouse.down(); await page.mouse.move(box.x + 97, box.y - 33, { steps: 4 }); await page.mouse.up(); const b = await rects(page), d = k => b[k].map((v, i) => Math.round((v - a[k][i]) * 100) / 100);
    expect(d("hull")).toEqual([37, -41]); expect(d("l")).toEqual([37, -41]); expect(d("r")).toEqual([0, 0]); await page.waitForTimeout(450);
    await page.keyboard.press("Shift+ArrowRight"); const c = await rects(page); expect([c.hull[0] - b.hull[0], c.l[0] - b.l[0]].map(v => Math.round(v * 100) / 100)).toEqual([10, 10]); await page.waitForTimeout(450);
    await page.locator("#panel").getByRole("button", { name: "Align centers horizontally" }).click(); const mid = await page.evaluate(() => ["@hull", "l"].map(i => { const b = inputBox(i === "l" ? profile.widgets[0] : hullOf(i)); return b.x + b.w / 2; })); expect(Math.abs(mid[0] - mid[1])).toBeLessThan(0.6);
    await page.evaluate(() => { undo(); undo(); undo(); }); expect(await rects(page)).toEqual(a); expect(await page.evaluate(() => [...selected].sort()), "still selected").toEqual(["@hull", "l"]);
    await page.keyboard.press("Delete"); expect(await page.evaluate(() => [profile.widgets.map(w => w.id), profile.settings.hullShield])).toEqual([["r"], false]); await page.keyboard.press("Control+z"); expect(await page.evaluate(() => [profile.widgets.length, profile.settings.hullShield])).toEqual([2, true]);
  });

  test("Moves Count In covers its style: one profile's own, then every profile's", async ({ app, page }) => {
    await start(app, page, { hullPlace: "arcs", hullPlates: { pair: { on: true, bg: "#111111" } } }); await page.evaluate(() => { hullOnly(true); hullPlate().bg = "#222222"; hullPaint(); save(); });
    expect(await page.evaluate(() => [profile.settings.hullPlates.pair.bg, profile.settings.hullOwnPlates.pair.bg, hullPlate().bg])).toEqual(["#111111", "#222222", "#222222"]);
    await page.evaluate(() => newLayout("Second")); expect(await page.evaluate(() => [hullPlate().bg, hullMine()])).toEqual(["#111111", false]);
    await page.evaluate(() => { switchLayout(profile.layouts.list[0].id); hullOnly(false); }); expect(await page.evaluate(() => [profile.settings.hullPlates.pair.bg, profile.settings.hullOwnPlates, hullMine()])).toEqual(["#222222", undefined, false]);
  });
});

// AdobeWan, 2026-12-28, from the Hornet: "we likely need a pass on the Hull and Shield Indicators to make sure they do not overlap
// radars." Every radar near the middle of the screen or beside the crosshair, measured on the ships' cockpit pictures (1920 x 1080):
// left, top, right, bottom of the disc with its ring of contacts, or of the screen it is on. The ships left out have theirs lower than
// 700, or at the top of the screen between 640 and 1280 across (Golem, Hammerhead, Prospector, Reliant, Vulture, Fury).
const RADAR_BOX = {
  "Aegis Gladius": [835, 645, 1085, 785], "Crusader Intrepid": [850, 650, 1070, 740], "Anvil F7A Hornet Mk II": [855, 668, 1060, 760], "MISC Hull B": [840, 664, 1085, 790],
  "MISC Starfarer": [835, 664, 1085, 825], "MISC Starlancer Max": [835, 680, 1100, 820], "Origin 85X": [800, 675, 1120, 880], "Origin M50": [855, 680, 1065, 800],
  "Aegis Reclaimer": [850, 672, 1080, 850], "Esperia Talon": [840, 670, 1085, 790], "RSI Scorpius": [850, 690, 1070, 800], "Mirai Razor": [860, 690, 1060, 790],
  "Mirai Guardian": [790, 690, 1140, 1000], "Kruger L-22 Alpha Wolf": [860, 690, 1060, 830], "Anvil Paladin": [830, 700, 1090, 830], "Banu Defender": [840, 670, 1080, 890],
  "Crusader C1 Spirit": [1440, 640, 1800, 790], "Crusader C2 Hercules": [1360, 555, 1570, 690], "Drake Pitbull": [1210, 520, 1415, 725]
};
// Where the crosshair is when it isn't at the center of the screen, and how near nothing may come (as in ship-emitters.spec.js).
const CROSS_Y = { "Aegis Gladius": 527, "Esperia Talon": 427, "Gatac Hyun": 526, "Kruger L-22 Alpha Wolf": 454, "Anvil Paladin": 612 };
// The game's own readouts right of the bars (afterburner and heat), on the ships where they come nearest, measured the same way.
const READOUT_BOX = {
  "Aegis Gladius": [1066, 637, 1125, 670], "Anvil Arrow": [1038, 719, 1110, 750], "C.O. Mustang Alpha": [1045, 650, 1110, 690], "Crusader C1 Spirit": [1064, 661, 1130, 700],
  "Crusader Mercury Star Runner": [1063, 694, 1130, 730], "Esperia Prowler": [1069, 698, 1130, 730], "Origin 325a": [1045, 659, 1110, 690], "RSI Scorpius": [1079, 661, 1130, 690]
};
test("no position covers a ship's radar or its crosshair, on any ship", async ({ app, page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 }); await link(page); await open(app, page, { profile: V() });
  const got = await page.evaluate(() => {
    hull.health = 1; hull.shield = 1; hull.faces = [1, 1, 1, 1]; const out = [];
    for (const t of SHIP_TEMPLATES) { activeLayout().preset = t.id; for (const place of ["bar", "ship", "hud", "arcs", "sides"]) { profile.settings.hullPlace = place; hullPaint(); for (const e of /arcs|sides/.test(place) ? document.querySelectorAll("#hull .hs-gone, #hull .hs-v, #hull .hs-sign") : [document.querySelector("#hull")]) { const r = e.getBoundingClientRect(), air = /arcs|sides/.test(place) && e.matches(".hs-v") ? 2 : 0; out.push([t.name, place, r.left, r.top + air, r.right, r.bottom - air]); } } }
    return out;
  });
  expect(got.length).toBeGreaterThan(200);
  for (const name of Object.keys(RADAR_BOX)) expect(got.some(g => g[0] === name), name).toBe(true);
  const hits = ([l, t, r, b], [L, T, R, B]) => l < R && r > L && t < B && b > T, bad = [];
  // The radars the arcs reach are round, and a sign or percent may stand in the empty corner of their box: the oval itself is what counts.
  // A percent counts by its digits: its line is 2 px taller at the top and bottom.
  const onOval = ([l, t, r, b], [L, T, R, B]) => { const x = (L + R) / 2, y = (T + B) / 2; return Math.hypot((Math.max(l, Math.min(x, r)) - x) / (R - L) * 2, (Math.max(t, Math.min(y, b)) - y) / (B - T) * 2) < 1; };
  for (const [name, place, ...box] of got) {
    const cy = CROSS_Y[name] || 540;
    if (place === "arcs" && READOUT_BOX[name] && hits(box, READOUT_BOX[name].map((v, i) => v + (i < 2 ? 2 : 0)))) bad.push(`${name} arcs on the game's readouts: ${box.map(Math.round)}`);
    if (RADAR_BOX[name] && (/arcs|sides/.test(place) ? onOval : hits)(box, RADAR_BOX[name])) bad.push(`${name} ${place} on the radar: ${box.map(Math.round)}`);
    if (place === "bar" && READOUT_BOX[name] && hits(box, READOUT_BOX[name])) bad.push(`${name} bar on the game's readouts: ${box.map(Math.round)}`);
    if (hits(box, [960 - 64, cy - 52, 960 + 64, cy + 52])) bad.push(`${name} ${place} on the crosshair: ${box.map(Math.round)}`);
    if (place === "bar" && box[1] < 600 && !["Esperia Talon", "Mirai Razor", "Origin 890 Jump"].includes(name)) bad.push(`${name} bar too far above the dash: ${box.map(Math.round)}`);
  }
  expect(bad).toEqual([]);
});

// AdobeWan, 2026-12-29: "make sure that the target's pip does not get occluded", then "both but arcs are the default selection".
test.describe("Arcs and Sides, around the crosshair", () => {
  // The bars are filled bands, so .hs-grab, the line down their middle, is what a test walks along. share: how much of that line a band covers, in percent.
  test.beforeEach(({ page }) => page.addInitScript(() => { window.share = (k, c) => { const g = document.querySelector(`#hull .hs-${k} .hs-grab`), b = document.querySelector(`#hull .hs-${k} ${c}`), n = g.getTotalLength(); let on = 0; for (let i = 0; i < 1000; i++) on += b.isPointInFill(g.getPointAtLength(n * (i + 0.5) / 1000)); return Math.round(on / 10); }; }));
  // What is drawn, in pixels from the middle of the screen; null when that part shows nothing.
  const drawn = page => page.evaluate(() => Object.fromEntries(["hull", "shield"].map(k => {
    const p = document.querySelector(`#hull .hs-${k}`); if (getComputedStyle(p).visibility === "hidden") return [k, null];
    const r = p.querySelector(".hs-grab").getBoundingClientRect(), n = p.querySelector(".hs-v").getBoundingClientRect(), b = p.querySelector(".hs-lit");
    return [k, { l: r.left - innerWidth / 2, r: r.right - innerWidth / 2, t: r.top - innerHeight / 2, b: r.bottom - innerHeight / 2, n: [n.left - innerWidth / 2, n.right - innerWidth / 2, n.bottom - innerHeight / 2, n.top - innerHeight / 2], lit: share(k, ".hs-lit"), color: getComputedStyle(b).fill, cuts: (p.querySelector(".hs-cuts")?.getAttribute("d") || "").split("M").length - 1 }];
  })));
  const near = (a, b, why) => expect(Math.abs(a - b), `${why}: ${a} and ${b}`).toBeLessThan(0.6);

  test("Hull left and Shield right, mirrored on the crosshair, at every size of screen and Field of View", async ({ app, page }) => {
    const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "arcs" }) }); l.say({ shield: 0.4, health: 0.9 }); await shows(page, { hull: "90%", shield: "40%" });
    for (const [place, out, half, inner] of [["arcs", 148, 82.3, 121.3], ["sides", 504, 94, 473.4]]) for (const [width, height] of [[1920, 1080], [3840, 2160], [3440, 1440]]) for (const [fov, k, v] of [[85, 1.161, 54.54], [100, 1, 67.67], [116, 0.745, 83.99]]) {   // v: the angle up and down, as the game saves it
      await page.setViewportSize({ width, height }); await page.evaluate(([p, f]) => { profile.settings.hullPlace = p; profile.settings.viewFov = f; hullPaint(); }, [place, v]);
      const d = await drawn(page), z = k * height / 1080, at = `${place} ${width} x ${height}, FOV ${fov}`, t = 1.5 * z;
      for (const [got, want, n] of [[d.hull.l, -out, "outer"], [d.shield.r, out, "outer"], [d.hull.r, -inner, "inner"], [d.shield.l, inner, "inner"], [d.hull.t, -half, "top"], [d.hull.b, half, "bottom"]]) expect(Math.abs(got - want * z), `${n}, ${at}: ${got}`).toBeLessThan(t);
      near(d.hull.l, -d.shield.r, "mirrored, " + at); near(d.hull.t, d.shield.t, "level, " + at); near(d.hull.t, -d.hull.b, "around the crosshair, " + at); near(d.hull.n[0], -d.shield.n[1], "percents mirrored, " + at);
      expect(d.hull.n[3], "the percent is under its line, " + at).toBeGreaterThan(d.hull.b);
    }
    const d = await drawn(page); expect([d.hull.cuts, d.shield.cuts]).toEqual([9, 4]);   // ten and five segments
    expect([d.hull.color, d.hull.lit]).toEqual([GREEN, 90]); expect(d.shield.lit).toBe(40); expect(d.shield.color).not.toBe(BLUE);   // below half: yellow to orange
  });

  // "can we make the arcs more parallel" (AdobeWan, 2026-12-29). Each half of the game's NAV ring: 152.5 px around a point 8 px out, measured on four screenshots.
  test("the arcs are parallel to the game's NAV ring, from end to end", async ({ app, page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 }); const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "arcs" }) }); l.say({ shield: 1, health: 1 }); await shows(page, { hull: "100%", shield: "100%" });
    const gaps = await page.evaluate(() => [["hull", -8], ["shield", 8]].flatMap(([k, x]) => { const p = document.querySelector(`#hull .hs-${k} .hs-grab`), m = p.getScreenCTM(), n = p.getTotalLength(); return [0, 0.25, 0.5, 0.75, 1].map(t => { const q = p.getPointAtLength(n * t).matrixTransform(m); return 152.5 - Math.hypot(q.x - innerWidth / 2 - x, q.y - innerHeight / 2); }); }));
    for (const g of gaps) expect(Math.abs(g - 12.5), gaps.map(g => g.toFixed(1)).join(", ")).toBeLessThan(0.5);
  });

  // "these are not symmetrical. Our UI elements should be polished and professional, ready for large scale release and scrutiny" (AdobeWan, 2026-12-29).
  // Measured against the crosshair's own lines, not against each other's boxes: left to right, top to bottom, and each sign on its arc's line.
  test("Arcs and Sides are symmetrical left to right and top to bottom, on every ship, and the signs sit on their line", async ({ app, page }) => {
    const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "arcs" }) }); l.say({ shield: 1, health: 1 }); await shows(page, { hull: "100%", shield: "100%" });
    for (const [width, height] of [[1920, 1080], [3840, 2160]]) {
      await page.setViewportSize({ width, height });
      const bad = await page.evaluate(() => {
        const bad = [], z = innerHeight / 1080, X = innerWidth / 2, ids = [null, ...SHIP_TEMPLATES.map(t => t.id)];
        for (const id of ids) for (const place of ["arcs", "sides"]) {
          activeLayout().preset = id || SAFE_SHIPS[0].id; profile.settings.hullPlace = place; hullPaint(); const ship = shipOf(activeLayout()), Y = innerHeight / 2 + (hullCross(ship) - (place === "sides" && ship && HULL_SIDES_UP[ship.id] || 0) - 540) * z;
          const [h, s] = ["hull", "shield"].map(k => { const e = document.querySelector(`#hull .hs-${k} .hs-grab`), m = e.getScreenCTM(), n = e.getTotalLength(), b = document.querySelector(`#hull .hs-${k} .hs-sign`).getBoundingClientRect(), v = document.querySelector(`#hull .hs-${k} .hs-v`).getBoundingClientRect(), c = [(b.left + b.right) / 2 - X, (b.top + b.bottom) / 2 - Y];
            return { line: [0, 0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9, 1].map(t => { const q = e.getPointAtLength(n * t).matrixTransform(m); return [q.x - X, q.y - Y]; }), sign: [...c, b.width, b.height], v: [(v.left + v.right) / 2 - X, v.top - Y] }; });
          const say = (what, a, b) => { if (Math.abs(a - b) > 0.1) bad.push(`${id} ${place} ${what}: ${a.toFixed(2)} and ${b.toFixed(2)}`); };
          h.line.forEach(([x, y], i) => { say("left to right", -x, s.line[i][0]); say("level", y, s.line[i][1]); });
          for (const p of [h, s]) p.line.forEach(([x, y], i) => { const [x2, y2] = p.line[8 - i]; say("top to bottom", x, x2); say("above and below", y, -y2); });
          say("signs", -h.sign[0], s.sign[0]); for (const i of [1, 2, 3]) say("signs' height or size", h.sign[i], s.sign[i]); say("percents", -h.v[0], s.v[0]); say("percents level", h.v[1], s.v[1]);
          const [out, r] = place === "arcs" ? [8, 140] : [344, 160]; say("the sign is on the arc's line", Math.hypot(s.sign[0] - out * z * viewK(), s.sign[1]), r * z * viewK());
        }
        function viewK() { return viewNow()?.s ?? 1; }
        return bad;
      });
      expect(bad.slice(0, 8), `${width} x ${height}`).toEqual([]);
    }
  });

  // "a blue shield icon on the bottom right and a green health sign on the bottom left? semi-overlapping but not making the 1-5% range ambiguous, Right now
  // there is no stroke around the bottom" (AdobeWan, 2026-12-29), then "Below the icon" for the percents.
  test("a green cross and a blue shield end the arcs, off the last 1%, with the percent centered below", async ({ app, page }) => {
    const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "arcs" }) }); l.say({ shield: 0.01, health: 0.01 }); await shows(page, { hull: "1%", shield: "1%" });
    for (const [k, color] of [["hull", GREEN], ["shield", BLUE]]) {
      const g = await page.evaluate(k => {
        const q = c => document.querySelector(`#hull .hs-${k} ${c}`), sign = q(".hs-sign"), lit = q(".hs-grab"), a = sign.getScreenCTM().inverse(), m = lit.getScreenCTM(), box = e => { const r = e.getBoundingClientRect(); return { x: (r.left + r.right) / 2, t: r.top, b: r.bottom }; };
        const inSign = (p, t, off = 0) => { const n = p.getTotalLength() * t, o = p.getPointAtLength(n), u = p.getPointAtLength(n + 1), s = new DOMPoint(o.x - (u.y - o.y) * off, o.y + (u.x - o.x) * off).matrixTransform(m).matrixTransform(a); return sign.isPointInFill(s); };
        return { fill: getComputedStyle(sign).fill, edge: getComputedStyle(sign).stroke, covers: [0, 0.005, 0.01].some(t => [-2, 0, 2].some(o => inSign(lit, t, o))), sign: box(sign), n: box(q(".hs-v")) };
      }, k);
      expect(g.fill, k + " keeps its color when low").toBe(color); expect(g.edge, k + ": no outline").toBe("none"); expect(g.covers, k + ": the sign is off the fill").toBe(false);
      near(g.n.x, g.sign.x, k + ": percent centered"); expect(g.n.b, k).toBeGreaterThan(g.sign.b);
    }
  });

  // "can we move the health and shield icon so there isn't the 'end' of the gauge visible? Slight overlap?" and "Make the gauges match the stroke weight of the icons" (AdobeWan, 2026-12-31).
  // The signs' edge was a stroke, which AdobeWan's graphics card draws at half its width, so every edge is a filled shape here.
  test("the sign covers the gauge's end in every look, and both have the same dark edge, filled and never under 1.5 px of the screen", async ({ app, page }) => {
    const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "arcs" }) }); l.say({ shield: 1, health: 1 }); await shows(page, { hull: "100%", shield: "100%" });
    for (const [width, height, edge] of [[1920, 1080, 1.5], [3840, 2160, 1]]) {
      await page.setViewportSize({ width, height });
      const bad = await page.evaluate(edge => { const bad = [];
        for (const place of ["arcs", "sides"]) for (const look of ["ring", "band", "gauge"]) for (const v of [1, 0.01, 0]) for (const k of ["hull", "shield"]) {
          Object.assign(profile.settings, { hullPlace: place, hullLine: look }); hullPaint(); const part = document.querySelector("#hull .hs-" + k), q = c => part.querySelector(c), sign = q(".hs-sign"), round = q(".hs-round"), say = t => bad.push([innerWidth, place, look, k, v, t].join(" ")); part.fill(v);
          const to = (e, x, y) => new DOMPoint(x, y).matrixTransform(q(".hs-lit").getScreenCTM()).matrixTransform(e.getScreenCTM().inverse());
          // The lowest point of what is drawn first is inside the sign or its edge: no end stands beside it.
          const line = look === "gauge" ? q(".hs-rail") : v ? q(".hs-lit") : q(".hs-gone"), d = line.getAttribute("d"), m = d.match(/^M(-?[\d.]+) (-?[\d.]+)/), p = to(round, +m[1], +m[2]); if (!round.isPointInFill(p) && !sign.isPointInFill(p)) say("its end shows");
          if (getComputedStyle(round).stroke !== "none" || getComputedStyle(q(".hs-dark")).stroke !== "none") say("a stroke");
          const s = sign.getBBox(), r = round.getBBox(), big = place === "arcs" ? 1 : 1.5; if (Math.abs((r.width - s.width) / 2 * big - edge) > 0.02) say("the sign's edge is " + (r.width - s.width) / 2 * big);
          if (look === "band") { const across = e => { const b = e.getBBox(); let n = 0; for (let x = b.x; x < b.x + b.width; x += 0.02) n += e.isPointInFill(new DOMPoint(x, 0)); return n / 50; }, got = (across(q(".hs-dark")) - across(q(".hs-gone"))) / 2; if (Math.abs(got - edge) > 0.03) say("the gauge's edge is " + got); }
        }
        return bad; }, edge);
      expect(bad.slice(0, 8)).toEqual([]);
    }
  });

  // "make both options with thin outline as the default", then "make stroke width and drop shadow configurable on the elements" (AdobeWan, 2026-12-31).
  test("Stroke Width and Drop Shadow: a thin outline and no shadow until they are set, for both or for one, used as set, kept, and back with Reset Bars", async ({ app, page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 }); const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "arcs", hullLine: "ring" }) }); l.say({ shield: 1, health: 1 }); await shows(page, { hull: "100%", shield: "100%" });
    const pick = ids => page.evaluate(ids => { setEditing(true); setSelection([]); setSelection(ids); }, ids), slide = (name, px) => page.locator("#panel").getByRole("slider", { name, exact: true }).fill(String(px * 2)), sets = () => page.evaluate(() => ["hull", "shield"].map(k => [hullBar(k).e, hullBar(k).s]));
    await pick(["@hull"]); expect(await sets()).toEqual([[1.5, 0], [1.5, 0]]); await expect(page.locator("#hull .hs-cast")).toHaveCount(0);
    await slide("Stroke Width", 0); await slide("Drop Shadow", 1); expect(await sets()).toEqual([[0, 1], [0, 1]]); await expect(page.locator("#hull .hs-cast")).toHaveCount(4); await expect(page.locator("#hull .hs-round")).toHaveCount(0);
    await page.evaluate(() => hullToggle()); await pick(["@hull.shield"]); await slide("Stroke Width", 0.5); await slide("Drop Shadow", 3); expect(await sets(), "one alone").toEqual([[0, 1], [0.5, 3]]);
    // In every look, position and value, what is drawn is what was set, and no shadow lies under what can be seen through.
    const bad = await page.evaluate(() => { const bad = []; for (const place of ["arcs", "sides"]) for (const look of ["ring", "band", "gauge"]) for (const [e, s] of [[0, 2], [0.5, 1], [3, 0], [0, 0]]) for (const v of [1, 0.4, 0]) for (const k of ["hull", "shield"]) {
      Object.assign(profile.settings, { hullPlace: place, hullLine: look }); hullBarPut(["hull", "shield"], { e, s }); hullPaint(); const part = document.querySelector("#hull .hs-" + k), q = c => part.querySelector(c), d = c => q(c).getAttribute("d"), say = t => bad.push([place, look, e, s, v, k, t].join(" ")); part.fill(v);
      if (!!d(".hs-dark") !== (e > 0 && (v > 0 || look !== "ring"))) say("stroke");
      const g = q(".hs-sign").getBBox(), o = q(".hs-round"), big = place === "arcs" ? 1 : 1.5; if (!!o !== e > 0 || o && Math.abs((o.getBBox().width - g.width) / 2 * big - e) > 0.02) say("the sign's stroke");
      const cast = part.querySelectorAll(".hs-cast"); if (cast.length !== (s ? 2 : 0)) say("shadow"); if (!s) continue;
      for (const c of cast) { const m = (c.transform.baseVal.length && c === cast[0] ? c : c.parentNode).transform.baseVal[0].matrix; if (m.e !== s || m.f !== s) say("falls " + m.e + " " + m.f); }
      if (!d(".hs-cast").includes(e ? d(".hs-dark") : look === "gauge" ? d(".hs-rail") : look === "ring" ? d(".hs-lit") + d(".hs-gone") : d(".hs-gone").slice(0, 20))) say("shadow of something else");
      if (!d(".hs-bare").includes(e ? d(".hs-dark") + d(".hs-soft") : look === "gauge" ? d(".hs-rail") : look === "ring" ? d(".hs-gone") : v < 1 ? "M" : "")) say("shadow under what can be seen through"); }
      return bad; });
    expect(bad.slice(0, 8)).toEqual([]);
    await page.evaluate(() => { profile.settings.hullPlace = "arcs"; hullBarPut(["hull"], { e: 2.5, s: 1.5 }); save(); }); await app.reload(); expect((await sets())[0], "kept after a reload").toEqual([2.5, 1.5]);
    expect(await page.evaluate(() => hullBarsOk({ arcs: { hull: { e: 9, s: -1 }, shield: { e: "x", s: 1.3 } }, bar: { hull: { e: 2 } } }))).toEqual({ arcs: { hull: { e: 4, s: 0 }, shield: { s: 1.5 } } });
    await pick(["@hull.hull", "@hull.shield"]); await page.evaluate(() => { hullToggle(); setSelection(["@hull"]); }); await page.locator("#panel").getByRole("button", { name: "Reset Bars" }).click(); expect(await sets()).toEqual([[1.5, 0], [1.5, 0]]);
  });

  // The game's Advanced HUD, in pixels from the crosshair at a Field of View of 100 on 1920 x 1080, measured on eight of AdobeWan's
  // screenshots: its gauges in SCM, its ring in NAV. The icon that turns while Quantum spools was measured in AdobeWan's video.
  test("clear of the Advanced HUD, and in NAV nothing is where the Quantum arc fills and its icon turns", async ({ app, page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 }); const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "arcs" }) });
    l.say({ shield: 1, health: 1 }); await shows(page, { hull: "100%", shield: "100%" }); let d = await drawn(page);
    expect(d.hull.l - 3, "the speed gauge").toBeGreaterThan(-168); expect(d.shield.r + 3, "the boost gauge").toBeLessThan(195); expect(-d.hull.l + 3, "the NAV ring").toBeLessThan(158);
    expect(d.shield.r + 3, "the altimeter, in atmosphere on the standard HUD").toBeLessThan(154); expect(d.hull.t - 3, "under the heading tape").toBeGreaterThan(-125);
    expect(d.hull.n[0], "the percents, off the speed").toBeGreaterThan(-168); expect(d.shield.n[1], "and off the boost").toBeLessThan(154);
    for (const place of ["arcs", "sides"]) {
      await page.evaluate(p => { profile.settings.hullPlace = p; hullPaint(); }, place);
      l.say({ shield: 0.9, health: 1, mode: "nav" }); await shows(page, { hull: "100%" });   // from the first moment, while the shield is still draining
      l.say({ shield: 0.1, health: 1 }); await shows(page, { hull: "100%", shield: "10%" });
    }
    d = await drawn(page); expect(d.hull.r + 5, "past the gauges on the left").toBeLessThan(-375); expect(d.hull.n[1], "their percents too").toBeLessThan(-375);
    // On the right the climb figures end 440 px out and 82 px down: every line of Shield, its sign and percent stay out of that box.
    const near = await page.evaluate(() => { profile.settings.shieldRecharge = true; const out = []; for (const e of document.querySelectorAll("#hull .hs-shield :is(.hs-gone, .hs-wait path:first-child)")) { const m = e.getScreenCTM(), n = e.getTotalLength(); for (let i = 0; i <= 40; i++) { const q = e.getPointAtLength(n * i / 40).matrixTransform(m); if (Math.abs(q.y - 540) < 82) out.push(q.x - 960); } } return Math.min(...out); });
    expect(near, "the climb figures in atmosphere").toBeGreaterThan(440);
    const low = await page.evaluate(() => Math.min(...[...document.querySelectorAll("#hull .hs-shield :is(.hs-sign, .hs-v)")].map(e => e.getBoundingClientRect().top - 540))); expect(low, "the sign and percent are under them").toBeGreaterThan(82);
  });

  // "can we update our health bar color to match this- looks like they have a glow. Match the shield blue to the second image", and "remove the strokes from the outer
  // edges of the arc and side health bars" (AdobeWan, 2026-12-29).
  // No strokes: "weird color on the hp bar" (AdobeWan, 2026-12-29) was a stroke drawn at half its width over the glow.
  test("Arcs and Sides have the game's own green, pale cyan and glow, which drains with them, and no outline", async ({ app, page }) => {
    const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "arcs" }) });
    for (const place of ["arcs", "sides"]) {
      l.say({ shield: 1, health: 1 }); await page.evaluate(p => { profile.settings.hullPlace = p; hullPaint(); }, place); await shows(page, { hull: "100%", shield: "100%" });
      const look = k => page.evaluate(k => { const s = c => getComputedStyle(document.querySelector(`#hull .hs-${k} ${c}`)), l = s(".hs-lit"), g = s(".hs-glow"); return { line: l.fill, strength: +l.opacity, glow: g.fill, blur: g.filter.includes("8px"), wide: new Set([".hs-gone", ".hs-glow", ".hs-lit"].map(c => document.querySelector(`#hull .hs-${k} ${c}`)).filter((e, i) => i < 2 || share(k, ".hs-lit") === 100).map(e => JSON.stringify(e.getBBox()))).size, dark: document.querySelectorAll(`#hull .hs-${k} .hs-halo`).length, strokes: [".hs-gone", ".hs-glow", ".hs-lit", ".hs-cuts"].filter(c => s(c).stroke !== "none"), same: document.querySelector(`#hull .hs-${k} .hs-glow`).getAttribute("d") === document.querySelector(`#hull .hs-${k} .hs-lit`).getAttribute("d") }; }, k);
      expect(await look("hull")).toEqual({ line: GREEN, strength: 1, glow: "rgb(21, 112, 16)", blur: true, wide: 1, dark: 0, strokes: [], same: true });
      expect(await look("shield")).toEqual({ line: BLUE, strength: 1, glow: "rgb(47, 143, 230)", blur: true, wide: 1, dark: 0, strokes: [], same: true });
      l.say({ shield: 0.2, health: 1 }); await shows(page, { hull: "100%", shield: "20%" }); await page.waitForTimeout(900);
      const low = await look("shield"); expect(low.glow, "low, the glow takes the warning color").toBe(low.line); expect(low.same).toBe(true);
    }
  });

  // "hull and shield that looks native to the game": AdobeWan picked "Thin ring", then "Make all of them stylistic options" (2026-12-30).
  test("Ring is a thin line with open gaps and a dim line for what is gone, in a new setup; a saved layout keeps its band until its pilot picks Ring", async ({ app, page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 }); const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "arcs" }) }); l.say({ shield: 0.62, health: 1 }); await shows(page, { hull: "100%", shield: "62%" });
    const look = k => page.evaluate(k => { const p = document.querySelector("#hull .hs-" + k), q = c => p.querySelector(c), gone = q(".hs-gone"), segs = q(".hs-lit").getAttribute("d").match(/M/g).length; return { ring: p.classList.contains("hs-ring"), cuts: !!q(".hs-cuts"), segs, gone: getComputedStyle(gone).fill, w: hullBar(k).w }; }, k);
    expect(await look("hull")).toEqual({ ring: false, cuts: true, segs: 1, gone: "rgb(255, 47, 67)", w: 4 });
    await page.evaluate(() => { profile.settings.hullLine = "ring"; hullPaint(); }); await page.waitForTimeout(900);
    const hull = await look("hull"), shield = await look("shield"); expect(hull).toEqual({ ring: true, cuts: false, segs: 10, gone: GREEN, w: 3 });
    expect(shield, "62% ends just past a gap: that gap is left out, so no crumb stands alone").toEqual({ ring: true, cuts: false, segs: 3, gone: BLUE, w: 3 });
    // The dim line starts where the fill ends, and the last hit never shows red through the gaps.
    const ends = await page.evaluate(() => { const p = document.querySelector("#hull .hs-shield"), b = c => p.querySelector(c).getBBox(); return [b(".hs-gone").y + b(".hs-gone").height, b(".hs-lit").y, p.querySelector(".hs-hit").parentNode.getAttribute("clip-path")]; });
    near(ends[0], ends[1], "they meet"); expect(ends[2]).toMatch(/hs-clip-shield/);
    const d = await drawn(page); near(d.hull.l, -d.shield.r, "mirrored"); near(d.hull.t, d.shield.t, "level");
    // Gauge: ticks, five to a segment on both, between rails. 1% still shows one, 99% is never full, and nothing is as wide as the space it leaves.
    await page.evaluate(() => { profile.settings.hullLine = "gauge"; hullPaint(); }); const ticks = c => page.evaluate(c => ["hull", "shield"].map(k => (document.querySelector(`#hull .hs-${k} ${c}`).getAttribute("d").match(/M/g) || []).length), c);
    expect(await ticks(".hs-lit")).toEqual([50, 16]); expect(await ticks(".hs-gone")).toEqual([0, 9]);
    for (const [v, pct, n] of [[0.001, "1%", [1, 1]], [0.999, "99%", [49, 24]], [0, "0%", [0, 0]]]) { l.say({ shield: v, health: v }); await shows(page, { hull: pct, shield: pct }); expect(await ticks(".hs-lit"), pct).toEqual(n); }
    for (const n of [1, 5, 10, 20]) expect(await page.evaluate(n => { hullBarPut(["hull"], { n }); hullPaint(); return document.querySelector("#hull .hs-hull .hs-gone").getAttribute("d").match(/M/g).length; }, n), n + " segments").toBeLessThanOrEqual(50);
    await page.evaluate(() => { hullBarPut(["hull"], null); profile.settings.hullLine = "ring"; hullPaint(); });
    await page.evaluate(() => { save(); }); await app.reload(); expect(await page.evaluate(() => profile.settings.hullLine), "kept after a reload").toBe("ring");
    expect(await page.evaluate(() => { const s = profile.settings; delete s.hullShield; delete s.hullLine; hullFirst(); return s.hullLine; }), "a new setup").toBe("ring");
    expect(await page.evaluate(() => { const s = profile.settings; s.hullShield = false; delete s.hullLine; hullFirst(); return s.hullLine; }), "one that had it, off or on").toBe(undefined);
    expect(await page.evaluate(() => normalize({ ...profile, settings: { ...profile.settings, hullLine: "x" } }).settings.hullLine)).toBe(undefined);
  });

  // "make it so overlapping strokes on the hull/shields are centered, so they don't double their width" (AdobeWan, 2027-01-02).
  test("Ring: one stroke between two segments, as wide as the one around them, and no dark edge over another", async ({ app, page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 }); const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "arcs", hullLine: "ring" }) }); l.say({ shield: 1, health: 1 }); await shows(page, { hull: "100%", shield: "100%" });
    const bad = await page.evaluate(() => { const bad = [];
      for (const place of ["arcs", "sides"]) for (const e of [null, 0, 0.5, 1, 2, 4]) for (const k of ["hull", "shield"]) {
        profile.settings.hullPlace = place; hullBarPut(["hull", "shield"], e === null ? null : { e }); hullPaint(); const part = document.querySelector("#hull .hs-" + k), q = c => part.querySelector(c), mid = q(".hs-grab"), N = mid.getTotalLength(), stroke = hullBar(k).e, want = stroke ? Math.max(stroke, 1) : 3;
        part.fill(1); const gaps = []; let run = 0; for (let s = 0; s < N; s += 0.05) if (!q(".hs-lit").isPointInFill(mid.getPointAtLength(s))) run += 0.05; else { if (run) gaps.push(run); run = 0; }
        if (gaps.length !== hullBar(k).n - 1 || gaps.some(g => Math.abs(g - want) > 0.11)) bad.push([place, e, k, "want", want, "gaps", gaps.map(g => g.toFixed(2))].join(" "));
        for (const v of [1, 0.995, 0.97, 0.5, 0.01, 0]) { part.fill(v); const b = q(".hs-dark").getBBox(), dark = q(".hs-dark"), soft = q(".hs-soft"); let n = 0;
          for (let x = b.x; x < b.x + b.width; x += 0.5) for (let y = b.y; y < b.y + b.height; y += 0.5) { const p = new DOMPoint(x, y); if (dark.isPointInFill(p) && soft.isPointInFill(p)) n++; }
          if (n > 2) bad.push([place, e, k, v, n, "points under two edges"].join(" ")); }
      }
      return bad; });
    expect(bad.slice(0, 8)).toEqual([]);
  });

  // AdobeWan, 2026-12-30: "Agreed" to a dark edge on bright skies. Without it green on this blue is 1 to 1. 3 to 1 is WCAG's floor for graphics (1.4.11).
  for (const look of ["band", "ring", "gauge"]) test(`${look}: the fill stands out 3 to 1 from what is beside it on a blue sky, haze and white`, async ({ app, page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 }); const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "arcs", hullLine: look }) }); l.say({ shield: 1, health: 1 }); await shows(page, { hull: "100%", shield: "100%" });
    for (const [sky, color] of [["blue sky", "#4aaaff"], ["haze", "#aec2f4"], ["white", "#ecf2f8"]]) {
      await page.evaluate(c => { profile.settings.bgColor = c; rebuildAll(); }, color); await page.waitForTimeout(100);
      const png = (await page.screenshot()).toString("base64"), at = await page.evaluate(async png => {
        const img = new Image(); img.src = "data:image/png;base64," + png; await img.decode(); const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d"); g.drawImage(img, 0, 0);
        const lum = (x, y) => { const d = g.getImageData(Math.floor(x), Math.floor(y), 1, 1).data, f = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; return 0.2126 * f(d[0]) + 0.7152 * f(d[1]) + 0.0722 * f(d[2]); };
        return Object.fromEntries(["hull", "shield"].map(k => {
          const e = document.querySelector(`#hull .hs-${k} .hs-grab`), m = e.getScreenCTM(), n = e.getTotalLength(), out = [];
          for (let i = 0; i < 300; i++) { const q = e.getPointAtLength(n * (0.1 + 0.8 * i / 300)).matrixTransform(m), side = [-5, -4, -3, 3, 4, 5].map(dx => lum(q.x + dx, q.y)), here = lum(q.x, q.y); out.push((here + 0.05) / (Math.min(...side) + 0.05)); }
          return [k, out.sort((a, b) => a - b)[269]];   // the 90th percentile: a gauge is ticks with gaps between them
        }));
      }, png);
      expect(at.hull, `Hull on ${sky}`).toBeGreaterThanOrEqual(3); expect(at.shield, `Shield on ${sky}`).toBeGreaterThanOrEqual(3);
    }
  });

  // "They're basically just a wider version of the arc" (AdobeWan, 2026-12-29, on Sides).
  test("Sides curve as the Arcs do, and a spot picked for the straight bars keeps them there", async ({ app, page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 }); const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "sides" }) }); l.say({ shield: 1, health: 1 }); await shows(page, { hull: "100%", shield: "100%" });
    const bend = p => page.evaluate(p => { profile.settings.hullPlace = p; hullPaint(); const e = document.querySelector("#hull .hs-shield .hs-grab"), n = e.getTotalLength(), a = e.getPointAtLength(0), m = e.getPointAtLength(n / 2); return (m.x - a.x) / (a.y - m.y); }, p);
    expect(Math.abs(await bend("sides") - await bend("arcs"))).toBeLessThan(0.02);
    await page.evaluate(() => { profile.settings.hullPlace = "sides"; profile.settings.hullAt = { sides: { x: 472, y: 336, size: 1 } }; hullPaint(); }); const d = await drawn(page);   // 336: 100 px above where the old box stood
    near(d.hull.t, -194, "100 px up"); near(d.hull.l, -d.shield.r, "still mirrored");
  });

  // The top of the dash's own readouts or screens under Sides' lower ends, measured on the cockpit pictures at a Field of View of 100. The Mirai
  // Fury's stand upright on both sides of the crosshair, so its Sides go above them.
  const DASH_TOP = { "aegis-reclaimer": 533, "aegis-vanguard-harbinger": 631, "anvil-paladin": 718, "aopoa-khartu-al": 577, "aopoa-san-tok-yai": 651, "co-mustang-alpha": 648, "crusader-c1-spirit": 665, "drake-ironclad": 662,
    "mirai-fury": 440, "misc-freelancer": 621, "misc-hull-c": 592, "origin-325a": 658, "origin-400i": 621, "origin-85x": 532, "origin-890-jump": 569, "rsi-aurora-mk-i-mr": 625, "rsi-aurora-mk-ii": 676, "rsi-constellation-mk-iv-taurus": 668, "rsi-perseus": 675 };
  test("Sides end above the dash's own readouts, and stay beside the Advanced HUD when a ship puts them higher", async ({ app, page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 }); const l = await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "sides" }) }); l.say({ shield: 1, health: 1 }); await shows(page, { hull: "100%", shield: "100%" });
    const got = await page.evaluate(() => SHIP_TEMPLATES.map(t => { activeLayout().preset = t.id; hullPaint(); const r = [...document.querySelectorAll("#hull .hs-shield :is(.hs-gone, .hs-sign, .hs-v)")].map(e => e.getBoundingClientRect()); return [t.id.slice(5), Math.min(...r.map(b => b.left)) - 960, Math.max(...r.map(b => b.bottom)) - 2]; }));
    for (const id of Object.keys(DASH_TOP)) expect(got.some(g => g[0] === id), id).toBe(true);
    expect(got.filter(([id, , bottom]) => bottom > (DASH_TOP[id] || Infinity)).map(([id, , b]) => `${id}: ${b}, over ${DASH_TOP[id]}`)).toEqual([]);
    expect(got.filter(g => g[1] <= 440).map(g => g[0]), "past the climb figures, at any height").toEqual([]);
  });

  test("a new setup starts on Arcs; one that had the bar keeps it", async ({ app, page }) => {
    await link(page); await open(app, page, { profile: V() }); expect(await page.evaluate(() => hullPlace())).toBe("bar");
    expect(await page.evaluate(() => { delete profile.settings.hullShield; hullFirst(); profile.settings.hullShield = true; return hullPlace(); })).toBe("arcs");
    expect(await page.evaluate(() => { profile.settings.hullPlace = "ship"; delete profile.settings.hullShield; hullFirst(); return hullPlace(); }), "a pick is never changed").toBe("ship");
  });

  // "yes, adjust minimalist" (AdobeWan, 2026-12-29): its marks stand where the arcs would.
  test("a new setup in Minimalist starts on the bar and follows Display Style, until the pilot picks a position", async ({ app, page }) => {
    await link(page); await open(app, page, { profile: V() });
    await page.evaluate(() => { setEditing(true); delete profile.settings.hullShield; delete profile.settings.hullPlace; hullFirst(); profile.settings.hullShield = true; const t = SHIP_TEMPLATES.find(t => t.id === "ship-aegis-gladius"); profile.widgets = []; buildShipLook(t, "panel"); activeLayout().preset = t.id; activeLayout().look = "panel"; closeWizard(); hullPaint(); });
    const at = () => page.evaluate(() => [hullPlace(), document.querySelector("#hull").className.match(/at-\w+/)[0]]), look = l => page.evaluate(l => setShipLook(l, { force: true }), l);
    expect(await at()).toEqual(["arcs", "at-arcs"]);
    // Selected while Display Style moves it: the handles go to the bar with it, not round the space the arcs left.
    await page.evaluate(() => setSelection(["@hull"])); await look("minimal"); expect(await at()).toEqual(["bar", "at-bar"]);
    const [handles, bar] = await page.evaluate(() => [document.querySelector("#resize"), hull.el].map(e => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; }));
    handles.forEach((v, i) => expect(Math.abs(v - bar[i]), "handles on the bar: " + handles + " / " + bar).toBeLessThan(16));
    await page.evaluate(() => setSelection([]));
    await page.evaluate(() => save()); await app.reload(); expect((await page.evaluate(() => hullPlace())), "kept after a reload").toBe("bar"); await page.evaluate(() => { setEditing(true); hullPaint(); });
    await look("proj"); expect(await at()).toEqual(["arcs", "at-arcs"]);
    await page.evaluate(() => { profile.settings.hullPlace = "arcs"; }); await look("minimal"); expect((await at())[0], "a pick holds").toBe("arcs");
  });

  test("in Edit Mode only its lines and numbers are picked up, not the space around the crosshair", async ({ app, page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 }); await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "arcs", hullAsked: true, gridSnap: false, smartGuides: false }) });
    await page.evaluate(() => { setEditing(true); }); await shows(page, { hull: "84%", shield: "62%" });
    const hit = (x, y) => page.evaluate(([x, y]) => !!document.elementFromPoint(x, y).closest("#hull"), [x, y]); expect(await hit(960, 540)).toBe(false); expect(await hit(812, 540)).toBe(true);
    await page.mouse.move(812, 540); await page.mouse.down(); await page.mouse.move(832, 540); await page.mouse.move(872, 600, { steps: 4 }); await page.mouse.up();
    const d = await drawn(page); near(d.hull.l, -88, "dragged along"); near(d.hull.t, -22.3, "and down");
    expect((await app.profile()).settings.hullAt.arcs.size).toBe(1);
    const spot = await page.evaluate(() => hullSpot()); await app.flushSave(); const saved = await app.storedProfile();   // it was dropped when the page opened again
    for (const place of ["arcs", "sides"]) expect(await page.evaluate(([p, k]) => { p.settings.hullAt = { [k]: p.settings.hullAt.arcs }; return normalize(p).settings.hullAt[k]; }, [JSON.parse(JSON.stringify(saved)), place]), place).toEqual(spot);
  });
});

// AdobeWan, 2026-12-28, from the Arrow: "it seems way too high. We want this as close to the dash as possible without occluding the
// radar or other widgets." On every ship it stays clear of the widgets that ship's layout puts there.
test("the bar sits just above the dash, clear of the game's readouts and of our own widgets, on every ship and look", async ({ app, page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 }); await link(page); await open(app, page, { profile: V() });
  const { bad, low, arrow, unknown } = await page.evaluate(async () => {
    hull.health = 1; hull.shield = 1; hull.faces = [1]; const bad = [], tops = {};
    const box = () => { const r = document.querySelector("#hull").getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
    for (const t of SHIP_TEMPLATES) for (const look of LOOK_IDS) {
      profile.widgets = []; buildShipLook(t, look); closeWizard(); activeLayout().preset = t.id; hullPaint(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const h = box(); tops[t.name] = h;
      for (const w of document.querySelectorAll("#stage .widget")) { const r = w.getBoundingClientRect(); if (r.width && r.left < h[2] && r.right > h[0] && r.top < h[3] + 4 && r.bottom > h[1] - 4) bad.push(`${t.name} ${look}: ${h} on ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); }
    }
    activeLayout().preset = SAFE_SHIPS[0].id; hullPaint();
    return { bad, low: Object.entries(tops).filter(([, b]) => b[3] > 704).map(([n]) => n), arrow: tops["Anvil Arrow"], unknown: box() };
  });
  expect(bad).toEqual([]);
  // Arena Commander's score tally, measured on AdobeWan's screenshot ("pops up where I have the bar placed"): 842 to 1084 across, 706 to 806 down.
  expect(low, "above the score tally").toEqual([]); expect(arrow, "as close to the dash as the tally lets it").toEqual([836, 668, 1084, 704]);
  expect(unknown[1], "a ship we have no picture of: clear of the highest radar").toBe(608);
});

test("a bar parked by the screen's edge in v3.2.0, where it was smaller, is still wholly on the screen", async ({ app, page }) => {
  // Saved by the corner of the old 144 x 24 box: by the right edge, by the left one, in a corner. One in the open keeps its middle.
  await page.setViewportSize({ width: 1920, height: 1080 });
  for (const [x, y, middle] of [[1752, 500], [1776, 1056], [0, 0], [600, 300, 672]]) {
    await page.unrouteAll(); await link(page);
    await open(app, page, { profile: V({ hullShield: true, hullPlace: "bar", hullAt: { bar: { x, y, size: 1 } } }) });
    await page.evaluate(() => { Object.assign(hull, { health: 0.84, shield: 0.62, faces: [0.62], mode: "" }); hullPaint(); });
    const at = await page.evaluate(() => { const b = [...document.querySelectorAll("#hull .hs-v, #hull .hs-frame svg, #hull .hs-t")].map(e => e.getBoundingClientRect()); return { l: Math.min(...b.map(q => q.left)), r: Math.max(...b.map(q => q.right)), t: Math.min(...b.map(q => q.top)), b: Math.max(...b.map(q => q.bottom)), mid: document.querySelector("#hull .hs-shield .hs-t").getBoundingClientRect() }; });
    expect(at.l, `saved at ${x}, ${y}`).toBeGreaterThanOrEqual(-1); expect(at.r, `saved at ${x}, ${y}`).toBeLessThanOrEqual(1921);
    expect(at.t, `saved at ${x}, ${y}`).toBeGreaterThanOrEqual(-1); expect(at.b, `saved at ${x}, ${y}`).toBeLessThanOrEqual(1081);
    if (middle) expect((at.mid.left + at.mid.right) / 2).toBeCloseTo(middle, 0);
  }
});

test("it goes by the ship the pilot sits in, and a spot the pilot picked holds on every ship", async ({ app, page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 }); const l = await link(page); await open(app, page, { profile: V() });
  const y = () => page.evaluate(() => Math.round(document.querySelector("#hull").getBoundingClientRect().top)), sit = (cls, name, maker) => l.raw({ t: "seat", state: "seated", role: "pilot", cls, name, maker, vtype: "spaceship" });
  sit("AEGS_Gladius", "Gladius", "Aegis Dynamics"); l.say({ shield: 1, health: 1 }); await expect.poll(y).toBe(600);
  sit("ANVL_Paladin", "Paladin", "Anvil Aerospace"); l.say({ shield: 1, health: 1 }); await expect.poll(y).toBe(664);
  await page.evaluate(() => { profile.settings.hullAt = { bar: { x: 860, y: 300, size: 1 } }; hullPaint(); }); expect(await y()).toBe(294);
  sit("AEGS_Gladius", "Gladius", "Aegis Dynamics"); await page.waitForTimeout(100); expect(await y()).toBe(294);
});

// AdobeWan, 2026-12-28: "it's still not centered, and the % and label values aren't vertically aligned." The boxes were right; the
// letters weren't. So this measures the letters: the pixels each part really draws, on the screens pilots have. Windows gives fonts
// other line heights than Linux does, so the Windows check in .github/workflows/windows.yml runs this too.
for (const [screen, width, height, deviceScaleFactor] of [["1080p", 1920, 1080, 1], ["4K", 3840, 2160, 1], ["4K at 150%", 2560, 1440, 1.5]]) test.describe("drawn on " + screen, () => {
  test.use({ viewport: { width, height }, deviceScaleFactor });
  test("Shield over Hull, both centered on the crosshair and equally long, each percent level with its own bar", async ({ app, page }) => {
    await link(page); await open(app, page, { profile: V({ hullShield: true, background: "solid", bgColor: "#000000" }) });
    // The pixels one part draws, in screen pixels: left and right from the center of the screen, top and bottom from the top of the readout.
    const ink = async sel => {
      const clip = await page.evaluate(sel => {
        let st = document.querySelector("#only"); if (!st) { st = document.createElement("style"); st.id = "only"; document.head.append(st); }
        st.textContent = `html, body { background: #000 !important; } body * { visibility: hidden !important; } ${sel}, ${sel} * { visibility: visible !important; } #hull, #hull .hs-t { opacity: 1 !important; } #hull { outline: none !important; } #hull .hs-lit::before { box-shadow: none !important; }`;
        const r = document.querySelector("#hull").getBoundingClientRect(); return { x: Math.floor((r.x - 8) / 2) * 2, y: Math.floor((r.y - 8) / 2) * 2, width: Math.ceil(r.width) + 16, height: Math.ceil(r.height) + 16 };
      }, sel);
      const png = (await page.screenshot({ clip })).toString("base64");
      const b = await page.evaluate(async png => {
        const img = new Image(); img.src = "data:image/png;base64," + png; await img.decode();
        const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d"); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
        let l = 1e9, r = -1, t = 1e9, b = -1; for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) > 40) { const x = i / 4 % c.width, y = Math.floor(i / 4 / c.width); l = Math.min(l, x); r = Math.max(r, x + 1); t = Math.min(t, y); b = Math.max(b, y + 1); }
        return { l, r, t, b };
      }, png);
      const c = (width / 2 - clip.x) * deviceScaleFactor; return { l: b.l - c, r: b.r - c, t: b.t, b: b.b };
    };
    const k = height * deviceScaleFactor / 1080, near = (a, b, by, what) => expect(Math.abs(a - b), `${what}: ${a} and ${b}`).toBeLessThanOrEqual(by);
    // The last two pretend the numbers' font sits higher or lower on its line, as fonts do from one PC to the next.
    for (const [edit, v, ascent] of [[false, 1], [false, 0.07], [true, 1], [true, 0.07], [false, 1, "80%"], [false, 1, "125%"]]) {
      if (ascent) await page.evaluate(async a => {
        const css = [...document.styleSheets].flatMap(x => [...x.cssRules]).filter(x => x instanceof CSSFontFaceRule && /JetBrains/.test(x.cssText)).map(x => x.cssText.replace(/font-family:[^;]+;/, `font-family: "Shifted ${a}"; ascent-override: ${a};`)).join("");
        document.head.append(Object.assign(document.createElement("style"), { textContent: css }));
        document.querySelector("#hull").style.setProperty("--vg-font-data", `"Shifted ${a}"`); await Promise.all([...document.fonts].map(f => f.load()));
      }, ascent);
      await page.evaluate(([edit, v]) => { setEditing(edit); hullMessage({ health: v, shield: v, faces: [v], mode: "scm" }); }, [edit, v]); await page.waitForTimeout(100);
      const m = {}; for (const part of ["hull", "shield"]) for (const c of ["v", "t"]) m[part + c] = await ink(`#hull .hs-${part} .hs-${c}`);
      const at = `${edit ? "editing" : "in flight"}, ${v * 100}%, ascent ${ascent || "as is"}: ${JSON.stringify(m)}`;
      if (!ascent) for (const part of ["hull", "shield"]) near((m[part + "v"].t + m[part + "v"].b) / 2, (m[part + "t"].t + m[part + "t"].b) / 2, k, `${part}: the percent's middle is level with its bar, ${at}`);
      for (const part of ["hull", "shield"]) near(-m[part + "t"].l, m[part + "t"].r, 0, `${part}: its bar's middle is the crosshair, ${at}`);
      near(m.hullt.l, m.shieldt.l, 0, `both start together, ${at}`); near(m.hullv.l, m.shieldv.l, 0, `the percents start together, ${at}`);
      for (const part of ["hull", "shield"]) near(m[part + "t"].b - m[part + "t"].t, 8 * k, 1, `${part}: as tall as the other, ${at}`);
      expect(m.hullt.t - m.shieldt.b, `Shield is on top, with room between, ${at}`).toBeGreaterThanOrEqual(4 * k - 1); expect(m.hullv.t, `the percents don't touch, ${at}`).toBeGreaterThan(m.shieldv.b);
      near(m.hullv.l - m.hullt.r, 12 * k, 2 * k, `room for the corners between bar and percent, ${at}`);
    }
    // Center Lines run through the center, not beside it.
    await page.evaluate(() => { profile.settings.centerLines = true; applySettings(); setEditing(true); });
    const g = await page.evaluate(() => { const v = document.querySelector("#center-lines .v").getBoundingClientRect(), h = document.querySelector("#center-lines .h").getBoundingClientRect(); return [v.x + v.width / 2 - innerWidth / 2, h.y + h.height / 2 - innerHeight / 2]; });
    for (const off of g) near(off * deviceScaleFactor, 0, 0.51, "center line");
  });
});

// AdobeWan, 2026-12-29: "for all shields, implement the design you proposed that tracks the countdown to regen". Simulated here: how the game's own
// shields wait is not verified in flight.
test.describe("Shield Recharge Countdown", () => {
  // Plays a fight on a clock of its own. at: [seconds, shield, what else the message says]; ask: when to look. Returns the line's fill, null for no line.
  const fight = (page, at, ask, cls = "AEGS_Gladius") => page.evaluate(([at, ask, cls]) => {
    const real = performance.now, T = (window.fightT = (window.fightT || 1e6) + 1e6), out = []; link.seat = { cls, name: "Test" };
    // How far the filled one reaches along the whole one: both bands start at the same end.
    function filled(g) { const [all, now] = g.children, cx = profile.settings.hullPlace === "arcs" ? 8 : 344; if (!now.getAttribute("d")) return 0; const ends = e => { const n = e.getTotalLength(), a = Array.from({ length: 1001 }, (_, i) => { const q = e.getPointAtLength(n * i / 1000); return Math.atan2(-q.y, q.x - cx); }); return Math.max(...a) - Math.min(...a); }; return ends(now) / ends(all); }
    function look() { const g = document.querySelector("#hull .hs-wait"), i = g.querySelector("i"); return !g.classList.contains("on") ? null : Math.round(100 * (i ? new DOMMatrix(getComputedStyle(i).transform).a : filled(g))); }
    try {
      for (const [t, v] of [...at.map(([t, v, m]) => [t, () => hullMessage({ t: "condition", shield: v, faces: [], health: 1, mode: "scm", ...m })]), ...ask.map(t => [t, () => { rechargePaint(); out.push(look()); }])].sort((a, b) => a[0] - b[0])) { performance.now = () => T + t * 1000; v(); }
    } finally { performance.now = real; }
    return out;
  }, [at, ask, cls]);
  const start = async (app, page, o) => { await link(page); await open(app, page, { profile: V({ hullShield: true, hullPlace: "arcs", shieldRecharge: true, ...o }) }); };
  const HIT = w => [[0, 1], [1, 0.6], [1 + w, 0.61]], times = page => page.evaluate(() => JSON.parse(localStorage.getItem("joi.shieldRecharge")));

  test("off for everyone until its switch in Experimental Features, and it keeps nothing while it is off", async ({ app, page }) => {
    await start(app, page, { shieldRecharge: undefined }); expect(await page.evaluate(() => [rechargeOn(), SHARED_SETTINGS.includes("shieldRecharge")])).toEqual([false, true]);
    expect(await fight(page, [...HIT(7), [20, 0.4]], [2, 21])).toEqual([null, null]); expect(await times(page)).toBeNull();
    await page.evaluate(() => { setEditing(true); selected.clear(); panelMode = "settings"; renderPanel(); });
    await page.locator(".trow .lab", { hasText: "Shield Recharge Countdown" }).click(); await expect.poll(async () => (await app.profile()).settings.shieldRecharge).toBe(true);
  });

  test("on every position: nothing while the ship's wait isn't known, then it fills, starts over with a hit, and goes when the recharge starts", async ({ app, page }) => {
    await start(app, page);
    for (const place of ["arcs", "sides", "bar", "ship", "hud"]) {
      await page.evaluate(p => { profile.settings.hullPlace = p; localStorage.removeItem("joi.shieldRecharge"); recharge.known = null; hullPaint(); }, place);
      expect(await fight(page, HIT(8), [2, 5, 10], "TEST_New"), place + ": the first fight").toEqual([null, null, null]);
      expect(await fight(page, [[0, 1], [1, 0.6], [5, 0.5], [13, 0.51]], [1, 3, 4.9, 5, 7, 12.9, 13], "TEST_New"), place).toEqual([0, 25, 49, 0, 25, 99, null]);
    }
    const [bar, wait] = await page.evaluate(() => { profile.settings.hullPlace = "bar"; hullPaint(); return ["#hull .hs-shield .hs-t", "#hull .hs-wait"].map(q => { const e = document.querySelector(q); e.classList.add("on"); const r = e.getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom]; }); });
    expect(wait.slice(0, 2)).toEqual(bar.slice(0, 2)); expect(wait[3], "over the bar, not on it").toBeLessThan(bar[2]);
  });

  // "I hate it when a stroke ends abruptly or looks like it's a mistake/error" (AdobeWan, 2026-12-29, on this line's open end beside the arc's closed one).
  test("the line ends where the arc ends", async ({ app, page }) => {
    await start(app, page);
    for (const place of ["arcs", "sides"]) {
      const g = await page.evaluate(p => {
        profile.settings.hullPlace = p; hullMessage({ t: "condition", shield: 0.5, faces: [], health: 1, mode: "scm" });
        const q = c => document.querySelector("#hull .hs-shield " + c), [track, line] = document.querySelectorAll("#hull .hs-wait path"), arc = q(".hs-grab"), cx = p === "arcs" ? 8 : 344;
        line.setAttribute("d", line.closest(".hs-part").wait(1)); const at = (e, t) => { const n = e.getTotalLength(), a = Array.from({ length: 2001 }, (_, i) => { const o = e.getPointAtLength(n * i / 2000); return Math.atan2(o.y, o.x - cx) * 180 / Math.PI; }); return Math[t ? "min" : "max"](...a); };
        return { ends: [0, 1].flatMap(t => [at(track, t) - at(arc, t), at(line, t) - at(arc, t)]) };
      }, place);
      for (const e of g.ends) expect(Math.abs(e), place + ": on the arc's own end").toBeLessThan(0.05);
    }
  });

  test("a shield that is down has its own, longer wait, and each ship its own two", async ({ app, page }) => {
    await start(app, page); await fight(page, HIT(7.2), []); expect(await fight(page, [[0, 0.1], [1, 0], [14.4, 0.01]], [7.7]), "down isn't timed yet: from the other one").toEqual([50]);
    expect(await times(page)).toEqual({ AEGS_Gladius: { hit: [7.2], down: [13.4] } });
    expect(await fight(page, [[0, 0.1], [1, 0]], [7.7])).toEqual([50]); expect(await fight(page, [[0, 1], [1, 0.6]], [3], "TEST_New"), "another ship").toEqual([null]);
    await app.reload(); await expect.poll(() => page.evaluate(() => link.status)).toBe("connected"); expect(await fight(page, [[0, 1], [1, 0.6]], [4.6]), "kept on this PC").toEqual([50]);
  });

  test("a wrong time corrects itself, and one odd fight changes nothing for long", async ({ app, page }) => {
    await start(app, page); const wait = () => page.evaluate(() => rechargeWait("AEGS_Gladius", false));
    await fight(page, HIT(12), []); expect(await wait(), "hits too small to see made it long").toBe(12);
    await fight(page, HIT(7.2), []); expect(await wait()).toBe(7.2);
    for (const w of [9, 7.3, 3, 7.4]) await fight(page, HIT(w), []); expect(await wait(), "one short time is not believed").toBe(7.2);
    await fight(page, HIT(10), []); await fight(page, HIT(10.2), []); expect(await wait(), "another shield generator: two that agree").toBe(10);
    expect(await fight(page, [[0, 1], [1, 0.6]], [10.9, 11.5, 12.5]), "full, and gone when no recharge came").toEqual([99, 100, null]);
  });

  // AdobeWan's flight video, 2026-12-30: 13.4 s the first time; the second time the HIT light came on at 94.3 and went out at 99.25, and the shield came back at 105.78.
  const lit = { hit: true }, FIRST = [[55, 0.16, lit], [55.9, 0, lit], [57.3, 0], [69.35, 0.01], [73, 1]];
  const SECOND = [[80, 1], [85, 0.54, lit], [86.6, 0.11, lit], [87.6, 0.11], [88.77, 0, lit], [90.6, 0], [94.3, 0, lit], [99.25, 0], [105.78, 0.01]];
  test("hits on a shield that is down make the line wait for them, and don't spoil the ship's times", async ({ app, page }) => {
    await start(app, page); await fight(page, FIRST, []); expect(await times(page)).toEqual({ AEGS_Gladius: { hit: [], down: [13.5] } });
    const [early, hit, end, back] = await fight(page, SECOND, [94, 98, 105, 105.78]);
    expect(early).toBe(39); expect(hit, "being hit").toBeGreaterThan(50); expect(hit).toBeLessThan(62); expect(end, "nearly full, and still there").toBeGreaterThan(94); expect(end).toBeLessThanOrEqual(100); expect(back).toBeNull();
    const t = await page.evaluate(() => [rechargeWait("AEGS_Gladius", false), rechargeWait("AEGS_Gladius", true)]); expect(Math.abs(t[0] - 7.2)).toBeLessThan(0.2); expect(Math.abs(t[1] - 13.4)).toBeLessThan(0.2);
    // An older Link says nothing of hits: the line is full too early, as before, and the longer time isn't believed.
    await page.evaluate(() => { localStorage.removeItem("joi.shieldRecharge"); recharge.known = null; recharge.light = false; }); const old = a => a.map(([t, v]) => [t, v]);
    await fight(page, old(FIRST), []); expect(await fight(page, old(SECOND), [102.4, 104])).toEqual([100, null]); expect(await page.evaluate(() => rechargeWait("AEGS_Gladius", true))).toBe(13.5);
  });

  // Two waits of a shield that was down, with the timing of a recorded Arrow match (2026-12-31) and made-up shield and hull numbers. Tap 6.3 s, down 11.7 s.
  test("a HIT light that doesn't restart the wait never saves a wrong time, and a hit that does still moves the line", async ({ app, page }) => {
    await start(app, page); const known = () => page.evaluate(() => { localStorage.setItem("joi.shieldRecharge", '{"ANVL_Arrow":{"hit":[6.3],"down":[11.7]}}'); recharge.known = null; }), saved = { ANVL_Arrow: { hit: [6.3], down: [11.7] } };
    // No hull lost, the light on and off, and the recharge 11.7 s after the shield went down: in a gap of the light, then while it is lit.
    const flashes = [[0, 1], [1, 0.4, lit], [2, 0.4], [4, 0, lit], [4.6, 0], [5.6, 0, lit], [9.6, 0], [10.7, 0, lit], [13.5, 0], [14, 0, lit]];
    for (const back of [[[15, 0], [15.7, 0.01]], [[15.7, 0.01, lit]]]) { await known(); await fight(page, [...flashes, ...back], [], "ANVL_Arrow"); expect(await times(page)).toEqual(saved); }
    // The same for a shield that isn't down.
    await known(); await fight(page, [[0, 1], [1, 0.4, lit], [2, 0.4], [3.5, 0.4, lit], [5.5, 0.4], [7.3, 0.41]], [], "ANVL_Arrow"); expect(await times(page)).toEqual(saved);
    // Hull lost until 7 s after the shield went down, the light out 0.8 s later: the recharge came at 13.3 s, a tap's wait after that hit.
    await known(); const [full, back] = await fight(page, [[0, 0.1, lit], [2, 0, lit], [6, 0, { hit: true, health: 0.9 }], [9, 0, { hit: true, health: 0.8 }], [9.8, 0, { health: 0.8 }], [15.3, 0.01, { health: 0.8 }]], [15.2, 15.3], "ANVL_Arrow");
    expect(full, "still there, and full").toBeGreaterThan(96); expect(back).toBeNull(); expect(await times(page)).toEqual(saved);
  });

  // "The only problem is it has to happen once in a 'sitting'" (AdobeWan, 2026-12-30).
  test("a ship's first fight has a line, from the wiki's time for its stock shield, and Settings says so until it is timed", async ({ app, page }) => {
    await start(app, page); const says = () => page.evaluate(() => { setEditing(true); selected.clear(); panelMode = "settings"; renderPanel(); const t = document.querySelector("#recharge-times").textContent; setEditing(false); return t; });
    expect(await fight(page, [[0, 1], [1, 0.6]], [5.3])).toEqual([50]); expect(await says()).toBe("Test: 8.6 s after a hit, 16.0 s once the shield is down. From the Star Citizen Wiki, until yours is timed.");
    expect(await page.evaluate(() => [rechargeWait("AEGS_Gladius_Some_Paint", false), rechargeWait("AEGS", false), rechargeWait("", false)])).toEqual([8.6, 0, 0]);
    await fight(page, [[0, 0.2], [1, 0], [6, 1]], []); expect(await times(page), "a new ship after a duel is not a recharge").toBeNull();
    await fight(page, FIRST, []); expect(await says()).toBe("Test: 7.3 s after a hit, 13.5 s once the shield is down.");
  });

  // "we also don't want to get a false when the shields go down when switching to nav mode", "As well as when switching from nav to SCM" (AdobeWan, 2026-12-30).
  test("going to NAV and back shows no line and is never timed, until the shield has started to come back", async ({ app, page }) => {
    await start(app, page); const nav = { mode: "nav" };
    expect(await fight(page, [[0, 1], [1, 1, nav], [2, 0.5, nav], [3, 0, nav], [20, 0, nav], [21, 0.2], [22, 0], [30, 0.01], [32, 0.3], [40, 1]], [2.5, 4, 21.5, 23, 31, 33])).toEqual([null, null, null, null, null, null]);
    expect(await times(page)).toBeNull(); expect(await fight(page, [[41, 1], [42, 0.6]], [46.3]), "a real hit after it").toEqual([50]);
    await page.evaluate(() => { recharge.level = null; });   // the shield falls before the game says NAV: no hit, no line
    expect(await fight(page, [[0, 1], [1, 0.6, lit], [2.5, 0.6], [8.2, 0.61], [10, 1], [20, 0.4], [21, 0], [22, 0, nav]], [20.5, 21.5, 23])).toEqual([null, null, null]);
    expect((await times(page)).AEGS_Gladius.down).toEqual([]);
  });

  test("NAV, changing ships and lost telemetry are never timed, and odd saved times are dropped", async ({ app, page }) => {
    await start(app, page);
    await fight(page, [[0, 1], [1, 0.6], [2, 0, { mode: "nav" }], [9, 0.3], [10, 0.4]], []); await fight(page, [[0, 1], [1, 0.6], [4, null], [9, 0.7]], []); await fight(page, [[0, 1], [1, 0.6]], []); await fight(page, [[5, 0.8]], [], "ANVL_Arrow"); await fight(page, HIT(0.4), []); await fight(page, HIT(90), []);
    expect(await times(page)).toBeNull();
    expect(await page.evaluate(() => { localStorage.setItem("joi.shieldRecharge", '{"A b":{"hit":[5]},"OK":{"hit":["x",-1,5,1e9,null],"down":7},"NO":3}'); recharge.known = null; return [...rechargeKnown()]; })).toEqual([["OK", { hit: [5], down: [] }]]);
    expect(await page.evaluate(() => { localStorage.setItem("joi.shieldRecharge", "{"); recharge.known = null; return rechargeKnown().size; })).toBe(0);
  });
});
