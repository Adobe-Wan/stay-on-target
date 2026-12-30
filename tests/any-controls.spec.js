// Setup for any controls (AdobeWan, 2026-12-26: "there should be a way to specify whether we want to show Mouse or a
// joystick when two options are offered ... create a flexible tool that serves anyone nearly out of the box"; both parts
// approved 2026-12-27). fixtures/control-setups.json is what Stay On Target Link sends for ten hand-written controls files:
// HOSAS, HOTAS, HOSAM, mouse and keyboard, and mixes. Controllers, the mouse and Link are simulated: not verified on hardware.
const { test, expect } = require("./fixtures/app");
const SETUPS = require("./fixtures/control-setups.json");
test.use({ viewport: { width: 1920, height: 1080 } });

const IDLE = 1.2857, HAT = { u: -1, r: -0.4286, d: 0.1429, l: 0.7143 };
const dev = (id, n = 10) => ({ id, axes: Array.from({ length: n }, (_, i) => i === 9 ? IDLE : 0), buttons: 32 });
const R = dev("Right Stick (Vendor: 3344 Product: 40c8)"), L = dev("Left Stick (Vendor: 3344 Product: 0201)"), P = dev("Pedals (Vendor: 231d Product: 011f)", 3), T = dev("Throttle (Vendor: 3344 Product: 0194)"), G = dev("VKB Gladiator (Vendor: 231d Product: 0200)");

async function helper(page, first) {
  const l = {};
  await page.routeWebSocket(/^ws:\/\/localhost:2943\/bindings$/, ws => {
    l.ws = ws;
    ws.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "3.1.0", binds: true }));
    l.send = m => ws.send(JSON.stringify({ t: "binds", s: "ok", ...m }));
    l.send(first);
  });
  return l;
}
// show: the answer to What Do You Want to Show?, which comes up whenever the file has a controller and the mouse. Null: leave it open.
const FIRST = { "mouse-keyboard": null, "hosam-pedals": "mix", "hosam-cleared": "mix", "hosam-throttle-y-hat": "mix" };
async function start(app, page, name, devices, show = name in FIRST ? FIRST[name] : "pads") {
  const l = await helper(page, SETUPS[name]);
  await app.open({ devices, query: "?edit" });
  await page.click("#welcome-binds-go");
  if (show) await page.click(`#wiz-shows [data-show=${show}]`);
  return l;
}
const title = page => page.locator("#wiz-title");
const row = (page, name) => page.locator("#wiz-review li", { has: page.locator("b", { hasText: new RegExp(`^${name}$`) }) });
const reads = (page, label) => page.evaluate(label => { const w = profile.widgets.find(o => o.label === label), pad = w.match ? padFor(w, connectedPads()) : null; return waysOf(w).map(k => Math.round(readAxis(pad, w, k) * 100)); }, label);
const widget = (page, label) => page.evaluate(label => JSON.parse(JSON.stringify(profile.widgets.find(o => o.label === label) || null)), label);
const set = async (app, slot, axes = {}, buttons = {}) => { await app.page.evaluate(([s, axes, buttons]) => window.__fakeGP.set(s, { axes, buttons }), [slot, axes, buttons]); await app.frames(5); };
const tap = async (app, slot, axes, buttons, off = { axes: { 9: IDLE }, buttons: Object.fromEntries(Object.keys(buttons || {}).map(k => [k, false])) }) => { await set(app, slot, axes, buttons); await set(app, slot, off.axes, off.buttons); await app.page.waitForTimeout(450); };

const keysAs = async (page, name) => {
  await page.getByRole("group", { name: "Show keys as" }).getByRole("button", { name }).click();
  await expect.poll(() => page.evaluate(() => keyStyleOf(profile.widgets))).toBe(name === "Keycaps" ? "caps" : "flight");   // the switch redraws just after the click
};

