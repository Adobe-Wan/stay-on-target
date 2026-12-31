// Stay On Target In-Game (ingame/): the same page in a transparent, click-through window over the game, without OBS
// (AdobeWan, 2026-12-20: "Start development on the overlay standalone EXE version that does not use OBS ... make sure
// that the anti-aliasing/quality on the widgets is nice and smooth. I use 4K - but we need to support 1440p, 1080p,
// 3440x1440, and super ultrawide resolutions."). The app opens the page with ?ingame and gives it window.ipc; here a
// stand-in records what the page tells the app. The window itself (click-through, focus, G-Sync) needs Windows and is
// covered by the test steps on AdobeWan's PC, not here.
const { test, expect, readFixture } = require("./fixtures/app");
const VALID = JSON.parse(readFixture("valid.json"));

const fakeIpc = page => page.addInitScript(() => {
  window.__said = [];
  window.ipc = { postMessage: m => window.__said.push(JSON.parse(m)) };
});
const said = page => page.evaluate(() => window.__said);
const SHIP = "ship-kruger-l-22-alpha-wolf";

test("in-game mode: transparent in the editor too, no cockpit capture, says ready and edit to the app", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame&edit" });
  await expect(page.locator("body")).toHaveClass(/ingame/);
  await expect(page.locator("body")).not.toHaveClass(/preview/);
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  await expect(page.locator("#capture-btn")).toBeHidden();
  await expect(page.locator("#preview-chip")).toBeHidden();
  const s = await said(page);
  expect(s).toContainEqual({ t: "edit", on: true });
  expect(s).toContainEqual({ t: "ready" });
  await page.evaluate(() => setEditing(false));
  expect((await said(page)).filter(m => m.t === "edit").at(-1)).toEqual({ t: "edit", on: false });
  // The app's Edit Layout hotkey opens the editor through sotInGame.edit; it doesn't echo a second message.
  await page.evaluate(() => sotInGame.edit(true));
  await expect(page.locator("body")).toHaveClass(/editing/);
});

test("without ?ingame, or without the app, nothing changes: the OBS and browser page is as before", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?edit" });
  await expect(page.locator("body")).not.toHaveClass(/ingame/);
  await page.evaluate(() => closeWelcome());   // setup stands alone: the toolbar comes with the editor
  await expect(page.locator("#capture-btn")).toBeVisible();
  expect(await said(page)).toEqual([]);
  expect(await page.evaluate(() => typeof window.sotInGame)).toBe("undefined");
});

test("keycaps: the page asks for just its widgets' keys, and the app's key changes light them", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame&edit" });
  await page.evaluate(() => { closeWelcome(); addWasd(); setEditing(false); });
  const keys = (await said(page)).filter(m => m.t === "keys").at(-1);
  expect(keys.codes).toEqual(["KeyA", "KeyD", "KeyS", "KeyW"]);
  await page.evaluate(() => sotInGame.keys([["KeyW", true]]));
  await expect.poll(() => page.evaluate(() => keysDown.has("KeyW"))).toBe(true);
  await page.evaluate(() => sotInGame.keys([["KeyW", false], [5, true], "bad"]));
  await expect.poll(() => page.evaluate(() => keysDown.size)).toBe(0);
});

