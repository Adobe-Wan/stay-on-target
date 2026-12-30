// One way in for everything: no two controls that show at the same time may open the same thing.
//
// AdobeWan found three capture buttons that all opened the same OBS window. This test clicks every visible control
// in each editor view, on a fresh page each time, and records what it opened: a dialog, menu, window or tour, a panel
// page, a file picker or a web page. Two controls in one view that open the same thing fail the test, with both names.
// Keyboard shortcuts aren't controls on screen, so they may repeat a button (C is Capture Cockpit's own key).
// The right-click menu is treated like the keyboard (AdobeWan's yes, 2026-12-16): it shows only on right-click, and
// every item repeats a control or a key the editor already has. The last test here holds it to that.
// A pair that must stay goes in ALLOWED with the reason; there are none today.
const { test: base, expect, APP_BUILD, APP_PATH } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

// Each view is scanned once per worker and kept: the view's own test and its dialog test read the same scan, and
// the two editor views every dialog is compared with are scanned once, not once for each dialog. (Before, the same
// views were clicked through up to seven times a run, which was most of the suite's time.)
// One worker runs this file's tests in order, so each view is scanned once in all. Tests still pass or fail on their
// own: one failure doesn't skip the rest.
base.describe.configure({ mode: "default" });
const test = base.extend({
  scan: [async ({ browser }, use) => {
    const memo = new Map();
    await use(name => { if (!memo.has(name)) memo.set(name, collect({ path: APP_PATH }, browser, VIEWS[name])); return memo.get(name); });
  }, { scope: "worker" }]
});

const ALLOWED = [];   // [viewName, controlA, controlB, reason]
// A dialog button that may repeat an editor button, with the reason. [dialog view, dialog button, reason]
const ALLOWED_DIALOG = [
  ["Welcome open", "Import a Profile", "the welcome covers the editor on a first visit, so its way out to a saved profile is the only one in reach; open question for AdobeWan (PR 50)"],
  ["Welcome open", "Add Devices One by One", "the same: the welcome's way out to + Add; open question for AdobeWan (PR 50)"]
];

const VID = h.DEV.virpil().id;
const stick = (o = {}) => ({ id: "s1", type: "stick", x: 400, y: 300, label: "Stick", match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {}, ...o });
const withWidgets = () => ({ ver: 3, savedAt: 1, settings: { background: "solid", bgColor: "#24303c" },
  widgets: [stick(), stick({ id: "s2", x: 800, label: "Unbound", match: undefined, axes: {} })] });

const toShip = async p => { await p.evaluate(() => { closeWelcome(); addPreset("hotas"); }); for (let i = 0; i < 4; i++) await h.clickAction(p, "Skip for Now"); await h.clickAction(p, "Next"); };

