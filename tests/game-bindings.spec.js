// Flight bindings from Star Citizen's controls file (AdobeWan, 2026-12-22: "doesn't need to ask for bindings because it
// sources them directly from the game bindings. Figure out how we can do this too"; yes to In-Game and OBS together the
// same day). Stay On Target Link is simulated with Playwright's WebSocket route; its reader is tested in link/. The real
// game, real sticks and OBS are NOT verified here (not verified on hardware).
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");
test.use({ viewport: { width: 1920, height: 1080 } });

const BINDS = /^ws:\/\/localhost:2943\/bindings$/;
const LEFT = { id: "Left Stick (Vendor: 3344 Product: 0201)", axes: Array(9).fill(0), buttons: 32 };
const RIGHT = { ...LEFT, id: "Right Stick (Vendor: 3344 Product: 40c8)" };
const PEDALS = { ...LEFT, id: "T-Rudder (Vendor: 231d Product: 011f)", axes: [0, 0, 0] };
const FIFTH = { ...LEFT, id: "Button Box (Vendor: 1234 Product: 0001)" };
const job = (d, i, a, v = false, n = "Some Stick") => ({ d, i, a, v, n });
// AdobeWan's own hardware and binds, as their file gives them: throttle on the pedals, two axes inverted.
const JOBS = { pitch: job("3344:40c8", 1, 1), yaw: job("3344:40c8", 1, 0), roll: job("3344:0201", 2, 2), lr: job("3344:0201", 2, 0),
  updown: job("3344:0201", 2, 1, true), fwd: job("231d:011f", 3, 0, true) };
const binds = (o = {}) => ({ t: "binds", s: "ok", jobs: { ...JOBS, ...o } });

// The simulated Link. first: what it sends after hello (null: nothing yet).
async function helper(page, first = binds(), hello = { binds: true }) {
  const l = { opened: 0, ws: null };
  await page.routeWebSocket(BINDS, ws => {
    l.ws = ws; l.opened++;
    ws.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "0.2.0", ...hello }));
    if (first) ws.send(JSON.stringify(first));
  });
  l.send = m => l.ws.send(JSON.stringify(m));
  return l;
}
// What is read is said beside the button, so the press is the yes (AdobeWan, 2026-12-24): no dialog follows it.
const use = async page => { await page.click("#welcome-binds-go"); await expect(page.locator("#confirm")).not.toHaveClass(/open/); };
const widgets = page => page.evaluate(() => Object.fromEntries(profile.widgets.map(w => [w.label, { match: w.match, nth: w.nth, axes: w.axes, inv: w.inv, center: w.center, game: w.game, type: w.type }])));
const shows = (page, label, key) => page.evaluate(([label, key]) => { const w = profile.widgets.find(o => o.label === label); return Math.round(readAxis(padFor(w, connectedPads()), w, key) * 100); }, [label, key]);
const set = async (app, slot, axes) => { await app.page.evaluate(([s, a]) => window.__fakeGP.set(s, { axes: a }), [slot, axes]); await app.frames(4); };
const ready = async (app, page, opts = {}) => { await app.open({ devices: [LEFT, RIGHT, PEDALS], query: "?edit", ...opts }); };

test("first run: one press fills all six jobs and opens Check Your Controls, then Pick Your Ship", async ({ app, page }) => {
  const l = await helper(page);
  await ready(app, page);
  expect(l.opened, "nothing connects before the pilot says yes").toBe(0);
  for (const t of ["actionmaps.xml", "only what flies your ship (which stick, pedal, hat, buttons or keys do what, which way, and whether the mouse does)", "Nothing leaves your PC", "never changed", "Settings \u203a Star Citizen Bindings"]) await expect(page.locator("#welcome-binds")).toContainText(t);
  await use(page);
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  await expect(page.locator("#wiz-body .setup-steps [aria-current]")).toHaveText("Check Your Controls");
  await expect(page.locator("#wiz-review small", { hasText: "from Star Citizen" })).toHaveCount(4);
  const w = await widgets(page);
  expect(w["Strafe"]).toMatchObject({ match: LEFT.id, axes: { x: 0, y: 1 }, inv: { x: false, y: true } });
  expect(w["Roll"]).toMatchObject({ match: LEFT.id, axes: { a: 2 }, inv: { a: false } });
  expect(w["Pitch / Yaw"]).toMatchObject({ match: RIGHT.id, axes: { x: 0, y: 1 }, inv: { x: false, y: false } });
  expect(w["Throttle"]).toMatchObject({ match: PEDALS.id, axes: { a: 0 }, inv: { a: true } });
  await set(app, 2, { 0: -1 });
  expect(await shows(page, "Throttle", "a"), "inverted in the game: the other end is forward").toBe(100);
  await page.click('#wizard [data-fork="next"]');
  await expect(page.locator("#ships-title")).toHaveText("Which Ship Do You Fly?");
  expect(await page.evaluate(() => linkOn()), "Ship Detection stays off").toBe(false);
});

