// The Ship Layouts wizard (design spec, 2026-12-18): Ship, Look, then Place only when the profile already has
// widgets. Thumbnails, a forgiving search, arrow keys with one tab stop, Cancel saves nothing, and placing is one
// Undo step. After placing, the ship's group is selected, Layers says how many are left to bind, and the Look lives on
// that group's row.
const { test, expect } = require("./fixtures/app");
test.use({ viewport: { width: 1920, height: 1080 } });
const empty = () => ({ ver: 3, savedAt: 1, settings: {}, widgets: [] });
const next = page => page.click("#ships [data-ships=next]");
const ids = page => page.evaluate(() => [...document.querySelectorAll("#ships-list [data-ship-pick]")].map(b => b.dataset.shipPick));

test("three clicks on an empty profile: ship, Next, Next; the group is selected and nothing asks to bind", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); openShips(); });
  await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]');
  await expect(page.locator('#ships-list [data-ship-pick="ship-aegis-gladius"]')).toHaveAttribute("aria-pressed", "true");
  await next(page);
  await expect(page.locator("#ships-title")).toHaveText("Choose a Look for the Gladius");
  await expect(page.locator("#ships-step [data-look]")).toHaveCount(3);
  await page.click('#ships-step [data-look="minimal"]');
  await next(page);
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  await expect(page.locator("#wizard")).toBeHidden();
  const got = await page.evaluate(() => ({ look: activeLayout().look, n: profile.widgets.length, sel: selected.size, groups: new Set(profile.widgets.map(w => w.group)).size }));
  expect(got).toEqual({ look: "minimal", n: 4, sel: 4, groups: 1 });
  await expect(page.locator("#layers .lrow.group .tobind")).toHaveText(["4 to bind", "2 to bind"]);   // the ship, and Roll and Throttle in it
});

test("find forgives typos and spacing; Enter with one ship left goes on", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); openShips(); });
  for (const [q, id] of [["corsiar", "ship-drake-corsair"], ["hornet mk2", "ship-anvil-f7a-hornet-mk-ii"], ["santokyai", null]]) {
    await page.fill("#ships-find", q);
    const got = await ids(page);
    if (id) expect(got, q).toContain(id);
    else expect(got.some(s => /san-?tok/.test(s)), q).toBe(true);
  }
  await page.fill("#ships-find", "gladius");
  expect(await ids(page)).toEqual(["ship-aegis-gladius"]);
  await page.keyboard.press("Enter");
  await expect(page.locator("#ships-title")).toHaveText("Choose a Look for the Gladius");
});

test("arrow keys move in the ship grid, which is one tab stop; Enter picks and goes on", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); openShips(); });
  expect(await page.locator('#ships-list [data-ship-pick][tabindex="0"]').count()).toBe(1);
  await page.locator('#ships-list [data-ship-pick][tabindex="0"]').focus();
  const first = await page.evaluate(() => document.activeElement.dataset.shipPick);
  await page.keyboard.press("ArrowRight");
  const second = await page.evaluate(() => document.activeElement.dataset.shipPick);
  expect(second).not.toBe(first);
  expect(await page.locator('#ships-list [data-ship-pick][tabindex="0"]').count()).toBe(1);
  await page.keyboard.press("Enter");
  await expect(page.locator("#ships-step [data-look]")).toHaveCount(3);
  await expect(page.locator('#ships-step [data-look="panel"]')).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator('#ships-step [data-look="proj"]')).toBeFocused();
});

test("Cancel saves nothing, at any step", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); openShips(); });
  await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]');
  await next(page);
  await page.click("#ships [data-ships=close]");
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  expect(await page.evaluate(() => [profile.widgets.length, profile.layouts.list.length])).toEqual([0, 1]);
});

test("on a profile with widgets, Place asks; This Profile adds the ship's group beside them, as one Undo step", async ({ app, page }) => {
  const mine = { id: "m1", type: "stick", x: 100, y: 100, label: "Mine", axes: {}, inv: {} };
  await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [mine] }, query: "?edit" });
  await page.evaluate(() => { closeWelcome(); openShips(); });
  await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]');
  await next(page); await next(page);
  await expect(page.locator("#ships-title")).toHaveText("Place the Layout");
  await page.click('#ships-step [data-place="here"]');
  await next(page);
  expect(await page.evaluate(() => [profile.layouts.list.length, profile.widgets.length, profile.widgets.some(w => w.id === "m1"), selected.size])).toEqual([1, 5, true, 4]);
  await page.keyboard.press("Control+z");
  expect(await page.evaluate(() => profile.widgets.map(w => w.id))).toEqual(["m1"]);
});

