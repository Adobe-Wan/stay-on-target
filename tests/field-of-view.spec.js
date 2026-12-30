// Ship layouts at the pilot's own Field of View (AdobeWan, 2026-12-29: "Is there a kind of universal scalar we can apply to 'fix'
// these layouts for FOVs?", then "Build FOV and Height Offset"). The scale was measured on AdobeWan's Gladius screenshots at
// 85, 95, 105 and 116. Link is simulated; its reader is tested in link/. The game itself is not verified here (not
// verified on hardware).
const { test, expect } = require("./fixtures/app");
test.use({ viewport: { width: 1920, height: 1080 } });

const LEFT = { id: "Left Stick (Vendor: 3344 Product: 0201)", axes: Array(9).fill(0), buttons: 32 }, RIGHT = { ...LEFT, id: "Right Stick (Vendor: 3344 Product: 40c8)" };
const job = (d, i, a) => ({ d, i, a, v: false, n: "Stick" });
const JOBS = { pitch: job("3344:40c8", 1, 1), yaw: job("3344:40c8", 1, 0), roll: job("3344:0201", 2, 2), lr: job("3344:0201", 2, 0), updown: job("3344:0201", 2, 1), fwd: job("3344:0201", 2, 5) };
// view: what the field of view's own connection says after hello; hello: false is a Link from before it.
async function helper(page, view, hello = true) {
  const l = { opened: 0 };
  await page.routeWebSocket(/^ws:\/\/localhost:2943\/bindings/, ws => { ws.send(JSON.stringify({ t: "hello", v: 1, binds: true })); ws.send(JSON.stringify({ t: "binds", s: "ok", jobs: JOBS })); });
  await page.routeWebSocket(/^ws:\/\/localhost:2943\/view/, ws => { l.opened++; l.ws = ws; ws.send(JSON.stringify({ t: "hello", v: 1, ...(hello ? { view: true } : {}) })); if (hello && view) ws.send(JSON.stringify(view)); });
  l.fov = fov => l.ws.send(JSON.stringify({ t: "view", s: "ok", fov }));
  return l;
}
const V105 = 72.4877, V116 = 83.976;   // as the game saves them
const place = (page, id = "ship-aegis-gladius") => page.evaluate(id => { setEditing(true); closeWelcome(); addPreset(id); }, id);
const set = (page, fov, up) => page.evaluate(([f, u]) => { if (f) profile.settings.viewFov = fovStored(f); else delete profile.settings.viewFov; profile.settings.viewUp = u || undefined; viewChanged(); save(); }, [fov, up]);
const spots = page => page.evaluate(() => profile.widgets.map(w => { const b = boxOf(w); return [b.x, b.y, b.w, b.h]; }));
const middle = bs => { const x = Math.min(...bs.map(b => b[0])), y = Math.min(...bs.map(b => b[1])); return [(x + Math.max(...bs.map(b => b[0] + b[2]))) / 2, (y + Math.max(...bs.map(b => b[1] + b[3]))) / 2]; };

test("a layout goes with the cockpit at 95, 105 and 116, keeps its size, and comes back", async ({ app, page }) => {
  await app.open(); await place(page);
  const was = await spots(page), [, y0] = middle(was);
  for (const [fov, k] of [[95, 1.092], [105, 0.914], [116, 0.745]]) {
    await set(page, fov);
    const now = await spots(page), [x, y] = middle(now);
    expect(Math.abs(y - (540 + (y0 - 540) * k)), `${fov}`).toBeLessThanOrEqual(fov < 100 ? 6 : 2); expect(Math.abs(x - 960)).toBeLessThanOrEqual(2);   // 95: held on the screen
    expect(now.map(b => b.slice(2))).toEqual(was.map(b => b.slice(2)));
    expect(now.map(b => [b[0] - now[0][0], b[1] - now[0][1]]), "the spacing stays").toEqual(was.map(b => [b[0] - was[0][0], b[1] - was[0][1]]));
  }
  await set(page, 105, 48); expect(Math.abs(middle(await spots(page))[1] - (540 + (y0 - 540) * 0.914 - 48))).toBeLessThanOrEqual(2);
  await set(page); expect(await spots(page)).toEqual(was);
  expect(await page.evaluate(() => [activeLayout().fit, JSON.stringify(zonesOf()) === JSON.stringify(shipOf(activeLayout()).zones), setupUntouched()])).toEqual([undefined, true, true]);
});

