// Shared fixture for the must-not-break ("golden") tests. See ../README.md.
//
// These tests act as a pilot would: they click what is on screen, move simulated devices and read what the
// overlay shows. They avoid the app's internals, apart from the saved profile (the file a pilot exports, which
// every version must keep reading).
//
// The same specs run against two builds:
//   - the build in this checkout (StayOnTarget.html), the default;
//   - a released build, to prove a test describes behavior that really shipped:
//       GOLDEN_APP=/path/to/JOI.html npx playwright test tests/golden
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");
const base = require("@playwright/test");
const { expect } = base;
const gp = require("../../fixtures/gamepad");
const { markStorage, openReal, firstOpen } = require("../../fixtures/storage");
const KNOWN = require("../known-regressions");

const ROOT = path.resolve(__dirname, "..", "..", "..");
const APP_PATH = process.env.GOLDEN_APP ? path.resolve(process.env.GOLDEN_APP)
  : [path.join(ROOT, "StayOnTarget.html"), path.join(ROOT, "JOI.html")].find(p => fs.existsSync(p));
const APP_URL = pathToFileURL(APP_PATH).href;
const SOURCE = fs.readFileSync(APP_PATH, "utf8");
// A released build is being checked when GOLDEN_APP is set. The known-regressions list is about the build in
// this checkout only, so it is ignored then: on the release every golden test must simply pass.
const BASELINE = !!process.env.GOLDEN_APP;
const FAKE_GAMEPAD = path.join(__dirname, "..", "..", "fixtures", "fake-gamepad.js");
const STORE_KEY = "joi.profile";
const LOCAL = /^(file|data|blob|about):/;

