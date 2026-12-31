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
  expect(await news(page)).toEqual({ switches: ["Speed Wall Indicators", "Status Overlays", "Boost Glow", "Quantum Travel"], rest: ["Resize a Whole Group", "Quantum Travel Lifts Low Widgets", "Early Warning in Four Ships", "Gamepad Triggers", "Lighter Drawing", "Hull and Shield Like the Game's HUD", "Easier Head Tracking", "Game Screen", "Edit Hull and Shield Like a Widget", "Edit Mode Keys", "Auto Layout for Groups", "Backgrounds for Groups", "Hide Behind the mobiGlas", "Separate Hull and Shield", "Hull and Shield Around Your Crosshair", "Hull and Shield in Layers", "Field of View", "Match In-Game Saturation", "Let Telemetry Pick My Ship", "Experimental Features", "Check for Updates", "Keys Only in the Game", "Mouse"] });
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
  await expect(page.locator("#welcome")).toBeVisible();   // Start Over: an empty profile and a new setup, and this layout is in Profiles
  expect(await page.evaluate(() => [profile.widgets.length, profile.layouts.list.length, profile.layouts.list[0].widgets.map(w => w.label)])).toEqual([0, 2, ["Old Stick"]]);
});

// Compared by build id: test builds of one version are different builds (AdobeWan's test 3 of Beta 3).
test("it lists only what the pilot's version didn't have, and no switch they already used", async ({ app, page }) => {
  await app.open({ profile: layout({ speedWall: true, boostGlow: false }), query: "?edit", storage: from("3.2.0") });
  await expect(page.locator("#news-ver")).toContainText(await page.evaluate(() => "build " + JOI_BUILD));
  expect(await news(page)).toEqual({ switches: ["Status Overlays"], rest: ["Resize a Whole Group", "Quantum Travel Lifts Low Widgets", "Early Warning in Four Ships", "Gamepad Triggers", "Lighter Drawing", "Hull and Shield Like the Game's HUD", "Easier Head Tracking", "Game Screen", "Edit Hull and Shield Like a Widget", "Edit Mode Keys", "Auto Layout for Groups", "Backgrounds for Groups", "Hide Behind the mobiGlas", "Separate Hull and Shield", "Hull and Shield Around Your Crosshair", "Hull and Shield in Layers", "Field of View", "Match In-Game Saturation", "Let Telemetry Pick My Ship", "Experimental Features", "Check for Updates"] });
  await page.keyboard.press("Escape");
  await expect(page.locator("#news")).toBeHidden();
  await page.evaluate(() => { profile.settings.hullShield = false; openNews("99.0.0"); });
  await expect(page.locator("#news-mid")).toContainText("nothing new to turn on");
});

// AdobeWan, 2026-12-28: "When I clicked 'Start Fresh' the Esperia branding persisted, like it's not a true reset". Setup
// opened over the old profile, so the editor kept the ship's accent, and the new setup copied its colors and bindings.
// Start Fresh is Start Over in What's New now, for a layout that isn't from Ship Layouts (no preset).
test("Start Over drops the ship before it: its accent, colors, cockpit picture, look and bindings, and Undo brings the profile back", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  await page.evaluate(() => { closeWelcome(); addPreset("ship-esperia-talon", { look: "proj" }); closeWizard(); choseLook("proj");
    const s = profile.widgets.find(w => w.type === "stick"); Object.assign(s, { match: "Old Stick", nth: 0, axes: { x: 0, y: 1 } }); delete activeLayout().preset; saveStep(); });
  await app.flushSave();
  await page.waitForFunction(() => String(localStorage.getItem(REF_KEY)).includes("Esperia Talon"));
  const accent = () => page.evaluate(() => [document.documentElement.dataset.vgTheme || "", getComputedStyle(document.documentElement).getPropertyValue("--vg-accent-default").trim()]);
  const ship = await accent(), old = (await app.profile()).widgets;
  expect(ship[0]).toBe("esperia");
  await page.evaluate(() => localStorage.setItem("joi.seenBuild", "000000"));
  await app.reload("?edit");
  await page.click("#news [data-news=over]");
  await expect(page.locator("#welcome")).toHaveClass(/open/);
  const now = await accent(); expect(now[0]).toBe(""); expect(now[1]).not.toBe(ship[1]);
  await page.waitForFunction(() => refImage === SAMPLE_DIR + "16by9.jpg");
  expect(await page.evaluate(() => localStorage.getItem(REF_KEY))).toBeNull();
  await app.pickInputs("hosas");
  const got = await page.evaluate(() => ({ theme: profile.settings.theme, accent: profile.settings.accent, std: DEFAULT_SETTINGS.accent, look: profile.layouts.look,
    themes: [...new Set(profile.widgets.map(w => w.theme || "default"))], bound: profile.widgets.filter(w => w.match).length, names: profile.layouts.list.map(e => e.name) }));
  expect(got).toMatchObject({ theme: "default", accent: got.std, themes: ["default"], bound: 0, names: ["Esperia Talon", "HOSAS"] });
  expect(got.look).toBeUndefined();
  await page.evaluate(() => { closeWizard(); undo(); undo(); });
  expect(await page.evaluate(() => activeLayout().name)).toBe("Esperia Talon"); expect((await app.profile()).widgets).toEqual(old);
});

