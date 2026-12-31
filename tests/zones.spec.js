// Keep-clear zones: boxes the pilot draws over the MFDs, radar and HUD in Edit Mode. A widget that covers one is
// outlined and counted on the home panel. Zones are saved, exported and undone with the profile; viewers never see them.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

const VID = h.DEV.virpil().id;
const stick = (o = {}) => ({ id: "s1", type: "stick", x: 400, y: 300, label: "Stick", match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {}, ...o });
const base = (widgets, settings = {}) => ({ ver: 3, savedAt: 1, settings: { background: "solid", bgColor: "#24303c", ...settings }, widgets });
const open = (app, settings = {}, o = {}) => app.open({ profile: base([stick(), stick({ id: "s2", x: 900, label: "Stick 2", axes: { x: 2, y: 3 } })], settings), devices: [h.DEV.virpil()], query: "?edit", ...o });
const drawMode = async page => { await page.click("#bg-menu-btn"); await page.locator("#bg-menu button", { hasText: "Keep-Clear Zones" }).first().click(); };
// Drag a box on the stage, given as fractions of the window.
async function drag(page, x0, y0, x1, y1) {
  const v = page.viewportSize();
  await page.mouse.move(x0 * v.width, y0 * v.height); await page.mouse.down();
  await page.mouse.move((x0 + x1) / 2 * v.width, (y0 + y1) / 2 * v.height); await page.mouse.move(x1 * v.width, y1 * v.height); await page.mouse.up();
}
const zones = page => page.evaluate(() => profile.settings.zones || []);
// A zone over the first stick, as fractions of the screen.
const overFirst = page => page.evaluate(() => { const b = boxOf(profile.widgets[0]), C = canvasSize(); return { x: (b.x + 8) / C.w, y: (b.y + 8) / C.h, w: 0.05, h: 0.05 }; });

test("the cockpit menu offers Draw Keep-Clear Zones, and a dragged box becomes a zone", async ({ app, page }) => {
  await open(app);
  await drawMode(page);
  await expect(page.locator("#zone-bar")).toBeVisible();
  await expect(page.locator("#zone-msg")).toContainText("Drag a box over each MFD");
  await drag(page, 0.1, 0.6, 0.25, 0.85);
  const z = await zones(page);
  expect(z.length).toBe(1);
  expect(z[0].x).toBeGreaterThan(0.05); expect(z[0].x).toBeLessThan(0.15);
  expect(z[0].w).toBeGreaterThan(0.1); expect(z[0].h).toBeGreaterThan(0.2);
  await expect(page.locator("#zones .zone")).toHaveCount(1);
  // Drawing never moves or selects a widget.
  expect(await page.evaluate(() => [selected.size, profile.widgets[0].x, profile.widgets[1].x])).toEqual([0, 400, 900]);
  await page.click("#zone-done");
  await expect(page.locator("#zone-bar")).toBeHidden();
  expect(await app.toast()).toMatch(/1 zone saved with this profile\. Nothing covers it/);
  await page.click("#bg-menu-btn");
  expect(await page.locator("#bg-menu button").allInnerTexts()).toEqual(expect.arrayContaining(["Edit Keep-Clear Zones", "Show Keep-Clear Zones"]));
});

test("a click or a sliver is not a zone, and Esc leaves drawing before anything else", async ({ app, page }) => {
  await open(app);
  await drawMode(page);
  await page.mouse.click(300, 500);
  await drag(page, 0.3, 0.3, 0.302, 0.6);
  expect(await zones(page)).toEqual([]);
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("Escape");
  await expect(page.locator("body")).not.toHaveClass(/zone-draw/);
  await expect(page.locator("body")).toHaveClass(/editing/);
});

test("a widget covering a zone is outlined and counted, and clears when dragged off", async ({ app, page }) => {
  await open(app);
  const z = await overFirst(page);
  await page.evaluate(zz => setZones([zz]), z);
  await expect(page.locator(".widget.in-zone")).toHaveCount(1);
  await expect(page.locator("#zones .zone.hit")).toHaveCount(1);
  await expect(page.locator("#zone-warn")).toHaveText("1 widget is covering a keep-clear zone. Drag it off the amber boxes.");
  const outline = await page.evaluate(() => getComputedStyle(document.querySelector(".widget.in-zone")).outlineStyle);
  expect(outline).toBe("dashed");
  // Drag the stick well clear.
  const b = await page.evaluate(() => runtime.s1.root.getBoundingClientRect().toJSON());
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 40, b.y + 300, { steps: 4 }); await page.mouse.up();
  await expect(page.locator(".widget.in-zone")).toHaveCount(0);
  await page.keyboard.press("Escape");   // back to the home panel
  await expect(page.locator("#zone-warn")).toHaveCount(0);
});

