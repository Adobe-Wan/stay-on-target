// The editor speaks up about one thing at a time, over no control, and a click does one thing (review, 2026-12-25).
const fs = require("fs");
const { test, expect } = require("./fixtures/app");
const NEW_BUILD = { "joi.seenVersion": "1.14.0", "joi.seenBuild": "" };
const layout = (extra = {}) => ({ ver: 3, savedAt: 1, settings: {}, widgets: [{ id: "s1", type: "stick", x: 400, y: 300, label: "Old Stick", axes: {}, inv: {} }], ...extra });

test("after an update: Keep My Layout is the filled button, and the dialog, then the bar, come one at a time with no toast", async ({ app, page }) => {
  await page.addInitScript(() => { window.obsstudio = { pluginVersion: "2.23.5" }; });
  await app.open({ profile: layout(), storage: NEW_BUILD });
  await page.evaluate(() => setEditing(true));
  await expect(page.locator("#confirm")).toBeVisible();
  await expect(page.locator("#confirm [data-confirm=no]")).toHaveClass("primary");
  await expect(page.locator("#confirm [data-confirm=no]")).toBeFocused();
  await expect(page.locator("#confirm [data-confirm=yes]")).toHaveClass("");
  await expect(page.locator("#binds-offer")).toBeHidden();
  await expect(page.locator("#toast")).not.toHaveClass(/show/);
  await page.click("#confirm [data-confirm=no]");
  await expect(page.locator("#binds-offer")).toBeVisible();
  await expect(page.locator("#toast")).not.toHaveClass(/show/);
  // The next question has its own colors back, and the tip that waited comes once the bar is answered.
  await page.evaluate(() => { confirmDialog({ title: "T", body: "B", ok: "Delete" }); });
  await expect(page.locator("#confirm [data-confirm=yes]")).toHaveClass("danger solid");
  await expect(page.locator("#confirm [data-confirm=no]")).toHaveClass("");
  await page.keyboard.press("Escape");
  await page.click("#binds-offer [data-binds=no]");
  await page.evaluate(() => { setEditing(false); setEditing(true); });
  await expect(page.locator("#toast")).toContainText("Keep this layout safe");
});

for (const [w, h] of [[960, 600], [1280, 720]]) test(`at ${w} x ${h} the bars and a toast cover no control`, async ({ app, page }) => {
  await page.setViewportSize({ width: w, height: h });
  await app.open({ profile: layout(), query: "?edit" });
  const clear = q => expect.poll(() => page.evaluate(q => {
    const n = document.querySelector(q).getBoundingClientRect(); if (!n.width) return "not shown";
    if (n.left < 0 || n.right > innerWidth || n.bottom > innerHeight) return "off the screen";
    return ["#toolbar", "#panel", "#layers", "#layers-handle", "#fab", "#ship-offer", "#binds-offer"].filter(c => { const b = document.querySelector(c).getBoundingClientRect(); return c !== q && b.width && b.left < n.right && b.right > n.left && b.top < n.bottom && b.bottom > n.top; }).join();
  }, q), q).toBe("");
  await expect(page.locator("#binds-offer")).toBeVisible();
  await clear("#binds-offer");
  await page.evaluate(() => toast("Not set up yet: Strafe, Throttle, Roll and Pitch / Yaw. Bind Inputs, in the panel, goes on from there.", 60000));
  await clear("#toast");
  await page.evaluate(() => { linkQueueOffer({ ship: SHIP_TEMPLATES[0] }); });
  await clear("#ship-offer");
  // The gap grows and shrinks with the panel and Layers.
  await page.evaluate(() => { hideShipOffer(); togglePanel(); setLayersOpen(false); });
  await clear("#binds-offer");
  await page.evaluate(() => { togglePanel(); setLayersOpen(true); });
  await clear("#binds-offer");
  await page.evaluate(() => toast("Not set up yet", 60000));
  await clear("#toast");
});

