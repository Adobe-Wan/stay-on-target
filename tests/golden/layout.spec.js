// Arranging widgets: moving, undo and redo, removing, duplicating, and the layout surviving a restart.
const { test, expect, gp } = require("./support/golden");
const PROFILE = require("./data/pilot-profile.json");
const RIG = [gp.DEV.virpil(), gp.DEV.virpil(), gp.DEV.trudder()];
const start = async g => { await g.open({ devices: RIG, profile: PROFILE }); await g.settle(); };
const at = async (g, l) => { const { box } = await g.see(l); return [Math.round(box.x), Math.round(box.y)]; };

test.describe("layout", () => {
  test("dragging a widget moves it, and it is still there after the page is closed and reopened", async ({ g }) => {
    await start(g);
    const from = await at(g, "Boost");
    await g.drag("Boost", 160, -120);
    const to = await at(g, "Boost");
    expect(Math.abs(to[0] - from[0] - 160), "moved about 160 px right (snapping may adjust it)").toBeLessThanOrEqual(24);
    expect(Math.abs(to[1] - from[1] + 120), "moved about 120 px up").toBeLessThanOrEqual(24);
    await g.reopen();
    await g.settle();
    expect(await at(g, "Boost")).toEqual(to);
  });

  test("dragging one widget leaves the others where they were", async ({ g }) => {
    await start(g);
    const before = [await at(g, "Strafe"), await at(g, "Pitch / Yaw"), await at(g, "Pedals")];
    await g.drag("Boost", 160, -120);
    expect([await at(g, "Strafe"), await at(g, "Pitch / Yaw"), await at(g, "Pedals")]).toEqual(before);
  });

  test("Ctrl+Z puts a moved widget back and Ctrl+Y moves it again", async ({ g }) => {
    await start(g);
    const from = await at(g, "Boost");
    await g.drag("Boost", 160, -120);
    const to = await at(g, "Boost");
    await g.key("Control+z");
    expect(await at(g, "Boost")).toEqual(from);
    await g.key("Control+y");
    expect(await at(g, "Boost")).toEqual(to);
  });

  test("Delete removes the selected widget, and Ctrl+Z brings it back with its binding", async ({ g }) => {
    await start(g);
    const was = (await g.widgets()).find(w => w.label === "Pedals");
    await g.select("Pedals");
    await g.key("Delete");
    expect(await g.labels()).toEqual(["Strafe", "Pitch / Yaw", "Boost"]);
    await g.key("Control+z");
    const back = (await g.widgets()).find(w => w.label === "Pedals");
    expect(back).toBeTruthy();
    expect([back.match, back.axes]).toEqual([was.match, was.axes]);
    await g.set(2, { axes: { 5: 1 } });
    expect((await g.see("Pedals")).percents).toContain(100);
  });

  test("Ctrl+D duplicates the selected widget, binding included", async ({ g }) => {
    await start(g);
    await g.select("Pedals");
    await g.key("Control+d");
    const ws = (await g.widgets()).filter(w => w.type === "pedals");
    expect(ws.length).toBe(2);
    expect(ws[1].match).toBe(ws[0].match);
    expect(ws[1].axes).toEqual(ws[0].axes);
  });

  test("an arrow key nudges the selected widget", async ({ g }) => {
    await start(g);
    await g.select("Boost");
    const from = await at(g, "Boost");
    await g.key("ArrowRight");
    const to = await at(g, "Boost");
    expect(to[0]).toBeGreaterThan(from[0]);
    expect(to[1]).toBe(from[1]);
  });

  test("E leaves Edit Mode and shows the overlay alone; E brings the editor back", async ({ g, page }) => {
    await start(g);
    await g.key("e");
    await expect(page.locator("#panel")).toBeHidden();
    for (const l of ["Strafe", "Pitch / Yaw", "Pedals", "Boost"]) expect((await g.see(l)).visible, l).toBe(true);
    await g.key("e");
    await expect(page.locator("#panel")).toBeVisible();
  });

  test("renaming a widget in its panel changes the name on the widget and is saved", async ({ g, page }) => {
    await start(g);
    await g.select("Boost");
    const name = page.locator("#panel input[type=text]").first();
    await name.fill("Afterburner");
    await name.press("Enter");
    await g.frames(3);
    expect((await g.see("Afterburner")).text).toMatch(/afterburner/i);
    await g.reopen();
    expect(await g.labels()).toContain("Afterburner");
  });
});