const test = base.test.extend({
  g: async ({ page, context }, use, testInfo) => {
    // A test listed in known-regressions.js is expected to fail on this checkout. When someone fixes the app the
    // test passes, Playwright reports "expected to fail, but passed", and the line must be deleted from the list.
    const known = !BASELINE && KNOWN[testInfo.title];
    if (known) { testInfo.annotations.push({ type: "known regression", description: known }); testInfo.fail(true, "Known regression " + known + " (docs/regression-report.md)"); }

    const errors = [], external = [];
    page.on("pageerror", e => errors.push(String(e && e.stack || e)));
    await context.route(u => !LOCAL.test(u.href), r => { external.push(r.request().url()); return r.abort(); });
    await markStorage(page);
    await page.addInitScript({ path: FAKE_GAMEPAD });

    const g = {
      page, errors, external, baseline: BASELINE, appPath: APP_PATH,
      // Open the page.
      //   devices: simulated devices plugged in before the page loads
      //   profile: a saved profile already in the browser's storage (a returning pilot); none = first run
      //   edit:    open the editor (?edit), as the README tells a pilot to do in a browser
      //   obs:     look like an OBS Browser source (?transparent)
      async open({ devices = [], profile = null, edit = true, obs = false, storage = {} } = {}) {
        const seed = { ...storage };
        if (profile != null) seed[STORE_KEY] = typeof profile === "string" ? profile : JSON.stringify(profile);
        const token = String(Date.now()) + Math.random().toString(36).slice(2);
        await page.addInitScript(([devs, seed, token]) => {
          for (const d of devs) window.__fakeGP.plug(d);
          try {
            if (localStorage.getItem("__seeded") !== token) {
              for (const k in seed) localStorage.setItem(k, seed[k]);
              localStorage.setItem("__seeded", token);
            }
          } catch (e) { /* storage disabled */ }
        }, [devices, seed, token]);
        g.query = "?" + [edit && "edit", obs && "transparent"].filter(Boolean).join("&");
        await firstOpen(page, APP_URL + g.query);
        await gp.frames(page, 3);
        return page;
      },
      // Close and reopen the page, as OBS does when a source is refreshed or the PC restarts.
      async reopen(opts = {}) {
        const q = "?" + [(opts.edit ?? /edit/.test(g.query)) && "edit", (opts.obs ?? /transparent/.test(g.query)) && "transparent"].filter(Boolean).join("&");
        await page.waitForTimeout(400);   // let the debounced save land first
        await openReal(page, APP_URL + q); await gp.frames(page, 3);
      },
      // Become a pilot on a fresh browser: the next time the page opens, nothing is saved.
      async forgetEverything() {
        await page.addInitScript(() => { try { if (!localStorage.getItem("__wiped")) { const own = ["__real", "__seeded"].map(k => [k, localStorage.getItem(k)]); localStorage.clear(); for (const [k, v] of [...own, ["__wiped", "1"]]) if (v !== null) localStorage.setItem(k, v); } } catch (e) { /* storage disabled */ } });
      },
      frames: n => gp.frames(page, n),
      play: (timeline, tail) => gp.play(page, timeline, tail),
      // Set a simulated device's axes or buttons right now and let the page draw.
      async set(slot, state, wait = 6) { await page.evaluate(([s, st]) => window.__fakeGP.set(s, st), [slot, state]); await gp.frames(page, wait); },
      // The profile as the browser stored it (what a reload or OBS restart will read back).
      stored: () => page.evaluate(k => { const s = localStorage.getItem(k); return s && JSON.parse(s); }, STORE_KEY),
      // The widgets of the profile on screen: only fields that are part of the saved file format.
      widgets: () => page.evaluate(() => JSON.parse(JSON.stringify(profile.widgets))),
      // What a viewer sees for the widget with this name: the percentages it shows, its box on the page, and
      // whether it is lit (buttons and keys).
      async see(label) {
        // Since the tight formation (AdobeWan 2026-12-16, kept "as is" 2026-12-17) a default widget hides its values
        // and one click on Values shows them. Reading a percentage means looking at a widget with Values on, so the
        // driver turns them on first, as the pilot would. A build with no such switch is left as it is.
        const turnedOn = await page.evaluate(label => {
          const w = profile.widgets.find(o => o.label === label);
          if (!w || w.showValues !== false) return false;
          w.showValues = true; rebuildAll(); return true;
        }, label);
        if (turnedOn) await gp.frames(page, 3);
        const out = await page.evaluate(label => {
          const w = profile.widgets.find(o => o.label === label);
          if (!w || !runtime[w.id]) return null;
          const el = runtime[w.id].root, r = el.getBoundingClientRect();
          return { text: el.innerText, lit: el.classList.contains("on"), box: { x: r.x, y: r.y, w: r.width, h: r.height },
            visible: r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden" };
        }, label);
        if (!out) throw new Error(`no widget named "${label}" on screen`);
        out.percents = (out.text.match(/-?\d+(?=\s*%)/g) || []).map(Number);
        return out;
      },
      labels: () => page.evaluate(() => profile.widgets.map(w => w.label)),
      // Things a newer build may put in front of the pilot that are not part of the behavior under test: the
      // "Your Layout Came Along" notice (keep the layout) and the editor tour (skip it). A build without them
      // has nothing to dismiss.
      async settle() {
        for (const b of [page.getByRole("button", { name: "Keep My Layout" }), page.locator("#tour button", { hasText: "Skip" })])
          if (await b.count() && await b.first().isVisible()) { await b.first().click(); await gp.frames(page, 2); }
      },
      // First run: leave the welcome without picking a setup.
      async explore() { await page.locator("#welcome button", { hasText: "Explore on My Own" }).click(); await g.settle(); },
      // Since 2026-12-24 (AdobeWan's yes to the four screens) the kind of game and the inputs are behind Set Up by Hand.
      async byHand() {
        const b = page.locator("#welcome button", { hasText: "Set Up by Hand" });
        if (await b.count() && await b.first().isVisible()) { await b.first().click(); await gp.frames(page, 2); }
      },
      // First run: pick a setup tile by the name on it.
      // A build that asks "What kind of game are you showing?" first gets the answer "Space Sim".
      async pickGame() {
        await g.byHand();
        const t = page.locator("#welcome-games button", { hasText: "Space Sim" });
        if (await t.count() && await t.first().isVisible()) { await t.first().click(); await gp.frames(page, 2); }
      },
      // Since Beta4 (AdobeWan, 2026-12-15) the welcome asks "Select the flight inputs that you use" instead of naming
      // setups: the pilot picks the inputs that make up the named setup and presses Set Up These Inputs.
      // A build that still has a tile with the setup's name gets that tile clicked.
      async pickSetup(name) {
        await g.pickGame();
        const inputs = { "HOSAS": ["2"], "HOTAS": ["1", "throttle"], "HOSAM": ["1", "mouse"], "WASD + Mouse": ["keyboard", "mouse"] }[name];
        if (inputs && await page.locator("#welcome-go").count()) {
          for (const k of inputs) await page.click(/^\d$/.test(k) ? `#welcome-presets [data-sticks="${k}"]` : `#welcome-presets [data-input="${k}"]`);
          return page.click("#welcome-go");
        }
        const tiles = page.locator("#welcome-presets button, #welcome-templates button", { hasText: name });
        await (await tiles.count() ? tiles : page.locator("#welcome button", { hasText: name })).first().click();
      },
      // Click a widget on the stage to select it.
      async select(label) { const { box } = await g.see(label); await page.mouse.click(box.x + box.w / 2, box.y + box.h / 2); await gp.frames(page, 2); },
      // Drag a widget by its middle, as a pilot does with the mouse.
      async drag(label, dx, dy) {
        const { box } = await g.see(label), x = box.x + box.w / 2, y = box.y + box.h / 2;
        await page.mouse.move(x, y); await page.mouse.down();
        for (let i = 1; i <= 8; i++) await page.mouse.move(x + dx * i / 8, y + dy * i / 8);
        await page.mouse.up(); await gp.frames(page, 3);
      },
      // Single-key and Ctrl shortcuts act when no field has the focus.
      async key(k) { await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.keyboard.press(k); await gp.frames(page, 3); },
      // The toolbar's + Add, then a type tile ("Stick", "Pedals", "Button/Key", "Throttle", "Single Axis").
      async add(type) {
        await g.settle();
        await page.locator("#toolbar button", { hasText: "+ Add" }).click();
        await page.locator("#wiz-body button", { hasText: type }).first().click();
        await gp.frames(page, 3);
      }
    };
    await use(g);
    expect(errors, "the page threw an error").toEqual([]);
    expect(external, "the page tried to reach the network").toEqual([]);
  }
});

module.exports = { test, expect, gp, APP_PATH, APP_URL, SOURCE, BASELINE, STORE_KEY };