test("the Look on the ship's group in Layers switches the look and keeps the group and its name", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); addPreset("ship-aegis-gladius"); });
  const group = () => page.evaluate(() => [[...new Set(profile.widgets.map(w => w.group))], profile.settings.groupNames]);
  const before = await group();
  expect(before[0].length).toBe(1);
  await expect(page.locator('#layers [data-look-set="panel"]')).toHaveAttribute("aria-pressed", "true");
  await page.click('#layers [data-look-set="minimal"]');
  await expect(page.locator('#layers [data-look-set="minimal"]')).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => activeLayout().look)).toBe("minimal");
  expect(await group()).toEqual(before);
  // The Theme window no longer has a Look switch: one way in.
  await page.evaluate(() => toggleThemeWin(true));
  expect(await page.locator("#theme-win [data-look-set], #theme-win [data-look]").count()).toBe(0);
});

test("Esc from one widget of a Group steps back to the Group, and a second Esc clears; the hint shows three times", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); addPreset("ship-aegis-gladius"); setSelection([]); });
  const roll = await page.evaluate(() => { const w = profile.widgets.find(w => w.label === "Roll"), b = runtime[w.id].root.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2, w.id]; });
  await page.mouse.click(roll[0], roll[1]);
  expect(await page.evaluate(() => selected.size)).toBe(4);
  await expect(page.locator("#toast")).toContainText("Double-click a widget to edit it on its own. Esc steps back out.");
  await page.mouse.dblclick(roll[0], roll[1]);
  expect(await page.evaluate(() => selected.size)).toBe(2);   // Roll and Throttle, a group inside the ship's
  await page.mouse.dblclick(roll[0], roll[1]);
  expect(await page.evaluate(() => [...selected])).toEqual([roll[2]]);
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => selected.size)).toBe(2);
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => selected.size)).toBe(4);
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => selected.size)).toBe(0);
  for (let i = 0; i < 3; i++) { await page.mouse.click(roll[0], roll[1]); await page.keyboard.press("Escape"); }
  expect(await page.evaluate(() => localStorage.getItem("joi.groupHint"))).toBe("3");
});

// AdobeWan, 2026-12-18: "After users select their ship, open the 'type' on a new window off to the left, with the
// preview showing what the types look like." The cockpit shows the real layout in each look; nothing is saved until
// Place, and Back or Cancel puts everything back.
test("the Look step moves to the left and previews each look live on the cockpit, saving nothing until Place", async ({ app, page }) => {
  const mine = { id: "m1", type: "stick", x: 100, y: 100, label: "Mine", axes: {}, inv: {} };
  await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [mine] }, query: "?edit" });
  await page.evaluate(() => { closeWelcome(); openShips(); });
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem(STORE_KEY)).widgets.length);
  await page.click('#ships-list [data-ship-pick="ship-aegis-avenger-titan"]');
  await next(page);
  await expect(page.locator("#ships")).toHaveClass(/side/);
  await expect(page.locator("#ships-list")).toBeHidden();
  const box = await page.locator("#ships .dialog").boundingBox(), drawer = await page.evaluate(() => document.body.classList.contains("layers-closed") ? 0 : document.querySelector("#layers").getBoundingClientRect().right);
  expect(box.x).toBeGreaterThanOrEqual(drawer); expect(box.x).toBeLessThan(drawer + 40);   // beside the Layers drawer
  expect(box.x + box.width).toBeLessThan(drawer + 400);
  const shown = () => page.evaluate(() => [activeLayout().name, activeLayout().look, profile.widgets.length]);
  expect(await shown()).toEqual(["Aegis Avenger", "panel", 4]);
  await page.click('#ships-step [data-look="minimal"]');
  expect(await shown()).toEqual(["Aegis Avenger", "minimal", 4]);
  await page.keyboard.press("ArrowUp");
  expect(await shown()).toEqual(["Aegis Avenger", "proj", 4]);
  await page.waitForTimeout(300);
  expect(await stored()).toBe(1);
  // Back to the ships: the pilot's own profile comes back, and the window is centered again.
  await page.click("#ships [data-ships=back]");
  await expect(page.locator("#ships")).not.toHaveClass(/side/);
  expect(await page.evaluate(() => [profile.layouts.list.length, profile.widgets.map(w => w.id)])).toEqual([1, ["m1"]]);
  // Then on to Place: one new profile, saved once, one Undo step back.
  await next(page); await next(page);
  await page.click('#ships-step [data-place="new"]');
  await next(page);
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  expect(await page.evaluate(() => [profile.layouts.list.length, activeLayout().look])).toEqual([2, "proj"]);   // the look last previewed
  await page.keyboard.press("Control+z");
  expect(await page.evaluate(() => [profile.layouts.list.length, profile.widgets.map(w => w.id)])).toEqual([1, ["m1"]]);
});

