// Setup's third screen, Pick Your Ship (four screens: Start, Check Your Controls, Pick Your Ship, You're Set; AdobeWan's yes,
// 2026-12-24, in place of the Look and Feel step of 2026-12-20). It offers a ship, Let Telemetry Pick My Ship (Ship
// Detection, the same setting as Settings) and Arrange My Own. Stay On Target Link is simulated here with Playwright's
// WebSocket route: the real helper, the real game and OBS's Interact window are NOT verified (not verified on hardware).
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");
test.use({ viewport: { width: 1920, height: 1080 } });

const LINK = /^ws:\/\/localhost:2943\/?$/;
const VID = h.DEV.virpil().id;
const empty = () => ({ ver: 3, savedAt: 1, settings: {}, widgets: [] });

async function toShip(page) {
  await page.evaluate(vid => {
    closeWelcome(); tipsSeen.tour = true; addPreset("hotas");
    let i = 0;
    for (const w of profile.widgets) if (isUnbound(w) && !w.key) {
      w.match = vid; w.nth = 0;
      w.axes = w.type === "stick" ? { x: i++, y: i++ } : w.type === "throttle" ? { t: i++ } : { a: i++ };
    }
    closeWizard(); layoutFork = true; save(); rebuildAll(); queueDone();
  }, VID);
  await expect(page.locator("#wiz-review")).toBeVisible();
  await page.click('#wizard [data-fork="next"]');
  await expect(page.locator("#ships-title")).toHaveText("Which Ship Do You Fly?");
}
// A simulated Link that the test can move through its statuses.
async function link(page) {
  const l = { ws: null };
  await page.routeWebSocket(LINK, ws => { l.ws = ws; ws.onMessage(() => {}); ws.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "0.1.0" })); });
  l.status = s => l.ws.send(JSON.stringify({ t: "status", s }));
  return l;
}
const pickTelemetry = async page => { await page.click("#ships [data-setup=follow]"); await page.click("#ships [data-ships=next]"); };
const rows = page => page.locator("#wiz-follow li").evaluateAll(ls => ls.map(l => l.className || "todo"));

test("the welcome shows where it is in the four screens", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  await expect(page.locator("#welcome .setup-steps li")).toHaveText(["Start", "Check Your Controls", "Pick Your Ship", "You're Set"]);
  await expect(page.locator("#welcome .setup-steps [aria-current]")).toHaveText("Start");
  await expect(page.locator("#welcome-ships-go")).toHaveCount(0);
});

// After setup, the toolbar's Ship Layouts is its own window: setup's four steps don't show over it.
test("Ship Layouts from the toolbar, after setup's Pick Your Ship, shows no setup steps", async ({ app, page }) => {
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toShip(page);
  await expect(page.locator("#ships-steps")).toBeVisible();
  await page.click("#ships [data-setup=own]");
  await page.locator("#wiz-body .actions button", { hasText: "Edit My Layout" }).click();
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press("s");
  await expect(page.locator("#ships")).toHaveClass(/open/);
  await expect(page.locator("#ships [data-ships=close]")).toBeVisible();   // not a setup screen
  await expect(page.locator("#ships-steps")).toBeHidden();
});

test("Pick Your Ship: Back returns to Check Your Controls, Arrange My Own goes on to You're Set, nothing turned on", async ({ app, page }) => {
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toShip(page);
  await expect(page.locator("#ships-steps [aria-current]")).toHaveText("Pick Your Ship");
  await expect(page.locator("#ships [data-setup]:visible")).toHaveText(["Let Telemetry Pick My Ship", "Pick a Ship Myself", "Arrange My Own", "Back"]);
  await expect(page.locator("#ships [data-ships=close]")).toBeHidden();
  await page.click("#ships [data-setup=back]");
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  await page.click('#wizard [data-fork="next"]');
  await page.click("#ships [data-setup=own]");
  await expect(page.locator("#wiz-title")).toHaveText("You're Set");
  await page.click('#wiz-body .actions button:has-text("Edit My Layout")');
  await expect(page.locator("#wizard")).toBeHidden();
  expect(await page.evaluate(() => [layoutFork, linkOn()])).toEqual([false, false]);
});

