// Bind hardening (beta feedback, December 2026): on a HOSAS + pedals setup the wizard bound the right stick as the
// pedals, put one physical axis on two widgets without a word, and presumed pedals fly yaw. These tests replay that
// setup with simulated devices (two identical VIRPIL sticks and a T-Rudder) and hold the wizard to the fixes:
//   - every capture is shown (device, axis, live value) and waits for Use This, with Try Again, Previous Step and
//     Start Over;
//   - a control already used by another widget is called out before it is used twice;
//   - pedals are asked what they do, and no setup adds pedals unless the pilot says they use them;
//   - a held control let go, or one on its way back to rest, never counts as the move;
//   - a control that flickers on its own is called out;
//   - a stick whose two moves are on two devices becomes two widgets;
//   - random sequences of all of the above never leave a broken binding (fuzz), and identical devices settle.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");
const { DEV, AX, ms, throwAxis, hold, move } = h;

const THREE = [DEV.virpil(), DEV.virpil(), DEV.trudder()];   // slot 0 left stick, slot 1 right stick, slot 2 pedals
const L = 0, R = 1, P = 2;
const stage = page => page.evaluate(() => wiz && { kind: wiz.kind, stage: wiz.stage, step: wiz.step, label: wiz.label, found: wiz.found && { i: wiz.found.i, slot: wiz.found.dev.pad.index } });
const text = page => page.locator("#wiz-body").innerText();
const use = page => h.clickAction(page, "Use This");
const again = page => h.clickAction(page, "Try Again");
const label = page => page.evaluate(() => wiz && wiz.label);
async function waitStage(page, st) { await expect.poll(async () => (await stage(page))?.stage, { timeout: 5000 }).toBe(st); }
// A capture on a control nothing else uses must never warn; pass warn: true where the test means a conflict.
async function capture(app, page, slot, axis, rest, to, { warn = false } = {}) {
  await app.play(throwAxis(slot, 5, axis, rest, to));
  await waitStage(page, "check");
  if (!warn) await expect(page.locator("#wiz-check-dup"), "no shared-control warning on a fresh control").toHaveCount(0);
}
const bound = page => page.evaluate(() => Object.fromEntries(profile.widgets.map(w => [w.label, { type: w.type, slot: w.slot, nth: w.nth, axes: w.axes, inv: w.inv, job: w.axisNames, match: w.match }])));

