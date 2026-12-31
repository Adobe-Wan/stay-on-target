// Groups inside groups (AdobeWan, 2026-12-30: "Group for moving components / Left Joystick / Nested group/container: roll +
// Throttle, styled for a shared background plus border / Right stick. No background behind EVERYTHING. Reference figma").
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

const VID = h.DEV.virpil().id;
const stick = (id, x) => ({ id, type: "stick", x, y: 400, label: id, match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {}, group: "ship" });
const bar = (id, y) => ({ id, type: "axis", x: 700, y, label: id, match: VID, nth: 0, axes: { a: 2 }, inv: {}, orient: "h", bgAlpha: 0, group: "ship", inner: ["row"] });
const ship = (settings = {}, more = []) => ({ ver: 3, savedAt: 1, settings: { background: "solid", bgColor: "#24303c", groupNames: { ship: "Gladius", row: "Roll and Throttle" }, ...settings },
  widgets: [stick("left", 400), bar("roll", 400), bar("thr", 480), stick("right", 1000), ...more] });
const open = (app, profile = ship()) => app.open({ profile, devices: [h.DEV.virpil()], query: "?edit" });
const sel = page => page.evaluate(() => [...selected].sort().join(" "));
const paths = page => page.evaluate(() => Object.fromEntries(profile.widgets.map(w => [w.id, groupsOf(w).join(">")])));
const click = async (page, id) => { const b = await page.locator(`#stage .widget[data-id="${id}"]`).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
const into = async (page, id) => { const b = await page.locator(`#stage .widget[data-id="${id}"]`).boundingBox(); await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2); };
const ALL = "left right roll thr";

test("a click picks the outer group, each double-click goes one level in, Esc comes back out", async ({ app, page }) => {
  await open(app);
  await click(page, "roll"); expect(await sel(page)).toBe(ALL);
  await into(page, "roll"); expect(await sel(page)).toBe("roll thr");
  await expect(page.locator("#panel h3").first()).toHaveText("Roll and Throttle");
  await expect(page.locator("#panel .bind-row")).toContainText("In Gladius");
  await into(page, "roll"); expect(await sel(page)).toBe("roll");
  await click(page, "thr"); expect(await sel(page)).toBe("thr");   // still inside the inner group
  await click(page, "left"); expect(await sel(page)).toBe("left");   // one level up, still inside the ship's
  await click(page, "roll"); expect(await sel(page)).toBe("roll thr");
  await into(page, "thr"); expect(await sel(page)).toBe("thr");
  for (const want of ["roll thr", ALL, ""]) { await page.keyboard.press("Escape"); expect(await sel(page)).toBe(want); }
});

test("Ctrl+G inside a group nests, Ctrl+Shift+G takes out one level and leaves the groups inside", async ({ app, page }) => {
  const p = ship({}, [{ ...stick("extra", 1300), group: undefined }]); await open(app, p);
  await page.evaluate(() => { setSelection(["left", "roll", "thr"]); }); await page.keyboard.press("Control+g");
  let at = await paths(page); const g = at.left.split(">")[1];
  expect(at).toEqual({ left: "ship>" + g, roll: `ship>${g}>row`, thr: `ship>${g}>row`, right: "ship", extra: "" });
  await page.keyboard.press("Control+Shift+g");
  expect(await paths(page)).toEqual({ left: "ship", roll: "ship>row", thr: "ship>row", right: "ship", extra: "" });
  await page.evaluate(() => { setSelection(profile.widgets.map(w => w.id)); }); await page.keyboard.press("Control+g");   // the whole ship and one more: the ship stays a group
  at = await paths(page); const o = at.extra;
  expect(at).toEqual({ left: o + ">ship", roll: o + ">ship>row", thr: o + ">ship>row", right: o + ">ship", extra: o });
  await page.evaluate(() => { setSelection(["roll", "thr"]); }); await page.keyboard.press("Control+d");   // a copy of the inner group stands on its own, whole
  const copy = await page.evaluate(() => profile.widgets.filter(w => selected.has(w.id)).map(w => groupsOf(w)));
  expect(copy).toHaveLength(2); expect(copy[0]).toHaveLength(1); expect(copy[0]).toEqual(copy[1]);
});

