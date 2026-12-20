// Every window sits in the middle of the screen, whichever one opens next (AdobeWan, 2026-12-17: "When moving through
// the menus, the windows should be centered to the UI. It looks like it centers the first one, but then the others
// are offset."). Opens several in a row, the bind dialog for a widget among them, and measures each.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

for (const vp of [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }]) test.describe(`${vp.width} x ${vp.height}`, () => {
  test.use({ viewport: vp });
  test("welcome, Ships, Help, Capture, the bind dialog and a confirm all open in the middle", async ({ app, page }) => {
    await app.open({ query: "?edit", devices: [h.DEV.virpil()] });
    const centre = async (sel, name) => {
      const box = page.locator(sel).first(); await expect(box, name).toBeVisible();
      const r = await box.boundingBox();
      expect(Math.abs(r.x + r.width / 2 - vp.width / 2), name + " across").toBeLessThanOrEqual(2);
      expect(Math.abs(r.y + r.height / 2 - vp.height / 2), name + " down").toBeLessThanOrEqual(2);
    };
    await centre("#welcome .dialog", "welcome");
    await page.evaluate(() => { closeWelcome(); openShips(); });
    await centre("#ships .dialog", "Ships");
    await page.evaluate(() => closeShips());
    await page.evaluate(() => openHelp());
    await centre("#help .dialog", "Help");
    await page.keyboard.press("Escape");
    await page.click("#capture-btn");
    await centre("#obs-dlg .dialog", "Capture Cockpit");
    await page.keyboard.press("Escape");
    // Bind Inputs: the dialog that binds each widget in turn.
    await app.pickInputs("adobewan-minimalist");
    await centre("#wiz-body", "bind dialog, first widget");
    await h.clickAction(page, "Skip for Now");
    await expect(page.locator("#wiz-body .kicker")).toContainText("2 of 4");
    await centre("#wiz-body", "bind dialog, second widget");
    await page.evaluate(() => closeWizard());
    await page.evaluate(() => { confirmDialog({ title: "Test", body: "Centered?", ok: "OK" }); });
    await centre("#confirm .dialog", "confirm");
  });
});
