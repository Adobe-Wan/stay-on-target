// The new-pilot pass: the welcome opens on the starter setups, axes can carry flight names, binding sits at the top
// of the widget panel, the toolbar's Review opens the heatmap with per-axis numbers, and the one-time backup tip.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

const VID = h.DEV.virpil().id;
const stick = (o = {}) => ({ id: "s1", type: "stick", x: 400, y: 300, label: "Stick", match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {}, ...o });
const pedals = (o = {}) => ({ id: "p1", type: "pedals", x: 800, y: 300, label: "Pedals", match: VID, nth: 0, axes: { r: 2 }, inv: {}, ...o });
const base = (widgets, extra = {}) => ({ ver: 2, savedAt: 1, settings: { background: "solid", bgColor: "#24303c" }, widgets, ...extra });
const open = (app, profile, devices = [h.DEV.virpil()]) => app.open({ profile, devices, query: "?transparent" });
const edit = (page, ids) => page.evaluate(ids => { setEditing(true); setSelection(ids); }, ids);
const panelText = page => page.locator("#panel").innerText();

test.describe("welcome", () => {
  test("opens on the six flight inputs, each with an icon, and picking two joysticks and pedals builds a HOSAS with pedals", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    await expect(page.locator("#welcome")).toHaveClass(/open/);
    const tiles = await page.evaluate(() => [...document.querySelectorAll("#welcome-presets [data-input]")].map(b => [b.dataset.input, b.querySelectorAll("svg").length]));
    expect(tiles.map(t => t[0])).toEqual(["joystick", "throttle", "pedals", "keyboard", "mouse", "controller"]);
    for (const t of tiles.slice(1)) expect(t[1], t[0] + " icon").toBeGreaterThan(0);   // the Joystick tile carries its 1 / 2 count instead
    expect(await page.evaluate(() => document.activeElement.id)).toBe("welcome-binds-go");   // the easiest way in is first (AdobeWan, 2026-12-22)
    await app.pickInputs("hosas", { pedals: true });
    await expect(page.locator("#welcome")).not.toHaveClass(/open/);
    expect(await page.evaluate(() => profile.widgets.map(w => w.label))).toEqual(["Strafe", "Throttle", "Roll", "Pedals", "Pitch / Yaw"]);
    // The formation (AdobeWan, 2026-12-15): Roll on top, the two sticks side by side, Throttle then Pedals under
    // them, 12 px between the input areas, names hidden; values shown inside the input areas with no axis letters
    // (AdobeWan, 2026-12-21: "make the % labels appear by default").
    const b = await page.evaluate(() => Object.fromEntries(profile.widgets.map(w => { const r = inputBox(w); return [w.label, [r.x, r.y, r.w, r.h].map(Math.round)]; })));
    const [roll, ped, strafe, thr, py] = [b["Roll"], b["Pedals"], b["Strafe"], b["Throttle"], b["Pitch / Yaw"]];
    expect(strafe[1] - (roll[1] + roll[3])).toBe(12);
    expect(py[0] - (strafe[0] + strafe[2])).toBe(12);
    expect([py[1], py[2]]).toEqual([strafe[1], strafe[2]]);
    expect(thr[1] - (strafe[1] + strafe[3])).toBe(12);
    expect(ped[1] - (thr[1] + thr[3])).toBe(12);
    expect([thr[0], thr[0] + thr[2]]).toEqual([strafe[0], py[0] + py[2]]);
    expect(await page.evaluate(() => profile.widgets.every(w => w.showTitle === false && w.showValues === true && w.valueIn === true && w.showAxisLabels === false))).toBe(true);
    expect(await page.evaluate(() => profile.widgets.map(w => w.valueSide || "right"))).toEqual(["left", "right", "right", "right", "right"]);   // values mirror
    const mid = await page.evaluate(() => canvasSize().w / 2);
    // Centered by the two sticks' gates, not their boxes: each gate is the same distance from the middle.
    const gates = await page.evaluate(() => profile.widgets.filter(w => w.type === "stick").map(w => w.x + inputCenter(w).dx));
    expect(Math.abs((gates[0] + gates[1]) / 2 - mid)).toBeLessThanOrEqual(1);
    await expect(page.locator("#wiz-body .kicker")).toHaveText("Bind Inputs · 1 of 5 · Pedals");   // straight into binding (pedals first: their job is asked), no screenshot step first
  });
  test("Add Devices One by One opens the device wizard on its first step, with no screenshot step", async ({ app, page }) => {
    await app.open({ query: "?edit" });
    await page.click('#welcome [data-welcome="device"]');
    await expect(page.locator("#wiz-body .kicker")).toHaveText("Step 1 of 3");
    expect(await page.evaluate(() => [...document.querySelectorAll("#wiz-body .wsteps li")].map(l => l.textContent))).toEqual(["1. Device", "2. Move", "3. Name"]);
  });
  test("says where you are: a browser gets the OBS line, OBS does not", async ({ app, page }) => {
    // Double-clicking the page is a newcomer's first move: it says that this is a preview, and both ways on.
    const ways = async where => {
      await expect(where).toContainText("This is a preview in your browser.");
      await expect(where).toContainText("drag StayOnTarget.html from its folder onto OBS");
      await expect(where.locator("a")).toHaveText("Stay On Target In-Game");
      await expect(where.locator("a")).toBeInViewport({ ratio: 1 });
    };
    await page.setViewportSize({ width: 960, height: 600 });
    await app.open();
    await ways(page.locator("#welcome-where"));
    await expect(page.locator("#welcome-hand-go")).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => { closeWelcome(); setEditing(false); });
    await ways(page.locator("#enter-edit"));
    await app.reload("?transparent");
    await page.evaluate(() => { closeWelcome(); setEditing(false); });
    await expect(page.locator("#enter-edit-btn")).toBeVisible();
    await expect(page.locator("#enter-edit .where")).toBeHidden();
    await app.reload("?edit");
    await page.evaluate(() => closeWelcome());
    await app.reload("?edit&transparent");
    await page.evaluate(() => openWelcome());
    expect(await page.evaluate(() => document.getElementById("welcome-where").hidden)).toBe(true);
  });
  test("? opens Help with the shortcut list; the empty editor shows a card that points to the setups", async ({ app, page }) => {
    await app.open({ profile: base([]), query: "?edit" });
    await expect(page.locator("#empty-edit")).toBeVisible();
    await expect(page.locator("#empty-edit button"), "the card points at the panel and toolbar, with no buttons of its own").toHaveCount(0);
    await expect(page.locator("#empty-edit")).toContainText("Pick a Template");
    await page.click('#panel button:has-text("Pick a Template")');
    await expect(page.locator("#welcome")).toHaveClass(/open/);
    await expect(page.locator("#empty-edit")).toBeHidden();
    await page.evaluate(() => { closeWelcome(); document.activeElement.blur(); });   // single-key shortcuts act with nothing focused
    await page.keyboard.press("?");
    await expect(page.locator("#help")).toHaveClass(/open/);
    await expect(page.locator("#help .keys")).toBeVisible();
  });
});