for (const [w, h, dpr] of [[1920, 1080, 1], [2560, 1440, 1], [3440, 1440, 1], [5120, 1440, 1], [3840, 2160, 1], [3840, 2160, 1.5], [2560, 1440, 1.25]]) test.describe(`${w} x ${h} at ${dpr}x`, () => {
  test.use({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  test("widget drawings sit on whole screen pixels, one bitmap pixel per screen pixel", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    await page.evaluate(id => { closeWelcome(); addPreset(id, { look: "panel" }); closeWizard(); setEditing(false); }, SHIP);
    await page.waitForTimeout(200);
    const r = await page.evaluate(() => {
      const d = devicePixelRatio, out = [];
      for (const c of document.querySelectorAll("#stage canvas")) {
        const b = c.getBoundingClientRect(); if (!b.width) continue;
        out.push({ x: b.x * d, y: b.y * d, w: b.width * d, bw: c.width });
      }
      return out;
    });
    expect(r.length).toBeGreaterThan(0);
    const bad = r.filter(c => Math.abs(c.x - Math.round(c.x)) > 0.02 || Math.abs(c.y - Math.round(c.y)) > 0.02 || Math.abs(c.w - c.bw) > 0.05);
    expect(bad).toEqual([]);
  });
});

// The game draws the cockpit the same height on a wider screen and adds view at the sides, so a ship layout keeps its
// place on the cockpit: same distance from the middle and from the bottom, in screen heights, as on 16:9.
test.describe("ultrawide ship layout", () => {
  const spot = async (page, w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(id => { addPreset(id, { look: "panel" }); closeWizard(); }, SHIP);
    await page.waitForTimeout(150);
    return page.evaluate(() => {
      const C = canvasSize(), u = unionBox(profile.widgets.filter(x => x.group));
      return { dx: (u.x + u.w / 2 - C.w / 2) / C.h, bottom: (C.h - u.y - u.h) / C.h, w: u.w / C.h };
    });
  };
  test("3440 x 1440 and 5120 x 1440 put it where 16:9 does, not stretched outward", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    await page.evaluate(() => closeWelcome());
    const base = await spot(page, 1920, 1080);
    for (const [w, h] of [[3440, 1440], [5120, 1440]]) {
      const s = await spot(page, w, h);
      expect(Math.abs(s.dx - base.dx), `${w} x ${h} middle`).toBeLessThan(0.01);
      expect(Math.abs(s.bottom - base.bottom), `${w} x ${h} bottom`).toBeLessThan(0.01);
      expect(Math.abs(s.w - base.w), `${w} x ${h} width`).toBeLessThan(0.01);
    }
  });
});

// AdobeWan, 2026-12-21, on the 2.0.0 In-Game app: "When the .exe launches, everything clicks through it. We need to
// tell the users to press Control+Alt+E to begin. After that, my Pedals and joysticks were not being detected by the
// .exe." The app now reads the controllers itself and sends them to sotInGame.pads; the page shows a launch hint.
const hostPad = (over = {}) => ({ i: 0, id: "VKBsim Gladiator EVO R (Vendor: 231d Product: 0200)", m: "", a: [0.5, -1, 0], b: [1, 0, 0], n: 1, ...over });

test("controllers from the app: getGamepads lists them, numbered as the app sends them, and a new one is announced", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame" });
  // Before the app's first list the browser's own list is used (nothing plugged in here).
  expect(await page.evaluate(() => navigator.getGamepads().filter(Boolean).length)).toBe(0);
  await page.evaluate(() => { window.__connected = 0; addEventListener("gamepadconnected", () => window.__connected++); });
  await page.evaluate(p => sotInGame.pads([p, { i: 2, id: "Pedals (Vendor: 044f Product: b679)", a: [0, 0, -1], b: [], n: 1 }, { i: 9, id: "bad slot", a: [], b: [] }, "junk"]), hostPad());
  const pads = await page.evaluate(() => navigator.getGamepads().map(p => p && { id: p.id, index: p.index, axes: p.axes, pressed: p.buttons.map(b => b.pressed) }));
  expect(pads).toEqual([
    { id: "VKBsim Gladiator EVO R (Vendor: 231d Product: 0200)", index: 0, axes: [0.5, -1, 0], pressed: [true, false, false] },
    null,
    { id: "Pedals (Vendor: 044f Product: b679)", index: 2, axes: [0, 0, -1], pressed: [] }
  ]);
  expect(await page.evaluate(() => window.__connected)).toBe(1);
  // Keyed by vendor and product like any device, so a layout bound in OBS finds it.
  expect(await page.evaluate(() => connectedPads().map(d => d.key))).toEqual(["231d:0200", "044f:b679"]);
  // The timestamp moves only when that pad's inputs did, so the draw loop skips the ones that didn't.
  const t0 = await page.evaluate(() => navigator.getGamepads().map(p => p && p.timestamp));
  await page.waitForTimeout(20);
  await page.evaluate(p => sotInGame.pads([p, { i: 2, id: "Pedals (Vendor: 044f Product: b679)", a: [0, 0, -1], b: [], n: 1 }]), hostPad({ a: [0.25, -1, 0], n: 2 }));
  const t1 = await page.evaluate(() => navigator.getGamepads().map(p => p && p.timestamp));
  expect(t1[0]).toBeGreaterThan(t0[0]);
  expect(t1[2]).toBe(t0[2]);
  // An empty list still means the app is reading: no controllers.
  await page.evaluate(() => sotInGame.pads([]));
  expect(await page.evaluate(() => navigator.getGamepads().filter(Boolean).length)).toBe(0);
});

