// Five desks, set up from a fresh profile through what is on screen, in OBS and In-Game, then placed on a ship: no job is
// asked twice, and every control moves its own widget, the right way, and no other. Real devices are not verified here
// (not verified on hardware).
const { test, expect, gp } = require("./golden/support/golden");
const { read, click, throwAxis } = require("./golden/support/pilot");
const { DEV, AX } = gp;
test.use({ viewport: { width: 1920, height: 1080 } });

const STICK = (name, pid) => DEV.virpil({ id: `${name} (Vendor: 3344 Product: ${pid})` }), FEET = DEV.trudder({ axes: [0, 0, 0, 0, 0, 0] });
// The job a move prompt asks for, from its words.
const jobIn = t => /strafe up/i.test(t) ? "updown" : /strafe/i.test(t) ? "lr" : /pitch/i.test(t) ? "pitch" : /yaw/i.test(t) ? "yaw" : /roll/i.test(t) ? "roll" : /throttle|forward/i.test(t) ? "fwd" : "";
// jobs: what each job is on, [slot, axis, rest, the end that is right / up / forward, "stay"?]; pick: what is pressed on
// the welcome; feet: the answer to what the pedals do; drop: jobs flown on no axis; map: Star Citizen's file.
const DESKS = {
  "two sticks and pedals on yaw": { devices: [STICK("Left Stick", "0201"), STICK("Right Stick", "40c8"), FEET], pick: ['[data-sticks="2"]', '[data-input="pedals"]'], feet: "Yaw",
    jobs: { lr: [0, 0, 0, 1], updown: [0, 1, 0, -1], roll: [0, AX.twist, 0, 1], fwd: [1, AX.twist, 0, 1], pitch: [1, 1, 0, -1], yaw: [2, 5, 0, 1] } },
  "a stick, a throttle unit and pedals on roll": { devices: [STICK("Right Stick", "40c8"), DEV.throttle(-1), FEET], pick: ['[data-sticks="1"]', '[data-input="throttle"]', '[data-input="pedals"]'], feet: "Roll",
    jobs: { lr: [1, 0, 0, 1], updown: [1, 1, 0, -1], roll: [2, 5, 0, -1], fwd: [1, 2, -1, 1, "stay"], pitch: [0, 1, 0, -1], yaw: [0, 0, 0, 1] } },
  "one stick and the keyboard": { devices: [STICK("Right Stick", "40c8")], pick: ['[data-sticks="1"]', '[data-input="keyboard"]'], jobs: { roll: [0, AX.twist, 0, 1], pitch: [0, 1, 0, 1], yaw: [0, 0, 0, 1] } },
  "a controller": { devices: [DEV.xbox()], pick: ['[data-input="controller"]'], drop: ["fwd", "roll"], jobs: { lr: [0, 0, 0, 1], updown: [0, 1, 0, -1], pitch: [0, 3, 0, -1], yaw: [0, 2, 0, 1] } },
  "two identical sticks, from Star Citizen": { devices: [DEV.virpil(), DEV.virpil(), FEET], twin: 1,
    file: { pitch: ["3344:0138", 1, 1, true], yaw: ["3344:0138", 1, 0], roll: ["3344:0138", 2, 5], lr: ["3344:0138", 2, 0], updown: ["3344:0138", 2, 1, true], fwd: ["231d:011f", 3, 5] },
    jobs: { lr: [0, 0, 0, 1], updown: [0, 1, 0, -1], roll: [0, 5, 0, 1], fwd: [2, 5, 0, 1], pitch: [1, 1, 0, -1], yaw: [1, 0, 0, 1] } }
};
// Every widget axis that reads something, as "job value" (a job not known by its words: the widget's name).
const values = page => page.evaluate(() => { const out = {}; for (const w of profile.widgets) { const p = !w.key && padFor(w, connectedPads()); if (p && w.axes) for (const k in w.axes) { const j = jobOf(w, k) || w.label + "." + k; (out[j] = out[j] || []).push(Math.round(readAxis(p, w, k) * 100) || 0); } } return out; });