test("devices that haven't shown up yet are bound by USB id and appear in the list when they move", async ({ app, page }) => {
  await helper(page);
  await app.open({ query: "?edit" });
  await use(page);
  await expect(page.locator("#wiz-review")).toContainText("not connected");
  await page.evaluate(d => window.__fakeGP.plug(d), RIGHT);
  await app.frames(6);
  await expect(page.locator("#wiz-review li", { hasText: "Pitch / Yaw" })).not.toContainText("not connected");
  await expect(page.locator("#wiz-review li", { hasText: "Roll" })).toContainText("not connected");
});

test("a job the file can't give is the only one Bind Inputs asks for", async ({ app, page }) => {
  await helper(page, binds({ fwd: null }));
  await ready(app, page);
  await use(page);
  await expect(page.locator("#wiz-body .kicker")).toHaveText("Bind Inputs · 1 of 1 · Throttle");
  await page.click('#wiz-body button:has-text("I Don\'t Use This")');
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  expect(Object.keys(await widgets(page)).sort()).toEqual(["Pitch / Yaw", "Roll", "Strafe"]);
});

test("yaw on the pedals and pitch on the stick become two widgets", async ({ app, page }) => {
  await helper(page, binds({ yaw: job("231d:011f", 3, 1) }));
  await ready(app, page);
  await use(page);
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  const w = await widgets(page);
  expect(w["Yaw"]).toMatchObject({ type: "axis", match: PEDALS.id, axes: { a: 1 }, game: "yaw=231d:011f#0/1+" });
  expect(w["Pitch"]).toMatchObject({ type: "axis", match: RIGHT.id, axes: { a: 1 }, game: "pitch=3344:40c8#0/1+" });
});

test("identical sticks: one question tells them apart", async ({ app, page }) => {
  const t = "3344:0201";
  await helper(page, binds({ pitch: job(t, 1, 1), yaw: job(t, 1, 0) }));
  await app.open({ devices: [LEFT, LEFT, PEDALS], query: "?edit" });
  await use(page);
  await expect(page.locator("#wiz-title")).toHaveText("Move the Stick You Use for Pitch and Yaw");
  await set(app, 2, { 0: 1 });   // the pedals aren't one of the two
  await expect(page.locator("#wiz-title")).toHaveText("Move the Stick You Use for Pitch and Yaw");
  await set(app, 1, { 0: 1 });
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  const w = await widgets(page);
  expect([w["Pitch / Yaw"].nth, w["Strafe"].nth, w["Roll"].nth]).toEqual([1, 0, 0]);
  expect([await shows(page, "Pitch / Yaw", "x"), await shows(page, "Strafe", "x")]).toEqual([100, 0]);
});

test("a change in the game moves the widgets it bound, and never one bound by hand", async ({ app, page }) => {
  const l = await helper(page);
  await ready(app, page);
  await use(page);
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  // Bind Roll by hand, to the right stick's twist.
  await page.locator("#wiz-review li", { hasText: "Roll" }).getByRole("button", { name: "Rebind" }).click();
  await app.play(h.throwAxis(1, 5, 5, 0, 1), 30);
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  expect((await widgets(page))["Roll"]).toMatchObject({ match: RIGHT.id, axes: { a: 5 } });
  expect((await widgets(page))["Roll"].game).toBeUndefined();
  l.send(binds({ roll: job("3344:0201", 2, 3), fwd: job("3344:0201", 2, 6) }));
  await expect.poll(async () => (await widgets(page))["Throttle"].axes).toEqual({ a: 6 });
  expect((await widgets(page))["Throttle"].match).toBe(LEFT.id);
  expect((await widgets(page))["Roll"].axes, "the pilot's own binding stays").toEqual({ a: 5 });
  // After a restart of the overlay it still follows, with no dialog.
  await page.waitForTimeout(400);
  await app.reload();
  l.send(binds({ fwd: job("231d:011f", 3, 2) }));
  await expect.poll(async () => (await widgets(page))["Throttle"].match).toBe(PEDALS.id);
  await expect(page.locator("#wizard")).toBeHidden();
});

test("a job that goes to a button in the game leaves its widget as it was", async ({ app, page }) => {
  const l = await helper(page);
  await ready(app, page);
  await use(page);
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  const before = await widgets(page);
  l.send(binds({ lr: null, roll: { d: "<b>", i: 1, a: 1 }, pitch: { ...JOBS.pitch, a: 99 } }));
  await page.waitForTimeout(200);
  expect(await widgets(page)).toEqual(before);
});

test("a stick that rests off the middle reads 0% there once it has been moved", async ({ app, page }) => {
  await helper(page);
  await ready(app, page);
  await use(page);
  await set(app, 0, { 2: 1 }); await set(app, 0, { 2: -0.29 });
  await expect.poll(() => shows(page, "Roll", "a")).toBe(0);
  expect((await widgets(page))["Roll"].center).toEqual({ a: -0.29 });
});

test("Link not running: it says so, waits, and goes on by itself when Link starts", async ({ app, page }) => {
  let up = false;
  await page.routeWebSocket(BINDS, ws => {
    if (!up) return ws.close();
    ws.send(JSON.stringify({ t: "hello", v: 1, binds: true })); ws.send(JSON.stringify(binds()));
  });
  await ready(app, page);
  await use(page);
  await expect(page.locator("#welcome-binds-status")).toContainText("Link isn't running");
  up = true;
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
});