test("a controller only the browser lists is kept after the app's, and the browser's Xbox copy is dropped", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame", devices: [{ id: "Button Box (Vendor: 16c0 Product: 05ba)", axes: [0, 0], buttons: 8 }, { id: "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)", mapping: "standard", axes: [0, 0, 0, 0], buttons: 17 }] });
  await page.evaluate(p => sotInGame.pads([p, { i: 1, id: "Xbox 360 Controller (XInput STANDARD GAMEPAD)", m: "standard", a: [0, 0, 0, 0], b: Array(17).fill(0), n: 1 }]), hostPad());
  const ids = await page.evaluate(() => navigator.getGamepads().map((p, i) => p && `${i}:${p.id}`).filter(Boolean));
  expect(ids).toEqual(["0:VKBsim Gladiator EVO R (Vendor: 231d Product: 0200)", "1:Xbox 360 Controller (XInput STANDARD GAMEPAD)", "8:Button Box (Vendor: 16c0 Product: 05ba)"]);
  // A device the app also reads isn't listed twice.
  await page.evaluate(p => sotInGame.pads([p]), hostPad({ id: "Button Box (Vendor: 16c0 Product: 05ba)" }));
  expect(await page.evaluate(() => navigator.getGamepads().filter(Boolean).length)).toBe(2);
});

test("a stick bound to a controller from the app moves with it", async ({ app, page }) => {
  await fakeIpc(page);
  const id = hostPad().id;
  await app.open({ query: "?ingame", profile: { widgets: [{ id: "s1", type: "stick", x: 400, y: 300, label: "Stick", match: id, nth: 0, axes: { x: 0, y: 1 }, inv: {} }] } });
  const vals = () => page.locator('.widget[data-id="s1"] .readout .val').allTextContents();
  await page.evaluate(p => sotInGame.pads([p]), hostPad({ a: [0, 0, 0] }));
  await app.frames(3);
  const before = await vals();
  await page.evaluate(p => sotInGame.pads([p]), hostPad({ a: [1, 0, 0], n: 2 }));
  await app.frames(3);
  const after = await vals();
  expect(after).not.toEqual(before);
  await expect(page.locator('.widget[data-id="s1"]')).not.toHaveClass(/offline/);
});

test("launch hint: says Ctrl+Alt+E until the editor first opens, then briefly at each launch; never in OBS", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame", profile: { widgets: [{ id: "s1", type: "stick", x: 400, y: 300, label: "Stick", match: hostPad().id, nth: 0, axes: { x: 0, y: 1 }, inv: {} }] } });
  const hint = page.locator("#ingame-hint");
  await expect(hint).toBeVisible();
  await expect(hint).toContainText("Press Ctrl+Alt+E to set up your layout");
  // The window is click-through: the hint never takes a click either.
  expect(await hint.evaluate(e => getComputedStyle(e).pointerEvents)).toBe("none");
  await page.evaluate(() => sotInGame.edit(true));
  await expect(hint).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("sot.ingame.edited"))).toBe("1");
  await page.evaluate(() => sotInGame.edit(false));
  await expect(hint).toBeHidden();
  await app.reload("?ingame");
  await expect(hint).toBeVisible();
  await expect(hint).toContainText("Ctrl+Alt+E edits your layout");
  await expect(hint, "a pilot from before it hears of it").toContainText("straight from Star Citizen");
  await page.evaluate(() => closeGameOffer());
  await app.reload("?ingame");
  await expect(hint).toBeVisible();
  await expect(hint).not.toContainText("Star Citizen.");
  await app.reload("");
  await expect(hint).toBeHidden();
});

test("Controller Report: the page sends the browser's own list to the app", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame", devices: [{ id: "Pedals (Vendor: 044f Product: b679)", axes: [0, 0, 0], buttons: 0 }] });
  await page.evaluate(() => sotInGame.report());
  const r = (await said(page)).filter(m => m.t === "report").at(-1);
  expect(r.lines[0]).toContain("Pedals (Vendor: 044f Product: b679): 3 axes, 0 buttons");
  expect(r.lines.at(-1)).toContain("using the browser's");
});

