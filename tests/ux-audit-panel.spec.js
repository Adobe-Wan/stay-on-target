// The widget panel and Settings after the October 2026 UX audit: a focus ring that stays distinct under warm ship-maker
// themes, section edges in one accent, one name per look and per binding action, a Display section in Settings,
// value readouts big enough to hit, and quiet buttons that line up with the content above them.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");
const { openMore } = require("./fixtures/panel");

const VID = h.DEV.virpil().id;
const stick = (o = {}) => ({ id: "s1", type: "stick", x: 400, y: 300, label: "Stick", match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {}, ...o });
const base = (widgets, extra = {}) => ({ ver: 2, savedAt: 1, settings: { background: "solid", bgColor: "#24303c" }, widgets, ...extra });
const edit = (page, ids, mode) => page.evaluate(([ids, mode]) => { setEditing(true); setSelection(ids, mode); }, [ids, mode]);
const openAll = async page => { await openMore(page); await page.evaluate(() => { for (const t of document.querySelectorAll('#panel .sec-t[aria-expanded="false"]')) t.click(); }); };
// The widget panel shows one tab at a time: run fn on each tab the panel has and join what it returns.
const TABS = ["layout", "style", "input"];
async function eachTab(page, fn, { open = false } = {}) {
  const out = [];
  for (const t of TABS) {
    if (!(await page.locator("#ptab-" + t).count())) continue;
    await page.evaluate(t => setPanelTab(t), t);
    if (open) await openAll(page);
    out.push(...[].concat(await fn(t)));
  }
  return out;
}

const STEEL_50 = "rgb(234, 246, 251)", AMBER_FOCUS = "rgb(255, 216, 77)";
const OK = "rgb(69, 226, 155)", WARN = "rgb(255, 182, 63)", VIOLET = "rgb(181, 156, 255)";

// R02: under a warm maker the accent is amber or yellow, so the ring turns near white; cool themes keep amber.
async function focusedToolbarRing(page) {
  await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); });
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    if (await page.evaluate(() => !!document.activeElement.closest("#toolbar") && document.activeElement.tagName === "BUTTON")) break;
  }
  return page.evaluate(() => { const b = document.activeElement, cs = getComputedStyle(b);
    return { inBar: !!b.closest("#toolbar"), fv: b.matches(":focus-visible"), style: cs.outlineStyle, color: cs.outlineColor }; });
}
for (const [theme, ring] of [["drake", STEEL_50], ["argo", STEEL_50], ["banu", STEEL_50], ["", AMBER_FOCUS], ["aegis", AMBER_FOCUS]]) {
  test(`focus ring on the ${theme || "default"} theme is ${ring === STEEL_50 ? "near white" : "amber"} and differs from the selected tile`, async ({ app, page }) => {
    await app.open({ profile: base([stick({ theme }), stick({ id: "s2", x: 800, theme })]), devices: [h.DEV.virpil()], query: "?edit" });
    await edit(page, [], "settings");
    expect(await page.evaluate(() => document.documentElement.dataset.vgTheme || "")).toBe(theme);
    const f = await focusedToolbarRing(page);
    expect(f).toMatchObject({ inBar: true, fv: true, style: "solid", color: ring });
    const tile = await page.locator('#panel button.on, #panel button[aria-pressed="true"]').first().evaluate(b => getComputedStyle(b).borderTopColor);
    expect(tile).not.toBe(f.color);
    const primary = await page.locator("#toolbar button.primary").first().evaluate(b => getComputedStyle(b).backgroundColor);
    expect(primary).not.toBe(f.color);
  });
}