// AdobeWan, 2026-12-26: "Make 'let telemetry pick my ship' be the top option after the user sets their bindings, and have
// it pre-selected. Include information that Star Citizen Link is required, included in the folder."
test("Let Telemetry Pick is the first choice and already picked, says it needs Link, and a ship can be picked instead", async ({ app, page }) => {
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toShip(page);
  const follow = page.locator("#ships [data-setup=follow]"), next = page.locator("#ships [data-ships=next]");
  await expect(follow).toHaveAttribute("aria-pressed", "true");
  await expect(follow).toBeFocused();
  await expect(page.locator("#ships-follow-needs")).toContainText("Requires Stay On Target Link, included in your folder: open StayOnTarget-Link.exe");
  await expect(page.locator("#ships-find")).toBeHidden(); await expect(page.locator("#ships-list")).toBeHidden();   // no ships until the pilot picks
  await expect(next).toContainText("Next"); await expect(next).toBeEnabled();
  await page.click("#ships [data-setup=hand]");
  await expect(page.locator("#ships [data-setup=hand]")).toHaveAttribute("aria-pressed", "true"); await expect(next).toBeDisabled();
  await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]');
  await expect(follow).toHaveAttribute("aria-pressed", "false"); await expect(next).toContainText("Place Layout");
  await page.click("#ships-follow-does");   // anywhere on the card
  await expect(follow).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('#ships-list [aria-pressed="true"]')).toHaveCount(0);
  expect(await page.evaluate(() => linkOn()), "picked is not yet the yes").toBe(false);
  await next.click();
  await expect(page.locator("#wiz-title")).toHaveText("Connect Stay On Target Link");
  await page.click('#wiz-body .actions button:has-text("Pick a Starting Ship")');
  await expect(follow).toHaveAttribute("aria-pressed", "false");   // here for a ship
});

test("Let Telemetry Pick: what is read is said on its card, in short and in full behind What It Reads, and nothing connects before the press", async ({ app, page }) => {
  let opened = 0; await page.routeWebSocket(LINK, () => { opened++; });
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toShip(page);
  const says = page.locator("#ships-follow-reads");
  for (const t of ["flight data from the game", "keys and mouse your widgets show", "Nothing leaves your PC"]) await expect(page.locator("#ships-follow-sum")).toContainText(t);
  await expect(page.locator("#ships-follow-sum")).toBeVisible(); await expect(says).toBeHidden();
  const more = page.locator("#ships-follow-more"); await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true"); await expect(says).toBeVisible();
  for (const t of ["ship's name, your seat, and whether the ship is landed or boosting", "Your Esc key and whether the mouse pointer shows", "How far Quantum has calibrated, the time to arrival and the kind of place ahead (not its name)", "Your speed, Gs, master mode (SCM, NAV or stealth) and whether you fly coupled", "hull, shield, hit warning light and master mode, and whether you are scanning, mining or salvaging", "Only the keys your key widgets show", "How far the mouse moves", "never presses anything", "Settings \u203a Ship Detection", "not endorsed", "GitHub Issues"]) await expect(says).toContainText(t);
  await expect(page.locator("#ships [data-setup=follow]")).toHaveAttribute("aria-describedby", /ships-follow-sum/);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => linkOn())).toBe(false);
  expect(opened).toBe(0);
  await pickTelemetry(page);   // the press is the yes: no second dialog
  await expect(page.locator("#wiz-title")).toHaveText("Connect Stay On Target Link");
  await expect(page.locator("#confirm")).not.toHaveClass(/open/);
  await expect.poll(() => opened).toBeGreaterThan(0);
  expect(await page.evaluate(() => [linkOn(), gameCfg.on]), "only what the words cover is on").toEqual([true, false]);
});