test.describe("flight names", () => {
  test("a stick says X and Y until told otherwise; presets ask for Yaw / Pitch and Strafe; pedals say YAW", async ({ app, page }) => {
    await open(app, base([stick(), stick({ id: "s2", x: 600, label: "Aim", axisNames: "flight" }), pedals()]));
    const labs = id => page.evaluate(id => [...runtime[id].root.querySelectorAll(".readout b")].map(b => b.textContent), id);
    expect(await labs("s1")).toEqual(["X", "Y"]);
    expect(await labs("s2")).toEqual(["YAW", "PIT"]);
    expect(await labs("p1")).toEqual(["YAW"]);
    await page.evaluate(() => { const w = profile.widgets[2]; w.axisNames = "rudder"; refreshWidget(w); });
    expect(await labs("p1")).toEqual(["RUD"]);
  });
  test("the names are chosen under Axis labels in Show, and a bad name from a file is dropped", async ({ app, page }) => {
    await open(app, base([stick({ axisNames: "nonsense" })]));
    expect(await page.evaluate(() => profile.widgets[0].axisNames)).toBeUndefined();
    await edit(page, ["s1"]);
    await page.click('#panel .tiles[aria-label="Axis names"] button[data-v="strafe"]');
    expect(await page.evaluate(() => [profile.widgets[0].axisNames, [...runtime.s1.root.querySelectorAll(".readout b")].map(b => b.textContent)])).toEqual(["strafe", ["L/R", "U/D"]]);
    await page.click('#panel .tiles[aria-label="Axis names"] button[data-v="xy"]');
    expect(await page.evaluate(() => "axisNames" in profile.widgets[0])).toBe(false);   // the default is not stored
  });
});

test.describe("widget panel", () => {
  test("what the widget listens to sits under its name, with Bind or Rebind; style sections start closed", async ({ app, page }) => {
    await open(app, base([stick(), stick({ id: "s2", x: 600, match: undefined, nth: undefined, axes: {} }), { id: "k1", type: "button", x: 900, y: 300, label: "W", key: "KeyW", button: 0 }]));
    const row = () => page.evaluate(() => { const r = document.querySelector("#panel .bind-row"); return [r.querySelector(".hint").textContent, r.querySelector("button").textContent, r.querySelector(".hint").classList.contains("warn")]; });
    await edit(page, ["s1"]);
    expect(await row()).toEqual(["VPC Alpha Prime R", "Rebind", false]);
    await edit(page, ["s2"]);
    expect(await row()).toEqual(["Not bound yet", "Bind", true]);
    await edit(page, ["k1"]);
    expect(await row()).toEqual(["Key: W", "Rebind", false]);
    await page.click("#panel .bind-row button");
    await expect(page.locator("#wiz-title")).toHaveText("Press the Button or Key for W");
    await page.evaluate(() => closeWizard());
    await edit(page, ["s1"]);
    const secs = await page.evaluate(() => [...document.querySelectorAll("#panel .sec")].map(s => [s.querySelector(".name").textContent, s.classList.contains("open")]));
    expect(Object.fromEntries(secs)).toMatchObject({ "Position and Size": true, Layout: true, Show: true });
    await page.evaluate(() => setPanelTab("style"));
    const style = await page.evaluate(() => [...document.querySelectorAll("#panel .sec")].map(s => [s.querySelector(".name").textContent, s.classList.contains("open")]));
    expect(Object.fromEntries(style)).toMatchObject({ "Color Theme": false, "Tilt and Light": false });   // Colors sit inside Color Theme (AdobeWan, 2026-12-17)
  });
});

