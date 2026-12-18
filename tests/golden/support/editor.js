// How a pilot reaches editor features that have moved between builds: Theme, Profiles, capture and the editor
// background. Each function tries the places the control has lived and uses the one this build has.
//
// This is a "driver". When a control moves but the feature works the same, add the new place here. Never
// change what a spec expects in order to make it pass.
const gp = require("../../fixtures/gamepad");

const shown = async loc => (await loc.count()) > 0 && await loc.first().isVisible();

// Color every widget with a theme, by the full name shown on the theme ("Drake Interplanetary", "Default").
async function chooseTheme(page, name) {
  const toolbarTheme = page.locator("#toolbar button", { hasText: /^Theme$/ });
  if (await shown(toolbarTheme)) {                                        // a Theme window opened from the toolbar
    const win = page.locator("#theme-win");
    if (!await shown(win)) await toolbarTheme.click();
    const all = win.locator("button", { hasText: "All Widgets" });
    if (await shown(all)) await all.click();
    await win.locator(`button[title="${name}"]`).click();
  } else {                                                                // Settings > Color Theme
    const sec = page.locator("#panel .sec", { has: page.locator(".name", { hasText: /^Color Theme$/ }) });
    if (!await shown(sec)) await page.locator("#toolbar button", { hasText: /^Settings$/ }).click();
    if (!/open/.test(await sec.getAttribute("class"))) await sec.locator(".sec-t").click();
    const tile = sec.locator(`button.theme-tile[title="${name}"]`);
    if (await shown(tile)) await tile.click();
    else { await sec.locator(".tsel-btn").click(); await sec.locator("[role=option]", { hasText: name }).click(); }
  }
  await gp.frames(page, 3);
}

// The Profiles panel ("Profiles & Share" or "Profile: <name>" in the toolbar).
const openProfiles = async page => { await page.locator("#toolbar button", { hasText: /Profile/ }).click(); await gp.frames(page, 3); };

// Take the game's picture from OBS (no password set in OBS). Uses the 5 second countdown every build has had.
async function captureFromObs(page) {
  await page.locator("button:visible", { hasText: /^Capture\s(Game View|Cockpit)$/ }).first().click();
  const dlg = page.locator("#obs-dlg");
  const fromObs = dlg.locator("label, button", { hasText: /^From OBS/ });
  if (await shown(fromObs)) await fromObs.first().click();                // a build that asks how to capture
  const connect = dlg.locator("button", { hasText: /^Connect/ });
  await page.waitForTimeout(600);
  if (await shown(connect)) await connect.click();
  await dlg.locator("button", { hasText: /^Capture in \d+ s$/ }).click({ timeout: 10_000 });
}

// The editor background choices ("Load My Own Screenshot", "No Screenshot" / "No Background", the samples):
// in the home panel, or in the menu beside Capture Cockpit.
async function backgroundChoice(page, name) {
  const direct = page.locator("#panel button:visible", { hasText: name });
  if (await shown(direct)) return direct.first().click();
  await page.locator("#toolbar [data-act=bg-menu]").click();
  await page.locator("[role^=menuitem]:visible", { hasText: name }).first().click();
}

// What is painted behind the editor ("" when nothing is).
const background = page => page.evaluate(() => getComputedStyle(document.body).backgroundImage.replace(/^none$/, ""));

module.exports = { chooseTheme, openProfiles, captureFromObs, backgroundChoice, background, shown };
