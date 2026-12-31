// AdobeWan's test 3 feedback (2026-12-15), each point pinned so it can't come back:
//   - the flight model: the strafe stick strafes left / right and up / down; forward / back is the throttle, asked on
//     its own and bound to whatever the pilot shows (pedals, a twist, a lever); the wizard never asks a strafe stick
//     for "forward";
//   - moves are asked toward a target ("Pitch toward the target at the top of the box"), so the way the pilot's hand
//     goes sets the direction, and an inverted pilot needs no setting;
//   - WASD + Mouse shows what each key does in Star Citizen and lets every key be rebound;
//   - Capture Cockpit's From OBS says where the port and password are;
//   - Keep-Clear Zones can be reshaped and moved;
//   - Ctrl held during a drag lets go of snapping, and the editor says arrows nudge;
//   - the Minimalist template's sticks are level with the crosshair and the same distance from it, gate to crosshair;
//   - with a mixed selection, Grid applies to every stick in it.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");
const { openMore } = require("./fixtures/panel");
const { DEV, AX, throwAxis } = h;

const THREE = [DEV.virpil(), DEV.virpil(), DEV.trudder()];   // slot 0 left stick, slot 1 right stick, slot 2 pedals
const L = 0, R = 1, P = 2;
const title = page => page.locator("#wiz-title").innerText();
const label = page => page.evaluate(() => wiz && wiz.label);
const use = page => h.clickAction(page, "Use This");
const waitStage = (page, st) => expect.poll(() => page.evaluate(() => wiz && wiz.stage), { timeout: 5000 }).toBe(st);
async function capture(app, page, slot, axis, rest, to) {
  await app.play(throwAxis(slot, 5, axis, rest, to));
  await waitStage(page, "check");
  await expect(page.locator("#wiz-check-dup"), "no shared-control warning").toHaveCount(0);
}
const bound = page => page.evaluate(() => Object.fromEntries(profile.widgets.map(w => [w.label, { type: w.type, slot: w.slot, axes: w.axes, inv: w.inv, job: w.axisNames, key: w.key }])));
const shots = process.env.SHOTS;
const shot = async (page, name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };

