// Update Notices in In-Game. AdobeWan, 2026-12-28: "make this available in game - so they are notified in Edit mode when an
// update is available, or briefly after loading the EXE, then it disappears", "say what changed between their version and
// the latest", and "If they do not opt in, we keep everything offline and private". The app does the asking and the
// installing (ingame/src/update.rs has its own tests); here a stand-in records what the page asks it for.
const { test, expect, readFixture } = require("./fixtures/app");
const VALID = JSON.parse(readFixture("valid.json"));
const asks = page => page.evaluate(() => window.__said.map(m => m.t).filter(t => t.startsWith("update")));
const hear = (page, m) => page.evaluate(m => sotInGame.update(m), m);
const OFFER = { state: "available", have: "3.1.0", version: "3.3.0", size: 2.5 * 1048576, notes: [
  { version: "3.3.0", body: "**Start here:** read me\n\n**One-click updates.** Press `Update` in [the editor](https://example.com).\n\n**Quieter.** <img src=x onerror=alert(1)>" },
  { version: "3.2.0", body: "- **Quieter.** Again.\r\n- **Keys only in the game.** Typing lights nothing.\r\n" }] };

test.beforeEach(async ({ page }) => { await page.addInitScript(() => { window.__said = []; window.ipc = { postMessage: m => window.__said.push(JSON.parse(m)) }; }); });

test("off until the pilot turns it on: nothing is asked for, and the switch in Settings turns it on and off", async ({ app, page }) => {
  await app.open({ profile: VALID, query: "?ingame&edit" });
  await hear(page, OFFER);
  await expect(page.locator("#update-btn")).toBeHidden();
  await page.click("[data-act=settings]");
  const row = page.locator("#panel .updates-row");
  await expect(row.locator("input")).not.toBeChecked();
  expect(await asks(page)).toEqual([]);
  await row.locator(".lab").click();
  expect(await asks(page)).toEqual(["update-check"]);
  await hear(page, { state: "newest" });
  await expect(row).toContainText("You have the newest version");
  await hear(page, { state: "unknown", why: "Can't reach GitHub." });
  await expect(row).toContainText("Can't reach GitHub.");
  await hear(page, OFFER);
  await expect(page.locator("#update-btn")).toBeVisible();
  await row.locator(".lab").click();
  await expect(page.locator("#update-btn")).toBeHidden();
  await app.reload("?ingame&edit");
  expect(await asks(page)).toEqual([]);
});

test("a newer version: a note over the game that goes away, then what changed, the download, and a failure to retry", async ({ app, page }) => {
  await page.addInitScript(() => { const t = window.setTimeout; window.setTimeout = (f, ms, ...a) => t(f, ms === 12000 ? 1500 : ms, ...a); });   // the note's 12 seconds, shortened
  await app.open({ profile: VALID, query: "?ingame", storage: { "joi.updates": "on", "sot.ingame.edited": "1" } });
  expect(await asks(page)).toEqual(["update-check"]);
  await hear(page, OFFER);
  await expect(page.locator("#ingame-hint")).toHaveText("Update Available: Stay On Target 3.3.0 is out. Press Ctrl+Alt+E to see what's new and install it.");
  await expect(page.locator("#ingame-hint")).toBeHidden();
  await page.evaluate(() => sotInGame.edit(true));
  for (const width of [1280, 1920]) {   // the toolbar still fits one row with it
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => page.evaluate(() => new Set([...document.querySelectorAll("#toolbar button")].filter(b => b.offsetWidth).map(b => Math.round(b.getBoundingClientRect().top))).size)).toBe(1);
  }
  await page.click("#update-btn");
  await expect(page.locator("#update-ver")).toContainText("You have 3.1.0.");
  expect(await page.evaluate(() => [...document.querySelectorAll("#update-mid :is(h3, dt, dd)")].map(e => e.textContent))).toEqual(
    ["New in 3.3.0", "One-click updates", "Press Update in the editor.", "Quieter", "<img src=x onerror=alert(1)>", "New in 3.2.0", "Keys only in the game", "Typing lights nothing."]);
  await page.click("#update [data-update=go]");
  expect(await asks(page)).toEqual(["update-check", "update-now"]);
  await hear(page, { state: "downloading", percent: 40 });
  await expect(page.locator("#update-say")).toContainText("40%");
  await page.keyboard.press("Escape");
  await expect(page.locator("#update")).toBeVisible();   // not while it installs
  await hear(page, { state: "failed", why: "The connection was lost." });
  await expect(page.locator("#update-say")).toHaveText("The connection was lost.");
  await expect(page.locator("#update [data-update=go]")).toHaveText("Try Again");
  await page.click("#update [data-update=no]");
  await expect(page.locator("#update")).toBeHidden();
  await expect(page.locator("#update-btn")).toBeVisible();
});

test("the switch is offered at the end of setup and in What's New, in In-Game only", async ({ app, page }) => {
  await app.open({ profile: VALID, query: "?ingame&edit", storage: { "joi.seenVersion": "3.2.0", "joi.seenBuild": "000000" } });
  await expect(page.locator("#news .updates-row input")).not.toBeChecked();
  await page.click("#news .updates-row .lab");
  await page.click("#news [data-news=keep]");
  expect(await asks(page)).toEqual(["update-check"]);
  await page.evaluate(() => { setupDone(); });
  await expect(page.locator("#wizard .updates-row input")).toBeChecked();   // the same switch, already on
  await app.open({ profile: VALID, query: "?edit", storage: { "joi.seenVersion": "3.2.0", "joi.seenBuild": "000000" } });
  await expect(page.locator("#news")).toBeVisible();
  await expect(page.locator("#news .updates-row")).toHaveCount(0);
});