test("zones are removed one at a time or all at once, and Undo brings them back", async ({ app, page }) => {
  await open(app, { zones: [{ x: 0.1, y: 0.1, w: 0.1, h: 0.1 }, { x: 0.6, y: 0.1, w: 0.1, h: 0.1 }] });
  await drawMode(page);
  await page.locator("#zones .zone button").first().click();
  expect((await zones(page)).length).toBe(1);
  expect((await zones(page))[0].x).toBe(0.6);
  await page.click("#zone-clear");
  expect(await zones(page)).toEqual([]);
  await expect(page.locator("#zone-clear")).toBeDisabled();
  await page.click("#zone-done");
  await page.keyboard.press("Control+z");
  const back = (await zones(page)).length;   // quick edits undo as one step
  expect(back).toBeGreaterThan(0);
  await expect(page.locator("#zones .zone")).toHaveCount(back);
});

test("zones travel with the profile: saved, exported, imported, and kept apart per profile", async ({ app, page }) => {
  await open(app);
  await page.evaluate(() => setZones([{ x: 0.2, y: 0.7, w: 0.15, h: 0.2 }]));
  await app.flushSave();
  expect((await app.storedProfile()).settings.zones).toEqual([{ x: 0.2, y: 0.7, w: 0.15, h: 0.2 }]);
  const text = await page.evaluate(() => JSON.stringify(profile));
  await app.reload("?edit");
  expect(await zones(page)).toEqual([{ x: 0.2, y: 0.7, w: 0.15, h: 0.2 }]);
  await expect(page.locator("#zones .zone")).toHaveCount(1);
  // A second profile from the same file brings its zones; the first keeps its own.
  await page.evaluate(() => setZones([]));
  await app.importJSON(text, "joi-other.json");
  expect(await zones(page)).toEqual([{ x: 0.2, y: 0.7, w: 0.15, h: 0.2 }]);
  expect(await page.evaluate(() => profile.layouts.list.length)).toBe(2);
});

test("viewers never see zones, and Show Keep-Clear Zones hides them and the warnings in the editor", async ({ app, page }) => {
  await open(app);
  const z = await overFirst(page);
  await page.evaluate(zz => setZones([zz]), z);
  await app.flushSave();
  await page.click("#bg-menu-btn");
  await page.locator("#bg-menu button", { hasText: "Show Keep-Clear Zones" }).click();
  await expect(page.locator("#zones")).toBeHidden();
  await expect(page.locator(".widget.in-zone")).toHaveCount(0);
  await expect(page.locator("#zone-warn")).toHaveCount(0);
  await page.evaluate(() => showZones(true));
  await expect(page.locator("#zones")).toBeVisible();
  await app.reload("?transparent");
  await expect(page.locator("#zones")).toBeHidden();
  expect(await page.evaluate(() => getComputedStyle(document.querySelector(".widget")).outlineStyle)).toBe("none");
});

