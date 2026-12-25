// Shared test fixture for StayOnTarget.html.
//
// `test` is Playwright's test with an `app` fixture. Every page gets:
//   - the fake Gamepad API (fixtures/fake-gamepad.js), driven per animation frame,
//   - a network guard: every request that is not file:, data: or blob: and reaches the network layer is recorded in
//     app.external and aborted; app.seen also lists remote loads the page attempted that were stopped earlier
//     (for example by the page's CSP),
//   - page errors recorded in app.errors, console errors (other than file:// 404s) in app.consoleErrors.
// After each test the fixture fails the test if the page threw or tried to reach the network,
// unless the test opted out with app.allowErrors() / app.allowNetwork().
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");
const base = require("@playwright/test");
const { expect } = base;
const { frames, play } = require("./gamepad");

const APP_PATH = process.env.APP ? path.resolve(process.env.APP) : path.resolve(__dirname, "..", "..", "StayOnTarget.html");
const APP_URL = pathToFileURL(APP_PATH).href;
const FAKE_GAMEPAD = path.join(__dirname, "fake-gamepad.js");
const STORE_KEY = "joi.profile";
// The app's version, so tests open as a pilot who has used this copy before (no "Your Layout Came Along" notice).
// A test about that notice seeds its own "joi.seenBuild".
const APP_VERSION = (fs.readFileSync(APP_PATH, "utf8").match(/const JOI_VERSION = "([^"]+)"/) || [])[1] || "";
// The page's build id: the same FNV-1a over its inline scripts up to the one that computes it, joined, that the page computes for itself (JOI_BUILD).
const APP_BUILD = (() => {
  const html = fs.readFileSync(APP_PATH, "utf8").replace(/\r\n?/g, "\n"), ss = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]),
    t = ss.slice(0, ss.findIndex(x => x.includes("const JOI_BUILD")) + 1).join("\n");
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, "0").slice(0, 6);
})();
const LOCAL = /^(file|data|blob|about):/;

