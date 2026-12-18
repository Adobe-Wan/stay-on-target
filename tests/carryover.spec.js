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