test("no file, no joystick and an old Link each say what to do, and picking inputs still works", async ({ app, page }) => {
  const l = await helper(page, { t: "binds", s: "missing" });
  await ready(app, page);
  await use(page);
  await expect(page.locator("#welcome-binds-status")).toContainText("wasn't found");
  l.send({ t: "binds", s: "ok", jobs: {} });
  await expect(page.locator("#welcome-binds-status")).toContainText("no control for flying");
  await expect(page.locator("#welcome-binds-status"), "it names a button that is there").toContainText(await page.locator("#welcome-hand-go").innerText());
  await page.click("#welcome-hand-go");
  await page.click('#welcome-presets [data-input="joystick"]');
  await page.click("#welcome-go");
  await expect(page.locator("#wiz-body .kicker")).toContainText("Bind Inputs · 1 of");
});

test("an old Link is told apart by its hello, and nothing it sends is used", async ({ app, page }) => {
  await helper(page, binds(), { binds: undefined, ver: "0.1.0" });
  await ready(app, page);
  await use(page);
  await expect(page.locator("#welcome-binds-status")).toContainText("too old");
  expect(await page.evaluate(() => profile.widgets.length)).toBe(0);
  await page.click('#welcome-btns-first [data-welcome="close"]');
  expect(await page.evaluate(() => gameCfg.on), "leaving the welcome stops looking").toBe(false);
});

test("five controllers in OBS: the one that is missing is named", async ({ app, page }) => {
  await helper(page);
  await app.open({ devices: [LEFT, RIGHT, FIFTH, FIFTH, PEDALS], query: "?edit" });
  await use(page);
  await expect(page.locator("#wiz-slots")).toContainText("four controllers at most");
});

test("a returning pilot gets a new profile, keeps the old one, and can turn following off in Settings", async ({ app, page }) => {
  const l = await helper(page);
  const mine = { ver: 3, savedAt: 1, settings: {}, widgets: [{ id: "r1", type: "axis", label: "Roll", orient: "c", x: 300, y: 300, match: RIGHT.id, nth: 0, axes: { a: 4 }, inv: {} }] };
  await ready(app, page, { profile: mine });
  await page.click('#toolbar [data-act="settings"]');
  await expect(page.locator("#panel .sec-t", { hasText: "Star Citizen Bindings" })).toHaveCount(0);
  await page.evaluate(() => openWelcome("new"));
  await use(page);
  await page.click('#wizard [data-fork="next"]');
  await page.click("#ships [data-setup=own]");
  await h.clickAction(page, "Edit My Layout");
  expect(await page.evaluate(() => [activeLayout().name, profile.layouts.list.length])).toEqual(["Star Citizen Bindings", 2]);
  await page.click('#toolbar [data-act="settings"]');
  await page.click("#panel .sec-t:has-text('Star Citizen Bindings')");
  await expect(page.locator("#game-binds-status")).toContainText("Following");
  await page.locator("#sec-s-binds .lab", { hasText: "Follow Changes in the Game" }).click();
  await expect(page.locator("#game-binds-status")).toContainText("Off");
  const before = await widgets(page); l.ws = null;
  expect(await page.evaluate(() => [gameCfg.on, !!gb.ws])).toEqual([false, false]);
  await page.evaluate(() => { const e = profile.layouts.list.find(o => o.id !== profile.layouts.active); switchLayout(e.id); });
  expect((await widgets(page))["Roll"].axes, "the pilot's own profile is as it was").toEqual({ a: 4 });
  expect(before["Roll"].axes).toEqual({ a: 2 });
});

test("a ship layout keeps the bindings and goes on following the game", async ({ app, page }) => {
  const l = await helper(page);
  await ready(app, page);
  await use(page);
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  await page.evaluate(() => { closeWizard(); addPreset("ship-aegis-gladius"); });
  expect(await page.evaluate(() => profile.widgets.filter(w => w.game).length)).toBe(4);
  l.send(binds({ fwd: job("3344:0201", 2, 6) }));
  await expect.poll(() => page.evaluate(() => profile.widgets.find(isFwdControl).axes)).toEqual({ a: 6 });
});

// AdobeWan, 2026-12-22, on a PC that already had a layout: "it didn't offer to auto-bind". The welcome opens only on a first
// run, so a pilot who updates gets the offer in a bar over the editor instead.
const mine = () => ({ ver: 3, savedAt: 1, settings: {}, widgets: [{ id: "r1", type: "axis", label: "Roll", orient: "c", x: 300, y: 300, match: RIGHT.id, nth: 0, axes: { a: 4 }, inv: {} }] });