test.describe("the flight model", () => {
  test("HOSAS asks for strafe left / right and up / down on the stick, and the throttle on its own; AdobeWan's setup binds clean", async ({ app, page }) => {
    await app.open({ devices: THREE, confirm: true });
    await shot(page, "01-welcome");
    await app.pickInputs("hosas");
    expect(await page.evaluate(() => profile.widgets.map(w => w.label))).toEqual(["Strafe", "Throttle", "Roll", "Pitch / Yaw"]);
    const asked = [];
    const ask = async () => { asked.push(await title(page)); };

    // Strafe: left stick, right then up. Never "forward".
    expect(await label(page)).toBe("Strafe");
    await ask(); await shot(page, "02-strafe-right");
    expect(asked[0]).toBe("Strafe toward the target on the right of the box");
    await capture(app, page, L, AX.x, 0, 1); await shot(page, "03-strafe-right-check"); await use(page);
    await ask(); await shot(page, "04-strafe-up");
    expect(asked[1]).toBe("Strafe up, toward the target at the top of the box");
    expect(await page.locator("#wiz-body .step").allInnerTexts()).toEqual(["Strafe right", "Strafe up"]);
    await capture(app, page, L, AX.y, 0, -1); await use(page);

    // Throttle: its own step, any device. AdobeWan flies it on the pedals.
    expect(await label(page)).toBe("Throttle");
    await ask(); await shot(page, "05-throttle");
    expect(asked[2]).toBe("Throttle forward, toward the target on the right of the bar");   // the formation's Throttle is a horizontal bar
    await expect(page.locator("#wiz-fwd-any")).toContainText("It can be on anything: pedals, a throttle lever, a twist, a slider");
    await capture(app, page, P, AX.rudder, 0, 1);
    expect(await page.locator("#wiz-body").innerText()).toContain("T-Rudder");
    await use(page);

    // Roll on the left stick's twist, Pitch / Yaw on the right stick.
    expect(await label(page)).toBe("Roll");
    await ask();
    expect(asked[3]).toBe("Roll, toward the target on the right of the dial");
    await capture(app, page, L, AX.twist, 0, 1); await use(page);
    expect(await label(page)).toBe("Pitch / Yaw");
    await ask();
    expect(asked[4]).toBe("Yaw toward the target on the right of the box");
    await capture(app, page, R, AX.x, 0, 1); await use(page);
    await ask(); await shot(page, "06-pitch");
    expect(asked[5]).toBe("Pitch toward the target at the top of the box");
    await capture(app, page, R, AX.y, 0, 1); await use(page);   // this pilot pulls back to pitch up

    for (const t of asked.slice(0, 2)) expect(t, "a strafe stick is never asked for forward").not.toMatch(/forward/i);
    await expect.poll(() => page.evaluate(() => wiz && wiz.kind)).toBe("review");
    await shot(page, "07-review");
    expect(await page.locator("#wiz-review li").count()).toBe(4);
    expect(await page.locator("#wiz-review li.dup").count()).toBe(0);
    const b = await bound(page);
    expect(b["Strafe"]).toMatchObject({ slot: L, axes: { x: AX.x, y: AX.y }, job: "strafe" });
    expect(b["Throttle"]).toMatchObject({ type: "axis", slot: P, axes: { a: AX.rudder } });
    expect(b["Roll"]).toMatchObject({ slot: L, axes: { a: AX.twist } });
    expect(b["Pitch / Yaw"]).toMatchObject({ slot: R, axes: { x: AX.x, y: AX.y }, inv: { x: false, y: false } });
  });

  for (const [to, inv, how] of [[-1, true, "pushing forward"], [1, false, "pulling back"]]) {
    test(`the target sets the direction: ${how} to pitch up reads up`, async ({ app, page }) => {
      await app.open({ devices: [DEV.virpil()], confirm: true, profile: { ver: 3, savedAt: 1, settings: {}, widgets: [
        { id: "p", type: "stick", label: "Pitch / Yaw", axisNames: "flight", x: 600, y: 400, axes: {}, inv: {}, size: 1 }] }, query: "?edit" });
      await page.evaluate(() => startRemap(profile.widgets[0]));
      await capture(app, page, 0, AX.x, 0, 1); await use(page);
      // While the stick moves, the demo's dot leaves its loop and follows the move toward the target.
      await app.play(h.hold(0, 8, 12, { [AX.y]: to * 0.45 }), 2);   // a few frames in: no hand is there before the screen is
      await expect(page.locator("#wiz-body .wiz-demo svg")).toHaveClass(/live/);
      await app.play(h.hold(0, 2, 30, { [AX.y]: 0 }), 10);
      await capture(app, page, 0, AX.y, 0, to); await use(page);
      const w = (await app.profile()).widgets[0];
      expect(w.inv.y).toBe(inv);
      // Held that way again, the widget reads up (+).
      await app.play(h.hold(0, 2, 20, { [AX.y]: to }), 5);
      expect(await page.evaluate(() => readAxis(padFor(profile.widgets[0], connectedPads()), profile.widgets[0], "y"))).toBeCloseTo(1, 1);
    });
  }

  test("HOTAS asks for the throttle first, then strafe left / right and up / down; HOSAM matches HOSAS on the stick", async ({ app, page }) => {
    await app.open({ devices: [DEV.throttle(), DEV.virpil()], confirm: true });
    await app.pickInputs("hotas");
    expect(await page.evaluate(() => profile.widgets.map(w => [w.label, w.type, w.axisNames || ""]))).toEqual(
      [["Throttle", "throttle", ""], ["Strafe", "stick", "strafe"], ["Roll", "axis", ""], ["Pitch / Yaw", "stick", "flight"]]);
    expect(await title(page)).toBe("Throttle forward, toward the target at the top of the bar");
    await page.evaluate(() => { closeWizard(); addPreset("hosam"); });
    expect(await page.evaluate(() => profile.widgets.filter(w => !w.key).map(w => [w.label, w.axisNames || ""]))).toEqual(
      [["Strafe", "strafe"], ["Throttle", ""], ["Roll", ""], ["Pitch / Yaw", "flight"]]);
  });

  test("no hardware setup puts forward / back on the strafe stick or asks for Up / Down twice", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    const bad = await page.evaluate(() => PRESETS.filter(p => !p.template).flatMap(p => p.groups.flat().filter(c => c.w.axisNames === "strafefb" || c.w.label === "Up / Down").map(c => p.id + ": " + c.w.label)));
    expect(bad).toEqual([]);
  });

  test("pedals that are the throttle: the separate Throttle bar leaves, so the same control is never asked twice", async ({ app, page }) => {
    await app.open({ devices: THREE, confirm: true });
    await app.pickInputs("hosas", { pedals: true });
    // Pedals come first: what they do is asked before anything is moved.
    expect(await label(page)).toBe("Pedals");
    await expect(page.locator("#wiz-title")).toHaveText("What Do Your Pedals Do in the Game?");
    await h.chooseJob(page, "fwd");
    expect(await page.evaluate(() => profile.widgets.map(w => w.label))).toEqual(["Strafe", "Roll", "Pedals", "Pitch / Yaw"]);
    expect(await app.toast()).toContain("the separate Throttle widget was removed");
    expect(await title(page)).toBe("Throttle forward, toward the target on the right of the bar");
    await expect(page.locator("#wiz-body .kicker")).toHaveText("Bind Inputs · 1 of 4 · Pedals");
    // Pedals for rudder keep the Throttle bar.
    await page.evaluate(() => closeWizard()); await app.flushSave();   // let the debounced save land before storage is wiped
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem("joi.game", "space"); });
    await app.reload();
    await app.pickInputs("hosas", { pedals: true });
    await h.chooseJob(page, "yaw");
    expect(await page.evaluate(() => profile.widgets.map(w => w.label))).toEqual(["Strafe", "Throttle", "Roll", "Pedals", "Pitch / Yaw"]);
  });
});

