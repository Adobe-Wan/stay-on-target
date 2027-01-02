// "Can there be an update indicator when you open it in not-edit mode?" (AdobeWan, 2026-12-27). Link says which build of the
// page it was downloaded with. Link and OBS's status are simulated here: not verified on hardware.
const { test, expect, APP_BUILD } = require("./fixtures/app");

const LAYOUT = { ver: 3, savedAt: 1, settings: { background: "solid" }, widgets: [{ id: "s", x: 100, y: 700, type: "stick", label: "S", axes: {}, inv: {} }] };
const storage = { "joi.shipDetect": JSON.stringify({ on: true, agreed: true, mode: "custom", custom: { pilot: "none", nolayout: "keep", foot: "show", crew: "show", menu: "show" } }) };
const says = (page, build) => page.routeWebSocket(/^ws:\/\/localhost:2943\/?$/, ws => {
  ws.onMessage(() => {}); ws.send(JSON.stringify({ t: "hello", v: 1, app: "Stay On Target Link", ver: "3.0.0", ...(build ? { page: build } : {}) })); ws.send(JSON.stringify({ t: "status", s: "waiting" }));
});
const connected = page => expect.poll(() => page.evaluate(() => link.status)).toBe("waiting");
const obs = (page, status) => page.addInitScript(s => { window.obsstudio = { pluginVersion: "2.24", getStatus: cb => setTimeout(() => cb(s), 0) }; }, status);
const QUIET = { streaming: false, recording: false, recordingPaused: false, replaybuffer: false, virtualcam: false };

test("same download: nothing is said, on the overlay or in the editor", async ({ app, page }) => {
  await says(page, APP_BUILD); await app.open({ profile: LAYOUT, storage }); await connected(page); await app.frames(10);
  await expect(page.locator("#ingame-hint")).toBeHidden();
  await page.evaluate(() => setEditing(true)); await expect(page.locator("#link-chip")).toHaveText("Waiting for Star Citizen");
});

test("an older Link: the overlay says so for a few seconds, once, and the editor's chip keeps saying it", async ({ app, page }) => {
  await says(page, ""); await app.open({ profile: LAYOUT, storage });
  const hint = page.locator("#ingame-hint");
  await expect(hint).toBeVisible(); await expect(hint).toContainText("Update needed: an older Stay On Target Link is running");
  await page.evaluate(() => setEditing(true)); await expect(hint).toBeHidden(); await expect(page.locator("#link-chip")).toHaveText("Update Needed");
  expect(await page.evaluate(() => { setLinkStatus("passphrase"); return [linkChipText(), /Regenerate the passphrase.*Update needed/.test(linkStatusLine())]; }), "the passphrase comes first").toEqual(["Check Telemetry", true]);
  await page.evaluate(() => { setEditing(false); updateHide(); updateHint(); }); await expect(hint).toBeHidden();
});

test("in OBS: said only while OBS isn't live, gone as soon as it goes live, and it names the refresh", async ({ app, page }) => {
  await says(page, "abc123"); await obs(page, QUIET); await app.open({ profile: LAYOUT, storage });
  const hint = page.locator("#ingame-hint");
  await expect(hint).toContainText("come from different downloads"); await expect(hint).toContainText("Refresh cache of current page");
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("obsStreamingStarting"))); await expect(hint).toBeHidden();
});

for (const live of ["streaming", "recording", "replaybuffer", "virtualcam"]) test(`in OBS: viewers never see it (${live})`, async ({ app, page }) => {
  await says(page, ""); await obs(page, { ...QUIET, [live]: true }); await app.open({ profile: LAYOUT, storage }); await connected(page); await app.frames(10);
  await expect(page.locator("#ingame-hint")).toBeHidden();
  await page.evaluate(() => setEditing(true)); await expect(page.locator("#link-chip")).toHaveText("Update Needed");
});

test("In-Game: the note at launch says it", async ({ app, page }) => {
  await page.addInitScript(() => { window.ipc = { postMessage() {} }; });
  await says(page, ""); await app.open({ profile: LAYOUT, storage, query: "?ingame" });
  await expect(page.locator("#ingame-hint")).toContainText("open Stay On Target In-Game again");
});

// Viewers see what the editor shows: OBS's Interact window and the stream are one page. Edit Mode says so while OBS is live.
test("in OBS: Edit Mode says that viewers can see the editor while OBS is live, and only then", async ({ app, page }) => {
  await obs(page, QUIET); await page.addInitScript(() => { window.obsstudio.getStatus = cb => setTimeout(() => cb(window.now || { streaming: false, recording: false }), 0); });
  await app.open({ profile: LAYOUT, query: "?edit" }); const note = page.locator("#link-note"), LIVE = "You're live: viewers can see the editor.";
  const goes = (what, on) => page.evaluate(([what, on]) => { window.now = { streaming: false, recording: false, virtualcam: false, [what.toLowerCase()]: on }; window.dispatchEvent(new CustomEvent("obs" + what + (on ? "Started" : "Stopped"))); }, [what, on]);
  await app.frames(10); await expect(note).toBeHidden();
  for (const what of ["Streaming", "Recording", "Virtualcam"]) { await goes(what, true); await expect(note).toHaveText(LIVE); await goes(what, false); await expect(note).toBeHidden(); }
  await goes("Streaming", true); await page.evaluate(() => setEditing(false)); await expect(note, "never on the overlay").toBeHidden();
  await page.evaluate(() => setEditing(true)); await expect(note).toBeVisible();
  const at = await page.evaluate(() => { const n = document.querySelector("#link-note").getBoundingClientRect(), t = document.querySelector("#toolbar").getBoundingClientRect(); return [n.top - t.bottom >= 4, document.elementFromPoint(n.left + n.width / 2, n.top + n.height / 2).id !== "link-note"]; });
  expect(at, "clear of the toolbar, and clicks go through it").toEqual([true, true]);
});

for (const [name, query] of [["a normal browser", "?edit"], ["In-Game", "?ingame&edit"]]) test(`${name}: nothing about viewers`, async ({ app, page }) => {
  if (name === "In-Game") { await page.addInitScript(() => { window.ipc = { postMessage() {} }; }); await obs(page, { ...QUIET, streaming: true }); }
  await app.open({ profile: LAYOUT, query }); await app.frames(10); await expect(page.locator("#link-note")).toBeHidden();
});