test("Let Telemetry Pick: it is the same setting as Settings; the checklist ticks as Link and the game answer", async ({ app, page }) => {
  const l = await link(page);
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toShip(page);
  await pickTelemetry(page);
  await expect(page.locator("#wiz-title")).toHaveText("Connect Stay On Target Link");
  await expect(page.locator("#wiz-body .setup-steps [aria-current]")).toHaveText("Pick Your Ship");
  expect(await page.evaluate(() => [linkOn(), linkCfg.mode, JSON.parse(localStorage.getItem("joi.shipDetect")).on])).toEqual([true, "auto", true]);
  await expect.poll(() => !!l.ws).toBe(true);
  l.status("waiting");
  await expect.poll(() => rows(page)).toEqual(["ok", "todo", "todo"]);
  // On a large monitor the text grows with the window: the circles grow with it, so the marks stay inside.
  await page.setViewportSize({ width: 2560, height: 1440 });
  await expect.poll(() => page.locator("#wiz-follow .fl-m").evaluateAll(ms => ms.map(m => parseFloat(getComputedStyle(m).fontSize) > 16 && m.offsetHeight >= 1.4 * parseFloat(getComputedStyle(m).fontSize) && m.scrollHeight <= m.offsetHeight))).toEqual([true, true, true]);
  l.status("passphrase");
  await expect.poll(() => rows(page)).toEqual(["ok", "todo", "warn"]);
  await expect(page.locator("#wiz-follow-status")).toContainText("Regenerate the passphrase there");
  await expect(page.locator("#wiz-body")).not.toContainText("Paste");   // Link never reads the clipboard (AdobeWan, 2026-12-31)
  l.status("connected");
  await expect.poll(() => rows(page)).toEqual(["ok", "ok", "ok"]);
  // Nothing left to do here, so it goes on by itself, and says what happens next.
  await expect(page.locator("#wiz-title")).toHaveText("You're Set");
  await expect(page.locator("#wiz-waiting")).toHaveText("Take a pilot seat and your layout sets itself up for that ship.");
  await page.click('#wiz-body .actions button:has-text("Edit My Layout")');
  await page.click('#toolbar [data-act="settings"]');   // Settings shows the same setting, first in Settings
  expect(await page.evaluate(() => document.querySelector("#panel .fam").textContent)).toBe("Star Citizen");
  await page.click("#panel .sec-t:has-text('Ship Detection')");
  await expect(page.locator('#sec-s-link [aria-label="Pick Layouts"] [data-v="telemetry"]')).toHaveAttribute("aria-pressed", "true");
});

test("Let Telemetry Pick: until the game answers, Pick a Starting Ship takes the bound widgets", async ({ app, page }) => {
  await link(page);   // running, with no game
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toShip(page);
  await pickTelemetry(page);
  await page.click('#wiz-body .actions button:has-text("Pick a Starting Ship")');
  await expect(page.locator("#ships")).toHaveClass(/open/);
  await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]');
  await page.click("#ships [data-ships=next]");
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  expect(await page.evaluate(() => [activeLayout().preset, profile.widgets.filter(isUnbound).length, linkOn()])).toEqual(["ship-aegis-gladius", 0, true]);
});

// AdobeWan, 2026-12-27: "this step seems redundant. You already chose to use Stay On Target Link and utilize telemetry".
test("Let Telemetry Pick with Link and the game already connected: straight to You're Set, which becomes the ship's on sitting down", async ({ app, page }) => {
  const l = { ws: null };
  await page.routeWebSocket(LINK, ws => { l.ws = ws; ws.onMessage(() => {}); for (const m of [{ t: "hello", v: 1, app: "Stay On Target Link", ver: "3.1.0" }, { t: "status", s: "connected" }, { t: "seat", state: "menu" }]) ws.send(JSON.stringify(m)); });
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toShip(page);
  await page.evaluate(() => { window.__titles = []; new MutationObserver(() => { const t = document.querySelector("#wiz-title"); if (t) __titles.push(t.textContent); }).observe(document.querySelector("#wiz-body"), { childList: true, subtree: true }); });
  await pickTelemetry(page);
  await expect(page.locator("#wiz-title")).toHaveText("You're Set");
  await expect(page.locator("#wiz-waiting")).toBeVisible();
  l.ws.send(JSON.stringify({ t: "seat", state: "seated", role: "pilot", cls: "ORIG_M80", name: "M80", maker: "Origin Jumpworks", vtype: "spaceship" }));
  await expect(page.locator("#wiz-title")).toHaveText("You're Set in Your Origin M80");
  await expect(page.locator("#wiz-waiting")).toHaveCount(0);
  await expect(page.locator("#ship-offer")).not.toHaveClass(/open/);
  expect(await page.evaluate(() => __titles.filter(t => t.startsWith("Connect"))), "the Connect screen never showed").toEqual([]);
  expect(await page.evaluate(() => [activeLayout().preset, profile.widgets.filter(isUnbound).length])).toEqual(["ship-origin-m80", 0]);
});

