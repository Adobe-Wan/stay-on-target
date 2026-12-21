// Which Ship Is This?: after Capture Cockpit, the picture is compared with a fingerprint of each cockpit. A bar under
// the toolbar offers to set the profile up for a ship; it blocks nothing. Choose Ship opens the one Ships list, with the closest ships marked. Picking one adds that cockpit's keep-clear zones and maker colors and moves the
// widgets already on screen to where they fit; an empty profile gets the ship's own layout. Nothing happens without
// the pick, and one Ctrl+Z puts everything back.
//
// The fixture pictures are AdobeWan's screenshots, zoomed 10 %, shifted and recolored, so they are not the pictures
// the fingerprints were made from. They are still the same view; other fields of view are not verified here.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

const shot = name => "data:image/jpeg;base64," + fs.readFileSync(path.join(__dirname, "fixtures", "cockpits", name + ".jpg")).toString("base64");
const VID = h.DEV.virpil().id;
const bound = (o) => ({ match: VID, nth: 0, inv: {}, accent: "#4fd1ff", text: "#ffffff", bg: "#121212", ...o });
// A bound HOSAS with pedals, in a row at the bottom center, as the flight inputs step leaves it.
const hosasPedals = () => ({ ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [
  bound({ id: "st", type: "stick", label: "Strafe", axisNames: "strafe", x: 700, y: 900, axes: { x: 0, y: 1 } }),
  bound({ id: "th", type: "axis", label: "Throttle", x: 860, y: 900, axes: { a: 2 } }),
  bound({ id: "ro", type: "axis", label: "Roll", orient: "c", x: 940, y: 940, axes: { a: 3 } }),
  bound({ id: "pe", type: "pedals", label: "Pedals", x: 920, y: 860, axes: { l: 4, r: 5 } }),
  bound({ id: "py", type: "stick", label: "Pitch / Yaw", axisNames: "flight", x: 1060, y: 900, axes: { x: 6, y: 7 } })] });
const empty = () => ({ ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] });
const capture = (page, name) => page.evaluate(src => useCapture(src, "your screenshot"), shot(name));
// Capture, then take the offer: the dialog with the closest ships opens.
const captureAndChoose = async (page, name) => { await capture(page, name); await page.click("#ship-offer [data-offer=choose]"); await expect(page.locator("#ships")).toHaveClass(/open/); };
const state = page => page.evaluate(() => ({ zones: (profile.settings.zones || []).length, theme: profile.settings.theme,
  widgets: profile.widgets.map(w => ({ id: w.id, x: w.x, y: w.y, accent: w.accent, match: w.match, axes: w.axes, size: [boxOf(w).w, boxOf(w).h] })) }));

test.use({ viewport: { width: 1920, height: 1080 } });

test("every ship has a fingerprint of the right size", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  // The 20 ships captured on 2026-12-15 are the ones with keep-clear zones and fingerprints; the 51 captured on
  // 2026-12-16 are ship layouts only, not yet recognized from a capture.
  const bad = await page.evaluate(() => SHIP_TEMPLATES.filter(sh => sh.zones.length && (!(SHIP_SIGS[sh.id] || []).length || SHIP_SIGS[sh.id].some(t => atob(t).length !== SIG_W * SIG_H + SIG_HUES))).map(sh => sh.id));
  expect(bad).toEqual([]);
  expect(await page.evaluate(() => SHIP_TEMPLATES.filter(sh => sh.zones.length).length)).toBe(20);
  expect(await page.evaluate(() => Object.keys(SHIP_SIGS).filter(id => !SHIP_TEMPLATES.some(sh => sh.id === id)))).toEqual([]);
});

for (const [file, name] of [["arrow", "Anvil Arrow"], ["cutlass-black", "Drake Cutlass Black"], ["gladius", "Aegis Gladius"]]) {
  test(`a zoomed, recolored ${name} screenshot is guessed first`, async ({ app, page }) => {
    await app.open({ query: "?edit" });
    const g = await page.evaluate(async src => { const g = await guessShip(src); return { names: g.top.map(t => t.ship.name), sure: g.sure }; }, shot(file));
    expect(g.names.length).toBe(3);
    expect(g.names[0]).toBe(name);
    expect(g.sure).toBe(true);
  });
}

