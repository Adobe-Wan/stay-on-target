// End to end, without the game: the real Stay On Target Link (link/, built) and StarDeck's mock game
// (link/examples/mock_game.rs, a loop of Gladius pilot, on foot, gunner, Avenger pilot, menu), with this page
// connecting over the real localhost WebSocket. Runs only when LINK_E2E=1 and both are running:
//   cargo run --release --example mock_game  ->  prints 127.0.0.1:<port>
//   STAYONTARGET_LINK_PASSPHRASE=mock StayOnTarget-Link --game 127.0.0.1:<port>
//   LINK_E2E=1 npx playwright test tests/link-e2e.spec.js
const { test, expect } = require("./fixtures/app");

test.skip(!process.env.LINK_E2E, "needs the helper and the mock game running (LINK_E2E=1)");
test.setTimeout(90_000);

test("the page follows the mock game through the real helper: switch, hide, show", async ({ app, page }) => {
  const VID = "VPC Alpha Prime R (Vendor: 3344 Product: 0138)";
  const st = (id, label, axisNames, x, axes) => ({ id, type: "stick", label, axisNames, x, y: 900, match: VID, nth: 0, axes, inv: {} });
  await app.open({ profile: { ver: 3, savedAt: 1, settings: {}, widgets: [st("a", "Strafe", "strafe", 700, { x: 0, y: 1 }), st("b", "Pitch / Yaw", "flight", 1000, { x: 2, y: 3 })] },
    storage: { "joi.shipDetect": JSON.stringify({ on: true, agreed: true }) } });
  const seen = new Set();
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline && seen.size < 4) {
    const s = await page.evaluate(() => ({ status: link.status, sit: linkSituation(link.seat), hidden: link.hidden, preset: activeLayout().preset || "" }));
    if (s.sit === "pilot" && s.preset === "ship-aegis-gladius" && !s.hidden) seen.add("gladius");
    if (s.sit === "foot" && s.hidden) seen.add("foot hidden");
    if (s.sit === "crew" && s.hidden) seen.add("gunner hidden");
    if (s.sit === "pilot" && s.preset === "ship-aegis-avenger-titan" && !s.hidden) seen.add("avenger");
    await page.waitForTimeout(250);
  }
  expect([...seen].sort()).toEqual(["avenger", "foot hidden", "gladius", "gunner hidden"]);
});
