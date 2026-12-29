// Stay on the Dash (AdobeWan, 2026-12-28: "have them maintain their 'forward position'"): with OpenTrack running, In-Game's
// widgets turn with the cockpit. The app reads the angles (ingame/src/head.rs); here a stand-in sends them. How it lines up
// with the real game, and its Timing, can only be checked in flight.
const { test, expect, readFixture } = require("./fixtures/app");
const VALID = JSON.parse(readFixture("valid.json"));

const start = async (app, page, settings = {}) => {
  await page.addInitScript(() => { window.__said = []; window.ipc = { postMessage: m => window.__said.push(JSON.parse(m)) }; });
  await app.open({ query: "?ingame", profile: { ...VALID, settings: { ...VALID.settings, ...settings } } });
};
const asked = page => page.evaluate(() => __said.filter(m => m.t === "head").map(m => m.on));
const stage = page => page.evaluate(() => document.querySelector("#stage").style.transform);
// The tracker, sending these angles until told others.
const look = (page, pose, front = true) => page.evaluate(([pose, front]) => {
  clearInterval(window.__head); const say = () => sotInGame.head([[performance.now(), ...pose]], front); say(); window.__head = setInterval(say, 16);
}, [pose, front]);
const gone = page => page.evaluate(() => { clearInterval(window.__head); sotInGame.head(null, true); });

test("off, the app is never asked, nothing moves and nothing runs", async ({ app, page }) => {
  await start(app, page);
  const was = await stage(page);
  await look(page, [20, 0, 0]); await page.waitForTimeout(200);
  expect(await stage(page)).toBe(was);
  expect(await asked(page)).toEqual([]);
  expect(await page.evaluate(() => [dash.raf, document.body.classList.contains("on-dash")])).toEqual([0, false]);
});

test("on, every point goes where a camera turned that far shows it; a tracker that stops brings the widgets back", async ({ app, page }) => {
  await start(app, page, { stayOnDash: true });
  expect(await asked(page)).toEqual([true]);
  const was = await stage(page);
  for (const pose of [[20, 0, 0], [0, 12, 0], [-15, -8, 0], [10, 5, 10]]) {
    await look(page, pose);
    await expect.poll(() => page.evaluate(() => dash.part === 1 && dash.angle.join())).toBe(pose.join());
    await page.waitForTimeout(50);
    // Worked out here on its own: FOV 100, yaw to the left, pitch down and roll to the left are positive; the neck leans back 7 degrees.
    const off = await page.evaluate(pose => {
      const f = innerWidth / 2 / Math.tan(50 * Math.PI / 180), [y, p, r] = pose.map(d => d * Math.PI / 180), m = new DOMMatrix(document.querySelector("#stage").style.transform), k = overlayScale();
      return Math.max(...[[300, 900], [960, 800], [1500, 1000]].map(([X, Y]) => {
        let [x, v, z] = [(X * k - innerWidth / 2) / f, (Y * k - innerHeight / 2) / f, 1];
        const lean = d => { const t = d * Math.PI / 180; [v, z] = [v * Math.cos(t) - z * Math.sin(t), v * Math.sin(t) + z * Math.cos(t)]; };
        lean(7); [x, z] = [x * Math.cos(y) + z * Math.sin(y), z * Math.cos(y) - x * Math.sin(y)]; lean(-7);
        [v, z] = [v * Math.cos(p) - z * Math.sin(p), v * Math.sin(p) + z * Math.cos(p)];
        [x, v] = [x * Math.cos(r) - v * Math.sin(r), x * Math.sin(r) + v * Math.cos(r)];
        const q = m.transformPoint(new DOMPoint(X, Y));
        return Math.hypot(q.x / q.w - (innerWidth / 2 + f * x / z), q.y / q.w - (innerHeight / 2 + f * v / z));
      }));
    }, pose);
    expect(off).toBeLessThan(0.05);
  }
  await gone(page);
  await expect.poll(() => stage(page)).toBe(was);
  expect(await page.evaluate(() => [dash.raf, document.body.classList.contains("on-dash")])).toEqual([0, false]);
});

