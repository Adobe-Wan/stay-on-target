// The beta build: the version shows in the welcome and Help, matches what the Release workflow checks, and
// Help > Send Feedback opens the Beta feedback form with the version filled in (in OBS, a link to copy instead).
const fs = require("fs"), path = require("path");
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

const html = fs.readFileSync(path.join(__dirname, "..", "StayOnTarget.html"), "utf8");
const VERSION = (html.match(/const JOI_VERSION = "([^"]+)";/) || [])[1];
const VID = h.DEV.virpil().id;
const profile = { ver: 2, savedAt: 1, settings: { background: "solid", bgColor: "#24303c" },
  widgets: [{ id: "s1", type: "stick", x: 400, y: 300, label: "Stick", match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {} }] };

test("JOI_VERSION is a version the Release workflow accepts", () => {
  expect(VERSION).toMatch(/^\d+\.\d+\.\d+(-(alpha|beta|rc)\.\d+)?$/);
});

test("the welcome and Help show the version", async ({ app, page }) => {
  await app.open({});
  // The version, then the build id: a fingerprint of the file, so a screenshot says exactly which file it is.
  await expect(page.locator("#welcome .lockup .build")).toHaveText(new RegExp("^" + VERSION.replace(/[.]/g, "\\.") + " · build [0-9a-f]{6}$"));
  await page.click("[data-welcome=close]");
  await page.click("#toolbar [data-act=help]");
  await expect(page.locator("#help .lockup .build")).toContainText(VERSION + " · build ");
});

test("Send Feedback opens the feedback form with the version filled in", async ({ app, page }) => {
  await app.open({ profile, devices: [h.DEV.virpil()], query: "?edit" });
  await page.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return null; }; });
  await page.click("#toolbar [data-act=help]");
  await page.click("#feedback-btn");
  const [url] = await page.evaluate(() => window.__opened);
  const u = new URL(url);
  expect(u.origin + u.pathname).toBe("https://github.com/Adobe-Wan/stay-on-target/issues/new");
  expect(u.searchParams.get("template")).toBe("beta-feedback.yml");
  expect(u.searchParams.get("version")).toBe(VERSION);
  expect(u.searchParams.get("where")).toBe("Browser");
  expect(fs.existsSync(path.join(__dirname, "..", ".github", "ISSUE_TEMPLATE", "beta-feedback.yml"))).toBe(true);
});

test("in OBS, Send Feedback shows the link to copy", async ({ app, page }) => {
  await page.addInitScript(() => { window.obsstudio = { pluginVersion: "test" }; });
  await app.open({ profile, devices: [h.DEV.virpil()], query: "?edit" });
  await page.click("#toolbar [data-act=help]");
  await page.click("#feedback-btn");
  await expect(page.locator("#save-copy")).toHaveClass(/open/);
  await expect(page.locator("#save-copy-title")).toHaveText("Send Feedback");
  expect(await page.inputValue("#save-copy-text")).toContain("version=" + encodeURIComponent(VERSION));
  await expect(page.locator("#save-copy-steps")).toContainText("Paste it into your web browser");
});