test("Let Telemetry Pick with Link not running: nothing ticks, and the pilot can still pick a ship or go on", async ({ app, page }) => {
  await page.routeWebSocket(LINK, ws => ws.close());   // never the real port: a Link running on this PC would answer
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toShip(page);
  await pickTelemetry(page);
  await expect(page.locator("#wiz-title")).toHaveText("Connect Stay On Target Link");
  await page.waitForTimeout(500);
  expect(await rows(page)).toEqual(["todo", "todo", "todo"]);
  await page.click('#wiz-body .actions button:has-text("Pick a Starting Ship")');
  await expect(page.locator("#ships-title")).toHaveText("Which Ship Do You Fly?");
  await pickTelemetry(page);
  await expect(page.locator("#wiz-title")).toHaveText("Connect Stay On Target Link");
  await page.click('#wiz-body .actions button:has-text("Next")');
  await expect(page.locator("#wiz-title")).toHaveText("You're Set");
  await expect(page.locator("#wiz-waiting")).toHaveText("Take a pilot seat and your layout sets itself up for that ship.");
});

// AdobeWan, 2026-12-21: "despite it detecting my M80, the journey breaks ... This should be a cool moment for the user
// that it just automatically set itself up." Simulated Link and seat only: not verified on hardware.
test("Let Telemetry Pick: a detected pilot seat sets up that ship's layout by itself, with the bound widgets", async ({ app, page }) => {
  const l = await link(page);
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toShip(page);
  await pickTelemetry(page);
  await expect.poll(() => !!l.ws).toBe(true);
  l.status("connected");
  l.ws.send(JSON.stringify({ t: "seat", state: "seated", role: "pilot", cls: "ORIG_M80", name: "M80", maker: "Origin Jumpworks", vtype: "spaceship" }));
  await expect(page.locator("#wiz-title")).toHaveText("You're Set in Your Origin M80");
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  await expect(page.locator("#ship-offer")).not.toHaveClass(/open/);
  expect(await page.evaluate(() => [activeLayout().preset, profile.widgets.filter(isUnbound).length, linkProfileFor(SHIP_TEMPLATES.find(t => t.id === "ship-origin-m80")).id === activeLayout().id]))
    .toEqual(["ship-origin-m80", 0, true]);
  // Done closes setup, and the detected ship stays this profile's (no offer to load it again).
  await page.click('#wiz-body .actions button:has-text("Done")');
  await expect(page.locator("#wizard")).toBeHidden();
  await expect(page.locator("#ship-offer")).not.toHaveClass(/open/);
});

test("Let Telemetry Pick: a seat with no ship layout is said on You're Set, and the layout stays", async ({ app, page }) => {
  const l = await link(page);
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toShip(page);
  await pickTelemetry(page);
  await expect.poll(() => !!l.ws).toBe(true);
  l.status("connected");
  l.ws.send(JSON.stringify({ t: "seat", state: "seated", role: "pilot", cls: "XXXX_Made_Up", name: "Made Up", maker: "Nobody", vtype: "spaceship" }));
  await expect(page.locator("#wiz-title")).toHaveText("You're Set");
  await expect(page.locator("#wiz-waiting")).toContainText("The Made Up has no ship layout yet, so this one stays on. Ship Layouts (S)");
});

// AdobeWan, 2026-12-28: "The default selection does not clearly read is the default ... Should the manufacturers be
// collapsed?" Two cards, and the makers in a list with one maker's ships beside it.
test("Pick a Ship Myself: makers on the left, that maker's ships on the right, and the window keeps its size", async ({ app, page }) => {
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toShip(page);
  await page.click("#ships-hand-does");   // anywhere on the card
  const makers = page.locator("#ships-makers button"), shown = page.locator("#ships-list [data-ship-pick]"), size = () => page.locator("#ships .dialog").evaluate(d => d.offsetHeight);
  await expect(makers).toHaveCount(await page.evaluate(() => new Set(SHIP_TEMPLATES.map(t => t.theme)).size));
  const tall = await size(); let all = 0;
  for (const m of await makers.all()) {
    await m.click(); await expect(page.locator("#ships-makers [aria-pressed=true]")).toHaveCount(1);
    const n = await shown.count(); expect(await m.locator("em").innerText()).toBe(String(n)); all += n;
    expect(await size()).toBe(tall);
  }
  expect(all, "every ship is under a maker").toBe(await page.evaluate(() => SHIP_TEMPLATES.length));
  // From the keyboard: one tab stop, arrows move from maker to maker.
  await expect(page.locator("#ships-makers [tabindex='0']")).toHaveCount(1);
  await page.keyboard.press("Home"); await expect(makers.first()).toBeFocused(); await expect(makers.first()).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowDown"); await expect(makers.nth(1)).toBeFocused();
  // A search looks through every maker; a press on a maker ends it.
  await page.fill("#ships-find", "cutlass"); await expect(shown).toHaveCount(1); await shown.click();
  await expect(page.locator("#ships-count")).toHaveText("Picked: Drake Cutlass");
  await expect(page.locator("#ships-makers button:enabled")).toHaveCount(1);
  await page.click("#ships [data-ship-maker=drake]"); await expect(page.locator("#ships-find")).toHaveValue("");
  await expect(page.locator('#ships-list [aria-pressed="true"]')).toHaveCount(1);
  await expect(page.locator("#ships [data-ships=next]")).toBeEnabled();
});

