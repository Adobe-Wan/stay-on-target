// The editor flow rework: a one-row toolbar with Theme, Capture Cockpit and the profile's name, the floating Theme
// window, the cockpit background menu, the widget panel's Layout / Style / Input tabs, the one-time tour, the
// returning pilot's home panel, the template picker, and the binding wizard's plain words and motion demo.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

const VID = h.DEV.virpil().id;
const stick = (o = {}) => ({ id: "s1", type: "stick", x: 400, y: 300, label: "Stick", match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {}, ...o });
const base = (widgets, extra = {}) => ({ ver: 2, savedAt: 1, settings: { background: "solid", bgColor: "#24303c" }, widgets, ...extra });
const two = () => base([stick(), stick({ id: "s2", x: 800, label: "Stick 2", axes: { x: 2, y: 3 } })]);
const open = (app, o = {}) => app.open({ profile: two(), devices: [h.DEV.virpil()], query: "?edit", ...o });

test.describe("toolbar", () => {
  for (const [w, hgt] of [[1920, 1080], [1366, 768], [1280, 720]]) {
    test(`stays on one row at ${w} x ${hgt}`, async ({ app, page }) => {
      await page.setViewportSize({ width: w, height: hgt });
      await open(app);
      const m = await page.evaluate(() => { const tb = document.getElementById("toolbar"), r = tb.getBoundingClientRect(); return { h: tb.offsetHeight, rem: parseFloat(getComputedStyle(document.documentElement).fontSize), right: r.right, vw: innerWidth }; });
      expect(m.h).toBeLessThan(m.rem * 4.5);
      expect(m.right).toBeLessThanOrEqual(m.vw);
    });
  }
  test("shows the profile's name and follows a rename", async ({ app, page }) => {
    await open(app);
    const name = await page.evaluate(() => activeLayout().name);
    await expect(page.locator("#profile-name")).toHaveText(name);
    await page.click("#profile-btn");
    await expect(page.locator("#panel h3").first()).toHaveText("Profiles");
    await page.evaluate(() => { activeLayout().name = "Cutlass"; syncToolbar(); });
    await expect(page.locator("#profile-name")).toHaveText("Cutlass");
  });
});

