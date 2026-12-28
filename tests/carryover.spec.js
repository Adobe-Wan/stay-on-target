// OBS keeps one browser storage for every local page, so a new copy of Stay On Target opens what an older copy saved.
// The first time a new build opens the editor over a saved layout, What's New says so once, calls out what the pilot's
// version didn't have, and asks about the layout. AdobeWan, 2026-12-28: "they'll be asked if they want to reset their
// layouts or keep them. If we add new overlays or options, we should call them out when a user updates."
const { test, expect } = require("./fixtures/app");

const layout = (settings = {}) => ({ ver: 3, savedAt: 1, settings, widgets: [{ id: "s1", type: "stick", x: 400, y: 300, label: "Old Stick", axes: {}, inv: {} }] });
const from = version => ({ "joi.seenVersion": version, "joi.seenBuild": "000000" });
const news = page => page.evaluate(() => ({ switches: [...document.querySelectorAll("#news .boost-row b")].map(b => b.textContent), rest: [...document.querySelectorAll("#news dt")].map(b => b.textContent) }));

test("after an update: What's New opens once, its switches work, and Keep My Layout changes nothing else", async ({ app, page }) => {
  await app.open({ profile: layout(), query: "?edit", storage: from("1.14.0") });
  await expect(page.locator("#news")).toBeVisible();
  await expect(page.locator("#news-ver")).toContainText("You had 1.14.0.");
  expect(await news(page)).toEqual({ switches: ["Speed Wall Indicators", "Status Overlays", "Boost Glow", "Quantum Travel"], rest: ["Check for Updates", "Keys Only in the Game", "Mouse"] });
  for (const g of ["Speed Wall Indicators", "Status Overlays", "Boost Glow"]) await expect(page.locator(`#news [aria-label="${g}"] [data-v=off]`)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#news [data-news=reset]")).toHaveCount(0);   // no ship layout, so no standard one to go back to
  await expect(page.locator("#news [data-news=over]")).toHaveText("Start Over");
  await page.click('#news [aria-label="Speed Wall Indicators"] [data-v=on]');
  await page.click("#news [data-news=keep]");
  await expect(page.locator("#news")).toBeHidden();
  expect(await page.evaluate(() => [profile.widgets.map(w => [w.label, w.x, w.y]), profile.settings.speedWall, profile.settings.boostGlow])).toEqual([[["Old Stick", 400, 300]], true, undefined]);
  await app.reload("?edit");
  await page.waitForTimeout(200);
  await expect(page.locator("#news")).toBeHidden();   // once per build
  await page.evaluate(() => openNews("3.2.0"));
  await page.click("#news [data-news=over]");
  await expect(page.locator("#welcome")).toBeVisible();   // Start Over: a new setup, and this layout stays where it was
  expect(await page.evaluate(() => profile.widgets.map(w => w.label))).toEqual(["Old Stick"]);
});

// Compared by build id: test builds of one version are different builds (AdobeWan's test 3 of Beta 3).
test("it lists only what the pilot's version didn't have, and no switch they already used", async ({ app, page }) => {
  await app.open({ profile: layout({ speedWall: true, boostGlow: false }), query: "?edit", storage: from("3.2.0") });
  await expect(page.locator("#news-ver")).toContainText(await page.evaluate(() => "build " + JOI_BUILD));
  expect(await news(page)).toEqual({ switches: ["Status Overlays"], rest: ["Check for Updates"] });
  await page.keyboard.press("Escape");
  await expect(page.locator("#news")).toBeHidden();
  await page.evaluate(() => { profile.settings.hullShield = false; openNews("99.0.0"); });
  await expect(page.locator("#news-mid")).toContainText("nothing new to turn on");
});

test("Reset My Layout puts the ship layout back, keeps the bindings and extra widgets, and leaves the old one in Profiles", async ({ app, page }) => {
  await app.open({ query: "?edit", profile: layout() });
  const spots = () => page.evaluate(() => { const r = lookRoles(profile.widgets); return ["strafe", "flight", "thr"].map(k => r[k] && [r[k].x, r[k].y, r[k].size, r[k].accent, r[k].match, r[k].axes]); });
  await page.evaluate(() => {
    profile.widgets = []; addPreset("ship-aegis-gladius");
    const r = lookRoles(profile.widgets), bind = (w, match, axes) => { w.match = match; w.axes = axes; };
    bind(r.strafe, "Left Stick", { x: 0, y: 1 }); bind(r.flight, "Right Stick", { x: 0, y: 1 }); bind(r.thr, "Left Stick", { a: 2 });
    placeShip(shipOf(activeLayout()), "panel", "mine");
    profile.widgets.push({ ...newWidgetBase(), id: "k1", type: "label", label: "My Words", x: 40, y: 40 }); rebuildAll(); saveStep();
  });
  const standard = await spots();
  await page.evaluate(() => {
    const r = lookRoles(profile.widgets); r.strafe.x = 100; r.flight.y = 200; r.flight.accent = "#ff0000"; r.thr.size = 1.5; rebuildAll(); saveStep();
    localStorage.setItem("joi.seenBuild", "000000");
  });
  const moved = await spots(), count = await page.evaluate(() => profile.widgets.length); expect(moved).not.toEqual(standard);
  await app.reload("?edit");
  await expect(page.locator("#news-layout")).toContainText("Aegis Gladius");
  await page.click("#news [data-news=reset]");
  await expect(page.locator("#news")).toBeHidden();
  expect(await spots()).toEqual(standard);
  expect(await page.evaluate(() => [profile.widgets.length, profile.widgets.some(w => w.label === "My Words")])).toEqual([count, true]);
  expect(await page.evaluate(() => profile.layouts.list.map(e => e.name))).toEqual(["Aegis Gladius", "Aegis Gladius Before Reset"]);
  await page.evaluate(() => switchLayout(profile.layouts.list[1].id));
  expect(await spots()).toEqual(moved);
});

test("a first run says nothing, and with every profile slot used Reset My Layout says why it can't", async ({ app, page }) => {
  await app.open({ query: "?edit", storage: { "joi.seenBuild": "" } });
  await page.waitForTimeout(200);
  await expect(page.locator("#news")).toBeHidden();
  await page.evaluate(() => {
    closeWelcome(); addPreset("ship-aegis-gladius");
    while (profile.layouts.list.length < LAYOUTS_MAX) profile.layouts.list.push({ id: uid(), name: "P" + profile.layouts.list.length, settings: {}, widgets: [] });
    openNews("3.2.0");
  });
  await expect(page.locator("#news [data-news=reset]")).toBeDisabled();
  await expect(page.locator("#news-layout")).toContainText("delete a profile first");
});
