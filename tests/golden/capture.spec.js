// The picture of the cockpit behind the editor: taken from OBS or loaded from a file, seen only while editing.
const path = require("path");
const { test, expect, gp } = require("./support/golden");
const { captureFromObs, backgroundChoice, background } = require("./support/editor");
const { fakeObs, jpeg } = require("./support/obs");
const PROFILE = require("./data/pilot-profile.json");
const SHOT = path.join(__dirname, "..", "fixtures", "payloads", "ref.png");

// OBS is running with its WebSocket server on and no password; "SC Window" is the game's capture, on air.
async function withObs(g, page) {
  const obs = await fakeObs(page, {});
  await g.open({ devices: [gp.DEV.virpil()], profile: PROFILE }); await g.settle();
  const red = await jpeg(page, "#c03030");
  obs.set({ image: n => n === "SC Window" ? red : null });
  return { obs, red };
}

test.describe("capture from OBS", () => {
  test("capturing puts the game's picture behind the editor", async ({ g, page }) => {
    const { red } = await withObs(g, page);
    await captureFromObs(page);
    await expect.poll(() => background(page), { timeout: 15_000 }).toContain(red.slice(0, 60));
  });

  test("it asks OBS for the capture source that is on air, never the overlay itself or a webcam", async ({ g, page }) => {
    const { obs, red } = await withObs(g, page);
    await captureFromObs(page);
    await expect.poll(() => background(page), { timeout: 15_000 }).toContain(red.slice(0, 60));
    expect([...new Set(obs.shots())]).toEqual(["SC Window"]);
  });

  test("the captured picture is still behind the editor after a restart, and viewers never see it", async ({ g, page }) => {
    const { red } = await withObs(g, page);
    await captureFromObs(page);
    await expect.poll(() => background(page), { timeout: 15_000 }).toContain(red.slice(0, 60));
    await g.reopen();
    await g.settle();
    expect(await background(page)).toContain(red.slice(0, 60));
    await g.reopen({ edit: false, obs: true });
    expect(await background(page), "overlay mode shows no background").toBe("");
  });

  test("with OBS not running, capture says it can't reach OBS and the editor keeps working", async ({ g, page }) => {
    const obs = await fakeObs(page, { down: true });
    await g.open({ devices: [gp.DEV.virpil()], profile: PROFILE }); await g.settle();
    obs.set({ down: true });
    await captureFromObs(page).catch(() => {});
    await expect(page.locator("#obs-dlg")).toContainText(/can't reach OBS|isn't answering|isn't open|not running/i);
    await page.keyboard.press("Escape");
    await g.drag("Boost", 80, 0);
    expect((await g.see("Boost")).visible).toBe(true);
  });
});

test.describe("your own screenshot", () => {
  test("Load My Own Screenshot puts the chosen picture behind the editor, and it stays after a restart", async ({ g, page }) => {
    await g.open({ profile: PROFILE }); await g.settle();
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), backgroundChoice(page, "Load My Own Screenshot")]);
    await chooser.setFiles(SHOT);
    await expect.poll(() => background(page)).toContain("data:image/");
    const shown = await background(page);
    await g.reopen(); await g.settle();
    expect(await background(page)).toBe(shown);
  });

  test("the background can be turned off", async ({ g, page }) => {
    await g.open({ profile: PROFILE }); await g.settle();
    expect(await background(page), "a sample cockpit is shown to start with").not.toBe("");
    await backgroundChoice(page, /^No (Screenshot|Background)$/);
    await expect.poll(() => background(page)).toBe("");
  });
});
