// Adding one device at a time with + Add: each device type binds by moving it, and the widget then follows it.
const { test, expect, gp } = require("./support/golden");
const { bind } = require("./support/pilot");
const { DEV, AX } = gp;

// Slot 0 stick, slot 1 pedals, slot 2 throttle lever (rests pulled back at -1), slot 3 gamepad.
const RIG = [DEV.virpil(), DEV.trudder(), DEV.throttle(-1), DEV.xbox()];
const start = async g => { await g.open({ devices: RIG }); await g.explore(); };

test.describe("add a device by moving it", () => {
  test("a stick binds both axes and its widget follows the stick", async ({ g, page }) => {
    await start(g);
    await g.add("Stick");
    await bind(page, { "*": { type: "stick", x: [0, AX.x, 0, 1], y: [0, AX.y, 0, -1] } });
    const [w] = await g.widgets();
    expect([w.type, w.match, w.axes.x, w.axes.y]).toEqual(["stick", DEV.virpil().id, AX.x, AX.y]);
    await g.set(0, { axes: { 0: 1, 1: 0 } });
    expect((await g.see(w.label)).percents).toContain(100);
    await g.set(0, { axes: { 0: 0, 1: 0 } });
    expect((await g.see(w.label)).percents.every(v => v === 0)).toBe(true);
  });

  test("pushing a stick forward reads as up, not down", async ({ g, page }) => {
    await start(g);
    await g.add("Stick");
    await bind(page, { "*": { type: "stick", x: [0, AX.x, 0, 1], y: [0, AX.y, 0, -1] } });
    const [w] = await g.widgets();
    expect(w.inv.y, "forward is raw -1 on a stick, so the axis is stored inverted").toBe(true);
    await g.set(0, { axes: { 1: -1 } });
    expect((await g.see(w.label)).percents).toContain(100);
  });

  test("pedals bind the rudder and both toe brakes on the pedal device", async ({ g, page }) => {
    await start(g);
    await g.add("Pedals");
    await bind(page, { "*": { type: "pedals", r: [1, AX.rudder, 0, 1], bl: [1, AX.bl, -1, 1], br: [1, AX.br, -1, 1] } });
    const [w] = await g.widgets();
    expect([w.type, w.match]).toEqual(["pedals", DEV.trudder().id]);
    expect(w.axes).toMatchObject({ r: AX.rudder, bl: AX.bl, br: AX.br });
    await g.set(1, { axes: { 5: 1 } });
    expect((await g.see(w.label)).percents).toContain(100);
  });

  test("pedals without toe brakes still bind: the toe steps can be skipped", async ({ g, page }) => {
    await start(g);
    await g.add("Pedals");
    await bind(page, { "*": { type: "pedals", r: [1, AX.rudder, 0, 1] } });
    const [w] = await g.widgets();
    expect(w.type).toBe("pedals");
    expect(w.axes.r).toBe(AX.rudder);
    expect(w.axes.bl == null && w.axes.br == null, "no toe brake was bound").toBe(true);
  });

  test("a throttle that rests pulled back reads 0% at rest and 100% pushed forward", async ({ g, page }) => {
    await start(g);
    await g.add("Throttle");
    await bind(page, { "*": { type: "throttle", a: [2, AX.thr, -1, 1, "stay"] } });   // pushed forward and left there
    const [w] = await g.widgets();
    expect([w.type, w.match]).toEqual(["throttle", DEV.throttle().id]);
    await g.set(2, { axes: { 2: -1 } });
    expect((await g.see(w.label)).percents).toEqual([0]);
    await g.set(2, { axes: { 2: 1 } });
    expect((await g.see(w.label)).percents).toEqual([100]);
  });

  test("a single axis binds the control that was moved (a stick's twist)", async ({ g, page }) => {
    await start(g);
    await g.add("Single Axis");
    await bind(page, { "*": { type: "axis", a: [0, AX.twist, 0, 1] } });
    const [w] = await g.widgets();
    expect([w.type, w.match, w.axes.a]).toEqual(["axis", DEV.virpil().id, AX.twist]);
    await g.set(0, { axes: { 5: -1 } });
    expect((await g.see(w.label)).percents).toContain(-100);
  });

  test("a gamepad's left stick binds like any stick", async ({ g, page }) => {
    await start(g);
    await g.add("Stick");
    await bind(page, { "*": { type: "stick", x: [3, 0, 0, 1], y: [3, 1, 0, -1] } });
    const [w] = await g.widgets();
    expect([w.match, w.axes.x, w.axes.y]).toEqual([DEV.xbox().id, 0, 1]);
  });

  test("a button on a device binds by pressing it, and its widget lights while it is held", async ({ g, page }) => {
    await start(g);
    await g.add("Button");
    await g.play(gp.press(0, 5, 3));
    await bind(page, {});
    const [w] = await g.widgets();
    expect([w.type, w.match, w.button]).toEqual(["button", DEV.virpil().id, 3]);
    expect((await g.see(w.label)).lit).toBe(false);
    await g.set(0, { buttons: { 3: true } });
    expect((await g.see(w.label)).lit).toBe(true);
    await g.set(0, { buttons: { 3: false } });
    expect((await g.see(w.label)).lit).toBe(false);
  });

  test("moving one device never binds or moves a widget that belongs to another", async ({ g, page }) => {
    await start(g);
    await g.add("Stick");
    await bind(page, { "*": { type: "stick", x: [0, AX.x, 0, 1], y: [0, AX.y, 0, -1] } });
    await g.add("Pedals");
    await bind(page, { "*": { type: "pedals", r: [1, AX.rudder, 0, 1] } });
    const [stick, pedals] = await g.widgets();
    expect([stick.match, pedals.match]).toEqual([DEV.virpil().id, DEV.trudder().id]);
    await g.set(1, { axes: { 5: 1 } });                                   // full rudder
    expect((await g.see(stick.label)).percents.every(v => v === 0), "the stick widget stays at rest").toBe(true);
  });
});
