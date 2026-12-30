// Ship Detection from Star Citizen telemetry (build plan, 2026-12-19): opt-in, off by default, Settings › Ship
// Detection is the only way in. A simulated Stay On Target Link (Playwright's WebSocket route on ws://localhost:2943)
// plays seat sequences; the real helper and the real game are NOT verified here (not verified on hardware).
const { APP_BUILD, test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

const LINK = /^ws:\/\/localhost:2943\/?$/;
const VID = h.DEV.virpil().id;
const bound = o => ({ match: VID, nth: 0, inv: {}, accent: "#4fd1ff", text: "#ffffff", bg: "#121212", ...o });
// A bound HOSAS, the pilot's everyday profile.
const hosas = () => ({ ver: 3, savedAt: 1, settings: { scaleMode: "manual", scale: 1 }, widgets: [
  bound({ id: "st", type: "stick", label: "Strafe", axisNames: "strafe", x: 700, y: 900, axes: { x: 0, y: 1 } }),
  bound({ id: "th", type: "axis", label: "Throttle", x: 860, y: 900, axes: { a: 2 } }),
  bound({ id: "ro", type: "axis", label: "Roll", orient: "c", x: 940, y: 940, axes: { a: 3 } }),
  bound({ id: "py", type: "stick", label: "Pitch / Yaw", axisNames: "flight", x: 1060, y: 900, axes: { x: 6, y: 7 } })] });
const ON = { "joi.shipDetect": JSON.stringify({ on: true, agreed: true }) };
const GLADIUS = { t: "seat", state: "seated", role: "pilot", cls: "AEGS_Gladius", name: "Aegis Gladius", maker: "Aegis Dynamics", vtype: "spaceship" };
const AVENGER = { t: "seat", state: "seated", role: "pilot", cls: "AEGS_Avenger_Stalker", name: "Aegis Avenger Stalker", maker: "Aegis Dynamics", vtype: "spaceship" };
const FOOT = { t: "seat", state: "foot", role: "", cls: "", name: "", maker: "", vtype: "" };

// The simulated helper: records what the overlay sends, and lets the test send seat, status and key messages.
async function helper(page) {
  const h = { sent: [], opened: 0, ws: null };
  await page.routeWebSocket(LINK, ws => {
    h.ws = ws; h.opened++;
    ws.onMessage(m => h.sent.push(JSON.parse(m)));
    ws.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "0.1.0", page: APP_BUILD }));
    ws.send(JSON.stringify({ t: "status", s: "connected" }));
  });
  h.send = m => h.ws.send(JSON.stringify(m));
  return h;
}
const layouts = page => page.evaluate(() => ({ n: profile.layouts.list.length, active: activeLayout().name, preset: activeLayout().preset || "", look: activeLayout().look || "" }));
const hidden = page => page.evaluate(() => document.body.classList.contains("link-hidden"));

test.use({ viewport: { width: 1920, height: 1080 } });