test.describe("Theme window", () => {
  test("opens from the toolbar and with T, colors every widget, and Esc closes it", async ({ app, page }) => {
    await open(app);
    await page.click("#theme-btn");
    await expect(page.locator("#theme-win")).toHaveClass(/open/);
    await expect(page.locator("#theme-btn")).toHaveAttribute("aria-pressed", "true");
    const id = await page.evaluate(() => MFG_THEMES[0].id);
    await page.click(`#theme-win .tw-sw[data-theme="${id}"]`);
    expect(await page.evaluate(id => profile.widgets.every(w => commonTheme([w]) && commonTheme([w]).id === id), id)).toBe(true);
    await expect(page.locator(`#theme-win .tw-sw[data-theme="${id}"]`)).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(page.locator("#theme-win")).not.toHaveClass(/open/);
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press("t");
    await expect(page.locator("#theme-win")).toHaveClass(/open/);
  });
  test("Selected colors only the selection and leaves the rest alone", async ({ app, page }) => {
    await open(app);
    await page.evaluate(() => { setSelection(["s2"]); toggleThemeWin(true); });
    await page.click('#theme-win [data-k="sel"]');
    const id = await page.evaluate(() => MFG_THEMES[1].id);
    await page.click(`#theme-win .tw-sw[data-theme="${id}"]`);
    const got = await page.evaluate(() => profile.widgets.map(w => { const t = commonTheme([w]); return t ? t.id : null; }));
    expect(got[1]).toBe(id);
    expect(got[0]).not.toBe(id);
  });
  test("can be dragged, stays on the 4 px grid and on screen, and remembers its place", async ({ app, page }) => {
    await open(app);
    await page.click("#theme-btn");
    const head = await page.locator("#theme-win .tw-head").boundingBox();
    await page.mouse.move(head.x + 40, head.y + 12);
    await page.mouse.down();
    await page.mouse.move(head.x + 343, head.y + 215, { steps: 4 });
    await page.mouse.up();
    const a = await page.locator("#theme-win").boundingBox();
    expect(Math.abs(a.x - (head.x + 303))).toBeLessThanOrEqual(8);
    expect([a.x % 4, a.y % 4]).toEqual([0, 0]);
    await app.reload("?edit");
    await expect(page.locator("#theme-win")).toHaveClass(/open/);
    const b = await page.locator("#theme-win").boundingBox();
    expect([b.x, b.y]).toEqual([a.x, a.y]);
    // Far off screen, it is clamped back inside.
    await page.evaluate(() => { themeWin.x = 99999; themeWin.y = 99999; placeThemeWin(); });
    const c = await page.locator("#theme-win").boundingBox();
    const vp = page.viewportSize();
    expect(c.x + c.width).toBeLessThanOrEqual(vp.width);
    expect(c.y + c.height).toBeLessThanOrEqual(vp.height);
  });
  test("never covers the toolbar, and its bottom edge makes it shorter", async ({ app, page }) => {
    await open(app);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.click("#theme-btn");
    const win = page.locator("#theme-win"), grip = win.locator(".tw-size");
    const clear = async () => {
      const [w, bar] = [await win.boundingBox(), await page.locator("#toolbar").boundingBox()];
      expect(w.y).toBeGreaterThanOrEqual(bar.y + bar.height + 8);
      expect(w.y + w.height).toBeLessThanOrEqual(page.viewportSize().height);
      return w;
    };
    const full = await clear();
    expect(await page.evaluate(() => { const b = document.querySelector("#theme-win .tw-body"); return b.scrollHeight > b.clientHeight; })).toBe(true);   // taller than the room: it scrolls
    const drag = async (loc, dy) => { const b = await loc.boundingBox(); await page.mouse.move(b.x + 80, b.y + 8); await page.mouse.down(); await page.mouse.move(b.x + 80, b.y + 8 + dy, { steps: 4 }); await page.mouse.up(); };
    await drag(grip, -240);
    const short = await clear();
    expect([short.y, short.height]).toEqual([full.y, full.height - 240]);
    await drag(win.locator(".tw-head"), -300);   // up over the toolbar: it stops below
    await clear();
    await app.reload("?edit");
    expect((await win.boundingBox()).height).toBe(short.height);
    await page.setViewportSize({ width: 800, height: 600 });   // the toolbar wraps to more rows
    await expect(clear).toPass({ timeout: 2000 });   // the wrap is instant; the page's resize event comes with the next frame
    await grip.focus();
    await page.keyboard.press("ArrowUp");
    expect((await win.boundingBox()).height).toBe(short.height - 16);
    await page.evaluate(() => { themeWin.y = 8; themeWin.h = null; placeThemeWin(); });   // a place saved over the toolbar by an earlier version
    await clear();
  });
  test("hides with the editor and Settings points to it", async ({ app, page }) => {
    await open(app);
    await page.click("#theme-btn");
    await page.evaluate(() => setEditing(false));
    await expect(page.locator("#theme-win")).not.toHaveClass(/open/);
    await page.evaluate(() => { setEditing(true); toggleThemeWin(false); });
    await page.click('#toolbar [data-act="settings"]');
    const text = await page.locator("#panel").innerText();
    expect(text).not.toMatch(/Ship manufacturer/i);
    expect(text).toContain("They're in Theme, in the toolbar");   // words, not a second Theme button
    await expect(page.locator("#panel button", { hasText: "Open Theme" })).toHaveCount(0);
  });
});

test.describe("cockpit background menu", () => {
  test("lists the samples and a screenshot of your own, no second capture button, with arrow keys and Esc", async ({ app, page }) => {
    await open(app);
    await page.click("#bg-menu-btn");
    await expect(page.locator("#bg-menu")).toHaveClass(/open/);
    await expect(page.locator("#bg-menu-btn")).toHaveAttribute("aria-expanded", "true");
    const items = await page.locator("#bg-menu button").allInnerTexts();
    expect(items.filter(t => /Capture Now|Connect to OBS|OBS Connection/.test(t))).toEqual([]);   // Capture Cockpit is the one way in
    expect(items).toContain("Load My Own Screenshot");
    const first = await page.evaluate(() => document.activeElement.textContent);
    expect(first).toBe(items[0]);
    await page.keyboard.press("ArrowDown");
    expect(await page.evaluate(() => document.activeElement.textContent)).toBe(items[1]);
    await page.keyboard.press("Escape");
    await expect(page.locator("#bg-menu")).not.toHaveClass(/open/);
    expect(await page.evaluate(() => document.activeElement.id)).toBe("bg-menu-btn");
  });
});

