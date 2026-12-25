// What setup's screens do for a pilot whose hands, eyes or patience are elsewhere: a clean move goes on by itself, one in
// doubt asks, a wrong control is named, leaving early says what is left, and everything works from the keyboard
// (AdobeWan's yes to the four screens, 2026-12-24). Simulated devices only: not verified on hardware.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");
const { DEV, AX, throwAxis, press } = h;
const L = 0, R = 1;
const two = { devices: [DEV.virpil(), DEV.virpil({ id: "Right Stick (Vendor: 3344 Product: 40c8)" })], confirm: true };
const title = page => page.locator("#wiz-title"), kicker = page => page.locator("#wiz-body .kicker");
// Set Up by Hand with two sticks, as far as "Strafe toward the target on the right".
async function hosas(app, page, opts = {}) {
  await app.open({ ...two, ...opts });
  await app.pickInputs("hosas");
  await expect(kicker(page)).toContainText("1 of 4 · Strafe");
  await app.frames(4);
}
const step = page => page.evaluate(() => wiz && [wiz.label, wiz.stage, wiz.step]);

test.describe("a move that was clean", () => {
  test("shows what was found, says it aloud, and goes on by itself after a pause long enough to read", async ({ app, page }) => {
    await hosas(app, page);
    await app.play(throwAxis(L, 5, AX.x, 0, 1), 0);
    await expect(title(page)).toHaveText("Found: Strafe right");
    const at = Date.now();
    await expect(page.locator("#wiz-card")).toContainText("Axis 1 (X)");
    await expect(page.locator("#wiz-say")).toHaveText(/^Found Strafe right: VPC Alpha Prime R.*Axis 1 \(X\)\.$/);
    await expect(page.locator("#wiz-body .actions button", { hasText: "Try Again" })).toBeVisible();
    await expect.poll(() => step(page), { timeout: 6000, intervals: [50] }).toEqual(["Strafe", "steps", 1]);
    expect(Date.now() - at, "time to read it").toBeGreaterThan(1200);
  });

  test("the pause holds while the pointer is on the card or the keyboard is on Try Again, not for a mouse left lying there", async ({ app, page }) => {
    await hosas(app, page);
    // The mouse lies where the card will be, from the last click: that alone holds nothing.
    await page.mouse.move(960, 540);
    await app.play(throwAxis(L, 5, AX.x, 0, 1), 0);
    await expect(title(page)).toHaveText("Found: Strafe right");
    await expect.poll(() => step(page), { timeout: 6000 }).toEqual(["Strafe", "steps", 1]);
    await app.play(throwAxis(L, 5, AX.y, 0, -1), 0);
    await expect(title(page)).toHaveText("Found: Strafe up");
    const c = await page.locator("#wiz-card").boundingBox();
    await page.mouse.move(c.x + 40, c.y + 20); await page.mouse.move(c.x + 80, c.y + 24);
    await page.waitForTimeout(2600);
    expect(await step(page)).toEqual(["Strafe", "check", 1]);
    await expect(page.locator("#wiz-auto")).toContainText(/wait/i);
    await page.mouse.move(4, 4);
    await expect.poll(async () => (await step(page))[0], { timeout: 6000 }).toBe("Throttle");
    await app.play(throwAxis(L, 5, 2, 0, 1), 0);
    await expect(title(page)).toHaveText("Found: Forward");
    await page.locator("#wiz-body .actions button", { hasText: "Try Again" }).focus();
    await page.waitForTimeout(2600);
    expect(await step(page)).toEqual(["Throttle", "check", 0]);
    await page.keyboard.press("Enter");
    expect(await step(page)).toEqual(["Throttle", "steps", 0]);   // listening again
    expect(await page.evaluate(() => profile.widgets.find(w => w.label === "Throttle").axes)).toEqual({});
  });

  test("Previous Step reaches the control before, also when that was the widget before", async ({ app, page }) => {
    await hosas(app, page);
    await app.play(throwAxis(L, 5, AX.x, 0, 1), 0); await expect.poll(() => step(page), { timeout: 6000 }).toEqual(["Strafe", "steps", 1]);
    await app.play(throwAxis(L, 5, AX.y, 0, -1), 0); await expect.poll(() => step(page), { timeout: 6000 }).toEqual(["Throttle", "steps", 0]);
    await h.clickAction(page, "Previous Step");
    expect(await step(page)).toEqual(["Strafe", "steps", 1]);
    await expect(title(page)).toContainText("Strafe up");
    // The other way round this time: up is where the pilot pushed now, not before.
    await app.play(throwAxis(L, 5, AX.y, 0, 1), 0); await expect.poll(() => step(page), { timeout: 6000 }).toEqual(["Throttle", "steps", 0]);
    expect(await page.evaluate(() => { const w = profile.widgets.find(o => o.label === "Strafe"); return [w.axes, w.inv.y]; })).toEqual([{ x: 0, y: 1 }, false]);
  });
});

