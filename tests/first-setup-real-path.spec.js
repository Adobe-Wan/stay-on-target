// First setup through the real path, as a new pilot does it: welcome, pick two joysticks, bind every widget by moving
// the controls, then Check Your Controls, whose Next opens Pick Your Ship, then You're Set. Before 2026-12-20 the
// next step was lost after the first widget was bound (closing one widget's bind also ended the two-step setup), and the
// other first-setup tests did not catch it because they set the flag by hand.
const { test, expect, gp } = require("./golden/support/golden");
const { bind } = require("./golden/support/pilot");
const { DEV, AX } = gp;
const PILOT = {
  "Strafe": { type: "stick", x: [0, AX.x, 0, 1], y: [0, AX.y, 0, -1] },
  "Throttle": { type: "throttle", a: [0, 2, -1, 1, "stay"] },
  "Roll": { type: "axis", a: [0, AX.twist, 0, 1] },
  "Pitch / Yaw": { type: "stick", x: [1, AX.x, 0, 1], y: [1, AX.y, 0, -1] }
};

test("a first setup with several widgets reaches Pick Your Ship after Check Your Controls", async ({ g, page }) => {
  await g.open({ devices: [DEV.virpil(), DEV.virpil()] });
  await g.pickSetup("HOSAS");
  const seen = await bind(page, PILOT);
  const titles = seen.map(p => p.title);
  expect(titles.filter(t => /^Found: /.test(t)).length, "every move was checked").toBeGreaterThanOrEqual(6);
  const review = seen.find(p => p.title === "Check Your Controls");
  expect(review).toBeTruthy();
  expect(titles.slice(-2)).toEqual(["Which Ship Do You Fly?", "You're Set"]);
});

test("skipping the last widget still goes on to Pick Your Ship", async ({ g, page }) => {
  await g.open({ devices: [DEV.virpil(), DEV.virpil()] });
  await g.pickSetup("HOSAS");
  const rest = { ...PILOT }; delete rest["Pitch / Yaw"];   // the pilot leaves Pitch / Yaw for later
  const seen = await bind(page, rest);
  expect(seen.map(p => p.title)).toContain("Which Ship Do You Fly?");
});

// AdobeWan, 2026-12-23: setup "doesn't have me pick a look/feel or choose auto". It ended on Check Your Bindings for anyone
// who already had a layout: Start Fresh after an update, + New From Template, and Use My Star Citizen Bindings.
test("a setup beside a layout the pilot already has reaches Pick Your Ship too", async ({ g, page }) => {
  await g.open({ devices: [DEV.virpil(), DEV.virpil()] });
  await page.evaluate(() => { closeWelcome(); tipsSeen.tour = true; addPreset("ship-aegis-gladius"); openWelcome("new"); });
  await g.pickSetup("HOSAS");
  const seen = await bind(page, PILOT);
  expect(seen.map(p => p.title)).toContain("Which Ship Do You Fly?");
  expect(await page.evaluate(() => profile.layouts.list.length)).toBe(2);
});