test.describe("keyboard and mouse", () => {
  test("WASD + Mouse shows each key's Star Citizen job, live, and any key can be rebound", async ({ app, page }) => {
    await app.open({ confirm: true });
    await app.pickInputs("wasd-mouse");
    await expect.poll(() => page.evaluate(() => wiz && wiz.kind)).toBe("review");
    await page.getByRole("group", { name: "Show keys as" }).getByRole("button", { name: "Keycaps" }).click();
    await expect.poll(() => page.evaluate(() => keyStyleOf(profile.widgets))).toBe("caps");
    await expect(page.locator("#wiz-review li")).toHaveCount(9);
    await shot(page, "08-keys-review");
    const rows = await page.locator("#wiz-review li").evaluateAll(ls => ls.map(li => [li.querySelector("b").textContent, li.querySelector("small").textContent, !!li.querySelector("button")]));
    expect(rows).toEqual([
      ["Roll Left", "Q key", true], ["Throttle Forward", "W key", true], ["Roll Right", "E key", true],
      ["Strafe Left", "A key", true], ["Throttle Back", "S key", true], ["Strafe Right", "D key", true],
      ["Strafe Down", "Ctrl key", true], ["Strafe Up", "Space key", true],
      ["Pitch / Yaw", "The mouse", true]]);
    // Live: holding W shows on its row.
    const wRow = page.locator('#wiz-review li:has-text("Throttle Forward")');
    await page.keyboard.down("KeyW");
    await expect(wRow.locator(".rv")).toHaveText("pressed");
    await page.keyboard.up("KeyW");
    await expect(wRow.locator(".rv")).toHaveText("released");
    // Rebind Throttle Forward to the up arrow, as a pilot who changed it in the game would.
    await wRow.locator("button").click();
    await expect(page.locator("#wiz-title")).toHaveText("Press the Button or Key for Throttle Forward");
    await page.keyboard.press("ArrowUp");
    await expect(page.locator("#wiz-title")).toHaveText("Is This the Right Button?");
    await h.clickAction(page, "Use This");
    await expect.poll(() => page.evaluate(() => wiz && wiz.kind)).toBe("review");
    const w = (await app.profile()).widgets.find(o => o.job === "Throttle Forward");
    expect(w).toMatchObject({ key: "ArrowUp", label: "↑" });
    await expect(page.locator('#wiz-review li:has-text("Throttle Forward") small').first()).toHaveText("↑ key");
    // The widget itself lights with the new key and no longer with W.
    await h.finishReview(page);
    const lit = () => page.evaluate(id => runtime[id].root.classList.contains("on") || !!runtime[id].root.querySelector(".on"), w.id);
    await page.keyboard.down("ArrowUp"); await app.frames(3);
    const on = await lit();
    await page.keyboard.up("ArrowUp"); await page.keyboard.down("KeyW"); await app.frames(3);
    const off = await lit();
    await page.keyboard.up("KeyW");
    expect([on, off]).toEqual([true, false]);
  });

  test("inside OBS the review says keys only light while Interact is in front", async ({ app, page }) => {
    await page.addInitScript(() => { window.obsstudio = { pluginVersion: "2.24.0" }; });
    await app.open({});
    await app.pickInputs("wasd-mouse");
    await expect(page.locator("#wiz-keys-obs")).toContainText("To see keys while you fly");
  });
});