test("a move with a second axis along stops and asks, and never goes on by itself", async ({ app, page }) => {
  await hosas(app, page);
  await app.play([...throwAxis(L, 5, AX.x, 0, 1), ...throwAxis(L, 5, AX.y, 0, -0.7)], 0);
  await expect(title(page)).toHaveText(/Is This the Right Control\?|Strafe toward/);
  await page.waitForTimeout(2600);
  expect((await step(page))[2], "still on the first move").toBe(0);
  if (await page.locator("#wiz-check-also").count()) await expect(page.locator("#wiz-check-also")).toContainText("moved too");
  else await expect(page.locator("#wiz-hint")).not.toHaveText("");
});

test("an axis another widget reads stops and asks", async ({ app, page }) => {
  await hosas(app, page);
  await app.play(throwAxis(L, 5, AX.x, 0, 1), 0); await expect.poll(() => step(page), { timeout: 6000 }).toEqual(["Strafe", "steps", 1]);
  await app.play(throwAxis(L, 5, AX.y, 0, -1), 0); await expect.poll(() => step(page), { timeout: 6000 }).toEqual(["Throttle", "steps", 0]);
  await app.play(throwAxis(L, 5, AX.y, 0, -1), 0);
  await expect(title(page)).toHaveText("Is This the Right Control?");
  await expect(page.locator("#wiz-check-dup")).toContainText("already shows");
  await page.waitForTimeout(2600);
  expect(await step(page)).toEqual(["Throttle", "check", 0]);
});

test("the wrong control is named: the same axis again, a button, a hat, another device", async ({ app, page }) => {
  await hosas(app, page);
  const hint = page.locator("#wiz-hint");
  await app.play(press(L, 5, 3), 4);
  await expect(hint).toContainText("That was button 4 on VPC Alpha Prime R");
  await expect(hint).toContainText("Strafe right needs a stick, twist, slider or pedal");
  await app.play([{ at: 5, op: "set", slot: L, axes: { [AX.hat]: -1 } }, { at: 20, op: "set", slot: L, axes: { [AX.hat]: h.HAT_IDLE } }], 2);
  await expect(hint).toContainText("That was a hat on VPC Alpha Prime R");
  await app.play(throwAxis(L, 5, AX.x, 0, 1), 0); await expect.poll(() => step(page), { timeout: 6000 }).toEqual(["Strafe", "steps", 1]);
  await app.frames(4);
  await app.play(throwAxis(L, 5, AX.x, 0, 1), 4);
  await expect(hint).toHaveText("That was Strafe right again. Strafe up is a different move: make the one shown.");
  await app.play(throwAxis(R, 5, AX.y, 0, -1), 4);
  await expect(hint).toContainText("Right Stick moved, but this widget reads VPC Alpha Prime R");
  expect(await step(page)).toEqual(["Strafe", "steps", 1]);
});

test("leaving early: no tour, the controls still to set up by name, and Bind Inputs goes on with setup to its end", async ({ app, page }) => {
  await hosas(app, page, { tips: false });
  await app.play(throwAxis(L, 5, AX.x, 0, 1), 0); await expect.poll(() => step(page), { timeout: 6000 }).toEqual(["Strafe", "steps", 1]);
  await app.play(throwAxis(L, 5, AX.y, 0, -1), 0); await expect.poll(() => step(page), { timeout: 6000 }).toEqual(["Throttle", "steps", 0]);
  await page.keyboard.press("Escape");
  await expect(page.locator("#wizard")).toBeHidden();
  await expect(page.locator("#tour")).not.toHaveClass(/open/);
  await expect(page.locator("#toast")).toContainText("Not set up yet: Throttle, Roll and Pitch / Yaw");
  await expect(page.locator("#home-left")).toHaveText("Not set up yet: Throttle, Roll and Pitch / Yaw.");
  await expect(page.locator("#panel button:visible", { hasText: "Bind Inputs" })).toHaveCount(1);   // one way on
  await page.click("#home-bind");
  await expect(kicker(page)).toContainText("1 of 3 · Throttle");
  for (let i = 0; i < 3; i++) await h.clickAction(page, "Skip for Now");
  await expect(title(page)).toHaveText("Check Your Controls");
  await h.clickAction(page, "Next");
  await page.click("#ships [data-setup=own]");
  await expect(title(page)).toHaveText("You're Set");
  await expect(page.locator("#wiz-left")).toContainText("Not set up yet: Throttle, Roll and Pitch / Yaw");
});