test.describe("Star Citizen's file sets up every kind of controls with nothing left to ask", () => {
  for (const [name, devices, words, labels] of [
    ["hosas-pedals", [R, L, P], "two sticks and pedals (HOSAS)", ["Strafe", "Throttle", "Roll", "Pitch / Yaw"]],
    ["hotas-ministick", [R, T], "a stick and a throttle (HOTAS)", ["Strafe", "Throttle", "Roll", "Pitch / Yaw"]],
    ["hotas-hat", [R, T], "a stick and a throttle (HOTAS)", ["Strafe", "Throttle", "Roll", "Pitch / Yaw"]],
    ["hosam-pedals", [L, P], "a stick, a mouse and pedals (HOSAM)", ["Strafe", "Throttle", "Roll", "Pitch / Yaw"]],
    ["hosam-cleared", [L, P], "a stick, a mouse and pedals (HOSAM)", ["Strafe", "Throttle", "Roll", "Pitch / Yaw"]],
    ["hosam-throttle-y-hat", [L], "a stick and a mouse (HOSAM)", ["Strafe", "Throttle", "Roll", "Pitch / Yaw"]],
    ["mouse-keyboard", [], "mouse and keyboard", ["Strafe", "Throttle", "Roll", "Pitch / Yaw"]],
    ["one-stick-untouched", [R], "one stick and keys", ["Strafe", "Throttle", "Roll", "Pitch / Yaw"]],
    ["stick-yaw-pedals", [R, T, P], "a stick, a throttle and pedals (HOTAS)", ["Strafe", "Throttle", "Roll", "Yaw", "Pitch"]]
  ]) test(name, async ({ app, page }) => {
    await start(app, page, name, devices);
    await expect(title(page)).toHaveText("Check Your Controls");
    await expect(page.locator("#wiz-body")).toContainText(`Read from Star Citizen: ${words}.`);
    await expect(page.locator("#wiz-review li.unbound")).toHaveCount(0);
    expect(await page.evaluate(() => profile.widgets.map(w => w.label))).toEqual(labels);
    // Every widget is on the screen and none is on top of another.
    expect(await page.evaluate(() => profile.widgets.flatMap((w, i) => profile.widgets.slice(i + 1).filter(o => { const a = inputBox(w), b = inputBox(o); return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; }).map(o => w.label + " / " + o.label)))).toEqual([]);
  });

  // Finding 8 of the 3.3.0 walkthrough: a gamepad pilot was told "mouse and keyboard" and nothing about the pad.
  test("a gamepad the file doesn't name: Check Your Controls says so, and Rebind takes it", async ({ app, page }) => {
    await start(app, page, "mouse-keyboard", []);
    const hint = page.locator("#wiz-gamepad");
    await expect(title(page)).toHaveText("Check Your Controls"); await expect(hint).toBeHidden();
    await page.evaluate(() => window.__fakeGP.plug({ id: "Xbox 360 Controller (XInput STANDARD GAMEPAD)", mapping: "standard", axes: [0, 0, 0, 0], buttons: 17 }));
    await expect(hint).toContainText("Flying with a gamepad? Star Citizen's file doesn't name it");
    await row(page, "Throttle").getByRole("button", { name: "Rebind" }).click();
    await app.frames(6); await app.play([{ at: 2, op: "set", slot: 0, axes: { 1: -0.5 } }, { at: 6, op: "set", slot: 0, axes: { 1: -1 } }, { at: 60, op: "set", slot: 0, axes: { 1: 0 } }], 60);
    await expect(title(page)).toHaveText("Check Your Controls");
    await expect(row(page, "Throttle")).toContainText("Xbox 360 Controller"); await expect(hint).toBeHidden();
  });

  // A keycap is as wide as its name in the PC's own font: Ctrl ran into Space on GitHub's machine, not on the one it was built on.
  test("mouse and keyboard in a wide font: Space starts after Ctrl ends, however wide Ctrl is", async ({ app, page }) => {
    await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = ".btn-widget { letter-spacing: 6px !important; }"; document.head.append(s); }));
    await start(app, page, "mouse-keyboard", []);
    await expect(title(page)).toHaveText("Check Your Controls");
    await keysAs(page, "Keycaps");
    const [ctrl, space, a, aim] = await page.evaluate(() => ["Ctrl", "Space", "A", "Pitch / Yaw"].map(l => boxOf(profile.widgets.find(w => w.label === l))));
    expect(ctrl.w, "Ctrl is wider than one key").toBeGreaterThan(a.w + 4);
    expect([space.x - ctrl.x - ctrl.w, ctrl.x - a.x]).toEqual([4, 0]);
    expect(aim.x).toBeGreaterThan(space.x + space.w);
  });

  test("two sticks of one model: one move tells them apart, and then nothing is asked", async ({ app, page }) => {
    await start(app, page, "hosas-twins", [G, G]);
    await expect(title(page)).toContainText("Move the Stick You Use for");
    await app.frames(10);
    await app.play([{ at: 2, op: "set", slot: 1, axes: { 0: 1 } }, { at: 14, op: "set", slot: 1, axes: { 0: 0 } }], 4);
    await expect(title(page)).toHaveText("Check Your Controls");
    await expect(page.locator("#wiz-body")).toContainText("two sticks (HOSAS)");
  });
});

test("a stick with the mouse, HOSAM and split pitch and yaw keep the HOSAS spots", async ({ app, page }) => {
  await start(app, page, "hosam-pedals", [L, P]);
  await expect(title(page)).toHaveText("Check Your Controls");
  const box = label => page.evaluate(label => { const b = inputBox(profile.widgets.find(w => w.label === label)); return { x: b.x, y: b.y, r: b.x + b.w, b: b.y + b.h }; }, label);
  const [s, r, t, f] = [await box("Strafe"), await box("Roll"), await box("Throttle"), await box("Pitch / Yaw")];
  expect(960 - s.r).toBeCloseTo(f.x - 960, 0);   // either side of the middle
  expect((r.x + r.r) / 2).toBeCloseTo(960, 0); expect(r.b).toBeLessThan(f.y);
  expect((t.x + t.r) / 2).toBeCloseTo(960, 0); expect(t.y).toBeGreaterThan(f.b);
});

