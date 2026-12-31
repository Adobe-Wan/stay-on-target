// Keeping OBS light: a device's resting wobble never makes the overlay redraw, slow moves still show, and the
// 30 FPS draw rate halves the frames OBS has to composite while inputs move.
const { test, expect, readFixture } = require("./fixtures/app");

const VALID = JSON.parse(readFixture("valid.json"));
const pad = (id, axes, buttons) => ({ id, axes: Array(axes).fill(0), buttons });
const DEVICES = [pad("Dev (Vendor: 0001 Product: 0002)", 8, 32), pad("Dev (Vendor: 0001 Product: 0002)", 8, 32),
  pad("Thr (Vendor: 0003 Product: 0004)", 8, 32), { id: "T-Rudder (Vendor: 231d Product: 011f)", axes: [-1, -1, 0, 0, 0, 0], buttons: 0 }];

// Counts drawWidget calls, and drives every device from a timer with fn(t, slot, axis) -> value.
async function drive(page, fn) {
  await page.evaluate(src => {
    const f = new Function("t", "s", "i", "return " + src);
    window.__draws = 0;
    const d = drawWidget; window.drawWidget = (...a) => { window.__draws++; return d(...a); };
    let t = 0;
    window.__drive = setInterval(() => { t++; for (let s = 0; s < 4; s++) { const a = {}; for (let i = 0; i < 8; i++) a[i] = f(t, s, i); window.__fakeGP.set(s, { axes: a }); } }, 8);
  }, fn);
}
const drawsOver = async (page, ms) => { const a = await page.evaluate(() => window.__draws); await page.waitForTimeout(ms); return (await page.evaluate(() => window.__draws)) - a; };

test("a device wobbling at rest is never redrawn, and the loop drops to idle polling", async ({ app, page }) => {
  await app.open({ profile: VALID, devices: DEVICES, query: "?transparent" });
  await drive(page, "(s === 3 && i < 2 ? -1 : 0) + (Math.random() - 0.5) * 0.008");   // ±0.4%
  await page.waitForTimeout(1000);
  expect(await drawsOver(page, 2000)).toBe(0);
  expect(await page.evaluate(() => !!rafId), "requestAnimationFrame running").toBe(false);
});

test("a slow, steady move still draws, and lands exactly on the end", async ({ app, page }) => {
  await app.open({ profile: VALID, devices: DEVICES, query: "?transparent" });
  await drive(page, "Math.min(1, t * 0.002)");   // 0.2% per tick, under the noise threshold each step
  await page.waitForTimeout(500);
  expect(await drawsOver(page, 1500)).toBeGreaterThan(0);
  await page.waitForTimeout(4000);
  const shown = await page.evaluate(() => { const w = profile.widgets.find(o => o.id === "p1"); return runtime[w.id].root.textContent; });
  expect(shown).toContain("100%");
});

test("Draw rate 30 FPS halves the passes while inputs move, and is shared by every profile", async ({ app, page }) => {
  await app.open({ profile: VALID, devices: DEVICES, query: "?transparent" });
  await drive(page, "Math.sin(t / (20 + 7 * i + s))");
  await page.waitForTimeout(800);
  const at60 = await drawsOver(page, 2000);
  await page.evaluate(() => { profile.settings.fps = 30; save(); });
  await page.waitForTimeout(300);
  const at30 = await drawsOver(page, 2000);
  // The rule is the cap: at most 30 passes a second for each widget. Halving at60 is how it shows on a machine that
  // draws at 60; a CI runner that can't reach 60 (at60 314, at30 215 there) still has to stay under the cap.
  const n = await page.evaluate(() => profile.widgets.length), cap = n * 30 * 2 * 1.2;
  expect(at30).toBeLessThan(Math.max(at60 * 0.65, Math.min(cap, at60 * 0.9)));
  expect(at30).toBeGreaterThan(at60 * 0.3);
  await page.evaluate(() => { addBlankLayout(); });
  expect(await page.evaluate(() => profile.settings.fps)).toBe(30);
});