test("In-Game, the editor closed in the middle of setup (Ctrl+Alt+E): it says what is left when it opens again", async ({ app, page }) => {
  await page.addInitScript(() => { window.ipc = { postMessage() {} }; });
  await hosas(app, page, { query: "?ingame&edit" });
  await page.evaluate(() => setEditing(false));   // what the app's hotkey calls
  await expect(page.locator("#wizard")).toBeHidden();
  await page.waitForTimeout(300);
  await page.evaluate(() => { $("#toast").classList.remove("show"); setEditing(true); });
  await expect(page.locator("#toast")).toHaveClass(/show/);
  await expect(page.locator("#toast")).toContainText("Not set up yet: Strafe, Throttle, Roll and Pitch / Yaw");
});

test("Back to Start leaves nothing behind, and the inputs are still picked", async ({ app, page }) => {
  await hosas(app, page);
  await h.clickAction(page, "Back");
  await expect(page.locator("#welcome")).toHaveClass(/open/);
  await expect(page.locator('#welcome-presets [data-input="joystick"]')).toContainText("2 Joysticks");
  expect(await page.evaluate(() => [profile.widgets.length, profile.layouts.list.length, hist.undo ? hist.undo.length : 0, layoutFork])).toEqual([0, 1, 0, false]);
  // Still a first run if the page closes here, however often setup was started and taken back.
  await page.click("#welcome-go"); await h.clickAction(page, "Back"); await app.flushSave();
  expect(await app.storedProfile()).toBe(null);
});

test.describe("from the keyboard", () => {
  // Tab all the way round: the focus never leaves the dialog, and reaches what it should.
  const round = async (page, dialog, n = 24) => {
    const seen = [];
    for (let i = 0; i < n; i++) {
      await page.keyboard.press("Tab");
      seen.push(await page.evaluate(d => { const a = document.activeElement; return a && a.closest(d) ? (a.textContent || a.getAttribute("aria-label") || a.tagName).trim() : "OUTSIDE " + (a && (a.id || a.tagName)); }, dialog));
    }
    expect(seen.filter(s => s.startsWith("OUTSIDE"))).toEqual([]);
    return seen;
  };
  test("the whole of setup by hand, without a mouse", async ({ app, page }) => {
    await app.open({ ...two, storage: { "joi.game": "" } });
    await expect(page.locator("#welcome-binds-go")).toBeFocused();
    expect((await round(page, "#welcome")).join("|")).toContain("Set Up by Hand|Import a Profile|Explore on My Own|Add Devices One by One|Use My Star Citizen Bindings");
    const press = async (sel) => { await page.focus(sel); await page.keyboard.press("Enter"); };
    await press("#welcome-hand-go");
    await expect(page.locator("#welcome-title")).toBeFocused();
    await press('#welcome-games [data-game="space"]');
    await expect(page.locator('#welcome-presets [data-input="joystick"]')).toBeFocused();
    await page.keyboard.press("Tab"); await page.keyboard.press("Tab"); await page.keyboard.press("Enter");   // 1, then 2
    await round(page, "#welcome");
    await press("#welcome-go");
    await expect(title(page)).toBeFocused();   // each screen starts at its heading
    await round(page, "#wizard", 8);
    for (let i = 0; i < 4; i++) { await page.locator("#wiz-body .actions button", { hasText: "Skip for Now" }).focus(); await page.keyboard.press("Enter"); await app.frames(2); }
    await expect(title(page)).toHaveText("Check Your Controls");
    await expect(title(page)).toBeFocused();
    await round(page, "#wizard", 10);
    await press('#wiz-body [data-fork="next"]');
    await expect(page.locator("#ships-search, #ships input").first()).toBeFocused();
    await page.focus("#ships [data-setup=own]"); await page.keyboard.press("Enter");
    await expect(title(page)).toHaveText("You're Set");
    await expect(title(page)).toBeFocused();
    const last = await round(page, "#wizard", 8);
    expect(last).toContain("Take the Tour"); expect(last).toContain("Edit My Layout");
    await page.keyboard.press("Escape");
    await expect(page.locator("#wizard")).toBeHidden();
  });
});

test("Take the Tour starts from You're Set only when asked for", async ({ app, page }) => {
  await hosas(app, page, { tips: false });
  for (let i = 0; i < 4; i++) await h.clickAction(page, "Skip for Now");
  await h.clickAction(page, "Next"); await page.click("#ships [data-setup=own]");
  await expect(page.locator("#tour")).not.toHaveClass(/open/);
  await h.clickAction(page, "Take the Tour");
  await expect(page.locator("#tour")).toHaveClass(/open/);
});

