// Every widget draws with Verseglass (AdobeWan, 2026-12-27: "Be sure the colors and everything are tied to verseglass
// tokens. That should be a global requirement"). A maker's colors are written once, in the inlined Verseglass makers block;
// how strongly each part of a widget shows comes from the --vg-gauge-*, --vg-bevel-*, --vg-key-* and --vg-heat-* tokens.
const { test, expect, readFixture } = require("./fixtures/app");
const fs = require("fs"), path = require("path");
const HTML = fs.readFileSync(path.join(__dirname, "..", "StayOnTarget.html"), "utf8");
const VALID = JSON.parse(readFixture("valid.json"));

test("each maker's colors are written once, in the Verseglass block, and the themes and the editor both read them", async ({ app, page }) => {
  expect(HTML.match(/verseglass:makers \d+\.\d+\.\d+ start/g)).toHaveLength(1);
  const rest = HTML.replace(/\/\* verseglass:maker-borders [\s\S]*?\/\* verseglass:makers end \*\//, "").toLowerCase();
  await app.open({ profile: VALID, query: "?edit" });
  const makers = await page.evaluate(() => MFG_THEMES.map(t => ({ ...t, vg: Verseglass.maker(t.id) })));
  expect(makers).toHaveLength(17);
  for (const { id, colors, border, vg } of makers) {
    expect({ ...colors, border }, id).toEqual({ primary: vg.colors.text, accent: vg.colors.accent, background: vg.colors.fill, border: vg.colors.outline });
    expect(rest, `${id}'s accent is copied outside the Verseglass block`).not.toContain(`"${vg.colors.accent.toLowerCase()}"`);
  }
  // No two makers share a palette: consolidating never blends one maker into another.
  expect(new Set(makers.map(m => JSON.stringify([m.colors, m.border]))).size).toBe(17);
  const editor = await page.evaluate(() => MFG_THEMES.map(t => { applyThemeTo(t, [], true); const s = getComputedStyle(document.documentElement);
    return [t.id, s.getPropertyValue("--vg-accent-default").trim(), s.getPropertyValue("--vg-text-accent").trim(), s.getPropertyValue("--vg-focus-ring").trim()]; }));
  for (const [id, accent, text, focus] of editor) {
    const vg = makers.find(m => m.id === id).vg;
    expect([accent, text], id).toEqual([vg.accent.default, vg.accent.text]);
    expect(focus.toUpperCase(), id).toBe(["argo", "banu", "drake", "greycat"].includes(id) ? "#EAF6FB" : "#FFD84D");   // gold would match a warm accent
  }
});

test("the canvas reads its strengths from the tokens", async ({ app, page }) => {
  await app.open({ profile: VALID });
  const g = await page.evaluate(() => GAUGE);
  const numbers = Object.entries(g).filter(([, v]) => typeof v === "number");
  expect(numbers).toHaveLength(13);
  for (const [k, v] of numbers) expect(v > 0 && v < 1, k).toBe(true);
  for (const [k, v] of [...Object.entries(g.bevel), ...g.heat.map((v, i) => ["heat " + i, v])]) expect(v.length === 4 && v.every(Number.isFinite), k).toBe(true);
  for (const k of ["halo", "text", "onAccent", "white", "light", "fringeWarm", "fringeCool", "hardware"]) expect(g[k], k).toBeTruthy();
});

test("no widget style brings a color of its own", () => {
  const css = HTML.slice(HTML.indexOf("/* ---------- widgets ---------- */"), HTML.indexOf("/* Projector look: the widget is a hologram"));
  const own = css.split("\n").flatMap(l => (l.replace(/\/\*.*?\*\//g, "").match(/#[0-9a-f]{3,8}\b(?=[;,\s)])|rgba?\((?!\d+, ?\d+, ?\d+, ?0\))[^)]*\)/gi) || []).map(c => c + " in " + l.trim().slice(0, 80)));
  expect(own).toEqual([]);
});

// AdobeWan, 2026-12-27, asked whether the default accent and fonts should move to Verseglass: "All layouts, saved too".
test("a saved layout on the Default theme takes Verseglass's accent, and a color the pilot picked stays", async ({ app, page }) => {
  const OLD = "#4fd1ff", NEW = "#5fd8f5", colors = { accent: OLD, text: "#ffffff", bg: "#121212", bgAlpha: 100 };
  const button = (id, x, theme, more = {}) => ({ id, type: "button", x, y: 200, size: 1, label: id, button: 0, ...colors, ...(theme === undefined ? {} : { theme }), ...more });
  const saved = (theme, widgets, more = {}) => ({ ver: 3, savedAt: 1, settings: { accent: OLD, theme }, widgets, ...more });
  const load = async p => { await app.open({ profile: p, query: "?edit" }); return page.evaluate(() => [profile.settings.accent, ...profile.widgets.map(w => w.accent)]); };
  expect(await load(saved("default", [button("theme", 100, "default"), button("older", 300), button("picked", 500, ""), button("other", 700, "default", { accent: "#ff0000" })]))).toEqual([NEW, NEW, NEW, OLD, "#ff0000"]);
  // Every color picked by hand: the profile has no theme, and nothing moves.
  expect(await load(saved("", [button("a", 100, ""), button("b", 300)]))).toEqual([OLD, OLD, OLD]);
  // A profile that isn't open moves too, and a setup the pilot never changed still counts as unchanged.
  const got = await page.evaluate(([w, OLD]) => {
    const old = { ver: 3, savedAt: 1, settings: { accent: OLD, theme: "default" }, widgets: [w], layouts: { active: "one", list: [{ id: "one", name: "One" }, { id: "two", name: "Two", settings: { accent: OLD, theme: "default" }, widgets: [w] }] } };
    const n = normalize(old), two = n.layouts.list.find(e => e.id === "two");
    profile.widgets = [{ ...w, accent: OLD }]; stampSetup(); const before = activeLayout().made;
    profile.widgets = n.widgets; return { two: [two.settings.accent, two.widgets[0].accent], same: before === setupSig(), again: normalize(JSON.parse(JSON.stringify(n))).widgets[0].accent };
  }, [button("w", 100, "default"), OLD]);
  expect(got).toEqual({ two: [NEW, NEW], same: true, again: NEW });
});

test("a font the pilot chose for a widget stays, and the rest use Verseglass's typefaces", async ({ app, page }) => {
  await app.open({ profile: { ...VALID, widgets: VALID.widgets.map((w, i) => i ? w : { ...w, fonts: { title: { f: "segoe" } } }) } });
  const fonts = await page.evaluate(() => profile.widgets.slice(0, 2).map(w => getComputedStyle(runtime[w.id].root.querySelector(".title")).fontFamily));
  expect(fonts[0]).toMatch(/^"Segoe UI"/); expect(fonts[1]).toMatch(/^Barlow\b/);
});
