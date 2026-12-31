// A picked group is one object (AdobeWan, 2026-12-31: "the selection box is still around the individual widgets, and it's not
// evident that I'm editing the box itself. Draw inspiration from Figma patterns").
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

const VID = h.DEV.virpil().id;
const base = (id, x, y, more) => ({ id, x, y, label: id, match: VID, nth: 0, inv: {}, ...more });
const stick = (id, x, more = {}) => base(id, x, 400, { type: "stick", axes: { x: 0, y: 1 }, group: "ship", ...more });
const bar = (id, y) => base(id, 700, y, { type: "axis", axes: { a: 2 }, orient: "h", bgAlpha: 0, group: "ship", inner: ["row"] });
const open = (app, look = { on: true, bgAlpha: 60, pad: 12 }) => app.open({ profile: { ver: 3, savedAt: 1, settings: { groupNames: { ship: "Gladius", row: "Roll and Throttle" }, ...(look ? { groupStyles: { row: look } } : {}) },
  widgets: [stick("left", 400), bar("roll", 400), bar("thr", 480), stick("right", 1000), stick("alone", 1300, { group: undefined })] }, devices: [h.DEV.virpil()], query: "?edit" });
// What a pilot sees as picked: the boxes with a name, the thin one under the pointer, widgets with an outline of their own, lit rows.
const seen = page => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done({
  boxes: [...document.querySelectorAll("#picks .gpick:not(.over)")].map(e => e.textContent), over: [...document.querySelectorAll("#picks .gpick.over")].map(e => e.dataset.group),
  outlined: [...document.querySelectorAll("#stage .widget")].filter(e => [e, e.querySelector(".inp-area")].some(n => n && getComputedStyle(n).outlineStyle !== "none")).map(e => e.dataset.id),
  rows: [...document.querySelectorAll("#layers .lrow[aria-selected=true] .nm")].map(e => e.textContent), handles: document.querySelector("#resize").classList.contains("on") })))));
const rect = (page, q) => page.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, q);
const mid = async (page, id) => { const b = await page.locator(`#stage .widget[data-id="${id}"]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const away = page => page.mouse.move(700, 800);
const near = (a, b, d = 0.6) => a.forEach((v, i) => expect(Math.abs(v - b[i]), `${a} and ${b}`).toBeLessThanOrEqual(d));

test("a group picked in Layers has one named box round its background, and one lit row", async ({ app, page }) => {
  await open(app);
  await page.locator('#layers [data-group="row"] .nm').click(); await away(page);
  expect(await seen(page)).toEqual({ boxes: ["Roll and Throttle"], over: [], outlined: [], rows: ["Roll and Throttle"], handles: false });
  const k = await page.evaluate(() => overlayScale()), out = ([l, t, r, b]) => [l - 4 * k, t - 4 * k, r + 4 * k, b + 4 * k];
  near(await rect(page, "#picks .gpick"), out(await rect(page, '.gplate[data-group="row"]')));
  await expect(page.locator("#layers .lrow.in-sel .nm")).toHaveText(["thr", "roll"]);
  // It stays round the group while it is dragged, and when its padding changes.
  const c = await mid(page, "roll"); await page.mouse.move(...c); await page.mouse.down(); await page.mouse.move(c[0] + 40, c[1] + 90, { steps: 4 });
  expect((await seen(page)).boxes).toEqual(["Roll and Throttle"]); near(await rect(page, "#picks .gpick"), out(await rect(page, '.gplate[data-group="row"]')));
  await page.mouse.up(); await page.evaluate(() => { profile.settings.groupStyles.row.pad = 32; drawGroups(); });
  await seen(page); near(await rect(page, "#picks .gpick"), out(await rect(page, '.gplate[data-group="row"]')));
});

test("one click picks the group and another leaves it picked; a double-click goes in, Esc comes out", async ({ app, page }) => {
  await open(app, null); const at = await mid(page, "thr");
  await page.mouse.move(...at); expect(await seen(page), "the group a click would pick").toMatchObject({ boxes: [], over: ["ship"], outlined: [] });
  await page.mouse.click(...at); expect(await seen(page), "and what a double-click would").toMatchObject({ boxes: ["Gladius"], over: ["row"], outlined: [], rows: ["Gladius"] });
  await page.mouse.click(...at); expect((await seen(page)).boxes).toEqual(["Gladius"]);
  await page.mouse.dblclick(...at); expect(await seen(page)).toMatchObject({ boxes: ["Roll and Throttle"], over: [], outlined: ["thr"] });   // under the pointer: what comes next
  await page.mouse.dblclick(...at); expect(await seen(page)).toEqual({ boxes: [], over: [], outlined: ["thr"], rows: ["thr"], handles: true });
  await away(page);
  for (const boxes of [["Roll and Throttle"], ["Gladius"], []]) { await page.keyboard.press("Escape"); expect(await seen(page)).toMatchObject({ boxes, outlined: [] }); }
  // Beside another widget, the group still has its one box and the widget its own.
  await page.mouse.click(...at); await page.keyboard.down("Shift"); await page.mouse.click(...await mid(page, "alone")); await page.keyboard.up("Shift"); await away(page);
  expect(await seen(page)).toMatchObject({ boxes: ["Gladius"], outlined: ["alone"], rows: ["alone", "Gladius"] });
  await page.evaluate(() => setEditing(false)); expect((await seen(page)).boxes).toEqual([]);
});

test("the panel says it is the group, opens on Group, and keeps the tab chosen there apart from a widget's", async ({ app, page }) => {
  await open(app); const now = () => page.locator("#panel [role=tab][aria-selected=true]").textContent(), pick = q => page.locator(`#layers ${q} .nm`).click();
  await pick('[data-id="left"]'); expect(await now()).toBe("Layout"); await expect(page.locator("#panel .p-head .kind")).toHaveCount(0);
  await pick('[data-group="row"]'); expect(await now()).toBe("Group");
  await expect(page.locator("#panel .p-head .kind")).toHaveText("Group · 2 widgets"); await expect(page.locator("#panel .p-head h3")).toHaveText("Roll and Throttle");
  await expect(page.locator("#panel .p-head > .hint")).toContainText("Changes the group as a whole: its background, border and spacing.");
  await page.click("#ptab-style"); await expect(page.locator("#panel .p-head > .hint")).toContainText("Changes all 2 widgets in it.");
  await pick('[data-id="left"]'); expect(await now()).toBe("Layout");
  await pick('[data-group="ship"]'); expect(await now()).toBe("Style");
});