// What Back may undo: this setup, and nothing else.
test("Back is gone once setup was left: Bind Inputs later never takes back what the pilot did since", async ({ app, page }) => {
  await hosas(app, page);
  await page.keyboard.press("Escape");
  await page.evaluate(() => { const id = profile.layouts.active; addPreset("ship-aegis-gladius"); stashActive(); openLayout(id); save(); });
  await page.evaluate(() => startBinding());
  await expect(kicker(page)).toContainText("1 of 4");
  await expect(page.locator("#wiz-body .actions button", { hasText: /^Back$/ })).toHaveCount(0);
  for (let i = 0; i < 4; i++) await h.clickAction(page, "Skip for Now");
  await h.clickAction(page, "Next");
  await page.click("#ships [data-setup=back]");
  await expect(title(page)).toHaveText("Check Your Controls");
  expect(await page.evaluate(() => [!!setupStart, profile.layouts.list.map(e => e.preset)])).toEqual([false, ["hosas", "ship-aegis-gladius"]]);
});

test("the same after leaving at Pick Your Ship, and with Ctrl+Alt+E", async ({ app, page }) => {
  for (const leave of [() => page.keyboard.press("Escape"), () => page.evaluate(() => { setEditing(false); setEditing(true); })]) {
    if (await page.evaluate(() => !!window.__fakeGP).catch(() => false)) await page.evaluate(() => openWelcome()); else await app.open({ ...two, query: "?edit" });
    await app.pickInputs("hosas");
    for (let i = 0; i < 4; i++) await h.clickAction(page, "Skip for Now");
    await h.clickAction(page, "Next"); await expect(page.locator("#ships")).toHaveClass(/open/);
    expect(await page.evaluate(() => !!setupStart)).toBe(true);
    await leave();
    await expect(page.locator("#ships")).not.toHaveClass(/open/);
    expect(await page.evaluate(() => !!setupStart)).toBe(false);
  }
});

test("Back to Start keeps the settings of a pilot who has no widgets yet, and Star Citizen's bindings on another profile", async ({ app, page }) => {
  await page.routeWebSocket(/^ws:\/\/localhost:2943/, () => {});
  await app.open({ ...two, query: "?edit", storage: { "joi.gameBinds": JSON.stringify({ on: true, agreed: true, offered: true }) } });
  await page.evaluate(() => { closeWelcome(); profile.settings.fps = 30; save(); });
  await app.flushSave();
  await page.evaluate(() => openWelcome()); await app.pickInputs("hosas"); await h.clickAction(page, "Back");
  await app.flushSave();
  expect((await app.storedProfile())?.settings.fps).toBe(30);
  await page.evaluate(() => { gameCfg.on = true; closeWelcome(); addPreset("ship-aegis-gladius"); profile.widgets[0].game = "x"; save(); newLayout("Other"); save(); inputSel = newInputSel(); openWelcome(); });
  await app.pickInputs("hosas"); await h.clickAction(page, "Back");
  expect(await page.evaluate(() => [gameCfg.on, profile.layouts.list.length])).toEqual([true, 2]);
});

test("Back from Check Your Controls keeps what was rebound on the list", async ({ app, page }) => {
  await hosas(app, page, { confirm: false });
  for (const [slot, axis, dir] of [[L, AX.x, 1], [L, AX.y, -1], [L, 2, 1], [L, 3, 1], [R, AX.x, 1], [R, AX.y, -1]]) { await app.play(throwAxis(slot, 5, axis, 0, dir), 5); await app.frames(5); }
  await expect(title(page)).toHaveText("Check Your Controls");
  const roll = () => page.evaluate(() => profile.widgets.find(w => w.label === "Roll").axes.a);
  const was = await roll();
  await page.locator("#wiz-review li", { hasText: "Roll" }).getByRole("button").click(); await app.frames(4);
  await app.play(throwAxis(L, 5, 5, 0, 1), 5); await app.frames(5);
  await expect(title(page)).toHaveText("Check Your Controls");
  expect(was).not.toBe(5); expect(await roll()).toBe(5);
  await h.clickAction(page, "Back");
  expect(await step(page)).toEqual(["Pitch / Yaw", "steps", 1]);
  expect(await roll()).toBe(5);
});

test("dragging inside the Ships window never selects the widgets behind it", async ({ app, page }) => {
  await app.open({ ...two, query: "?edit" });
  await page.evaluate(() => { closeWelcome(); addPreset("ship-aegis-gladius"); setSelection([]); openShips(); });
  const b = await page.locator("#ships .dialog").boundingBox();
  await page.mouse.move(b.x + 20, b.y + 120); await page.mouse.down(); await page.mouse.move(b.x + b.width - 20, b.y + b.height + 40, { steps: 4 });
  expect(await page.evaluate(() => !!marquee)).toBe(false);
  await page.mouse.up();
  expect(await page.evaluate(() => selected.size)).toBe(0);
});