// AdobeWan, 2026-12-18: "When it was having me choose between styles, I tried pressing 'E' because I thought it was
// done and it didn't work." E on the Look step places the layout as chosen and leaves Edit Mode, as E does elsewhere.
test("E on the Look step places the layout in the look shown and leaves Edit Mode", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); openShips(); });
  await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]');
  await next(page);
  await expect(page.locator("#ships [data-ships=next] kbd")).toHaveText("E");
  await expect(page.locator("#ships [data-ships=next]")).toHaveAttribute("aria-keyshortcuts", "E Enter");
  await page.click('#ships-step [data-look="panel"]');
  await page.keyboard.press("e");
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  expect(await page.evaluate(() => [editing, activeLayout().name, activeLayout().look, profile.widgets.length])).toEqual([false, "Aegis Gladius", "panel", 4]);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem(STORE_KEY)).widgets.length)).toBe(4);
});

test("E presses the main button on every step: Ship, Look, then Place on a profile with widgets", async ({ app, page }) => {
  await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [{ id: "m1", type: "button", x: 100, y: 100, w: 64, h: 64, label: "Mine" }] }, query: "?edit" });
  await page.evaluate(() => { closeWelcome(); openShips(); });
  await page.fill("#ships-find", "gladius");
  await page.keyboard.press("e");   // typing in the search box stays typing
  await expect(page.locator("#ships-find")).toHaveValue("gladiuse");
  await page.fill("#ships-find", "gladius");
  await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]');
  await page.keyboard.press("e");
  await expect(page.locator("#ships-title")).toHaveText("Choose a Look for the Gladius");
  await expect(page.locator("#ships [data-ships=next]")).toContainText("Next");
  await page.keyboard.press("E");
  await expect(page.locator("#ships-title")).toHaveText("Place the Layout");
  await expect(page.locator("#ships [data-ships=next]")).toContainText("Place Layout");
  await page.keyboard.press("e");
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  expect(await page.evaluate(() => [editing, activeLayout().name, profile.widgets.length])).toEqual([false, "Aegis Gladius", 4]);   // New Profile is the default place
});

// AdobeWan, 2026-12-18: "the different border radii for selected state are distracting." The selected and focus rings
// are traced from the tile's own maker frame, so there is one shape, never the button's rounded box around it.
test("a picked ship tile's rings follow its maker frame, with no box ring or outline of their own", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); openShips(); });
  const b = page.locator('#ships-list [data-ship-pick="ship-aegis-avenger-titan"]');
  await b.click(); await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowLeft");
  await expect(b).toBeFocused();
  await expect(b.locator(".wframe")).toHaveCount(1);   // the frame is painted on the next frame after a redraw
  const st = el => el.evaluate(b => { const c = getComputedStyle(b); return { shadow: c.boxShadow, outline: c.outlineStyle, filter: getComputedStyle(b.querySelector(".wframe")).filter }; });
  expect(await st(b)).toEqual({ shadow: "none", outline: "none", filter: 'url("#ring-sel-focus")' });
  await page.locator("#ships-find").focus();
  expect((await st(b)).filter).toBe('url("#ring-sel")');
  expect(await page.evaluate(() => ["ring-sel", "ring-focus", "ring-sel-focus"].every(id => document.getElementById(id) instanceof SVGFilterElement))).toBe(true);
});

// AdobeWan, 2026-12-18: "the tutorial and the style selection are blocking each other here" (a tip
// over the Look window, and the Look window over the Layers drawer). The tip cards are gone since 2026-12-24.
test("the Look window sits beside the Layers drawer", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); tipsSeen.tour = true; addPreset("hosas"); closeWizard(); });
  await page.evaluate(() => openShips());
  await page.click('#ships-list [data-ship-pick="ship-anvil-arrow"]');
  await next(page);
  await expect(page.locator("#ships")).toHaveClass(/side/);
  const r = await page.evaluate(() => [document.querySelector("#layers").getBoundingClientRect().right, document.querySelector("#ships .dialog").getBoundingClientRect().left, document.body.classList.contains("layers-closed")]);
  expect(r[2]).toBe(false);
  expect(r[1]).toBeGreaterThanOrEqual(r[0]);
});

