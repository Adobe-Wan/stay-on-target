// The editor's look (Verseglass): Reduce Transparency is a Settings switch that survives a reload, the editor's
// accent follows the ship maker when every widget wears the same manufacturer Color Theme, and none of it touches
// the fonts the widgets draw with on stream.
const { test, expect, readFixture } = require("./fixtures/app");

const VALID = JSON.parse(readFixture("valid.json"));
// A stick driven by keys: it brings the Show Keys As choice.
const KEYED = { id: "keyed", type: "stick", x: 900, y: 900, label: "Strafe", axisNames: "strafe", axes: {}, inv: {}, push: { x: ["KeyA", "KeyD"], y: ["ControlLeft", "Space"] } };
const sw = (page, label) => page.locator(`#panel input[role=switch][aria-label="${label}"]`);
const rootVar = (page, name) => page.evaluate(n => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);
const panelStyle = page => page.evaluate(() => { const s = getComputedStyle(document.querySelector("#panel")); return { bg: s.backgroundColor, blur: s.backdropFilter }; });

test.describe("editor look", () => {
  test("Reduce transparency makes the panel opaque, and is still on after a reload", async ({ app, page }) => {
    await app.open({ profile: VALID, query: "?edit" });
    await page.evaluate(() => setSelection([], "settings"));
    expect(await page.evaluate(() => document.documentElement.dataset.vgTransparency)).toBeUndefined();
    expect(await panelStyle(page)).toEqual({ bg: "rgba(8, 17, 26, 0.92)", blur: "blur(12px) saturate(1.15)" });
    await expect(sw(page, "Reduce transparency")).not.toBeChecked();

    await sw(page, "Reduce transparency").click({ force: true });
    expect(await page.evaluate(() => document.documentElement.dataset.vgTransparency)).toBe("reduced");
    expect(await panelStyle(page)).toEqual({ bg: "rgb(8, 17, 26)", blur: "none" });
    await app.flushSave();
    expect((await app.storedProfile()).settings.reduceTransparency).toBe(true);

    await app.reload("?edit");
    expect(await page.evaluate(() => document.documentElement.dataset.vgTransparency)).toBe("reduced");
    await page.evaluate(() => setSelection([], "settings"));
    await expect(sw(page, "Reduce transparency")).toBeChecked();
    await sw(page, "Reduce transparency").click({ force: true });
    expect(await page.evaluate(() => document.documentElement.dataset.vgTransparency)).toBeUndefined();
    expect(await panelStyle(page)).toEqual({ bg: "rgba(8, 17, 26, 0.92)", blur: "blur(12px) saturate(1.15)" });
  });

  test("an unknown value in a saved profile falls back to the default", async ({ app, page }) => {
    await app.open({ profile: { ...VALID, settings: { ...VALID.settings, reduceTransparency: "yes please" } }, query: "?edit" });
    expect(await page.evaluate(() => profile.settings.reduceTransparency)).toBe(false);
    expect(await page.evaluate(() => document.documentElement.dataset.vgTransparency)).toBeUndefined();
  });

  test("the editor's accent follows a manufacturer theme on every widget, and lets go when they differ", async ({ app, page }) => {
    await app.open({ profile: VALID, query: "?edit" });
    expect(await page.evaluate(() => document.documentElement.dataset.vgTheme)).toBeUndefined();
    expect(await rootVar(page, "--vg-accent-default")).toBe("#5FD8F5");

    await page.evaluate(() => applyThemeTo(MFG_THEMES.find(t => t.id === "drake"), [], true));
    expect(await page.evaluate(() => document.documentElement.dataset.vgTheme)).toBe("drake");
    expect(await rootVar(page, "--vg-accent-default")).toBe("#E9A23B");
    await app.frames(15);   // past the button's 120 ms color transition
    const primary = await page.evaluate(() => getComputedStyle(document.querySelector("#toolbar button.primary")).backgroundColor);
    expect(primary).toBe("rgb(233, 162, 59)");

    // One widget on another theme: the chrome goes back to Verseglass cyan. Featured themes never set a maker either.
    await page.evaluate(() => { const w = profile.widgets.find(x => x.type === "stick"); applyThemeTo(FEATURED_THEMES[0], [w], false); });
    expect(await page.evaluate(() => document.documentElement.dataset.vgTheme)).toBeUndefined();
    expect(await rootVar(page, "--vg-accent-default")).toBe("#5FD8F5");
    await page.evaluate(() => applyThemeTo(FEATURED_THEMES.find(t => t.id === "avs"), [], true));
    expect(await page.evaluate(() => document.documentElement.dataset.vgTheme)).toBeUndefined();
  });

  test("the widgets and the editor share the design system's typefaces", async ({ app, page }) => {
    await app.open({ profile: VALID, query: "?edit" });
    expect(await rootVar(page, "--font")).toMatch(/^Barlow\b/);
    expect(await rootVar(page, "--mono")).toMatch(/^"JetBrains Mono"/);
    expect(await rootVar(page, "--vg-font-ui")).toMatch(/^Barlow, .*"Segoe UI"/);
    const [panelFont, readoutFont] = await page.evaluate(() => [getComputedStyle(document.querySelector("#panel")).fontFamily,
      getComputedStyle(document.querySelector(".widget .readout")).fontFamily]);
    expect(panelFont).toMatch(/^Barlow\b/);
    expect(readoutFont).toMatch(/^"JetBrains Mono"/);
    // The editor's rem is 16px at Editor text size 100%, so every token lands on the 4px grid.
    await page.evaluate(() => { profile.settings.uiScale = 1; applySettings(); });
    expect(await page.evaluate(() => document.documentElement.style.fontSize)).toBe("16px");
    expect(await page.evaluate(() => document.querySelector("#panel").getBoundingClientRect().width)).toBe(352);
  });

  // AdobeWan, 2026-12-29, of a note with no gap above it beside one with 4 px: "have verseglass incorporate a rule so things
  // like this don't happen in the future". Every note under a button group, on every editor screen, against every other.
  test("every note sits 4 px under its buttons, in one style, on every editor screen", async ({ app, page }) => {
    await app.open({ profile: { ...VALID, settings: { ...VALID.settings, uiScale: 1, hullShield: true, speedWall: true }, widgets: [...VALID.widgets, KEYED] }, query: "?edit" });
    const seen = [], look = async where => { await app.frames(2); seen.push(...(await page.evaluate(() => {
      const shown = e => e.getClientRects().length > 0, groups = [...document.querySelectorAll("#ui .tiles")].filter(shown).map(e => e.getBoundingClientRect());
      return [...document.querySelectorAll("#ui .hint, #ui small")].filter(e => shown(e) && e.textContent.trim() && !e.closest("button")).flatMap(e => {
        const r = e.getBoundingClientRect(), up = groups.filter(g => g.bottom <= r.top + 1 && g.right > r.left && g.left < r.right).sort((a, b) => b.bottom - a.bottom)[0], c = getComputedStyle(e);
        const gap = up ? Math.round((r.top - up.bottom) * 10) / 10 : 99;
        return gap < 12 ? [{ gap, style: [c.fontSize, c.lineHeight, c.color].join(" "), text: e.textContent.trim().slice(0, 40) }] : [];   // 12 and up: the next block, not this one's note
      });
    })).map(n => ({ where, ...n }))); };
    const open = () => page.evaluate(() => { for (const d of document.querySelectorAll("#panel [aria-expanded=false]")) d.click(); });
    await page.evaluate(() => toggleThemeWin(true)); await look("Theme window");
    await page.evaluate(() => { toggleThemeWin(false); setSelection([], "settings"); }); await open(); await look("Settings");
    for (const id of await page.evaluate(() => Object.values(Object.fromEntries(profile.widgets.map(w => [w.type, w.id]))))) for (const tab of ["layout", "style", "input"]) {
      await page.evaluate(([id, tab]) => { setSelection([id]); setPanelTab(tab); }, [id, tab]); await open(); await look(`${id}, ${tab}`);
    }
    expect(new Set(seen.map(n => n.where)).size, "screens with a note under buttons").toBeGreaterThan(3);
    expect(seen.filter(n => n.gap !== 4), "a note's gap").toEqual([]);
    expect([...new Set(seen.map(n => n.style))], "one note style").toHaveLength(1);
  });

  test("dialogs keep the same gaps: a note 4 px under its control, the buttons 16 px under what is above them", async ({ app, page }) => {
    await app.open({ profile: VALID, query: "?edit" });
    await page.evaluate(() => { profile.settings.uiScale = 1; applySettings(); });
    const gap = (above, below) => page.evaluate(([a, b]) => document.querySelector(b).getBoundingClientRect().top - document.querySelector(a).getBoundingClientRect().bottom, [above, below]);
    await page.evaluate(() => { confirmDialog({ title: "Delete This Profile?", body: "It goes for good.", ok: "Delete Profile" }); });
    expect(await gap("#confirm-body", "#confirm .foot"), "confirm").toBe(16);
    await page.keyboard.press("Escape"); await page.evaluate(() => copyDialog("profile.js", "text"));
    expect(await gap("#save-copy-text", "#save-copy-status"), "the note under the file's text").toBe(4);
    expect(await gap("#save-copy-status", "#save-copy .foot"), "save a copy").toBe(16);
    await page.click("#save-copy [data-copy=close]");
    await page.evaluate(() => { updates.offer = { version: "9.0.0", have: "3.2.0", size: 1e6, notes: [] }; openUpdate(); });
    expect(await gap("#update-say", "#update .btns"), "update").toBe(16);
  });

  test("the editor's own spacing and type sit on the 4 px grid", () => {
    const css = require("fs").readFileSync(require("./fixtures/app").APP_PATH, "utf8").split("\n"), from = css.findIndex(l => l.startsWith("html { font-size: 16px; }")), to = css.findIndex((l, i) => i > from && l.startsWith("</style>"));
    expect(from).toBeGreaterThan(0); expect(to).toBeGreaterThan(from);
    const off = css.slice(from, to).flatMap((l, i) => [...l.matchAll(/(?<![\w-])((?:margin|padding)(?:-\w+)*|(?:row-|column-)?gap|font-size|line-height)\s*:\s*([^;}]+)/g)]
      .filter(m => [...m[2].replace(/var\([^)]*\)/g, "").matchAll(/(-?\d*\.?\d+)(px|rem)\b/g)].some(([, n, u]) => { const px = Math.abs(n * (u === "px" ? 1 : 16)); return px > 2 && px % 4 && !(m[1] === "font-size" && px === 14); }))
      .map(m => `line ${from + i + 1}: ${m[0]}`));
    expect(off).toEqual([]);
  });
});
