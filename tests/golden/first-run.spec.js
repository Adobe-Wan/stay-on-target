// The first minute: a pilot opens the file with nothing saved.
const { test, expect, gp } = require("./support/golden");
const path = require("path");

test.describe("first run", () => {
  // Expectation changed in PR 48 at AdobeWan's request (2026-12-15): the welcome asks "Select the flight inputs that
  // you use" (Joystick, Throttle, Pedals, Keyboard, Mouse, Controller) instead of listing named setups. v1.14.0
  // offered WASD + Mouse, HOSAS, HOTAS, HOSAM and Directional Inputs as tiles here.
  test("the editor opens on a welcome that offers the flight inputs to pick and three other ways in", async ({ g, page }) => {
    await g.open();
    const welcome = page.locator("#welcome");
    await expect(welcome).toBeVisible();
    await g.pickGame();   // since Beta4 the welcome asks the kind of game first (AdobeWan, 2026-12-15); the pilot answers Space Sim
    for (const name of ["Joystick", "Throttle", "Pedals", "Keyboard", "Mouse", "Controller"])
      await expect(welcome.locator("#welcome-presets button", { hasText: name }).first(), `the ${name} input`).toBeVisible();
    await expect(welcome.getByRole("button", { name: "Set Up These Inputs" })).toBeVisible();
    for (const name of ["Import a Profile", "Explore on My Own", "Add Devices One by One"])
      await expect(welcome.getByRole("button", { name }), name).toBeVisible();
  });

  test("every button on the welcome is in Title Case", async ({ g, page }) => {
    await g.open();
    const names = await page.evaluate(() => [...document.querySelectorAll("#welcome button")].filter(b => b.offsetParent !== null)
      .map(b => b.textContent.trim()).filter(t => t && t.split(/\s+/).length <= 6));   // plain buttons, not the tiles with a description
    const small = new Set(["a", "an", "and", "the", "to", "of", "on", "by", "for", "or", "in", "my"]);
    const bad = names.filter(n => n.split(/\s+/).some((w, i) => /^[a-z]/.test(w) && !(i > 0 && small.has(w))));
    expect(bad, "buttons not in Title Case").toEqual([]);
  });

  test("Explore on My Own closes the welcome and leaves an empty editor with + Add", async ({ g, page }) => {
    await g.open();
    await g.explore();
    await expect(page.locator("#welcome")).toBeHidden();
    expect(await g.widgets()).toEqual([]);
    await expect(page.locator("#toolbar button", { hasText: "+ Add" })).toBeVisible();
  });

  test("Add Devices One by One asks what you are adding, with every device type", async ({ g, page }) => {
    await g.open();
    await page.locator("#welcome").getByRole("button", { name: "Add Devices One by One" }).click();
    await expect(page.locator("#wiz-title")).toHaveText("What Are You Adding?");
    for (const type of ["Stick", "Pedals", "Button/Key", "Throttle", "Single Axis", "Label"])
      await expect(page.locator("#wiz-body button", { hasText: type }).first(), type).toBeVisible();
  });

  test("picking a setup puts its widgets on screen and starts binding at once", async ({ g, page }) => {
    await g.open({ devices: [gp.DEV.virpil(), gp.DEV.virpil()] });
    await g.pickSetup("HOSAS");
    const labels = await g.labels();
    expect(labels).toEqual(expect.arrayContaining(["Strafe", "Roll", "Pitch / Yaw"]));
    await expect(page.locator("#wiz-body .kicker")).toContainText(/Bind Inputs/i);
    for (const l of labels) expect((await g.see(l)).visible, l + " is on screen").toBe(true);
  });

  test("Import a Profile on the welcome loads a pilot's file", async ({ g, page }) => {
    await g.open();
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator("#welcome").getByRole("button", { name: "Import a Profile" }).click()]);
    await chooser.setFiles(path.join(__dirname, "data", "pilot-profile.json"));
    await expect.poll(() => g.labels()).toEqual(["Strafe", "Pitch / Yaw", "Pedals", "Boost"]);
    await expect(page.locator("#welcome")).toBeHidden();
  });

  test("as an OBS source with nothing saved, the welcome opens by itself, so setup can start in OBS's Interact window", async ({ g, page }) => {
    await g.open({ edit: false, obs: true });
    await expect(page.locator("#welcome")).toBeVisible();
    await g.pickGame();
    await expect(page.locator("#welcome button", { hasText: "HOSAS" }).first()).toBeVisible();
  });
});