test("what the pilot moved stays, a widget beside the layout goes along, and another profile catches up when it opens", async ({ app, page }) => {
  await app.open(); await place(page);
  const id = await page.evaluate(() => { const w = profile.widgets[0]; w.x -= 300; w.y -= 200; rebuildAll(); save(); return w.id; });
  const at = () => page.evaluate(id => profile.widgets.filter(w => w.id === id).map(w => [w.x, w.y])[0], id), was = await at(), all = await spots(page);
  await set(page, 116); expect(await at()).toEqual(was); expect((await spots(page))[1][1]).toBeLessThan(all[1][1] - 80);
  // A second ship's profile, opened after the change, is at the new view; so is the first after changing back.
  const first = await page.evaluate(() => profile.layouts.active);
  await place(page, "ship-anvil-arrow"); const arrow = await spots(page);
  await set(page); await page.evaluate(id => switchLayout(id), first); expect(await spots(page)).toEqual(all);
  await set(page, 116); await page.evaluate(f => switchLayout(profile.layouts.list.find(e => e.id !== f && e.preset).id), first); expect(await spots(page)).toEqual(arrow);
});

// Those rows went from 64 to 80 px on 2026-12-29. A layout saved before that keeps its row, and still counts as where the ship put it.
test("a layout saved with the older, lower row moves as one too, and no widget of it counts as moved by the pilot", async ({ app, page }) => {
  await app.open(); await page.evaluate(() => { setEditing(true); closeWelcome(); });
  const got = await page.evaluate(() => SHIP_TEMPLATES.filter(t => t.look.row && t.look.row.was).map(t => {
    delete profile.settings.viewFov; const { was, wasAt, ...row } = t.look.row;
    activeLayout().preset = t.id; activeLayout().look = "panel"; buildShipLook({ ...t, look: { ...t.look, row: { ...row, ...wasAt, S: was, size: was } } }, "panel");
    const spots = () => profile.widgets.map(w => [w.x, w.y]), old = spots(), moved = movedLookWidgets(t, "panel").length;
    profile.settings.viewFov = fovStored(116); viewChanged(); const now = spots();
    return { name: t.name, moved, left: now.filter((p, i) => p[1] === old[i][1]).length };
  }));
  expect(got).toHaveLength(19); for (const g of got) expect([g.moved, g.left], g.name).toEqual([0, 0]);
});

// Minimalist centered Roll and Throttle on four ships in 3.3.1. A layout placed before that keeps them, and none counts as moved.
test("a Minimalist layout from before Roll and Throttle were centered stays put, and moves as one with the Field of View", async ({ app, page }) => {
  await app.open(); await page.evaluate(() => { setEditing(true); closeWelcome(); });
  const got = await page.evaluate(() => SHIP_TEMPLATES.filter(t => t.look.mid).map(t => {
    delete profile.settings.viewFov; activeLayout().preset = t.id; activeLayout().look = "minimal"; buildShipLook({ ...t, look: { ...t.look, mid: 0 } }, "minimal");
    const spots = () => profile.widgets.map(w => [w.x, w.y]), old = spots(); rebuildAll(); const still = JSON.stringify(spots()) === JSON.stringify(old), moved = movedLookWidgets(t, "minimal").length;
    profile.settings.viewFov = fovStored(116); viewChanged(); const roles = lookRoles(profile.widgets), at = lookRoles(shipLookWidgets({ ...t, look: { ...t.look, mid: 0 } }, "minimal"));
    return [t.name, still, moved, LOOK_SPOTS.filter(k => atSpot(roles[k], at[k])).length];
  }));
  expect(got).toEqual(["Drake Clipper", "Drake Cutter", "Kruger P-72 Archimedes", "Mirai Razor"].map(n => [n, true, 0, 4]));
});

