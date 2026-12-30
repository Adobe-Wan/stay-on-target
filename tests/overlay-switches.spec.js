// The overlays' switches (AdobeWan, 2026-12-28: "Input Overlays, Status Overlays, Speed Wall Indicators - we want it easy to
// toggle these elements on. For now group them in the step where the Quantum and Boost glow toggles are and default them to on").
const { test, expect } = require("./fixtures/app");

const NAMES = ["Input Overlays", "Status Overlays", "Speed Wall Indicators", "Quantum Travel", "Boost Glow"];
const LAYOUT = { ver: 3, savedAt: 1, settings: { background: "solid" }, widgets: [{ id: "s", type: "stick", x: 900, y: 900, label: "Strafe", axisNames: "strafe", axes: {}, inv: {}, push: { x: ["KeyA", "KeyD"], y: ["ControlLeft", "Space"] } }] };
const tile = (page, root, group, name) => page.locator(root).getByRole("group", { name: group, exact: true }).getByRole("button", { name, exact: true });
async function toSet(app, page, query = "?edit") {
  await app.open({ query }); await app.pickInputs("wasd-mouse"); await page.click("#wiz-body .actions .primary");
  await page.click("#ships [data-setup=hand]"); await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]'); await page.click("#ships [data-ships=next]"); await expect(page.locator("#wiz-title")).toHaveText("You're Set");
}
const on = page => page.evaluate(() => [inputsOn(), hullOn(), wallOn(), quantumOn(), profile.settings.boostGlow === true]);

test("a new setup has all five on, in one list on You're Set, each with its own switch; an Off holds in the next setup", async ({ app, page }) => {
  await toSet(app, page); expect(await on(page)).toEqual([true, true, true, true, true]); expect(await page.evaluate(() => wallEarly()), "an experimental feature is never on by itself").toBe(false);
  await expect(page.locator("#wizard .set-shows .boost-row b")).toHaveText(NAMES);
  for (const n of NAMES) { await expect(tile(page, "#wizard", n, "On")).toHaveAttribute("aria-pressed", "true"); await tile(page, "#wizard", n, "Off").click(); }
  expect(await on(page)).toEqual([false, false, false, false, false]);
  await expect.poll(async () => { const s = (await app.profile()).settings; return [s.inputOverlays, s.hullShield, s.speedWall, s.quantumTravel, s.boostGlow]; }).toEqual([false, false, false, false, false]);
  await page.click("#wiz-body .actions .primary"); await page.evaluate(() => { newLayout("Second"); addPreset("hosas"); closeWizard(); });
  expect(await on(page), "the next setup keeps the pilot's Off").toEqual([false, false, false, false, false]);
  await page.evaluate(() => { setEditing(true); toggleThemeWin(true); }); await expect(page.locator("#theme-win .boost-row b")).toHaveText(NAMES);
  for (const n of NAMES) await expect(tile(page, "#theme-win", n, "Off")).toHaveAttribute("aria-pressed", "true");
});

// AdobeWan, 2026-12-30: "add experimental features to this screen, maybe as collapsible. They may be unstable", then "Build It Folded".
for (const [where, query, names] of [["OBS", "?edit", ["Early Warning", "Shield Recharge Countdown", "Hide Behind the mobiGlas", "Stay on the Dash"]], ["In-Game", "?ingame&edit", ["Early Warning", "Shield Recharge Countdown", "Hide Behind the mobiGlas", "Stay on the Dash"]]])
  test(`You're Set in ${where}: Experimental Features is folded and says it may be unstable, its switches start off, and Settings has the same ones`, async ({ app, page }) => {
    await page.addInitScript(() => { window.__said = []; window.ipc = { postMessage: m => window.__said.push(JSON.parse(m)) }; });
    await toSet(app, page, query);
    const box = page.locator("#wizard .exp-row"), head = box.getByRole("button", { name: /Experimental Features/ }), pics = () => page.locator("#wizard .wiz-mid").getAttribute("class"), was = await pics();
    await expect(head).toHaveAttribute("aria-expanded", "false"); await expect(head).toContainText("May Be Unstable"); await expect(box.locator(".trow").first()).toBeHidden();
    await head.click(); await expect(box.locator(".hint")).toContainText("may be unstable");
    await page.evaluate(() => dispatchEvent(new Event("resize"))); expect(await pics(), "opening it takes nothing else away").toBe(was); await expect(box.locator(".trow").first()).toBeVisible();
    expect(await box.locator("input").evaluateAll(l => l.map(e => e.getAttribute("aria-label")))).toEqual(names);
    const state = () => page.evaluate(() => [wallEarly(), rechargeOn(), mobiglasOn(), dashWanted()]); expect(await state()).toEqual([false, false, false, false]);
    for (const n of names) { await expect(box.getByLabel(n, { exact: true })).not.toBeChecked(); await box.locator(".lab", { hasText: n }).click(); }
    expect(await state()).toEqual([true, true, true, true]);
    if (where === "In-Game") expect(await page.evaluate(() => __said.filter(m => m.t === "mobiglas").map(m => m.on)), "the app is asked to look only once it is on").toEqual([true]);
    await page.click("#wiz-body .actions .primary"); await page.evaluate(() => { setEditing(true); setSelection([], "settings"); });
    for (const n of names) await expect(page.locator("#sec-s-experimental").getByLabel(n, { exact: true })).toBeChecked();
  });

test("a saved layout looks as it did: its inputs show, the two new overlays stay off", async ({ app, page }) => {
  await app.open({ profile: LAYOUT }); expect(await on(page)).toEqual([true, false, false, true, false]);
  await expect(page.locator("#stage")).toBeVisible();
});

test("Input Overlays off hides the widgets in flight, never in the editor, and they come back drawn", async ({ app, page }) => {
  await app.open({ profile: { ...LAYOUT, settings: { ...LAYOUT.settings, inputOverlays: false } } });
  const seen = () => page.locator("#stage").evaluate(e => getComputedStyle(e).visibility), lit = () => page.evaluate(() => { return [...document.querySelectorAll("#stage .widget canvas")].some(c => c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0)); });
  expect(await seen()).toBe("hidden");
  await page.evaluate(() => setEditing(true)); expect(await seen()).toBe("visible"); await expect.poll(lit).toBe(true);
  await page.evaluate(() => { toggleThemeWin(true); setEditing(false); }); expect(await seen()).toBe("hidden");
  await page.evaluate(() => { setEditing(true); toggleThemeWin(true); }); await tile(page, "#theme-win", "Input Overlays", "On").click();
  await page.evaluate(() => setEditing(false)); expect(await seen()).toBe("visible");
  expect(await page.evaluate(() => SHARED_SETTINGS.includes("inputOverlays"))).toBe(true);
});

for (const [width, height] of [[960, 600], [1280, 720], [1600, 800], [1600, 900]]) test.describe(() => {
  test.use({ viewport: { width, height } });
  test(`You're Set at ${width} x ${height}: every switch, Next and the buttons are in view without scrolling`, async ({ app, page }) => {
    await toSet(app, page);
    const cut = await page.evaluate(() => { const end = document.querySelector("#wiz-body .actions").getBoundingClientRect().top; return [...document.querySelectorAll("#wizard .boost-row, #wiz-next")].filter(e => e.getBoundingClientRect().bottom > end).map(e => e.textContent.slice(0, 20)); });
    expect(cut).toEqual([]);
  });
});