test("Draw rate 30 also steps Projector motion, which runs freely again at 60", async ({ app, page }) => {
  await app.open({ profile: VALID, devices: DEVICES, query: "?transparent" });
  await page.evaluate(() => { for (const w of profile.widgets) w.holo = { on: true, tier: "subtle" }; save(); rebuildAll(); });
  const state = () => page.evaluate(() => document.getAnimations().filter(a => a.animationName === "holo-env").map(a => [a.playState, a.currentTime]));
  await page.waitForTimeout(200);
  const free = await state();
  expect(free.length).toBeGreaterThan(0);
  expect(free.every(([s]) => s === "running")).toBe(true);
  await page.evaluate(() => { profile.settings.fps = 30; save(); applySettings(); });
  await page.waitForTimeout(200);
  const now = () => page.evaluate(() => document.timeline.currentTime);
  const t0 = await now(), a = await state();
  expect(a.every(([s]) => s === "paused")).toBe(true);
  await page.waitForTimeout(300);
  const b = await state(), t1 = await now();
  // Still moving, a step at a time, and at normal speed. Measured on the page's own clock: on a busy CI runner the
  // 300 ms wait really takes 400 ms or more, and the motion rightly covers all of it.
  expect(b[0][1] - a[0][1]).toBeGreaterThan(200);
  expect(b[0][1] - a[0][1]).toBeLessThan(t1 - t0 + 100);
  // A rebuild makes new animations, which are paused on the next step.
  await page.evaluate(() => rebuildAll());
  await page.waitForTimeout(150);
  expect((await state()).every(([s]) => s === "paused")).toBe(true);
  await page.evaluate(() => { profile.settings.fps = 60; save(); applySettings(); });
  const c = await state();
  expect(c.every(([s]) => s === "running")).toBe(true);
  expect(await page.evaluate(() => stepT)).toBe(0);
});

// Lighter Drawing (AdobeWan, 2026-12-30): one switch for modest PCs, off for everyone.
test("Lighter Drawing draws 30 a second, stills the Projector and makes the editor solid; Off brings the pilot's choices back", async ({ app, page }) => {
  await app.open({ profile: VALID, devices: DEVICES, query: "?edit" });
  await page.evaluate(() => { for (const w of profile.widgets) w.holo = { on: true, tier: "full", float: true, intensity: 100 }; save(); rebuildAll(); setSelection([], "settings"); });
  const now = () => page.evaluate(() => ({ rate: drawRate(), moving: document.querySelectorAll("#stage .widget.holo.live").length, solid: document.documentElement.dataset.vgTransparency === "reduced", kept: [profile.settings.fps, profile.settings.reduceTransparency, profile.widgets[0].holo.tier] }));
  const own = [60, false, "full"], before = await now();
  expect(before).toMatchObject({ rate: 60, solid: false, kept: own }); expect(before.moving).toBeGreaterThan(0);
  const sw = page.locator("#sec-s-perf").getByRole("switch", { name: "Lighter Drawing" }), rate = page.locator("#sec-s-perf").getByRole("group", { name: "Draw rate" }).getByRole("button");
  await expect(sw).not.toBeChecked();
  await sw.click({ force: true });
  expect(await now()).toEqual({ rate: 30, moving: 0, solid: true, kept: own });
  await expect(sw, "the switch keeps the focus").toBeFocused(); await page.keyboard.press("Space"); expect(await now()).toEqual(before);
  await expect(sw).toBeFocused(); const at = async () => (await sw.boundingBox()).y, y = await at(); await page.keyboard.press("Space"); expect(Math.abs(await at() - y), "and its place").toBeLessThan(2);
  await expect(rate.nth(1)).toHaveAttribute("aria-pressed", "true"); await expect(rate.nth(0)).toBeDisabled();
  await expect(page.locator("#panel").getByRole("switch", { name: "Reduce transparency" })).toBeDisabled();
  await page.evaluate(() => { addBlankLayout(); }); expect(await page.evaluate(() => profile.settings.lighter), "for every profile").toBe(true);
  await page.evaluate(() => openLayout(profile.layouts.list[0].id)); await app.reload("?edit");
  expect((await now()).rate, "after a reload").toBe(30);
  await page.evaluate(() => { setEditing(true); setSelection([], "settings"); }); await expect(sw).toBeChecked(); await sw.click({ force: true });
  expect(await now()).toEqual(before);
  await expect(rate.nth(0)).toBeEnabled(); await expect(rate.nth(0)).toHaveAttribute("aria-pressed", "true");
});