test.describe("Show: Auto, the stick or the mouse", () => {
  test("offered on Pitch / Yaw when the game has both, what was picked before is on, and kept", async ({ app, page }) => {
    await start(app, page, "hosas-pedals", [R, L, P]);
    const show = page.getByRole("group", { name: "Show on Pitch / Yaw" });
    await expect(show).toHaveCount(1);
    await expect(row(page, "Pitch / Yaw").getByRole("group")).toHaveCount(1);
    await expect(show.getByRole("button")).toHaveText(["Auto", "Right Stick", "Mouse"]);
    await expect(show.getByRole("button", { name: "Right Stick" })).toHaveAttribute("aria-pressed", "true");   // they picked Joysticks
    await show.getByRole("button", { name: "Auto" }).click();
    expect(await page.evaluate(() => mouseJoins(profile.widgets[3]))).toBe(true);
    await show.getByRole("button", { name: "Mouse" }).click();
    await expect(row(page, "Pitch / Yaw")).toContainText("The mouse");
    await expect(row(page, "Pitch / Yaw").locator(".tick")).toHaveText("Working");
    expect(await page.evaluate(() => mouseOwn(profile.widgets[3]))).toBe(true);
    await show.getByRole("button", { name: "Right Stick" }).click();
    await expect(row(page, "Pitch / Yaw")).toContainText("Right Stick, YAW on axis 1, PIT on axis 2");
    expect((await widget(page, "Pitch / Yaw")).mouseToo).toBe(false);
    expect(await page.evaluate(() => mouseJoins(profile.widgets[3]))).toBe(false);
    // The Input tab has the same choice, not a second switch.
    await page.evaluate(() => closeWizard()); await app.frames(4);
    await page.evaluate(() => setSelection([profile.widgets[3].id]));
    await page.locator("#panel [role=tab]", { hasText: "Input" }).click();
    await expect(page.locator("#panel").getByRole("group", { name: "Show" }).getByRole("button", { name: "Right Stick" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#panel")).not.toContainText("Follow the Mouse Too");
  });

  test("not offered once the mouse is cleared in the game", async ({ app, page }) => {
    const m = JSON.parse(JSON.stringify(SETUPS["hosas-pedals"]));
    for (const j of ["pitch", "yaw"]) m.from[j] = m.from[j].filter(o => !o.m); m.mouse.fly = false;
    await helper(page, m); await app.open({ devices: [R, L, P], query: "?edit" }); await page.click("#welcome-binds-go");
    await expect(title(page)).toHaveText("Check Your Controls");
    await expect(page.locator("#wiz-review .show")).toHaveCount(0);
  });

  test("pitch and yaw on two controls: one choice for both bars, and both follow the mouse", async ({ app, page }) => {
    await start(app, page, "stick-yaw-pedals", [R, T, P]);
    const show = page.getByRole("group", { name: "Show on Pitch / Yaw" });
    await expect(show).toHaveCount(1);
    await show.getByRole("button", { name: "Mouse" }).click();
    expect([(await widget(page, "Yaw")).mouseToo, (await widget(page, "Pitch")).mouseToo]).toEqual(["only", "only"]);
    await page.evaluate(() => { for (const w of profile.widgets) w.mouseMode = "vjoy"; mouseMoved(450, -225); });
    const got = () => page.evaluate(() => ["Yaw", "Pitch"].map(n => { const w = profile.widgets.find(o => o.label === n); return +readAxis(mouseOf(w), w, "a").toFixed(2); }));
    await expect.poll(got).toEqual([0.5, 0.25]);
  });
});

test.describe("hats, buttons and keys as controls", () => {
  test("a hat and two buttons read all the way and back to the middle", async ({ app, page }) => {
    await start(app, page, "hosam-throttle-y-hat", [L]);
    await expect(row(page, "Strafe")).toContainText("L/R on hat left and right, U/D on buttons 9 and 10");
    await set(app, 0, { 9: HAT.r }); expect(await reads(page, "Strafe")).toEqual([100, 0]);
    await set(app, 0, { 9: HAT.l }, { 9: true }); expect(await reads(page, "Strafe")).toEqual([-100, -100]);
    await set(app, 0, { 9: IDLE }, { 9: false, 8: true }); expect(await reads(page, "Strafe")).toEqual([0, 100]);
    await expect(row(page, "Strafe").locator(".tick")).toHaveText("Working");
  });

  test("a throttle on W and S moves its bar, in a ship layout too, and follows the game", async ({ app, page }) => {
    const l = await start(app, page, "one-stick-untouched", [R]);
    await expect(row(page, "Throttle")).toContainText("THROTTLE on keys W and S");
    await page.keyboard.down("KeyW"); await app.frames(4); expect(await reads(page, "Throttle")).toEqual([100]);
    await page.keyboard.up("KeyW"); await page.keyboard.down("KeyS"); await app.frames(4); expect(await reads(page, "Throttle")).toEqual([-100]);
    await page.keyboard.up("KeyS"); await app.frames(4); expect(await reads(page, "Throttle")).toEqual([0]);
    const m = JSON.parse(JSON.stringify(SETUPS["one-stick-untouched"])); m.from.fwd[0].k = ["KeyG", "KeyT"];
    l.send(m);
    await expect(row(page, "Throttle")).toContainText("THROTTLE on keys T and G");
    await page.evaluate(() => { closeWizard(); placeShip(ALL_SHIP_TEMPLATES[0], "panel", "here"); });
    const thr = await page.evaluate(() => { const w = lookRoles(profile.widgets).thr; return [w.push, isUnbound(w)]; });
    expect(thr).toEqual([{ a: ["KeyG", "KeyT"] }, false]);
    expect(await page.evaluate(() => linkCodes())).toEqual(expect.arrayContaining(["KeyG", "KeyT"]));
  });

  test("a keycap from the game follows its key; the layout survives a reload", async ({ app, page }) => {
    const l = await start(app, page, "mouse-keyboard", []);
    await expect(title(page)).toHaveText("Check Your Controls");
    await keysAs(page, "Keycaps"); await expect.poll(() => widget(page, "A")).not.toBeNull();
    const m = JSON.parse(JSON.stringify(SETUPS["mouse-keyboard"])); m.from.lr[0].k = ["KeyA", "KeyL"];
    l.send(m);
    await expect.poll(async () => (await widget(page, "L") || {}).key).toBe("KeyL");
    expect((await widget(page, "A")).key).toBe("KeyA");
    const before = await page.evaluate(() => { save(); return JSON.stringify(normalize(JSON.parse(JSON.stringify(profile))).widgets.map(w => [w.label, w.key, w.push, w.mouse, w.game])); });
    expect(before).toBe(await page.evaluate(() => JSON.stringify(profile.widgets.map(w => [w.label, w.key, w.push, w.mouse, w.game]))));
  });

  test("a browser that lists no hat on the controller asks instead of showing a dead widget", async ({ app, page }) => {
    await start(app, page, "hotas-hat", [R, dev(T.id, 8)]);
    await expect(title(page)).toContainText("Strafe toward the target");
    expect((await widget(page, "Strafe")).push).toBeUndefined();
  });

  test("a bad message binds nothing", async ({ app, page }) => {
    await helper(page, { jobs: {}, from: { lr: [{ d: "3344:0201", i: 1, b: ["b9", "<b>"] }, { k: ["KeyA"] }, 5, { m: true }], updown: "x", pitch: [{ d: "nope", i: 1, a: 1 }] } });
    await app.open({ devices: [L], query: "?edit" });
    await page.click("#welcome-binds-go");
    await expect(page.locator("#welcome-binds-status")).toContainText("no control for flying");
    expect(await page.evaluate(() => profile.widgets.length)).toBe(0);
  });
});

test.describe("Set Up by Hand and Rebind take hats, buttons and keys", () => {
  const layout = (...widgets) => ({ ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets });
  const strafe = { id: "s", type: "stick", label: "Strafe", axisNames: "strafe", axes: {}, inv: {}, x: 300, y: 300 }, thr = { id: "t", type: "axis", label: "Throttle", orient: "h", axes: {}, inv: {}, x: 600, y: 300 };
  const flight = { id: "f", type: "stick", label: "Pitch / Yaw", axisNames: "flight", axes: {}, inv: {}, x: 800, y: 300 };
  const bind = async (app, page, id, devices, ...ws) => { await app.open({ devices, query: "?edit", confirm: true, profile: layout(...ws) }); await page.evaluate(id => startRemap(profile.widgets.find(w => w.id === id)), id); await app.frames(6); };
  const use = async (app, page) => { const b = page.locator("#wiz-use"); await expect(b).toBeEnabled(); await b.click(); await app.frames(4); };

  test("a hat gives both ways of a move; the card waits for a yes", async ({ app, page }) => {
    await bind(app, page, "s", [T], strafe);
    await tap(app, 0, { 9: HAT.r });
    await expect(title(page)).toHaveText("Is This the Right Control?");
    await expect(page.locator("#wiz-card")).toContainText("Hat left and right");
    await set(app, 0, { 9: HAT.l }); await expect(page.locator("#wiz-bstate")).toHaveText("Strafe left"); await set(app, 0, { 9: IDLE });
    await page.waitForTimeout(2500); await expect(title(page)).toHaveText("Is This the Right Control?");
    await use(app, page);
    await tap(app, 0, { 9: HAT.u }); await use(app, page);
    await expect(page.locator("#wizard")).not.toHaveClass(/open/);
    expect(await widget(page, "Strafe")).toMatchObject({ match: T.id, axes: {}, push: { x: ["h9l", "h9r"], y: ["h9d", "h9u"] } });
  });

  test("a button asks for the one the other way; pressing the same one again is said", async ({ app, page }) => {
    await bind(app, page, "s", [L], strafe);
    await tap(app, 0, {}, { 4: true });
    await expect(title(page)).toHaveText("Now Press the One for Strafe left");
    await app.frames(4); await tap(app, 0, {}, { 4: true });
    await expect(page.locator("#wiz-hint")).toContainText("That was button 5 again");
    await tap(app, 0, { 9: HAT.l });
    await expect(page.locator("#wiz-hint")).toContainText("That was a hat. Press the button for the other way");
    await tap(app, 0, {}, { 6: true });
    await expect(page.locator("#wiz-card")).toContainText("Buttons 7 and 5");
    await page.getByRole("button", { name: "Try Again" }).click();
    await expect(title(page)).toContainText("Strafe toward the target");
    await app.frames(6); await tap(app, 0, {}, { 5: true }); await app.frames(4); await tap(app, 0, {}, { 6: true }); await use(app, page);
    // The other move on an ordinary axis of the same controller.
    await app.frames(10); await app.play([{ at: 2, op: "set", slot: 0, axes: { 1: -1 } }, { at: 20, op: "set", slot: 0, axes: { 1: 0 } }], 4); await use(app, page);
    expect(await widget(page, "Strafe")).toMatchObject({ match: L.id, axes: { y: 1 }, inv: { y: true }, push: { x: ["b6", "b5"] } });
  });

  test("two keys need no controller, and Escape still closes", async ({ app, page }) => {
    await bind(app, page, "t", [], thr);
    await page.keyboard.press("KeyR");
    await expect(title(page)).toHaveText("Now Press the One for Back");
    await page.keyboard.press("KeyF");
    await expect(page.locator("#wiz-card")).toContainText("R and F");
    await use(app, page);
    expect(await widget(page, "Throttle")).toMatchObject({ axes: {}, push: { a: ["KeyF", "KeyR"] } });
    expect((await widget(page, "Throttle")).match).toBeUndefined();
    await page.evaluate(() => startRemap(profile.widgets[0])); await page.keyboard.press("Escape");
    await expect(page.locator("#wizard")).not.toHaveClass(/open/);
  });

  test("a trigger brushed on the way to the real move is not the control", async ({ app, page }) => {
    await bind(app, page, "s", [L], strafe);
    await app.play([{ at: 2, op: "set", slot: 0, buttons: { 0: true } }, { at: 9, op: "set", slot: 0, buttons: { 0: false } }, { at: 12, op: "set", slot: 0, axes: { 0: 0.4 } }, { at: 16, op: "set", slot: 0, axes: { 0: 1 } }, { at: 40, op: "set", slot: 0, axes: { 0: 0 } }], 4);
    await expect(page.locator("#wiz-card")).toContainText("Axis 1 (X)");
  });

  // AdobeWan's pick, 2026-12-30: "Ask for both triggers". One trigger alone sat at -100% released, and a quick pull bound it backward.
  const XBOX = { id: "Xbox 360 Controller (XInput STANDARD GAMEPAD)", mapping: "standard", axes: [0, 0, 0, 0], buttons: 17 };
  const pull = (b, n, top = 1) => [...Array.from({ length: n + 1 }, (_, f) => [2 + f, top * f / n]), ...Array.from({ length: n + 1 }, (_, f) => [32 + n + f, top * (n - f) / n])].map(([at, v]) => ({ at, op: "set", slot: 0, buttons: { [b]: v } }));
  for (const [how, n, top] of [["slow", 20, 1], ["quick", 3, 1], ["at once", 1, 1], ["worn, stopping at 94%", 12, 0.94]]) test(`triggers, pulled ${how}: both are asked for, and the bar follows how far`, async ({ app, page }) => {
    await bind(app, page, "t", [XBOX], thr);
    await app.play(pull(7, n, top), 30);
    await expect(title(page)).toHaveText("Now Press the One for Back");
    await expect(page.locator("#wiz-body")).toContainText("The right trigger on Xbox 360 Controller is forward. Pull the trigger for the other way.");
    await app.play(pull(6, n, top), 30);
    await expect(page.locator("#wiz-card")).toContainText("Right trigger and left trigger");
    await set(app, 0, {}, { 7: 0.5 }); await expect(page.locator("#wiz-bstate")).toHaveText("Forward 50%"); await set(app, 0, {}, { 7: 0 });
    await use(app, page);
    expect(await widget(page, "Throttle")).toMatchObject({ match: XBOX.id, axes: {}, push: { a: ["b6", "b7"] } });
    const at = [];
    for (const [l, r] of [[0, 0], [0, 0.25], [0, 1], [0.5, 0], [1, 0], [1, 1]]) { await set(app, 0, {}, { 6: l, 7: r }); at.push((await reads(page, "Throttle"))[0]); }
    expect(at).toEqual([0, 25, 100, -50, -100, 0]);
  });

  test("a plain bar with no flight job still takes one trigger, end to end", async ({ app, page }) => {
    await bind(app, page, "t", [XBOX], { ...thr, label: "Trigger" });
    await app.play(pull(7, 20), 30);
    await expect(page.locator("#wiz-card")).toContainText("Trigger, button 8");
  });

  test("pedals keep to axes: a button and a hat are named, not used", async ({ app, page }) => {
    await bind(app, page, "p", [L], { id: "p", type: "pedals", label: "Pedals", axisNames: "yaw", axes: {}, inv: {}, x: 300, y: 300 });
    await page.evaluate(() => wizSetJob("yaw")); await app.frames(4);
    await tap(app, 0, {}, { 3: true });
    await expect(page.locator("#wiz-hint")).toContainText("That was button 4 on Left Stick. Yaw right needs a stick, twist, slider or pedal");
    await tap(app, 0, { 9: HAT.u });
    await expect(page.locator("#wiz-hint")).toContainText("That was a hat on Left Stick");
  });

  test("I Aim With the Mouse sets Pitch / Yaw to the mouse", async ({ app, page }) => {
    await bind(app, page, "f", [L], flight);
    await page.getByRole("button", { name: "I Aim With the Mouse" }).click();
    await expect(page.locator("#wizard")).not.toHaveClass(/open/);
    expect(await widget(page, "Pitch / Yaw")).toMatchObject({ mouse: true, mouseMode: "auto" });
  });

  test("Rebind offers what else Star Citizen has for the job, and a pick stops following the game", async ({ app, page }) => {
    await start(app, page, "one-stick-untouched", [R]);
    await row(page, "Roll").getByRole("button", { name: "Rebind" }).click();
    await expect(page.locator("#wiz-picks")).toHaveText("Or pick one Star Citizen already has for it:");
    await page.locator("#wizard .or-pick button", { hasText: "Keys Q and E" }).click();
    await expect(title(page)).toHaveText("Check Your Controls");
    await expect(row(page, "Roll")).toContainText("ROLL on keys Q and E");
    const w = await widget(page, "Roll"); expect([w.push, w.match, w.game]).toEqual([{ a: ["KeyQ", "KeyE"] }, undefined, undefined]);
  });

  test("the move after a hat can be on another controller: two widgets", async ({ app, page }) => {
    await bind(app, page, "s", [T, L], strafe);
    await tap(app, 0, { 9: HAT.r }); await use(app, page);
    await page.getByRole("button", { name: "It's on Another Device" }).click();
    await app.frames(6); await tap(app, 1, { 9: HAT.u }); await use(app, page);
    expect(await page.evaluate(() => profile.widgets.map(w => [w.label, w.match, w.push]))).toEqual([["Strafe", T.id, { a: ["h9l", "h9r"] }], ["Up / Down", L.id, { a: ["h9d", "h9u"] }]]);
  });
});

// AdobeWan, 2026-12-27: "offer both as options. Make the new layout the default ... The key labels aren't aligned with the axis values."
test.describe("Show Keys As", () => {
  const ways = page => page.evaluate(() => profile.widgets.map(w => [w.label, w.key || w.push || w.mouse, w.game]));
  const FLIGHT = [["Strafe", { x: ["KeyA", "KeyD"], y: ["ControlLeft", "Space"] }, "lr=KeyA/KeyD;updown=ControlLeft/Space"], ["Throttle", { a: ["KeyS", "KeyW"] }, "fwd=KeyS/KeyW"], ["Roll", { a: ["KeyQ", "KeyE"] }, "roll=KeyQ/KeyE"], ["Pitch / Yaw", true, "mouse"]];

  test("Flight Widgets first: held keys move them and light their names, and no mouse button is shown", async ({ app, page }) => {
    await start(app, page, "mouse-keyboard", []);
    await expect(page.getByRole("group", { name: "Show keys as" }).getByRole("button", { name: "Flight Widgets" })).toHaveAttribute("aria-pressed", "true");
    expect(await ways(page)).toEqual(FLIGHT);
    await page.evaluate(() => closeWizard());
    const boxes = () => page.evaluate(() => profile.widgets.map(boxOf)), rest = await boxes(), lit = () => page.locator("#stage .kn.on").allTextContents();
    expect((await page.locator("#stage .kn").allTextContents()).sort()).toEqual(["A", "Ctrl", "D", "E", "Q", "S", "Space", "W"]);
    expect(await lit()).toEqual([]);
    for (const k of ["KeyA", "Space", "KeyW"]) await page.keyboard.down(k);
    await expect.poll(async () => (await lit()).sort()).toEqual(["A", "Space", "W"]);
    expect([await reads(page, "Strafe"), await reads(page, "Throttle"), await reads(page, "Roll")]).toEqual([[-100, 100], [100], [0]]);
    expect(await boxes()).toEqual(rest);
    for (const k of ["KeyA", "Space", "KeyW"]) await page.keyboard.up(k);
    await expect.poll(lit).toEqual([]);
  });

  test("on a ship the names sit in the rows of the values beside them, inside their widget", async ({ app, page }) => {
    await start(app, page, "mouse-keyboard", []);
    for (const ship of ["ship-aegis-gladius", "ship-drake-buccaneer", "ship-drake-cutlass-black", "ship-origin-325a"]) {
      const o = await page.evaluate(id => {
        closeWizard(); placeShip(SHIP_TEMPLATES.find(t => t.id === id), "panel", "here");
        const q = e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, l: r.left, r: r.right, t: r.top, b: r.bottom }; };
        const root = w => runtime[w.id].root, by = j => profile.widgets.find(j), S = by(w => w.type === "stick" && !w.mouse), M = by(w => w.mouse), out = {};
        for (const e of document.querySelectorAll("#stage .kn")) { const w = e.closest(".widget").getBoundingClientRect(), r = e.getBoundingClientRect(); out[e.textContent] = { ...q(e), inside: r.left >= w.left && r.right <= w.right && r.top >= w.top - 1 && r.bottom <= w.bottom + 1 }; }
        return { k: out, vy: q(root(M).querySelector(".vy")), vx: q(root(M).querySelector(".vx")), sx: q(runtime[S.id].canvas).x };
      }, ship), { k } = o, near = (a, b, what) => expect(Math.abs(a - b), `${ship}: ${what}`).toBeLessThanOrEqual(1);
      near(k.A.y, o.vy.y, "A with the up / down value"); near(k.D.y, o.vy.y, "D with the up / down value"); near(k.Ctrl.y, o.vx.y, "Ctrl with the left / right value");
      near(k.Ctrl.x, o.sx, "Ctrl centered"); near(k.Space.x, o.sx, "Space centered");
      near(k.Q.y, k.E.y, "Q and E"); near(k.S.y, k.W.y, "S and W"); near(k.Q.l, k.S.l, "Q over S"); near(k.E.r, k.W.r, "E over W");
      expect(Object.entries(k).filter(([, v]) => !v.inside).map(([n]) => n), ship).toEqual([]);
    }
  });

  test("Keycaps and back: the same keys, in setup and on a ship, and the next setup keeps the choice", async ({ app, page }) => {
    await start(app, page, "mouse-keyboard", []);
    await keysAs(page, "Keycaps");
    const caps = ["Q", "W", "E", "A", "S", "D", "Ctrl", "Space", "Pitch / Yaw"], names = () => page.evaluate(() => profile.widgets.map(w => w.label));
    await expect.poll(names).toEqual(caps);
    await expect(page.locator("#wiz-review li.unbound")).toHaveCount(0);
    await keysAs(page, "Flight Widgets"); await expect.poll(() => ways(page)).toEqual(FLIGHT);
    await page.evaluate(() => { closeWizard(); placeShip(SHIP_TEMPLATES.find(t => t.id === "ship-aegis-gladius"), "panel", "here"); });
    const at = () => page.evaluate(() => profile.widgets.map(w => [w.label, w.x, w.y])), before = await at();
    await page.evaluate(() => setKeyCaps(true));
    expect((await names()).sort()).toEqual([...caps].sort());
    expect(await page.evaluate(() => { const bs = profile.widgets.map(boxOf); return [offscreenWidgets().length, bs.some((a, i) => bs.some((b, j) => j > i && boxesHit(a, b))), unionBox(profile.widgets).w < 320]; })).toEqual([0, false, true]);
    await page.evaluate(() => setKeyCaps(false)); expect(await at()).toEqual(before);
    await page.evaluate(() => { setKeyCaps(true); addPreset("wasd-mouse"); }); expect(await names()).toEqual(caps);
  });

  test("offered only when the strafes are on keys", async ({ app, page }) => {
    await start(app, page, "hosam-pedals", [L, P]);
    await expect(title(page)).toHaveText("Check Your Controls");
    await expect(page.getByRole("group", { name: "Show keys as" })).toHaveCount(0);
  });
});

// AdobeWan, 2026-12-27: "when the product detects both joystick and mouse and keyboard inputs for controls, during the using
// bindings section, have them choose which they want to use." Names in their words; pedals and a throttle only when found.
test.describe("What Do You Want to Show?", () => {
  const cards = page => page.locator("#wiz-shows button").evaluateAll(bs => bs.map(b => [b.querySelector("b").textContent, b.querySelector("small").textContent, [...b.querySelectorAll("[data-ic]")].map(i => i.dataset.ic).join(" ")]));
  const MK = ["Mouse and Keyboard (M&K)", "Mouse: Pitch / Yaw. Keys: Strafe, Roll and Throttle.", "mouse key"];
  const from = page => page.evaluate(() => profile.widgets.map(w => [w.label, w.mouse ? "mouse" : w.push && /^(Key|Ctrl|Space|Arrow|Control)/.test(Object.values(w.push)[0][0]) ? "keys" : w.match ? prettyName(w.match) : "", w.gameShow]));

  for (const [name, want] of [
    ["hosas-pedals", [["Joysticks (HOSAS)", "Right Stick: Pitch / Yaw. Left Stick: Strafe and Roll. Pedals: Throttle.", "joystick joystick pedals"], MK, ["Joystick and Mouse (HOSAM)", "Mouse: Pitch / Yaw. Left Stick: Strafe and Roll. Pedals: Throttle.", "joystick pedals mouse"]]],
    ["hotas-ministick", [["Joystick and Throttle (HOTAS)", "Right Stick: Roll and Pitch / Yaw. Throttle: Strafe and Throttle.", "joystick throttle"], MK, ["Joystick, Throttle and Mouse", "Mouse: Pitch / Yaw. Right Stick: Roll. Throttle: Strafe and Throttle.", "joystick throttle mouse"]]],
    ["hosam-throttle-y-hat", [MK, ["Joystick and Mouse (HOSAM)", "Mouse: Pitch / Yaw. Left Stick: Strafe, Roll and Throttle.", "joystick mouse"]]],
    ["one-stick-untouched", [["Joystick and Keyboard", "Right Stick: Strafe, Roll and Pitch / Yaw. Keys: Throttle.", "joystick key"], MK, ["Joystick and Mouse (HOSAM)", "Mouse: Pitch / Yaw. Right Stick: Strafe and Roll. Keys: Throttle.", "joystick mouse key"]]],
    ["hosas-twins", [["Joysticks (HOSAS)", "VKB Gladiator (both): Strafe, Roll, Throttle and Pitch / Yaw.", "joystick joystick"], MK, ["Joysticks and Mouse", "Mouse: Pitch / Yaw. VKB Gladiator (both): Strafe, Roll and Throttle.", "joystick joystick mouse"]]]
  ]) test(`${name}: only what the file has, nothing picked beforehand`, async ({ app, page }) => {
    await start(app, page, name, [], null);
    await expect(title(page)).toHaveText("What Do You Want to Show?");
    const got = await cards(page); expect(got.slice(0, -1)).toEqual(want);
    expect(got.at(-1)[0]).toBe("Other / Custom");
    await expect(page.locator("#wiz-shows [aria-pressed], #wiz-shows .primary")).toHaveCount(0);
    expect(await page.evaluate(() => profile.widgets.length)).toBe(0);
  });

  test("no question when only one way flies: mouse and keyboard, or a Link from before 3.1", async ({ app, page }) => {
    const l = await start(app, page, "mouse-keyboard", []);
    await expect(title(page)).toHaveText("Check Your Controls");
    await page.evaluate(() => closeWizard());
    l.send({ jobs: SETUPS["hosas-pedals"].jobs });
    await page.evaluate(() => useGameBinds());
    await expect(title(page)).toHaveText("Check Your Controls");
  });

  test("a joystick is bound and the pilot shows the mouse and keys: it stays so when the game changes, after a reload too", async ({ app, page }) => {
    const l = await start(app, page, "hosas-pedals", [R, L, P], "keys");
    await expect(title(page)).toHaveText("Check Your Controls");
    await expect(page.locator("#wiz-body")).toContainText("Read from Star Citizen: mouse and keyboard.");
    const want = [["Strafe", "keys", "keys"], ["Throttle", "keys", "keys"], ["Roll", "keys", "keys"], ["Pitch / Yaw", "mouse", "keys"]];
    expect(await from(page)).toEqual(want);
    const m = JSON.parse(JSON.stringify(SETUPS["hosas-pedals"])); m.from.fwd[0].a = 1; m.from.roll.find(o => o.k).k = ["KeyZ", "KeyC"];
    l.send(m);
    await expect.poll(async () => (await widget(page, "Roll")).push).toEqual({ a: ["KeyZ", "KeyC"] });
    expect(await from(page)).toEqual(want);
    await page.evaluate(() => { closeWizard(); save(); }); await page.waitForTimeout(600);
    await app.reload("?edit"); await app.frames(6); l.send(m); await app.frames(6);
    expect(await from(page)).toEqual(want);
  });

  test("each profile keeps its own pick", async ({ app, page }) => {
    const l = await start(app, page, "hosas-pedals", [R, L, P], "keys");
    await page.evaluate(() => { closeWizard(); useGameBinds(); });
    await page.click("#wiz-shows [data-show=pads]");
    const pads = [["Strafe", "Left Stick", "pads"], ["Throttle", "Pedals", "pads"], ["Roll", "Left Stick", "pads"], ["Pitch / Yaw", "Right Stick", "pads"]];
    expect(await from(page)).toEqual(pads);
    await page.evaluate(() => { closeWizard(); switchLayout(profile.layouts.list.find(e => e.id !== profile.layouts.active).id); });
    l.send(SETUPS["hosas-pedals"]); await app.frames(4);
    expect((await from(page)).map(w => w[1])).toEqual(["keys", "keys", "keys", "mouse"]);
    await page.evaluate(() => switchLayout(profile.layouts.list.find(e => e.id !== profile.layouts.active).id)); await app.frames(4);
    expect(await from(page)).toEqual(pads);
  });

  test("Joysticks keeps the mouse off Pitch / Yaw; Joystick and Mouse puts it there alone", async ({ app, page }) => {
    await start(app, page, "hosas-pedals", [R, L, P]);
    expect(await page.evaluate(() => mouseJoins(profile.widgets[3]))).toBe(false);
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(title(page)).toHaveText("What Do You Want to Show?");   // back to the question, not to the start
    await page.click("#wiz-shows [data-show=mix]");
    await expect(title(page)).toHaveText("Check Your Controls");
    expect(await from(page)).toEqual([["Strafe", "Left Stick", "mix"], ["Throttle", "Pedals", "mix"], ["Roll", "Left Stick", "mix"], ["Pitch / Yaw", "mouse", "mix"]]);
    await expect(page.locator("#wiz-review .show")).toHaveCount(0);
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(page.locator("#welcome")).toHaveClass(/open/);
    expect(await page.evaluate(() => [profile.widgets.length, gameCfg.on])).toEqual([0, false]);
  });

  test("identical sticks are told apart only when both show", async ({ app, page }) => {
    await start(app, page, "hosas-twins", [G, G], "keys");
    await expect(title(page)).toHaveText("Check Your Controls");
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await page.click("#wiz-shows [data-show=pads]");
    await expect(title(page)).toContainText("Move the Stick You Use for");
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(title(page)).toHaveText("What Do You Want to Show?");
  });

  test("Other / Custom binds one control at a time, any device for any job, and the game's file changes nothing after", async ({ app, page }) => {
    const l = await start(app, page, "hosas-pedals", [R, L, P], "custom");
    const pick = async t => { await page.locator("#wizard .or-pick button", { hasText: t }).click(); await app.frames(4); };
    await expect(title(page)).toContainText("Strafe toward the target");
    await expect(page.locator("#wiz-body")).not.toContainText("couldn't be read");
    await pick("Keys A and D"); await pick("Keys Space and Ctrl");
    await expect(page.locator("#wiz-body")).toContainText("Throttle"); await pick("Pedals");
    await pick("Left Stick"); await pick("I Aim With the Mouse");
    await expect(title(page)).toHaveText("Check Your Controls");
    const want = [["Strafe", "keys", undefined], ["Throttle", "Pedals", undefined], ["Roll", "Left Stick", undefined], ["Pitch / Yaw", "mouse", undefined]];
    expect(await from(page)).toEqual(want);
    l.send(SETUPS["hosas-twins"]); await app.frames(6);
    expect(await from(page)).toEqual(want);
    expect(await page.evaluate(() => gameCfg.on)).toBe(false);
  });

  test("Other / Custom asks every control again on a PC that has a profile", async ({ app, page }) => {
    await start(app, page, "hosas-pedals", [R, L, P]);
    await page.evaluate(() => { closeWizard(); useGameBinds(); });
    await page.click("#wiz-shows [data-show=custom]");
    await expect(page.locator("#wiz-body .kicker")).toContainText("1 of 4");
    expect(await page.evaluate(() => profile.widgets.filter(isUnbound).length)).toBe(4);
  });

  test("the icons follow the pilot's own controls and keep the cards still; less motion skips the sweep", async ({ app, page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await start(app, page, "hosas-pedals", [R, L, P], null);
    await expect(title(page)).toHaveText("What Do You Want to Show?"); await app.frames(4);
    const pedals = page.locator("[data-show=pads] [data-ic=pedals]"), key = page.locator("[data-show=keys] [data-ic=key] .on"), boxes = () => page.locator("#wiz-shows button").evaluateAll(bs => bs.map(b => b.getBoundingClientRect().height));
    const rest = await pedals.innerHTML(), size = await boxes();
    await set(app, 2, { 0: 1 }); await expect.poll(() => pedals.innerHTML()).toContain("translate(35 12)");   // the right one goes forward, the left one back
    expect(await pedals.innerHTML()).toContain("translate(13 24)");
    await set(app, 2, { 0: 0 }); await expect.poll(() => pedals.innerHTML()).toBe(rest);
    await page.keyboard.down("KeyW"); await expect(key).toHaveCount(1); await page.keyboard.up("KeyW"); await expect(key).toHaveCount(0);
    expect(await boxes()).toEqual(size);
    // A joystick leans with the pilot's own, the left one of a pair drawn mirrored; with less motion it never sways by itself.
    const lean = page.locator("[data-show=pads] [data-ic=joystick] svg > g").nth(1), turn = () => lean.getAttribute("transform");
    expect(await turn()).toBe("rotate(13 24 38)");
    expect(await page.evaluate(() => swayAt(1800))).toBe(0);
  });

  // AdobeWan, 2026-12-27: "have them idly do it at a frequency and pace that isn't distracting."
  test("the joysticks sway slowly and rest longer than they move", async ({ app, page }) => {
    await start(app, page, "hosas-pedals", [R, L, P], null);
    await expect(title(page)).toHaveText("What Do You Want to Show?");
    const [far, move, rest, steps] = await page.evaluate(() => { const at = Array.from({ length: 961 }, (_, i) => swayAt(i * 10)); return [Math.min(...at), at.filter(v => v).length, at.filter(v => !v).length, Math.max(...at.slice(1).map((v, i) => Math.abs(v - at[i])))]; });
    expect(far).toBeCloseTo(-2 / 3, 2); expect(rest).toBeGreaterThan(move); expect(steps).toBeLessThan(0.01);
    const turns = () => page.locator("#wiz-shows [data-ic=joystick] svg > g").evaluateAll(gs => gs.map(g => parseFloat(g.getAttribute("transform").slice(7)))), at = t => page.evaluate(t => { const p = performance.now(); Object.assign(wiz, { t0: p, play: null }); gameShowTick([], p + t); }, t);
    await page.evaluate(() => { window._tick = gameShowTick; wizardTick = () => {}; });
    await at(1800); expect(await turns()).toEqual([-13, -13, -13].map(v => expect.closeTo(v, 0)));
    await at(5000); expect(await turns()).toEqual([13, 13, 13]);
  });
});

// A pilot's pedals reached the game through vJoy and setup drew them as a joystick (reported 2026-12-28).
test("a controller whose name doesn't say what it is: a plain picture, and This Is on Check Your Controls names it without touching a binding", async ({ app, page }) => {
  const V = dev("vJoy Device (Vendor: 1234 Product: bead)", 8);
  await helper(page, JSON.parse(JSON.stringify(SETUPS["hosam-pedals"]).replaceAll("231d:011f", "1234:bead").replaceAll('"Pedals"', '"vJoy Device"')));
  await app.open({ devices: [L, V], query: "?edit" });
  await page.click("#welcome-binds-go");
  const card = page.locator("#wiz-shows [data-show=mix]"), pics = () => card.locator("[data-ic]").evaluateAll(e => e.map(x => x.dataset.ic));
  expect(await pics()).toEqual(["joystick", "controller", "mouse"]);
  await expect(card).toContainText("Joystick, Controller and Mouse");
  await card.click();
  await expect(title(page)).toHaveText("Check Your Controls");
  const gear = page.locator("#wiz-review .gear"), lead = page.locator("#wiz-body .lead");
  await expect(gear).toHaveCount(1);   // not asked of the stick or the mouse
  await expect(row(page, "Throttle").locator(".gear")).toHaveCount(1);
  await expect(lead).toContainText("a stick, a controller and a mouse.");
  const binds = () => page.evaluate(() => JSON.stringify(profile.widgets)), was = await binds();
  await gear.getByRole("button", { name: "Pedals" }).click();
  await expect(lead).toContainText("a stick, a mouse and pedals (HOSAM).");
  await expect(gear.locator("[data-ic]")).toHaveAttribute("data-ic", "pedals");
  expect(await binds()).toBe(was);
  await app.reload();   // kept on this PC
  expect(await page.evaluate(() => gameCfg.kinds)).toEqual({ "1234:bead#2": "pedals" });
  await expect.poll(() => page.evaluate(() => gb.status)).toBe("ok");
  await page.evaluate(() => { setEditing(true); gb.want = true; gameBuild(); });
  expect(await pics()).toEqual(["joystick", "pedals", "mouse"]);
});
