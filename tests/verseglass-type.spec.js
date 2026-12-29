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

test("the chosen theme keeps a visible ring inside the cut", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  await page.evaluate(() => closeWelcome());
  await page.click("#theme-btn");
  const tile = page.locator("#theme-win .tw-sw").nth(2);
  await tile.evaluate(b => b.setAttribute("aria-pressed", "true"));   // the look of a chosen tile, without needing widgets
  const ring = await tile.evaluate(b => ({ clip: getComputedStyle(b).clipPath, shadow: getComputedStyle(b).boxShadow }));
  expect(ring.clip).toMatch(/^polygon/);
  expect(ring.shadow).toMatch(/inset/);
  expect(ring.shadow).not.toMatch(/^none$/);
});

// The clip cuts a control's border at the corner, so every clipped control with a visible border must draw the line
// across the cut (its ::after), and nothing may mix the cut with a rounded corner.
const brokenCorners = () => [...document.querySelectorAll("body *")].filter(e => e.offsetWidth).flatMap(e => {
  const cs = getComputedStyle(e); if (!cs.clipPath.startsWith("polygon") || e.classList.contains("paper")) return [];
  const name = e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (typeof e.className === "string" && e.className ? "." + e.className.trim().split(/\s+/).join(".") : "");
  const out = [];
  if (parseFloat(cs.borderTopRightRadius) > 0) out.push(name + " is rounded and cut");
  const border = parseFloat(cs.borderTopWidth) > 0 && cs.borderTopColor !== "rgba(0, 0, 0, 0)";
  const line = getComputedStyle(e, "::after");
  const drawn = line.content !== "none" && line.borderTopStyle !== "none" && parseFloat(line.borderTopWidth) > 0;
  if (border && !drawn) out.push(name + " has no line across its cut");
  // A rotated 1px line passes in software rendering and fades out on a graphics card, so the line must be a cut band.
  if (border && drawn && (line.transform !== "none" || !line.clipPath.startsWith("polygon"))) out.push(name + " draws its cut as a rotated line");
  if (!border && drawn && line.borderTopColor !== "rgba(0, 0, 0, 0)") out.push(name + " has no border but draws a line across its cut");
  return out;
});

test("every cut corner is drawn whole: no control's border stops short at its cut", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  expect(await page.evaluate(brokenCorners)).toEqual([]);
  await page.evaluate(() => closeWelcome());
  expect(await page.evaluate(brokenCorners)).toEqual([]);
  await page.click("#theme-btn");
  expect(await page.evaluate(brokenCorners)).toEqual([]);
  await page.keyboard.press("Escape");
  await page.evaluate(() => openShips());
  expect(await page.evaluate(brokenCorners)).toEqual([]);
});