// Each view: how to reach it on a fresh page, and where its controls are.
const VIEWS = {
  "Setup panel, nothing on screen": { open: app => app.open({ query: "?edit" }), then: p => p.evaluate(() => closeWelcome()) },
  "Home panel with widgets": { open: app => app.open({ profile: withWidgets(), devices: [h.DEV.virpil()], query: "?edit" }) },
  "Background menu open": { open: app => app.open({ profile: withWidgets(), devices: [h.DEV.virpil()], query: "?edit" }), then: p => p.click("#bg-menu-btn") },
  "Widget selected": { open: app => app.open({ profile: withWidgets(), devices: [h.DEV.virpil()], query: "?edit" }), then: p => p.evaluate(() => setSelection(["s1"])) },
  "Group tab, with a background and Auto Layout": { open: app => app.open({ profile: withWidgets(), devices: [h.DEV.virpil()], query: "?edit" }), then: p => p.evaluate(() => { setSelection(["s1", "s2"]); groupSelected(); profile.settings.groupStyles = { [profile.widgets[0].group]: { on: true, auto: { dir: "row", gap: 8, align: "c" } } }; drawGroups(); panelTab = "group"; renderPanel(); }) },
  "Hull and Shield selected": { open: app => app.open({ profile: withWidgets(), devices: [h.DEV.virpil()], query: "?edit" }), then: p => p.evaluate(() => { profile.settings.hullShield = true; hullMessage({ shield: 0.6, health: 0.8 }); setSelection(["@hull"]); }) },
  "Shield picked in the pair": { open: app => app.open({ profile: withWidgets(), devices: [h.DEV.virpil()], query: "?edit" }), then: p => p.evaluate(() => { profile.settings.hullShield = true; hullMessage({ shield: 0.6, health: 0.8 }); setSelection(["@hull.shield"]); }) },
  "Hull and Shield separated": { open: app => app.open({ profile: withWidgets(), devices: [h.DEV.virpil()], query: "?edit" }), then: p => p.evaluate(() => { profile.settings.hullShield = true; hullMessage({ shield: 0.6, health: 0.8 }); hullSeparate(true); setSelection(["@hull.hull"]); }) },
  "Settings panel": { open: app => app.open({ profile: withWidgets(), devices: [h.DEV.virpil()], query: "?edit" }), then: p => p.click('#toolbar [data-act="settings"]') },
  "Profiles panel": { open: app => app.open({ profile: withWidgets(), devices: [h.DEV.virpil()], query: "?edit" }), then: p => p.click("#profile-btn") },
  // The dialogs a pilot meets on the way in (Fable review of PR 50, 2026-12-17): each one's buttons, together with
  // whatever stays clickable behind it.
  "Welcome open": { open: app => app.open({ query: "?edit" }), dialog: "#welcome" },
  // Setup's last two screens (2026-12-24), as a pilot with sticks set up by hand meets them.
  "Setup: Pick Your Ship": { open: app => app.open({ query: "?edit", devices: [h.DEV.virpil()] }), then: p => toShip(p), dialog: "#ships" },
  "Setup: You're Set": { open: app => app.open({ query: "?edit", devices: [h.DEV.virpil()] }), then: async p => { await toShip(p); await p.click("#ships [data-setup=own]"); }, dialog: "#wizard" },
  "Help open": { open: app => app.open({ profile: withWidgets(), devices: [h.DEV.virpil()], query: "?edit" }), then: p => p.click('#toolbar [data-act="help"]'), dialog: "#help" },
  "Capture dialog open": { open: app => app.open({ profile: withWidgets(), devices: [h.DEV.virpil()], query: "?edit" }), then: p => p.click("#capture-btn"), dialog: "#obs-dlg" },
  // The two windows the ship looks build added (Fable review of PR 52, 2026-12-17): the Ships window (one list of
  // ships, also what Choose Ship opens) and the floating Theme window, whose buttons sit beside the panel's.
  "Ships window open": { open: app => app.open({ profile: withWidgets(), devices: [h.DEV.virpil()], query: "?edit" }), then: p => p.click("#ships-btn"), dialog: "#ships" },
  "Ship layout with Display Style": { open: app => app.open({ profile: withWidgets(), devices: [h.DEV.virpil()], query: "?edit" }), then: p => p.evaluate(() => { addPreset("ship-aegis-gladius"); closeWizard(); setSelection([]); }) },
  "Theme window open": { open: app => app.open({ profile: withWidgets(), devices: [h.DEV.virpil()], query: "?edit" }), then: p => p.click("#theme-btn"), dialog: "#theme-win" }
};
// Layers rows count as controls: each selects its own widget, and no button elsewhere may do the same. The stage
// card on an empty editor and the dialogs' buttons count too (each shows only in the views where it is visible).
const CONTROLS = "#toolbar button, #panel button, #bg-menu button, #fab-menu button, #layers [role=option], #layers button, #empty-edit button, #welcome button, #help button, #obs-dlg button, #ships button, #theme-win button, #wizard button";

// Clicks run this many at a time, each on its own page. A slow or busy machine only makes each one wait longer:
// every wait below also waits for the page to finish its work and paint twice (settled), so nothing is read early.
const POOL = Number(process.env.NODUP_POOL) || 3;
const settled = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0)))));

