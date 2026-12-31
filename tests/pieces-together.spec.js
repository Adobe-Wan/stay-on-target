// Where features built apart meet: groups with a background or Auto Layout, Hull and Shield edited like a widget, and the
// rest of the editor. Each of these failed in a review of the combined build (2026-12-31). Hull and Shield's numbers are
// simulated: not verified on hardware.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

const VID = h.DEV.virpil().id;
const bar = (id, x, y, o = {}) => ({ id, type: "axis", x, y, label: id, match: VID, nth: 0, axes: { a: 2 }, inv: {}, orient: "h", ...o });
const open = (app, widgets, settings = {}, query = "?edit") => app.open({ profile: { ver: 3, savedAt: 1, settings: { gridSnap: false, ...settings }, widgets }, devices: [h.DEV.virpil()], query });
const box = (page, id) => page.evaluate(id => boxOf(profile.widgets.find(w => w.id === id)), id);

test("a group with a background or Auto Layout stays whole on a wider screen; one without moves as it always did", async ({ app, page }) => {
  for (const style of [{ on: true }, { auto: { dir: "row", gap: 48, align: "c" } }, null]) {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await open(app, [bar("a", 440, 400, { group: "g" }), bar("b", 700, 400, { group: "g" })], { layoutW: 1920, layoutH: 1080, ...(style && { groupStyles: { g: style } }) }, "");
    const gap = async () => { const a = await box(page, "a"), b = await box(page, "b"); return b.x - a.x - a.w; }, was = await gap(); expect(was).toBeGreaterThan(40);
    await page.setViewportSize({ width: 2560, height: 1080 }); await page.evaluate(() => rebuildAll());
    if (style) expect(await gap()).toBe(was); else expect(await gap()).toBeGreaterThan(was + 100);
  }
});

test("in flight, the Hull and Shield background takes a new profile's colors and its parts' places", async ({ app, page }) => {
  await open(app, [bar("a", 100, 900)], { hullShield: true, hullPlace: "ship", hullPlates: { pair: { on: true } }, panel: "#112233" }, "");
  await page.evaluate(() => { hull.health = 0.8; hull.shield = 0.6; });
  const plate = () => page.evaluate(() => { hullPaint(); const n = document.querySelector("#hull > .hs-plate"); return [n.innerHTML, n.style.width]; });
  const was = await plate(); await page.evaluate(() => { profile.settings.panel = "#aa3300"; });
  const next = await plate(); expect(next[0]).not.toBe(was[0]);
  await page.evaluate(() => { const o = hullSpot(); profile.settings.hullOwn = { ship: { x: o.x, y: o.y, size: o.size, grouped: true, parts: { hull: { x: o.x - 200, y: o.y, size: o.size }, shield: {} } } }; });
  expect((await plate())[1]).not.toBe(was[1]);
});

test("a Minimalist stick's gauge holds still when its values change sides, and the projector knows where it is", async ({ app, page }) => {
  await open(app, [{ id: "s", type: "stick", face: "ticks", x: 600, y: 400, axes: { x: 0, y: 1 }, inv: {}, match: VID, nth: 0, label: "S", valueLayout: "axes" }], { showValues: true });
  await page.evaluate(() => { panelTab = "layout"; setSelection(["s"]); });
  const at = () => page.evaluate(() => { const r = runtime.s.canvas.getBoundingClientRect(); return [r.x, r.y].map(Math.round); }), was = await at();
  const tile = (group, name) => page.locator(`#panel [aria-label="${group}"]`).locator("button, label, [role=radio]").filter({ hasText: name }).first();
  await tile("Side for the up and down value", "Left").evaluate(e => e.click()); expect(await at()).toEqual(was);
  await tile("Side for the left and right value", "Above").evaluate(e => e.click()); expect(await at()).toEqual(was);
  expect(await page.evaluate(() => { measureHolo(runtime.s); const b = canvasBox(profile.widgets[0]), r = runtime.s; return r.canvasAt.x === b.x - profile.widgets[0].x - r.root.clientLeft && r.canvasAt.y === b.y - profile.widgets[0].y - r.root.clientTop && r.canvasAt.x + r.canvasAt.y > 0; })).toBe(true);
});