test.describe("widget panel tabs", () => {
  test("a widget has Layout, Style and Input, one family at a time, and the tab is kept", async ({ app, page }) => {
    await open(app);
    await page.evaluate(() => { setPanelTab("layout"); setSelection(["s1"]); });
    await expect(page.locator("#panel [role=tab]")).toHaveText(["Layout", "Style", "Input"]);
    await expect(page.locator("#ptab-layout")).toHaveAttribute("aria-selected", "true");
    const text = () => page.locator("#panel").innerText();
    expect(await text()).toContain("Position and Size");
    expect(await text()).not.toContain("Effects");
    await page.click("#ptab-style");
    await expect(page.locator("#ptab-style")).toHaveAttribute("aria-selected", "true");
    expect(await text()).toContain("Effects");
    expect(await text()).not.toContain("Position and Size");
    // Kept from widget to widget, and across a reload.
    await page.evaluate(() => setSelection(["s2"]));
    await expect(page.locator("#ptab-style")).toHaveAttribute("aria-selected", "true");
    await app.reload("?edit");
    await page.evaluate(() => setSelection(["s1"]));
    await expect(page.locator("#ptab-style")).toHaveAttribute("aria-selected", "true");
  });
  test("arrow keys move between tabs, and several widgets have no Input tab", async ({ app, page }) => {
    await open(app);
    await page.evaluate(() => { setPanelTab("layout"); setSelection(["s1"]); });
    await page.focus("#ptab-layout");
    await page.keyboard.press("ArrowRight");
    expect(await page.evaluate(() => [document.activeElement.id, panelTab])).toEqual(["ptab-style", "style"]);
    await page.keyboard.press("ArrowRight");
    expect(await page.evaluate(() => panelTab)).toBe("input");
    // With two selected the kept Input tab has nothing to show, so the panel falls back to its first tab.
    await page.evaluate(() => setSelection(["s1", "s2"]));
    await expect(page.locator("#panel [role=tab]")).toHaveText(["Layout", "Style"]);
    await expect(page.locator("#ptab-layout")).toHaveAttribute("aria-selected", "true");
  });
});

test.describe("tour", () => {
  // It never starts by itself (AdobeWan's yes, 2026-12-24): You're Set and Help have it.
  test("starts only when asked for, and steps through seven stops", async ({ app, page }) => {
    await open(app, { tips: false });
    await page.waitForTimeout(800);
    await expect(page.locator("#tour")).not.toHaveClass(/open/);
    await page.click('#toolbar [data-act="help"]'); await page.click('#help [data-help="tour"]');
    await expect(page.locator("#tour")).toHaveClass(/open/);
    await expect(page.locator("#tour-title")).toHaveText("Add Widgets");
    await expect(page.locator("#tour-count")).toHaveText("1 of 7");
    await expect(page.locator('#tour [data-tour="back"]')).toBeDisabled();
    const titles = [];
    for (let i = 0; i < 7; i++) {
      titles.push(await page.locator("#tour-title").innerText());
      // The spotlight sits on something visible.
      const s = await page.locator("#tour .spot").boundingBox();
      expect(s.width, titles[i]).toBeGreaterThan(8);
      await page.click('#tour [data-tour="next"]');
    }
    expect(titles).toEqual(["Add Widgets", "Theme", "Capture Cockpit", "Profiles and Templates", "Review", "Layout, Style and Input", "Leave Edit Mode"]);
    await expect(page.locator("#tour")).not.toHaveClass(/open/);
    await app.reload("?edit");
    await expect(page.locator("#tour")).not.toHaveClass(/open/);
  });
  test("Skip and Esc end it, and Help brings it back", async ({ app, page }) => {
    await open(app, { tips: false });
    await page.click('#toolbar [data-act="help"]'); await page.click('#help [data-help="tour"]');
    await page.click('#tour [data-tour="skip"]');
    await expect(page.locator("#tour")).not.toHaveClass(/open/);
    await page.click('#toolbar [data-act="help"]');
    await page.click('#help [data-help="tour"]');
    await expect(page.locator("#help")).not.toHaveClass(/open/);
    await expect(page.locator("#tour")).toHaveClass(/open/);
    await page.keyboard.press("Escape");
    await expect(page.locator("#tour")).not.toHaveClass(/open/);
  });
  test("does not cover the first-time welcome", async ({ app, page }) => {
    await app.open({ query: "?edit", tips: false });
    await expect(page.locator("#welcome")).toHaveClass(/open/);
    await expect(page.locator("#tour")).not.toHaveClass(/open/);
  });
});