test("a pilot who already has a layout is offered it in the editor, and one press sets it up in a new profile", async ({ app, page }) => {
  const l = await helper(page);
  await ready(app, page, { profile: mine() });
  const bar = page.locator("#binds-offer");
  await expect(bar).toBeVisible();
  expect(l.opened, "nothing connects before the pilot says yes").toBe(0);
  const fits = () => bar.evaluate(b => { const r = b.getBoundingClientRect(), k = b.querySelector("[data-binds=yes]").getBoundingClientRect(), t = document.querySelector("#toolbar").getBoundingClientRect(); return [(r.width / innerWidth).toFixed(2), k.right < r.right, r.top > t.bottom]; });
  for (const [width, height] of [[3840, 2160], [1920, 1080]]) {   // it kept its 1080p width on 4K, and cut the button's text off
    await page.setViewportSize({ width, height }); await expect.poll(fits).toEqual(["0.27", true, true]);
  }
  await bar.getByRole("button", { name: "Use My Star Citizen Bindings" }).click();
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  await expect(page.locator("#wiz-review small", { hasText: "from Star Citizen" })).toHaveCount(4);
  await expect(bar).toBeHidden();
  expect(await page.evaluate(() => profile.layouts.list.length), "the old profile is still there").toBe(2);
  await app.flushSave(); await app.reload("?edit");
  await expect(bar).toBeHidden();
});

test("the offer: Not Now ends it for good", async ({ app, page }) => {
  await ready(app, page, { profile: mine() });
  await page.click("#binds-offer [data-binds=no]");
  await expect(page.locator("#binds-offer")).toBeHidden();
  expect(await app.toast()).toContain("New From Template");
  await app.reload("?edit");
  await expect(page.locator("#binds-offer")).toBeHidden();
});

test("the offer says when Link isn't running; leaving the editor stops waiting, and it is offered again", async ({ app, page }) => {
  await page.routeWebSocket(BINDS, ws => ws.close());
  await ready(app, page, { profile: mine() });
  await expect(page.locator("#binds-offer")).toContainText("Nothing leaves your PC");
  await page.click("#binds-offer [data-binds=yes]");
  await expect(page.locator("#binds-offer-text")).toContainText("Link isn't running");
  await page.evaluate(() => setEditing(false));
  expect(await page.evaluate(() => [gb.want, gameCfg.on])).toEqual([false, false]);
  await page.evaluate(() => setEditing(true));
  await expect(page.locator("#binds-offer-text")).toContainText("straight from the game");
  // Closed for good while it waited: the next start offers it again.
  await page.click("#binds-offer [data-binds=yes]");
  await expect(page.locator("#binds-offer-text")).toContainText("Link isn't running");
  await app.reload("?edit");
  await expect(page.locator("#binds-offer")).toBeVisible();
});

// AdobeWan, 2026-12-22: "make the 'use star citizen bindings' more prominent, it should be the easiest way to do it."
// AdobeWan, 2026-12-25: "I'm a little concerned that the alternate paths are de-emphasized on page 1. Either you run the
// exe, which right now is a little risky since they don't know they can trust me, or you can bind manually."
test("the welcome puts it first and focused, with Set Up by Hand beside it at the same size, and it answers the game", async ({ app, page }) => {
  await helper(page);
  await ready(app, page, { storage: { "joi.game": "" } });
  await expect(page.locator("#welcome-games")).toBeHidden();
  const go = page.locator("#welcome-binds-go");
  await expect(go).toBeFocused();
  await expect(page.locator("#binds-offer"), "a first run has the welcome instead of the bar").toBeHidden();
  await expect(page.locator("#welcome button.primary:visible")).toHaveText(["Use My Star Citizen Bindings", "Set Up by Hand"]);
  const [a, b] = await Promise.all(["#welcome-binds-go", "#welcome-hand-go"].map(s => page.locator(s).boundingBox()));
  expect([b.y, b.width, b.height]).toEqual([a.y, a.width, a.height]);
  await expect(page.locator("#welcome-binds"), "said before it is opened, not by Windows after").toContainText("isn't signed");
  await expect(page.locator("#welcome-by-hand")).toContainText("No Other App Needed", { ignoreCase: true });
  await use(page);
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  expect(await page.evaluate(() => gameType)).toBe("space");
});

// AdobeWan, 2026-12-23: "after I let it use my star citizen bindings it doesn't have me pick a look/feel or choose auto.
// This is supposed to be a self guided, intuitive wizard". Only an empty profile went on to Step 2; a pilot with a layout
// gets a new profile, and setup ended on the check. Since 2026-12-24 the step after it is Pick Your Ship.
async function offer(app, page, first = binds(), devices = [LEFT, RIGHT, PEDALS]) {
  const l = await helper(page, first);
  await app.open({ devices, profile: mine(), query: "?edit", storage: { "joi.tips": JSON.stringify({ tour: true, groups: true }) } });
  await expect(page.locator("#binds-offer")).toContainText("Nothing leaves your PC");
  await page.click("#binds-offer [data-binds=yes]");
  return l;
}
const toShip = async page => {
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  await expect(page.locator("#wiz-body .setup-steps [aria-current]")).toHaveText("Check Your Controls");
  await page.click('#wizard [data-fork="next"]');
  await expect(page.locator("#ships-title")).toHaveText("Which Ship Do You Fly?");
};