test.describe("editor", () => {
  const VID = DEV.virpil().id;
  const stick = (o = {}) => ({ id: "s1", type: "stick", x: 400, y: 300, label: "Stick", match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {}, ...o });
  const base = (widgets, settings = {}) => ({ ver: 3, savedAt: 1, settings: { background: "solid", bgColor: "#24303c", ...settings }, widgets });

  test("a Keep-Clear Zone is reshaped by its corner and edge handles and moved by its middle", async ({ app, page }) => {
    await app.open({ profile: base([stick()], { zones: [{ x: 0.2, y: 0.5, w: 0.2, h: 0.2 }] }), query: "?edit" });
    await page.click("#bg-menu-btn"); await page.locator("#bg-menu button", { hasText: "Edit Keep-Clear Zones" }).click();
    await expect(page.locator("#zones .zone .zh")).toHaveCount(8);
    await expect(page.locator("#zone-msg")).toContainText("Drag a box's handles to reshape it");
    const v = page.viewportSize(), zone = () => page.evaluate(() => profile.settings.zones[0]);
    const dragBy = async (sel, dx, dy) => {
      const r = await page.locator(sel).boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y + dy / 2); await page.mouse.move(x + dx, y + dy); await page.mouse.up();
    };
    await dragBy('#zones .zh[data-h="se"]', 0.1 * v.width, 0.05 * v.height);
    let z = await zone();
    expect([z.x, z.y]).toEqual([0.2, 0.5]); expect(z.w).toBeCloseTo(0.3, 2); expect(z.h).toBeCloseTo(0.25, 2);
    await dragBy('#zones .zh[data-h="w"]', -0.05 * v.width, 40);   // an edge moves one side only
    z = await zone();
    expect(z.x).toBeCloseTo(0.15, 2); expect(z.w).toBeCloseTo(0.35, 2); expect([z.y, z.h].map(n => +n.toFixed(2))).toEqual([0.5, 0.25]);
    await dragBy("#zones .zone", 0.1 * v.width, -0.1 * v.height);   // the middle moves the box, same size
    z = await zone();
    expect(z.x).toBeCloseTo(0.25, 2); expect(z.y).toBeCloseTo(0.4, 2); expect(z.w).toBeCloseTo(0.35, 2); expect(z.h).toBeCloseTo(0.25, 2);
    await dragBy('#zones .zh[data-h="nw"]', 2000, 2000);   // dragged past the far corner: stays a box
    z = await zone();
    expect(z.w).toBeGreaterThan(0); expect(z.h).toBeGreaterThan(0);
    expect(await page.evaluate(() => profile.settings.zones.length)).toBe(1);
    // Drawing a new one on open space still works, and × still removes.
    await page.mouse.move(0.05 * v.width, 0.7 * v.height); await page.mouse.down(); await page.mouse.move(0.1 * v.width, 0.8 * v.height); await page.mouse.move(0.12 * v.width, 0.9 * v.height); await page.mouse.up();
    expect(await page.evaluate(() => profile.settings.zones.length)).toBe(2);
    await shot(page, "09-zones");
  });

  test("Ctrl held while dragging lets go of snapping; the hint says so and names the arrow keys", async ({ app, page }) => {
    await app.open({ profile: base([stick({ x: 400, y: 300 })], { gridSnap: true, smartGuides: true }), query: "?edit" });
    const b = await page.locator(".widget").first().boundingBox(), sx = b.x + 20, sy = b.y + 8;
    const C = await page.evaluate(() => canvasSize()), k = await page.evaluate(() => overlayScale());
    // Drag so the widget's center lands 3 px short of the screen center: it snaps there.
    const box = await page.evaluate(() => boxOf(profile.widgets[0]));
    const dx = (C.w / 2 - box.w / 2 - 3 - box.x) * k;
    await page.mouse.move(sx, sy); await page.mouse.down(); await page.mouse.move(sx + dx / 2, sy); await page.mouse.move(sx + dx, sy);
    await expect(page.locator("#drag-hint")).toBeVisible();
    await expect(page.locator("#drag-hint")).toContainText("Shift keeps to a straight line, Alt drags a copy, Ctrl turns snapping off");
    await expect(page.locator("#drag-hint")).toContainText("Arrow keys nudge 1 px, Shift + Arrow 10 px");
    const snapped = await page.evaluate(() => profile.widgets[0].x);
    expect(Math.abs(snapped + box.w / 2 - C.w / 2), "snapped to the screen center").toBeLessThanOrEqual(0.5);
    for (const key of ["Control"]) {   // Shift keeps to one axis since 2026-12-31: editor-habits.spec.js
      await page.keyboard.down(key); await page.mouse.move(sx + dx + 1, sy); await page.mouse.move(sx + dx, sy);
      await expect(page.locator("#drag-hint")).toHaveClass(/free/);
      expect(Math.abs(await page.evaluate(() => profile.widgets[0].x) - (snapped - 3)), key + " unsnaps").toBeLessThanOrEqual(1);
      await page.keyboard.up(key);
    }
    await page.mouse.up();
    await expect(page.locator("#drag-hint")).toBeHidden();
    // Arrow keys: 1 px, and 10 px with Shift.
    const x0 = await page.evaluate(() => profile.widgets[0].x);
    await page.keyboard.press("ArrowRight"); await page.keyboard.press("Shift+ArrowRight");
    expect(await page.evaluate(() => profile.widgets[0].x)).toBe(x0 + 11);
  });

  test("Minimalist: both gates level with the crosshair and the same distance from it", async ({ app, page }) => {
    for (const vp of [{ width: 1920, height: 1080 }, { width: 1600, height: 900 }]) {
      await page.setViewportSize(vp);
      await app.open({ query: "?edit" });
      await page.evaluate(() => { closeWelcome(); addPreset("adobewan-minimalist"); closeWizard(); });
      const g = await page.evaluate(() => { const C = canvasSize(); return { C, ws: profile.widgets.map(w => { const c = inputCenter(w); return { label: w.label, x: w.x + c.dx, y: w.y + c.dy }; }) }; });
      const [s, py, roll, ped] = g.ws, cx = g.C.w / 2, cy = g.C.h / 2;
      expect(s.y).toBeCloseTo(cy, 0); expect(py.y).toBeCloseTo(cy, 0);
      expect(Math.abs((cx - s.x) - (py.x - cx)), "gate to crosshair, left and right").toBeLessThanOrEqual(1);
      expect(roll.x).toBeCloseTo(cx, 0); expect(ped.x).toBeCloseTo(cx, 0);
      // Roll's dial and the Pedals widget don't overlap.
      const over = await page.evaluate(() => { const [, , r, p] = profile.widgets.map(boxOf); return r.y + r.h > p.y + 8 && p.y + p.h > r.y; });
      expect(over).toBe(false);
      await shot(page, "10-minimalist-" + vp.width);
      await page.evaluate(() => localStorage.clear());
    }
  });

  test("a hardware setup's row keeps its two sticks' gates the same distance from the middle", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    await page.evaluate(() => { closeWelcome(); addPreset("hosas"); closeWizard(); });
    const d = await page.evaluate(() => { const C = canvasSize(), s = profile.widgets.filter(w => w.type === "stick").map(w => w.x + inputCenter(w).dx); return [C.w / 2 - s[0], s[1] - C.w / 2]; });
    expect(Math.abs(d[0] - d[1])).toBeLessThanOrEqual(1);
    await shot(page, "11-hosas-row");
  });

  test("everything selected: Grid 2×2 goes to every stick in one action, and says which widgets it covers", async ({ app, page }) => {
    await app.open({ profile: base([stick(), stick({ id: "s2", x: 700, label: "Stick 2", axes: { x: 2, y: 3 } }),
      { id: "a1", type: "axis", x: 1000, y: 300, label: "Roll", match: VID, nth: 0, axes: { a: 5 }, inv: {} },
      { id: "b1", type: "button", x: 1200, y: 300, label: "Fire", match: VID, nth: 0, button: 0 }]), devices: [DEV.virpil()], query: "?edit" });
    await page.keyboard.press("Control+a");
    expect(await page.evaluate(() => selected.size)).toBe(4);
    await openMore(page);
    const grid = page.locator('#panel [aria-label="Grid lines"]');
    await expect(grid).toBeVisible();
    await grid.locator("button, label", { hasText: "2×2" }).first().click();
    expect(await page.evaluate(() => profile.widgets.map(w => w.grid))).toEqual([2, 2, undefined, undefined]);
    await expect(page.locator('#panel [data-subset="stick"]')).toHaveText("Applies to the 2 sticks in this selection.");
    await shot(page, "12-multi-grid");
  });
});