// ---- Performance budget ----
// Counted in frames, never timed: a busy machine draws fewer, so only the ceilings can fail, and only by doing more work.
// `wakes` are passes of the draw loop, `passes` the ones that drew something.
async function count(page) {
  await page.evaluate(() => {
    window.__n = { wakes: 0, passes: 0, at: performance.now() }; let drew = false;
    const f = frame, d = drawWidget;
    window.drawWidget = (...a) => { drew = true; return d(...a); };
    window.frame = (...a) => { drew = false; window.__n.wakes++; const r = f(...a); if (drew) window.__n.passes++; return r; };
  });
  await expect.poll(() => page.evaluate(() => perfPending()), "the one-time frame-time check is over").toBe(false);
}
const counted = async (page, ms) => {
  await page.evaluate(() => { window.__n = { wakes: 0, passes: 0, at: performance.now() }; });
  await page.waitForTimeout(ms);
  return page.evaluate(() => ({ ...window.__n, s: (performance.now() - window.__n.at) / 1000, raf: !!rafId }));
};
const MOVING = "Math.sin(t / (20 + 7 * i + s))";
const atMost30 = r => {
  expect(r.wakes, "the loop wakes at most about 30 times a second").toBeLessThanOrEqual(r.s * 31 + 2);
  expect(r.passes, "and draws no more than that").toBeLessThanOrEqual(r.wakes);
  expect(r.passes, "moving input is drawn").toBeGreaterThan(r.s * 3);
  expect(r.raf, "no frame of its own is asked for").toBe(false);
};

test("budget: an idle overlay draws nothing, at 60 and at 30, in OBS and In-Game", async ({ app, page }) => {
  await page.addInitScript(() => { if (location.search.includes("ingame")) window.ipc = { postMessage() {} }; });
  for (const query of ["?transparent", "?ingame"]) {
    await app.open({ profile: VALID, devices: DEVICES, query });
    await count(page);
    for (const fps of [60, 30]) {
      await page.evaluate(v => { profile.settings.fps = v; }, fps);
      await page.waitForTimeout(700);   // past the last move
      const r = await counted(page, 700);
      expect(r.passes, `${query} at ${fps}`).toBe(0);
      expect(r.raf, `${query} at ${fps}: requestAnimationFrame`).toBe(false);
    }
  }
});

test("budget: Draw Rate 30 wakes and draws at most 30 times a second while inputs move, in OBS", async ({ app, page }) => {
  await app.open({ profile: VALID, devices: DEVICES, query: "?transparent" });
  await count(page);
  await drive(page, MOVING);
  await page.evaluate(() => { profile.settings.fps = 30; });
  await page.waitForTimeout(300);
  atMost30(await counted(page, 2000));
});

test("budget: Draw Rate 30 holds In-Game too, however often the app sends controllers", async ({ app, page }) => {
  await page.addInitScript(() => { window.ipc = { postMessage() {} }; });
  await app.open({ profile: VALID, query: "?ingame" });
  await count(page);
  await page.evaluate(ds => {
    profile.settings.fps = 30; let n = 0;
    setInterval(() => { n++; sotInGame.pads(ds.map((d, i) => ({ i, id: d.id, m: "", a: d.axes.map((_, k) => Math.sin(n / (20 + 7 * k + i))), b: [], n }))); }, 8);
  }, DEVICES);
  await page.waitForTimeout(300);
  atMost30(await counted(page, 2000));
});

// A stand-in for a 240 Hz screen: requestAnimationFrame answers on a 4 ms grid. The app sends the controllers every 16 ms.
const at240 = () => {
  let n = 0; const due = new Map();
  window.requestAnimationFrame = f => { const t = performance.now(), at = (Math.floor(t / 4) + 1) * 4; due.set(++n, setTimeout(() => f(performance.now()), at - t)); return n; };
  window.cancelAnimationFrame = i => { clearTimeout(due.get(i)); due.delete(i); };
};
const appSends = (page, amp) => page.evaluate(([ds, amp]) => {
  let n = 0; window.__sent = 0; clearInterval(window.__app);
  window.__app = setInterval(() => { n++; window.__sent++; sotInGame.pads(ds.map((d, i) => ({ i, id: d.id, m: "", a: d.axes.map((_, k) => amp * Math.sin(n / (20 + 7 * k + i))), b: Array(d.buttons).fill(0), n }))); }, 16);
}, [DEVICES, amp]);

