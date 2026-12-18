// The Stay On Target logo: both lockups (welcome and Help) show the image mark at 24 px, the page has a favicon,
// and the README header image ships in docs/brand.
const fs = require("fs"), path = require("path");
const { test, expect } = require("./fixtures/app");

async function expectMark(mark) {
  await expect(mark).toBeVisible();
  const m = await mark.evaluate(img => ({ tag: img.tagName, alt: img.getAttribute("alt"), loaded: img.complete && img.naturalWidth > 0,
    w: img.getBoundingClientRect().width, h: img.getBoundingClientRect().height, png: img.src.startsWith("data:image/png;base64,") }));
  expect(m).toEqual({ tag: "IMG", alt: "", loaded: true, w: 24, h: 24, png: true });
}

test("the welcome and Help lockups show the logo mark", async ({ app, page }) => {
  await app.open({});
  await expectMark(page.locator("#welcome .lockup .mark"));
  await page.click("[data-welcome=close]");
  await page.click("#toolbar [data-act=help]");
  await expectMark(page.locator("#help .lockup .mark"));
});

test("the page has the logo as its favicon, and the README header image ships", async ({ app, page }) => {
  await app.open({});
  expect(await page.getAttribute("link[rel=icon]", "href")).toMatch(/^data:image\/png;base64,/);
  const readme = fs.readFileSync(path.join(__dirname, "..", "README.md"), "utf8");
  const src = (readme.match(/<img src="([^"]+)" width="640" alt="Stay On Target">/) || [])[1];
  expect(src).toBe("docs/brand/readme-header-1280x320.png");
  expect(fs.existsSync(path.join(__dirname, "..", src))).toBe(true);
});
