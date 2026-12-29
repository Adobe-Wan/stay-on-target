// OBS keeps one browser storage for every local page, so a new copy of Stay On Target opens what an older copy saved.
// AdobeWan opened the new build in OBS and found the old settings with no word about why. Now the first editor
// session of a new version over a saved layout says so once and offers a fresh start; nothing is deleted.
const { test, expect } = require("./fixtures/app");

const layout = { ver: 3, savedAt: 1, settings: {}, widgets: [{ id: "s1", type: "stick", x: 400, y: 300, label: "Old Stick", axes: {}, inv: {} }] };

test("a layout saved by an earlier copy: told once, Keep My Layout keeps it", async ({ app, page }) => {
  await app.open({ profile: layout, query: "?edit", storage: { "joi.seenVersion": "1.14.0", "joi.seenBuild": "" } });
  await expect(page.locator("#confirm")).toHaveClass(/open/);
  await expect(page.locator("#confirm-title")).toHaveText("Stay On Target Was Updated");
  await expect(page.locator("#confirm-body")).toContainText("profiles are saved in this browser, not in the file");
  await expect(page.locator("#confirm [data-confirm=no]")).toHaveText("Keep My Layout");
  await page.click("#confirm [data-confirm=no]");
  await expect(page.locator("#confirm")).not.toHaveClass(/open/);
  expect(await page.evaluate(() => profile.widgets.map(w => w.label))).toEqual(["Old Stick"]);
  await app.reload("?edit");
  await page.waitForTimeout(200);
  await expect(page.locator("#confirm")).not.toHaveClass(/open/);   // once per build
});

test("Start Fresh opens the welcome for a new profile and keeps the old one in Profiles", async ({ app, page }) => {
  await app.open({ profile: layout, query: "?edit", storage: { "joi.seenVersion": "1.14.0", "joi.seenBuild": "" } });
  await page.click("#confirm [data-confirm=yes]");
  await expect(page.locator("#welcome")).toHaveClass(/open/);
  await app.pickInputs({ keyboard: true, mouse: true });
  const names = await page.evaluate(() => profile.layouts.list.length);
  expect(names).toBe(2);
});

// AdobeWan, 2026-12-28: "When I clicked 'Start Fresh' the Esperia branding persisted, like it's not a true reset". Setup
// opened over the old profile, so the editor kept the ship's accent, and the new setup copied its colors and bindings.
test("Start Fresh drops the ship before it: its accent, colors, cockpit picture, look and bindings, and Undo brings the profile back", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  await page.evaluate(() => { closeWelcome(); addPreset("ship-esperia-talon", { look: "proj" }); closeWizard(); choseLook("proj");
    const s = profile.widgets.find(w => w.type === "stick"); Object.assign(s, { match: "Old Stick", nth: 0, axes: { x: 0, y: 1 } }); saveStep(); });
  await app.flushSave();
  await page.waitForFunction(() => String(localStorage.getItem(REF_KEY)).includes("Esperia Talon"));
  const accent = () => page.evaluate(() => [document.documentElement.dataset.vgTheme || "", getComputedStyle(document.documentElement).getPropertyValue("--vg-accent-default").trim()]);
  const ship = await accent(), old = (await app.profile()).widgets;
  expect(ship[0]).toBe("esperia");
  await page.evaluate(() => localStorage.setItem("joi.seenBuild", "000000"));
  await app.reload("?edit");
  await page.click("#confirm [data-confirm=yes]");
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

test("Start Fresh keeps the pilot's own cockpit capture", async ({ app, page }) => {
  const shot = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  await app.open({ profile: layout, query: "?edit", storage: { "joi.seenBuild": "" } });
  await page.evaluate(s => { refImage = s; localStorage.setItem(REF_KEY, s); }, shot);
  await page.click("#confirm [data-confirm=yes]");
  expect(await page.evaluate(() => [refImage, localStorage.getItem(REF_KEY)])).toEqual([shot, shot]);
});

test("Start Fresh with no room for another profile changes nothing and says why", async ({ app, page }) => {
  await app.open({ profile: layout, query: "?edit" });
  const max = await page.evaluate(() => {
    while (profile.layouts.list.length < LAYOUTS_MAX) newLayout("P");
    stashActive(); openLayout(profile.layouts.list.find(e => (e.widgets || []).length).id); saveStep();
    return LAYOUTS_MAX;
  });
  await app.flushSave();
  await page.evaluate(() => localStorage.setItem("joi.seenBuild", "000000"));
  await app.reload("?edit");
  await page.click("#confirm [data-confirm=yes]");
  expect(await app.toast()).toContain("Delete one to make room");
  expect(await page.evaluate(() => [profile.widgets.length, profile.layouts.list.length])).toEqual([1, max]);
});

// Beta 3 kept Beta 2's version number, so it never asked (AdobeWan's test 3). The notice goes by the build id, which
// is a fingerprint of the file itself: same version, different file, still asks.
test("a new build with the same version number still asks", async ({ app, page }) => {
  const version = await (async () => { await app.open({ profile: layout, query: "?edit", storage: { "joi.seenBuild": "000000" } }); return page.evaluate(() => JOI_VERSION); })();
  expect(await page.evaluate(() => localStorage.getItem("joi.seenVersion"))).toBe(version);
  await expect(page.locator("#confirm-title")).toHaveText("Stay On Target Was Updated");
  await expect(page.locator("#confirm-body")).toContainText(await page.evaluate(() => "build " + JOI_BUILD));
  expect(await page.evaluate(() => /^[0-9a-f]{6}$/.test(JOI_BUILD) && document.querySelector("[data-build]").textContent.includes(JOI_BUILD))).toBe(true);
});

test("a first run or the same build says nothing", async ({ app, page }) => {
  await app.open({ query: "?edit", storage: { "joi.seenBuild": "" } });
  await page.waitForTimeout(200);
  await expect(page.locator("#confirm")).not.toHaveClass(/open/);
});