test("Layers shows a group inside its group, indented, and picks and folds it", async ({ app, page }) => {
  await open(app);
  const rows = () => page.evaluate(() => [...document.querySelectorAll("#layers .lrow")].map(r => [r.querySelector(".nm").textContent, parseFloat(getComputedStyle(r).paddingLeft)]));
  expect(await rows()).toEqual([["Gladius", 8], ["right", 32], ["Roll and Throttle", 32], ["thr", 48], ["roll", 48], ["left", 32]]);
  await page.locator('#layers [data-group="row"] .nm').click(); expect(await sel(page)).toBe("roll thr");
  await page.locator('#layers [data-group="row"] [data-fold]').click(); expect((await rows()).map(r => r[0])).toEqual(["Gladius", "right", "Roll and Throttle", "left"]);
});

test("a background on the inner group only; one on the outer goes round it, behind it, and fades both", async ({ app, page }) => {
  await open(app, ship({ groupStyles: { row: { on: true, bgAlpha: 60, pad: 12 } } }));
  const box = g => page.evaluate(g => { const e = document.querySelector(`.gplate[data-group="${g}"]`); return e && [e.offsetLeft, e.offsetTop, e.offsetLeft + e.offsetWidth, e.offsetTop + e.offsetHeight]; }, g);
  const inner = await box("row"); expect(await box("ship")).toBeNull();
  await page.evaluate(() => { profile.widgets[2].y = 700; Object.assign(profile.settings.groupStyles, { ship: { on: true, pad: 8, opacity: 50 } }); rebuildAll(); });
  const low = await box("row"), out = await box("ship");
  expect(low[1]).toBe(inner[1]); expect(out[3]).toBe(low[3] + 8);   // its padding is outside the inner background
  expect(await page.evaluate(() => [...document.querySelectorAll("#stage > .gplate, #stage > .widget")].map(e => e.dataset.group || e.dataset.id))).toEqual(["ship", "left", "row", "roll", "thr", "right"]);
  expect(await page.evaluate(() => [".gplate[data-group=row]", ".widget[data-id=thr]"].map(q => +getComputedStyle(document.querySelector("#stage " + q)).opacity))).toEqual([0.5, 0.5]);
  // Both start at the same widget: the outer one still goes behind.
  await page.evaluate(() => { profile.widgets.push(profile.widgets.shift()); rebuildAll(); });
  expect(await page.evaluate(() => [...document.querySelectorAll("#stage > .gplate")].map(e => e.dataset.group))).toEqual(["ship", "row"]);
});

test("a file's groups are made to nest: one parent each, none on a single widget, a limit on depth", async ({ app, page }) => {
  const w = (id, group, inner) => ({ ...stick(id, 400), group, inner });
  await open(app, { ...ship(), widgets: [w("a", "x", ["in"]), w("b", "x", ["in"]), w("c", "y", ["in"]), w("d", "y", "in"), w("e", undefined, ["in"]), w("f", "z", ["solo"]), w("g", "z", [1, "<b>", "z"]), w("h", "deep", Array.from({ length: 40 }, (_, i) => "n" + i)), w("i", "deep", Array.from({ length: 40 }, (_, i) => "n" + i))] });
  const at = await paths(page);
  expect(at).toMatchObject({ a: "x>in", b: "x>in", c: "y", d: "y", e: "", f: "z", g: "z" });
  expect(at.h.split(">")).toHaveLength(8);
});

// A ship layout's Roll and Throttle group, through what a pilot does to a ship (found in review, 2026-12-30).
const place = async (app, page, id = "ship-aegis-gladius") => { await app.open({ profile: { ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [] }, query: "?edit" });
  await page.evaluate(id => { closeWelcome(); addPreset(id); closeWizard(); window.by = l => profile.widgets.find(w => w.label === l); window.row = () => { const g = by("Roll").inner?.at(-1); return g && groupStyle(g); };
    window.shape = () => profile.widgets.map(w => [w.label, groupsOf(w).map(g => profile.settings.groupNames[g] || "?").join(" > ")]); }, id); };
const NESTED = [["Roll", "Gladius > Roll and Throttle"], ["Strafe", "Gladius"], ["Pitch / Yaw", "Gladius"], ["THR", "Gladius > Roll and Throttle"]];