// AdobeWan, 2026-12-19: "when I switched to the wolf layout it didn't delete the old one. So I had 2 uis stacked."
// Picking another ship on a profile that has a ship layout replaces that layout by default, bindings kept.
test("picking another ship replaces the current ship's layout by default, keeping bindings; nothing stacks", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); tipsSeen.tour = true; addPreset("ship-aegis-gladius"); closeWizard();
    let i = 0; for (const w of profile.widgets) { w.match = "Dev (Vendor: 0001 Product: 0002)"; w.nth = 0; w.axes = w.type === "stick" ? { x: i++, y: i++ } : { a: i++ }; }
    profile.widgets.push({ id: "mine", type: "button", x: 100, y: 100, label: "Mine", key: "KeyF", shape: "keycap" }); save(); rebuildAll(); openShips(); });
  await page.click('#ships-list [data-ship-pick="ship-kruger-l-22-alpha-wolf"]');
  await next(page);
  expect(await page.evaluate(() => profile.widgets.length)).toBe(5);   // the preview shows the Wolf alone, plus the pilot's own
  await next(page);
  await expect(page.locator("#ships-title")).toHaveText("Place the Layout");
  await expect(page.locator("#ships-step [data-place]")).toHaveCount(3);
  await expect(page.locator('#ships-step [data-place="swap"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('#ships-step [data-place="swap"] b')).toHaveText("Replace the Gladius Layout");
  await next(page);
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  const got = await page.evaluate(() => ({ n: profile.widgets.length, layouts: profile.layouts.list.length, preset: activeLayout().preset, name: activeLayout().name,
    unbound: profile.widgets.filter(isUnbound).length, mine: (({ x, y }) => [x, y])(profile.widgets.find(w => w.id === "mine")),
    groups: [...new Set(profile.widgets.filter(w => w.group).map(w => profile.settings.groupNames[w.group]))] }));
  expect(got).toEqual({ n: 5, layouts: 1, preset: "ship-kruger-l-22-alpha-wolf", name: "Kruger Wolf", unbound: 0, mine: [100, 100], groups: ["Wolf"] });
  await page.keyboard.press("Control+z");
  expect(await page.evaluate(() => [activeLayout().preset, profile.widgets.length])).toEqual(["ship-aegis-gladius", 5]);
});

// AdobeWan, 2026-12-23, on Place the Layout with New Profile picked: "This profile system is confusing. If I'm using the
// suggested Drake Buccaneer profile, shouldn't it not create a new profile? I didn't customize anything".
const bindAll = page => page.evaluate(() => { let i = 0; for (const w of profile.widgets) if (!w.key) { w.match = "Dev (Vendor: 0001 Product: 0002)"; w.nth = 0; w.axes = w.type === "stick" ? { x: i++, y: i++ } : { a: i++ }; } save(); rebuildAll(); });
const setup = async (app, page, id = "hosas") => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(id => { closeWelcome(); tipsSeen.tour = tipsSeen.groups = true; addPreset(id); closeWizard(); }, id);
  await bindAll(page);
};
const pickBuccaneer = async page => { await page.evaluate(() => openShips()); await page.click('#ships-list [data-ship-pick="ship-drake-buccaneer"]'); await next(page); };
const state = page => page.evaluate(() => [profile.layouts.list.length, activeLayout().preset, profile.widgets.length, profile.widgets.filter(isUnbound).length]);

for (const id of ["hosas", "hotas"]) test(`a ${id} setup nobody changed: no Place step, the widgets move into the ship's layout on this profile`, async ({ app, page }) => {
  await setup(app, page, id);
  await page.evaluate(() => setValuesAll(false));   // a choice for every layout, not a change to this one
  await app.flushSave(); await app.reload("?edit");
  await pickBuccaneer(page);
  await expect(page.locator("#ships-count")).toHaveText("Step 2 of 2");
  await next(page);
  await expect(page.locator("#ships")).not.toHaveClass(/open/);
  expect(await state(page)).toEqual([1, "ship-drake-buccaneer", 4, 0]);
  await page.keyboard.press("Control+z");
  expect((await state(page)).slice(0, 2)).toEqual([1, id]);
});