test("with a layout already: the bindings go on to Pick Your Ship, which uses the same new profile", async ({ app, page }) => {
  await offer(app, page);
  await toShip(page);
  if (!await page.locator("#ships-makers").isVisible()) await page.click("#ships [data-setup=hand]");
  await page.click("#ships [data-ship-maker=drake]"); await page.click('#ships-list [data-ship-pick="ship-drake-buccaneer"]');
  await page.click("#ships [data-ships=next]");
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  expect(await page.evaluate(() => [profile.layouts.list.length, activeLayout().preset, profile.widgets.filter(w => w.game).length])).toEqual([2, "ship-drake-buccaneer", 4]);
});

test("with a layout already: Let Telemetry Pick sets up the ship, and that setup is the one its seat loads", async ({ app, page }) => {
  let ws = null;
  await page.routeWebSocket(/^ws:\/\/localhost:2943\/?$/, s => { ws = s; s.onMessage(() => {}); s.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "0.2.0" })); });
  await offer(app, page);
  // An older profile of the pilot's, for the same ship.
  await page.evaluate(() => { const e = profile.layouts.list.find(o => o.id !== profile.layouts.active); e.preset = "ship-origin-m80"; });
  await toShip(page);
  await page.click("#ships [data-ships=next]");   // Let Telemetry Pick My Ship is already picked
  await expect.poll(() => !!ws).toBe(true);
  ws.send(JSON.stringify({ t: "status", s: "connected" }));
  ws.send(JSON.stringify({ t: "seat", state: "seated", role: "pilot", cls: "ORIG_M80", name: "M80", maker: "Origin Jumpworks", vtype: "spaceship" }));
  await expect(page.locator("#wiz-title")).toHaveText("You're Set in Your Origin M80");
  const at = () => page.evaluate(() => { const m80 = SHIP_TEMPLATES.find(t => t.id === "ship-origin-m80"); return [linkProfileFor(m80).id === activeLayout().id, profile.widgets.filter(w => w.game).length]; });
  expect(await at()).toEqual([true, 4]);
  // From another profile, the seat still finds the setup from the game, not the older one listed before it.
  expect(await page.evaluate(() => { const id = activeLayout().id, other = profile.layouts.list.find(o => o.id !== id); addPreset("ship-aegis-gladius"); profile.layouts.list.sort((a, b) => (b === other) - (a === other)); return linkProfileFor(SHIP_TEMPLATES.find(t => t.id === "ship-origin-m80")).id === id; })).toBe(true);
});

test("with a layout already: identical sticks and a job the file can't give still go on to Pick Your Ship", async ({ app, page }) => {
  const t = "3344:0201";
  await offer(app, page, binds({ pitch: job(t, 1, 1), yaw: job(t, 1, 0), fwd: null }), [LEFT, LEFT, PEDALS]);
  await expect(page.locator("#wiz-title")).toHaveText("Move the Stick You Use for Pitch and Yaw");
  await expect(page.locator("#wiz-body .setup-steps [aria-current]")).toHaveText("Check Your Controls");
  await app.frames(4);   // the sticks at rest first
  await set(app, 1, { 0: 1 });
  await expect(page.locator("#wiz-body .kicker")).toHaveText("Bind Inputs · 1 of 1 · Throttle");
  await page.click('#wiz-body button:has-text("I Don\'t Use This")');
  await toShip(page);
});

test("half filled: the first question says what came from the game and why the rest is asked", async ({ app, page }) => {
  await helper(page, binds({ fwd: null, yaw: null }));
  await ready(app, page);
  await use(page);
  const from = page.locator("#wiz-from-game");
  await expect(from).toHaveText("Strafe, Roll and Pitch came from Star Citizen. Throttle and Yaw couldn't be read there (maybe on a button, a hat or a key), so show them here.");
  await page.click('#wiz-body button:has-text("Skip for Now")');
  await expect(from, "said once").toHaveCount(0);
});

test("still no answer after a few seconds: what to check, and Set Up by Hand, in OBS and In-Game", async ({ app, page }) => {
  await page.routeWebSocket(BINDS, ws => ws.close());
  await ready(app, page);
  await page.evaluate(() => { window.__realSet = setTimeout; window.setTimeout = (f, ms, ...a) => __realSet(f, ms === 6000 ? 1200 : ms, ...a); });
  await use(page);
  const st = page.locator("#welcome-binds-status");
  await expect(st).toContainText("Link isn't running");
  await expect(st).toContainText("Look for its icon in the tray");
  await expect(st).toContainText("Set Up by Hand works without it");
  await page.click("#welcome-hand-go");
  expect(await page.evaluate(() => [gb.want, gb.slow])).toEqual([false, false]);
  await page.addInitScript(() => { window.ipc = { postMessage() {} }; });
  await app.reload("?ingame&edit");
  await page.evaluate(() => { openWelcome("first"); window.__realSet = setTimeout; window.setTimeout = (f, ms, ...a) => __realSet(f, ms === 6000 ? 1200 : ms, ...a); });
  await use(page);
  await expect(st).toHaveText("Looking for Star Citizen's controls\u2026");
  await expect(st).toContainText("Another copy of Stay On Target may be in the way");
  await expect(st).not.toContainText("Link");
});