test("every ship at every view: on the screen, nothing overlaps, the bars stay off the widgets and above the score tally", async ({ app, page }) => {
  await app.open();
  expect(await page.evaluate(() => {
    const bad = [], s = profile.settings;
    for (const [f, up] of [[85, 0], [95, 0], [105, 0], [116, 0], [105, 48], [116, 200], [85, -200]]) {
      s.viewFov = fovStored(f); s.viewUp = up;
      for (const pr of ALL_SHIP_TEMPLATES) for (const look of LOOK_IDS) {
        const b0 = shipLookBase(pr, look).map(w => w._b), bs = shipLookWidgets(pr, look).map(w => w._b), at = `${pr.id} ${look} ${f} ${up}`;
        if (bs.some(b => b.x < 0 || b.y < 0 || b.x + b.w > 1920 || b.y + b.h > 1080)) bad.push(at + " off");
        if (bs.some((a, i) => bs.some((b, j) => i < j && boxesHit(a, b) && !boxesHit(b0[i], b0[j])))) bad.push(at + " overlap");
        const [x, y, k = 1] = hullHome("bar", pr), h = HULL_BAR_H * k; if (look === "panel" && (y + h > HULL_TALLY_Y + HULL_BAR_H + 0.5 || bs.some(b => boxesHit(b, { x, y, w: 1920 - 2 * x, h })))) bad.push(at + " bar");
      }
    }
    return bad;
  })).toEqual([]);
});

// AdobeWan, 2026-12-29, on the bars over the game's readouts at 116: "can you fix that with scaling it down or up?"
test("the Hull and Shield bar shrinks with a wide view, so it stays off the game's readouts, and its numbers stay readable", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  // The readouts beside the bar in the cockpit pictures, which are at 100: speed and boost (left edge, top, right edge, bottom), the gun group on the Hornet.
  for (const [id, x0, y0, x1, y1] of [["ship-anvil-arrow", 1040, 717, 1104, 752], ["ship-aopoa-san-tok-yai", 1097, 654, 1160, 690], ["ship-anvil-f7a-hornet-mk-ii", 900, 586, 1020, 600]])
    for (const fov of [100, 105, 110, 116]) {
      const got = await page.evaluate(([id, fov, x0, y0, x1, y1]) => {
        addPreset(id); Object.assign(linkCfg, { on: true, agreed: true }); Object.assign(profile.settings, { hullShield: true, hullPlace: "bar", viewFov: fovStored(fov) }); viewChanged();
        const v = viewNow() || { s: 1, up: 0 }, k = hullScale(), r = { l: fitX(x0, v) * k, t: fitY(y0, v) * k, r: fitX(x1, v) * k, b: fitY(y1, v) * k };
        const parts = [...hull.el.querySelectorAll(".hs-frame, .hs-t, .hs-v")].map(e => e.getBoundingClientRect()), nums = [...hull.el.querySelectorAll(".hs-v")];
        return { hit: parts.filter(b => b.left < r.r && r.l < b.right && b.top + (b.height > 20 * k ? 0 : 3 * k) < r.b && r.t < b.bottom - 3 * k).length, px: parseFloat(getComputedStyle(nums[0]).fontSize) * hullSpot().size };
      }, [id, fov, x0, y0, x1, y1]);
      expect(got.hit, `${id} at ${fov}`).toBe(0); expect(got.px, `${id} at ${fov}: numbers`).toBeGreaterThan(10);
    }
});

