// Link refuses websites, and a page opened from a file in a browser looks like one to it. The page says the key Link
// writes into link-key.js beside it (link/src/page_key.rs). Link is simulated here; its side is tested in link/.
const { test, expect } = require("./fixtures/app");
const KEY = "0123456789abcdef0123456789abcdef";

// Refuses every connection without the key, as Link does. The file exists only once `file.there` is true.
async function fakeLink(page, file) {
  const urls = [];
  await page.route(u => u.href.endsWith("/link-key.js"), r => file.there ? r.fulfill({ contentType: "text/javascript", body: `window.SOT_LINK_KEY = "${file.key || KEY}";` }) : r.abort());
  await page.routeWebSocket(/^ws:\/\/localhost:2943\//, ws => {
    urls.push(ws.url());
    if (!ws.url().endsWith("?key=" + KEY)) return ws.close({ code: 1008 });
    ws.onMessage(() => {});
    ws.send(JSON.stringify(ws.url().includes("/bindings") ? { t: "hello", v: 1, app: "Stay On Target Link", binds: true } : { t: "hello", v: 1, app: "Stay On Target Link", ver: "9.9.9" }));
  });
  return urls;
}
const ON = { "joi.shipDetect": JSON.stringify({ on: true, agreed: true }) };

test("the page finds a key written after it opened, and connects both ways with it", async ({ app, page }) => {
  const file = { there: false }, urls = await fakeLink(page, file);
  await app.open({ storage: ON });
  await expect.poll(() => urls.length).toBeGreaterThan(0);
  expect(await page.evaluate(() => !!link.helper)).toBe(false);
  file.there = true;   // the pilot opens Link
  await expect.poll(() => page.evaluate(() => link.ws?.readyState === 1 && !!link.helper), { timeout: 8000 }).toBe(true);
  await page.evaluate(() => { gameCfg.on = true; gameConnect(); });
  await expect.poll(() => page.evaluate(() => gb.status)).toBe("reading");
  expect(urls.at(-1)).toBe(`ws://localhost:2943/bindings?key=${KEY}`);
});

test("a key that isn't one is never put in the address, and with Ship Detection off the file isn't looked for", async ({ app, page }) => {
  const urls = await fakeLink(page, { there: true, key: "x&y=1" });
  let asked = 0; page.on("request", r => { if (r.url().endsWith("/link-key.js")) asked++; });
  await app.open({});
  await page.waitForTimeout(300);
  expect([asked, urls.length]).toEqual([0, 0]);
  await page.evaluate(() => { linkCfg.on = linkCfg.agreed = true; linkConnect(); });
  await expect.poll(() => asked).toBeGreaterThan(0);
  await expect.poll(() => urls.length).toBeGreaterThan(0);
  expect(urls.every(u => !u.includes("key"))).toBe(true);
});
