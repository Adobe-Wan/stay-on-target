// Makes the ship layout collages in docs/release/ from the app itself: every ship layout on its own cockpit picture.
//
//   node tests/tools/make-ship-collage.js            all sheets
//   CHROMIUM=/opt/pw-browsers/chromium node ...      with a browser other than Playwright's own
//
// The collage shows the look a pilot gets by default, Instrument Panel (AdobeWan, 2026-12-21: "the screenshot collage is
// showing projector versions"; Instrument Panel is the default since 2026-12-19). Projection has its own sheet, named
// as such. Ships are named the way the app names them (shipLabel: no variant).
//
// Writes, in docs/release/:
//   ship-layouts-all.jpg           all 71, Instrument Panel
//   ship-layouts-page-1..6.jpg     12 a page, Instrument Panel, cropped around the widgets
//   ship-layouts-projection.jpg    all 71, Projection
//   ship-layouts-three-looks.jpg   four ships in Instrument Panel, Projection and Minimalist
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..", "..");
const APP = path.join(ROOT, "StayOnTarget.html");
const OUT = path.join(ROOT, "docs", "release");
const html = fs.readFileSync(APP, "utf8");
const VERSION = (html.match(/const JOI_VERSION = "([^"]+)"/) || [])[1] || "";
// The page's build id, as the test fixture computes it, so the page opens as one the pilot has seen before.
const BUILD = (() => {
  const t0 = html.replace(/\r\n?/g, "\n"), ss = [...t0.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const t = ss.slice(0, ss.findIndex(x => x.includes("const JOI_BUILD")) + 1).join("\n");
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, "0").slice(0, 6);
})();
const SEED = { "joi.seenVersion": VERSION, "joi.seenBuild": BUILD, "joi.game": "space", "joi.tips": JSON.stringify({ groups: true, tour: true }), "joi.layersClosed": "1" };
// Edit Mode chrome that is not part of the overlay: panels, toasts, guides, the "!" of an unbound widget, selection.
const HIDE = ".wbadge,#grid,#center-lines,#guides,#panel,#toolbar,#toast,.toast,#layers,#layers-handle,#tour,.tip,#coach{display:none!important}";
const LOOK_NAMES = { panel: "Instrument Panel", proj: "Projection", minimal: "Minimalist" };
const FOOT = `Stay On Target ${VERSION}  ·  layouts by AdobeWan  ·  cockpit screenshots captured in Star Citizen (Cloud Imperium); fan project, not affiliated`;
const THREE = ["ship-aegis-gladius", "ship-anvil-f7a-hornet-mk-ii", "ship-drake-cutlass-black", "ship-rsi-constellation-mk-iv-taurus"];

async function shoot(page, id, look, crop) {
  const url = pathToFileURL(APP).href + "?edit";
  await page.evaluate(s => { localStorage.clear(); for (const k in s) localStorage.setItem(k, s[k]); }, SEED);
  await page.goto(url); await page.waitForLoadState("load");
  const info = await page.evaluate(([id, look]) => {
    try { welcomeBack = null; closeWelcome(); } catch (e) { /* no welcome */ }
    addPreset(id, { look });
    try { closeWizard(); setSelection([]); } catch (e) { /* nothing open */ }
    const bs = profile.widgets.map(boxOf), pr = SHIP_TEMPLATES.find(t => t.id === id);
    return { label: shipLabel(pr), x0: Math.min(...bs.map(b => b.x)), x1: Math.max(...bs.map(b => b.x + b.w)), y0: Math.min(...bs.map(b => b.y)), y1: Math.max(...bs.map(b => b.y + b.h)) };
  }, [id, look]);
  await page.addStyleTag({ content: HIDE });
  await page.keyboard.press("p");   // hides the panel, so the canvas fills the window at 1920 x 1080
  await page.waitForTimeout(350);
  let clip = { x: 0, y: 0, width: 1920, height: 1080 };
  if (crop) {   // a 16:9 window around the widgets, kept on the picture
    const w = 1280, h = 720, cx = (info.x0 + info.x1) / 2, cy = (info.y0 + info.y1) / 2 + 60;
    clip = { x: Math.round(Math.min(Math.max(cx - w / 2, 0), 1920 - w)), y: Math.round(Math.min(Math.max(cy - h / 2, 0), 1080 - h)), width: w, height: h };
  }
  const buf = await page.screenshot({ type: "jpeg", quality: 90, clip });
  return { label: info.label, src: "data:image/jpeg;base64," + buf.toString("base64") };
}