test("a background taken off a group of one ends the group at once, as a reload does", async ({ app, page }) => {
  await open(app, [bar("a", 400, 400, { group: "g" })], { groupStyles: { g: { on: true, opacity: 40 } } });
  await page.evaluate(() => { panelTab = "group"; setSelection(["a"]); });
  await page.locator("#panel .trow", { hasText: "Group Background" }).locator(".lab").click();
  await expect.poll(() => page.evaluate(() => [profile.widgets[0].group, profile.settings.groupStyles, getComputedStyle(runtime.a.root).opacity])).toEqual([undefined, undefined, "1"]);
  await expect(page.locator("#panel")).not.toContainText("Group Background");
});

test("Show Keys As keeps the new widgets in a styled group, and Hull and Shield behind them", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  await page.evaluate(() => { closeWelcome(); addPreset("wasd-mouse"); closeWizard?.(); const ws = profile.widgets; for (const w of ws) setGroups(w, ["g"]); profile.settings.groupStyles = { g: { on: true, auto: { dir: "row", gap: 16, align: "c" } } }; profile.settings.hullBehind = ws[0].id; rebuildAll(); save(); });
  const state = () => page.evaluate(() => ({ out: profile.widgets.filter(w => w.group !== "g").length, first: profile.settings.hullBehind === profile.widgets[0].id, parts: partsOf("g").length }));
  const was = await state(); expect(was.out).toBe(0);
  await page.evaluate(() => setKeyCaps(true)); const caps = await state();
  expect(caps).toEqual({ out: 0, first: true, parts: 2 });   // the keycaps are one part of the row, the mouse the other
  await page.evaluate(() => setKeyCaps(false)); expect(await state()).toEqual(was);
});

test("taking a group's background off puts its widgets back in the order a reload shows, and Hull and Shield fits right behind it", async ({ app, page }) => {
  await open(app, [bar("a", 400, 400, { group: "g" }), bar("b", 420, 410), bar("c", 440, 420, { group: "g" })], { hullShield: true, groupStyles: { g: { on: true } } });
  const order = () => page.evaluate(() => [...document.querySelectorAll("#stage > :is(.widget, #hull)")].map(e => e.dataset.id || "hull").join(" "));
  await page.evaluate(() => { hull.health = 0.8; hull.shield = 0.6; hullFollow(["a", "b", "@hull", "c"]); hullPaint(); hullOrder(); }); expect(await order()).toBe("b hull a c");
  await page.evaluate(() => { hullFollow(["@hull", "a", "b", "c"]); hullOrder(); }); expect(await order()).toBe("hull b a c");
  await page.evaluate(() => { delete profile.settings.hullBehind; delete profile.settings.groupStyles; drawGroups(); }); expect(await order()).toBe("a b c hull");
});

test("a new widget stays off a group's background, and arrow keys move Hull and Shield picked with one Auto Layout widget", async ({ app, page }) => {
  await open(app, [bar("a", 760, 960, { group: "g" }), bar("b", 1000, 960, { group: "g" })], { hullShield: true, groupStyles: { g: { on: true, pad: 32, auto: { dir: "row", gap: 40, align: "c" } } } });
  expect(await page.evaluate(() => { const w = { ...newWidgetBase(), type: "label", text: "New", x: 0, y: 0 }; addAndPlace(w); return boxesHit(boxOf(w), groupBox("g")); })).toBe(false);
  const y = () => page.evaluate(() => hullSpot().y); await page.evaluate(() => { document.activeElement.blur(); setSelection(["a", "@hull"]); }); const was = await y();
  await page.keyboard.press("ArrowDown"); expect(await y()).toBeGreaterThan(was);
});

