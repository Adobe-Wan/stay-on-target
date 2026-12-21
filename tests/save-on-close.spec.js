// A change is written to storage 150 ms after the last edit, so a drag or a slider is one write. OBS refreshing the
// source, a restart or a closed tab can come inside that wait: the page writes the last change as it closes.
const { test, expect } = require("./fixtures/app");

test("a change made just before the page closes is still there when it opens again", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  await page.evaluate(() => closeWelcome());
  await page.evaluate(() => { profile.settings.gridSize = 24; profile.layouts.list[0].name = "Closed Fast"; save(); });
  await app.reload("?edit");   // no wait: the page closes inside the 150 ms
  expect(await page.evaluate(() => profile.layouts.list.find(l => l.id === profile.layouts.active).name)).toBe("Closed Fast");
});
