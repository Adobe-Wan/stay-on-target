// Profiles: the file a pilot downloads must bring the whole setup back, and layouts saved by every earlier
// release must still open.
const fs = require("fs");
const path = require("path");
const { test, expect, gp } = require("./support/golden");
const { openProfiles } = require("./support/editor");
const PROFILE = require("./data/pilot-profile.json");
const RIG = [gp.DEV.virpil(), gp.DEV.virpil(), gp.DEV.trudder()];
const OLD = path.join(__dirname, "..", "fixtures", "profiles");
// What must come back: where each widget is, what it is called and what it is bound to.
const essentials = ws => ws.map(w => ({ type: w.type, label: w.label, x: w.x, y: w.y, match: w.match, nth: w.nth, axes: w.axes, inv: w.inv, key: w.key }));
const download = async (page, name) => {
  const [dl] = await Promise.all([page.waitForEvent("download"), page.locator("#panel button", { hasText: name }).first().click()]);
  return fs.readFileSync(await dl.path(), "utf8");
};

test.describe("profiles", () => {
  test("Download .json saves the layout and every binding", async ({ g, page }) => {
    await g.open({ devices: RIG, profile: PROFILE }); await g.settle();
    await openProfiles(page);
    const file = JSON.parse(await download(page, "Download .json"));
    expect(essentials(file.widgets)).toEqual(essentials(PROFILE.widgets));
  });

  test("a downloaded profile imported on a fresh browser brings the same setup back, and it works", async ({ g, page }, info) => {
    await g.open({ devices: RIG, profile: PROFILE }); await g.settle();
    await g.drag("Boost", 96, -64);
    const mine = essentials(await g.widgets());
    await openProfiles(page);
    const file = info.outputPath("my-profile.json");
    fs.writeFileSync(file, await download(page, "Download .json"));
    // A fresh browser: nothing saved, so the welcome opens.
    await g.forgetEverything();
    await g.reopen();
    expect(await g.widgets()).toEqual([]);
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator("#welcome").getByRole("button", { name: "Import a Profile" }).click()]);
    await chooser.setFiles(file);
    await expect.poll(async () => essentials(await g.widgets())).toEqual(mine);
    await g.set(1, { axes: { 0: 1 } });
    expect((await g.see("Pitch / Yaw")).percents).toContain(100);
  });

  test("Download profile.js saves a backup file that holds the profile", async ({ g, page }) => {
    await g.open({ devices: RIG, profile: PROFILE }); await g.settle();
    await openProfiles(page);
    const text = await download(page, "Download profile.js");
    expect(text).toMatch(/^\s*(\/\/[^\n]*\n\s*)*window\.[A-Z_]+_PROFILE\s*=/);
    for (const l of ["Strafe", "Pitch / Yaw", "Pedals", "Boost"]) expect(text).toContain(JSON.stringify(l));
  });

  test("a second profile starts empty, and switching back shows the first one untouched", async ({ g, page }) => {
    await g.open({ devices: RIG, profile: PROFILE }); await g.settle();
    const mine = essentials(await g.widgets());
    await openProfiles(page);
    await page.locator("#panel button", { hasText: /^\+ (New|Blank) Profile$/ }).click();
    await g.frames(3);
    expect(await g.widgets()).toEqual([]);
    await openProfiles(page);
    await page.locator("#panel button", { hasText: /^My Profile/ }).first().click();
    await g.frames(3);
    expect(essentials(await g.widgets())).toEqual(mine);
  });

  for (const f of fs.readdirSync(OLD).filter(f => f.endsWith(".json")).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))) {
    test(`a layout saved by ${f.replace(".json", "")} still opens with all its widgets on screen`, async ({ g }) => {
      const old = JSON.parse(fs.readFileSync(path.join(OLD, f), "utf8"));
      await g.open({ devices: RIG, profile: old, edit: false, obs: true });
      const ws = await g.widgets();
      expect(ws.map(w => [w.type, w.label])).toEqual(old.widgets.map(w => [w.type, w.label]));
      for (const w of ws) expect((await g.see(w.label)).visible, w.label).toBe(true);
    });
  }
});