test("budget: In-Game on a 240 Hz screen wakes once for each update the app sends, and a few times a second at rest", async ({ app, page }) => {
  await page.addInitScript(() => { window.ipc = { postMessage() {} }; });
  await app.open({ profile: VALID, query: "?ingame" });
  await page.evaluate(at240);
  await count(page);
  await appSends(page, 1);
  await page.waitForTimeout(300);
  const sent = await page.evaluate(() => window.__sent), r = await counted(page, 2000), got = await page.evaluate(() => window.__sent) - sent;
  expect(r.passes, "moving input is drawn").toBeGreaterThan(r.s * 3);
  expect(r.passes, "at most 60 a second").toBeLessThanOrEqual(r.s * 68 + 2);
  // One wake for each update, and another when that came too soon after the last pass; never one for each refresh.
  expect(r.wakes, `${got} updates sent`).toBeLessThanOrEqual(got * 2 + r.s * 16 + 2);
  await page.evaluate(() => clearInterval(window.__app));
  await page.waitForTimeout(700);
  const rest = await counted(page, 1000);
  expect(rest.passes, "nothing drawn at rest").toBe(0);
  expect(rest.wakes, "and few wakes").toBeLessThanOrEqual(rest.s * 16 + 2);
});

test("In-Game at rest still answers at once: a move, a key and the last readout", async ({ app, page }) => {
  await page.addInitScript(() => { window.ipc = { postMessage() {} }; });
  await app.open({ profile: VALID, query: "?ingame" });
  await count(page);
  const send = (v, n) => page.evaluate(([ds, v, n]) => { sotInGame.pads(ds.map((d, i) => ({ i, id: d.id, m: "", a: d.axes.map(() => v), b: Array(d.buttons).fill(0), n }))); }, [DEVICES, v, n]);
  for (const fps of [60, 30]) {
    await page.evaluate(v => { profile.settings.fps = v; }, fps);
    await send(0, fps); await page.waitForTimeout(800);
    expect(await page.evaluate(() => napping), `asleep between looks at ${fps}`).toBe(true);
    // Both read in the page: the pass comes from the update itself, not from the nap's end.
    const how = await page.evaluate(ds => {
      const f = window.frame; let nap = null; window.frame = (...a) => { if (nap === null) nap = napping; return f(...a); };
      sotInGame.pads(ds.map((d, i) => ({ i, id: d.id, m: "", a: d.axes.map(() => 0.5), b: Array(d.buttons).fill(0), n: 1000 + profile.settings.fps })));
      const armed = !napping; return new Promise(r => setTimeout(() => { window.frame = f; r([armed, nap]); }, 150));
    }, DEVICES);
    expect(how, `${fps}`).toEqual([true, false]);
    await expect.poll(() => page.evaluate(() => runtime.p1.root.textContent)).toContain("50%");
  }
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => { const was = napping; sotInGame.keys([["KeyW", true]]); return [was, napping, !!rafId]; })).toEqual([true, false, true]);
});

test("budget: a moving input makes no new color strings and no new text nodes", async ({ app, page }) => {
  // Without 3D Depth, whose lit ball mixes its shades as it moves.
  await app.open({ profile: { ...VALID, widgets: VALID.widgets.map(w => ({ ...w, depth: 0 })) }, devices: DEVICES, query: "?transparent" });
  await count(page);
  await drive(page, MOVING);
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    window.__made = { colors: 0, nodes: 0, texts: 0 };
    const c = hexRgb; window.hexRgb = h => { __made.colors++; return c(h); };
    new MutationObserver(l => { for (const m of l) __made[m.type === "childList" ? "nodes" : "texts"]++; }).observe(document.querySelector("#stage"), { subtree: true, childList: true, characterData: true });
  });
  await page.waitForTimeout(1500);
  const made = await page.evaluate(() => window.__made);
  expect(made.texts, "readouts follow the input").toBeGreaterThan(0);
  expect(made.nodes, "each in the text node it has: a new one restyles the readout").toBe(0);
  expect(made.colors, "colors are worked out once").toBe(0);
});