const test = base.test.extend({
  app: async ({ page, context }, use) => {
    const errors = [], external = [], seen = [], consoleErrors = [];
    let checkErrors = true, checkNetwork = true;
    page.on("pageerror", e => errors.push(String(e && e.stack || e)));
    // A missing profile.js or sample image is a normal file:// 404; anything else logged as an error is kept.
    page.on("console", m => { if (m.type() === "error" && !/ERR_FILE_NOT_FOUND|Failed to load resource/.test(m.text())) consoleErrors.push(m.text()); });
    page.on("request", r => { if (!LOCAL.test(r.url())) seen.push(r.url()); });
    await context.route(u => !LOCAL.test(u.href), r => { external.push(r.request().url()); return r.abort(); });
    await page.addInitScript({ path: FAKE_GAMEPAD });

    const app = {
      page, errors, external, seen, consoleErrors, url: APP_URL, path: APP_PATH,
      allowErrors() { checkErrors = false; },
      allowNetwork() { checkNetwork = false; },
      // Seed devices and storage, then load the page. Storage is seeded once per test (not on reloads), so a
      // reload sees whatever the app itself stored.
      //   devices: fake-gamepad specs plugged before the page loads
      //   profile: object or string written to localStorage["joi.profile"]
      //   storage: extra localStorage keys
      //   confirm: keep Bind's check of what was found (default false: detection tests accept what is found)
      //   tips: mark what the pilot has seen (default true)
      async open({ devices = [], confirm = false, gestureGate = false, maxSlots = 4, query = "", profile = null, storage = {}, tips = true } = {}) {
        // "joi.game": the kind of game is picked already (Space), so a test lands on the hardware step; the game step has its own test.
        const seed = { "joi.seenVersion": APP_VERSION, "joi.seenBuild": APP_BUILD, "joi.game": "space", ...storage };
        if (profile != null) seed[STORE_KEY] = typeof profile === "string" ? profile : JSON.stringify(profile);
        if (tips) seed["joi.tips"] = JSON.stringify({ groups: true, tour: true });
        // The "seeded" mark lives in both storages: sessionStorage normally, and localStorage as a backstop, because
        // on a file:// page Chromium now and then hands a reload a fresh sessionStorage, and re-seeding would throw
        // away what the app had saved (a reload test then sees the seed, not the save). The app never clears the
        // localStorage mark on its own; Reset All removes only its own keys.
        const token = String(Date.now()) + Math.random().toString(36).slice(2);
        await page.addInitScript(([devs, cfg, seed, token, key]) => {
          window.__fakeGP.config(cfg);
          // Bind's check of what was found: the detection tests skip it to time the detector alone;
          // tests of the check itself open with confirm: true.
          if (!cfg.confirm) window.__sotAutoConfirm = true;
          for (const d of devs) window.__fakeGP.plug(d);
          try {
            window.__savedAtStart = localStorage.getItem(key);   // for reload()
            if (sessionStorage.getItem("__seeded") !== token && localStorage.getItem("__seeded") !== token) {
              for (const k in seed) localStorage.setItem(k, seed[k]);
              sessionStorage.setItem("__seeded", token);
              localStorage.setItem("__seeded", token);
            }
          } catch (e) { /* storage disabled */ }
        }, [devices, { gestureGate, maxSlots, confirm }, seed, token, STORE_KEY]);
        await page.goto(APP_URL + query);
        await page.waitForLoadState("load");
        await frames(page, 2);
        return page;
      },
      // Headless Chromium now and then hands a file:// page the storage as it was a moment before the reload (seen on a
      // bare page too), and the app would then save on top of that. So the save is noted before the reload and again
      // before any of the app's code runs in the new page: when the browser lost it in between, it is put back and the
      // page loads again. What the app itself loses is never put back.
      async reload(query = "") {
        const asked = Date.now(), before = await page.evaluate(k => localStorage.getItem(k), STORE_KEY);
        const read = t => { try { return JSON.parse(t) || {}; } catch (e) { return {}; } }, was = read(before);
        // The page that closes may save once more: that save lists the one before it, or is newer.
        const kept = t => t === before || (t !== null && (before === null ? read(t).savedAt > asked : was.revs ? (read(t).revs || []).includes(was.revs[0]) : read(t).savedAt >= (was.savedAt || 0)));
        for (let i = 0; i < 4; i++) {
          await page.goto(APP_URL + query); await page.waitForLoadState("load");
          if (i === 3 || kept(await page.evaluate(() => window.__savedAtStart))) break;
          await page.evaluate(([k, t]) => { clearTimeout(saveTimer); saveTimer = null; if (t === null) localStorage.removeItem(k); else localStorage.setItem(k, t); }, [STORE_KEY, before]);
        }
        await frames(page, 2);
      },
      frames: n => frames(page, n),
      play: (timeline, tail) => play(page, timeline, tail),
      // Import a profile through the real file picker. `file` is a path, or { name, mimeType, buffer }.
      async importFile(file) {
        await page.setInputFiles("#file-in", file);
        await page.waitForTimeout(400);   // the change handler awaits File.text()
      },
      async importJSON(obj, name = "profile.json") {
        return app.importFile({ name, mimeType: "application/json", buffer: Buffer.from(typeof obj === "string" ? obj : JSON.stringify(obj)) });
      },
      // The welcome's "Select the flight inputs that you use": pick inputs and press Set Up These Inputs.
      //   what: a setup by its old name ("hosas" = two joysticks, "hotas" = joystick + throttle, "hosam" = joystick
      //   + mouse, "wasd-mouse" = keyboard + mouse), a cockpit layout's id (its tile is clicked), or
      //   { joystick: 0|1|2, throttle, pedals, keyboard, mouse, controller }.
      async pickInputs(what, { pedals = false } = {}) {
        const named = { hosas: { joystick: 2 }, hotas: { joystick: 1, throttle: true }, hosam: { joystick: 1, mouse: true }, "wasd-mouse": { keyboard: true, mouse: true } };
        // AdobeWan's cockpit layouts left the home screen (2026-12-17): build one as its tile did.
        if (typeof what === "string" && !named[what]) return page.evaluate(id => { welcomeBack = null; closeWelcome(); addPreset(id); }, what);
        if (await page.locator("#welcome-hand-go").isVisible()) await page.click("#welcome-hand-go");   // Set Up by Hand
        const sel = { ...(typeof what === "string" ? named[what] : what) }; if (pedals) sel.pedals = true;
        if (sel.joystick) await page.click(`#welcome-presets [data-sticks="${sel.joystick}"]`);
        for (const k of ["throttle", "pedals", "keyboard", "mouse", "controller"]) if (sel[k]) await page.click(`#welcome-presets [data-input="${k}"]`);
        await page.click("#welcome-go");
      },
      toast: () => page.evaluate(() => document.querySelector("#toast").textContent),
      storedProfile: () => page.evaluate(k => { const s = localStorage.getItem(k); return s && JSON.parse(s); }, STORE_KEY),
      // Wait until the debounced save (150 ms) has reached localStorage, however slow the machine is.
      async flushSave() { await page.waitForTimeout(250); await page.waitForFunction(() => !saveTimer, null, { polling: 50 }); },
      profile: () => page.evaluate(() => JSON.parse(JSON.stringify(profile))),
      // What the page shows: each widget's box in layout pixels, read from the app's own geometry.
      boxes: () => page.evaluate(() => profile.widgets.map(w => ({ id: w.id, type: w.type, ...boxOf(w) }))),
      // Frames the page has drawn so far (the fake Gamepad API counts requestAnimationFrame ticks).
      frameCount: () => page.evaluate(() => window.__fakeGP.frame),
      // The overlay's loop is alive: when a device moves, the page keeps reading it. The loop may sleep while
      // nothing changes, so this plugs a device bound to the first input widget (or a spare one) and moves it.
      // A layout with only labels has nothing to read, so there is nothing to check.
      async assertLive() {
        const target = await page.evaluate(() => { const w = profile.widgets.find(o => o.type !== "label"); return w ? (typeof w.match === "string" && w.match) || "Spare (Vendor: 0fff Product: 0001)" : null; });
        if (!target) return;
        const before = await page.evaluate(id => {
          const slot = window.__fakeGP.plug({ id, axes: Array(10).fill(0), buttons: 32 });
          let t = 0; window.__liveT = setInterval(() => { t++; window.__fakeGP.set(slot, { axes: { 0: Math.sin(t / 3), 1: Math.cos(t / 3) }, buttons: { 0: t % 2 === 0 } }); }, 30);
          return window.__fakeGP.polls;
        }, target);
        await expect.poll(() => page.evaluate(() => window.__fakeGP.polls), { message: "overlay keeps reading input", timeout: 30_000 }).toBeGreaterThan(before + 5);
        await page.evaluate(() => clearInterval(window.__liveT));
      }
    };

    await use(app);

    if (checkErrors) expect(errors, "page errors").toEqual([]);
    if (checkNetwork) expect(external, "requests that left the machine").toEqual([]);
  }
});

const readFixture = (...p) => fs.readFileSync(path.join(__dirname, ...p), "utf8");
const fixturePath = (...p) => path.join(__dirname, ...p);

module.exports = { test, expect, APP_BUILD, APP_PATH, APP_URL, STORE_KEY, frames, play, readFixture, fixturePath };