// A first run in In-Game names In-Game, not OBS, and its Setup panel sends the pilot to nothing In-Game hides: no
// cockpit-background line, no Capture or Keep-Clear Zones step (Capture Cockpit and its ▾ menu are OBS only).
test("in-game first run: the welcome names In-Game, and Setup points to no OBS-only control", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame&edit", profile: { ver: 3, savedAt: 1, settings: {}, widgets: [] } });
  await page.evaluate(() => openWelcome("first"));
  await expect(page.locator("#welcome-lead")).toContainText("Stay On Target In-Game");
  await expect(page.locator("#welcome-lead")).not.toContainText("OBS.");
  await page.evaluate(v => { closeWelcome(); profile.widgets = v.widgets; rebuildAll(); setSelection([]); renderPanel(); }, VALID);
  await expect(page.locator("#panel #bg-status")).toHaveCount(0);
  const steps = await page.locator("#panel .steps li b").allInnerTexts();
  expect(steps).not.toContain("Capture your cockpit");
  expect(steps).not.toContain("Keep your MFDs clear");
  expect(steps).toContain("Choose a theme");
});

test("the OBS page keeps its welcome, background line and every Make It Yours step", async ({ app, page }) => {
  await app.open({ query: "?edit", profile: { ver: 3, savedAt: 1, settings: {}, widgets: [] } });
  await page.evaluate(() => openWelcome("first"));
  await expect(page.locator("#welcome-lead")).toContainText("Stay On Target for OBS");
  await page.evaluate(v => { closeWelcome(); profile.widgets = v.widgets; rebuildAll(); setSelection([]); renderPanel(); }, VALID);
  await expect(page.locator("#panel #bg-status")).toHaveCount(1);
  expect(await page.locator("#panel .steps li b").allInnerTexts()).toContain("Capture your cockpit");
  // The same spy as the In-Game test below sees C here, so that test's empty list means the key was ignored.
  await page.evaluate(() => { window.__calls = []; window.captureGameView = () => window.__calls.push("capture"); });
  await page.mouse.click(700, 500); await page.keyboard.press("c");
  expect(await page.evaluate(() => window.__calls)).toEqual(["capture"]);
});

test("in-game: C and L do nothing (no Capture Cockpit or Live View), and Help leaves out the OBS how-to", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame&edit", profile: VALID });
  await page.evaluate(() => { closeWelcome(); window.__calls = []; window.captureGameView = () => window.__calls.push("capture"); window.toggleLive = () => window.__calls.push("live"); });
  await page.mouse.click(700, 500);
  await page.keyboard.press("c"); await page.keyboard.press("l"); await page.keyboard.press("t");
  expect(await page.evaluate(() => window.__calls)).toEqual([]);
  await expect(page.locator("#theme-win")).toBeVisible();   // the other single keys still work
  await page.evaluate(() => openHelp());
  await expect(page.locator("#help-obs")).toBeHidden();
  await expect(page.locator("#help dd", { hasText: "Capture Cockpit: a picture" })).toBeHidden();
  await expect(page.locator("#help-bind")).toBeVisible();
});

// Link answers a page opened from a file (In-Game's page is one) with no keys at all since 2.1.2, so the app reads Ship
// Detection's hotkeys, as it reads the keycaps' keys.
test("Ship Detection's hotkeys come from the app: never asked of Link, only while it is connected", async ({ app, page }) => {
  await fakeIpc(page);
  const sent = [];
  await page.routeWebSocket(/^ws:\/\/localhost:2943\/?$/, s => { s.onMessage(m => sent.push(JSON.parse(m).t)); s.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "0.2.0" })); });
  await app.open({ query: "?ingame", storage: { "joi.shipDetect": JSON.stringify({ on: true, agreed: true }) } });
  const codes = async () => (await said(page)).filter(m => m.t === "keys").at(-1)?.codes;
  await expect.poll(codes).toEqual(["Insert"]);
  expect(sent).not.toContain("keys"); expect(sent).not.toContain("watch");
  await page.evaluate(() => { link.hidden = true; linkHidden = true; sotInGame.keys([["Insert", true]]); });
  expect(await page.evaluate(() => [link.forceShow, linkHidden])).toEqual([true, false]);   // Show Anyway
  await page.evaluate(() => { linkCfg.on = false; linkDisconnect(); });
  await expect.poll(codes).toEqual([]);
});

