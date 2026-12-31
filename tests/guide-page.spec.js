// Guide.html, the README's quick starts and docs/guide as one offline page, as both downloads carry it (.github/make-guide.js).
const { test, expect } = require("@playwright/test");
const fs = require("fs"), path = require("path");
const { pathToFileURL } = require("url");
const { makeGuide } = require("../.github/make-guide");
const { guidePages } = require("./fixtures/doc-links");

const ROOT = path.resolve(__dirname, "..");
for (const kind of ["obs", "ingame"]) test(`the ${kind} guide reads as a page: no raw Markdown, every link and picture works, nothing is fetched`, async ({ page }) => {
  const file = test.info().outputPath("Guide.html"), asked = [], errors = [];
  fs.writeFileSync(file, makeGuide(kind));
  expect(fs.statSync(file).size).toBeLessThan((kind === "obs" ? 4 : 1.5) * 1024 * 1024);
  await page.context().route(u => !/^(file|data):/.test(u.href), r => { asked.push(r.request().url()); return r.abort(); });
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await page.setViewportSize({ width: 960, height: 600 });
  await page.goto(pathToFileURL(file).href);
  const seen = await page.evaluate(async () => {
    const imgs = [...document.images]; await Promise.all(imgs.map(i => i.decode().catch(() => {})));
    const ids = [...document.querySelectorAll("[id]")].map(e => e.id), links = [...document.querySelectorAll("a")].map(a => a.getAttribute("href"));
    const text = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), raw = [];
    while (text.nextNode()) if (/\]\(|\*\*|`|^#+ |<\/?\w/.test(text.currentNode.data)) raw.push(text.currentNode.data);
    return { raw, pages: [...document.querySelectorAll("nav a")].map(a => a.getAttribute("href").slice(1)), scripts: document.scripts.length,
      twice: ids.filter((x, i) => ids.indexOf(x) !== i), nowhere: links.filter(h => h.startsWith("#") && !ids.includes(h.slice(1))), files: [...new Set(links.filter(h => !/^(#|https:)/.test(h)))],
      badPics: imgs.filter(i => !i.naturalWidth).length, noAlt: imgs.filter(i => !i.closest("nav") && !i.alt).length, wide: document.documentElement.scrollWidth - innerWidth, words: document.body.innerText };
  });
  expect(seen).toMatchObject({ raw: [], scripts: 0, twice: [], nowhere: [], badPics: 0, noAlt: 0, files: ["licenses/LICENSE-STAY-ON-TARGET.txt"] });
  expect(seen.wide).toBeLessThanOrEqual(0);
  // Every page of docs/guide is in it, also one added later. In-Game leaves out what only OBS pilots set up.
  const names = guidePages(ROOT).map(f => path.basename(f, ".md")).filter(n => kind === "obs" || n !== "obs");
  expect(seen.pages.slice(0, 2)).toEqual(["start", kind === "obs" ? "obs" : "in-game"]);
  expect([...seen.pages].sort()).toEqual([...names, "start", "security"].sort());
  if (kind === "ingame") expect(seen.words).not.toContain("WebSocket Server Settings"); else expect(seen.words).toContain("WebSocket Server Settings");
  // Steps with a picture between them stay one list, so the numbers go on instead of starting at 1 again.
  if (kind === "obs") expect(await page.evaluate(() => [...document.querySelectorAll("ol")].find(l => /Drag StayOnTarget\.html from the folder/.test(l.innerText)).children.length)).toBe(4);
  expect({ asked, errors }).toEqual({ asked: [], errors: [] });
});

test("In-Game's zip gets its guide and licenses from the same places", () => {
  const ps = fs.readFileSync(path.join(ROOT, "ingame/package.ps1"), "utf8");
  expect(ps).toMatch(/node \.github\/make-guide\.js ingame \(Join-Path \$docs "Guide\.html"\)\r?\nif \(\$LASTEXITCODE -ne 0\) \{ throw/);
  for (const f of ["StayOnTarget.html", "ingame/README.txt", "ingame/THIRD-PARTY-NOTICES.txt", "link/LICENSE-STAR-CITIZEN-DEVELOPER-TERMS.txt", "LICENSE", "fonts/OFL-*.txt", "ingame/Check-GSync.ps1", "ingame/Check-Performance.ps1"]) expect(ps, f).toContain(f);
});