test("closed at the identical sticks question: nothing changed, and it says how to start again", async ({ app, page }) => {
  const t = "3344:0201";
  await helper(page, binds({ pitch: job(t, 1, 1), yaw: job(t, 1, 0) }));
  await app.open({ devices: [LEFT, LEFT, PEDALS], query: "?edit" });
  await use(page);
  await expect(page.locator("#wiz-title")).toHaveText("Move the Stick You Use for Pitch and Yaw");
  await page.keyboard.press("Escape");
  await expect(page.locator("#toast")).toContainText("Pick a Template, in the panel, starts it again");
  await expect(page.locator("#panel button", { hasText: "Pick a Template" })).toBeVisible();
  expect(await page.evaluate(() => [gameCfg.on, profile.widgets.length])).toEqual([false, 0]);
});

// Half a stick from the file: only the job it lacks is asked, one move, and the one it has stays bound and shown.
const half = async (app, page, o, opts) => { await helper(page, binds(o)); await ready(app, page, opts); await use(page); };
const throwOn = (app, slot, axis) => app.play(h.throwAxis(slot, 5, axis, 0, 1), 30);
const btn = (page, name) => page.locator("#wiz-body .actions button", { hasText: name });

test("pitch from the file and no yaw: one move, for yaw only, on the same stick", async ({ app, page }) => {
  await half(app, page, { yaw: null });
  await expect(page.locator("#wiz-body .kicker")).toHaveText("Bind Inputs \u00b7 1 of 1 \u00b7 Pitch / Yaw");
  await expect(page.locator("#wiz-title")).toHaveText("Yaw toward the target on the right of the box");
  await expect(page.locator("#wiz-body .step.done")).toHaveText("Pitch up");
  await expect(page.locator("#wiz-has")).toContainText("Pitch is set up already, on Right Stick. Yaw can be on that or on another device.");
  await set(app, 1, { 2: 0.01 });   // it reports once at rest first
  await set(app, 1, { 1: 1 });   // its pitch again: not the move asked for, and the widget shows it live
  await expect(page.locator("#wiz-hint")).toContainText("That was Pitch up again");
  await expect(page.locator("#wiz-read")).toContainText("PIT  100%");
  await set(app, 1, { 1: 0 });
  await throwOn(app, 1, 0);
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  expect((await widgets(page))["Pitch / Yaw"]).toMatchObject({ match: RIGHT.id, axes: { x: 0, y: 1 }, inv: { x: false, y: false } });
});

test("pitch from the file and yaw shown on the pedals: it asks, then two widgets, and pitch still follows the game", async ({ app, page }) => {
  const l = await helper(page, binds({ yaw: null }));
  await ready(app, page, { confirm: true });
  await use(page);
  await expect(page.locator("#wiz-title")).toHaveText("Yaw toward the target on the right of the box");
  await throwOn(app, 2, 1);
  await expect(page.locator("#wiz-title")).toHaveText("Is This the Right Control?");
  await expect(page.locator("#wiz-body")).toContainText("This is on T-Rudder, and pitch is on Right Stick.");
  await btn(page, "Try Again").click();
  await expect(page.locator("#wiz-title")).toHaveText("Yaw toward the target on the right of the box");
  await throwOn(app, 2, 1);
  await expect(page.locator("#wiz-use")).toBeEnabled();
  await btn(page, "Use This").click();
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  const w = await widgets(page);
  expect(w["Yaw"]).toMatchObject({ type: "axis", match: PEDALS.id, axes: { a: 1 } }); expect(w["Yaw"].game).toBeUndefined();
  expect(w["Pitch"]).toMatchObject({ type: "axis", match: RIGHT.id, axes: { a: 1 }, game: "pitch=3344:40c8#0/1+" });
  l.send(binds({ yaw: null, pitch: job("3344:40c8", 1, 4) }));
  await expect.poll(async () => (await widgets(page))["Pitch"].axes).toEqual({ a: 4 });
});

test("strafe up / down from the file and no left / right: Skip keeps it shown and says what is left; Back asks only that again", async ({ app, page }) => {
  await half(app, page, { lr: null, fwd: null });
  await expect(page.locator("#wiz-title")).toHaveText("Strafe toward the target on the right of the box");
  await btn(page, "Skip for Now").click();
  await expect(page.locator("#wiz-body .kicker")).toHaveText("Bind Inputs \u00b7 2 of 2 \u00b7 Throttle");
  await btn(page, "Previous Step").click();
  await expect(page.locator("#wiz-title")).toHaveText("Strafe toward the target on the right of the box");
  await expect(page.locator("#wiz-has")).toContainText("Strafe Up / Down is set up already");
  await btn(page, "Skip for Now").click(); await btn(page, "I Don't Use This").click();
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  const row = page.locator("#wiz-review li", { hasText: "Strafe" });
  await expect(row).toContainText("Strafe Left / Right Not Set Up");
  expect((await widgets(page))["Strafe"]).toMatchObject({ type: "stick", match: LEFT.id, axes: { y: 1 }, inv: { y: true } });
  // Later, from the list: still that one job.
  await row.getByRole("button", { name: "Bind" }).click();
  await throwOn(app, 0, 4);
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  expect((await widgets(page))["Strafe"].axes).toEqual({ x: 4, y: 1 });
});