test.describe("home panel and template picker", () => {
  test("a returning pilot lands on the profile, its status and what is on screen", async ({ app, page }) => {
    await open(app);
    const name = await page.evaluate(() => activeLayout().name);
    await expect(page.locator("#panel h3").first()).toHaveText(name);
    await expect(page.locator("#home-status")).toContainText("2 widgets");
    await expect(page.locator("#home-status")).toContainText("all bound");
    const text = await page.locator("#panel").innerText();
    await expect(page.locator("#layers .lrow")).toHaveCount(2);   // what is on screen is the Layers panel now (2026-12-16)
    expect(text).not.toContain("What do you fly with");
    await expect(page.locator("#welcome")).not.toHaveClass(/open/);
  });
  test("the first visit says what this is and which version, and New From Template never replaces a profile", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    await expect(page.locator("#welcome-title")).toHaveText("Set Up Your Overlay");
    await expect(page.locator("#welcome-lead")).toHaveText("Stay On Target for OBS shows your sticks, throttle and pedals live on your stream.");
    await app.pickInputs("hosas", { pedals: true });
    await page.evaluate(() => closeWizard());
    const before = await page.evaluate(() => ({ n: profile.layouts.list.length, first: activeLayout().id }));
    await page.click("#profile-btn");
    await page.click("#new-from-template");
    await expect(page.locator("#welcome")).toHaveClass(/open/);
    await expect(page.locator("#welcome-title")).toHaveText("New Profile From a Template");
    await page.click("#welcome-hand-go");
    expect(await page.locator("#welcome").innerText()).toContain("Select the flight inputs that you use");
    // No Cockpit Layouts (AdobeWan, 2026-12-17), and no Start With a Ship Layout either: ship layouts come after
    // binding, on Pick Your Ship, or from Ship Layouts in the toolbar (AdobeWan said go, 2026-12-20).
    expect(await page.locator("#welcome").innerText()).not.toContain("Cockpit Layouts");
    expect(await page.locator("#welcome-ships-go").count()).toBe(0);
    await app.pickInputs({ keyboard: true });
    await page.evaluate(() => closeWizard());
    const after = await page.evaluate(() => ({ n: profile.layouts.list.length, ids: profile.layouts.list.map(e => e.id), active: activeLayout().id }));
    expect(after.n).toBe(before.n + 1);
    expect(after.ids).toContain(before.first);
    expect(after.active).not.toBe(before.first);
    // The profile that was there still has its five widgets.
    await page.evaluate(id => switchLayout(id), before.first);
    expect(await page.evaluate(() => profile.widgets.length)).toBe(5);
  });
});

