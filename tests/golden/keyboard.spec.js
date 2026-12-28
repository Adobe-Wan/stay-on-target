// Keyboard and mouse pilots: the WASD + Mouse setup works with no binding step, and any key can be bound.
const { test, expect } = require("./support/golden");
const { bind } = require("./support/pilot");

// The key each flight job is on by default (AdobeWan, 2026-12-15; Q and E from the v1.14.0 setup).
const KEYS = { W: "KeyW", A: "KeyA", S: "KeyS", D: "KeyD", Space: "Space", Ctrl: "ControlLeft", Q: "KeyQ", E: "KeyE" };

// Since 2026-12-27 the keys move the flight widgets by default and Keycaps is the other choice (AdobeWan: "offer both as
// options. Make the new layout the default"). So the setup's v1.14.0 checks below run with Keycaps picked, unchanged,
// and the first test pins the new default.
const keycaps = async page => {
  await page.getByRole("group", { name: "Show keys as" }).getByRole("button", { name: "Keycaps" }).click();
  await expect.poll(() => page.evaluate(() => keyStyleOf(profile.widgets))).toBe("caps");   // the switch redraws just after the click
};

test.describe("WASD + Mouse setup", () => {
  test("by default W, A, S, D, Space, Ctrl, Q and E move Strafe, Throttle and Roll, and each lights its own name", async ({ g, page }) => {
    await g.open();
    await g.pickSetup("WASD + Mouse");
    await bind(page, {});                                                // nothing to move; closes a summary if one opens
    await g.settle();
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    const ws = await g.widgets();
    expect(ws.map(w => w.label).sort()).toEqual(["Pitch / Yaw", "Roll", "Strafe", "Throttle"]);
    expect(ws.some(w => w.type === "stick" && w.mouse), "a stick widget that follows the mouse").toBe(true);
    const lit = () => page.evaluate(() => [...document.querySelectorAll("#stage .widget .on")].map(e => e.textContent + " on " + profile.widgets.find(w => w.id === e.closest(".widget").dataset.id).label));
    const on = { W: "Throttle", S: "Throttle", A: "Strafe", D: "Strafe", Space: "Strafe", Ctrl: "Strafe", Q: "Roll", E: "Roll" };
    expect(await lit()).toEqual([]);
    for (const [name, code] of Object.entries(KEYS)) {
      await page.keyboard.down(code); await g.frames(4);
      expect(await lit()).toEqual([`${name} on ${on[name]}`]);
      await page.keyboard.up(code); await g.frames(4);
      expect(await lit()).toEqual([]);
    }
  });

  test("has a key for W, A, S, D, Space, Ctrl, Q and E and a Pitch / Yaw widget for the mouse", async ({ g, page }) => {
    await g.open();
    await g.pickSetup("WASD + Mouse"); await keycaps(page);
    await bind(page, {});                                                // nothing to move; closes a summary if one opens
    const ws = await g.widgets();
    for (const [name, code] of Object.entries(KEYS)) expect(ws.some(w => w.key === code), `a widget for the ${name} key`).toBe(true);
    expect(ws.some(w => w.type === "stick" && w.mouse), "a stick widget that follows the mouse").toBe(true);
  });

  for (const [name, code] of Object.entries(KEYS)) {
    test(`holding ${name} lights its key and no other`, async ({ g, page }) => {
      await g.open();
      await g.pickSetup("WASD + Mouse"); await keycaps(page);
      await bind(page, {});
      await g.settle();
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      const lit = () => page.evaluate(() => profile.widgets.filter(w => w.key && runtime[w.id].root.classList.contains("on")).map(w => w.key));
      expect(await lit()).toEqual([]);
      await page.keyboard.down(code); await g.frames(4);
      expect(await lit()).toEqual([code]);
      await page.keyboard.up(code); await g.frames(4);
      expect(await lit()).toEqual([]);
    });
  }

  test("the keys still light after the page is closed and reopened", async ({ g, page }) => {
    await g.open();
    await g.pickSetup("WASD + Mouse"); await keycaps(page);
    await bind(page, {});
    await g.reopen({ edit: false });
    await page.keyboard.down("Space"); await g.frames(4);
    expect(await page.evaluate(() => profile.widgets.filter(w => w.key && runtime[w.id].root.classList.contains("on")).map(w => w.key))).toEqual(["Space"]);
    await page.keyboard.up("Space");
  });
});

test.describe("binding a key", () => {
  test("+ Add, Button/Key, then pressing G makes a widget that lights on G", async ({ g, page }) => {
    await g.open();
    await g.explore();
    await g.add("Button");
    await page.keyboard.press("KeyG");
    await bind(page, {});
    const [w] = await g.widgets();
    expect([w.type, w.key]).toEqual(["button", "KeyG"]);
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.down("KeyG"); await g.frames(4);
    expect((await g.see(w.label)).lit).toBe(true);
    await page.keyboard.up("KeyG"); await g.frames(4);
    expect((await g.see(w.label)).lit).toBe(false);
  });

  test("a key widget can be rebound to another key from its panel", async ({ g, page }) => {
    await g.open({ profile: { ver: 2, savedAt: 1, settings: {}, widgets: [{ id: "k1", type: "button", x: 600, y: 400, label: "Boost", key: "KeyG", button: 0 }] } });
    await g.settle();
    const { box } = await g.see("Boost");
    await page.mouse.click(box.x + box.w / 2, box.y + box.h / 2);           // select the widget
    await page.locator("#panel button", { hasText: /^Rebind$/ }).first().click();
    await g.frames(4);
    await page.keyboard.press("KeyH");
    await bind(page, {});
    const [w] = await g.widgets();
    expect(w.key).toBe("KeyH");
    expect(w.label, "the pilot's own name for the widget is kept").toBe("Boost");
  });
});