test.describe("binding wizard hardening", () => {
  test("AdobeWan's HOSAS + pedals run: a wrong capture is shown, refused, and redone", async ({ app, page }) => {
    await app.open({ devices: THREE, confirm: true });
    await app.pickInputs("hosas", { pedals: true });
    expect(await page.evaluate(() => profile.widgets.map(w => w.label))).toEqual(["Strafe", "Throttle", "Roll", "Pedals", "Pitch / Yaw"]);

    // Pedals come first, and are asked what they do; nothing says yaw until the pilot picks it. These pedals are
    // the throttle, so the separate Throttle bar leaves the layout: the same control is never asked for twice.
    expect(await label(page)).toBe("Pedals");
    let t = await text(page);
    expect(t).toContain("What Do Your Pedals Do in the Game?");
    expect(t).not.toMatch(/yaw right/i);
    await h.chooseJob(page, "fwd");
    expect(await text(page)).toContain("Throttle forward, toward the target on the right of the bar");
    expect(await page.evaluate(() => profile.widgets.map(w => w.label))).toEqual(["Strafe", "Roll", "Pedals", "Pitch / Yaw"]);
    // The pilot moves the right stick by mistake: the check names that stick, and Try Again throws it away.
    await capture(app, page, R, AX.x, 0, 1);
    t = await text(page);
    expect(t).toContain("VPC Alpha Prime R #2");
    expect(t).toContain("Axis 1 (X)");
    await again(page);
    expect((await stage(page)).stage).toBe("steps");
    await capture(app, page, P, AX.rudder, 0, 1);
    t = await text(page);
    expect(t).toContain("T-Rudder");
    expect(t).toContain("Axis 6 (Rz)");
    await use(page);
    await h.clickAction(page, "Skip, I Don't Have This");
    await h.clickAction(page, "Skip, I Don't Have This");

    // Strafe: left stick X then Y, each shown and accepted.
    expect(await label(page)).toBe("Strafe");
    await capture(app, page, L, AX.x, 0, 1);
    t = await text(page);
    expect(t).toContain("VPC Alpha Prime R #1");
    expect(t).toContain("Axis 1 (X)");
    await use(page);
    await capture(app, page, L, AX.y, 0, -1); await use(page);
    // Roll on the right stick's twist.
    expect(await label(page)).toBe("Roll");
    await capture(app, page, R, AX.twist, 0, 1);
    expect(await text(page)).toContain("VPC Alpha Prime R #2");
    await use(page);

    // Pitch / Yaw on the right stick.
    expect(await label(page)).toBe("Pitch / Yaw");
    await capture(app, page, R, AX.x, 0, 1); await use(page);
    await capture(app, page, R, AX.y, 0, -1); await use(page);

    // The review lists every binding, none shared.
    await waitStage(page, undefined);
    expect((await stage(page)).kind).toBe("review");
    expect(await page.locator("#wiz-review li").count()).toBe(4);
    expect(await page.locator("#wiz-review li.dup").count()).toBe(0);
    const b = await bound(page);
    expect(b["Strafe"]).toMatchObject({ slot: L, axes: { x: AX.x, y: AX.y }, inv: { x: false, y: true } });
    expect(b["Roll"]).toMatchObject({ slot: R, axes: { a: AX.twist } });
    expect(b["Pedals"]).toMatchObject({ slot: P, axes: { r: AX.rudder }, job: "fwd", match: DEV.trudder().id });
    expect(b["Pitch / Yaw"]).toMatchObject({ slot: R, axes: { x: AX.x, y: AX.y } });
    // Live: moving the pedals shows on the Pedals row only.
    await app.play(hold(P, 2, 20, { [AX.rudder]: 0.5 }), 5);
    await expect(page.locator('#wiz-review li:has-text("Pedals") .rv')).toHaveText("F/B +50%");
    await expect(page.locator('#wiz-review li:has-text("Pitch / Yaw") .rv')).toHaveText(/YAW 0%/);
    await h.finishReview(page);
    expect(await stage(page)).toBe(null);
  });

  // AdobeWan's Beta2 report: pedals ticked and bound, but no Pedals widget to be seen. Every bound control must end as a
  // widget on screen, following its own control, at a laptop size as well as 1080p.
  for (const vp of [{ width: 1600, height: 900 }, { width: 1280, height: 720 }]) {
    test(`with pedals ticked, every bound control is a visible widget that follows it (${vp.width} x ${vp.height})`, async ({ app, page }) => {
      await page.setViewportSize(vp);
      await app.open({ devices: THREE, confirm: true });
      await app.pickInputs("hosas", { pedals: true });
      await h.chooseJob(page, "fwd");   // pedals first; they are the throttle, so the Throttle bar leaves
      await capture(app, page, P, AX.rudder, 0, 1); await use(page);
      await capture(app, page, P, AX.bl, -1, 1); await use(page);
      await capture(app, page, P, AX.br, -1, 1); await use(page);
      await capture(app, page, L, AX.x, 0, 1); await use(page);
      await capture(app, page, L, AX.y, 0, -1); await use(page);
      await capture(app, page, R, AX.twist, 0, 1); await use(page);
      await capture(app, page, R, AX.x, 0, 1); await use(page);
      await capture(app, page, R, AX.y, 0, -1); await use(page);
      await waitStage(page, undefined);
      await h.finishReview(page);
      const ws = await page.evaluate(() => profile.widgets.map(w => { const r = runtime[w.id].root.getBoundingClientRect(), cs = getComputedStyle(runtime[w.id].root);
        return { label: w.label, bound: !isUnbound(w), axes: w.axes, r: { l: r.left, t: r.top, rt: r.right, b: r.bottom, w: r.width, h: r.height }, vis: cs.visibility !== "hidden" && cs.display !== "none" && +cs.opacity > 0 }; }));
      expect(ws.map(w => w.label)).toEqual(["Strafe", "Roll", "Pedals", "Pitch / Yaw"]);
      for (const w of ws) {
        expect(w.bound, w.label + " bound").toBe(true);
        expect(w.vis, w.label + " visible").toBe(true);
        expect(w.r.w > 20 && w.r.h > 20, w.label + " has a size").toBe(true);
        expect(w.r.l >= 0 && w.r.t >= 0 && w.r.rt <= vp.width && w.r.b <= vp.height, `${w.label} inside the window: ${JSON.stringify(w.r)}`).toBe(true);
      }
      expect(ws.find(w => w.label === "Pedals").axes).toEqual({ r: AX.rudder, bl: AX.bl, br: AX.br });
      // Each widget follows its own control and no other.
      const readAll = () => page.evaluate(() => Object.fromEntries(profile.widgets.map(w => { const p = padFor(w, connectedPads()); return [w.label, Object.keys(w.axes).map(k => Math.round(readAxis(p, w, k) * 100) + 0)]; })));
      await app.play(hold(P, 2, 10, { [AX.rudder]: 0.5 }), 5);
      let v = await readAll();
      expect(v).toMatchObject({ "Strafe": [0, 0], "Roll": [0], "Pitch / Yaw": [0, 0] });
      expect(v["Pedals"][0]).toBe(50);
      await app.play(hold(P, 2, 10, { [AX.rudder]: 0 }), 5);
      await app.play(hold(R, 2, 10, { [AX.x]: 0.5 }), 5);
      v = await readAll();
      expect(v["Pitch / Yaw"][0]).toBe(50);
      expect(v["Pedals"][0]).toBe(0);
      expect(v["Strafe"]).toEqual([0, 0]);
    });
  }

  test("a control another widget already uses is called out, with Try Again first", async ({ app, page }) => {
    await app.open({ devices: THREE, confirm: true });
    await app.pickInputs("hosas");
    await capture(app, page, L, AX.x, 0, 1); await use(page);
    await capture(app, page, L, AX.y, 0, -1); await use(page);
    await capture(app, page, L, 2, 0, 1); await use(page);   // Throttle
    await app.play(throwAxis(R, 5, AX.twist, 0, 1));
    await waitStage(page, "check"); await use(page);   // Roll
    // Pitch / Yaw: the pilot twists the right stick (Roll's control) for yaw.
    await capture(app, page, R, AX.twist, 0, 1, { warn: true });
    await expect(page.locator("#wiz-check-dup")).toContainText("This control already shows roll on your Roll widget.");
    await expect(page.locator("#wiz-body .actions button.primary")).toHaveText("Try Again");
    await again(page);
    await capture(app, page, R, AX.x, 0, 1);
    await expect(page.locator("#wiz-check-dup")).toHaveCount(0);
    await use(page);
    // Use It for Both is there for a pilot who wants it on purpose (pitch on the twist too): the review marks both rows.
    await capture(app, page, R, AX.twist, 0, -1, { warn: true });
    await expect(page.locator("#wiz-check-dup")).toContainText("on your Roll widget");
    await h.clickAction(page, "Use It for Both");
    await waitStage(page, undefined);
    await expect(page.locator("#wiz-review li.dup")).toHaveCount(2);
  });

  test("the same job under two names (a strafe stick's up / down and an Up / Down bar) says so plainly", async ({ app, page }) => {
    await app.open({ devices: THREE, confirm: true, query: "?edit", profile: { savedAt: Date.now(), settings: {}, widgets: [
      { id: "s", type: "stick", label: "Strafe", axisNames: "strafe", x: 300, y: 500, match: DEV.virpil().id, nth: 0, slot: L, axes: { x: AX.x, y: AX.y }, inv: { y: true }, size: 1 },
      { id: "u", type: "axis", label: "Up / Down", x: 600, y: 500, axes: {}, inv: {}, size: 1 }] } });
    await page.evaluate(() => startBinding());
    await capture(app, page, L, AX.y, 0, -1, { warn: true });
    await expect(page.locator("#wiz-body .found")).toContainText("Strafe up");
    await expect(page.locator("#wiz-body .found")).not.toContainText("All the way");
    await expect(page.locator("#wiz-check-dup")).toHaveText("This control already shows strafe up / down on your Strafe widget, which is the same job as Up / Down. "
      + "You only need one of them: press I Don't Use This to drop Up / Down, or Try Again to show a different control.");
    await h.clickAction(page, "I Don't Use This");
    expect(await page.evaluate(() => profile.widgets.map(w => w.label))).toEqual(["Strafe"]);
  });

  test("a stick whose yaw is on the pedals is never told to drop Pitch / Yaw, which would lose pitch", async ({ app, page }) => {
    await app.open({ devices: THREE, confirm: true, query: "?edit", profile: { savedAt: Date.now(), settings: {}, widgets: [
      { id: "p", type: "pedals", label: "Pedals", axisNames: "yaw", x: 300, y: 500, match: DEV.trudder().id, nth: 0, slot: P, axes: { r: AX.rudder }, inv: {}, size: 1 },
      { id: "s", type: "stick", label: "Pitch / Yaw", axisNames: "flight", x: 600, y: 500, axes: {}, inv: {}, size: 1 }] } });
    await page.evaluate(() => startBinding());
    await capture(app, page, P, AX.rudder, 0, 1, { warn: true });
    await expect(page.locator("#wiz-check-dup")).toContainText("already shows yaw on your Pedals widget. If you use it here too");
    await expect(page.locator("#wiz-body .actions button", { hasText: "I Don't Use This" })).toHaveCount(0);
  });

  test("a controller unplugged while its find is shown says so, and the words go when it is back", async ({ app, page }) => {
    const XBOX = DEV.xbox();
    await app.open({ devices: [XBOX], confirm: true });
    await app.pickInputs({ controller: true });
    await capture(app, page, 0, 0, 0, 1);
    await expect(page.locator("#wiz-body .found")).toContainText("Xbox 360 Controller");
    await expect(page.locator("#wiz-body .found"), "a name a pilot knows").not.toContainText("XInput");
    await page.evaluate(() => window.__fakeGP.unplug(0));
    await expect(page.locator("#wiz-check-noise")).toContainText("Xbox 360 Controller disconnected");
    await expect(page.locator("#wiz-auto")).toHaveText("");
    await page.evaluate(d => window.__fakeGP.plug(d, 0), XBOX);
    await expect(page.locator("#wiz-check-noise")).toHaveText("");
  });

  test("rebinding a widget to the control it already uses never warns", async ({ app, page }) => {
    await app.open({ devices: THREE, confirm: true, query: "?edit", profile: { savedAt: Date.now(), settings: {}, widgets: [
      { id: "r", type: "axis", label: "Roll", orient: "c", x: 300, y: 500, match: DEV.virpil().id, nth: 1, slot: R, axes: { a: AX.twist }, inv: {}, size: 1 },
      { id: "s", type: "stick", label: "Pitch / Yaw", axisNames: "flight", x: 600, y: 500, match: DEV.virpil().id, nth: 1, slot: R, axes: { x: AX.x, y: AX.y }, inv: { y: true }, size: 1 }] } });
    await page.evaluate(() => startRemap(profile.widgets[0]));
    await capture(app, page, R, AX.twist, 0, 1);
    await use(page);
    await page.evaluate(() => startRemap(profile.widgets[1]));
    await capture(app, page, R, AX.x, 0, 1); await use(page);
    await capture(app, page, R, AX.y, 0, -1); await use(page);
    expect(await page.evaluate(() => !!wiz)).toBe(false);
  });

  // AdobeWan's WarBRD: Axis 3 (Z) read -29% with the stick let go. The browser reads the device's raw report, without
  // the Windows calibration the game uses, so a spring-centered axis can rest off the middle.
  test("an axis that rests at -0.29 reads 0% at rest, says so, and still reaches both ends", async ({ app, page }) => {
    const warbrd = DEV.virpil({ id: "R-VPC Stick WarBRD (Vendor: 3344 Product: 40cc)", axes: [0, 0, -0.29, 0, 0, 0, 0, 0, 0, h.HAT_IDLE] });
    await app.open({ devices: [warbrd], confirm: true, query: "?edit", profile: { savedAt: Date.now(), settings: {}, widgets: [
      { id: "py", type: "stick", label: "Pitch / Yaw", axisNames: "flight", x: 600, y: 500, axes: {}, inv: {}, size: 1 }] } });
    await page.evaluate(() => startRemap(profile.widgets[0]));
    await capture(app, page, 0, 2, -0.29, 1);
    await expect(page.locator("#wiz-check-center")).toContainText("rests at -29% (raw -0.29)");
    await expect(page.locator("#wiz-check-val")).toHaveText("0%");
    await expect(page.locator("#wiz-check-raw")).toHaveText("raw -0.29");
    await use(page);
    await capture(app, page, 0, AX.y, 0, -1); await use(page);
    const w = await page.evaluate(() => profile.widgets[0]);
    expect(w.axes).toEqual({ x: 2, y: AX.y });
    expect(w.center).toEqual({ x: -0.29 });
    const read = v => page.evaluate(async v => { window.__fakeGP.load([{ at: 1, op: "set", slot: 0, axes: { 2: v } }]); await new Promise(r => setTimeout(r, 120));
      const p = connectedPads()[0].pad; return Math.round(readAxis(p, profile.widgets[0], "x") * 100); }, v);
    expect(await read(-0.29)).toBe(0);
    expect(await read(1)).toBe(100);
    expect(await read(-1)).toBe(-100);
    expect(await read(0.355)).toBe(50);
    // It survives a reload (the profile keeps it).
    await app.reload("?edit");
    expect(await page.evaluate(() => profile.widgets[0].center)).toEqual({ x: -0.29 });
  });

  test("Use This waits until the control is back at rest", async ({ app, page }) => {
    await app.open({ devices: THREE, confirm: true });
    await h.toType(page, "Single Axis");
    await app.play([...move(R, 3, ms(250), { [AX.x]: [0, 1] }), ...hold(R, 4 + ms(250), ms(1200), { [AX.x]: 1 })], 0);
    await waitStage(page, "check");
    await page.waitForTimeout(700);
    await expect(page.locator("#wiz-use")).toBeDisabled();
    await app.play(move(R, 2, ms(200), { [AX.x]: [1, 0] }), 10);
    await expect(page.locator("#wiz-use")).toBeEnabled();
  });

  test("an axis on an unusual index binds there and reads only that index; a Rev / Fwd slider keeps its own zero", async ({ app, page }) => {
    await app.open({ devices: [DEV.virpil({ axes: [0, 0, 0, 0, 0, 0, 0.4, 0, 0, h.HAT_IDLE] })], confirm: true, query: "?edit", profile: { savedAt: Date.now(), settings: {}, widgets: [
      { id: "roll", type: "axis", label: "Roll", orient: "c", x: 300, y: 500, axes: {}, inv: {}, size: 1 },
      { id: "fwd", type: "axis", label: "Rev / Fwd", x: 600, y: 500, axes: {}, inv: {}, size: 1 }] } });
    await page.evaluate(() => startBinding());
    await capture(app, page, 0, 4, 0, -1); await use(page);   // Ry, pushed the "wrong" way: binds inverted
    await page.waitForTimeout(1700);   // a slider left part way is taken as parked once it has been still 1.5 s
    await capture(app, page, 0, 6, 0.4, 1); await use(page);   // a slider left at 0.4
    const ws = await page.evaluate(() => profile.widgets.map(w => ({ axes: w.axes, inv: w.inv, center: w.center })));
    expect(ws[0]).toEqual({ axes: { a: 4 }, inv: { a: true } });
    expect(ws[1].axes).toEqual({ a: 6 });
    expect(ws[1].center).toBeUndefined();
    await app.play(hold(0, 2, 5, { 0: 1, 1: 1, 4: -0.5 }), 3);
    expect(await page.evaluate(() => Math.round(readAxis(connectedPads()[0].pad, profile.widgets[0], "a") * 100))).toBe(50);
  });

  test("Check Devices shows every raw axis and button live, and Copy Report has devices and bindings", async ({ app, page }) => {
    const warbrd = DEV.virpil({ id: "R-VPC Stick WarBRD (Vendor: 3344 Product: 40cc)", axes: [0, 0, -0.29, 0, 0, 0, 0, 0, 0, h.HAT_IDLE] });
    await app.open({ devices: [warbrd, DEV.trudder()], query: "?edit", profile: { savedAt: Date.now(), settings: {}, widgets: [
      { id: "py", type: "stick", label: "Pitch / Yaw", x: 600, y: 500, match: warbrd.id, nth: 0, axes: { x: 2, y: 1 }, inv: { y: true }, center: { x: -0.29 }, size: 1 }] } });
    await page.evaluate(() => setSelection([], "devices"));
    await app.play(hold(0, 2, 10, { 1: 0.5 }), 15);
    await expect(page.locator("#dev-body .dev-raw").first()).toContainText("A2 +0.50  A3 -0.29");
    await app.play([h.btn(0, 2, 6, true)], 15);
    await expect(page.locator("#dev-body .dev-raw").first()).toContainText("buttons: 7");
    const rep = await page.evaluate(() => deviceReport());
    expect(rep).toContain("slot 1: R-VPC Stick WarBRD (Vendor: 3344 Product: 40cc)");
    expect(rep).toContain("slot 2: T-Rudder");
    expect(rep).toContain("Pitch / Yaw [stick]: R-VPC Stick WarBRD (slot 1) · x=A3 rests -0.29 now 0%, y=A2 inverted now -50%");
  });

  test("Use This waits a moment, so a held Enter can't accept a capture unseen", async ({ app, page }) => {
    await app.open({ devices: THREE, confirm: true });
    await h.toType(page, "Stick");
    await app.play(throwAxis(L, 5, AX.x, 0, 1), 0);
    await waitStage(page, "check");
    const at = await page.evaluate(() => [performance.now() - wiz.found.at, $("#wiz-use").disabled]);
    if (at[0] < 400) expect(at[1]).toBe(true);
    await expect(page.locator("#wiz-use")).toBeEnabled();
    await expect(page.locator("#wiz-title")).toBeFocused();   // a clean move goes on by itself; its button is there for whoever won't wait
    await page.focus("#wiz-use");
    await page.keyboard.press("Enter");
    expect((await stage(page)).step).toBe(1);
  });

  test("Previous Step and Start Over forget what they should, and nothing else", async ({ app, page }) => {
    await app.open({ devices: THREE, confirm: true });
    await h.toType(page, "Stick");
    await capture(app, page, R, AX.x, 0, 1); await use(page);
    await capture(app, page, R, AX.y, 0, -1);
    await h.clickAction(page, "Previous Step");
    expect(await page.evaluate(() => [wiz.step, wiz.axes, wiz.dev])).toEqual([0, {}, null]);
    // Any device again: this time the left stick.
    await capture(app, page, L, AX.x, 0, 1); await use(page);
    await capture(app, page, L, AX.y, 0, -1);
    await h.clickAction(page, "Start Over");
    expect(await page.evaluate(() => [wiz.step, wiz.axes, wiz.dev, wiz.stage])).toEqual([0, {}, null, "steps"]);
    await capture(app, page, R, AX.x, 0, 1); await use(page);
    await capture(app, page, R, AX.y, 0, -1); await use(page);
    const s = await h.wizState(page);
    expect(s.stage).toBe("name");
    expect(s.axes).toEqual({ x: AX.x, y: AX.y });
    expect(s.dev.slot).toBe(R);
  });

  test("a control held when Bind opens, then let go, is not the move", async ({ app, page }) => {
    await app.open({ devices: THREE, query: "?edit", profile: { savedAt: Date.now(), settings: {}, widgets: [
      { id: "roll", type: "axis", label: "Roll", orient: "c", x: 400, y: 400, axes: {}, inv: {}, size: 1 }] } });
    // The right stick is twisted and held before Bind opens; Bind opens; it is let go.
    await app.play(hold(R, 2, 20, { [AX.twist]: 0.8 }), 2);
    await page.evaluate(() => startRemap(profile.widgets[0]));
    await app.play([...hold(R, 2, 30, { [AX.twist]: 0.8 }), ...move(R, 33, ms(150), { [AX.twist]: [0.8, 0] })], 60);
    let s = await h.wizState(page);
    expect(s.step).toBe(0);
    // The real move binds, the right way round.
    await app.play(throwAxis(R, 5, AX.twist, 0, 1));
    const w = await bound(page);
    expect(w["Roll"]).toMatchObject({ slot: R, axes: { a: AX.twist }, inv: { a: false } });
    s = await h.wizState(page);
    expect(s).toBe(null);
  });

  test("the next widget ignores a control still on its way back from the last one", async ({ app, page }) => {
    await app.open({ devices: THREE, query: "?edit", profile: { savedAt: Date.now(), settings: {}, widgets: [
      { id: "a", type: "axis", label: "Roll", orient: "c", x: 300, y: 400, axes: {}, inv: {}, size: 1 },
      { id: "b", type: "axis", label: "Up / Down", x: 600, y: 400, axes: {}, inv: {}, size: 1 }] } });
    await page.evaluate(() => startBinding());
    // Roll: twist pushed to 1 and released slowly over 600 ms; the slow return lands in Up / Down's step.
    await app.play([...move(R, 5, ms(250), { [AX.twist]: [0, 1] }), ...hold(R, 6 + ms(250), ms(200), { [AX.twist]: 1 }),
      ...move(R, 7 + ms(450), ms(600), { [AX.twist]: [1, 0] })], 30);
    expect(await label(page)).toBe("Up / Down");
    expect((await stage(page)).step).toBe(0);
    await app.play(throwAxis(L, 5, 2, 0, 1));
    const w = await bound(page);
    expect(w["Roll"].axes).toEqual({ a: AX.twist });
    expect(w["Up / Down"]).toMatchObject({ slot: L, axes: { a: 2 } });
  });

  test("a control that flickers between two values by itself is called out", async ({ app, page }) => {
    await app.open({ devices: THREE, confirm: true });
    await h.toType(page, "Single Axis");
    await capture(app, page, R, AX.x, 0, 1);
    await expect(page.locator("#wiz-check-noise")).toHaveText("");
    // Hands off, and the axis flips between -57% and 0%, as AdobeWan's yaw did. Every third frame:
    // a slow machine looks at every second one, and would see a flip on each frame as no flip at all.
    await app.play(Array.from({ length: 24 }, (_, f) => ({ at: 2 + 3 * f, op: "set", slot: R, axes: { [AX.x]: f % 2 ? -0.57 : 0 } })), 2);
    await expect(page.locator("#wiz-check-noise")).toContainText("jumping between -57% and 0% by itself");
  });

  test("a stick whose second move is on another device becomes two widgets", async ({ app, page }) => {
    await app.open({ devices: THREE, confirm: true, query: "?edit", profile: { savedAt: Date.now(), settings: {}, widgets: [
      { id: "py", type: "stick", label: "Pitch / Yaw", axisNames: "flight", x: 600, y: 600, axes: {}, inv: {}, size: 1 }] } });
    await page.evaluate(() => startBinding());
    // Yaw right on the pedals.
    await capture(app, page, P, AX.rudder, 0, 1); await use(page);
    // Pitch on the right stick: on the pedals, nothing moves; the hint points at It's on Another Device.
    await app.play(throwAxis(R, 5, AX.y, 0, -1));
    expect((await stage(page)).stage).toBe("steps");
    await page.click('#wiz-body button:has-text("It\'s on Another Device")');
    await capture(app, page, R, AX.y, 0, -1);
    await expect(page.locator("#wiz-body")).toContainText("will become two widgets");
    await use(page);
    await waitStage(page, undefined);
    const b = await bound(page);
    expect(Object.keys(b)).toEqual(["Yaw", "Pitch"]);
    expect(b["Yaw"]).toMatchObject({ type: "axis", slot: P, axes: { a: AX.rudder }, inv: { a: false } });
    expect(b["Pitch"]).toMatchObject({ type: "axis", slot: R, axes: { a: AX.y }, inv: { a: true } });
  });

  test("I Don't Use This takes a job off the layout and goes on", async ({ app, page }) => {
    await app.open({ devices: THREE, confirm: true });
    await app.pickInputs("hosas");
    await capture(app, page, L, AX.x, 0, 1); await use(page);
    await capture(app, page, L, AX.y, 0, -1); await use(page);
    expect(await label(page)).toBe("Throttle");
    await h.clickAction(page, "I Don't Use This");
    expect(await label(page)).toBe("Roll");
    expect(await page.evaluate(() => profile.widgets.map(w => w.label))).toEqual(["Strafe", "Roll", "Pitch / Yaw"]);
    expect(await page.locator("#wiz-body .kicker").innerText()).toMatch(/2 of 3/i);
  });

  test("Rebind on a button shows what was pressed, live, before using it", async ({ app, page }) => {
    await app.open({ devices: THREE, confirm: true, query: "?edit", profile: { savedAt: Date.now(), settings: {}, widgets: [
      { id: "fire", type: "button", label: "Fire", x: 400, y: 400, match: DEV.virpil().id, nth: 0, slot: 0, button: 0, size: 1 }] } });
    await page.evaluate(() => startRemap(profile.widgets[0]));
    await app.play(h.press(R, 5, 4));
    await expect(page.locator("#wiz-title")).toHaveText("Is This the Right Button?");
    await expect(page.locator("#wiz-body")).toContainText("VPC Alpha Prime R #2 of 2 (slot 2)");
    await expect(page.locator("#wiz-body")).toContainText("Button 5");
    await app.play([h.btn(R, 2, 4, true)], 5);
    await expect(page.locator("#wiz-bstate")).toHaveText("Pressed");
    await app.play([h.btn(R, 2, 4, false)], 5);
    await again(page);
    await app.play(h.press(L, 5, 2));
    await use(page);
    expect(await page.evaluate(() => [profile.widgets[0].button, profile.widgets[0].slot, !!wiz])).toEqual([2, L, false]);
  });

  test("setups add pedals only when asked, and pedals never assume yaw", async ({ app, page }) => {
    await app.open({ devices: THREE });
    // Pedals are one input among six, never part of another one.
    const tiles = await page.$$eval("#welcome-presets [data-input]", bs => bs.map(b => [b.dataset.input, b.textContent]));
    expect(tiles.map(t => t[0])).toEqual(["joystick", "throttle", "pedals", "keyboard", "mouse", "controller"]);
    for (const t of tiles) if (t[0] !== "pedals") expect(t[1]).not.toMatch(/pedal/i);
    await app.pickInputs("hotas");
    expect(await page.evaluate(() => profile.widgets.map(w => w.type))).not.toContain("pedals");
    // Keyboard, mouse and pedals.
    await page.keyboard.press("Escape");
    await page.evaluate(() => openWelcome());
    await app.pickInputs("wasd-mouse", { pedals: true });
    expect(await page.evaluate(() => [activeLayout().name, profile.widgets.filter(w => w.type === "pedals").length])).toEqual(["WASD + Mouse + Pedals", 1]);
    expect((await stage(page)).stage).toBe("job");
    const jobs = await page.$$eval("#wiz-body [data-job]", bs => bs.map(b => b.textContent));
    expect(jobs).toEqual(["Yaw", "Roll", "Strafe Left / Right", "Throttle (Forward / Back)", "Something Else"]);
  });
});