const toSet = async page => {
  await page.click("#welcome-binds-go"); await page.click('#wiz-body [data-fork="next"]'); await page.click("#ships [data-setup=hand]");
  await page.locator('#ships-list [data-ship-pick="ship-aegis-gladius"]').click(); await page.click("#ships [data-ships=next]"); await expect(page.locator("#wiz-title")).toHaveText("You're Set");
};

test("Use My Star Citizen Bindings brings it along: filled in on You're Set, and a change in the game follows", async ({ app, page }) => {
  const l = await helper(page, { t: "view", s: "ok", fov: V105 }); await app.open({ devices: [LEFT, RIGHT] });
  await expect(page.locator("#welcome-binds")).toContainText("Bindings and FOV From Star Citizen"); await expect(page.locator("#welcome-binds-reads")).toContainText("attributes.xml");
  await toSet(page);
  await expect(page.locator("#wiz-fov")).toHaveValue("105"); await expect(page.locator("#wiz-view .src")).toHaveText("From Star Citizen");
  expect(await page.evaluate(() => activeLayout().fit)).toEqual({ s: 0.914, up: 0 });
  const y = middle(await spots(page))[1]; l.fov(V116); await expect.poll(async () => middle(await spots(page))[1]).toBeLessThan(y - 50); await expect(page.locator("#wiz-fov")).toHaveValue("116");
});

test("with a Link from before it, You're Set asks: number and slider are one value, and Fine-Tune Position keeps the layout in view", async ({ app, page }) => {
  await helper(page, null, false); await app.open({ devices: [LEFT, RIGHT] }); await toSet(page);
  const num = page.locator("#wiz-fov"), slide = page.locator("#wizard .view-set input[type=range]"); await expect(num).toHaveValue(""); await expect(page.locator("#wiz-view .src")).toHaveText("");
  // Nobody has said it: the box asks, and the layout stays at 100 (AdobeWan, 2026-12-30: Ask, With Game Screen).
  const ask = page.locator("#wiz-view .view-ask"); await expect(ask).toBeVisible(); expect(await page.evaluate(() => [profile.settings.viewFov, viewNow()])).toEqual([undefined, null]);
  await num.fill("105"); await num.press("Enter"); await expect(ask).toBeHidden(); await expect(slide).toHaveValue("105"); await expect(page.locator("#wiz-title")).toHaveText("You're Set");
  await slide.fill("116"); await expect(num).toHaveValue("116"); expect(await page.evaluate(() => [profile.settings.viewFov, gameCfg.view])).toEqual([83.99, false]);
  await page.click("#wiz-tune"); await expect(num).toHaveValue("116");
  const y = middle(await spots(page))[1]; await page.getByLabel("Cockpit Height", { exact: true }).fill("48"); expect(middle(await spots(page))[1]).toBe(y - 48);
  expect(await page.evaluate(() => { const d = $("#wiz-body").getBoundingClientRect(); return profile.widgets.every(w => runtime[w.id].root.getBoundingClientRect().top > d.bottom); }), "nothing of the layout is under the bar").toBe(true);
  await page.keyboard.press("Escape"); await expect(page.locator("#wiz-title")).toHaveText("You're Set");
});

test("a pilot from before it: nothing is read and nothing moves until they turn it on in Settings", async ({ app, page }) => {
  const l = await helper(page, { t: "view", s: "ok", fov: V105 }); await app.open({ storage: { "joi.gameBinds": JSON.stringify({ on: true, agreed: true, offered: true }) } }); await place(page);
  const was = await spots(page); await page.waitForTimeout(300); expect(l.opened).toBe(0); expect(await spots(page)).toEqual(was);
  await page.evaluate(() => setSelection([], "settings")); const sec = page.locator("#panel .sec, #panel details, #panel section").filter({ hasText: "Follow Star Citizen" }).last();
  await page.evaluate(() => { viewFollow(true); }); await expect.poll(() => l.opened).toBe(1);
  await expect.poll(async () => middle(await spots(page))[1]).toBeLessThan(middle(was)[1] - 20); await expect(sec).toHaveCount(1);
  await expect(page.locator("#set-fov")).toHaveValue("105");
});