test("Alt+drag with Hull and Shield picked too copies the widget and leaves Hull and Shield where it was; Align takes both", async ({ app, page }) => {
  await open(app, [bar("a", 400, 300), bar("b", 1300, 700)], { hullShield: true });
  await page.evaluate(() => { hull.health = 0.8; hull.shield = 0.6; hullPaint(); setSelection(["a", "@hull"]); });
  const spot = () => page.evaluate(() => { const o = hullSpot(); return [o.x, o.y]; }), was = await spot();
  const r = await page.evaluate(() => { const b = runtime.a.root.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
  await page.mouse.move(...r); await page.mouse.down(); await page.keyboard.down("Alt"); await page.mouse.move(r[0] + 60, r[1] + 90, { steps: 5 }); await page.mouse.up(); await page.keyboard.up("Alt");
  expect(await page.evaluate(() => [profile.widgets.length, profile.widgets.find(w => w.id === "a").x, profile.widgets.find(w => w.id === "a").y])).toEqual([3, 400, 300]); expect(await spot()).toEqual(was);
  await page.evaluate(() => { setSelection(["b", "@hull"]); align("vcenter"); });
  const mids = await page.evaluate(() => [profile.widgets.find(w => w.id === "b"), hullItem].map(w => { const b = inputBox(w); return b.y + b.h / 2; })); expect(Math.abs(mids[0] - mids[1])).toBeLessThanOrEqual(1);
});

// Resizing a group (PR 98) and the row that rises for a jump (PR 99).
const LIFTED = page => page.evaluate(() => [...document.querySelectorAll("#stage .widget, #stage .rig, #stage .gplate")].filter(e => e.style.margin).length);
const golem = page => page.evaluate(() => { closeWelcome(); placeShip(ALL_SHIP_TEMPLATES.find(t => /Golem OX/.test(t.name)) || ALL_SHIP_TEMPLATES.find(t => /Golem/.test(t.name)), "panel", "new"); hideShipOffer(); setSelection(profile.widgets.map(w => w.id)); });
const tug = async (page, dx, dy) => { const b = await page.locator("#resize i[data-c=nw]").boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 4 }); await page.mouse.up(); };

test("a ship layout resized by its corner still rises to the middle of its Quantum outline, all of it, and comes back", async ({ app, page }) => {
  for (const dx of [-160, 60]) {
    await app.open({ query: "?edit" }); await golem(page); await tug(page, dx, dx);
    expect(await page.evaluate(() => profile.widgets[0].size)).not.toBe(1);
    await page.evaluate(() => setEditing(false));
    const got = await page.evaluate(() => {
      const box = () => profile.widgets.map(w => { const r = runtime[w.id].root.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom]; }), was = box(), g = quantum.geo = quantumGeo(); quantumLift(1);
      const c = g.sticks.map(s => runtime[s.w.id].canvas.getBoundingClientRect()), mid = (Math.min(...c.map(b => b.top)) + Math.max(...c.map(b => b.bottom))) / 2, up = box();
      quantumLift(0); return { lift: g.lift[1], off: Math.abs(mid - g.y), same: new Set(up.map((b, i) => (b[1] - was[i][1]).toFixed(1))).size, back: JSON.stringify(box()) === JSON.stringify(was) };
    });
    expect(got.lift).toBeLessThan(-10); expect(got.off).toBeLessThan(1); expect([got.same, got.back]).toEqual([1, true]);
  }
});

test("a group resized while Preview a Jump holds the row up ends in its place, with nothing left lifted", async ({ app, page }) => {
  await app.open({ query: "?edit" }); await golem(page); await page.evaluate(() => quantumPreview());
  await expect.poll(() => LIFTED(page)).toBeGreaterThan(0); await expect.poll(() => page.evaluate(() => quantum.up)).toBe(1);
  await tug(page, -120, 0); expect(await page.evaluate(() => profile.widgets[0].size)).toBeGreaterThan(1);
  const drawn = () => page.evaluate(() => { const [a, ...r] = profile.widgets.map(w => { const b = runtime[w.id].root.getBoundingClientRect(), o = boxOf(w); return b.y - o.y * overlayScale(); }); return Math.max(...r.map(v => Math.abs(v - a))); });
  await expect.poll(drawn, "the row stays together").toBeLessThan(1.5);
  await page.evaluate(() => quantumReset()); expect(await LIFTED(page)).toBe(0);
});