test("a double-click on a window's button never reaches what is behind the window", async ({ app, page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await app.open({ profile: layout(), query: "?edit", storage: { "joi.gameBinds": "" } });
  await page.evaluate(() => { window.hits = []; const b = document.createElement("button"); b.id = "behind"; b.style.cssText = "position:fixed;inset:0;z-index:25"; document.body.append(b);
    for (const t of ["pointerdown", "mousedown", "click", "dblclick"]) b.addEventListener(t, () => hits.push(t)); openHelp(); });
  const at = async q => { const b = await page.locator(q).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const help = await at("#help [data-help=close] >> nth=0");
  await page.mouse.dblclick(...help);
  await expect(page.locator("#help")).toBeHidden();
  expect(await page.evaluate(() => hits)).toEqual([]);
  // The next click there, on its own, works; so does one somewhere else straight after a window closes.
  await page.waitForTimeout(550);
  await page.mouse.click(...help);
  expect(await page.evaluate(() => hits.splice(0))).toEqual(["pointerdown", "mousedown", "click"]);
  await page.evaluate(() => openHelp());
  await page.mouse.click(...help); await page.mouse.click(600, 700);
  expect(await page.evaluate(() => hits.splice(0))).toEqual(["pointerdown", "mousedown", "click"]);
  // Any window: a question's Cancel too.
  await page.evaluate(() => { confirmDialog({ title: "T", body: "B", ok: "Delete" }); });
  await page.mouse.dblclick(...await at("#confirm [data-confirm=no]"));
  await expect(page.locator("#confirm")).toBeHidden();
  expect(await page.evaluate(() => hits)).toEqual([]);
});

test("setup hides the editor without :has(), which an older OBS doesn't know", async ({ app, page }) => {
  expect(/:has\(/.test(fs.readFileSync(app.path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "")), "no rule uses :has()").toBe(false);
  await app.open({ profile: layout(), query: "?edit" });
  const ui = page.locator("#toolbar");
  await expect(ui).toBeVisible();
  await page.evaluate(() => openShips()); await expect(ui).toBeVisible();   // from the toolbar it is no setup screen
  await page.evaluate(() => { $("#ships-steps").hidden = false; }); await expect(ui).toBeHidden();
  await page.evaluate(() => closeShips(false)); await expect(ui).toBeVisible();
  await page.evaluate(() => { startDeviceWizard(); }); await expect(page.locator("#wizard")).toBeVisible(); await expect(ui).toBeVisible();
  await page.evaluate(() => { $("#wiz-body").prepend(setupSteps(2)); }); await expect(ui).toBeHidden();
  await page.evaluate(() => closeWizard()); await expect(ui).toBeVisible();
  await page.evaluate(() => { profile.widgets = []; rebuildAll(); }); await expect(page.locator("#empty-edit")).toBeVisible();
  await page.evaluate(() => openHelp()); await expect(page.locator("#empty-edit")).toBeHidden();
});

// Up to 2.1.2 a ship id over 32 characters was dropped on load.
test("a profile that forgot its ship gets it back when its group and theme both name it, and only then", async ({ app, page }) => {
  await app.open({ profile: layout(), query: "?edit" });
  const got = await page.evaluate(() => {
    const out = {}, long = ALL_SHIP_TEMPLATES.filter(t => t.id.length > 32);
    const load = change => { const p = JSON.parse(JSON.stringify(profile)), e = p.layouts.list.find(e => e.id === p.layouts.active); delete e.preset; if (change) change(p, e); const n = normalize(p); return n.layouts.list.find(o => o.id === e.id).preset || null; };
    for (const t of long) { placeShip(t, "panel", "new"); out[t.id] = load(); }
    out.renamed = load(p => { for (const g in p.settings.groupNames) p.settings.groupNames[g] = "Mine"; });
    out.recolored = load(p => { p.settings.theme = "drake"; });
    out.noLook = load((p, e) => { delete e.look; });
    placeShip(ALL_SHIP_TEMPLATES.find(t => t.id === "ship-aegis-gladius"), "panel", "new"); out.other = load();
    const p = JSON.parse(JSON.stringify(profile)); for (const e of p.layouts.list) if ((e.preset || "").length > 32) delete e.preset;
    out.inactive = normalize(p).layouts.list.filter(e => (e.preset || "").length > 32).length; out.kept = activeLayout().preset;
    return out;
  });
  expect(got).toEqual({ "ship-crusader-mercury-star-runner": "ship-crusader-mercury-star-runner", "ship-drake-ironclad-command-module": "ship-drake-ironclad-command-module", "ship-rsi-constellation-mk-iv-taurus": "ship-rsi-constellation-mk-iv-taurus",
    renamed: null, recolored: null, noLook: null, other: null, inactive: 3, kept: "ship-aegis-gladius" });
});