test.describe("binding wizard words and demo", () => {
  test("a strafe stick is asked for right then up, in flight words, with a moving demo", async ({ app, page }) => {
    await app.open({ query: "?edit", devices: [h.DEV.virpil()] });
    await app.pickInputs("hosas");
    await page.evaluate(() => startRemap(profile.widgets.find(w => w.label === "Strafe")));
    await expect(page.locator("#wiz-title")).toHaveText("Strafe toward the target on the right of the box");
    await expect(page.locator("#wizard .wiz-demo svg")).toHaveCount(1);
    expect(await page.locator("#wizard").innerText()).not.toMatch(/move forward|maximum/i);
    const anim = await page.evaluate(() => getComputedStyle(document.querySelector("#wizard .wiz-demo .dot")).animationName);
    expect(anim).toMatch(/^wiz-demo/);
    await page.evaluate(() => startRemap(profile.widgets.find(w => w.label === "Pitch / Yaw")));
    await expect(page.locator("#wiz-title")).toHaveText("Yaw toward the target on the right of the box");
  });
  test("the demo holds still when the system asks for reduced motion", async ({ app, page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await app.open({ query: "?edit", devices: [h.DEV.virpil()] });
    await app.pickInputs("hosas");
    await page.evaluate(() => startRemap(profile.widgets.find(w => w.label === "Strafe")));
    expect(await page.evaluate(() => getComputedStyle(document.querySelector("#wizard .wiz-demo .dot")).animationName)).toBe("none");
  });
});

test.describe("second-round fixes", () => {
  const overlaps = page => page.evaluate(() => {
    const bs = profile.widgets.map(w => ({ l: w.label, ...boxOf(w) })), C = canvasSize(), bad = [];
    for (let i = 0; i < bs.length; i++) {
      const a = bs[i];
      if (a.x < 0 || a.y < 0 || a.x + a.w > C.w || a.y + a.h > C.h) bad.push(a.l + " off screen");
      for (let j = i + 1; j < bs.length; j++) { const b = bs[j]; if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) bad.push(a.l + " over " + b.l); }
    }
    return bad;
  });
  for (const id of ["hosas", "hotas"]) {
    test(`${id} + pedals: binding the toe brakes leaves no widget overlapped or off screen`, async ({ app, page }) => {
      await app.open({ query: "?edit", devices: [h.DEV.virpil(), h.DEV.trudder()] });
      await app.pickInputs(id, { pedals: true });
      await page.evaluate(() => { closeWizard(); startRemap(profile.widgets.find(w => w.type === "pedals")); });
      await h.chooseJob(page);
      await app.play([...h.throwAxis(1, 5, h.AX.rudder, 0, 1), ...h.throwAxis(1, 5 + h.ms(900), h.AX.bl, -1, 1), ...h.throwAxis(1, 5 + h.ms(1800), h.AX.br, -1, 1)], h.ms(900));
      const ped = (await app.profile()).widgets.find(w => w.type === "pedals");
      expect(ped.axes.bl, "left toe bound").toBe(h.AX.bl);
      expect(await overlaps(page)).toEqual([]);
      expect(await page.evaluate(() => offscreenWidgets().length)).toBe(0);
    });
  }
  test("the home panel never prints null, and says not bound yet once", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    await app.pickInputs("adobewan-minimalist");
    await page.evaluate(() => closeWizard());
    const text = await page.locator("#panel").innerText();
    expect(text).not.toMatch(/\bnull\b|undefined/);
    expect(text.match(/not bound/g).length).toBe(1);
  });
  test("a new profile from a template takes the bindings of the profile you came from", async ({ app, page }) => {
    await app.open({ profile: base([stick({ label: "Strafe", axisNames: "strafe" }), stick({ id: "s2", x: 800, label: "Pitch / Yaw", axisNames: "flight", axes: { x: 2, y: 3 } })]), devices: [h.DEV.virpil()], query: "?edit" });
    await page.evaluate(() => addPreset("adobewan-minimalist"));
    const ws = await page.evaluate(() => profile.widgets.map(w => [w.label, w.match || null, w.axes]));
    expect(ws.find(w => w[0] === "Strafe").slice(1)).toEqual([VID, { x: 0, y: 1 }]);
    expect(ws.find(w => w[0] === "Pitch / Yaw").slice(1)).toEqual([VID, { x: 2, y: 3 }]);
    // Only what is still unbound is asked for.
    await expect(page.locator("#wiz-body .kicker")).toContainText("1 of 2");
    expect(await page.evaluate(() => profile.layouts.list.length)).toBe(2);
  });
  test("Esc steps back one thing at a time and never strands the shortcuts on a button", async ({ app, page }) => {
    await open(app);
    await page.click("#theme-btn");
    await page.keyboard.press("Escape");
    await expect(page.locator("#theme-win")).not.toHaveClass(/open/);
    expect(await page.evaluate(() => document.activeElement.id)).toBe("theme-btn");
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => [document.activeElement === document.body, editing])).toEqual([true, true]);
    await page.keyboard.press("p");
    await expect(page.locator("body")).toHaveClass(/panel-hidden/);
  });
});

