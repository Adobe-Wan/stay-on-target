// The overlays' switches (AdobeWan, 2026-12-28: "Input Overlays, Status Overlays, Speed Wall Indicators - we want it easy to
// toggle these elements on. For now group them in the step where the Quantum and Boost glow toggles are and default them to on").
const { test, expect } = require("./fixtures/app");

const NAMES = ["Input Overlays", "Status Overlays", "Speed Wall Indicators", "Quantum Travel", "Boost Glow"];
const LAYOUT = { ver: 3, savedAt: 1, settings: { background: "solid" }, widgets: [{ id: "s", type: "stick", x: 900, y: 900, label: "Strafe", axisNames: "strafe", axes: {}, inv: {}, push: { x: ["KeyA", "KeyD"], y: ["ControlLeft", "Space"] } }] };
const tile = (page, root, group, name) => page.locator(root).getByRole("group", { name: group, exact: true }).getByRole("button", { name, exact: true });
async function toSet(app, page) {
  await app.open({ query: "?edit" }); await app.pickInputs("wasd-mouse"); await page.click("#wiz-body .actions .primary");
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

// AdobeWan, 2026-12-29: the note under Position sat tighter to its buttons than the note under On and Off.
test("in the Theme window every note sits one space step under its buttons, in one text style", async ({ app, page }) => {
  await app.open({ profile: { ...LAYOUT, settings: { ...LAYOUT.settings, hullShield: true } } });
  await page.evaluate(() => { setEditing(true); toggleThemeWin(true); });
  const notes = await page.evaluate(() => { const win = document.querySelector("#theme-win"), groups = [...win.querySelectorAll(".tiles")].map(e => e.getBoundingClientRect().bottom);
    return [...win.querySelectorAll(".boost-row small, .hint.small")].filter(e => e.offsetHeight).map(e => { const top = e.getBoundingClientRect().top, c = getComputedStyle(e);
      return { text: e.textContent.slice(0, 24), gap: Math.round(top - Math.max(...groups.filter(b => b <= top + 1))), style: [c.fontSize, c.lineHeight, c.color].join() }; }); });
  expect(notes.length).toBe(7);
  expect(notes.map(n => [n.text, n.gap])).toEqual(notes.map(n => [n.text, 4]));
  expect(new Set(notes.map(n => n.style)).size, JSON.stringify(notes)).toBe(1);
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
