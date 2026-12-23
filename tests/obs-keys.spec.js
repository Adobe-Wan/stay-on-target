// Keys pressed in OBS's Interact window (AdobeWan, 2026-12-23: "in OBS Browser, pressing WASD didn't do anything on this
// screen"). On Windows, OBS passes a key's virtual-key code without its scan code, so KeyboardEvent.code is empty.
// These tests send the same kind of event through Chromium's input pipeline. Real OBS is NOT verified here.
const { test, expect } = require("./fixtures/app");

const isOn = (page, id) => page.evaluate(id => runtime[id].root.classList.contains("on"), id);
// An OBS key: a key code and a character, no code.
async function obsKeys(page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, vk, key) => cdp.send("Input.dispatchKeyEvent", { type, windowsVirtualKeyCode: vk, key });
  return { down: (vk, key) => send("rawKeyDown", vk, key), up: (vk, key) => send("keyUp", vk, key) };
}
async function openPressStep(app, page) {
  await page.addInitScript(() => { window.obsstudio = { pluginVersion: "2.26.0" }; });
  await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [] }, query: "?edit" });
  await page.evaluate(() => { closeWelcome(); startButtonWizard(); });
  await expect(page.locator("#wiz-title")).toHaveText("Press the Button or Key You Want to Show");
}

for (const [vk, key, code] of [[87, "w", "KeyW"], [65, "a", "KeyA"], [83, "s", "KeyS"], [68, "d", "KeyD"], [32, " ", "Space"], [17, "Control", "ControlLeft"]])
  test(`OBS Interact: pressing ${code} on the Press step binds it, and the keycap lights`, async ({ app, page }) => {
    await openPressStep(app, page);
    await page.evaluate(() => window.addEventListener("keydown", e => { window.__proto = Object.getOwnPropertyDescriptor(KeyboardEvent.prototype, "code").get.call(e); }, true));
    const obs = await obsKeys(page);
    await obs.down(vk, key); await obs.up(vk, key);
    expect(await page.evaluate(() => window.__proto), "the event really came without a code, as in OBS").toBe("");
    await expect.poll(() => page.evaluate(() => wiz && wiz.key)).toBe(code);
    await page.evaluate(() => { wizFinish(); closeWizard(); });
    const id = await page.evaluate(() => profile.widgets[0].id);
    expect(await page.evaluate(() => profile.widgets[0].key)).toBe(code);
    await obs.down(vk, key);
    await expect.poll(() => isOn(page, id)).toBe(true);
    await obs.up(vk, key);
    await expect.poll(() => isOn(page, id)).toBe(false);
  });

test("OBS Interact: Add W, A, S and D Keys adds four keycaps and each lights with its own key", async ({ app, page }) => {
  await openPressStep(app, page);
  await page.getByRole("button", { name: "Add W, A, S and D Keys" }).click();
  expect(await page.evaluate(() => profile.widgets.map(w => w.key))).toEqual(["KeyW", "KeyA", "KeyS", "KeyD"]);
  const obs = await obsKeys(page);
  const lit = () => page.evaluate(() => profile.widgets.filter(w => runtime[w.id].root.classList.contains("on")).map(w => w.label));
  for (const [vk, L] of [[87, "W"], [65, "A"], [83, "S"], [68, "D"]]) {
    await obs.down(vk, L.toLowerCase()); await expect.poll(lit).toEqual([L]);
    await obs.up(vk, L.toLowerCase()); await expect.poll(lit).toEqual([]);
  }
});

test("a browser that does send the code keeps it: right Ctrl stays right", async ({ app, page }) => {
  await openPressStep(app, page);
  await page.keyboard.press("ControlRight");
  await expect.poll(() => page.evaluate(() => wiz && wiz.key)).toBe("ControlRight");
});