test("a corner dragged inward makes the widget itself smaller, in 5% steps and never under 50%", async ({ app, page }) => {
  await app.open({ profile: two(), devices: [h.DEV.virpil()], query: "?edit" });
  await page.evaluate(() => setSelection(["s1"]));
  const before = await page.evaluate(() => boxOf(profile.widgets[0]).h);
  const hd = await page.locator('#resize i[data-c="se"]').boundingBox();
  await page.mouse.move(hd.x + hd.width / 2, hd.y + hd.height / 2);
  await page.mouse.down();
  await page.mouse.move(hd.x - 40, hd.y - 40, { steps: 6 });
  await page.mouse.up();
  const after = await page.evaluate(() => ({ h: boxOf(profile.widgets[0]).h, size: profile.widgets[0].size }));
  expect(after.size).toBeLessThan(1);
  expect(after.size).toBeGreaterThanOrEqual(0.5);
  expect(Math.round(after.size * 20)).toBeCloseTo(after.size * 20, 5);
  expect(after.h).toBeLessThan(before);
  await page.keyboard.press("Control+z");
  expect(await page.evaluate(() => profile.widgets[0].size || 1)).toBe(1);
});

test("Review names a one-sided habit, and the words beside a switch flip it", async ({ app, page }) => {
  await app.open({ profile: two(), devices: [h.DEV.virpil()], query: "?edit" });
  await page.click("#toolbar [data-act=review]");
  // Strafe only ever goes left; rest in between.
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => window.__fakeGP.set(0, { axes: { 0: -0.7, 1: 0 } })); await app.frames(20);
    await page.evaluate(() => window.__fakeGP.set(0, { axes: { 0: 0, 1: 0 } })); await app.frames(10);
  }
  const st = await page.evaluate(() => reviewStats(profile.widgets[0]));
  expect(st.leans.map(l => [l.key, l.dir])).toEqual([["x", "left"]]);
  await expect(page.locator("#panel .review-list .row").first().locator(".lean")).toContainText("Leans left");
  await page.evaluate(() => { setPanelTab("input"); setSelection(["s1"]); });
  const sw = page.locator('#sec-device .trow input[role="switch"]').first();
  const was = await sw.isChecked();
  await page.locator("#sec-device .trow .lab").first().click();
  expect(await sw.isChecked()).toBe(!was);
});

test.describe("cycle 4 hardening", () => {
  const dragCorner = async (page, dx, dy) => {
    const hd = await page.locator('#resize i[data-c="se"]').boundingBox();
    await page.mouse.move(hd.x + hd.width / 2, hd.y + hd.height / 2);
    await page.mouse.down();
    await page.mouse.move(hd.x + hd.width / 2 + dx, hd.y + hd.height / 2 + dy, { steps: 6 });
    await page.mouse.up();
  };
  test("a corner drag keeps an off-grid Size when pulled out, and trims a padded box before it shrinks the widget", async ({ app, page }) => {
    await app.open({ profile: base([stick({ size: 1.23 }), stick({ id: "s2", x: 900, y: 300, label: "Roomy", boxW: 400, boxH: 300, axes: { x: 2, y: 3 } })]), devices: [h.DEV.virpil()], query: "?edit" });
    await page.evaluate(() => setSelection(["s1"]));
    await dragCorner(page, 12, 12);
    expect(await page.evaluate(() => profile.widgets[0].size)).toBe(1.23);
    await page.evaluate(() => setSelection(["s2"]));
    await dragCorner(page, -100, -60);
    const w = await page.evaluate(() => ({ size: profile.widgets[1].size || 1, ...boxOf(profile.widgets[1]) }));
    expect(w.size).toBe(1);
    expect(w.w).toBeLessThan(400);
  });
  test("T closes the Theme window it opened", async ({ app, page }) => {
    await open(app);
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press("t");
    await expect(page.locator("#theme-win")).toHaveClass(/open/);
    await page.keyboard.press("t");
    await expect(page.locator("#theme-win")).not.toHaveClass(/open/);
    await page.keyboard.press("t");
    await expect(page.locator("#theme-win")).toHaveClass(/open/);
  });
  test("in a small window the tour card never covers the control it points at", async ({ app, page }) => {
    await page.setViewportSize({ width: 640, height: 560 });
    await open(app);
    await page.evaluate(() => startTour());
    for (let i = 0; i < 7; i++) {
      const [s, c] = await page.evaluate(() => ["#tour .spot", "#tour .card"].map(q => { const r = document.querySelector(q).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }));
      const apart = s.r <= c.l || c.r <= s.l || s.b <= c.t || c.b <= s.t;
      expect(apart, `step ${i + 1}: spot ${JSON.stringify(s)} card ${JSON.stringify(c)}`).toBe(true);
      await page.click('#tour [data-tour="next"]');
    }
  });
});