test("a setup the pilot changed is asked about: New Profile is suggested and says why; This Profile moves the widgets, never a second set", async ({ app, page }) => {
  await setup(app, page);
  await page.evaluate(() => { profile.widgets[0].x += 40; save(); });
  await pickBuccaneer(page); await next(page);
  await expect(page.locator("#ships-lead")).toContainText("a new profile is suggested");
  await expect(page.locator("#ships-step [data-place] b")).toHaveText(["This Profile", "Add Beside My Widgets", "New Profile"]);
  await expect(page.locator('#ships-step [data-place="new"]')).toHaveAttribute("aria-pressed", "true");
  await page.click('#ships-step [data-place="mine"]');
  await next(page);
  expect(await state(page)).toEqual([1, "ship-drake-buccaneer", 4, 0]);
});

test("a setup saved by an older version still asks, with This Profile suggested", async ({ app, page }) => {
  await setup(app, page);
  await page.evaluate(() => { delete activeLayout().made; save(); });
  await pickBuccaneer(page); await next(page);
  await expect(page.locator('#ships-step [data-place="mine"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#ships-lead")).not.toContainText("suggested");
});

test("Back from the Look step returns the ship step whole: its own words, and the keyboard on the picked ship", async ({ app, page }) => {
  await app.open({ profile: empty(), query: "?edit" });
  await page.evaluate(() => { closeWelcome(); openShips(); });
  const lead = await page.locator("#ships-lead").innerText();
  await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]');
  await next(page);
  await page.click("#ships [data-ships=back]");
  await expect(page.locator("#ships-title")).toHaveText("Which Ship Do You Fly?");
  await expect(page.locator('#ships-list [data-ship-pick="ship-aegis-gladius"]')).toBeFocused();
  await expect(page.locator("#ships-lead")).toHaveText(lead);
});

// Found by a random walk (2026-12-25): with Editor Text Size at 200% the words above the list filled a small window, so
// no ship and no button could be reached, and setup stopped there.
test.describe("large text in a small window", () => {
  test.use({ viewport: { width: 960, height: 600 } });
  test("a ship can be picked and placed with the wheel and the mouse", async ({ app, page }) => {
    await app.open({ profile: { ...empty(), settings: { uiScale: 2 } }, query: "?edit" });
    await page.evaluate(() => { closeWelcome(); openShips(); });
    await expect(page.locator("#ships [data-ships=close]")).toBeInViewport({ ratio: 1 });
    const tile = page.locator('#ships-list [data-ship-pick="ship-aegis-gladius"]'), at = async () => { const b = await tile.boundingBox(); return b.y + b.height / 2; };
    await page.mouse.move(480, 300);
    for (let i = 0; i < 12 && await at() > 400; i++) { await page.mouse.wheel(0, 120); await app.frames(4); }
    const b = await tile.boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await expect(tile).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#ships [data-ships=next]")).toBeInViewport({ ratio: 1 });
    await next(page);
    await expect(page.locator("#ships-title")).toHaveText("Choose a Look for the Gladius");
    await expect(page.locator("#ships [data-ships=next]")).toBeInViewport({ ratio: 1 });
  });
});

// AdobeWan, 2026-12-28, of the browser's broken-image icon stretched over You're Set: "where the heck is the image on this
// window coming from?" In-Game and the Lite download have no cockpit screenshots, so the map stands alone there.
for (const missing of [true, false]) test(`the cockpit picture on the Look cards and You're Set: ${missing ? "no screenshot, no broken image" : "the screenshot, once it has loaded"}`, async ({ app, page }) => {
  if (missing) await page.route(/\/Ships\/[^/]+\.jpg$/, r => r.abort());
  await app.open({ profile: empty(), query: "?edit" });
  const shots = where => page.evaluate(q => [...document.querySelectorAll(q + " svg image")].map(i => i.getAttribute("visibility") || "shown"), where);
  await page.evaluate(() => { closeWelcome(); openShips(); });
  await page.click('#ships-list [data-ship-pick="ship-aegis-avenger-titan"]');
  await next(page);
  await expect(page.locator("#ships-step .looks svg")).toHaveCount(3);
  await expect.poll(() => shots("#ships-step")).toEqual(missing ? [] : ["shown", "shown", "shown"]);
  await page.evaluate(() => { closeShips(); setupToShip(); setupPlace(SHIP_TEMPLATES.find(t => t.id === "ship-aegis-avenger-titan"), true); });
  await expect(page.locator("#wiz-title")).toContainText("Avenger");
  await expect(page.locator(".set-pic svg rect").nth(1)).toBeAttached();
  await expect.poll(() => shots(".set-pic")).toEqual(missing ? [] : ["shown"]);
});
