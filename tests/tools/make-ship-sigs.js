// Makes the cockpit fingerprints in StayOnTarget.html (SHIP_SIGS) from screenshots, with the page's own code, so
// what is stored is exactly what the page computes for a capture.
//
//   node tests/tools/make-ship-sigs.js <ships.json>
//
// ships.json maps a ship id from SHIP_TEMPLATES to one or more screenshot files of that cockpit, forward view:
//   { "ship-anvil-arrow": ["/path/arrow.jpg"], "ship-aegis-avenger-titan": ["/path/a.jpg", "/path/b.jpg"] }
// The screenshots are AdobeWan's own and are not kept in the repository.
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("@playwright/test");

const APP = path.resolve(__dirname, "..", "..", "StayOnTarget.html");
(async () => {
  const ships = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const page = await browser.newPage();
  await page.goto(pathToFileURL(APP).href + "?edit");
  const out = {};
  for (const [id, files] of Object.entries(ships)) {
    out[id] = [];
    for (const f of files) {
      const src = "data:image/jpeg;base64," + fs.readFileSync(f).toString("base64");
      out[id].push(await page.evaluate(async src => {
        const base = sigBase(await loadImage(src)), sh = sigShape(base), hu = sigHues(base), by = new Uint8Array(sh.length + hu.length);
        sh.forEach((v, i) => { by[i] = Math.max(0, Math.min(255, Math.round(v * 400) + 128)); });
        hu.forEach((v, i) => { by[sh.length + i] = Math.round(v * 255); });
        return btoa(String.fromCharCode(...by));
      }, src));
    }
  }
  await browser.close();
  const html = fs.readFileSync(APP, "utf8"), a = html.indexOf("const SHIP_SIGS = {"), b = html.indexOf("\n};", a);
  if (a < 0 || b < 0) throw new Error("SHIP_SIGS not found");
  const body = Object.entries(out).map(([id, sigs]) => `  "${id}": [${sigs.map(s => `"${s}"`).join(",\n    ")}]`).join(",\n");
  fs.writeFileSync(APP, html.slice(0, a) + "const SHIP_SIGS = {\n" + body + html.slice(b));
  console.log(Object.entries(out).map(([id, s]) => id + ": " + s.length).join("\n"));
})();