// Over the game only Ctrl+Alt+E opens the editor: the window is click-through and hears no E. Every way back says so.
test("in-game: leaving the editor says Ctrl+Alt+E opens it, until Ctrl+Alt+E has been used once; Help and the tour say it too", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame&edit", profile: VALID });
  const hint = page.locator("#ingame-hint");
  await page.evaluate(() => openHelp());
  await expect(page.locator("#help dl.keys div:visible", { hasText: "the editor" }).first()).toHaveText(/^Ctrl\+Alt\+E\s*Open or close the editor, also while you fly$/);
  await expect(page.locator("#help dl.keys div:visible", { hasText: "Open or close the editor" })).toHaveCount(1);
  await page.evaluate(() => closeHelp());
  expect(await page.evaluate(() => TOUR.at(-1).body)).toContain("Ctrl+Alt+E brings the editor back");
  for (let i = 0; i < 2; i++) {   // after each exit, not only the first
    await page.evaluate(() => setEditing(false));
    await expect(hint).toBeVisible();
    await expect(hint).toHaveText("Ctrl+Alt+E opens the editor.");
    await page.evaluate(() => setEditing(true));
    await expect(hint).toBeHidden();
  }
  await page.evaluate(() => { sotInGame.edit(false); sotInGame.edit(true); sotInGame.edit(false); });
  await expect(hint).toBeHidden();
});

test("in-game: an empty overlay says Ctrl+Alt+E, never the Open Editor card a click can't reach", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame", profile: { ver: 3, savedAt: 1, settings: {}, widgets: [] } });
  await expect(page.locator("#enter-edit")).toBeHidden();
  await page.evaluate(() => { sotInGame.edit(true); closeWelcome(); sotInGame.edit(false); });
  await expect(page.locator("#enter-edit")).toBeHidden();
  await expect(page.locator("#ingame-hint")).toContainText("Press Ctrl+Alt+E to set up your layout");
});

test("in-game: a controller update never starts an extra pass while the loop runs", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame" });
  await page.evaluate(p => sotInGame.pads([p]), hostPad());
  await app.frames(3);
  expect(await page.evaluate(p => { stopLoop(); passDue = false; rafId = requestAnimationFrame(frame); sotInGame.pads([p]); return passDue; }, hostPad({ a: [0.4, -1, 0], n: 2 }))).toBe(false);
});

test("in-game: hidden by Ship Detection, the app is asked for button changes only; all controllers again once shown or in the editor", async ({ app, page }) => {
  await fakeIpc(page);
  await page.routeWebSocket(/^ws:\/\/localhost:2943\/?$/, s => { s.onMessage(() => {}); s.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "2.1.2" })); s.send(JSON.stringify({ t: "status", s: "connected" })); });
  const bind = { pad: "231d:0200", nth: 0, b: 1 };
  await app.open({ query: "?ingame", profile: VALID, storage: { "joi.shipDetect": JSON.stringify({ on: true, agreed: true, binds: { show: bind } }) } });
  await page.evaluate(p => sotInGame.pads([p]), hostPad());
  await app.frames(3);
  const quiet = async () => (await said(page)).filter(m => m.t === "quiet").map(m => m.on);
  expect(await quiet()).toEqual([]);
  await page.evaluate(() => linkSetHidden(true));
  expect(await quiet()).toEqual([true]);
  await page.evaluate(() => setEditing(true));
  expect(await quiet()).toEqual([true, false]);
  await page.evaluate(() => setEditing(false));
  expect(await quiet()).toEqual([true, false, true]);
  // Show Anyway on a controller button still works from there.
  await page.evaluate(p => sotInGame.pads([p]), hostPad({ b: [1, 1, 0], n: 2 }));
  await expect.poll(() => page.evaluate(() => linkHidden)).toBe(false);
  expect(await quiet()).toEqual([true, false, true, false]);
});

