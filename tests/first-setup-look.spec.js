// Two-step first setup (AdobeWan, 2026-12-20: "Step 1: Bind Your Inputs, Step 2: Look and Feel where those branching
// paths are chosen from"; "go" to the plan the same day). Step 2 offers Follow My Ship (Ship Detection, the same
// setting as Settings), Pick a Ship Layout and Arrange My Own. Stay On Target Link is simulated here with Playwright's
// WebSocket route: the real helper, the real game and OBS's Interact window are NOT verified (not verified on hardware).
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");
test.use({ viewport: { width: 1920, height: 1080 } });

const LINK = /^ws:\/\/localhost:2943\/?$/;
const VID = h.DEV.virpil().id;
const empty = () => ({ ver: 3, savedAt: 1, settings: {}, widgets: [] });

async function toLook(page) {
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
  await expect(page.locator("#wiz-title")).toHaveText("How Should Your Overlay Look?");
}
// A simulated Link that the test can move through its statuses.
async function link(page) {
  const l = { ws: null };
  await page.routeWebSocket(LINK, ws => { l.ws = ws; ws.onMessage(() => {}); ws.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "0.1.0" })); });
  l.status = s => l.ws.send(JSON.stringify({ t: "status", s }));
  return l;
}
const rows = page => page.locator("#wiz-follow li").evaluateAll(ls => ls.map(l => l.className || "todo"));

test("the welcome says Step 1 of 2 on first setup only", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  await expect(page.locator("#welcome-step")).toHaveText("Step 1 of 2 · Bind Your Inputs");
  await expect(page.locator("#welcome-ships-go")).toHaveCount(0);
  await page.evaluate(() => { closeWelcome(); openWelcome("new"); });
  await expect(page.locator("#welcome-step")).toBeHidden();
});

test("Look and Feel: three tiles, Back returns to Check Your Bindings, Arrange My Own closes like Done did", async ({ app, page }) => {
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toLook(page);
  await expect(page.locator("#wiz-body .kicker")).toHaveText("Step 2 of 2 · Look and Feel");
  await expect(page.locator("#wiz-body [data-look] b")).toHaveText(["Let Telemetry Pick My Ship", "Choose My Ship", "Arrange My Own"]);
  await expect(page.locator("#wiz-body [data-look=follow]")).toBeFocused();
  await page.click('#wiz-body .actions button:has-text("Back")');
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Bindings");
  await page.click('#wizard [data-fork="next"]');
  await page.click('#wiz-body [data-look="own"]');
  await expect(page.locator("#wizard")).toBeHidden();
  expect(await page.evaluate(() => [layoutFork, linkOn()])).toEqual([false, false]);
});

test("Follow My Ship: Cancel on what is shared keeps it off and stays on Look and Feel", async ({ app, page }) => {
  let opened = 0; await page.routeWebSocket(LINK, () => { opened++; });
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toLook(page);
  await page.click('#wiz-body [data-look="follow"]');
  await expect(page.locator("#confirm")).toHaveClass(/open/);
  await expect(page.locator("#confirm-body")).toContainText("only the ship's name and your seat");
  await page.click("#confirm [data-confirm=no]");
  await expect(page.locator("#wiz-title")).toHaveText("How Should Your Overlay Look?");
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => linkOn())).toBe(false);
  expect(opened).toBe(0);
});

test("Follow My Ship: Turn On is the same setting as Settings; the checklist ticks as Link and the game answer", async ({ app, page }) => {
  const l = await link(page);
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toLook(page);
  await page.click('#wiz-body [data-look="follow"]');
  await page.click("#confirm [data-confirm=yes]");
  await expect(page.locator("#wiz-title")).toHaveText("Connect Stay On Target Link");
  await expect(page.locator("#wiz-body .kicker")).toHaveText("Step 2 of 2 · Let Telemetry Pick");
  expect(await page.evaluate(() => [linkOn(), linkCfg.mode, JSON.parse(localStorage.getItem("joi.shipDetect")).on])).toEqual([true, "auto", true]);
  await expect.poll(() => !!l.ws).toBe(true);
  l.status("waiting");
  await expect.poll(() => rows(page)).toEqual(["ok", "todo", "todo"]);
  l.status("passphrase");
  await expect.poll(() => rows(page)).toEqual(["ok", "todo", "warn"]);
  await expect(page.locator("#wiz-follow-status")).toContainText("Paste Passphrase");
  l.status("connected");
  await expect.poll(() => rows(page)).toEqual(["ok", "ok", "ok"]);
  // Until Link sees a pilot seat, a ship to start with; the Ships window takes the bound widgets.
  await page.click('#wiz-body .actions button:has-text("Pick a Starting Ship")');
  await expect(page.locator("#ships")).toHaveClass(/open/);
  await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]');
  await page.click("#ships [data-ships=next]");
  await page.click("#ships [data-ships=next]");
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  expect(await page.evaluate(() => [activeLayout().preset, profile.widgets.filter(isUnbound).length, linkOn()])).toEqual(["ship-aegis-gladius", 0, true]);
  // Settings shows the same setting, first in Settings.
  await page.click('#toolbar [data-act="settings"]');
  expect(await page.evaluate(() => document.querySelector("#panel .fam").textContent)).toBe("Star Citizen");
  await page.click("#panel .sec-t:has-text('Ship Detection')");
  await expect(page.locator('#sec-s-link [aria-label="Pick Layouts"] [data-v="telemetry"]')).toHaveAttribute("aria-pressed", "true");
});

