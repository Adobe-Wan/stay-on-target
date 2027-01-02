// Stay on the Dash (AdobeWan, 2026-12-28: "have them maintain their 'forward position'"): with OpenTrack running, In-Game's
// widgets turn with the cockpit. The app reads the angles (link/src/head.rs); here a stand-in sends them. How it lines up
// with the real game, and its Timing, can only be checked in flight.
const { test, expect, readFixture, APP_BUILD } = require("./fixtures/app");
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
    // Worked out here on its own: FOV 100, yaw to the left, pitch down and a tilt to the right are positive; the neck leans back 7 degrees.
    const off = await page.evaluate(pose => {
      const f = innerWidth / 2 / Math.tan(50 * Math.PI / 180), [y, p, r] = [pose[0], pose[1], -pose[2]].map(d => d * Math.PI / 180), m = new DOMMatrix(document.querySelector("#stage").style.transform), k = overlayScale();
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

// AdobeWan, 2026-12-29, in flight: "The quantum effects are not following eye tracking".
test("Quantum Travel turns with the cockpit too, whole, from lining up to arrival, and goes back without a tracker", async ({ app, page }) => {
  await start(app, page, { stayOnDash: true, quantumTravel: true });
  // How far the portal's middle and the canvas's corners are from where the widgets' turn puts them, and whether the canvas ends at the screen's edge.
  const off = () => page.evaluate(() => {
    const cv = document.querySelector("#quantum"); if (!cv) return "none";
    const g = quantum.geo, [l, t, w, h] = ["left", "top", "width", "height"].map(k => parseFloat(cv.style[k])), own = new DOMMatrix(cv.style.transform || "none"), turn = new DOMMatrix(dash.at || "none"), at = (m, x, y) => { const p = m.transformPoint(new DOMPoint(x, y)); return [p.x / p.w, p.y / p.w]; };
    const far = Math.max(...[[g.x, g.y], [l, t], [l + w, t + h]].map(([X, Y]) => { const a = at(own, X - l, Y - t), b = at(turn, X, Y); return Math.hypot(a[0] + l - b[0], a[1] + t - b[1]); }));
    return { far: far < 0.05, turned: dash.at !== "" && cv.style.transform !== "", whole: l <= g.x - g.z / 2 && t <= g.y - g.z / 2 && l + w >= g.x + g.z / 2 && t + h >= g.y + g.z / 2 };
  });
  await look(page, [15, 8, 0]);
  await expect.poll(() => page.evaluate(() => dash.part === 1 && dash.angle.join())).toBe("15,8,0");
  await page.evaluate(() => quantumFeed({ s: "align", cal: 0.6, eta: null, kind: "world" }));
  await expect.poll(off, "lining up").toEqual({ far: true, turned: true, whole: true });
  await page.evaluate(() => quantumFeed({ s: "travel", cal: 1, eta: 60, kind: "world" }));
  await expect.poll(() => page.evaluate(() => quantum.away)).toBe(true);
  expect(await off(), "in the tunnel").toEqual({ far: true, turned: true, whole: true });
  await look(page, [-20, 0, 0]); await expect.poll(() => page.evaluate(() => dash.angle.join())).toBe("-20,0,0");
  expect(await off(), "the head turns in the tunnel").toEqual({ far: true, turned: true, whole: true });
  await gone(page); await expect.poll(() => page.evaluate(() => [dash.at, document.querySelector("#quantum").style.transform].join())).toBe(",");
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

// AdobeWan, 2027-01-02: "it visibly 'jitters/judders' when moving near-off screen/in the corner of the user's eye".
test("a tracker's uneven steps are evened out while the head turns, without lag; a small step at rest is taken at once", async ({ app, page }) => {
  await start(app, page, { stayOnDash: true });
  // 90 degrees a second, each angle up to 3 ms off its time. Worked out at 90 moments: how far from the true turn Timing (65 ms) ago.
  const turn = await page.evaluate(() => {
    dash.skew = 0; dash.buf = []; for (let i = 0; i < 60; i++) dash.buf.push([i * 8, (i * 8 + [3, -3, 1, -2, 2, -1][i % 6]) * 0.09, 0, 0]);
    const off = [], raw = []; for (let t = 150; t < 330; t += 2) { off.push(dashAngle(t + 65)[0] - t * 0.09); raw.push(dashAt(t)[0] - t * 0.09); }
    const worst = l => Math.max(...l.map(Math.abs));
    return { raw: worst(raw), off: worst(off), lag: off.reduce((a, b) => a + b) / off.length / 0.09, still: dash.still };
  });
  expect(turn.raw).toBeGreaterThan(0.2);
  expect(turn.off, "degrees").toBeLessThan(0.06);
  expect(Math.abs(turn.lag), "ms").toBeLessThan(0.5);
  expect(turn.still).toBe(false);
  // At rest: 0.06 degrees in one 8 ms read, as the app sends it. Two places and nothing between for longer than that read; then it rests.
  const rest = await page.evaluate(() => {
    dash.buf = [[0, 5, 0, 0], [392, 5, 0, 0], [400, 5.06, 0, 0]];
    const seen = []; for (let t = 300; t < 500; t += 2) seen.push(dashAngle(t + 65)[0]);
    return { between: seen.filter(a => a !== 5 && a !== 5.06).length, last: seen.at(-1), still: dash.still };
  });
  expect(rest).toEqual({ between: 3, last: 5.06, still: true });
  // Out of a turn it ends on the last angle exactly, and asks for no more frames.
  const end = await page.evaluate(() => { dash.buf = []; for (let i = 0; i < 20; i++) dash.buf.push([i * 8, i, 0, 0]); return [[152, 184, 220].map(t => [dashAngle(t + 65)[0], dash.still]), dashLate()]; });
  expect(end[0][0][1], "still easing").toBe(false);
  expect(end[0][2]).toEqual([19, true]);
});

// AdobeWan, 2027-01-02: "update less ... without making it 'feel' inaccurate ... completely unimportant if the elements are off screen".
test("a place is drawn only when it shows: never for less than a pixel, not while everything is off the screen, and right at once on the way back", async ({ app, page }) => {
  await start(app, page, { stayOnDash: true });
  // Turns the head at a steady speed by a clock of its own and counts the places drawn. at: what is on the screen when it ends, and what should be.
  const turn = (from, to, ms) => page.evaluate(([from, to, ms]) => {
    cancelAnimationFrame(dash.raf); dash.raf = 0; const n = ms / 8, t0 = dash.test ?? 1e6; dash.test = t0 + ms + 1000; dash.skew = 0; dash.buf = [[t0 - 200, from, 0, 0]];
    Object.assign(dash, { live: true, on: true, part: 1, last: 0, looked: -Infinity, shown: null, out: false });
    const raf = requestAnimationFrame; window.requestAnimationFrame = () => 1; let drawn = 0, late = 0, was = dash.at;
    const q = (s, x, y) => { const p = new DOMMatrix(s || "none").transformPoint(new DOMPoint(x, y)); return [p.x / p.w, p.y / p.w]; };
    for (let i = 0; i < n; i++) {
      const t = t0 + i * 8; dash.buf = [-9, -8, -7, -6, -5, -4, -3, -2, -1, 0].map(j => [t + j * 8, from + (to - from) * Math.max(0, i + j) / n, 0, 0]); dashFrame(t);
      if (dash.at !== was) { drawn++; was = dash.at; }
      if (!dash.out) for (const four of dash.corners) for (const [x, y] of four) { const a = q(dash.at, x, y), b = q(dashMatrix(dash.angle), x, y); if (b[0] > 0 && b[0] < innerWidth && b[1] > 0 && b[1] < innerHeight) late = Math.max(late, Math.hypot(a[0] - b[0], a[1] - b[1])); }
    }
    const out = dash.out; window.requestAnimationFrame = raf; dash.raf = 0; return { drawn, late, out, of: n };
  }, [from, to, ms]);
  const slow = await turn(0, 4, 4000);   // 1 degree a second, some 14 px a second
  expect(slow.drawn).toBeGreaterThan(20); expect(slow.drawn, "of 500").toBeLessThan(120); expect(slow.late, "px").toBeLessThan(1.01);
  const fast = await turn(0, 40, 400);   // every place shows
  expect(fast.drawn).toBeGreaterThan(40); expect(fast.late).toBeLessThan(1.01);
  const far = await turn(120, 170, 800); expect(far.out).toBe(true); expect(far.drawn, "behind the pilot").toBeLessThan(2);
  const back = await turn(120, 0, 800); expect(back.out).toBe(false); expect(back.late, "px on the way back").toBeLessThan(1.01);
});

// AdobeWan, 2027-01-02: "Maybe if we smoothed it out as it approached the periphery? Kind of like dynamic foveated rendering, but for motion?"
test("Fade Toward the Edge: off until turned on; then fainter to the side only, and back at full ahead, in the editor and without a tracker", async ({ app, page }) => {
  await start(app, page, { stayOnDash: true, hullShield: true });
  await page.evaluate(() => { hull.told = true; hull.shield = 0.9; hull.health = 0.8; hull.mode = "scm"; profile.settings.hullPlace = "arcs"; hullPaint(); });
  const seen = () => page.evaluate(() => ["#stage", "#hull"].map(q => +getComputedStyle(document.querySelector(q)).opacity));
  const turned = async yaw => { await look(page, [yaw, 0, 0]); await expect.poll(() => page.evaluate(() => dash.part === 1 && dash.angle[0])).toBe(yaw); };
  await turned(50); expect(await seen()).toEqual([1, 1]);
  await page.evaluate(() => { profile.settings.dashFade = true; dashRun(); });
  for (const yaw of [50, -50]) { await turned(yaw); await expect.poll(seen).toEqual([0, 0]); }
  await turned(24); expect(await seen(), "where the pilot looks most, at once").toEqual([1, 1]);
  await turned(37); const [mid] = await seen(); expect(mid).toBeGreaterThan(0.3); expect(mid).toBeLessThan(0.7);
  await turned(50); await page.evaluate(() => setEditing(true)); await expect.poll(seen).toEqual([1, 1]);
  await page.evaluate(() => setEditing(false)); await expect.poll(seen).toEqual([0, 0]);
  await gone(page); await expect.poll(seen).toEqual([1, 1]);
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

test("its one switch is in Settings, under Experimental Features, with Timing under it", async ({ app, page }) => {
  await start(app, page);
  await page.evaluate(() => { sotInGame.edit(true); setSelection([], "settings"); });
  // AdobeWan, 2027-01-02: "include it in the UI when selecting the feature with a warning alert. Costs FPS."
  const cost = page.getByRole("note").filter({ hasText: "Costs FPS." }); await expect(cost, "before it is turned on").toHaveCount(1); await expect(cost).toBeVisible();
  const sw = page.getByRole("checkbox", { name: "Stay on the Dash" }).or(page.getByRole("switch", { name: "Stay on the Dash" }));
  await expect(sw).toHaveCount(1); await expect(page.getByLabel("Timing", { exact: true })).toHaveCount(0);
  await page.locator(".trow .lab", { hasText: "Stay on the Dash" }).click();
  await expect(page.getByRole("slider", { name: "Timing" })).toHaveValue("65");
  await expect(page.locator("#dash-status")).toContainText("Nothing from a head tracker yet");
  await look(page, [0, 0, 0]); await expect(page.locator("#dash-status")).toHaveText("Your tracker is on. Turn your head left and right to check it.");
  await look(page, [12, 0, 0]); await expect(page.locator("#dash-status")).toContainText("Following your head. Close the editor");
  expect(await asked(page)).toEqual([true]);
  await page.locator(".trow .lab", { hasText: "Stay on the Dash" }).click();
  expect(await asked(page)).toEqual([true, false]);
});

// AdobeWan, 2026-12-30, on "guided setup for Beam and Tobii, and a status line that says what's wrong": build it, and "Also #8",
// Stay on the Dash in OBS. What the app and Link find out is a stand-in here (link/src/tracker.rs has its own tests).
const GAME = { source: 1, on: 1, roll: 1, lean: 0 };
const pc = (page, block, apps, game = GAME) => page.evaluate(m => sotInGame.tracker(m), { t: "tracker", block, apps, game });
const settings = page => page.evaluate(() => { setEditing(true); setSelection([], "settings"); });
const ticks = page => page.locator("#dash-steps li").evaluateAll(l => l.map(e => e.classList.contains("done")));

test("the status line names the one thing to fix, and each fault has its own words", async ({ app, page }) => {
  await start(app, page, { stayOnDash: true }); await settings(page);
  const line = page.locator("#dash-status"), says = async (...a) => { await pc(page, ...a.slice(0, -1)); await expect(line).toContainText(a.at(-1)); };
  await says("none", [], null, "Nothing from a head tracker yet");
  await says("none", ["opentrack"], "OpenTrack is open, but sends nothing yet");
  await says("still", ["opentrack"], "nothing comes from it now");
  await says("none", ["tobii"], "Now open OpenTrack");
  await says("none", ["beam"], "set its Driver to Compatibility");
  await says("none", ["trackir"], "can't follow TrackIR yet");
  await page.evaluate(() => { dash.guess = ""; }); await says("still", [], "Your tracker has stopped");
  await look(page, [0, 0, 0]); await says("live", [], "Turn your head left and right");
  await look(page, [15, 0, 0]); await says("live", [], "Following your head. Close"); await expect(line).toHaveClass(/\bok\b/);
  await says("live", [], { source: 1 }, "Head tracking seems to be off in the game"); await page.evaluate(() => { dash.on = true; });   // the pilot's key, since
  await says("live", [], { source: 1 }, "say head tracking is off");
  await says("live", [], { ...GAME, lean: 1 }, "when you lean");
  await says("live", [], { ...GAME, source: 3 }, "follows your Tobii directly");
});

test("with the game on another tracker the widgets stay flat; a change in the game's options is followed; no tilt when the game has none", async ({ app, page }) => {
  await start(app, page, { stayOnDash: true });
  const was = await stage(page), flat = () => expect.poll(() => stage(page)).toBe(was), turned = () => expect.poll(() => stage(page)).not.toBe(was);
  await pc(page, "live", []); await look(page, [20, 0, 10]); await turned();
  await pc(page, "live", [], { ...GAME, source: 3 }); await flat();
  await pc(page, "live", []); await turned();
  await pc(page, "live", [], { ...GAME, on: 0 }); await flat();
  await pc(page, "live", []); await turned();
  await expect.poll(() => page.evaluate(() => dash.angle[2])).toBe(10);
  await pc(page, "live", [], { ...GAME, roll: 0 }); await expect.poll(() => page.evaluate(() => dash.angle[2])).toBe(0);
  await pc(page, "live", [], {}); await turned();   // nothing in the file: nothing is claimed
});

test("Set Up Your Tracker starts on the tracker that is open, ticks its steps, and says so when it is ready", async ({ app, page }) => {
  await start(app, page, { stayOnDash: true }); await settings(page);
  const pressed = page.locator("#sec-s-dash-setup .tiles [aria-pressed=true]"), sum = page.locator(".sec-t[aria-controls=sec-s-dash-setup] .sum");
  await pc(page, "none", ["opentrack", "tobii"], { source: 3, on: 1 });
  await expect(pressed).toHaveText("Tobii"); await expect(sum).toHaveText("1 of 6");
  await expect(page.locator("#dash-steps")).toContainText("Source is on Tobii now.");
  await page.locator("#sec-s-dash-setup").getByRole("button", { name: "Beam", exact: true }).click();
  await expect(sum).toHaveText("0 of 4"); await pc(page, "none", ["opentrack"]); await expect(pressed).toHaveText("Beam");
  expect(await ticks(page)).toEqual([false, true, false, false, false]);
  await look(page, [0, 0, 0]); await expect.poll(() => ticks(page)).toEqual([true, true, false, false, false]);
  await look(page, [15, 0, 0]); await expect.poll(() => ticks(page)).toEqual([true, true, true, false, false]);
  await expect(page.locator("#dash-steps")).toContainText("Disable While Seated");   // never checked, so its words stay after the tick
  await page.evaluate(() => { profile.settings.viewFov = 100; dashSay(); }); await expect(sum).toHaveText("Ready");   // Timing is optional
  await page.getByRole("slider", { name: "Timing" }).fill("70"); await expect.poll(() => ticks(page)).toEqual([true, true, true, true, true]);
  await gone(page);
  await page.locator("#sec-s-dash-setup").getByRole("button", { name: "TrackIR", exact: true }).click();
  await expect(page.locator("#dash-steps")).toContainText("straight to the game"); await expect(sum).toHaveText("Not Supported Yet"); await expect(page.getByRole("slider", { name: "Timing" })).toHaveCount(0);
});

const DETECT = { "joi.shipDetect": JSON.stringify({ on: true, agreed: true, mode: "custom", custom: { pilot: "none", nolayout: "keep", foot: "show", crew: "show", menu: "show" } }) };
async function obs(app, page, settings, { old } = {}) {
  const l = { asked: [], watch: [] };
  await page.routeWebSocket(/^ws:\/\/localhost:2943\/?$/, ws => {
    l.asked = []; l.say = m => ws.send(JSON.stringify(m)); l.close = () => ws.close();
    ws.onMessage(t => { const m = JSON.parse(t); if (m.t === "watch") l.watch = m.codes; if (m.t === "head") { l.asked.push(m.on); if (m.on && !old) l.say({ t: "tracker", block: null, apps: null, game: null }); } });
    l.say({ t: "hello", v: 1, app: "Stay On Target Link", ver: "3.4.0", page: APP_BUILD }); l.say({ t: "status", s: "connected" });
  });
  await app.open({ storage: DETECT, profile: { ...VALID, settings: { ...VALID.settings, ...settings } } });
  await expect.poll(() => page.evaluate(() => link.status)).toBe("connected");
  return l;
}

test("OBS: Link is asked only with the switch on; the widgets turn with the cockpit, and go back when Link closes", async ({ app, page }) => {
  const l = await obs(app, page, {});
  const was = await stage(page); await page.waitForTimeout(150); expect(l.asked).toEqual([]);
  l.say({ t: "head", a: [[5, 20, 0, 0]], f: true }); await page.waitForTimeout(150); expect(await stage(page)).toBe(was);
  await page.evaluate(() => { profile.settings.stayOnDash = true; rebuildAll(); });
  await expect.poll(() => l.asked).toEqual([true]);
  l.say({ t: "head", a: [[5, 20, 0, 0], [21, 20, 0, 0]], f: true }); await expect.poll(() => page.evaluate(() => dash.part)).toBe(1); expect(await stage(page)).toContain("matrix3d");
  // The key for head tracking comes through Link.
  await page.evaluate(() => linkSendWatch()); await expect.poll(() => l.watch).toContain("NumpadDivide");
  l.say({ t: "kd", c: "NumpadDivide", d: true }); l.say({ t: "kd", c: "NumpadDivide", d: false }); await expect.poll(() => stage(page)).toBe(was);
  l.say({ t: "kd", c: "NumpadDivide", d: true }); l.say({ t: "kd", c: "NumpadDivide", d: false }); await expect.poll(() => stage(page)).not.toBe(was);
  l.close(); await expect.poll(() => stage(page)).toBe(was);
  await expect.poll(() => l.asked, { timeout: 15000 }).toEqual([true]);
});

test("OBS: Settings says what is missing, has the steps and Timing, and no Set Timing for Me", async ({ app, page }) => {
  const l = await obs(app, page, { stayOnDash: true }, { old: true }); await settings(page);
  const line = page.locator("#dash-status");
  await expect(page.locator("#dash-steps")).toHaveText("Pick your tracker to see its steps.");
  await expect(line).toHaveText("Needs the newest Stay On Target Link.");
  l.say({ t: "tracker", block: "none", apps: ["beam"], game: GAME }); await expect(line).toContainText("Beam is open");
  await expect(page.locator("#dash-steps")).toContainText("record a few seconds in OBS");
  await expect(page.getByRole("slider", { name: "Timing" })).toHaveCount(1); await expect(page.locator("#dash-time-go")).toHaveCount(0);
  expect(await page.evaluate(() => LINK_READS.some(r => r[0] === "Stay on the Dash on"))).toBe(true);
  expect(await ticks(page)).toEqual([true, false, true, false, false, false]);
  await page.evaluate(() => { linkCfg.on = false; linkDisconnect(); }); await expect(line).toContainText("Needs Ship Detection on");
});

// Set Timing for Me (AdobeWan, 2026-12-28: "Is there some way we can help the user set their delay?", then "Automatic, slider
// stays"). The game and the app's look at the screen are stand-ins: a head that swings, a cockpit that follows it `late` ms
// later, and the page's own square seen `own` ms after it changed.
const timing = async (page, { late = 90, own = 30, wide = 25, follows = true, sees = true, blur = 99, pace = 420, snap = false } = {}) => {
  await page.evaluate(({ late, own, wide, follows, sees, blur, pace, snap }) => {
    Object.assign(DASH_TIME, { run: 5000, wait: 1500 });
    clearInterval(window.__head);
    // snap: a deadzone, where the view stays still, then a jump to the side in some 150 ms, and back.
    const yaw = t => snap ? wide * Math.sign(Math.sin(t / pace)) * Math.min(1, Math.max(0, (Math.abs(Math.sin(t / pace)) - 0.6) * 4)) : wide * Math.sin(t / pace) * (0.8 + 0.2 * Math.sin(t / 1700)), square = document.querySelector("#dash-time .mark"), lit = [];
    // Windows shows the square's change as a picture of its own, as it does any window's.
    new MutationObserver(() => { const m = dashTimer?.marks.at(-1); if (m) lit.push([m[0] + dash.skew + own, m[1]]); }).observe(square, { attributes: true });
    let before = performance.now(), on = false;
    window.__head = setInterval(() => {
      const now = performance.now(), list = [];
      sotInGame.head([[now, yaw(now), 0, 0]], true);
      for (let t = before + 1000 / 60; t < now; t += 1000 / 60) {
        while (lit.length && lit[0][0] <= t) { const [at, to] = lit.shift(); on = to; list.push([Math.max(at, before), 0, on ? 220 : 20]); }
        // Moved further than `blur` in one picture: the app can't compare the two (null, in look.rs).
        const moved = follows ? 4 * (yaw(t - late) - yaw(t - late - 1000 / 60)) : 3 * Math.sin(t / 97);
        list.push([t, Math.abs(moved) > blur ? null : moved, on ? 220 : 20]); before = t;
      }
      if (sees && list.length && __said.findLast(m => m.t === "look")?.on) sotInGame.look(list);
    }, 16);
  }, { late, own, wide, follows, sees, blur, pace, snap });
};
const timingOpen = async (app, page) => {
  await start(app, page, { stayOnDash: true, dashTiming: 40 });
  await page.evaluate(() => { sotInGame.edit(true); setSelection([], "settings"); });
  const more = page.locator("#panel details, #panel section", { hasText: "Experimental Features" }).last(), go = page.getByRole("button", { name: "Set Timing for Me" });
  if (!await go.isVisible()) await more.getByText("Experimental Features").click();
  return go;
};
const note = page => page.locator("#dash-time [role=status]");

test("Set Timing for Me finds how late the game's view is, less the overlay's own lag, and sets the slider", async ({ app, page }) => {
  const go = await timingOpen(app, page);
  await expect(go).toBeDisabled();
  await timing(page);
  await expect(go).toBeEnabled();
  await go.click();
  await expect(note(page)).toContainText("Turn Your Head Left and Right");
  const mark = await page.evaluate(() => [editing, __said.findLast(m => m.t === "look"), getComputedStyle(document.querySelector("#stage")).visibility]);
  expect(mark[0]).toBe(false); expect(mark[2]).toBe("hidden");
  // The app looks for the cockpit from 0.44 of the screen down (look.rs), so the note has to end above that.
  expect(mark[1].on).toBe(true); expect(mark[1].mark[1] + mark[1].mark[3]).toBeLessThan(0.4);
  await expect(note(page)).toContainText("Timing Set to", { timeout: 12000 });
  const ms = await page.evaluate(() => profile.settings.dashTiming);
  expect(Math.abs(ms - 60)).toBeLessThanOrEqual(8);
  await expect(note(page)).toContainText(`Timing Set to ${ms} ms`);
  expect(await page.evaluate(() => [__said.findLast(m => m.t === "look").on, getComputedStyle(document.querySelector("#stage")).visibility])).toEqual([false, "visible"]);
});

// AdobeWan, 2026-12-29, of a friend with Beam Eye Tracker: "he panned his head several times and it claimed his head wass barely moving".
// And: "flame has a pretty large deadzone, and then a 'snap' which is not uncommon for star citizen players."
for (const [turns, how] of [["far to the side and back in two seconds", { wide: 90, pace: 320 }], ["a deadzone and then a snap to the side", { wide: 60, pace: 480, snap: true }]]) test(`Set Timing for Me works with an eye tracker's turns: ${turns}`, async ({ app, page }) => {
  const go = await timingOpen(app, page);
  await timing(page, how); await expect(go).toBeEnabled(); await go.click();
  await expect(note(page)).toContainText("Timing Set to", { timeout: 12000 });
  expect(Math.abs(await page.evaluate(() => profile.settings.dashTiming) - 60)).toBeLessThanOrEqual(8);
});

test("Set Timing for Me changes nothing when it can't tell, says why, and the editor ends it", async ({ app, page }) => {
  const go = await timingOpen(app, page);
  for (const [how, why] of [[{ follows: false }, "didn't follow your head"], [{ wide: 3 }, /reported \d° of turning/], [{ wide: 90, blur: 4 }, /Your head turned \(1\d\d°\), but there was too little of it to measure/], [{ sees: false }, "couldn't see the game"],
    // Further behind than can be measured (the search ends at 199 ms), or more than Timing can hold: not "Timing Set to 120 ms".
    [{ late: 260 }, "didn't follow your head closely enough"], [{ late: 185 }, "didn't follow your head closely enough"]]) {
    await timing(page, how); await go.click();
    await expect(note(page), why).toContainText(why, { timeout: 12000 });
    expect(await page.evaluate(() => [profile.settings.dashTiming, document.body.className.includes("dash-timing")]), why).toEqual([40, false]);
    await page.evaluate(() => { sotInGame.edit(true); setSelection([], "settings"); });
  }
  await timing(page); await go.click(); await expect(note(page)).toBeVisible();
  await page.evaluate(() => sotInGame.edit(true));
  await expect(page.locator("#dash-time")).toBeHidden();
  expect(await page.evaluate(() => [dashTimer, __said.findLast(m => m.t === "look").on, profile.settings.dashTiming])).toEqual([null, false, 40]);
});