test("a capture on an empty profile asks which ship it is; picking one starts that ship's layout", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await capture(page, "arrow");
  await expect(page.locator("#ship-offer")).toBeVisible();
  // A sure match names the ship (AdobeWan, 2026-12-18: "[X] ship detected, load this layout?")
  await expect(page.locator("#ship-offer-text")).toHaveText("Anvil Arrow detected. Load this layout?");
  await expect(page.locator("#ship-offer button:visible")).toHaveText(["Load Layout", "Choose Another", "Not Now"]);
  await expect(page.locator("#ships")).not.toHaveClass(/open/);   // nothing is in the way until the pilot asks
  await page.click("#ship-offer [data-offer=choose]");
  await expect(page.locator("#ship-offer")).toBeHidden();
  // Choose Ship opens the same Ships window the toolbar does (one list of ships), with the closest guesses marked.
  await expect(page.locator("#ships")).toHaveClass(/open/);
  await expect(page.locator("#ships-title")).toHaveText("Which Ship Is This?");
  await expect(page.locator("#ships-lead")).toContainText("Closest guesses, marked below: Anvil Arrow,");
  await expect(page.locator("#ships-list button.guess")).toHaveCount(3);
  await expect(page.locator("#ships-list button.guess[data-ship-pick=ship-anvil-arrow]")).toBeFocused();
  await page.locator("#ships-list [data-ship-pick=ship-anvil-arrow]").click();
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  expect(await page.evaluate(() => [activeLayout().name, profile.widgets.map(w => w.label), profile.settings.zones.length, profile.settings.theme]))
    .toEqual(["Anvil Arrow", ["Roll", "Strafe", "Pitch / Yaw", "THR"], 6, "anvil"]);
  // No Bind Inputs after placing (spec, 2026-12-18): the Group shows how many are left to bind
  await expect(page.locator("#wizard")).toBeHidden();
  await expect(page.locator("#layers .tobind").first()).toHaveText("4 to bind");
});

test("with a bound HOSAS and pedals, picking the ship keeps every widget and binding and moves the group to fit", async ({ app, page }) => {
  await app.open({ profile: hosasPedals(), devices: [h.DEV.virpil()], query: "?edit" });
  const before = await state(page);
  await captureAndChoose(page, "cutlass-black");
  await expect(page.locator("#ships-lead")).toContainText("moves your widgets where they fit that cockpit");
  await page.locator("#ships-list [data-ship-pick=ship-drake-cutlass-black]").click();
  const after = await state(page);
  expect(after.zones).toBe(9); expect(after.theme).toBe("drake");
  expect(after.widgets.map(w => [w.id, w.match, w.axes, w.size])).toEqual(before.widgets.map(w => [w.id, w.match, w.axes, w.size]));
  expect(new Set(after.widgets.map(w => w.accent))).toEqual(new Set(["#e9a23b"]));
  // The group moved as one: every widget by the same amount (to the 4 px grid), to where the Cutlass's own row sits: its
  // left console at the bottom edge, off the window (AdobeWan, 2026-12-21). On the bottom edge a small overlap with a
  // zone is the rule (applyShipHere), so this pilot's five widgets, wider than the ship's own four, may touch the screen
  // beside it; they never move up into the window to dodge it.
  const d = after.widgets.map((w, i) => [w.x - before.widgets[i].x, w.y - before.widgets[i].y]);
  for (const [dx, dy] of d) { expect(Math.abs(dx - d[0][0])).toBeLessThanOrEqual(4); expect(Math.abs(dy - d[0][1])).toBeLessThanOrEqual(4); }
  expect(d[0][0]).toBeLessThan(-500);
  expect(d[0][1]).toBeGreaterThanOrEqual(0);
  expect(await page.evaluate(() => [profile.widgets.every(w => w.x % 4 === 0 && w.y % 4 === 0), profile.layouts.list.length])).toEqual([true, 1]);
  // One Ctrl+Z puts the places, the colors and the zones back.
  await page.keyboard.press("Control+z");
  expect(await state(page)).toEqual(before);
});

test("Not Now changes nothing, and the same profile is not asked again", async ({ app, page }) => {
  await app.open({ profile: hosasPedals(), devices: [h.DEV.virpil()], query: "?edit" });
  const before = await state(page);
  await capture(page, "gladius");
  await expect(page.locator("#ship-offer")).toBeVisible();
  // The bar blocks nothing: the toolbar still takes a click while it shows.
  await page.click("#toolbar [data-act=profiles]");
  await expect(page.locator("#panel h3")).toHaveText("Profiles");
  await page.click("#ship-offer [data-offer=no]");
  await expect(page.locator("#ship-offer")).toBeHidden();
  expect(await state(page)).toEqual(before);
  await capture(page, "gladius");
  await page.waitForTimeout(600);
  await expect(page.locator("#ship-offer")).toBeHidden();
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
});