test("I Don't Use This on the missing half drops that job only: pitch stays, on a bar of its own", async ({ app, page }) => {
  await half(app, page, { yaw: null });
  await btn(page, "I Don't Use This").click();
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  const w = await widgets(page);
  expect(Object.keys(w).sort()).toEqual(["Pitch", "Roll", "Strafe", "Throttle"]);
  expect(w["Pitch"]).toMatchObject({ type: "axis", match: RIGHT.id, axes: { a: 1 }, game: "pitch=3344:40c8#0/1+" });
  await btn(page, "Back").click();
  await expect(page.locator("#wiz-title")).toHaveText("Yaw toward the target on the right of the box");
  expect((await widgets(page))["Pitch / Yaw"]).toMatchObject({ type: "stick", axes: { y: 1 } });
});

test("a skipped half is still known after a restart, and the game filling it in later completes the stick", async ({ app, page }) => {
  const l = await helper(page, binds({ yaw: null }));
  await ready(app, page); await use(page);
  await btn(page, "Skip for Now").click();
  await page.click('#wizard [data-fork="next"]'); await page.click("#ships [data-setup=own]");
  await expect(page.locator("#wiz-left")).toContainText("Not set up yet: Yaw.");
  await h.clickAction(page, "Edit My Layout");
  await app.flushSave(); await app.reload("?edit");
  await expect(page.locator("#home-status")).toContainText("1 not bound yet");
  l.send(binds());
  await expect.poll(async () => (await widgets(page))["Pitch / Yaw"].axes).toEqual({ x: 0, y: 1 });
  await expect(page.locator("#home-status")).toContainText("all bound");
});

// AdobeWan, 2026-12-28: "can you include my star citizen in game saturation in the % calculations?" (Saturation Only).
// AdobeWan, 2027-01-02: "Incorporate the saturation and curves of all inputs from Star Citizen Settings" (Dot and Number Follow).
test("the game's curves shape widgets bound from the game after saturation, hold without Link, and have a switch", async ({ app, page }) => {
  const curved = { fwd: { ...JOBS.fwd, c: 2 }, lr: { ...JOBS.lr, s: 0.8, c: 2 }, updown: { ...JOBS.updown, c: [[0, 0], [0.5, 0.1], [1, 1]] }, yaw: { ...JOBS.yaw, c: [[0.5, 9]] } }, l = await helper(page, binds(curved));
  await ready(app, page);
  await use(page);
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  await page.evaluate(() => { closeWizard(); const w = profile.widgets.find(o => o.label === "Strafe"), own = JSON.parse(JSON.stringify(w)); delete own.game; own.id = "own"; own.label = "By Hand"; profile.widgets.push(own); save(); rebuildAll(); });
  const strafe = async () => [await shows(page, "Strafe", "x"), await shows(page, "Strafe", "y")];
  await set(app, 0, { 0: -0.4, 1: 0.75 });
  expect(await strafe(), "half of 80%, squared, to the left; between two points, inverted").toEqual([-25, -55]);
  expect(await shows(page, "By Hand", "x"), "bound by hand: the stick's own travel").toBe(-40);
  await set(app, 0, { 0: 0.9, 1: -1 });
  expect(await strafe(), "full is still full").toEqual([100, 100]);
  await set(app, 1, { 0: 0.5 }); await set(app, 2, { 0: -0.5 });
  expect([await shows(page, "Pitch / Yaw", "x"), await shows(page, "Throttle", "a")], "no real curve on yaw; 2 on the throttle").toEqual([50, 25]);
  await page.evaluate(() => { gb.ws.onclose = null; gameDisconnect(); });
  await app.flushSave(); await app.reload("?edit");
  await set(app, 2, { 0: -0.5 });
  expect(await shows(page, "Throttle", "a"), "after a restart").toBe(25);
  await page.click('#toolbar [data-act="settings"]');
  await page.click("#panel .sec-t:has-text('Star Citizen Bindings')");
  await expect.poll(() => page.evaluate(() => gb.status)).toBe("ok");
  await expect(page.locator("#game-curves-now")).toHaveText("In your controls file: Strafe Left / Right and Throttle 2, Strafe Up / Down custom.");
  await page.locator("#sec-s-binds .lab", { hasText: "Match In-Game Curves" }).click();
  expect(await shows(page, "Throttle", "a"), "switched off").toBe(50);
  await page.locator("#sec-s-binds .lab", { hasText: "Match In-Game Curves" }).click();
  l.send(binds());
  await expect(page.locator("#game-curves-now")).toContainText("no curve for the controls you fly with");
  expect(await shows(page, "Throttle", "a"), "set back to a straight line in the game").toBe(50);
});

