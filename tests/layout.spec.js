// The full-featured profile at common stream and monitor resolutions: no errors, every widget built, every widget
// on screen, in overlay (OBS) mode and in the editor.
const { test, expect, readFixture } = require("./fixtures/app");

const VALID = JSON.parse(readFixture("valid.json"));
const SIZES = [[1920, 1080], [2560, 1440], [3840, 2160], [2560, 1080], [5120, 1440]];

for (const [width, height] of SIZES) {
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height } });

    for (const query of ["?transparent", "?edit"]) {
      test(query.slice(1), async ({ app, page }) => {
        await app.open({ profile: VALID, query });
        const st = await page.evaluate(() => ({
          count: profile.widgets.length,
          dom: document.querySelectorAll("#stage .widget").length,
          offscreen: offscreenWidgets().map(w => w.id),
          failed: profile.widgets.filter(w => runtime[w.id] && runtime[w.id].failed).map(w => w.id),
          // Where each widget really is on the screen, in CSS pixels.
          rects: [...document.querySelectorAll("#stage .widget")].map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.id, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; })
        }));
        expect(st.count).toBe(VALID.widgets.length);
        expect(st.dom).toBe(VALID.widgets.length);
        expect(st.failed).toEqual([]);
        expect(st.offscreen, "widgets outside the canvas").toEqual([]);
        for (const r of st.rects) {
          expect(r.w, `${r.id} has a size`).toBeGreaterThan(0);
          expect(r.l, `${r.id} left edge`).toBeGreaterThanOrEqual(-1);
          expect(r.t, `${r.id} top edge`).toBeGreaterThanOrEqual(-1);
          expect(r.r, `${r.id} right edge`).toBeLessThanOrEqual(width + 1);
          expect(r.b, `${r.id} bottom edge`).toBeLessThanOrEqual(height + 1);
        }
        expect(app.consoleErrors).toEqual([]);
      await app.assertLive();
      });
    }
  });
}

// Found by a random walk (2026-12-25): the layout moves to fit when the window changes shape, and Undo after that put
// every widget where it was on the old shape, off its place.
test.describe("a layout saved on another screen shape", () => {
  test.use({ viewport: { width: 960, height: 600 } });
  test("undoing the first edit puts back only that edit", async ({ app, page }) => {
    const SAVED = JSON.parse(readFixture("profiles", "v2.0.0.json"));   // saved at 1920 x 1080
    await app.open({ profile: SAVED, query: "?edit" });
    const spots = () => page.evaluate(() => Object.fromEntries(profile.widgets.map(w => [w.id, [w.x, w.y]])));
    const before = await spots(), low = SAVED.widgets.find(w => w.type === "stick");
    expect(before[low.id][1], "moved to fit the taller screen").toBeGreaterThan(low.y);
    await page.locator(`#layers .lrow[data-id="${low.id}"]`).click();
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press("ArrowUp");
    const after = await spots();
    expect(after).not.toEqual(before);
    await page.keyboard.press("Control+z");
    expect(await spots()).toEqual(before);
    await page.keyboard.press("Control+y");
    expect(await spots()).toEqual(after);
    // The window changes shape between the edit and the Undo: the layout is back as it opened, on that shape.
    await page.setViewportSize({ width: 960, height: 540 }); await app.frames(4);
    await page.keyboard.press("Control+z");
    expect((await spots())[low.id]).toEqual([low.x, low.y]);
    await page.setViewportSize({ width: 960, height: 600 }); await app.frames(4);
    expect(await spots()).toEqual(before);
    await page.keyboard.press("Control+y");
    expect(await spots()).toEqual(after);
  });
});
