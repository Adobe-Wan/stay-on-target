// Verseglass 2.0 in the editor: the fonts ship inside the file (no network, CSP allows data: fonts only), controls keep
// their Title Case words, controls and panels have one cut corner, ship tiles keep their maker's border unclipped, and
// none of it reaches the widgets that show on stream.
const fs = require("fs"), path = require("path");
const { test, expect } = require("./fixtures/app");

const HTML = fs.readFileSync(path.join(__dirname, "..", "StayOnTarget.html"), "utf8");

test("the editor fonts are inlined: font-src allows data: only, and every @font-face is a data: URL", () => {
  const csp = (HTML.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1];
  expect(csp).toBeTruthy();
  expect(csp).toMatch(/(^|;)\s*font-src data:;/);
  const faces = [...HTML.matchAll(/@font-face\s*{([^}]*)}/g)].map(m => m[1]);
  expect(faces.length).toBeGreaterThanOrEqual(7);
  for (const f of faces) {
    const urls = [...f.matchAll(/url\(([^)]+)\)/g)].map(m => m[1].replace(/^["']/, ""));
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) expect(u.startsWith("data:font/woff2;base64,"), u.slice(0, 40)).toBe(true);
  }
});

test("the editor fonts load with no request, and the editor uses them while the widgets keep theirs", async ({ app, page }) => {
  const asked = [];
  page.on("request", r => { if (!r.url().startsWith("file:") && !r.url().startsWith("data:")) asked.push(r.url()); });
  await app.open({ query: "?edit" });
  await page.evaluate(() => closeWelcome());
  await page.evaluate(() => document.fonts.ready);
  const got = await page.evaluate(() => ({
    ui: document.fonts.check('400 16px "Barlow"'), label: document.fonts.check('600 16px "Barlow Semi Condensed"'), data: document.fonts.check('400 16px "JetBrains Mono"'),
    button: getComputedStyle(document.querySelector("#toolbar button")).fontFamily,
    widget: [...document.querySelectorAll("#stage .widget")].map(w => getComputedStyle(w).fontFamily)
  }));
  expect(got).toMatchObject({ ui: true, label: true, data: true });
  expect(got.button).toMatch(/^"Barlow Semi Condensed"/);
  for (const f of got.widget) expect(f).not.toMatch(/Barlow|JetBrains/);
  expect(asked).toEqual([]);
});

test("buttons keep their Title Case words, controls and panels have one cut corner, ship tiles are never clipped", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  await page.evaluate(() => closeWelcome());
  const bar = await page.evaluate(() => [...document.querySelectorAll("#toolbar button")].filter(b => b.offsetWidth)
    .map(b => ({ t: b.textContent.trim(), tt: getComputedStyle(b).textTransform, clip: getComputedStyle(b).clipPath })));
  expect(bar.length).toBeGreaterThan(5);
  for (const b of bar) { expect(b.tt, b.t).toBe("none"); expect(b.clip, b.t).toMatch(/^polygon/); }
  expect(await page.evaluate(() => getComputedStyle(document.querySelector("#panel")).clipPath)).toMatch(/^polygon/);
  await page.evaluate(() => openShips());
  const tiles = await page.evaluate(() => [...document.querySelectorAll("#ships-list [data-ship-pick]")].slice(0, 12).map(b => getComputedStyle(b).clipPath));
  expect(tiles.length).toBe(12);
  for (const c of tiles) expect(c).toBe("none");
});
