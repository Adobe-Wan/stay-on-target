// A pilot who clicks around without a plan: a seeded random walk over what is on screen, with stick moves, a stick
// unplugged and plugged back, and a window that changes shape. Whatever the order, no error, always a way out of a
// window, the main button in view, the keyboard's focus inside the window after a press, and nothing of the editor
// over the game once it is closed. A failure prints its steps. These two seeds each found a bug (Capture Your
// Cockpit's buttons out of view, Back in Ship Layouts losing the focus).
const { test, expect, readFixture } = require("./fixtures/app");
const { DEV } = require("./fixtures/gamepad");
test.use({ viewport: { width: 960, height: 600 } });

const KEYS = ["Escape", "Tab", "Enter", "Control+z", "Control+y", "Control+d", "ArrowLeft", "Delete", "t", "s", "x", "a", "e", "v"];
// What a person sees: the buttons that can be clicked (in the open window, when there is one), and what must hold.
// Send Feedback is left out: it opens GitHub in the browser.
const look = page => page.evaluate(() => {
  const shown = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
  const spot = e => { const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, h = document.elementFromPoint(x, y); return h && e.contains(h) ? [x, y] : null; };
  const open = [...document.querySelectorAll("[aria-modal=true].open")].filter(shown), top = open.find(d => d.id === "confirm") || open.at(-1);
  const all = [...(top || document).querySelectorAll("button, .widget, .lrow")].filter(e => shown(e) && !e.disabled && e.id !== "feedback-btn").map(e => ({ t: (e.getAttribute("aria-label") || e.textContent).trim().slice(0, 40), at: spot(e), main: e.matches("button.primary") }));
  return { editing, focus: !top || top.contains(document.activeElement), top: top ? top.id : "", spots: all.filter(e => e.at), hidden: top ? all.filter(e => e.main && !e.at).map(e => e.t) : [],
    left: editing ? [] : [...document.querySelectorAll("#toolbar, #panel, #layers, #resize, #binds-offer, #ship-offer, [aria-modal=true]")].filter(shown).map(e => e.id),
    unbuilt: profile.widgets.filter(w => !runtime[w.id] || ![w.x, w.y].every(Number.isFinite)).length };
});

for (const [seed, saved] of [[27, null], [24, "v2.0.0.json"]]) {
  test(`a random walk from ${saved ? "a saved layout" : "the first run"} never breaks a window or the stage`, { tag: "@full" }, async ({ app, page }) => {
    let s = seed; const rnd = n => (s = (s * 48271) % 2147483647) % n;
    await page.routeWebSocket(/^ws:\/\/localhost/, ws => ws.close());   // no Link and no OBS on this PC
    await app.open({ devices: [DEV.virpil(), DEV.virpil()], query: "?edit", profile: saved && JSON.parse(readFixture("profiles", saved)) });
    const steps = [];
    for (let i = 0; i < 60; i++) {
      const v = await look(page), r = rnd(100); let did, clicked = false;
      if (r < 60 && v.spots.length) { const b = v.spots[rnd(v.spots.length)]; did = "click " + b.t; clicked = true; await page.mouse.click(...b.at); }
      else if (r < 76 || (!v.editing && !v.top)) { did = v.editing || v.top ? KEYS[rnd(KEYS.length)] : "e"; await page.keyboard.press(did); }
      else if (r < 90) { const a = [0, 1, 5][rnd(3)], n = rnd(2); did = `move stick ${n + 1} axis ${a}`; for (const x of [1, 0]) { await page.evaluate(([n, a, x]) => window.__fakeGP.set(n, { axes: { [a]: x } }), [n, a, x]); await app.frames(8); } }
      else if (r < 95) { did = "unplug and replug"; await page.evaluate(() => window.__fakeGP.unplug(1)); await app.frames(4); await page.evaluate(d => window.__fakeGP.plug(d, 1), DEV.virpil()); }
      else { const h = [600, 540, 720][rnd(3)]; did = "window 960 x " + h; await page.setViewportSize({ width: 960, height: h }); }
      steps.push(did);
      await expect.poll(async () => { const n = await look(page); return { way: !n.top || n.spots.length > 0, hidden: page.viewportSize().height < 600 ? [] : n.hidden, left: n.left, unbuilt: n.unbuilt, focus: !clicked || n.focus }; }, { message: `seed ${seed}: ${steps.join(" > ")}` })
        .toEqual({ way: true, hidden: [], left: [], unbuilt: 0, focus: true });
      expect([...app.errors, ...app.consoleErrors], steps.join(" > ")).toEqual([]);
    }
  });
}
