// Opening a page on the browser's real storage. Headless Chromium now and then gives a file:// page an empty localStorage
// of its own, which is gone when the page closes (seen on a bare page too: 4 loads in 10 with six pages at once). A test
// then loses what the page saved, or two pages don't see each other. So the real storage carries a mark, and a page
// that starts without it is loaded again. Nothing the app saves is touched.
const path = require("path");
const { pathToFileURL } = require("url");
const BLANK = pathToFileURL(path.join(__dirname, "blank.html")).href;

// Before the page's first load, and before any other init script that uses storage.
const markStorage = page => page.addInitScript(() => {
  try { window.__realStorage = localStorage.getItem("__real") === "1"; if (!window.__realStorage) localStorage.setItem("__real", "1"); } catch (e) { window.__realStorage = true; }
});
async function openReal(page, url) {
  for (let i = 0; i < 10; i++) {
    await page.goto(url); await page.waitForLoadState("load");
    if (await page.evaluate(() => window.__realStorage)) return;
  }
}
// The first page of a test: nothing is marked yet, so a blank page does that.
async function firstOpen(page, url) { await openReal(page, BLANK); await openReal(page, url); }

module.exports = { markStorage, openReal, firstOpen };
