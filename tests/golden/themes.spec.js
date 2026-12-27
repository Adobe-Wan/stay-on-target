// Color themes: one click colors every widget like a ship maker's MFDs, and the choice is saved.
// data/themes-v1.14.0.json holds the colors AdobeWan approved for release v1.14.0, read from that build's
// widgets after choosing each theme (see README.md for how it was recorded).
// 2026-12-15: AdobeWan approved new colors for five makers, re-measured from in-game screenshots, and said yes to
// updating them here: Aegis Dynamics (text, background), Anvil Aerospace (background), Drake Interplanetary (text),
// Mirai (accent, text, background) and Roberts Space Industries (background).
// 2026-12-26: AdobeWan approved new Origin Jumpworks colors (accent, background), re-measured from six Origin cockpits.
// 2026-12-27: AdobeWan chose Verseglass's cyan for the Default theme's accent, "All layouts, saved too" (was #4fd1ff).
// Every other entry is still v1.14.0's.
const fs = require("fs");
const path = require("path");
const { test, expect, gp } = require("./support/golden");
const { chooseTheme } = require("./support/editor");
const PROFILE = require("./data/pilot-profile.json");
const DATA = path.join(__dirname, "data", "themes-v1.14.0.json");
const APPROVED = fs.existsSync(DATA) ? JSON.parse(fs.readFileSync(DATA, "utf8")) : {};
const NAMES = ["Default", "Avenger Squadron", "Aegis Dynamics", "Anvil Aerospace", "AopoA", "ARGO Astronautics", "Banu Souli", "Consolidated Outland",
  "Crusader Industries", "Drake Interplanetary", "Esperia", "GATAC Manufacture", "Greycat Industrial", "Grey's Market", "Kruger Intergalactic",
  "Mirai", "MISC", "Origin Jumpworks", "Roberts Space Industries"];
const start = async g => { await g.open({ devices: [gp.DEV.virpil()], profile: PROFILE }); await g.settle(); };
// The colors a widget is drawn with: highlight, text and background.
const colors = (page, label) => page.evaluate(label => {
  const w = profile.widgets.find(o => o.label === label), st = runtime[w.id].root.style;
  return { accent: st.getPropertyValue("--accent").trim().toLowerCase(), text: st.getPropertyValue("--wtext").trim().toLowerCase(), bg: st.getPropertyValue("--wbg").replace(/\s+/g, "").toLowerCase() };
}, label);

test.describe("color themes", () => {
  test("choosing a maker's theme recolors every widget, and the colors are still there after a restart", async ({ g, page }) => {
    await start(g);
    const before = await colors(page, "Strafe");
    await chooseTheme(page, "Drake Interplanetary");
    const drake = await colors(page, "Strafe");
    expect(drake).not.toEqual(before);
    for (const l of ["Pitch / Yaw", "Pedals", "Boost"]) expect(await colors(page, l), l).toEqual(drake);
    await g.reopen({ edit: false, obs: true });
    for (const l of ["Strafe", "Pitch / Yaw", "Pedals", "Boost"]) expect(await colors(page, l), l + " after reopening").toEqual(drake);
  });

  test("Default puts the neutral colors back", async ({ g, page }) => {
    await start(g);
    const before = await colors(page, "Strafe");
    await chooseTheme(page, "Drake Interplanetary");
    await chooseTheme(page, "Default");
    expect(await colors(page, "Strafe")).toEqual(before);
  });

  test("a theme change is one Ctrl+Z away from undone", async ({ g, page }) => {
    await start(g);
    const before = await colors(page, "Strafe");
    await chooseTheme(page, "Origin Jumpworks");
    await g.key("Control+z");
    expect(await colors(page, "Strafe")).toEqual(before);
  });

  test("every theme gives the colors approved for v1.14.0", async ({ g, page }) => {
    await start(g);
    const got = {};
    for (const name of NAMES) { await chooseTheme(page, name); got[name] = await colors(page, "Strafe"); }
    if (process.env.GOLDEN_RECORD) fs.writeFileSync(DATA, JSON.stringify(got, null, 2) + "\n");
    else expect(got).toEqual(APPROVED);
  });
});
