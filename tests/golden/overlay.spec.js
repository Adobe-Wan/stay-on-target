// What OBS shows: a returning pilot's saved layout, with no editor, following the devices.
const { test, expect, gp } = require("./support/golden");
const { DEV } = gp;
const PROFILE = require("./data/pilot-profile.json");
const RIG = [DEV.virpil(), DEV.virpil(), DEV.trudder()];

test.describe("overlay mode", () => {
  test("a saved layout opens with every widget on screen and no editor around it", async ({ g, page }) => {
    await g.open({ devices: RIG, profile: PROFILE, edit: false, obs: true });
    await expect(page.locator("#toolbar")).toBeHidden();
    await expect(page.locator("#panel")).toBeHidden();
    await expect(page.locator("#welcome")).toBeHidden();
    for (const l of ["Strafe", "Pitch / Yaw", "Pedals", "Boost"]) expect((await g.see(l)).visible, l).toBe(true);
  });

  test("inside OBS the page behind the widgets is transparent", async ({ g, page }) => {
    await g.open({ devices: RIG, profile: PROFILE, edit: false, obs: true });
    const bg = await page.evaluate(() => [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.body).backgroundColor, getComputedStyle(document.body).backgroundImage]);
    expect(bg).toEqual(["rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0)", "none"]);
  });

  test("sticks, pedals and keys each follow their own input", async ({ g, page }) => {
    await g.open({ devices: RIG, profile: PROFILE, edit: false, obs: true });
    await g.set(0, { axes: { 0: 1 } });
    expect((await g.see("Strafe")).percents).toContain(100);
    expect((await g.see("Pitch / Yaw")).percents.every(v => v === 0)).toBe(true);
    await g.set(0, { axes: { 0: 0 } });
    await g.set(1, { axes: { 1: 1 } });                                    // right stick pulled back
    expect((await g.see("Pitch / Yaw")).percents).toContain(-100);
    await g.set(2, { axes: { 5: -1 } });                                   // full left rudder
    expect((await g.see("Pedals")).percents).toContain(-100);
    await page.keyboard.down("KeyG"); await g.frames(4);
    expect((await g.see("Boost")).lit).toBe(true);
    await page.keyboard.up("KeyG");
  });

  test("every axis shows a percent", async ({ g }) => {
    await g.open({ devices: RIG, profile: PROFILE, edit: false, obs: true });
    expect((await g.see("Strafe")).percents.length).toBe(2);
    expect((await g.see("Pitch / Yaw")).percents.length).toBe(2);
    expect((await g.see("Pedals")).percents.length).toBeGreaterThanOrEqual(1);
  });

  test("a widget never changes size while its input moves", async ({ g }) => {
    await g.open({ devices: RIG, profile: PROFILE, edit: false, obs: true });
    const size = async l => { const { box } = await g.see(l); return [box.w, box.h]; };
    const rest = { s: await size("Strafe"), p: await size("Pedals") };
    for (const v of [-1, -0.57, 0.08, 0.333, 1]) {
      await g.set(0, { axes: { 0: v, 1: -v } }, 3);
      await g.set(2, { axes: { 5: v, 0: v, 1: -v } }, 3);
      // Half a pixel of slack: text is measured in fractions of a pixel, and nobody can see less than that.
      for (const [l, was] of [["Strafe", rest.s], ["Pedals", rest.p]]) {
        const now = await size(l);
        expect(Math.abs(now[0] - was[0]), `${l} width at ${v}`).toBeLessThan(0.5);
        expect(Math.abs(now[1] - was[1]), `${l} height at ${v}`).toBeLessThan(0.5);
      }
    }
  });

  test("the twin sticks keep their widgets when they come up in the same order after a restart", async ({ g }) => {
    await g.open({ devices: RIG, profile: PROFILE, edit: false, obs: true });
    await g.reopen();
    await g.set(1, { axes: { 0: 1 } });
    expect((await g.see("Pitch / Yaw")).percents).toContain(100);
    expect((await g.see("Strafe")).percents.every(v => v === 0)).toBe(true);
  });

  test("a device plugged in after the page opened is picked up without a reload", async ({ g }) => {
    await g.open({ devices: [], profile: PROFILE, edit: false, obs: true });
    await g.play([gp.plug(2, DEV.virpil()), gp.plug(4, DEV.virpil()), gp.plug(6, DEV.trudder())]);
    await g.set(0, { axes: { 0: -1 } });
    expect((await g.see("Strafe")).percents).toContain(-100);
  });

  test("the page never reaches the network", async ({ g }) => {
    await g.open({ devices: RIG, profile: PROFILE, edit: false, obs: true });
    await g.frames(30);
    expect(g.external).toEqual([]);
  });

  // AdobeWan approved Arcs in the game (3.3.0, 2026-12-29: "all tests complete, release"). Link is simulated.
  test("Arcs: Hull stands left of the crosshair and Shield right, as far out and level, each with its percent, and both follow the ship", async ({ g, page }) => {
    let say; await page.routeWebSocket(/^ws:\/\/localhost:2943\/?$/, ws => {
      say = (health, shield, work = "") => ws.send(JSON.stringify({ t: "condition", shield, faces: [shield], health, mode: "scm", work }));
      ws.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "3.3.0" })); ws.send(JSON.stringify({ t: "status", s: "connected" }));
    });
    const detect = { on: true, agreed: true, mode: "custom", custom: { pilot: "none", nolayout: "keep", foot: "show", crew: "show", menu: "show" } };
    await g.open({ devices: RIG, profile: { ...PROFILE, settings: { ...PROFILE.settings, hullShield: true, hullPlace: "arcs" } }, edit: false, obs: true, storage: { "joi.shipDetect": JSON.stringify(detect) } });
    const at = async t => { const b = await page.getByText(t, { exact: true }).boundingBox(); return { x: b.x + b.width / 2 - page.viewportSize().width / 2, y: b.y }; };
    const hull = page.getByText("84%", { exact: true }), shield = page.getByText("62%", { exact: true });
    await expect(async () => { say(0.84, 0.62); await expect(hull).toBeVisible({ timeout: 500 }); await expect(shield).toBeVisible({ timeout: 500 }); }).toPass();
    const a = await at("84%"), b = await at("62%"); expect(a.x).toBeLessThan(-40); expect(Math.abs(a.x + b.x)).toBeLessThan(1.5); expect(Math.abs(a.y - b.y)).toBeLessThan(1);
    say(0.31, 0); await expect(page.getByText("31%", { exact: true })).toBeVisible(); await expect(hull).toHaveCount(0);
    say(0.84, 0.62, "mine"); await expect(hull).toBeHidden(); say(0.84, 0.62); await expect(hull).toBeVisible();
  });

  // AdobeWan approved it in the game (2026-12-30: "the mobiglass fix seems to work well"). Link is simulated; what it sees is its own tests' (link/src/mobiglas.rs).
  test("with Hide Behind the mobiGlas on, the overlay hides while the mobiGlas is open and comes back, also when Link closes", async ({ g, page }) => {
    let say, close;
    await page.routeWebSocket(/^ws:\/\/localhost:2943\/?$/, ws => {
      say = s => ws.send(JSON.stringify({ t: "mobiglas", s })); close = () => ws.close();
      ws.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "3.4.0" })); ws.send(JSON.stringify({ t: "status", s: "connected" }));
      ws.onMessage(m => { if (JSON.parse(m).t === "mobiglas") say("closed"); });
    });
    const detect = { on: true, agreed: true, mode: "custom", custom: { pilot: "none", nolayout: "keep", foot: "show", crew: "show", menu: "show" } };
    await g.open({ devices: RIG, profile: { ...PROFILE, settings: { ...PROFILE.settings, behindMobiglas: true } }, edit: false, obs: true, storage: { "joi.shipDetect": JSON.stringify(detect) } });
    const widgets = page.locator("#stage");
    await expect(widgets).toBeVisible();
    await expect(async () => { say("open"); await expect(widgets).toBeHidden({ timeout: 500 }); }).toPass();
    say("closed"); await expect(widgets).toBeVisible();
    say("open"); await expect(widgets).toBeHidden();
    close(); await expect(widgets).toBeVisible();
  });
});