test("Capture Cockpit, From OBS: when OBS asks for a password, the dialog says where the port and password are", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [] }, query: "?edit" });
  const help = await page.evaluate(() => { const o = document.querySelector("#obs-help"); return { steps: [...o.querySelectorAll("li")].map(li => li.textContent), link: o.querySelector("a").href }; });
  expect(help.steps[0]).toBe("In OBS's top menu, open Tools, then WebSocket Server Settings.");
  expect(help.steps.join(" ")).toContain("Server Port in that window is the port");
  expect(help.steps.join(" ")).toContain("Press Show Connect Info. Copy Server Password and paste it into Password here.");
  expect(help.link).toContain("#from-obs");
});

// AdobeWan, 2026-12-15: ask what kind of game first, so nobody is asked for controls their game doesn't have. Space
// (six degrees of freedom) is the one built; the others are named and marked Coming Soon.
test("first run: the kind of game is asked before any hardware, and only Space can be picked yet", async ({ app, page }) => {
  await app.open({ storage: { "joi.game": "" } });
  await expect(page.locator("#welcome")).toHaveClass(/open/);
  await expect(page.locator("#welcome-hw")).toBeHidden();
  await page.click("#welcome-hand-go");
  const games = await page.locator("#welcome-games button").evaluateAll(bs => bs.map(b => [b.dataset.game, b.disabled, b.textContent.includes("Coming Soon")]));
  expect(games).toEqual([["space", false, false], ["flight", true, true], ["racing", true, true], ["fps", true, true]]);
  await expect(page.locator('#welcome-games [data-game="space"]')).toContainText("strafe left / right, strafe up / down, and throttle forward / back");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/00-game.png` });
  await page.click('#welcome-games [data-game="space"]');
  await expect(page.locator("#welcome-hw")).toBeVisible();
  await expect(page.locator("#welcome-presets button").first()).toBeFocused();
  // Picked, it folds to one line with Change, which brings the tiles back.
  await expect(page.locator("#welcome-game")).toBeHidden();
  await expect(page.locator("#welcome-game-now")).toHaveText("Game: Space Sim.");
  await page.click("#welcome-game-change");
  await expect(page.locator('#welcome-games [data-game="space"]')).toHaveAttribute("aria-pressed", "true");
  await page.click('#welcome-games [data-game="space"]');
  // Remembered: the next New Profile goes straight to hardware.
  await app.reload("?edit");
  await page.evaluate(() => openWelcome("first"));
  await page.click("#welcome-hand-go");
  await expect(page.locator("#welcome-hw")).toBeVisible();
  // Every setup and template belongs to a kind of game, and a kind's jobs are spelled out.
  expect(await page.evaluate(() => [PRESETS.every(p => (p.game || "space") === "space"), GAME_TYPES.find(g => g.id === "space").jobs])).toEqual(
    [true, ["pitch", "yaw", "roll", "strafe-lr", "strafe-ud", "throttle"]]);
});