test("Pick Your Ship: Back and Next stay in reach with What It Reads open in a small window", async ({ app, page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toShip(page); await page.click("#ships-follow-more");
  await expect(page.locator("#ships [data-ships=next]")).toBeInViewport({ ratio: 1 });
  await page.click("#ships [data-setup=hand]");
  await expect(page.locator("#ships [data-ships=next]")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#ships-list [data-ship-pick]").first()).toBeInViewport();
});

test("Pick Your Ship: the picked card's mark is a whole check mark", async ({ app, page }) => {
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toShip(page);
  await expect(page.locator("#ships .way .pick[aria-pressed=true]").first()).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.querySelector("#ships .way .pick[aria-pressed=true]"), "::after").clipPath)).toBe("none");   // a button's own ::after is cut to a line across its corner
});

// AdobeWan, 2026-12-29: "when choosing 'let telemetry pick' the placeholder ui persists if star citizen is not open".
test("Let Telemetry Pick: setup's own layout hides while Star Citizen is closed, and a ship's or the pilot's own layout doesn't", async ({ app, page }) => {
  await page.addInitScript(() => { window.ipc = { postMessage() {} }; });   // In-Game, where it lay on the desktop
  const l = await link(page), hidden = () => page.evaluate(() => document.body.classList.contains("link-hidden"));
  const seat = o => l.ws.send(JSON.stringify({ t: "seat", state: "seated", role: "pilot", cls: "AEGS_Gladius", name: "Aegis Gladius", maker: "Aegis Dynamics", vtype: "spaceship", ...o }));
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?ingame&edit" });
  await toShip(page); await pickTelemetry(page); await expect.poll(() => !!l.ws).toBe(true); l.status("waiting");
  await expect(page.locator("#wiz-follow")).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.querySelector("#stage")).visibility), "the editor never hides").toBe("visible");
  await page.evaluate(() => setEditing(false)); await expect.poll(hidden).toBe(true);
  await expect(page.locator("#ingame-hint")).toContainText("Your widgets show once Star Citizen is running");   // and it says why
  // The next start, on another screen, and Edit Mode says it too.
  await page.setViewportSize({ width: 2560, height: 1440 }); await app.reload("?ingame"); l.status("waiting"); await expect.poll(hidden).toBe(true);
  await page.evaluate(() => setEditing(true)); await expect(page.locator("#link-note")).toContainText("Star Citizen isn't open"); await page.evaluate(() => setEditing(false));
  await expect.poll(hidden).toBe(true);
  // Link asking for its passphrase, or the pilot's own change, shows it.
  l.status("passphrase"); await expect.poll(hidden).toBe(false);
  l.status("waiting"); await expect.poll(hidden).toBe(true);
  const move = by => page.evaluate(d => { setEditing(true); profile.widgets[0].x += d; save(); setEditing(false); }, by);
  await move(40); await expect.poll(hidden).toBe(false); await move(-40); await expect.poll(hidden).toBe(true);
  // The game starts: still hidden until telemetry says where the pilot is. The first ship brings the layout.
  l.status("connected"); await page.waitForTimeout(200); expect(await hidden()).toBe(true);
  seat(); await expect.poll(hidden, { timeout: 4000 }).toBe(false);
  expect(await page.evaluate(() => activeLayout().preset)).toBe("ship-aegis-gladius");
  l.status("waiting"); await page.waitForTimeout(200); expect(await hidden(), "a ship's layout stays").toBe(false);
});