// ---------- fuzz ----------
// Random runs through the dialog: moves on random devices and axes (with noise, holds, slow returns), Try Again,
// Previous Step, Start Over, Skip, Use This. Whatever happens, the page never throws, the dialog is always in a
// known state, and every binding it makes is sound: one device per widget, no axis twice in a widget, no hat axis.
const lcg = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
// Seed 11 runs on every pull request; the other five run in the full gate (main, releases): see docs/TESTING.md.
for (const seed of [11, 23, 37, 41, 59, 73]) {
  test(`fuzz: random Bind sequences stay sound (seed ${seed})`, { tag: seed === 11 ? [] : ["@full"] }, async ({ app, page }) => {
    test.setTimeout(120_000);
    await app.open({ devices: THREE, confirm: true });
    await app.pickInputs("hosas", { pedals: true });
    const rnd = lcg(seed), pick = a => a[Math.floor(rnd() * a.length)];
    const AXES = { [L]: [0, 1, 2, 5, 6], [R]: [0, 1, 2, 5, 6], [P]: [0, 1, 5] };
    for (let op = 0; op < 28; op++) {
      const s = await stage(page);
      if (!s) break;
      expect(["device", "button", "review", "done"]).toContain(s.kind);
      if (s.kind === "review") { await h.finishReview(page); break; }
      if (s.stage === "job") { await page.click(`#wiz-body [data-job="${pick(["yaw", "roll", "strafe-lr", "fwd", "rudder"])}"]`); continue; }
      if (s.stage === "check") {
        const r = rnd();
        if (r < 0.6) await page.click("#wiz-body .actions button.primary");
        else if (r < 0.8) await again(page);
        else if (await page.locator('#wiz-body .actions button:has-text("Start Over")').count()) await h.clickAction(page, "Start Over");
        else await again(page);
        continue;
      }
      expect(s.stage).toBe("steps");
      const r = rnd();
      if (r < 0.08 && await page.locator('#wiz-body .actions button:has-text("Skip for Now")').count()) { await h.clickAction(page, "Skip for Now"); continue; }
      if (r < 0.14 && await page.locator('#wiz-body .actions button:has-text("Previous Step")').count()) { await h.clickAction(page, "Previous Step"); continue; }
      const slot = pick([L, R, P]), ax = pick(AXES[slot]), rest = slot === P && ax < 2 ? -1 : 0;
      const kind = rnd();
      if (kind < 0.6) await app.play(throwAxis(slot, 3, ax, rest, rest === -1 ? 1 : pick([1, -1]), { noise: rnd() < 0.3 ? 0.06 : 0, seed: op + 1 }), 30);
      else if (kind < 0.8) await app.play([...move(slot, 3, ms(200), { [ax]: [rest, rest + 0.7] }), ...move(slot, 4 + ms(200), ms(700), { [ax]: [rest + 0.7, rest] })], 30);
      else await app.play(h.noise(slot, 3, ms(400), AXES[slot], AXES[slot].map(i => slot === P && i < 2 ? -1 : 0), 0.04, op + 3), 10);
    }
    expect(app.errors).toEqual([]);
    const ws = await page.evaluate(() => profile.widgets.map(w => ({ label: w.label, type: w.type, match: w.match, slot: w.slot, axes: w.axes || {} })));
    for (const w of ws) {
      const idx = Object.values(w.axes);
      expect(new Set(idx).size, `${w.label} uses an axis twice: ${JSON.stringify(w.axes)}`).toBe(idx.length);
      expect(idx.includes(AX.hat), `${w.label} bound to the hat`).toBe(false);
      if (idx.length) expect(w.match, `${w.label} has axes but no device`).toBeTruthy();
      if (w.match) expect(w.slot == null || [L, R, P].includes(w.slot)).toBe(true);
    }
  });
}

