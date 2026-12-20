// AdobeWan, 2026-12-18: "After you map your inputs, it should ask you if you want to start laying them out, or start
// the visual layout from a ship layout. We'll need layouts for things like mouse and keyboard to more smoothly support
// this." The first setup ends on a choice; Start From a Ship Layout moves the pilot's own bound widgets into the ship's
// layout, in its colors, without binding anything again.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");
test.use({ viewport: { width: 1920, height: 1080 } });
const empty = () => ({ ver: 3, savedAt: 1, settings: {}, widgets: [] });
const VID = h.DEV.virpil().id;

async function setUp(page, preset) {
  await page.evaluate(p => { closeWelcome(); tipsSeen.tour = true; addPreset(p); }, preset);
}
async function bindAll(page) {
  // What Bind Inputs would leave: every device widget bound on the stick, one axis each.
  await page.evaluate(vid => {
    let i = 0;
    for (const w of profile.widgets) if (isUnbound(w) && !w.key) {
      w.match = vid; w.nth = 0;
      w.axes = w.type === "stick" ? { x: i++, y: i++ } : w.type === "throttle" ? { t: i++ } : { a: i++ };
    }
    closeWizard(); layoutFork = true; save(); rebuildAll(); queueDone();
  }, VID);
}

test("HOSAS: the review's Next asks how to lay out; a ship layout takes the four widgets with their bindings", async ({ app, page }) => {
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await setUp(page, "hosas");
  await bindAll(page);
  await expect(page.locator("#wiz-review")).toBeVisible();
  // Two-step first setup (AdobeWan, 2026-12-20): Check Your Bindings ends step 1 with Next; step 2 is Look and Feel.
  await expect(page.locator("#wiz-body .kicker")).toHaveText("Step 1 of 2 \u00b7 Bind Your Inputs");
  await expect(page.locator("#wizard .actions button")).toHaveText(["Next"]);
  const before = await page.evaluate(() => Object.fromEntries(Object.entries(lookRoles(profile.widgets)).map(([k, w]) => [k, w && JSON.stringify([w.match, w.axes])])));
  await page.click('#wizard [data-fork="next"]');
  await expect(page.locator("#wiz-title")).toHaveText("How Should Your Overlay Look?");
  await expect(page.locator("#wiz-body [data-look] b")).toHaveText(["Let Telemetry Pick My Ship", "Choose My Ship", "Arrange My Own"]);
  await page.click('#wiz-body [data-look="ship"]');
  await expect(page.locator("#ships")).toHaveClass(/open/);
  await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]');
  await page.keyboard.press("e");
  await expect(page.locator("#ships-title")).toHaveText("Choose a Look for the Gladius");
  await expect(page.locator("#ships [data-ships=next]")).toContainText("Place Layout");   // no Place step: it is this profile
  await page.keyboard.press("e");
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  const got = await page.evaluate(() => ({ n: profile.widgets.length, layouts: profile.layouts.list.length, look: activeLayout().look, preset: activeLayout().preset, unbound: profile.widgets.filter(isUnbound).length,
    roles: Object.fromEntries(Object.entries(lookRoles(profile.widgets)).map(([k, w]) => [k, w && JSON.stringify([w.match, w.axes])])) }));
  // The THR bar keeps the throttle axis under its own key.
  expect(got).toEqual({ n: 4, layouts: 1, look: "panel", preset: "ship-aegis-gladius", unbound: 0, roles: { ...before, thr: got.roles.thr } });
  expect(JSON.parse(got.roles.thr)[0]).toBe(VID);
});

test("WASD + mouse: the mouse flies the ship layout's Pitch / Yaw spot, the keys take the strafe side, nothing to bind", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await setUp(page, "wasd-mouse");
  await expect(page.locator("#wiz-review")).toBeVisible();
  await page.click('#wizard [data-fork="next"]');
  await page.click('#wiz-body [data-look="ship"]');
  await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]');
  await page.click("#ships [data-ships=next]");
  await page.click("#ships [data-ships=next]");
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  const got = await page.evaluate(() => {
    const ws = profile.widgets, m = ws.find(w => w.mouse), keys = ws.filter(w => w.key), mb = boxOf(m), kb = unionBox(keys);
    const overlap = ws.some((a, i) => ws.some((b, j) => j > i && (() => { const p = boxOf(a), q = boxOf(b); return p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h; })()));
    return { mouseIsFlight: lookRoles(ws).flight === m, styled: m.frame !== undefined || m.holo !== undefined, keys: keys.length, unbound: ws.filter(isUnbound).length, overlap, keysLeft: kb.x + kb.w <= mb.x, theme: profile.settings.theme };
  });
  expect(got).toEqual({ mouseIsFlight: true, styled: true, keys: 10, unbound: 0, overlap: false, keysLeft: true, theme: "aegis" });
});

test("Arrange My Own leaves the widgets where setup put them, to lay out by hand", async ({ app, page }) => {
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await setUp(page, "hotas");
  await bindAll(page);
  const at = () => page.evaluate(() => profile.widgets.map(w => [w.id, w.x, w.y]));
  const was = await at();
  await page.click('#wizard [data-fork="next"]');
  await page.click('#wiz-body [data-look="own"]');
  await expect(page.locator("#wizard")).toBeHidden();
  expect(await at()).toEqual(was);
  expect(await page.evaluate(() => [layoutFork, activeLayout().preset])).toEqual([false, "hotas"]);
});

test("a later Bind Inputs or a ship layout does not ask again", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); tipsSeen.tour = true; addPreset("ship-aegis-gladius"); });
  expect(await page.evaluate(() => layoutFork)).toBe(false);
  await expect(page.locator("#wizard")).toBeHidden();
});

test("a later Check Your Bindings has only Done, and no step labels", async ({ app, page }) => {
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await setUp(page, "hotas");
  await bindAll(page);
  await page.click('#wizard [data-fork="next"]');
  await page.click('#wiz-body [data-look="own"]');
  await page.evaluate(() => openReview());
  await expect(page.locator("#wiz-fork")).toHaveCount(0);
  await expect(page.locator("#wizard .actions button")).toHaveText(["Done"]);
});
