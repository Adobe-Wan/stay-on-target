// The whole of setup, walked as a new pilot does it: a fresh profile, only what is on screen, sticks simulated. OBS and
// In-Game, by both routes, each with a budget of clicks (AdobeWan's yes to the four screens, 2026-12-24): 5 with Use My
// Star Citizen Bindings, 8 by hand for two sticks, plus one move for each control. One of them is Pick a Ship Myself: the
// ships show only for the pilot who picks (AdobeWan chose "Two cards, ships on demand", 2026-12-28). Real sticks, OBS's Interact window
// and the In-Game window are not verified here (not verified on hardware).
const { test, expect, gp } = require("./golden/support/golden");
const { read, throwAxis } = require("./golden/support/pilot");
const { DEV, AX } = gp;

const SHOTS = process.env.SHOTS;
const SCREENS = ["Start", "Check Your Controls", "Pick Your Ship", "You're Set"];
const step = page => page.evaluate(() => { const e = [...document.querySelectorAll(".setup-steps [aria-current]")].find(o => o.getClientRects().length); return e && e.textContent; });
// Every setup screen: it says which of the four it is, and its main button is on screen, on top and inside its dialog.
async function screen(page, n, name, main) {
  await expect.poll(() => step(page)).toBe(SCREENS[n - 1]);
  if (SHOTS) { await page.waitForTimeout(350); await page.screenshot({ path: `${SHOTS}/${name}.png` }); }
  if (!main) return;
  const hit = await main.evaluate(b => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && !!e && b.contains(e); });
  expect(hit, `${name}: the main button is in view`).toBe(true);
  // The one next thing is read without scrolling.
  if (n === 4) expect(await page.locator("#wiz-next").evaluate(e => e.getBoundingClientRect().bottom <= document.querySelector("#wiz-body .actions").getBoundingClientRect().top), "Next is in view").toBe(true);
}
const MODES = {
  obs: async page => page.addInitScript(() => { window.obsstudio = { pluginVersion: "2.24.4" }; }),
  ingame: async page => page.addInitScript(() => { window.__said = []; window.ipc = { postMessage: m => window.__said.push(JSON.parse(m)) }; })
};
// The clicks a person makes: trusted ones only, counted by the page.
const countClicks = page => page.addInitScript(() => { window.__clicks = 0; document.addEventListener("click", e => { if (e.isTrusted && e.detail) window.__clicks++; }, true); });
const clicks = page => page.evaluate(() => window.__clicks);
async function start(g, page, mode, devices) {
  await MODES[mode](page); await countClicks(page);
  await g.open({ devices, edit: false });
  if (mode === "ingame") { await page.goto(page.url().split("?")[0] + "?ingame"); await page.waitForLoadState("load"); await gp.frames(page, 3); }
}
async function shipAndFinish(g, page, mode, tag) {
  const place = page.locator("#ships [data-ships=next]");
  await screen(page, 3, tag + "3-ship", place);
  await page.click("#ships [data-setup=hand]");
  await page.locator('#ships-list [data-ship-pick="ship-aegis-gladius"]').click();
  await place.click();
  const go = page.locator("#wiz-body .actions .primary");
  await expect(page.locator("#wiz-title")).toHaveText("You're Set");
  await screen(page, 4, tag + "4-set", go);
  for (const job of ["Strafe", "Throttle", "Roll", "Pitch / Yaw", "follow your hands"]) await expect(page.locator("#wiz-body")).toContainText(job);
  await expect(page.locator("#wiz-next")).toContainText(mode === "ingame" ? "Ctrl+Alt+E" : "close this Interact window");
  if (mode === "ingame") await expect(page.locator("#wiz-body")).not.toContainText(/OBS|Interact/);
  // Nothing starts by itself: no tour, no card, nothing selected.
  await expect(page.locator("#tour")).not.toHaveClass(/open/);
  const s = await page.evaluate(() => ({ n: profile.layouts.list.length, ship: activeLayout().preset, look: activeLayout().look, unbound: profile.widgets.filter(isUnbound).length, sel: selected.size }));
  expect(s).toEqual({ n: 1, ship: "ship-aegis-gladius", look: "panel", unbound: 0, sel: 0 });
  const n = await clicks(page);
  // One more press leaves the editor for the overlay. It is not part of the budget, which ends at a working layout.
  await expect(go).toHaveText(mode === "ingame" ? "Start Flying" : "Done");
  await go.click();
  expect(await page.evaluate(() => [editing, !!document.querySelector("#wizard.open, #ships.open, #welcome.open, #tour.open")])).toEqual([false, false]);
  if (mode === "ingame") expect(await page.evaluate(() => window.__said.filter(m => m.t === "edit").at(-1))).toEqual({ t: "edit", on: false });
  return n;
}
const job = (d, i, a, v = false) => ({ d, i, a, v, n: "Stick" });