test("dragging the Field of View slider in Settings while following takes over in one drag", async ({ app, page }) => {
  const l = await helper(page, { t: "view", s: "ok", fov: 67.67 }); await app.open(); await place(page);
  await page.evaluate(() => { viewFollow(true); }); await expect.poll(() => l.opened).toBe(1);
  await expect.poll(() => page.evaluate(() => viewFollows())).toBe(true);
  await page.evaluate(() => setSelection([], "settings"));
  const r = page.locator("#panel .view-set input[type=range]");
  if (!await r.isVisible()) await page.locator("#panel .sec-t", { hasText: "Field of View" }).click();
  await r.scrollIntoViewIfNeeded(); const b = await r.boundingBox(), seen = [];
  await page.evaluate(() => { window.__slider = document.querySelector("#panel .view-set input[type=range]"); });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
  for (const f of [0.6, 0.75, 0.9]) { await page.mouse.move(b.x + b.width * f, b.y + b.height / 2, { steps: 2 }); seen.push(await page.evaluate(() => fovShown(profile.settings.viewFov))); }
  await page.mouse.up();
  // The first step used to rebuild the panel, which took the slider out from under the mouse: the number stopped at that step.
  expect(await page.evaluate(() => document.contains(window.__slider)), "the slider being dragged is still the one on the page").toBe(true);
  expect(seen[2]).toBeGreaterThan(seen[1]); expect(seen[1]).toBeGreaterThan(seen[0]);
  expect(await page.evaluate(() => [gameCfg.view, !!document.querySelector("#view-status"), document.querySelector("#panel .view-set").closest(".sec, details, section").querySelector(".trow input").checked])).toEqual([false, false, false]);
});

// The game keeps the angle from top to bottom, so the number a pilot types depends on the game's screen, not the page's.
test("Game Screen: a typed number is for the screen the game is on, stays that number, and reads the same in an upright source", async ({ app, page }) => {
  const l = await helper(page, { t: "view", s: "ok", fov: 60 }); await app.open({ query: "?edit" }); await place(page);
  await page.evaluate(() => { setSelection([], "settings"); const h = [...document.querySelectorAll("#panel .sec-t")].find(e => /Field of View/.test(e.textContent)); if (!$("#set-fov") || !$("#set-fov").offsetParent) h.click(); });
  const num = page.locator("#set-fov"), tile = n => page.locator("#panel .view-set .scr button", { hasText: n }), up = () => page.evaluate(() => profile.settings.viewFov);
  await expect(tile("16:9")).toHaveAttribute("aria-pressed", "true"); await num.fill("105"); await num.press("Enter"); expect(await up()).toBeCloseTo(72.49, 1);
  await tile("21:9").click(); await expect(num).toHaveValue("105"); await expect(tile("21:9")).toHaveAttribute("aria-pressed", "true");
  expect(await up(), "105 across a 21:9 screen, top to bottom").toBeCloseTo(2 * Math.atan(Math.tan(105 * Math.PI / 360) / (43 / 18)) * 180 / Math.PI, 1);
  expect(await page.evaluate(() => { Object.defineProperty(window, "screen", { value: { width: 1080, height: 1920 } }); return fovShown(profile.settings.viewFov); })).toBe(105);
  // From the game the angle is known: another screen changes the number shown, never the view.
  await page.locator("#panel .trow", { hasText: "Follow Star Citizen" }).locator("input").evaluate(e => e.click()); await expect.poll(up).toBe(60); await tile("16:9").click(); expect(await up()).toBe(60); await expect(num).toHaveValue("91");
  await expect(page.locator("#view-status")).toContainText("91"); expect([l.opened, await page.evaluate(() => gameCfg.view)]).toEqual([1, true]);
});