test("zones follow the window's size and shape", async ({ app, page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(app, { zones: [{ x: 0.5, y: 0.5, w: 0.25, h: 0.25 }] });
  const at = () => page.evaluate(() => { const r = document.querySelector("#zones .zone").getBoundingClientRect(); return [r.x / innerWidth, r.y / innerHeight, r.width / innerWidth, r.height / innerHeight].map(v => Math.round(v * 100) / 100); });
  expect(await at()).toEqual([0.5, 0.5, 0.25, 0.25]);
  await page.setViewportSize({ width: 2560, height: 1080 });
  await app.frames(3);
  expect(await at()).toEqual([0.5, 0.5, 0.25, 0.25]);
});

test("a file's zones are checked: wrong shapes dropped, at most 24 kept", async ({ app, page }) => {
  const bad = [null, 5, "x", {}, { x: 2, y: 0, w: 0.1, h: 0.1 }, { x: 0.1, y: 0.1, w: 0, h: 0.1 }, { x: "0.1", y: 0.1, w: 0.1, h: 0.1 }, { x: 0.1, y: 0.1, w: 0.1, h: 0.1, onclick: "alert(1)" }];
  await open(app, { zones: [...bad, ...Array.from({ length: 40 }, (_, i) => ({ x: i / 100, y: 0.2, w: 0.01, h: 0.01 }))] });
  const z = await zones(page);
  expect(z.length).toBe(20);   // 24 entries read; the four that are not boxes dropped, out-of-range numbers pulled into range
  expect(z.every(o => Object.keys(o).sort().join() === "h,w,x,y")).toBe(true);
  expect(z.every(o => Object.values(o).every(v => typeof v === "number" && v >= 0 && v <= 1) && o.w >= 0.005 && o.h >= 0.005)).toBe(true);
  await open(app, { zones: "nope" });
  expect(await zones(page)).toEqual([]);
});

test.describe("Make It Yours", () => {
  const steps = page => page.evaluate(() => [...document.querySelectorAll("#panel .steps li")].map(li => [li.querySelector("b").textContent, li.classList.contains("done")]));
  test("lists what Stay On Target can do, ticks each off as it is tried, and leaves when all are done", async ({ app, page }) => {
    await open(app);
    expect(await steps(page)).toEqual([["Bind your inputs", true], ["Capture your cockpit", false], ["Keep your MFDs clear", false],
      ["Choose a theme", false], ["Review a flight", false], ["Back it up", false]]);
    await expect(page.locator("#panel .sec", { hasText: "Make It Yours" }).locator(".sum")).toHaveText("1 of 6");
    // Each row shows where the thing lives (one way in for everything): the real control glows and takes focus.
    await page.locator("#panel .steps button", { hasText: "Keep your MFDs clear" }).click();
    await expect(page.locator("#bg-menu-btn")).toHaveClass(/point-at/);
    await expect(page.locator("#bg-menu-btn")).toBeFocused();
    await expect(page.locator("#toast")).toContainText("Draw Keep-Clear Zones is in the ▾ menu");
    await expect(page.locator("body")).not.toHaveClass(/zone-draw/);   // pointing, not doing
    await page.click("#bg-menu-btn");
    await page.getByRole("menuitem", { name: "Draw Keep-Clear Zones" }).click();
    await expect(page.locator("body")).toHaveClass(/zone-draw/);
    await drag(page, 0.05, 0.6, 0.2, 0.8);
    await page.click("#zone-done");
    await page.locator("#panel .steps button", { hasText: "Choose a theme" }).click();
    await expect(page.locator("#theme-btn")).toBeFocused();
    await expect(page.locator("#theme-win")).toBeHidden();
    await page.click("#theme-btn");
    await page.locator("#theme-win .tw-sw").nth(1).click();   // ticked by choosing one, not by opening the window
    await page.evaluate(() => { document.activeElement.blur(); });
    await page.keyboard.press("t");
    expect((await steps(page)).filter(st => st[1]).map(st => st[0])).toEqual(["Bind your inputs", "Keep your MFDs clear", "Choose a theme"]);
    await page.locator("#panel .steps button", { hasText: "Review a flight" }).click();
    await expect(page.locator("#heat-btn")).toBeFocused();
    await page.click("#heat-btn");
    await expect(page.locator("#panel h3").first()).toHaveText(/Review/);
    await page.evaluate(() => { did("didCapture"); did("didBackup"); setSelection([]); });
    await expect(page.locator("#panel .steps")).toHaveCount(0);
  });
  test("an unbound widget shows the first step open, and the list survives tampered storage", async ({ app, page }) => {
    await app.open({ profile: base([stick({ match: "", axes: {} })]), query: "?edit", storage: { "joi.tips": '{"groups":true,"tour":true,"didTheme":"yes"}' }, tips: false });
    const st = await steps(page);
    expect(st[0]).toEqual(["Bind your inputs", false]);
    expect(st[3]).toEqual(["Choose a theme", true]);
    // Folded while setup is unfinished, so Bind Inputs is the one next step; the pilot can still open it.
    await expect(page.locator("#panel .steps")).toBeHidden();
    await expect(page.locator("#panel button.primary:visible")).toHaveText(["Bind Inputs"]);
  });
});

test.describe("zones: findings from the user walkthroughs", () => {
  test("a new profile starts without the last cockpit's zones", async ({ app, page }) => {
    await open(app, { zones: [{ x: 0.1, y: 0.1, w: 0.1, h: 0.1 }] });
    await page.evaluate(() => addBlankLayout());
    expect(await zones(page)).toEqual([]);
    await page.evaluate(() => openLayout(profile.layouts.list[0].id));
    expect((await zones(page)).length).toBe(1);
  });
  test("a zone's remove button sits on the corner nearest the middle, clear of the toolbar and side panel", async ({ app, page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(app, { zones: [{ x: 0.02, y: 0.03, w: 0.25, h: 0.4 }, { x: 0.55, y: 0.6, w: 0.3, h: 0.3 }] });
    await drawMode(page);
    for (const i of [0, 1]) {
      const hit = await page.evaluate(n => { const b = document.querySelectorAll("#zones .zone button")[n], r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; }, i);
      expect(hit, "zone " + i).toBe(true);
    }
    await page.locator("#zones .zone button").first().click();
    expect((await zones(page)).length).toBe(1);
  });
  test("while drawing, widgets can't be selected, moved or deleted from the keyboard, and the panel is set aside", async ({ app, page }) => {
    await open(app);
    await drawMode(page);
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press("Control+a"); await page.keyboard.press("Delete"); await page.keyboard.press("t"); await page.keyboard.press("c");
    expect(await page.evaluate(() => [profile.widgets.length, selected.size, themeWin.open, document.getElementById("panel").inert])).toEqual([2, 0, false, true]);
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => [document.getElementById("panel").inert, document.activeElement.id])).toEqual([false, "bg-menu-btn"]);
  });
  test("leaving Edit Mode while drawing shows nothing of the editor to viewers", async ({ app, page }) => {
    await open(app, { zones: [{ x: 0.1, y: 0.1, w: 0.1, h: 0.1 }] });
    await page.evaluate(() => { toast("", 1); startZoneDraw(); setEditing(false); });
    await page.waitForTimeout(100);
    expect(await app.toast()).not.toMatch(/zone/);
    await expect(page.locator("#zone-bar")).toBeHidden();
  });
  test("Esc on the Review panel goes back to the home panel, and one more stays in Edit Mode", async ({ app, page }) => {
    await open(app);
    await page.click("#heat-btn");
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press("Escape");
    await expect(page.locator("body")).toHaveClass(/editing/);
    expect(await page.evaluate(() => panelMode)).toBe("home");
    await page.keyboard.press("Escape");
    await expect(page.locator("body")).toHaveClass(/editing/);   // E and the switch leave it (AdobeWan, 2026-12-31)
  });
  test("a profile at its 300 widgets says so instead of growing past what a reload keeps", async ({ app, page }) => {
    const widgets = Array.from({ length: 300 }, (_, i) => ({ id: "l" + i, type: "label", label: "L", x: (i % 30) * 40, y: Math.floor(i / 30) * 40 }));
    await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets }, query: "?edit" });
    await page.evaluate(() => { setSelection([profile.widgets[0].id]); duplicateSelected(); });
    expect(await page.evaluate(() => profile.widgets.length)).toBe(300);
    expect(await app.toast()).toBe("A profile holds up to 300 widgets.");
  });
  test("wide labels and buttons keep their size: only canvas widgets count toward the drawing limit", async ({ app }) => {
    const widgets = Array.from({ length: 12 }, (_, i) => ({ id: "w" + i, type: "label", label: "Banner", x: 0, y: i * 90, boxW: 1900, boxH: 80, size: 2 }));
    await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets }, query: "?edit" });
    expect((await app.profile()).widgets.every(w => w.boxW === 1900 && w.boxH === 80 && w.size === 2)).toBe(true);
  });
});