// AdobeWan, 2026-12-28, in flight: "it does not affect the HP bars".
test("Hull and Shield turns with the cockpit too, in every position, and stands still without a tracker", async ({ app, page }) => {
  await start(app, page, { stayOnDash: true, hullShield: true });
  for (const place of ["arcs", "sides", "bar", "ship", "hud"]) {
    await page.evaluate(place => { hull.told = true; hull.shield = 0.9; hull.health = 0.8; hull.mode = "scm"; profile.settings.hullPlace = place; hullPaint(); }, place);
    const at = () => page.evaluate(() => { const e = document.querySelector("#hull"); return e.hidden ? "hidden" : e.style.transform; });
    const was = await at(); expect(was).toMatch(/^scale/);
    await look(page, [15, -6, 0]);
    await expect.poll(() => page.evaluate(() => dash.part === 1 && dash.angle.join())).toBe("15,-6,0");
    expect(await page.evaluate(was => { const a = new DOMMatrix(document.querySelector("#hull").style.transform).toFloat64Array(), b = new DOMMatrix(dash.at + was).toFloat64Array(); return Math.max(...a.map((v, i) => Math.abs(v - b[i]))); }, was), place).toBeLessThan(0.01);
    await page.evaluate(() => hullPaint()); expect(await at(), "new numbers don't put it back").toContain("matrix3d");
    await gone(page); await expect.poll(at).toBe(was);
  }
});

test("looking left moves the dash to the right, as far as the pilot's Field of View says", async ({ app, page }) => {
  await start(app, page, { stayOnDash: true });
  // How far the middle of the screen moves.
  const far = () => page.evaluate(() => { const k = overlayScale(), q = new DOMMatrix(document.querySelector("#stage").style.transform).transformPoint(new DOMPoint(innerWidth / 2 / k, innerHeight / 2 / k)); return q.x / q.w - innerWidth / 2; });
  const tan = d => Math.tan(d * Math.PI / 180), { width, height } = page.viewportSize();
  await look(page, [10, 0, 0]);
  // Around a neck that leans back 7 degrees.
  const s = Math.sin(7 * Math.PI / 180) ** 2, turn = Math.sin(Math.PI / 18) * Math.cos(7 * Math.PI / 180) / (Math.cos(Math.PI / 18) * (1 - s) + s);
  await expect.poll(far).toBeCloseTo(width / 2 / tan(50) * turn, 1);
  await page.evaluate(() => { profile.settings.viewFov = 60; });
  await expect.poll(far).toBeCloseTo(height / 2 / tan(30) * turn, 1);
});

test("Timing: a turn shows that much later", async ({ app, page }) => {
  await start(app, page, { stayOnDash: true, dashTiming: 100 });
  // A steady turn, 0.05 degrees a millisecond: what is shown is what was sent 100 ms before.
  const lag = await page.evaluate(() => {
    dash.boot = dash.sent = true; dash.live = true; dash.skew = 5; dash.buf = Array.from({ length: 40 }, (_, i) => [i * 8, i * 0.4, 0, 0]);
    return dashAngle(5 + 300)[0];
  });
  expect(lag).toBeCloseTo(10, 5);
});

test("Edit Mode stands still, and the widgets are on the dash again after it", async ({ app, page }) => {
  await start(app, page, { stayOnDash: true });
  const was = await stage(page);
  await look(page, [20, 0, 0]); await expect.poll(() => stage(page)).not.toBe(was);
  await page.evaluate(() => sotInGame.edit(true));
  await expect.poll(() => stage(page)).toBe(was);
  await page.evaluate(() => sotInGame.edit(false));
  await expect.poll(() => stage(page)).not.toBe(was);
});