for (const mode of ["obs", "ingame"]) for (const [w, h] of [[960, 600], [1920, 1080], ...(mode === "obs" ? [[3840, 2160]] : [])]) {
  const tag = `${mode}-${w}-`;
  test.describe(`${mode} at ${w} x ${h}`, () => {
    test.use({ viewport: { width: w, height: h } });

    test("Use My Star Citizen Bindings: a placed ship layout in 5 clicks", async ({ g, page }) => {
      await page.routeWebSocket(/^ws:\/\/localhost:2943/, ws => {
        ws.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "0.2.0", binds: true }));
        ws.send(JSON.stringify({ t: "binds", s: "ok", jobs: { pitch: job("3344:40c8", 1, 1), yaw: job("3344:40c8", 1, 0), roll: job("3344:0201", 2, 2), lr: job("3344:0201", 2, 0), updown: job("3344:0201", 2, 1, true), fwd: job("231d:011f", 3, 0, true) } }));
      });
      const L = { id: "Left Stick (Vendor: 3344 Product: 0201)", axes: Array(9).fill(0), buttons: 32 };
      await start(g, page, mode, [L, { ...L, id: "Right Stick (Vendor: 3344 Product: 40c8)" }, { ...L, id: "T-Rudder (Vendor: 231d Product: 011f)", axes: [0, 0, 0] }]);
      const use = page.locator("#welcome-binds-go");
      await screen(page, 1, tag + "1-start", use);
      await expect(page.locator("#welcome-binds")).toContainText("Nothing leaves your PC");   // what is read, beside the button
      await use.click();
      await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
      await expect(page.locator("#confirm")).not.toHaveClass(/open/);
      // Each line turns green as its control moves.
      await expect(page.locator("#wiz-review .tick.ok")).toHaveCount(0);
      await gp.frames(page, 6);   // at rest first: a big screen draws slowly here
      await g.set(0, { axes: { 0: 0.8, 2: 0.8 } });
      await expect(page.locator("#wiz-review .tick.ok")).toHaveCount(2);
      await g.set(0, { axes: { 0: 0, 2: 0 } });
      const next = page.locator('#wiz-body [data-fork="next"]');
      await screen(page, 2, tag + "2-check-sc", next);
      await next.click();
      expect(await shipAndFinish(g, page, mode, tag + "sc-"), "clicks").toBeLessThanOrEqual(5);
      expect(await page.evaluate(() => [gameCfg.on, linkOn()]), "only what the words cover is on").toEqual([true, false]);
    });

    if (w < 3840) test("two sticks by hand: 8 clicks and 6 moves", async ({ g, page }) => {
      const P = { strafe: { x: [0, AX.x, 0, 1], y: [0, AX.y, 0, -1] }, throttle: { a: [0, 2, -1, 1, "stay"] }, roll: { a: [0, AX.twist, 0, 1] }, "pitch / yaw": { x: [1, AX.x, 0, 1], y: [1, AX.y, 0, -1] } };
      await start(g, page, mode, [DEV.virpil(), DEV.virpil()]);
      await page.click("#welcome-hand-go");
      await screen(page, 1, tag + "1b-game", page.locator('#welcome-games [data-game="space"]'));
      await page.click('#welcome-games [data-game="space"]');
      await page.click('#welcome-presets [data-sticks="2"]');
      const set = page.locator("#welcome-go");
      await screen(page, 1, tag + "1c-inputs", set);
      await set.click();
      let moves = 0, last = "";
      for (let i = 0; i < 40; i++) {
        await gp.frames(page, 4);
        const s = await read(page), k = s.kicker + "|" + s.title;
        if (/^check your controls/i.test(s.title)) break;
        if (/^found:/i.test(s.title)) {
          if (moves === 1 && k !== last) await screen(page, 2, tag + "2b-found", page.locator("#wiz-use"));
          last = k; await page.waitForTimeout(100); i--; continue;
        }
        const spec = P[(s.kicker.split("·")[2] || "").trim().toLowerCase()];
        expect(spec, `a move for "${s.title}"`).toBeTruthy();
        if (!moves) await screen(page, 2, tag + "2a-move");
        moves++; await gp.play(page, throwAxis(...(spec.a || (/\b(right|left)\b/i.test(s.title) ? spec.x : spec.y))), 30);
      }
      expect(moves).toBe(6);
      await expect(page.locator("#wiz-review .tick.ok")).toHaveCount(4);   // each was just moved
      const next = page.locator('#wiz-body [data-fork="next"]');
      await screen(page, 2, tag + "2c-check", next);
      await next.click();
      expect(await shipAndFinish(g, page, mode, tag + "hand-"), "clicks").toBeLessThanOrEqual(8);
    });
  });
}