// R05: family eyebrows stay, but every section edge is the accent or a neutral line; green and amber mean status only.
test("section edges in the stick panel use the accent or a neutral line, never a status color or violet", async ({ app, page }) => {
  await app.open({ profile: base([stick({ match: undefined, axes: {} })]), devices: [h.DEV.virpil()], query: "?transparent" });
  await edit(page, ["s1"]);
  await expect(page.locator("#panel .fam")).not.toHaveCount(0);
  const check = async open => {
    const edges = await eachTab(page, () => page.evaluate(() => [...document.querySelectorAll("#panel .sec, #panel .fam")].map(e => {
      const cs = getComputedStyle(e), a = getComputedStyle(e, "::after"), b = getComputedStyle(e, "::before"), ico = e.querySelector(".sec-t .ico");
      return { name: e.textContent.trim().slice(0, 24), colors: [cs.borderLeftColor, cs.borderTopColor, cs.color, a.backgroundColor, b.backgroundColor, ico ? getComputedStyle(ico).color : ""] };
    })), { open });
    expect(edges.length).toBeGreaterThan(8);
    for (const e of edges) for (const c of e.colors) expect([OK, WARN, VIOLET], e.name).not.toContain(c);
    return edges;
  };
  await check(false);
  await check(true);
  // Real status keeps its color.
  await expect(page.locator("#panel .bind-row .hint")).toHaveText("Not bound yet");
  expect(await page.locator("#panel .bind-row .hint").evaluate(e => getComputedStyle(e).color)).toBe(WARN);
  expect(await page.content()).not.toMatch(/#B59CFF/i);
});

// R07: Flat is the Style (Flat or Projector) and nothing else; the first Screens look is Straight On.
test("Cockpit Look: Flat is only the Style, the default screen look is Straight On, and Reset Look restores both", async ({ app, page }) => {
  await app.open({ profile: base([stick()]), devices: [h.DEV.virpil()], query: "?transparent" });
  await edit(page, ["s1"]);
  await page.evaluate(() => setPanelTab("style"));
  await openMore(page);
  const look = page.locator("#sec-look");
  const head = page.locator('#panel .sec-t[aria-controls="sec-look"]');
  await head.click();
  await expect(page.locator('#panel [aria-label="Display mode"] button')).toHaveText(["Flat", "Projector"]);
  const screens = look.locator('.looks[aria-label="Screens"] .look-tile');
  await expect(screens.first()).toHaveAttribute("aria-label", "Straight On");
  await expect(screens.first()).toHaveText("Straight On");
  await expect(screens.first()).toHaveAttribute("aria-pressed", "true");
  await expect(look.locator(".look-tile", { hasText: /^Flat$/ })).toHaveCount(0);
  // They draw their own corner marks, so the shared cut corner stays off them.
  expect(await screens.first().evaluate(b => [getComputedStyle(b).clipPath, getComputedStyle(b, "::after").width, getComputedStyle(b, "::after").height])).toEqual(["none", "12px", "12px"]);
  await expect(head.locator(".sum")).toHaveText("Flat · Straight On");
  await look.locator('.look-tile[aria-label="Left Screen"]').click();
  await expect(page.locator('#panel .sec-t[aria-controls="sec-look"] .sum')).toHaveText("Flat · Left Screen");
  await expect(page.locator("#sec-look button", { hasText: "Reset to" })).toHaveCount(0);
  await page.locator("#sec-look button", { hasText: "Reset Look" }).click();
  await expect(page.locator('#panel .sec-t[aria-controls="sec-look"] .sum')).toHaveText("Flat · Straight On");
  await expect(page.locator('#sec-look .look-tile[aria-label="Straight On"]')).toHaveAttribute("aria-pressed", "true");
  expect(app.consoleErrors).toEqual([]);
});

// R08: one verb. Bind when there is no input, Rebind when there is; the Device and Key sections point at it instead
// of repeating it under another name, and the dialog it opens says the same word.
test("binding has one name: Bind or Rebind under the name, no Detect Device or Detect Again anywhere", async ({ app, page }) => {
  const key = { id: "k1", type: "button", x: 900, y: 300, label: "W", key: "KeyW", shape: "keycap" };
  await app.open({ profile: base([stick({ match: undefined, axes: {} }), stick({ id: "s2", x: 700 }), key]), devices: [h.DEV.virpil()], query: "?transparent" });
  const noDetect = () => eachTab(page, async () => {
    await expect(page.locator("#panel button", { hasText: /Detect/ })).toHaveCount(0);
    expect(await page.locator("#panel").innerText()).not.toMatch(/Detect (Device|Again)/);
    return [];
  }, { open: true });   // ends on the Input tab, where the Device or Key section is
  await edit(page, ["s1"]);
  await expect(page.locator("#panel .bind-row button")).toHaveText("Bind");
  await noDetect();
  await expect(page.locator("#sec-device")).toContainText("press Bind under the name");
  await expect(page.locator("#sec-device button")).toHaveCount(0);
  await page.locator("#panel .bind-row button").click();
  await expect(page.locator("#wizard")).toContainText("Bind");
  expect(await page.locator("#wizard").innerText()).not.toMatch(/Detect Device|Rebind/);
  await page.evaluate(() => closeWizard());
  await edit(page, ["s2"]);
  await expect(page.locator("#panel .bind-row button")).toHaveText("Rebind");
  await noDetect();
  await expect(page.locator("#sec-device")).toContainText("press Rebind under the name");
  await page.locator("#panel .bind-row button").click();
  await expect(page.locator("#wizard")).toContainText("Rebind");
  await page.evaluate(() => closeWizard());
  await edit(page, ["k1"]);
  await expect(page.locator("#panel .bind-row button")).toHaveText("Rebind");
  await noDetect();
  await expect(page.locator("#sec-device")).toContainText("press Rebind under the name");
  // The queue keeps its own name.
  await edit(page, [], "home");
  await expect(page.locator("#panel button", { hasText: "Bind Inputs" })).toHaveCount(1);
  expect(app.consoleErrors).toEqual([]);
});

// R09: a readability switch is not a size: Display holds Editor text size and Reduce transparency.
test("Settings has a Display section with Editor text size and Reduce transparency, and Size keeps only size", async ({ app, page }) => {
  await app.open({ profile: base([stick()]), devices: [h.DEV.virpil()], query: "?transparent" });
  await edit(page, [], "settings");
  const secs = await page.evaluate(() => [...document.querySelectorAll("#panel .sec")].map(s => ({ name: s.querySelector(".sec-t .name").textContent, open: !s.querySelector(".sec-b").hidden, text: s.querySelector(".sec-b").textContent })));
  const names = secs.map(s => s.name);
  // Grouped by what a setting changes: the editor (Editing, Display), the overlay (Size, Performance, Page Background),
  // Star Citizen (Ship Detection, telemetry build plan 2026-12-19; first since AdobeWan's go on 2026-12-20), the app.
  expect(await page.evaluate(() => [...document.querySelectorAll("#panel .fam")].map(e => e.textContent))).toEqual(["Star Citizen", "Editor", "Overlay", "App"]);
  expect(names.slice(0, 8)).toEqual(["Ship Detection", "Field of View", "Experimental Features", "Editing", "Display", "Size", "Performance", "Page Background"]);   // Ship Detection first since 2026-12-20; Experimental Features asked for by AdobeWan, 2026-12-28; Field of View too, 2026-12-29
  expect(names).not.toContain("Color Theme");   // colors live in the toolbar's Theme window
  const size = secs.find(s => s.name === "Size"), display = secs.find(s => s.name === "Display");
  expect(display.open).toBe(true);
  expect(display.text).toContain("Editor text size"); expect(display.text).toContain("Reduce transparency");
  expect(size.text).toContain("Fit overlay to screen size");
  expect(size.text).not.toContain("Editor text size"); expect(size.text).not.toContain("Reduce transparency");
  // The switch still works from its new place, and Display remembers being closed.
  await page.locator("#sec-s-display").getByRole("switch", { name: "Reduce transparency" }).click({ force: true });
  expect((await app.profile()).settings.reduceTransparency).toBe(true);
  await page.locator('#panel .sec-t[aria-controls="sec-s-display"]').click();
  await app.reload("?edit");
  await edit(page, [], "settings");
  await expect(page.locator("#sec-s-display")).toBeHidden();
  await expect(page.locator("#sec-s-size")).toBeVisible();
});

// R15: click-to-type slider values are at least 24 px targets, and their rows stay on the 4 px grid.
test("every slider value button in the stick panel is at least 24 px tall, on the 4 px grid, and typing does not shift the row", async ({ app, page }) => {
  await app.open({ profile: base([stick()]), devices: [h.DEV.virpil()], query: "?transparent" });
  await edit(page, ["s1"]);
  const vals = await eachTab(page, () => page.evaluate(() => [...document.querySelectorAll("#panel .srow .val")].filter(b => b.offsetParent).map(b => ({
    label: b.getAttribute("aria-label"), h: b.getBoundingClientRect().height, w: b.getBoundingClientRect().width, top: b.parentNode.getBoundingClientRect().height }))), { open: true });
  await page.evaluate(() => setPanelTab("layout"));
  expect(vals.length).toBeGreaterThanOrEqual(10);
  for (const v of vals) {
    expect(v.h, v.label).toBeGreaterThanOrEqual(24);
    expect(v.w, v.label).toBeGreaterThanOrEqual(24);
    expect(v.top % 4, v.label + " row height " + v.top).toBe(0);
  }
  const i = await page.evaluate(() => [...document.querySelectorAll("#panel .srow")].findIndex(r => r.querySelector(".val") && r.offsetParent));
  const row = page.locator("#panel .srow").nth(i);
  const before = await row.evaluate(r => r.getBoundingClientRect().height);
  await row.locator(".val").click();
  await expect(row.locator("input.val-in")).toBeFocused();
  expect(await row.evaluate(r => r.getBoundingClientRect().height)).toBe(before);
  await page.keyboard.press("Escape");
  await expect(row.locator(".val")).toBeFocused();
});

// R16: quiet buttons in a section have no box, so their text lines up with the section's content edge.
test("quiet reset buttons in panel sections start at the content edge and keep a full-height target", async ({ app, page }) => {
  await app.open({ profile: base([stick({ boxW: 320, boxH: 320 }), stick({ id: "s2", x: 800 })]), devices: [h.DEV.virpil()], query: "?transparent" });
  for (const ids of [["s1"], ["s1", "s2"]]) {
    await edit(page, ids);
    await page.evaluate(() => setProjector(selectedWidgets(), true));
    await page.evaluate(() => renderPanel());
    const bs = await eachTab(page, () => page.evaluate(() => [...document.querySelectorAll("#panel .sec-b button.subtle")].filter(b => b.offsetParent).map(b => {
      const body = b.closest(".sec-b"), r = document.createRange(); r.selectNodeContents(b);
      const label = [...body.children].find(c => c.offsetParent && !c.classList.contains("actions"));
      return { t: b.textContent, text: r.getBoundingClientRect().left, edge: body.getBoundingClientRect().left, label: label.getBoundingClientRect().left, h: b.getBoundingClientRect().height };
    })), { open: true });
    expect(bs.map(b => b.t)).toEqual(expect.arrayContaining(["Fit to Content", "Reset Layout", "Reset Effects", "Reset Look", "Reset Projector"].filter(t => ids.length === 1 || t !== "Fit to Content")));
    for (const b of bs) {
      expect(Math.abs(b.text - b.edge), b.t).toBeLessThanOrEqual(1);
      expect(Math.abs(b.text - b.label), b.t + " vs the content above").toBeLessThanOrEqual(1);
      expect(b.h, b.t).toBeGreaterThanOrEqual(36);
    }
  }
});
