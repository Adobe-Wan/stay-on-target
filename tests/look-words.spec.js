// The last look before 3.0 (2026-12-25): buttons keep their words on one line, and texts say where a thing is.
const { test, expect } = require("./fixtures/app");
const { openMore } = require("./fixtures/panel");
const VP = "VPC Alpha Prime R (Vendor: 3344 Product: 0138)";
const W = [["st", "stick", { x: 0, y: 1 }], ["ax", "axis", { a: 2 }], ["pe", "pedals", { r: 5 }]].map(([id, type, axes], i) => ({ id, type, label: id, x: 100 + 200 * i, y: 500, match: VP, nth: 0, axes, inv: {} }));
// Buttons whose own text breaks onto a second line.
const wrapped = (page, sel) => page.evaluate(sel => [...document.querySelectorAll(sel)].filter(b => b.getClientRects().length && [...b.childNodes].some(n => {
  if (n.nodeType !== 3 || !n.data.trim()) return false;
  const r = document.createRange(); r.selectNodeContents(n);
  return new Set([...r.getClientRects()].filter(q => q.width > 1).map(q => Math.round(q.top))).size > 1;
})).map(b => b.innerText), sel);

for (const [width, height] of [[960, 600], [1920, 1080]]) test(`no button's words wrap at ${width} x ${height}: panel, Display Style, Place the Layout`, async ({ app, page }) => {
  await page.setViewportSize({ width, height });
  await app.open({ query: "?edit", profile: { ver: 2, settings: {}, widgets: W }, storage: { "joi.gameBinds": JSON.stringify({ offered: true }) } });
  for (const ids of [["st"], ["pe"], ["st", "ax", "pe"]]) {
    await page.evaluate(ids => setSelection(ids), ids);
    await openMore(page);
    expect(await wrapped(page, "#panel button"), ids.join()).toEqual([]);
  }
  await page.evaluate(() => { setSelection([]); openShips(); });
  await page.locator('#ships-list [data-ship-pick="ship-aegis-gladius"]').click();
  const next = page.locator("#ships [data-ships=next]");
  await next.click(); await next.click();
  await expect(page.locator("#ships-title")).toHaveText("Place the Layout");
  expect(await wrapped(page, "#ships .foot button, #layers .look button")).toEqual([]);
  expect(await page.evaluate(() => { const d = document.querySelector("#ships .dialog").getBoundingClientRect(); return [...document.querySelectorAll("#ships .foot button")].every(b => !b.getClientRects().length || b.getBoundingClientRect().right <= d.right - 16); }), "the buttons stay inside the window").toBe(true);
});