function sheet({ title, sub, tiles, cols, tileW }) {
  const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  return `<!DOCTYPE html><html><head><style>
    body { margin: 0; background: #0a0f16; color: #e8eef5; font-family: Inter, "Segoe UI", "DejaVu Sans", sans-serif; }
    .s { padding: 24px 16px 20px; display: inline-block; }
    h1 { margin: 0 8px; font-size: ${tileW > 400 ? 48 : 36}px; font-weight: 600; }
    p.sub { margin: 4px 8px 16px; font-size: ${tileW > 400 ? 28 : 20}px; color: #8b98a8; }
    .g { display: grid; grid-template-columns: repeat(${cols}, ${tileW}px); gap: 12px 16px; }
    figure { margin: 0; } img { display: block; width: ${tileW}px; aspect-ratio: 16 / 9; border: 1px solid #1f2a36; }
    figcaption { font-size: ${tileW > 400 ? 20 : 14}px; padding: 6px 2px 0; }
    p.foot { margin: 20px 8px 0; font-size: ${tileW > 400 ? 20 : 15}px; color: #8b98a8; }
  </style></head><body><div class="s"><h1>${esc(title)}</h1><p class="sub">${esc(sub)}</p><div class="g">
  ${tiles.map(t => `<figure><img src="${t.src}"><figcaption>${esc(t.cap)}</figcaption></figure>`).join("")}
  </div><p class="foot">${esc(FOOT)}</p></div></body></html>`;
}

async function save(browser, file, opts) {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });
  await page.setContent(sheet(opts)); await page.waitForTimeout(200);
  await page.locator(".s").screenshot({ path: path.join(OUT, file), type: "jpeg", quality: 85 });
  await page.close();
  console.log("wrote docs/release/" + file);
}

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(APP).href + "?edit");
  const ids = await page.evaluate(() => SHIP_TEMPLATES.slice().sort((a, b) => shipLabel(a).localeCompare(shipLabel(b))).map(t => t.id));
  const n = ids.length, panel = [], panelCrop = [], proj = [];
  for (const id of ids) {
    panel.push(await shoot(page, id, "panel", true));
    proj.push(await shoot(page, id, "proj", true));
  }
  const three = [];
  for (const id of THREE) for (const look of ["panel", "proj", "minimal"]) { const t = await shoot(page, id, look, false); three.push({ ...t, cap: `${t.label}: ${LOOK_NAMES[look]}` }); }
  for (const t of panel) panelCrop.push({ ...t, cap: t.label });
  await save(browser, "ship-layouts-all.jpg", { title: `${n} ship layouts, ready to use`, sub: "Pick your ship: its layout fits around that cockpit's HUD, MFDs and radar. Shown in Instrument Panel, the default look.", tiles: panelCrop, cols: 8, tileW: 400 });
  for (let p = 0; p * 12 < n; p++) {
    const part = panelCrop.slice(p * 12, p * 12 + 12);
    await save(browser, `ship-layouts-page-${p + 1}.jpg`, { title: `Ship layouts ${p * 12 + 1} to ${p * 12 + part.length} of ${n}`, sub: "Instrument Panel (the default look), cropped around the widgets", tiles: part, cols: 3, tileW: 640 });
  }
  await save(browser, "ship-layouts-projection.jpg", { title: `${n} ship layouts in Projection`, sub: "The Projection look: lit from each cockpit's own emitter, lit strip or dash edge, or from below the screen. Never from a radar or the crosshair.", tiles: proj.map(t => ({ ...t, cap: t.label })), cols: 8, tileW: 400 });
  await save(browser, "ship-layouts-three-looks.jpg", { title: "Three looks for every ship", sub: "Instrument Panel (default), Projection and Minimalist", tiles: three, cols: 3, tileW: 640 });
  await browser.close();
})();
