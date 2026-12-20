// The editor's windows sit on whole device pixels (AdobeWan, 2026-12-17: "The UI looks like it lacks anti-aliasing?
// The fonts all look jagged."). Each window is its own layer under the glass blur, so one that lands half a pixel off
// has its text resampled. Checked at common screen sizes, through the windows a new pilot opens first.
const { test, expect } = require("./fixtures/app");

for (const [w, h, dpr] of [[1920, 1080, 1], [1366, 768, 1], [1280, 720, 1], [2560, 1440, 1], [1920, 1080, 1.5]]) test.describe(`${w} x ${h} at ${dpr}x`, () => {
  test.use({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  test("toolbar, panel, welcome, Ship Layouts and Theme all sit on whole pixels", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    const off = tag => page.evaluate(([tag, dpr]) => new Promise(res => setTimeout(() => requestAnimationFrame(() => res(
      [...document.querySelectorAll("#toolbar, #panel, #theme-win, .paper")].filter(e => e.offsetWidth).map(e => { const r = e.getBoundingClientRect(); return [tag + " " + (e.id || e.parentElement.id + " " + e.className), r.x * dpr, r.y * dpr]; })
        .filter(([, x, y]) => Math.abs(x - Math.round(x)) > 0.02 || Math.abs(y - Math.round(y)) > 0.02).map(([n, x, y]) => `${n} at ${x.toFixed(2)}, ${y.toFixed(2)}`))))), [tag, dpr]);
    const bad = [...await off("welcome")];
    // Measured once the window has settled: its snap onto whole pixels runs a frame after the resize that opening causes.
    await page.evaluate(() => { closeWelcome(); openShips(); });
    await page.waitForTimeout(150);
    bad.push(...await off("Ship Layouts"));
    await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
    await page.evaluate(() => toggleThemeWin(true)); bad.push(...await off("Theme"));
    expect(bad).toEqual([]);
  });
});
