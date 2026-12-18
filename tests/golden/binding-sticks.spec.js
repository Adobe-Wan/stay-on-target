// Binding sticks and pedals through the first-run setup, with the hardware AdobeWan flies: two identical sticks
// and a set of rudder pedals. "Twin" sticks share one USB name, so the app must tell them apart by more than name.
const { test, expect, gp } = require("./support/golden");
const { bind } = require("./support/pilot");
const { DEV, AX } = gp;

// Slot 0: left stick. Slot 1: right stick (same model). Slot 2: pedals.
const RIG = [DEV.virpil(), DEV.virpil(), DEV.trudder()];
// What this pilot does when asked. The left stick strafes, a thumb slider on it is the separate Up / Down
// control some setups ask for, its twist rolls; the right stick aims; the pedals are one more axis.
const PILOT = {
  "Strafe":      { type: "stick", x: [0, AX.x, 0, 1], y: [0, AX.y, 0, -1] },
  "Up / Down":   { type: "axis", a: [0, 2, 0, 1] },
  "Roll":        { type: "axis", a: [0, AX.twist, 0, 1] },
  "Pedals":      { type: "pedals", r: [2, AX.rudder, 0, 1], bl: [2, AX.bl, -1, 1], br: [2, AX.br, -1, 1] },
  "Throttle":    { type: "throttle", a: [2, AX.rudder, 0, 1] },
  "Pitch / Yaw": { type: "stick", x: [1, AX.x, 0, 1], y: [1, AX.y, 0, -1] },
  pedalsJob: "Something Else"
};

test.describe("two identical sticks", () => {
  test("the HOSAS setup binds the left stick to Strafe and the right stick to Pitch / Yaw", async ({ g, page }) => {
    await g.open({ devices: RIG });
    await g.pickSetup("HOSAS");
    await bind(page, PILOT);
    const w = Object.fromEntries((await g.widgets()).map(o => [o.label, o]));
    expect(w["Strafe"].match).toBe(DEV.virpil().id);
    expect(w["Pitch / Yaw"].match).toBe(DEV.virpil().id);
    expect([w["Strafe"].nth, w["Pitch / Yaw"].nth], "which of the two identical sticks each widget follows").toEqual([0, 1]);
    expect(w["Strafe"].axes).toMatchObject({ x: AX.x, y: AX.y });
    expect(w["Pitch / Yaw"].axes).toMatchObject({ x: AX.x, y: AX.y });
  });

  test("after binding, each stick moves only its own widget", async ({ g, page }) => {
    await g.open({ devices: RIG });
    await g.pickSetup("HOSAS");
    await bind(page, PILOT);
    await g.set(1, { axes: { 0: 1 } });                                  // right stick fully right
    expect((await g.see("Pitch / Yaw")).percents).toContain(100);
    expect((await g.see("Strafe")).percents.every(v => v === 0), "Strafe stays at rest").toBe(true);
    await g.set(1, { axes: { 0: 0 } });
    await g.set(0, { axes: { 0: -1 } });                                 // left stick fully left
    expect((await g.see("Strafe")).percents).toContain(-100);
    expect((await g.see("Pitch / Yaw")).percents.every(v => v === 0), "Pitch / Yaw stays at rest").toBe(true);
  });

  test("bindings survive closing and reopening the page: no binding again", async ({ g, page }) => {
    await g.open({ devices: RIG });
    await g.pickSetup("HOSAS");
    await bind(page, PILOT);
    const before = (await g.widgets()).map(o => [o.label, o.match, o.nth, o.axes]);
    await g.reopen({ edit: false, obs: true });                           // as OBS shows it
    expect((await g.widgets()).map(o => [o.label, o.match, o.nth, o.axes])).toEqual(before);
    await g.set(1, { axes: { 1: -1 } });                                 // right stick pushed forward
    expect((await g.see("Pitch / Yaw")).percents.some(v => Math.abs(v) === 100)).toBe(true);
    expect((await g.see("Strafe")).percents.every(v => v === 0)).toBe(true);
  });

  test("a stick that is unplugged and plugged back in is followed again, and its twin is left alone", async ({ g, page }) => {
    await g.open({ devices: RIG });
    await g.pickSetup("HOSAS");
    await bind(page, PILOT);
    await g.play([gp.unplug(2, 0), gp.plug(40, DEV.virpil(), 0)]);
    await g.set(0, { axes: { 0: 1 } });
    expect((await g.see("Strafe")).percents).toContain(100);
    expect((await g.see("Pitch / Yaw")).percents.every(v => v === 0)).toBe(true);
  });
});

test.describe("the flight model in the setup's own words", () => {
  test("the HOSAS setup never asks to strafe forward or back: forward and back is throttle", async ({ g, page }) => {
    await g.open({ devices: RIG });
    await g.pickSetup("HOSAS");
    const prompts = await bind(page, PILOT);
    const bad = prompts.filter(p => /strafe\s+(forward|back)/i.test(p.title + " " + p.text)).map(p => p.title);
    expect(bad, "prompts that ask for a strafe that does not exist").toEqual([]);
  });

  test("the Strafe stick stands for left / right and up / down", async ({ g, page }) => {
    await g.open({ devices: RIG });
    await g.pickSetup("HOSAS");
    const prompts = await bind(page, PILOT);
    const strafe = prompts.filter(p => /strafe/i.test(p.kicker)).map(p => p.text).join("\n");
    expect(strafe, "the dialog's readout for the Strafe stick").toMatch(/L\/R/);
    expect(strafe).toMatch(/U\/D/);
    expect(strafe).not.toMatch(/F\/B/);
  });
});