test.describe("backlog from the walkthroughs", () => {
  test("the covering outline is white dashes, so it reads on an amber theme too", async ({ app, page }) => {
    await open(app);
    const z = await overFirst(page);
    await page.evaluate(zz => setZones([zz]), z);
    const o = await page.evaluate(() => { const c = getComputedStyle(document.querySelector(".widget.in-zone")); return [c.outlineStyle, c.outlineColor]; });
    expect(o).toEqual(["dashed", "rgb(234, 246, 251)"]);
  });
  test("the tour's Capture Cockpit stop names Draw Keep-Clear Zones", async ({ page, app }) => {
    await open(app);
    expect(await page.evaluate(() => TOUR.find(st => st.title === "Capture Cockpit").body)).toContain("Draw Keep-Clear Zones");
  });
  test("a bound Throttle carries over to a template's Rev / Fwd axis, and back", async ({ app, page }) => {
    await open(app);
    const got = await page.evaluate(vid => {
      const from = [{ id: "t0", type: "throttle", label: "Throttle", match: vid, nth: 0, axes: { t: 2 }, inv: { t: true } }];
      profile.widgets = [{ id: "a0", type: "axis", label: "Rev / Fwd", x: 10, y: 10, axes: {}, inv: {} }]; rebuildAll();
      const n = inheritBindings(from), a = JSON.parse(JSON.stringify(profile.widgets[0]));
      profile.widgets = [{ id: "t1", type: "throttle", label: "Throttle", x: 10, y: 10, axes: {}, inv: {} }]; rebuildAll();
      const m = inheritBindings([a]);
      return { n, a, m, t: JSON.parse(JSON.stringify(profile.widgets[0])) };
    }, VID);
    expect(got.n).toBe(1); expect(got.a.match).toBe(VID); expect(got.a.axes).toEqual({ a: 2 }); expect(got.a.inv).toEqual({ a: true });
    expect(got.m).toBe(1); expect(got.t.axes).toEqual({ t: 2 }); expect(got.t.inv).toEqual({ t: true });
  });
});