test("Choose Ship lists every ship once, in the one Ships window, with the guesses marked", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await captureAndChoose(page, "gladius");
  const ids = await page.evaluate(() => [...document.querySelectorAll("#ships-list button")].map(b => b.dataset.shipPick));
  expect(ids.length).toBe(await page.evaluate(() => SHIP_TEMPLATES.length)); expect(new Set(ids).size).toBe(ids.length);
  await expect(page.locator("#ships-list button.guess")).toHaveCount(3);
  await expect(page.locator("#ships-list button.guess[data-ship-pick=ship-aegis-gladius]")).toHaveAttribute("aria-label", "Aegis Gladius, closest guess 1");
  expect(await page.locator("#ship-dlg").count()).toBe(0);   // the old 20-ship dialog is gone
  await page.keyboard.press("Escape");
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  expect(await page.evaluate(() => [profile.widgets.length, (profile.settings.zones || []).length])).toEqual([0, 0]);
  // The toolbar's Ships button opens the same window without guesses.
  await page.click("#ships-btn");
  await expect(page.locator("#ships-title")).toHaveText("Which Ship Do You Fly?");
  await expect(page.locator("#ships-list button.guess")).toHaveCount(0);
});

test("a profile that already has keep-clear zones is not asked", async ({ app, page }) => {
  const p = hosasPedals(); p.settings.zones = [{ x: 0.1, y: 0.1, w: 0.2, h: 0.2 }];
  await app.open({ profile: p, devices: [h.DEV.virpil()], query: "?edit" });
  await capture(page, "arrow");
  await page.waitForTimeout(600);
  await expect(page.locator("#ship-offer")).toBeHidden();
  expect((await state(page)).zones).toBe(1);
});

test("a picture that is nothing like a cockpit (black, or flat color) is not asked about", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  for (const fill of ["#000000", "#24303c", "#ffffff"]) {
    await page.evaluate(fill => { const c = document.createElement("canvas"); c.width = 640; c.height = 360; const g = c.getContext("2d"); g.fillStyle = fill; g.fillRect(0, 0, 640, 360); useCapture(c.toDataURL("image/png"), "your screenshot"); }, fill);
    await page.waitForTimeout(400);
    await expect(page.locator("#ship-offer"), fill).toBeHidden();
  }
});

test("the offer goes away when the pilot switches profile or leaves Edit Mode", async ({ app, page }) => {
  await app.open({ profile: hosasPedals(), devices: [h.DEV.virpil()], query: "?edit" });
  await capture(page, "arrow");
  await expect(page.locator("#ship-offer")).toBeVisible();
  await page.keyboard.press("e");
  await expect(page.locator("#ship-offer")).toBeHidden();
  await page.keyboard.press("e");
  await expect(page.locator("#ship-offer")).toBeVisible();
  await page.evaluate(() => addBlankLayout());
  await expect(page.locator("#ship-offer")).toBeHidden();
});

test("Load My Own Screenshot takes the same path as a paste: re-encoded, and the ship offered", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.setInputFiles("#ref-in", { name: "arrow.jpg", mimeType: "image/jpeg", buffer: fs.readFileSync(path.join(__dirname, "fixtures", "cockpits", "arrow.jpg")) });
  await expect(page.locator("#ship-offer")).toBeVisible();
  await expect(page.locator("#ship-offer-text")).toHaveText("Anvil Arrow detected. Load this layout?");
  expect(await page.evaluate(() => refImage.startsWith("data:image/jpeg;base64,"))).toBe(true);
});

// AdobeWan, 2026-12-18: "after a user captures their cockpit, do [X] ship detected, load this layout? Followed by the
// above style selection": Load Layout opens the Look window on the left with the ship's layout live on the capture.
test("Load Layout after a capture opens the Look window on the left with a live preview; Cancel leaves the profile empty", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await capture(page, "arrow");
  await page.click("#ship-offer [data-offer=load]");
  await expect(page.locator("#ships")).toHaveClass(/side/);
  await expect(page.locator("#ships-title")).toHaveText("Choose a Look for the Arrow");
  expect(await page.evaluate(() => [profile.widgets.length, activeLayout().look])).toEqual([4, "panel"]);
  const cap = await page.evaluate(() => refImage);
  expect(cap.startsWith("data:image/")).toBe(true);   // the pilot's own capture stays behind the preview
  await page.click('#ships-step [data-look="proj"]');
  expect(await page.evaluate(() => activeLayout().look)).toBe("proj");
  await page.click("#ships [data-ships=close]");
  expect(await page.evaluate(c => [profile.widgets.length, refImage === c], cap)).toEqual([0, true]);
});