test("a ship keeps its Roll and Throttle group through a Display Style switch, whatever the pilot ungrouped, nested or removed", async ({ app, page }) => {
  await place(app, page);
  expect(await page.evaluate(() => shape())).toEqual(NESTED);
  // the ship's own group taken off: the switch puts the ship back together, and never makes one background behind everything
  expect(await page.evaluate(() => { setSelection(profile.widgets.map(w => w.id)); ungroupSelected(); setShipLook("minimal"); return [shape(), document.querySelectorAll(".gplate").length]; })).toEqual([NESTED, 1]);
  // a group of the pilot's inside the ship's stays, with its background
  expect(await page.evaluate(() => { setSelection([by("Strafe"), by("Roll"), by("THR")].map(w => w.id)); groupSelected(); const g = by("Strafe").inner[0]; profile.settings.groupNames[g] = "Mine"; profile.settings.groupStyles[g] = { on: true }; setShipLook("panel"); setShipLook("minimal"); return [shape(), profile.settings.groupStyles[g]]; }))
    .toEqual([[["Roll", "Gladius > Mine > Roll and Throttle"], ["Strafe", "Gladius > Mine"], ["Pitch / Yaw", "Gladius"], ["THR", "Gladius > Mine > Roll and Throttle"]], { on: true }]);
  // Throttle removed: Roll keeps a whole background, and what the pilot chose for it
  expect(await page.evaluate(() => { row().bg = "#102030"; setSelection([by("THR").id]); deleteSelected(); setShipLook("panel"); return [row().on, row().bg, by("Roll").frame]; })).toEqual([true, "#102030", undefined]);
});

test("Style on a whole ship reaches the background Roll and Throttle share; on the two alone it is their own", async ({ app, page }) => {
  await place(app, page);
  const pick = names => page.evaluate(names => { panelTab = groupPanelTab = "style"; setSelection(names.map(n => by(n).id)); }, names), all = ["Roll", "Strafe", "Pitch / Yaw", "THR"];
  const alphas = () => page.evaluate(() => [row().bgAlpha, ...["Roll", "THR", "Strafe", "Pitch / Yaw"].map(n => by(n).bgAlpha)]);
  await pick(all);
  const slider = page.locator('#panel input[aria-label="Background opacity"]').first();
  expect(+await slider.inputValue()).toBe((await alphas())[0]);
  await slider.evaluate(e => { e.value = 40; e.dispatchEvent(new Event("input", { bubbles: true })); });
  expect(await alphas()).toEqual([40, 0, 0, 40, 40]);
  await page.evaluate(() => { document.querySelector('#panel [data-v="hexagon"]').click(); });
  expect(await page.evaluate(() => [row().frame.k, by("Strafe").frame.k, by("Roll").frame, by("THR").frame])).toEqual(["hexagon", "hexagon", undefined, undefined]);
  // Tilted together, the background leans with them
  await page.evaluate(() => { document.querySelector('#panel .look-tile[aria-label="Low Left"]').click(); drawGroups(); });
  expect(await page.evaluate(() => { const t = e => getComputedStyle(e).transform; return t(document.querySelector(".gplate")) === t(runtime[by("Roll").id].root) && t(document.querySelector(".gplate")) !== "none"; })).toBe(true);
  await pick(["Roll", "THR"]);
  await slider.evaluate(e => { e.value = 20; e.dispatchEvent(new Event("input", { bubbles: true })); });
  expect(await alphas()).toEqual([40, 20, 20, 40, 40]);
});

test("Reset to Ship Layout brings the Roll and Throttle group and its background back", async ({ app, page }) => {
  await place(app, page);
  const style = await page.evaluate(() => JSON.stringify(row()));
  expect(await page.evaluate(() => { setSelection([by("Roll").id, by("THR").id]); ungroupSelected(); const off = row(); resetToShipLayout(profile.widgets); return [off, shape(), JSON.stringify(row())]; })).toEqual([undefined, NESTED, style]);
  expect(await page.evaluate(() => { delete row().on; resetToShipLayout([by("Roll")]); return JSON.stringify(row()); })).toBe(style);
  expect(await page.evaluate(() => { setSelection([by("THR").id]); deleteSelected(); row().bgAlpha = 5; resetToShipLayout([by("Roll")]); return JSON.stringify(row()); })).toBe(style);
});

test("ungrouping Roll and Throttle leaves them where they are after a reload", async ({ app, page }) => {
  await place(app, page, "ship-gatac-hyun");
  const tops = () => page.evaluate(() => { const c = runtime[profile.widgets.find(w => w.label === "Roll").id].canvas; return c.getBoundingClientRect().top; });
  await page.evaluate(() => { setSelection([by("Roll").id, by("THR").id]); ungroupSelected(); });
  const before = await tops(); await page.evaluate(() => rebuildAll());
  expect(await tops()).toBe(before);
});