async function reach(app, page, view) {
  await view.open(app);
  if (view.then) await view.then(page);
  await page.waitForTimeout(150);
  await settled(page);
  // Probes: file pickers and web pages opened, the toast cleared.
  await page.evaluate(() => {
    window.__opened = [];
    const click = HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click = function () { if (this.type === "file") { window.__opened.push("file picker #" + this.id); return; } return click.call(this); };
    window.open = u => { window.__opened.push("web page " + String(u).split("?")[0]); return null; };
  });
}
// What is open now, outside the side panel's own fold-outs.
const state = page => page.evaluate(() => ({
  open: [...document.querySelectorAll(".open[id]")].filter(e => !e.closest("#panel")).map(e => e.id === "confirm" ? "confirm: " + e.querySelector("#confirm-title").textContent : e.id).sort(),   // one box asks every question: which one is what counts
  panel: typeof panelMode === "string" ? panelMode : "", profile: typeof activeLayout === "function" ? activeLayout().id : "", sel: [...selected].sort().join(",") + (typeof hullSplit === "function" && hullSplit() ? ", in two layers" : ""),
  zone: document.body.classList.contains("zone-draw"), wiz: typeof wiz !== "undefined" && wiz ? [wiz.kind, wiz.stage, wiz.remap ? "rebinding " + wiz.remap : "", wiz.queue ? "bind all" : ""].filter(Boolean).join(" ") : ""
}));
const visibleControls = page => page.evaluate(sel => [...document.querySelectorAll(sel)].map((b, i) => {
  const r = b.getBoundingClientRect(), cs = getComputedStyle(b);
  const name = (b.getAttribute("aria-label") || b.textContent || b.title || "").replace(/\s+/g, " ").trim();
  const shown = r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && !b.disabled && !b.closest("[hidden], [inert]");
  return { i, name, shown, covered: shown && !reachable(b),
    inside: Object.fromEntries(["#welcome", "#help", "#obs-dlg", "#ships", "#theme-win", "#wizard"].map(d => [d, !!b.closest(d)])) };
  // Whether a click can land on it: the same hit test Playwright makes before it clicks, tried at the same scroll
  // positions it tries. A button behind an open dialog fails it, and Playwright would only wait out its timeout there.
  function reachable(el) {
    for (const block of ["center", "end", "start", "nearest"]) {
      el.scrollIntoView({ block, inline: "nearest" });
      const q = el.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2;
      const hit = x >= 0 && y >= 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null;
      if (hit && (hit === el || el.contains(hit))) return true;
    }
    return false;
  }
}).filter(c => c.shown), CONTROLS);

// Clicks each visible control of a view, each on a fresh page, and records what each one opened. Returns
// opens(within): a Map from "what opened" to the names of the controls that opened it (only controls inside the
// dialog `within`, when given), and count(within), how many visible controls there were.
// A control that a click can't reach (covered by an open dialog) is listed in `covered` and not clicked: a click
// there opens nothing, so it can't be a second way in.
async function collect(app, browser, view) {
  const ctx0 = await browser.newContext({ viewport: { width: 1600, height: 900 } }), page = await ctx0.newPage();
  const app0 = { ...app, page, open: o => openOn(app, page, o) };
  await reach(app0, page, { ...view, open: () => view.open(app0) });
  const controls = await visibleControls(page);
  await ctx0.close();
  const keys = new Array(controls.length).fill("");
  // A few clicks run side by side, each on its own page (most of a click is waiting for the page to settle).
  const queue = controls.map((c, n) => n).filter(n => !controls[n].covered);
  const clicker = async () => { for (let n; (n = queue.shift()) !== undefined;) keys[n] = await clickOne(controls[n]); };
  await Promise.all(Array.from({ length: POOL }, clicker));
  const results = controls.map((c, n) => ({ c, key: keys[n] })).filter(r => r.key);
  async function clickOne(c) {
    // A fresh page in a fresh context for each click, so nothing one control did carries into the next.
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    const p2 = await ctx.newPage();
    const app2 = { ...app, page: p2, open: o => openOn(app, p2, o) };
    try {
      await reach(app2, p2, { ...view, open: () => view.open(app2) });
      const before = await state(p2);
      const target = p2.locator(CONTROLS).nth(c.i);
      if (!(await target.isVisible())) return "";
      await target.click({ timeout: 2000 }).catch(() => {});
      await p2.waitForTimeout(250);
      await settled(p2);
      const after = await state(p2), extra = await p2.evaluate(() => window.__opened || []);
      const what = [
        ...after.open.filter(id => !before.open.includes(id)).map(id => "#" + id),
        ...(after.panel !== before.panel || after.sel !== before.sel ? [`panel ${after.panel}${after.sel ? " [" + after.sel + "]" : ""}`] : []),
        ...(after.profile !== before.profile ? ["new profile " + (await p2.evaluate(() => activeLayout().preset || activeLayout().name))] : []),
        ...(after.zone && !before.zone ? ["zone drawing"] : []), ...(after.wiz && !before.wiz ? ["wizard: " + after.wiz] : []), ...extra
      ];
      // Opening the side panel's own home page from another page is "back", not a second way in.
      return what.filter(w => !/^panel home$/.test(w)).sort().join(" + ");
    } finally { await ctx.close(); }
  }
  const pick = within => c => !within || c.inside[within];
  return {
    count: within => controls.filter(pick(within)).length,
    covered: controls.filter(c => c.covered).map(c => c.name),
    opens: within => {
      const opens = new Map();   // what it opened -> control names
      for (const { c, key } of results.filter(r => pick(within)(r.c))) { if (!opens.has(key)) opens.set(key, []); opens.get(key).push(c.name); }
      return opens;
    }
  };
}