// On Windows Ctrl+Alt+E now and then reached the page as a plain E as well, and the editor opened again right after it closed.
test("E closes the editor in-game and never opens it", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame", profile: VALID });
  await page.keyboard.press("e");
  await expect(page.locator("body")).not.toHaveClass(/editing/);
  await page.evaluate(() => sotInGame.edit(true));
  await page.keyboard.press("e");
  await expect(page.locator("body")).not.toHaveClass(/editing/);
});

// AdobeWan, 2026-12-29: "have the overlay hide when star citizen is not in focus". The app watches the windows and hides its own
// (ingame/src/lib.rs, Away; Check-ClickThrough.ps1 tries it on Windows); the page says when that is wanted.
test("Hide Outside Star Citizen: off until turned on, and the app hears of a note the pilot should read", async ({ app, page }) => {
  await fakeIpc(page);
  const away = async () => (await said(page)).filter(m => m.t === "away").map(m => m.on && (m.note ? "note" : "on"));
  await app.open({ query: "?ingame", profile: VALID });
  await expect(page.locator("#ingame-hint")).toBeVisible();
  await page.evaluate(() => inGameHintEdited());
  expect(await away()).toEqual([]);
  await page.evaluate(() => { setEditing(true); setSelection([], "settings"); });
  const box = page.getByRole("checkbox", { name: "Hide Outside Star Citizen" }).or(page.getByRole("switch", { name: "Hide Outside Star Citizen" }));
  await expect(box).not.toBeChecked();
  await page.locator(".trow .lab", { hasText: "Hide Outside Star Citizen" }).click();
  await expect(box).toBeChecked();
  expect(await away()).toEqual(["on"]);
  // Leaving the editor says the way back. The app keeps the overlay for it only until the game has been in front.
  await page.evaluate(() => setEditing(false));
  await expect.poll(away).toEqual(["on", "note"]);
  await page.evaluate(() => { $("#ingame-hint").hidden = true; });
  await expect.poll(away).toEqual(["on", "note", "on"]);
  // Kept, and the app hears it at the next start, without the editor and while the note is still up: a pilot who left the
  // game in those 12 seconds saw the switch do nothing until they opened the editor (2026-12-31).
  await app.reload("?ingame");
  await expect(page.locator("#ingame-hint")).toBeVisible();
  await expect.poll(away).toEqual(["note"]);
  await page.evaluate(() => { $("#ingame-hint").hidden = true; });
  await expect.poll(away).toEqual(["note", "on"]);
});

test("Hide Outside Star Citizen is in In-Game's What's New only", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame&edit", profile: VALID });
  const row = page.locator("#news .trow", { hasText: "Hide Outside Star Citizen" });
  await page.evaluate(() => openNews("3.3.0"));
  await expect(row).toBeVisible();
  await expect(page.locator("#news-mid")).not.toContainText("need Ship Detection");
  await page.evaluate(() => { closeNews(); profile.settings.hideAway = false; openNews("3.3.0"); });
  await expect(row).toHaveCount(0);   // the pilot has chosen
});

// The page has started, with no layout, before it reads profile.js. The note for an empty layout has no end, so it stayed.
test("a layout that comes from profile.js ends the note at launch like a saved one", async ({ app, page }) => {
  await fakeIpc(page);
  await page.addInitScript(v => {
    const later = window.setTimeout; window.setTimeout = (f, ms, ...a) => later(f, ms === 12000 ? 600 : ms, ...a);   // the note's 12 seconds, shorter
    localStorage.setItem("sot.ingame.edited", "1"); window.JOI_PROFILE = { ...v, savedAt: 5, settings: { ...v.settings, hideAway: true } };
  }, VALID);
  await app.open({ query: "?ingame" });
  await expect(page.locator("#ingame-hint")).toContainText("only while Star Citizen is in front");
  await expect(page.locator("#ingame-hint")).toBeHidden();
  expect((await said(page)).filter(m => m.t === "away").at(-1)).toEqual({ t: "away", on: true, note: false });
});