test("Start Over keeps the pilot's own cockpit capture", async ({ app, page }) => {
  const shot = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  await app.open({ profile: layout(), query: "?edit", storage: { "joi.seenBuild": "" } });
  await page.evaluate(s => { refImage = s; localStorage.setItem(REF_KEY, s); }, shot);
  await page.click("#news [data-news=over]");
  expect(await page.evaluate(() => [refImage, localStorage.getItem(REF_KEY)])).toEqual([shot, shot]);
});

test("Start Over with no room for another profile is off and says why", async ({ app, page }) => {
  await app.open({ profile: layout(), query: "?edit" });
  const max = await page.evaluate(() => {
    while (profile.layouts.list.length < LAYOUTS_MAX) newLayout("P");
    stashActive(); openLayout(profile.layouts.list.find(e => (e.widgets || []).length).id); saveStep();
    return LAYOUTS_MAX;
  });
  await app.flushSave();
  await page.evaluate(() => localStorage.setItem("joi.seenBuild", "000000"));
  await app.reload("?edit");
  await expect(page.locator("#news [data-news=over]")).toBeDisabled();
  await expect(page.locator("#news-layout")).toContainText("delete a profile first");
  expect(await page.evaluate(() => [profile.widgets.length, profile.layouts.list.length])).toEqual([1, max]);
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

// AdobeWan, 2026-12-30: "there should be a third button when you login, reset my layout, reset everything, keep my layout".
for (const [name, ship] of [["a ship layout", true], ["a layout of your own", false]])
  test(`Reset Everything with ${name}: Cancel comes back to What's New, yes removes it all and opens setup`, async ({ app, page }) => {
    await app.open({ profile: layout(), query: "?edit", storage: { "joi.seenBuild": "" } });
    await page.evaluate(ship => {
      closeNews(); if (ship) { addPreset("ship-aegis-gladius"); closeWizard(); }
      while (profile.layouts.list.length < LAYOUTS_MAX) profile.layouts.list.push({ id: uid(), name: "P" + profile.layouts.list.length, settings: {}, widgets: [] });
      Object.assign(linkCfg, { on: true }); saveLink(); saveStep(); localStorage.setItem("joi.seenBuild", "000000");
    }, ship);
    await app.flushSave();
    await app.reload("?edit");
    await expect(page.locator("#news .btns button")).toHaveText([ship ? "Reset My Layout" : "Start Over", "Reset Everything", "Keep My Layout"]);
    const before = await app.profile();
    await page.click("#news [data-news=all]");   // works with every profile slot used
    await expect(page.locator("#confirm-title")).toHaveText("Reset Everything?");
    await page.click("#confirm [data-confirm=no]");   // a real click: the question is over What's New, not under it
    await expect(page.locator("#news")).toBeVisible();
    await expect(page.locator("#news [data-news=all]")).toBeFocused();
    expect(await app.profile()).toEqual(before);
    await page.click("#news [data-news=all]");
    await page.click("#confirm [data-confirm=yes]");
    await expect(page.locator("#news")).toBeHidden();
    await expect(page.locator("#welcome")).toBeVisible();
    expect(await page.evaluate(() => [profile.widgets.length, profile.layouts.list.length, linkCfg.on])).toEqual([0, 1, false]);
    await app.flushSave();
    await app.reload("?edit");
    await page.waitForTimeout(200);
    await expect(page.locator("#news")).toBeHidden();   // nothing comes back, and it isn't asked again
    expect(await page.evaluate(() => [profile.widgets.length, profile.layouts.list.length])).toEqual([0, 1]);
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