for (const mode of ["obs", "ingame"]) for (const [desk, d] of Object.entries(DESKS)) test(`${mode}, ${desk}: each job asked once, each control on its widget in the ship`, mode === "ingame" ? { tag: "@full" } : {}, async ({ g, page }) => {
  await page.addInitScript(m => { if (m === "obs") window.obsstudio = { pluginVersion: "2.24.4" }; else window.ipc = { postMessage() {} }; }, mode);
  if (d.file) await page.routeWebSocket(/^ws:\/\/localhost:2943/, ws => {
    ws.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "0.2.0", binds: true }));
    ws.send(JSON.stringify({ t: "binds", s: "ok", jobs: Object.fromEntries(Object.entries(d.file).map(([j, [id, i, a, v = false]]) => [j, { d: id, i, a, v, n: "Stick" }])) }));
  });
  await g.open({ devices: d.devices, edit: false });
  if (mode === "ingame") { await page.goto(page.url().split("?")[0] + "?ingame"); await page.waitForLoadState("load"); }
  await gp.frames(page, 3);
  if (d.file) await page.click("#welcome-binds-go");
  else {
    await page.click("#welcome-hand-go"); await page.click('#welcome-games [data-game="space"]');
    for (const q of d.pick) await page.click("#welcome-presets " + q);
    await page.click("#welcome-go");
  }
  const asked = [], drop = d.drop || [];
  let last = "";
  for (let i = 0; i < 90; i++) {
    await gp.frames(page, 4);
    const s = await read(page); if (/^check your controls/i.test(s.title)) break;
    expect(i, `stuck at ${s.title}`).toBeLessThan(89);
    if (/^move the stick you use for/i.test(s.title)) { asked.push("twin"); await gp.play(page, throwAxis(d.twin, 0, 0, 1), 20); continue; }
    if (/^found:/i.test(s.title)) { await page.waitForTimeout(100); continue; }
    if (/is this the right/i.test(s.title)) { await page.waitForFunction(() => { const b = document.querySelector("#wiz-use"); return !b || !b.disabled; }); await click(page, "Use This"); continue; }
    if (s.jobs.length) { asked.push("pedals"); await page.locator("#wiz-body [data-job]", { hasText: d.feet }).first().click(); continue; }
    if (/toe pedal/i.test(s.title)) { await click(page, "Skip, I Don't Have This"); continue; }
    const j = jobIn(s.title), at = d.jobs[j];
    if (drop.includes(j)) { asked.push(j); await click(page, "I Don't Use This"); continue; }
    expect(at, `a control for "${s.title}"`).toBeTruthy();
    if (s.title + s.kicker !== last) asked.push(j); last = s.title + s.kicker;
    await gp.play(page, throwAxis(...at), 30);
  }
  expect(asked.filter((j, i) => asked.indexOf(j) !== i), "nothing is asked twice").toEqual([]);
  if (d.file) expect(asked).toEqual(["twin"]);
  await page.click('#wiz-body [data-fork="next"]');
  await page.click("#ships [data-setup=hand]"); await page.click('#ships-list [data-ship-pick="ship-aegis-gladius"]'); await page.click("#ships [data-ships=next]");
  await expect(page.locator("#wiz-title")).toHaveText("You're Set");
  await expect(page.locator("#wiz-left")).toHaveCount(0);
  await page.locator("#wiz-body .actions .primary").click();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${mode}-${desk.replace(/\W+/g, "-")}.png` });
  // At rest first, then each control alone.
  const all = Object.values(d.jobs), rest = async () => { for (const [slot, a, r] of all) await page.evaluate(([s, a, r]) => window.__fakeGP.set(s, { axes: { [a]: r === -1 ? 0 : r } }), [slot, a, r]); await gp.frames(page, 3); };
  await rest();
  const zero = await values(page);
  expect(Object.keys(zero).sort(), "one widget for each job").toEqual(Object.keys(d.jobs).sort());
  for (const j in zero) expect(zero[j], j + " at rest").toEqual([0]);
  for (const [j, [slot, a, , to]] of Object.entries(d.jobs)) {
    await page.evaluate(([s, a, v]) => window.__fakeGP.set(s, { axes: { [a]: v } }), [slot, a, to]); await gp.frames(page, 3);
    expect(await values(page), `${j} moves its widget only`).toEqual({ ...zero, [j]: [100] });
    await rest();
  }
  // Every bound widget is on screen and none lies over another.
  expect(await page.evaluate(() => { const ws = profile.widgets; return [ws.filter(isUnbound).length, offscreenWidgets().length, ws.some((a, i) => ws.some((b, k) => k > i && boxesHit(boxOf(a), boxOf(b))))]; })).toEqual([0, 0, false]);
});