// AdobeWan, 2026-12-30: "Make hide outside star citizen the default". A new pilot may have no game running yet.
test("a new In-Game setup has Hide Outside Star Citizen on, and says why the overlay will hide", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame&edit" });
  await app.pickInputs("wasd-mouse"); await page.click("#wiz-body .actions .primary");
  await page.click("#ships [data-setup=hand]"); await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]'); await page.click("#ships [data-ships=next]");
  await expect(page.locator("#wiz-title")).toHaveText("You're Set");
  const box = page.locator("#wizard").getByRole("switch", { name: "Hide Outside Star Citizen" });
  await expect(box).toBeChecked();
  await page.evaluate(() => localStorage.setItem("sot.ingame.hotkey", "1"));   // Ctrl+Alt+E was used before: the way back needs no telling
  await page.getByRole("button", { name: "Start Flying" }).click();
  await expect(page.locator("#ingame-hint")).toBeVisible();
  await expect(page.locator("#ingame-hint")).toContainText("only while Star Citizen is in front");
  expect((await said(page)).filter(m => m.t === "away").at(-1), "it stays while the note is up, with no game").toEqual({ t: "away", on: true, note: true });
  await page.evaluate(() => { $("#ingame-hint").hidden = true; setEditing(true); setEditing(false); });
  await expect(page.locator("#ingame-hint")).toBeHidden();   // told once
  // The pilot's Off holds in the next setup.
  await page.evaluate(() => { profile.settings.hideAway = false; newLayout("Second"); addPreset("hosas"); closeWizard(); });
  expect(await page.evaluate(() => profile.settings.hideAway)).toBe(false);
});

// AdobeWan, 2026-12-31, about a pilot whose overlay stayed over other programs after Reset All: only Set Up by Hand and
// the game's bindings turned the switch on.
for (const [way, go] of [
  ["Set Up by Hand", () => { closeWelcome(); addPreset("hosas"); closeWizard(); }],
  ["Import a Profile", () => { closeWelcome(); importProfileText(window.__file, "old.json"); }],
  ["a ship picked first", () => { closeWelcome(); placeShip(ALL_SHIP_TEMPLATES.find(t => t.id === "ship-aegis-gladius"), nextLook(), "new"); }],
  ["widgets added one by one", () => { closeWelcome(); addWasd(); }],
  ["Ship Detection, out of the editor", () => { closeWelcome(); setEditing(false); linkSwitch(ALL_SHIP_TEMPLATES.find(t => t.id === "ship-aegis-gladius")); }],
  ["Ship Detection, from an empty profile to the ship's own", () => { closeWelcome(); const s = ALL_SHIP_TEMPLATES.find(t => t.id === "ship-aegis-gladius"); placeShip(s, nextLook(), "new"); addBlankLayout(); setEditing(false); linkSwitch(s); }]
]) test(`after Reset All, Hide Outside Star Citizen is on: ${way}`, async ({ app, page }) => {
  await fakeIpc(page);
  await page.addInitScript(() => { const later = window.setTimeout; window.setTimeout = (f, ms, ...a) => later(f, ms === 12000 ? 600 : ms, ...a); });   // the note's 12 seconds, shorter
  await app.open({ query: "?ingame&edit", profile: VALID });
  await page.evaluate(t => { window.__file = t; resetAll(); }, readFixture("valid.json"));
  await page.getByRole("button", { name: "Reset All" }).last().click();
  await expect.poll(() => page.evaluate(() => profile.widgets.length)).toBe(0);
  await page.evaluate(go);
  expect(await page.evaluate(() => [profile.widgets.length > 0, profile.settings.hideAway])).toEqual([true, true]);
  // Out of the editor, the note that says why the overlay will hide has its 12 seconds, then the app is told to hide it.
  await page.evaluate(() => setEditing(false));
  await expect(page.locator("#ingame-hint")).toContainText("only while Star Citizen is in front");
  await expect(page.locator("#ingame-hint")).toBeHidden();
  await expect.poll(async () => (await said(page)).filter(m => m.t === "away").at(-1)).toEqual({ t: "away", on: true, note: false });
});

test("a saved layout keeps showing everywhere, and the OBS page never sets the switch", async ({ app, page }) => {
  await fakeIpc(page);
  await app.open({ query: "?ingame", profile: VALID });
  expect(await page.evaluate(() => profile.settings.hideAway)).toBeUndefined();
  await expect(page.locator("#ingame-hint")).not.toContainText("only while");
  await app.open({ query: "?edit" });
  await page.evaluate(() => { newLayout("New"); addPreset("hosas"); });
  expect(await page.evaluate(() => profile.settings.hideAway)).toBeUndefined();
});
