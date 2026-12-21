// AdobeWan, 2026-12-20: "Verify that each has a matching entry in Telemetry." Telemetry names a vehicle by its game
// class name (VehicleState.class_name) and localized name. tests/data/sc-vehicle-classes.json lists the game's
// vehicles as the Star Citizen Wiki's vehicle data gives them (fetched 2026-12-20; not read from the live game, so
// not verified on hardware). Every ship layout must match at least one of them, and every spaceship must find a layout.
const { test, expect } = require("./fixtures/app");
const DATA = require("./data/sc-vehicle-classes.json");
const NOT_FLYABLE = ["AEGS_Javelin", "VNCL_Mauler"];   // in concept, or the Vanduul's own capital ship

test("every ship layout matches a game vehicle, and every spaceship finds a layout", async ({ app, page }) => {
  await app.open({});
  const got = await page.evaluate(rows => {
    const out = rows.map(([cls, name, maker, space]) => ({ cls, space, id: (shipForSeat({ cls, name, maker }) || {}).id || null }));
    const used = new Set(out.map(o => o.id).filter(Boolean));
    return { noShip: ALL_SHIP_TEMPLATES.filter(t => !used.has(t.id)).map(t => t.id), noLayout: out.filter(o => o.space && !o.id).map(o => o.cls) };
  }, DATA.rows);
  expect(got.noShip).toEqual([]);
  expect(got.noLayout.sort()).toEqual([...NOT_FLYABLE].sort());
});