// Identical devices: whatever slots and orders widgets were saved with, remembering slots (learnSlots) settles at
// once and never flips a widget between the two sticks from one frame to the next.
test("identical devices: widget-to-device matching settles and never flips", async ({ app, page }) => {
  await app.open({ devices: [DEV.virpil(), DEV.trudder(), DEV.virpil()], query: "?edit" });
  const res = await page.evaluate(() => {
    let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const id = connectedPads()[0].id, bad = [];
    for (let run = 0; run < 300; run++) {
      const n = 1 + Math.floor(r() * 4);
      profile.widgets = Array.from({ length: n }, (_, k) => ({ id: "w" + k, type: "stick", label: "W" + k, match: id, axes: { x: 0, y: 1 }, inv: {},
        nth: Math.floor(r() * 3), ...(r() < 0.7 ? { slot: [0, 1, 2, 3][Math.floor(r() * 4)] } : {}) }));
      const pads = connectedPads(), seen = [];
      for (let i = 0; i < 4; i++) { padList.length = 0; padList.push(...pads); learnSlots(); seen.push(profile.widgets.map(w => { const t = twinFor(w, pads); return t ? t.pad.index : -1; }).join()); }
      if (seen[1] !== seen[2] || seen[2] !== seen[3]) bad.push(seen);
    }
    // The entries pushed above have no slot. Make the loop rebuild its own list on its next frame, or a frame that runs
    // before the page is closed reads raw[undefined] and throws (seen once on CI, hidden by the retry).
    padIds = [];
    return bad;
  });
  expect(res).toEqual([]);
});