for (const viewName of Object.keys(VIEWS)) {
  test(`no duplicate controls: ${viewName}`, async ({ scan }) => {
    test.setTimeout(300_000);
    const s = await scan(viewName), opens = s.opens(), count = s.count();
    expect(count).toBeGreaterThan(2);
    const dups = [...opens].filter(([, names]) => names.length > 1)
      .filter(([, names]) => !ALLOWED.some(([v, a, b]) => v === viewName && names.includes(a) && names.includes(b)));
    console.log(`${viewName}:\n` + [...opens].map(([k, n]) => `  ${k} <- ${n.join(" | ")}`).join("\n") + (s.covered.length ? `\n  (behind the dialog, not clickable: ${s.covered.length})` : ""));
    expect(dups.map(([k, n]) => `${n.join(" and ")} all open ${k}`)).toEqual([]);
  });
}

// A dialog is no way round the one-way-in rule: none of its buttons may open what a toolbar or panel button opens.
// (Help's New From Template did: a third way to the welcome, beside the panel's own button and the stage card's.)
for (const [viewName, view] of Object.entries(VIEWS).filter(([, v]) => v.dialog)) {
  test(`${viewName}: no button in it repeats a toolbar or panel button`, async ({ scan }) => {
    test.setTimeout(300_000);
    const editor = { opens: (await scan("Home panel with widgets")).opens() };
    const empty = { opens: (await scan("Setup panel, nothing on screen")).opens() };
    const s = await scan(viewName), inside = { opens: s.opens(view.dialog), count: s.count(view.dialog) };
    expect(inside.count, "the dialog is open and has buttons").toBeGreaterThan(0);
    const repeats = [];
    for (const [k, names] of inside.opens) for (const other of [editor.opens, empty.opens])
      if (other.has(k) && !names.every(n => ALLOWED_DIALOG.some(([v, b]) => v === viewName && b === n))) repeats.push(`${names.join(" and ")} open ${k}, as ${other.get(k).join(" and ")} already does`);
    expect([...new Set(repeats)]).toEqual([]);
  });
}

// Ships are listed in one place (AdobeWan, 2026-12-17): the Ships window. The welcome (Profile > New From Template)
// names it and lists none, and no other view or dialog has a ship tile.
test("ship layouts are listed only in the Ships window", async ({ app, page }) => {
  await app.open({ query: "?edit" });
  await expect(page.locator("#welcome")).toHaveClass(/open/);
  const tiles = () => page.evaluate(() => [...document.querySelectorAll("button")].filter(b => Object.values(b.dataset).some(v => /^ship-/.test(v)) && !b.closest("#ships")).map(b => b.closest("[id]").id));
  expect(await tiles()).toEqual([]);
  await page.evaluate(() => { closeWelcome(); openShips(); });
  expect(await page.locator("#ships-list [data-ship-pick]").count()).toBe(await page.evaluate(() => SHIP_TEMPLATES.length));
  expect(await tiles()).toEqual([]);
});

