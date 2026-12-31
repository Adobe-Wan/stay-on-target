// What a hand trained on Figma or Photoshop does without looking (AdobeWan, 2026-12-31: "5 fixes: yes"): Undo right after a
// switch, a group that aligns as one object, Alt drags a copy, Shift keeps to one axis, and one Esc too many does no harm.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

const VID = h.DEV.virpil().id;
const stick = (id, x, y, o = {}) => ({ id, type: "stick", x, y, label: id, match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {}, ...o });
const bar = (id, x, y, o = {}) => ({ id, type: "axis", x, y, label: id, match: VID, nth: 0, axes: { a: 2 }, inv: {}, orient: "h", ...o });
const ship = () => [stick("left", 400, 300, { group: "ship" }), bar("roll", 700, 300, { group: "ship", inner: ["row"] }), bar("thr", 700, 420, { group: "ship", inner: ["row"] }), stick("right", 1000, 300, { group: "ship" })];
const open = (app, widgets, settings = {}) => app.open({ profile: { ver: 3, savedAt: 1, settings: { gridSnap: false, smartGuides: false, ...settings }, widgets }, devices: [h.DEV.virpil()], query: "?edit" });
const spots = page => page.evaluate(() => Object.fromEntries(profile.widgets.map(w => [w.id, [w.x, w.y]])));
const picked = page => page.evaluate(() => [...selected].sort().join(" "));
const pick = (page, ids, tab = "layout") => page.evaluate(([ids, tab]) => { panelTab = groupPanelTab = tab; setSelection(ids); }, [ids, tab]);
const at = async (page, id) => { const b = await page.locator(`#stage .widget[data-id="${id}"]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const moves = (a, b, ids) => new Set(ids.map(i => `${b[i][0] - a[i][0]} ${b[i][1] - a[i][1]}`));
const ALL = ["left", "roll", "thr", "right"];
// Presses, moves and lets go, with keys held from before the press (keys) or only from the middle of the move on (late).
async function drag(page, id, dx, dy, { keys = [], late = [] } = {}) {
  const [x, y] = await at(page, id), k = await page.evaluate(() => overlayScale());
  for (const key of keys) await page.keyboard.down(key);
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx * k / 2, y + dy * k / 2);
  for (const key of late) await page.keyboard.down(key);
  await page.mouse.move(x + dx * k, y + dy * k); await page.mouse.up();
  for (const key of [...keys, ...late]) await page.keyboard.up(key);
}

test("Undo, Delete and Esc work right after a click on a switch or a slider, which keeps its own keys", async ({ app, page }) => {
  await open(app, [stick("a", 400, 300), bar("b", 900, 300)]); await pick(page, ["a"], "input");
  const snap = () => page.evaluate(() => JSON.stringify(profile.widgets)), before = await snap();
  await page.locator("#panel .switch:visible", { has: page.getByRole("switch", { name: "Invert X" }) }).click();
  expect(await snap()).not.toBe(before);
  expect(await page.evaluate(() => document.activeElement.type)).toBe("checkbox");
  await page.keyboard.press("Control+z"); expect(await snap()).toBe(before);
  await pick(page, ["a"], "layout"); const range = page.locator("#panel input[type=range]:visible").first();
  await range.focus(); const v = +await range.inputValue(); await page.keyboard.press(v < +await range.getAttribute("max") ? "ArrowRight" : "ArrowLeft");
  expect(+await range.inputValue()).not.toBe(v); expect((await spots(page)).a, "an arrow moves the slider, not the widget").toEqual([400, 300]);
  await page.evaluate(() => { hist.at = 0; }); await page.keyboard.press("Control+z"); expect(await snap()).toBe(before);
  await page.locator("#panel input[type=range]:visible").first().focus(); await page.keyboard.press("Escape"); expect(await picked(page)).toBe("");
  await pick(page, ["a"], "layout"); await page.locator("#panel input[type=number]:visible").first().focus();
  await page.keyboard.press("Delete"); expect(Object.keys(await spots(page)), "a field that is typed in keeps Delete").toEqual(["a", "b"]);
  await pick(page, ["a"], "layout"); await page.locator("#panel input[type=range]:visible").first().focus();
  await page.keyboard.press("Delete"); expect(Object.keys(await spots(page))).toEqual(["b"]);
});

test("Align moves a whole group as one object: to the screen by itself, to the others next to more", async ({ app, page }) => {
  await open(app, [...ship(), stick("free", 1500, 700)]);
  const start = await spots(page); await pick(page, ALL);
  const icons = page.getByRole("group", { name: "Align to screen" }); await expect(icons).toBeVisible();
  await icons.getByRole("button", { name: "Align left" }).click();
  let now = await spots(page); expect(moves(start, now, ALL).size).toBe(1); expect(now.left[0]).toBe(0); expect(now.left[1]).toBe(300);
  await icons.getByRole("button", { name: "Align centers horizontally" }).click();
  const mid = await page.evaluate(() => { const b = unionBox(selectedItems(), selectedItems().map(inputBox)); return b.x + b.w / 2 - canvasSize().w / 2; });
  expect(Math.abs(mid), "to the nearest whole pixel").toBeLessThan(0.51); now = await spots(page); expect(moves(start, now, ALL).size).toBe(1);
  // A group's own background is what meets the screen's edge.
  await page.evaluate(() => { profile.settings.groupStyles = { ship: { on: true, bg: "#101820", bgAlpha: 80, pad: 20 } }; drawGroups(); align("left"); });
  expect(await page.evaluate(() => Math.round(groupBox("ship").x))).toBe(0);
  // The group inside it, picked whole, moves on its own.
  const a = await spots(page); await pick(page, ["roll", "thr"]); await page.evaluate(() => align("top"));
  const b = await spots(page); expect(moves(a, b, ["roll", "thr"]).size).toBe(1); expect(b.left).toEqual(a.left); expect(b.roll[1]).toBeLessThan(a.roll[1]);
  // With a widget outside the group, the two line up with each other.
  await pick(page, [...ALL, "free"]); await expect(page.getByRole("group", { name: "Align to each other" })).toBeVisible();
  const c = await spots(page); await page.evaluate(() => align("bottom")); const d = await spots(page); expect(moves(c, d, ALL).size).toBe(1);
  const low = await page.evaluate(() => { const y = ws => { const b = unionBox(ws, ws.map(inputBox)); return b.y + b.h; }; return [y(profile.widgets.filter(w => w.group)), y(profile.widgets.filter(w => !w.group))]; });
  expect(Math.abs(low[0] - low[1])).toBeLessThanOrEqual(1);
});

test("Alt drags a copy and leaves the original, also when Alt comes late; one Undo takes it back", async ({ app, page }) => {
  await open(app, ship(), { groupStyles: { ship: { on: true, bg: "#101820", bgAlpha: 80, pad: 20 } } });
  for (const how of [{ keys: ["Alt"] }, { late: ["Alt"] }]) {
    await page.evaluate(() => setSelection([])); const start = await spots(page);
    await drag(page, "left", 60, 400, how);
    const now = await spots(page), copies = Object.keys(now).filter(i => !ALL.includes(i));
    for (const i of ALL) expect(now[i]).toEqual(start[i]);
    expect(copies.length).toBe(4); expect(await picked(page)).toBe([...copies].sort().join(" "));
    copies.forEach((c, i) => { expect(Math.abs(now[c][0] - start[ALL[i]][0] - 60)).toBeLessThanOrEqual(1); expect(Math.abs(now[c][1] - start[ALL[i]][1] - 400)).toBeLessThanOrEqual(1); });
    const gs = await page.evaluate(ids => ({ own: [...new Set(ids.map(i => profile.widgets.find(w => w.id === i).group))], looks: Object.keys(profile.settings.groupStyles).length }), copies);
    expect(gs.own.length).toBe(1); expect(gs.own[0]).not.toBe("ship"); expect(gs.looks).toBe(2);
    await page.keyboard.press("Control+z"); expect(await spots(page)).toEqual(start);
  }
  const start = await spots(page); await page.keyboard.down("Alt"); await page.mouse.click(...await at(page, "left")); await page.keyboard.up("Alt");
  expect(await spots(page), "a click copies nothing").toEqual(start);
});

test("Alt+drag on a part of an Auto Layout group leaves the group's row as it was", async ({ app, page }) => {
  const g = o => ({ group: "g", ...o });
  await open(app, [bar("a", 400, 400, g()), bar("b", 700, 400, g()), bar("c", 1000, 400, g())], { groupStyles: { g: { auto: { dir: "row", gap: 24, align: "c" } } } });
  await page.evaluate(() => save()); const start = await spots(page);
  await pick(page, ["a"]); await drag(page, "a", 700, 200, { late: ["Alt"] });
  const now = await spots(page); for (const i of ["a", "b", "c"]) expect(now[i]).toEqual(start[i]);
  expect(Object.keys(now).length).toBe(4);
});

test("Shift keeps a drag to one axis and off the guides of the other; Shift+click still adds and takes out", async ({ app, page }) => {
  await open(app, [stick("a", 400, 300), stick("b", 900, 304)], { smartGuides: true });   // b is 4 px lower: a guide within reach
  await page.evaluate(() => setSelection(["a"]));
  await drag(page, "a", 200, 30, { keys: ["Shift"] }); let now = await spots(page);
  expect(now.a[1]).toBe(300); expect(now.a[0]).toBeGreaterThan(560); expect(await picked(page)).toBe("a");
  await drag(page, "a", 10, 200, { late: ["Shift"] }); expect((await spots(page)).a[0]).toBe(now.a[0]); expect((await spots(page)).a[1]).toBeGreaterThan(450);
  const click = async id => page.mouse.click(...await at(page, id)); now = await spots(page);
  await page.keyboard.down("Shift"); await click("b"); expect(await picked(page)).toBe("a b"); await click("a"); expect(await picked(page)).toBe("b"); await page.keyboard.up("Shift");
  expect(await spots(page)).toEqual(now);
});

test("Esc steps back to nothing selected and stays in Edit Mode; E still leaves", async ({ app, page }) => {
  await open(app, ship()); await page.evaluate(() => setSelection(["roll"]));
  for (const want of ["roll thr", "left right roll thr", "", "", ""]) { await page.keyboard.press("Escape"); expect(await picked(page)).toBe(want); }
  await expect(page.locator("body")).toHaveClass(/editing/);
  await page.keyboard.press("e"); await expect(page.locator("body")).not.toHaveClass(/editing/);
});
