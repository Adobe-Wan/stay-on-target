// A simulated pilot. It reads the binding dialog the way a person would (which widget is being bound, which
// move is asked for) and makes that move on the device its setup says does that job.
//
// This is the "driver": when the binding flow changes its steps or wording but still ends with the same
// bindings, update the reading here. Never change what a spec expects in order to make it pass.
const gp = require("../../fixtures/gamepad");
const { ms, move, hold } = gp;

// Push an axis all the way and let go, as the dialog asks.
// A lever that stays where it is put (a throttle) is moved with "stay": it does not come back.
const throwAxis = (slot, axis, rest, to, stay) => stay ? [...move(slot, 5, ms(400), { [axis]: [rest, to] }), ...hold(slot, 6 + ms(400), ms(200), { [axis]: to })] : [
  ...move(slot, 5, ms(250), { [axis]: [rest, to] }),
  ...hold(slot, 6 + ms(250), ms(200), { [axis]: to }),
  ...move(slot, 7 + ms(450), ms(200), { [axis]: [to, rest] })];

// What the binding dialog shows right now.
const read = page => page.evaluate(() => {
  const body = document.querySelector("#wiz-body"), dlg = document.querySelector("#wizard");
  const open = !!(body && body.offsetParent !== null && (!dlg || dlg.classList.contains("open") || dlg.open));
  if (!open) return { open: false };
  const txt = s => { const e = document.querySelector(s); return e ? e.innerText.trim() : ""; };
  const buttons = [...body.querySelectorAll("button")].filter(b => b.offsetParent !== null).map(b => ({ text: b.innerText.trim().split("\n")[0], disabled: b.disabled }));
  const jobs = [...body.querySelectorAll("[data-job]")].filter(b => b.offsetParent !== null).map(b => b.innerText.trim().split("\n")[0]);
  return { open, title: txt("#wiz-title"), kicker: txt("#wiz-body .kicker"), text: body.innerText, buttons, jobs };
});
const click = (page, name) => page.locator("#wiz-body button", { hasText: name }).first().click();
const has = (s, name) => s.buttons.some(b => b.text.includes(name) && !b.disabled);

// Which part of a widget a prompt is about.
function part(type, title) {
  const t = title.toLowerCase();
  if (type === "pedals") return /left toe/.test(t) ? "bl" : /right toe/.test(t) ? "br" : "r";
  if (type === "stick") return /\b(right|left)\b/.test(t) ? "x" : "y";
  return "a";
}

// Answer every prompt until the dialog closes.
//   setup: { "<widget name>" | "*": { type, x|y|a|r|bl|br: [slot, axis, rest, to, "stay"?] }, pedalsJob: "<text of the answer>" }
//   "*" answers for a device added by hand, which has no name until the last step.
//   A part the setup leaves out is skipped ("Skip, I Don't Have This" / "Skip for Now").
// Returns the prompts it saw, so a spec can check the wording too.
async function bind(page, setup, { type = null, max = 60 } = {}) {
  const seen = []; let last = "", same = 0;
  for (let i = 0; i < max; i++) {
    await gp.frames(page, 4);
    const s = await read(page);
    if (!s.open) {
      // Setup's third screen, Pick Your Ship (2026-12-24): Arrange My Own leaves the widgets where setup put them.
      const own = page.locator("#ships.open button", { hasText: "Arrange My Own" });
      if (await own.count() && await own.first().isVisible()) { seen.push({ kicker: "", title: await page.locator("#ships-title").innerText(), text: "" }); await own.first().click(); continue; }
      return seen;
    }
    const key = s.kicker + "|" + s.title;
    same = key === last ? same + 1 : 0; last = key;
    if (same >= 3) throw new Error(`binding is stuck at "${s.title}" (${s.kicker}). Prompts so far:\n` + seen.map(p => " - " + p.title).join("\n"));
    seen.push({ kicker: s.kicker, title: s.title, text: s.text });

    // Dialogs that are not a "make this move" prompt.
    if (/^found:/i.test(s.title)) {                               // a clean move: it goes on by itself (AdobeWan's yes, 2026-12-24)
      await page.waitForFunction(k => { const t = document.querySelector("#wiz-title"); return !t || !document.querySelector("#wizard.open") || t.innerText.trim() !== k; }, s.title, { timeout: 8000 });
      same = -1; continue;
    }
    if (/^you're set/i.test(s.title)) { await click(page, "Edit My Layout"); continue; }
    if (/is this the right/i.test(s.title)) {                     // a check of what was found: accept it
      await page.waitForFunction(() => { const b = [...document.querySelectorAll("#wiz-body button")].find(b => /Use This/.test(b.innerText)); return b && !b.disabled; }, null, { timeout: 5000 });
      await click(page, "Use This"); same = -1; continue;
    }
    // Setup goes on with Next from Check Your Controls. Before 2026-12-24 it then asked how to lay the widgets out (Look and Feel):
    // Arrange My Own leaves them where setup put them, which is what Done did before (2026-12-20).
    if (/check your (bindings|controls)/i.test(s.title)) { await click(page, has(s, "Next") ? "Next" : "Done"); continue; }
    if (/how should your overlay look/i.test(s.title)) { await page.locator("#wiz-body [data-look=own]").click(); continue; }
    if (s.jobs.length) {                                        // "what do your pedals do?": answer, or take the last (neutral) choice
      const want = s.jobs.find(j => setup.pedalsJob && j.includes(setup.pedalsJob)) || s.jobs[s.jobs.length - 1];
      await page.locator("#wiz-body [data-job]", { hasText: want }).first().click(); continue;
    }
    if (has(s, "Add to Overlay")) { await click(page, "Add to Overlay"); continue; }      // the naming step
    if (has(s, "Done") && !/move|push|press|twist|pull|turn/i.test(s.title)) { await click(page, "Done"); continue; }

    // A move prompt. "Bind Inputs · 2 of 5 · Roll" names the widget; a hand-added device has no name yet.
    const name = (s.kicker.split("·")[2] || "").trim().toLowerCase();
    const entry = Object.entries(setup).find(([k]) => k.toLowerCase() === name);
    const spec = entry ? entry[1] : setup["*"];
    if (!spec) { await click(page, "Skip for Now"); continue; }
    const p = part(spec.type || type, s.title), m = spec[p];
    if (!m) { await click(page, has(s, "Skip, I Don't Have This") ? "Skip, I Don't Have This" : "Skip for Now"); continue; }
    await gp.play(page, throwAxis(...m), 30);
  }
  throw new Error("binding never finished. Prompts:\n" + seen.map(p => " - " + p.title).join("\n"));
}

module.exports = { bind, read, click, throwAxis };