test("the right-click menu adds no feature of its own: every item is a panel button, a Layers gesture, or a hotkey", async ({ app, page }) => {
  const two = withWidgets(); two.widgets[0].group = "g1"; two.widgets.push(stick({ id: "s3", x: 1100, label: "Third", group: "g1" }));
  await app.open({ profile: two, devices: [h.DEV.virpil()], query: "?edit" });
  const seen = new Map();
  const read = async () => { for (const [name, key] of await page.evaluate(() => [...document.querySelectorAll("#ctx button")].map(b => [b.childNodes[0].textContent, (b.querySelector("kbd") || {}).textContent || ""]))) seen.set(name, key); };
  for (const ids of [["s2"], ["s1", "s3"], ["s1", "s2", "s3"], ["s2", "s1"]]) {
    await page.evaluate(ids => { setSelection(ids); openCtx(600, 300, ids[0]); }, ids);
    await read();
    await page.keyboard.press("Escape");
  }
  await page.evaluate(() => { profile.settings.hullShield = true; hullMessage({ shield: 0.6, health: 0.8 }); });   // Hull and Shield, together and apart: its items are its panel's buttons
  const onPanel = [];
  for (const apart of [false, true]) { await page.evaluate(on => { hullSeparate(on); setSelection([on ? "@hull.shield" : "@hull"]); }, apart); onPanel.push(...await page.locator("#panel button").allInnerTexts()); await page.evaluate(() => openCtx(600, 300, "@hull.shield")); await read(); await page.keyboard.press("Escape"); }
  // Each key the menu shows is a real shortcut, listed in Help.
  await page.evaluate(() => closeCtx());
  await page.click('#toolbar [data-act="help"]');
  const help = (await page.locator("#help").innerText()).replace(/\s+/g, " ");
  const KEYLESS = { "Bind": "Bind", "Rebind": "Rebind", "Select Just This Widget": null, "Select Just Shield": null, "Reset Position and Size": "Reset Position and Size" };   // null: a plain click on its Layers row
  expect([...seen.keys()].sort()).toEqual(["Bind", "Bring to Front", "Combine Hull and Shield", "Duplicate", "Group", "Remove", "Rename", "Reset Position and Size", "Select Just Shield", "Select Just This Widget", "Send to Back", "Separate Hull and Shield", "Turn Off Status Overlays", "Ungroup"]);
  for (const name of ["Combine Hull and Shield", "Separate Hull and Shield", "Reset Position and Size"]) expect(onPanel, name).toContain(name);
  for (const [name, key] of seen) {
    if (key) expect(help, `${name} (${key}) is in Help's shortcuts`).toContain(key.replace("Del", "Delete"));
    else expect(Object.keys(KEYLESS), name).toContain(name);
  }
});

// Opens the app on another page with the same seeding as the fixture, so each click starts clean.
async function openOn(app, page, o) {
  const { pathToFileURL } = require("url");
  const path = require("path");
  await page.addInitScript({ path: path.join(__dirname, "fixtures", "fake-gamepad.js") });
  await page.context().route(u => !/^(file|data|blob|about):/.test(u.href), r => r.abort());
  const ver = (require("fs").readFileSync(app.path, "utf8").match(/const JOI_VERSION = "([^"]+)"/) || [])[1];
  const seed = { "joi.tips": JSON.stringify({ groups: true, tour: true }), "joi.seenVersion": ver, "joi.seenBuild": APP_BUILD, "joi.game": "space" };
  if (o.profile) seed["joi.profile"] = JSON.stringify(o.profile);
  await page.addInitScript(([devs, seed]) => {
    window.__fakeGP.config({ gestureGate: false, maxSlots: 4 });
    for (const d of devs) window.__fakeGP.plug(d);
    if (!sessionStorage.getItem("__seeded")) { for (const k in seed) localStorage.setItem(k, seed[k]); sessionStorage.setItem("__seeded", "1"); }
  }, [o.devices || [], seed]);
  await page.goto(pathToFileURL(app.path).href + (o.query || ""));
  await page.waitForLoadState("load");
  await page.waitForTimeout(100);
  await settled(page);
}