test("the game's own key, stick button or gamepad button for head tracking brings them back and out again", async ({ app, page }) => {
  await start(app, page, { stayOnDash: true });
  const was = await stage(page), on = () => page.evaluate(() => dash.on);
  await look(page, [20, 0, 0]);
  const codes = () => page.evaluate(() => __said.filter(m => m.t === "keys").at(-1).codes);
  expect(await codes()).toContain("NumpadDivide");   // the game's own key, until the controls file is read
  const key = (c, d) => page.evaluate(([c, d]) => sotInGame.keys([[c, d]]), [c, d]);
  await key("NumpadDivide", true); await key("NumpadDivide", false);
  await expect.poll(() => stage(page)).toBe(was);
  await key("NumpadDivide", true); await key("NumpadDivide", false);
  await expect.poll(() => stage(page)).not.toBe(was);
  // As in a real controls file: Pause, button 18 of the left stick, and Right Ctrl with that button for something else.
  await page.evaluate(() => { gb.head = normalizeHeadKeys([{ b: "Pause", w: [], x: [] }, { b: "b17", w: [], x: ["ControlRight"], d: "3344:8384", i: 2 }, { b: "b12", w: ["b4"], x: [], d: "gp" }, { b: "<b>", w: [], x: [] }]); inGameKeys(); });
  expect(await page.evaluate(() => gb.head.length)).toBe(3);
  expect(await codes()).toEqual(expect.arrayContaining(["ControlRight", "Pause"]));
  await key("Pause", true); expect(await on()).toBe(false); await key("Pause", false);
  let n = 0;
  const pad = (i, id, m, ...down) => page.evaluate(([i, id, m, down, n]) => sotInGame.pads([{ i, id, m, n, a: [0, 0], b: Array.from({ length: 24 }, (_, b) => down.includes(b) ? 1 : 0) }]), [i, id, m, down, ++n]);
  const STICK = [0, "LEFT VPC Stick (Vendor: 3344 Product: 8384)", ""], XBOX = [1, "Xbox 360 Controller (XInput STANDARD GAMEPAD)", "standard"];
  await pad(...STICK, 17); expect(await on()).toBe(true); await pad(...STICK, 17); expect(await on()).toBe(true); await pad(...STICK);
  await key("ControlRight", true); await pad(...STICK, 17); await pad(...STICK); await key("ControlRight", false);
  expect(await on()).toBe(true);
  await pad(...XBOX, 12); expect(await on()).toBe(true); await pad(...XBOX);
  await pad(...XBOX, 4, 12); expect(await on()).toBe(false);
  // In another window the game doesn't hear it.
  await look(page, [20, 0, 0], false); await key("Pause", true); await key("Pause", false);
  expect(await on()).toBe(false);
});

test("its one switch is in Settings, under Experimental Features, in In-Game only, with Timing under it", async ({ app, page }) => {
  await start(app, page);
  await page.evaluate(() => { sotInGame.edit(true); setSelection([], "settings"); });
  const sw = page.getByRole("checkbox", { name: "Stay on the Dash" }).or(page.getByRole("switch", { name: "Stay on the Dash" }));
  await expect(sw).toHaveCount(1); await expect(page.getByLabel("Timing", { exact: true })).toHaveCount(0);
  await page.locator(".trow .lab", { hasText: "Stay on the Dash" }).click();
  await expect(page.getByRole("slider", { name: "Timing" })).toHaveValue("65");
  await expect(page.locator("#dash-status")).toContainText("OpenTrack isn't running");
  await look(page, [0, 0, 0]); await expect(page.locator("#dash-status")).toContainText("Following your head");
  expect(await asked(page)).toEqual([true]);
  await page.locator(".trow .lab", { hasText: "Stay on the Dash" }).click();
  expect(await asked(page)).toEqual([true, false]);
  await page.evaluate(() => { IN_GAME = false; renderPanel(); });
  await expect(sw).toHaveCount(0);
});