test("Follow My Ship with Link not running: nothing ticks, and the pilot can still pick a ship or go Back", async ({ app, page }) => {
  await page.routeWebSocket(LINK, ws => ws.close());   // never the real port: a Link running on this PC would answer
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toLook(page);
  await page.click('#wiz-body [data-look="follow"]');
  await page.click("#confirm [data-confirm=yes]");
  await expect(page.locator("#wiz-title")).toHaveText("Connect Stay On Target Link");
  await page.waitForTimeout(500);
  expect(await rows(page)).toEqual(["todo", "todo", "todo"]);
  await page.click('#wiz-body .actions button:has-text("Back")');
  await expect(page.locator("#wiz-title")).toHaveText("How Should Your Overlay Look?");
  // Already on: Follow My Ship goes straight to the checklist, no second disclosure.
  await page.click('#wiz-body [data-look="follow"]');
  await expect(page.locator("#wiz-title")).toHaveText("Connect Stay On Target Link");
  await expect(page.locator("#confirm")).not.toHaveClass(/open/);
});

// AdobeWan, 2026-12-21: "despite it detecting my M80, the journey breaks ... This should be a cool moment for the user
// that it just automatically set itself up." Simulated Link and seat only: not verified on hardware.
test("Let Telemetry Pick: a detected pilot seat sets up that ship's layout by itself, with the bound widgets", async ({ app, page }) => {
  const l = await link(page);
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toLook(page);
  await expect(page.locator("#look-choose")).toHaveText("Choose One");
  await page.click('#wiz-body [data-look="follow"]');
  await page.click("#confirm [data-confirm=yes]");
  await expect.poll(() => !!l.ws).toBe(true);
  l.status("connected");
  await expect.poll(() => rows(page)).toEqual(["ok", "ok", "ok"]);
  l.ws.send(JSON.stringify({ t: "seat", state: "seated", role: "pilot", cls: "ORIG_M80", name: "M80", maker: "Origin Jumpworks", vtype: "spaceship" }));
  await expect(page.locator("#wiz-title")).toHaveText("Set Up for Your Origin M80");
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  await expect(page.locator("#ship-offer")).not.toHaveClass(/open/);
  expect(await page.evaluate(() => [activeLayout().preset, profile.widgets.filter(isUnbound).length, linkProfileFor(SHIP_TEMPLATES.find(t => t.id === "ship-origin-m80")).id === activeLayout().id]))
    .toEqual(["ship-origin-m80", 0, true]);
  // One button: Done closes setup, and the detected ship stays this profile's (no offer to load it again).
  await expect(page.locator("#wiz-body .actions button")).toHaveText(["Done"]);
  await page.click('#wiz-body .actions button:has-text("Done")');
  await expect(page.locator("#wizard")).toBeHidden();
  await expect(page.locator("#ship-offer")).not.toHaveClass(/open/);
});

test("Let Telemetry Pick: a seat with no ship layout stays on Connect, with Pick a Starting Ship", async ({ app, page }) => {
  const l = await link(page);
  await app.open({ profile: empty(), devices: [h.DEV.virpil()], query: "?edit" });
  await toLook(page);
  await page.click('#wiz-body [data-look="follow"]');
  await page.click("#confirm [data-confirm=yes]");
  await expect.poll(() => !!l.ws).toBe(true);
  l.status("connected");
  l.ws.send(JSON.stringify({ t: "seat", state: "seated", role: "pilot", cls: "XXXX_Made_Up", name: "Made Up", maker: "Nobody", vtype: "spaceship" }));
  await page.waitForTimeout(1500);
  await expect(page.locator("#wiz-title")).toHaveText("Connect Stay On Target Link");
  await expect(page.locator("#wiz-follow-status")).toContainText("no ship layout yet");
  await expect(page.locator('#wiz-body .actions button:has-text("Pick a Starting Ship")')).toBeVisible();
});