// AdobeWan, 2027-01-02: "make 'match in-game curves and saturations' a checkbox on the bindings confirmation screen".
test("Check Your Controls has one checkbox for curves and saturation, in step with the two switches in Settings", async ({ app, page }) => {
  await helper(page, binds({ lr: { ...JOBS.lr, s: 0.8 }, fwd: { ...JOBS.fwd, c: 2 } }));
  await ready(app, page);
  await use(page);
  const box = page.locator("#game-tune"), reads = async () => [await shows(page, "Strafe", "x"), await shows(page, "Throttle", "a")];
  await expect(box).toBeChecked();
  await expect(page.locator("#game-tune-now")).toHaveText("In your controls file: saturation Strafe Left / Right 80%; curves Throttle 2.");
  await set(app, 0, { 0: 0.4 }); await set(app, 2, { 0: -0.35 });
  await expect(page.locator("#wiz-review li", { hasText: "Throttle" }).locator(".tick"), "a third of the way is enough, curve or not").toHaveText("Working");
  await set(app, 2, { 0: -0.5 });
  expect(await reads(), "a new setup: both on").toEqual([50, 25]);
  await page.locator("label[for=game-tune]").click();
  expect(await reads(), "off: the hand's own travel").toEqual([40, 50]);
  await page.evaluate(() => { gameCfg.sat = true; renderWiz(); });
  expect(await box.evaluate(b => [b.checked, b.indeterminate]), "only one of the two is on").toEqual([false, true]);
  await expect(page.locator("#game-tune-now")).toContainText("Only saturation is on now.");
  await box.click();
  expect(await reads(), "one press turns both on").toEqual([50, 25]);
  await box.click();
  await page.evaluate(() => closeWizard());
  await app.flushSave(); await app.reload("?edit");
  await page.click('#toolbar [data-act="settings"]');
  await page.click("#panel .sec-t:has-text('Star Citizen Bindings')");
  for (const n of ["Saturation", "Curves"]) await expect(page.locator(`#sec-s-binds [aria-label="Match In-Game ${n}"]`), "kept, and Settings agrees").not.toBeChecked();
});

test("a layout bound from the game before curves moves as it did, until What's New turns them on", async ({ app, page }) => {
  await helper(page, binds({ fwd: { ...JOBS.fwd, c: 2 } }));
  await ready(app, page);
  await use(page);
  await page.evaluate(() => { closeWizard(); delete profile.settings.gameCurves; save(); localStorage.setItem("joi.seenVersion", "3.5.0"); localStorage.setItem("joi.seenBuild", "000000"); });
  await app.flushSave(); await app.reload("?edit");
  await expect.poll(() => page.evaluate(() => gb.status)).toBe("ok");
  await set(app, 2, { 0: -0.5 });
  expect(await shows(page, "Throttle", "a")).toBe(50);
  await page.locator("#news .lab", { hasText: "Match In-Game Curves" }).click();
  expect(await shows(page, "Throttle", "a")).toBe(25);
});

test("the game's saturation counts on widgets bound from the game, holds without Link, and has one off switch", async ({ app, page }) => {
  const sat = { lr: { ...JOBS.lr, s: 0.85 }, updown: { ...JOBS.updown, s: 0.85 } }, l = await helper(page, binds(sat));
  await ready(app, page);
  await use(page);
  await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
  await page.evaluate(() => { closeWizard(); const w = profile.widgets.find(o => o.label === "Strafe"), own = JSON.parse(JSON.stringify(w)); delete own.game; own.id = "own"; own.label = "By Hand"; profile.widgets.push(own); save(); rebuildAll(); });
  await set(app, 0, { 0: 0.425, 1: -0.9 });
  expect([await shows(page, "Strafe", "x"), await shows(page, "Strafe", "y")], "half of 85%, and past it").toEqual([50, 100]);
  expect(await shows(page, "By Hand", "x"), "bound by hand: the stick's own travel").toBe(43);
  await set(app, 1, { 0: 0.85 });
  expect(await shows(page, "Pitch / Yaw", "x"), "no saturation set on this stick").toBe(85);
  await page.evaluate(() => { gb.ws.onclose = null; gameDisconnect(); });
  expect(await shows(page, "Strafe", "x"), "Link closed").toBe(50);
  await page.evaluate(() => gameConnect());
  await expect.poll(() => page.evaluate(() => gb.status)).toBe("ok");
  await page.click('#toolbar [data-act="settings"]');
  await page.click("#panel .sec-t:has-text('Star Citizen Bindings')");
  await expect(page.locator("#game-sat-now")).toHaveText("In your controls file: Strafe 85%.");
  await page.locator("#sec-s-binds .lab", { hasText: "Match In-Game Saturation" }).click();
  expect(await shows(page, "Strafe", "x"), "switched off").toBe(43);
  await page.locator("#sec-s-binds .lab", { hasText: "Match In-Game Saturation" }).click();
  l.send(binds());
  await expect(page.locator("#game-sat-now")).toContainText("no saturation below 100%");
  expect(await shows(page, "Strafe", "x"), "set back to 100% in the game").toBe(43);
});