test.describe("ship detection from telemetry", () => {
  test("is off by default: Settings shows A Screenshot and the page never opens the link", async ({ app, page }) => {
    let opened = 0; await page.routeWebSocket(LINK, () => { opened++; });
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], query: "?edit" });
    await page.click('#toolbar [data-act="settings"]');
    await page.click("#panel .sec-t:has-text('Ship Detection')");
    await expect(page.locator('#sec-s-link [aria-label="Pick Layouts"] [data-v="screenshot"]')).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#link-status")).toContainText("Off");
    await page.waitForTimeout(500);
    expect(opened).toBe(0);
    await expect(page.locator("#link-chip")).toBeHidden();
  });

  test("Ship Layouts takes a pilot who picked by hand back to the ship they sit in, and their layout stays as it was", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], storage: ON, query: "?edit" });
    const card = page.locator("#ships-auto .pick");
    await page.keyboard.press("s");
    await expect(card).toHaveAttribute("aria-pressed", "true");   // on, and nothing of the pilot's own in its way
    await page.click("#ships [data-ships=close]");
    link.send(GLADIUS);
    await expect(page.locator("#link-chip")).toContainText("Gladius");
    const mine = await page.evaluate(() => JSON.stringify(profile.widgets));
    await page.keyboard.press("s");
    await expect(card).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("#ships-auto-does")).toContainText("You're in the Aegis Gladius");
    await card.click();
    await expect(page.locator("#ships")).not.toHaveClass(/open/);
    await expect(page.locator("#toast")).toContainText("is still in your profiles");
    expect(await layouts(page)).toMatchObject({ n: 2, preset: "ship-aegis-gladius" });
    expect(await page.evaluate(() => JSON.stringify(profile.layouts.list.find(e => e.id !== profile.layouts.active).widgets))).toBe(mine);
    await page.waitForTimeout(1300);   // the seat settles: nothing left to offer
    await expect(page.locator("#ship-offer")).not.toHaveClass(/open/);
    await page.keyboard.press("s");
    await expect(card).toHaveAttribute("aria-pressed", "true");
  });

  test("Ship Layouts turns telemetry on again: its dialog comes first, Cancel goes back to the ships, and Custom keeps its other choices", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], query: "?edit", storage: { "joi.shipDetect": JSON.stringify({ on: false, agreed: false, mode: "custom", custom: { pilot: "none", foot: "show" } }) } });
    const card = page.locator("#ships-auto .pick");
    await page.keyboard.press("s");
    await expect(card).toHaveAttribute("aria-pressed", "false");
    await card.click();
    await page.click("#confirm [data-confirm=no]");
    await expect(page.locator("#ships")).toHaveClass(/open/);
    await expect(card).toBeFocused();
    expect(await page.evaluate(() => linkCfg.on)).toBe(false);
    expect(link.opened).toBe(0);
    await card.click();
    await page.click("#confirm [data-confirm=yes]");
    await expect.poll(() => link.sent.length).toBeGreaterThan(0);
    link.send(GLADIUS);
    await expect(page.locator("#ships")).not.toHaveClass(/open/);
    expect(await layouts(page)).toMatchObject({ preset: "ship-aegis-gladius" });
    expect(await page.evaluate(() => [linkCfg.mode, linkCfg.custom.pilot, linkCfg.custom.foot])).toEqual(["custom", "switch", "show"]);
  });

  test("turning it on shows what is shared first; Cancel keeps it off, Turn On connects and sends the Show Anyway key", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], query: "?edit" });
    await page.click('#toolbar [data-act="settings"]');
    await page.click("#panel .sec-t:has-text('Ship Detection')");
    await page.click('#sec-s-link [data-v="telemetry"]');
    await expect(page.locator("#confirm")).toHaveClass(/open/);
    await expect(page.locator("#confirm-body")).toContainText("only the ship's name, your seat, whether the ship is landed or boosting");
    await expect(page.locator("#confirm-body")).toContainText("GitHub Issues");
    await page.click("#confirm [data-confirm=no]");
    expect(await page.evaluate(() => linkCfg.on)).toBe(false);
    expect(link.opened).toBe(0);
    await page.click('#sec-s-link [data-v="telemetry"]');
    await page.click("#confirm [data-confirm=yes]");
    await expect.poll(() => link.sent.map(m => m.t)).toEqual(["hello", "keys", "watch", "mouse", "quantum"]);   // Quantum Travel is on by default; the mouse, and the keys that take it off the ship: this layout has a Pitch / Yaw
    expect(link.sent[1].keys).toEqual({ show: "Insert", load: "", pause: "" });
    await expect(page.locator("#link-chip")).toHaveText("Connected");
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem("joi.shipDetect")))).toMatchObject({ on: true, agreed: true, mode: "auto" });
  });

  test("Auto: in a Gladius it makes your Gladius profile with your bindings, in Instrument Panel, silently, once", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], storage: ON });
    await expect.poll(() => link.ws && link.sent.length).toBeGreaterThan(0);
    link.send(GLADIUS);
    await page.waitForTimeout(500);
    expect((await layouts(page)).n).toBe(1);   // still settling: a new ship holds 1 s first
    await expect.poll(() => layouts(page)).toMatchObject({ n: 2, preset: "ship-aegis-gladius", look: "panel" });
    await expect(page.locator("#toast")).not.toHaveClass(/show/);   // no note on stream
    expect(await page.evaluate(() => profile.widgets.filter(w => w.match).length)).toBeGreaterThanOrEqual(3);   // bindings came along
    // Out, into another ship, and back: the same Gladius profile is reopened, not a new one.
    link.send(FOOT); await page.waitForTimeout(300);
    link.send(GLADIUS); await page.waitForTimeout(1300);
    expect(await layouts(page)).toMatchObject({ n: 2, preset: "ship-aegis-gladius" });
    await page.evaluate(() => { const e = profile.layouts.list.find(o => !o.preset); switchLayout(e.id); });
    link.send(FOOT); await page.waitForTimeout(300); link.send(GLADIUS);
    await expect.poll(() => layouts(page)).toMatchObject({ n: 2, preset: "ship-aegis-gladius" });
  });

  // AdobeWan, 2026-12-20: "For telemetry purposes, group ships by their variants". Class names follow the game's
  // MAKER_Model_Variant pattern; the exact strings are NOT verified against the live game (not verified on hardware).
  test("variants share their family's layout, and switching between two variants reuses one profile", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], storage: ON });
    const got = await page.evaluate(list => list.map(([cls, name]) => [name, (shipForSeat({ cls, name }) || {}).name || null]), [
      ["KRIG_L21_Wolf", "Kruger L-21 Wolf"], ["KRIG_L22_AlphaWolf", "Kruger L-22 Alpha Wolf"],
      ["ANVL_Hornet_F7C_Mk2", "Anvil F7C Hornet Mk II"], ["ANVL_Hornet_F7A_Mk2", "Anvil F7A Hornet Mk II"],
      ["AEGS_Avenger_Titan", "Aegis Avenger Titan"], ["AEGS_Avenger_Stalker", "Aegis Avenger Stalker"], ["AEGS_Avenger_Warlock", "Aegis Avenger Warlock"],
      ["AEGS_Sabre", "Aegis Sabre"], ["AEGS_Sabre_Comet", "Aegis Sabre Comet"], ["AEGS_Sabre_Raven", "Aegis Sabre Raven"], ["AEGS_Sabre_Raven_EX", "Aegis Sabre Raven EX"],
      ["RSI_Aurora_ES", "RSI Aurora Mk I ES"], ["RSI_Aurora_Mk2", "RSI Aurora Mk II"], ["ORIG_315p", "Origin 315p"], ["ORIG_135c", "Origin 135c"],
      ["CRUS_Spirit_A1", "Crusader A1 Spirit"], ["CRUS_Starlifter_M2", "Crusader M2 Hercules"], ["MISC_Hull_B", "MISC Hull B"], ["BANU_Merchantman", "Banu Merchantman"]]);
    expect(Object.fromEntries(got)).toEqual({
      "Kruger L-21 Wolf": "Kruger L-22 Alpha Wolf", "Kruger L-22 Alpha Wolf": "Kruger L-22 Alpha Wolf",
      "Anvil F7C Hornet Mk II": "Anvil F7A Hornet Mk II", "Anvil F7A Hornet Mk II": "Anvil F7A Hornet Mk II",
      "Aegis Avenger Titan": "Aegis Avenger Titan", "Aegis Avenger Stalker": "Aegis Avenger Titan", "Aegis Avenger Warlock": "Aegis Avenger Titan",
      "Aegis Sabre": "Aegis Sabre Raven EX", "Aegis Sabre Comet": "Aegis Sabre Raven EX", "Aegis Sabre Raven": "Aegis Sabre Raven EX", "Aegis Sabre Raven EX": "Aegis Sabre Raven EX",
      "RSI Aurora Mk I ES": "RSI Aurora Mk I MR", "RSI Aurora Mk II": "RSI Aurora Mk II", "Origin 315p": "Origin 325a", "Origin 135c": "Origin 125a",
      "Crusader A1 Spirit": "Crusader C1 Spirit", "Crusader M2 Hercules": "Crusader C2 Hercules", "MISC Hull B": "MISC Hull B", "Banu Merchantman": null });
    await expect.poll(() => link.sent.length).toBeGreaterThan(0);
    const wolf = (cls, name) => link.send({ ...GLADIUS, cls, name, maker: "Kruger Intergalactic" });
    wolf("KRIG_L21_Wolf", "Kruger L-21 Wolf");
    await expect.poll(() => layouts(page)).toMatchObject({ n: 2, preset: "ship-kruger-l-22-alpha-wolf" });
    link.send(FOOT); await page.waitForTimeout(300);
    wolf("KRIG_L22_AlphaWolf", "Kruger L-22 Alpha Wolf");
    await page.waitForTimeout(1400);
    expect(await layouts(page)).toMatchObject({ n: 2, preset: "ship-kruger-l-22-alpha-wolf" });
  });

  // AdobeWan, 2026-12-20: "assign them 'safe' presets that just anchor the branded widgets to the bottom".
  test("a ship without a captured cockpit gets a safe layout: its maker's style, anchored to the bottom, not in the Ships window", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], storage: ON });
    const ids = await page.evaluate(() => SAFE_SHIPS.map(t => t.id));
    expect(ids.length).toBe(26);
    // Ships that share a captured cockpit use its real layout instead (AdobeWan, 2026-12-20).
    expect(await page.evaluate(list => list.map(([cls, name]) => (shipForSeat({ cls, name }) || {}).id || null), [
      ["DRAK_Caterpillar", "Drake Caterpillar"], ["MISC_Fortune", "MISC Fortune"], ["ANVL_Valkyrie", "Anvil Valkyrie"], ["ANVL_Asgard", "Anvil Asgard"],
      ["AEGS_Tiburon", "Aegis Tiburon"], ["RSI_Meteor", "RSI Meteor"]]))
      .toEqual(["ship-drake-ironclad-command-module", "ship-misc-prospector", "ship-anvil-paladin", "ship-anvil-paladin", "ship-aegis-hammerhead", "ship-rsi-mantis"]);
    expect(await page.evaluate(list => list.map(([cls, name]) => (shipForSeat({ cls, name }) || {}).id || null), [
      ["ANVL_C8X_Pisces", "Anvil C8X Pisces Expedition"], ["KRIG_P52_Merlin", "Kruger P-52 Merlin"], ["ARGO_MPUV_Cargo", "ARGO MPUV Cargo"],
      ["RSI_Apollo_Medivac", "RSI Apollo Medivac"], ["AEGS_Eclipse", "Aegis Eclipse"], ["ANVL_Carrack", "Anvil Carrack"]]))
      .toEqual(["ship-anvil-c8-pisces", "ship-kruger-p-52-merlin", "ship-argo-mpuv", "ship-rsi-apollo", "ship-aegis-eclipse", "ship-anvil-carrack"]);
    await expect.poll(() => link.sent.length).toBeGreaterThan(0);
    link.send({ ...GLADIUS, cls: "ANVL_C8X_Pisces", name: "Anvil C8X Pisces Expedition", maker: "Anvil Aerospace" });
    await expect.poll(() => layouts(page)).toMatchObject({ n: 2, preset: "ship-anvil-c8-pisces", look: "panel" });
    const got = await page.evaluate(() => {
      const bs = profile.widgets.map(w => boxOf(w)), top = Math.min(...bs.map(b => b.y)), bottom = Math.max(...bs.map(b => b.y + b.h));
      const l = Math.min(...bs.map(b => b.x)), r = Math.max(...bs.map(b => b.x + b.w));
      return { n: profile.widgets.length, unbound: profile.widgets.filter(isUnbound).length, theme: profile.settings.theme, top, bottom, mid: (l + r) / 2 };
    });
    expect(got).toMatchObject({ n: 4, unbound: 0, theme: "anvil" });
    expect(got.top).toBeGreaterThanOrEqual(900); expect(got.bottom).toBeLessThanOrEqual(1080);
    expect(Math.abs(got.mid - 960)).toBeLessThanOrEqual(4);
    await page.evaluate(() => { setEditing(true); closeWizard(); openShips(); });
    expect(await page.locator("#ships-list [data-ship-pick^='ship-anvil-c8']").count()).toBe(0);
  });

  test("a variant finds its family's cockpit; a ship with no layout keeps the current one", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], storage: ON });
    expect(await page.evaluate(s => shipForSeat(s) && shipForSeat(s).name, AVENGER)).toBe("Aegis Avenger Titan");
    expect(await page.evaluate(() => shipForSeat({ cls: "CNOU_Nomad", name: "C.O. Nomad" }).name)).toBe("C.O. Nomad");
    expect(await page.evaluate(() => shipForSeat({ cls: "RSI_Aurora_MR", name: "RSI Aurora Mk I MR", maker: "Roberts Space Industries" }).name)).toBe("RSI Aurora Mk I MR");
    expect(await page.evaluate(() => shipForSeat({ cls: "BANU_Merchantman", name: "Banu Merchantman" }))).toBe(null);
    await expect.poll(() => link.sent.length).toBeGreaterThan(0);
    link.send({ ...GLADIUS, cls: "BANU_Merchantman", name: "Banu Merchantman", maker: "Banu" });
    await page.waitForTimeout(1400);
    expect(await layouts(page)).toMatchObject({ n: 1, preset: "" });
    expect(await hidden(page)).toBe(false);
  });

  test("Auto hides on foot after 2 s and stops drawing; Show Anyway shows it until pressed again or a seat is taken", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], storage: ON });
    await expect.poll(() => link.sent.length).toBeGreaterThan(0);
    link.send(FOOT);
    await page.waitForTimeout(1200);
    expect(await hidden(page)).toBe(false);
    await expect.poll(() => hidden(page)).toBe(true);
    await expect(page.locator("#stage")).toHaveCSS("visibility", "hidden");
    expect(await page.evaluate(() => loopPaused())).toBe(true);   // nothing drawn while hidden
    link.send({ t: "key", a: "show" });
    await expect.poll(() => hidden(page)).toBe(false);
    link.send({ t: "key", a: "show" });
    await expect.poll(() => hidden(page)).toBe(true);
    link.send({ t: "key", a: "show" });
    await expect.poll(() => hidden(page)).toBe(false);
    link.send({ ...GLADIUS, cls: "ORIG_100i", name: "Origin 100i" });   // taking a seat ends Show Anyway
    await page.waitForTimeout(1200);
    link.send(FOOT);
    await expect.poll(() => hidden(page), { timeout: 4000 }).toBe(true);
  });

  test("Auto hides in the pause menu, Quantum Travel and the speed wall too; back in the same ship, a profile picked by hand stays", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], storage: ON });
    link.send(GLADIUS);
    await expect.poll(() => layouts(page).then(l => l.preset), { timeout: 4000 }).toBe("ship-aegis-gladius");
    await page.evaluate(() => { stashActive(); openLayout(profile.layouts.list.find(e => !e.preset).id); document.querySelector("#stage").after(el("canvas", { class: "speed-wall" }), el("canvas", { id: "quantum" })); });
    const shown = () => page.evaluate(() => [".speed-wall", "#quantum"].map(s => { return getComputedStyle(document.querySelector(s)).display !== "none"; }));
    expect(await shown()).toEqual([true, true]);
    link.send({ t: "seat", state: "menu", role: "", cls: "", name: "", maker: "", vtype: "" });
    await expect.poll(() => hidden(page), { timeout: 4000 }).toBe(true);
    await expect(page.locator("#stage")).toBeHidden();
    expect(await shown()).toEqual([false, false]);
    link.send(GLADIUS);
    await expect.poll(() => hidden(page), { timeout: 4000 }).toBe(false);
    expect((await layouts(page)).preset, "their own pick").toBe("");
    link.send(AVENGER);
    await expect.poll(() => layouts(page).then(l => l.preset), { timeout: 4000 }).toBe("ship-aegis-avenger-titan");
  });

  test("gunner seats hide in Auto; Custom can keep showing them", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], storage: ON });
    await expect.poll(() => link.sent.length).toBeGreaterThan(0);
    link.send({ ...GLADIUS, role: "gunner" });
    await expect.poll(() => hidden(page), { timeout: 4000 }).toBe(true);
    await page.evaluate(() => { linkCfg.mode = "custom"; linkCfg.custom.crew = "show"; saveLink(); linkReplay(); });
    await expect.poll(() => hidden(page), { timeout: 4000 }).toBe(false);
    expect((await layouts(page)).n).toBe(1);   // a gunner seat never switches layouts
  });

  test("Edit Mode never hides or switches: it notes the hidden state and offers the ship; Load Layout takes it", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], storage: ON, query: "?edit" });
    await expect.poll(() => link.sent.length).toBeGreaterThan(0);
    link.send(FOOT);
    await expect(page.locator("#link-note")).toHaveText(/Hidden on stream: you're on foot\. Insert \(Show Anyway\) shows it\./, { timeout: 4000 });
    await expect(page.locator("#stage")).toHaveCSS("visibility", "visible");
    link.send(GLADIUS);
    await expect(page.locator("#ship-offer")).toHaveClass(/open/, { timeout: 4000 });
    await expect(page.locator("#ship-offer-text")).toHaveText("Aegis Gladius detected. Load this layout?");
    expect((await layouts(page)).n).toBe(1);
    await expect(page.locator("#link-chip")).toHaveText("Aegis Gladius");
    await page.click("#ship-offer [data-offer=load]");
    expect(await layouts(page)).toMatchObject({ n: 2, preset: "ship-aegis-gladius" });
  });

  test("a seat taken while the editor is open switches once it closes, unless paused, answered, or the pilot opened another profile", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], storage: ON, query: "?edit" });
    await expect.poll(() => link.sent.length).toBeGreaterThan(0);
    const offered = page.locator("#ship-offer.open"), edit = on => page.evaluate(v => setEditing(v), on);
    const foot = () => page.evaluate(() => { linkSeat(cleanSeat({ state: "foot" })); });
    const stays = async o => { await page.waitForTimeout(1300); expect(await layouts(page)).toMatchObject(o); };
    // Still in the seat: it switches, once.
    link.send(GLADIUS); await expect(offered).toBeVisible({ timeout: 4000 });
    await stays({ n: 1 });
    await edit(false);
    await expect.poll(() => layouts(page), { timeout: 4000 }).toMatchObject({ n: 2, preset: "ship-aegis-gladius" });
    await edit(true); await expect(offered).toHaveCount(0);
    const gladius = { n: 2, preset: "ship-aegis-gladius" };
    // Paused: nothing switches.
    link.send(AVENGER); await expect(offered).toBeVisible({ timeout: 4000 });
    await page.evaluate(() => linkAction("pause")); await edit(false); await stays(gladius);
    // Not Now: the pilot said no.
    await edit(true); await page.evaluate(() => linkAction("pause")); await expect(offered).toBeVisible({ timeout: 4000 });
    await page.click("#ship-offer [data-offer=no]"); await edit(false); await stays(gladius);
    // Left the seat before the editor closed: the situation then is what counts.
    await edit(true); await foot(); link.send(AVENGER); await expect(offered).toBeVisible({ timeout: 4000 });
    await foot(); await edit(false); await stays(gladius);
    // Another profile opened after the offer: that choice wins.
    await edit(true); link.send(AVENGER); await expect(offered).toBeVisible({ timeout: 4000 });
    await page.evaluate(() => switchLayout(profile.layouts.list.find(o => !o.preset).id));
    await edit(false); await stays({ n: 2, preset: "" });
  });

  test("Custom: Offer in the Editor never switches when the editor closes", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], query: "?edit", storage: { "joi.shipDetect": JSON.stringify({ on: true, agreed: true, mode: "custom", custom: { pilot: "offer" } }) } });
    await expect.poll(() => link.sent.length).toBeGreaterThan(0);
    link.send(GLADIUS); await expect(page.locator("#ship-offer.open")).toBeVisible({ timeout: 4000 });
    await page.evaluate(() => setEditing(false)); await page.waitForTimeout(1300);
    expect((await layouts(page)).n).toBe(1);
  });

  test("Offer in the Editor waits for Edit Mode; Load Offered Layout takes it from the stream", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], storage: { "joi.shipDetect": JSON.stringify({ on: true, agreed: true, mode: "custom", custom: { pilot: "offer" } }) } });
    await expect.poll(() => link.sent.length).toBeGreaterThan(0);
    link.send(GLADIUS);
    await page.waitForTimeout(1300);
    expect((await layouts(page)).n).toBe(1);
    expect(await page.evaluate(() => link.offer && link.offer.ship.name)).toBe("Aegis Gladius");
    link.send({ t: "key", a: "load" });
    await expect.poll(() => layouts(page)).toMatchObject({ n: 2, preset: "ship-aegis-gladius" });
  });

  test("the same seat 20 times a second does no work; Pause keeps everything as it is", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], storage: ON });
    await expect.poll(() => link.sent.length).toBeGreaterThan(0);
    link.send(GLADIUS); await expect.poll(() => layouts(page)).toMatchObject({ n: 2 });
    await page.evaluate(() => { window.__rebuilds = 0; const r = window.rebuildAll; window.rebuildAll = (...a) => { window.__rebuilds++; return r(...a); }; window.__saves = 0; const s = window.save; window.save = (...a) => { window.__saves++; return s(...a); }; });
    for (let i = 0; i < 40; i++) { link.send(GLADIUS); await page.waitForTimeout(50); }
    expect(await page.evaluate(() => [window.__rebuilds, window.__saves])).toEqual([0, 0]);
    link.send({ t: "key", a: "pause" });
    link.send(FOOT); await page.waitForTimeout(2500);
    expect(await hidden(page)).toBe(false);
    link.send({ t: "key", a: "pause" });   // resumed: the seat it holds now is decided
    await expect.poll(() => hidden(page), { timeout: 4000 }).toBe(true);
  });

  test("if the helper or the game goes away, the overlay shows again and the chip says why", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], storage: ON, query: "" });
    await expect.poll(() => link.sent.length).toBeGreaterThan(0);
    link.send(FOOT); await expect.poll(() => hidden(page), { timeout: 4000 }).toBe(true);
    link.send({ t: "status", s: "waiting" });
    await expect.poll(() => hidden(page)).toBe(false);
    link.send({ t: "status", s: "connected" }); link.send(FOOT);
    await expect.poll(() => hidden(page), { timeout: 4000 }).toBe(true);
    await link.ws.close();
    await expect.poll(() => hidden(page)).toBe(false);
    await page.evaluate(() => setEditing(true));
    await expect(page.locator("#link-chip")).toHaveText(/Link Not Running|Connected/);
  });

  test("Controls: each action takes one key; Delete clears it; the helper hears the new keys", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], storage: ON, query: "?edit" });
    await page.click('#toolbar [data-act="settings"]');
    await page.click("#panel .sec-t:has-text('Ship Detection')");
    await expect(page.locator(".link-bind")).toHaveCount(3);
    await expect(page.locator(".link-bind").first()).toContainText("Insert");
    await expect(page.locator(".link-bind").first()).toContainText("Free in Star Citizen's default binds.");
    await page.click('button[aria-label="Bind Load Offered Layout"]');
    await page.keyboard.press("ScrollLock");
    await expect(page.locator(".link-bind").nth(1)).toContainText("Scroll Lock");
    await expect.poll(() => link.sent.filter(m => m.t === "keys").pop().keys.load).toBe("ScrollLock");
    await page.click('button[aria-label="Change Load Offered Layout"]');
    await page.keyboard.press("Delete");
    await expect(page.locator(".link-bind").nth(1)).toContainText("Not bound");
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("joi.shipDetect")).binds.load)).toBe(null);
  });

  test("a controller button can be Show Anyway", async ({ app, page }) => {
    const link = await helper(page);
    await app.open({ profile: hosas(), devices: [h.DEV.virpil()], storage: ON, query: "?edit" });
    await page.click('#toolbar [data-act="settings"]');
    await page.click("#panel .sec-t:has-text('Ship Detection')");
    await page.click('button[aria-label="Change Show Anyway"]');
    await h.play(page, h.press(0, 0, 4));
    await expect(page.locator(".link-bind").first()).toContainText("button 5");
    await page.evaluate(() => setEditing(false));
    link.send(FOOT); await expect.poll(() => hidden(page), { timeout: 4000 }).toBe(true);
    await h.play(page, h.press(0, 0, 4));
    await expect.poll(() => hidden(page)).toBe(false);
  });

  test("tampered settings fall back to safe defaults", async ({ app, page }) => {
    await app.open({ storage: { "joi.shipDetect": JSON.stringify({ on: true, agreed: false, mode: "<b>", custom: { foot: "explode" }, binds: { show: { key: "javascript:" }, load: { pad: 5 } } }) } });
    expect(await page.evaluate(() => linkCfg)).toEqual({ on: false, agreed: false, mode: "auto",
      custom: { pilot: "switch", nolayout: "keep", foot: "hide", menu: "hide", crew: "hide", ground: "show" }, binds: { show: null, load: null, pause: null }, keys: true, mouse: false });
  });
});
