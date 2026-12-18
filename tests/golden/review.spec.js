// Review: the session heatmap and the per-widget numbers a pilot reads after a flight.
const { test, expect, gp } = require("./support/golden");
const PROFILE = require("./data/pilot-profile.json");
const RIG = [gp.DEV.virpil(), gp.DEV.virpil(), gp.DEV.trudder()];
const openReview = async (g, page) => {
  await g.open({ devices: RIG, profile: PROFILE }); await g.settle();
  await page.locator("#toolbar button", { hasText: /^Review$/ }).click();
  await page.waitForTimeout(1000);                                        // devices have sat untouched for a moment
};
const row = (page, name) => page.locator("#panel .review-list .row", { hasText: name });

test.describe("review", () => {
  test("Review lists every stick and pedal widget, each with no movement before the pilot flies", async ({ g, page }) => {
    await openReview(g, page);
    for (const l of ["Strafe", "Pitch / Yaw", "Pedals"]) await expect(row(page, l), l).toContainText("No movement yet");
  });

  test("after the stick is held at a stop, its line reports time at the stops; an untouched widget still says no movement", async ({ g, page }) => {
    await openReview(g, page);
    await g.set(0, { axes: { 0: 1, 1: -1 } }, 40);                         // left stick held in a corner
    await g.set(0, { axes: { 0: 0, 1: 0 } }, 40);                          // and back at rest
    await g.set(0, { axes: { 0: 0.3 } }, 4);
    await expect(row(page, "Strafe")).not.toContainText("No movement yet");
    await expect(row(page, "Strafe")).toContainText(/\d+\s*%/);
    await expect(row(page, "Pitch / Yaw")).toContainText("No movement yet");
  });

  test("Show Heatmap turns the heatmap on and the button becomes Hide Heatmap; H does the same", async ({ g, page }) => {
    await openReview(g, page);
    await page.locator("#panel button", { hasText: "Show Heatmap" }).click();
    await expect(page.locator("#panel button", { hasText: "Hide Heatmap" })).toBeVisible();
    await g.key("h");
    await expect(page.locator("#panel button", { hasText: "Show Heatmap" })).toBeVisible();
  });

  test("Reset starts the session's numbers again", async ({ g, page }) => {
    await openReview(g, page);
    await g.set(0, { axes: { 0: 1 } }, 40);
    await g.set(0, { axes: { 0: 0 } }, 20);
    await g.set(0, { axes: { 0: 0.2 } }, 4);
    await g.set(0, { axes: { 0: 0 } }, 4);
    await expect(row(page, "Strafe")).not.toContainText("No movement yet");
    await page.locator("#panel button", { hasText: /^Reset$/ }).click();
    await page.waitForTimeout(1500);                                      // it must stay reset, not only flash
    await expect(row(page, "Strafe")).toContainText("No movement yet");
  });
});