test.describe("review", () => {
  test("Review on the toolbar opens the heatmap panel with a line per axis widget, and the numbers follow the input", async ({ app, page }) => {
    await open(app, base([stick(), pedals()]));
    await page.evaluate(() => setEditing(true));
    await page.click("#toolbar [data-act=review]");
    await expect(page.locator("#panel h3")).toHaveText("Review");
    await expect(page.locator("#panel .review-list .row")).toHaveCount(2);
    await expect(page.locator("#panel .review-list .row").first()).toContainText("No movement yet");
    // Hold the stick in a corner for a while, then rest it in the middle. Review counts time, not frames, so each
    // hold is the same time: on a busy CI runner 30 frames could last unequal times (0.296 of the total once).
    const hold = async ms => { await app.frames(2); await page.waitForTimeout(ms); };
    await page.evaluate(() => window.__fakeGP.set(0, { axes: { 0: 1, 1: -1 } })); await hold(600);
    await page.evaluate(() => window.__fakeGP.set(0, { axes: { 0: 0, 1: 0 } })); await hold(600);
    await page.evaluate(() => window.__fakeGP.set(0, { axes: { 0: 0.3, 1: 0 } })); await app.frames(2);
    const st = await page.evaluate(() => reviewStats(profile.widgets[0]));
    expect(st.total).toBeGreaterThan(0);
    expect(st.full).toBeGreaterThan(0.3); expect(st.rest).toBeGreaterThan(0.3); expect(st.full + st.rest).toBeLessThanOrEqual(1);
    await page.click('#panel button:has-text("Show Heatmap")');
    expect(await page.evaluate(() => showHeat)).toBe(true);
    await expect(page.locator('#panel button:has-text("Hide Heatmap")')).toBeVisible();
    expect(await page.evaluate(() => [...document.querySelectorAll("#panel .sec-t .name")].map(e => e.textContent))).not.toContain("Session Heatmap");
  });
  test("the toolbar is Edit Mode, Undo, Redo, Add, Theme, Ships, Capture Cockpit, the profile, Review, then Settings, Help and the panel toggle", async ({ app, page }) => {
    await open(app, base([stick()]));
    await page.evaluate(() => setEditing(true));
    expect(await page.evaluate(() => [...document.querySelectorAll("#toolbar button")].map(b => (b.getAttribute("aria-label") || b.textContent).replace(/\u00a0/g, " ")))).toEqual(
      ["Undo", "Redo", "+ Add", "Theme", "Ship Layouts", "Capture Cockpit", "Cockpit background options", "Profile:" + await page.evaluate(() => activeLayout().name), "Review", "Update Available", "Settings", "Help", "Hide Panel"]);
    await expect(page.locator("#update-btn")).toBeHidden();   // only In-Game shows it, while there is an update
    await page.click("#toolbar [data-act=panel]");
    expect(await page.evaluate(() => [document.body.classList.contains("panel-hidden"), document.getElementById("panel-btn").textContent])).toEqual([true, "Show Panel"]);
    await page.click("#toolbar [data-act=add-device]");
    await expect(page.locator("#wiz-title")).toHaveText("What Are You Adding?");
  });
});

test.describe("setup tab", () => {
  test("buttons come before the explanation, the device line is neutral until a device is seen, then lists it", async ({ app, page }) => {
    await app.open({ profile: base([]), devices: [], query: "?edit" });
    await page.evaluate(() => closeWelcome());
    const txt = await panelText(page);
    expect(txt.indexOf("Pick a Template")).toBeLessThan(txt.indexOf("Press + Add in the toolbar"));
    await expect(page.locator("#panel button", { hasText: "+ Add" })).toHaveCount(0);   // the toolbar's + Add is the one way in
    expect(txt).toContain("Wiggle a stick or press a button");
    expect(await page.evaluate(() => [...document.querySelectorAll("#panel .hint.warn")].map(e => e.textContent))).toEqual([]);   // nothing is wrong yet, so nothing is orange
    expect(txt.indexOf("Reset All")).toBeGreaterThan(txt.indexOf("Check Devices"));
  });
  test("leaving the editor the first time with a layout says how to keep it, once", async ({ app, page }) => {
    await app.open({ profile: base([stick()]), query: "?edit" });
    await page.evaluate(() => setEditing(false));
    await expect(page.locator("#toast")).toContainText("Download profile.js");
    expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).backup, "joi.tips")).toBe(true);
    await page.evaluate(() => { toast("x", 10); setEditing(true); setEditing(false); });
    await expect(page.locator("#toast")).not.toContainText("Download profile.js");
  });
});
