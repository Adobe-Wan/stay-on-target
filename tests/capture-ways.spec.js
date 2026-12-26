// The three ways Capture Cockpit gets a picture of the game, and which one each place offers:
//   - a normal browser: Pick the Game Window (the browser's own picker), From OBS, Paste a Screenshot
//   - inside OBS (window.obsstudio): From OBS and Paste only, since the page can't see other windows there
// AdobeWan's 2026-12-15 test: Capture Cockpit and Capture Now both opened OBS's password form, and nothing could
// capture the game itself. These tests pin the fix.
const { test, expect } = require("./fixtures/app");

const background = page => page.evaluate(() => document.body.style.backgroundImage);
const closeWelcome = page => page.evaluate(() => closeWelcome());

// The browser's screen picker, faked: hands back a stream of a canvas filled with `color`, reporting the surface the
// pilot picked ("window", "monitor" or "browser") and the window's title. `cancel` acts like closing the picker.
async function fakePicker(page, { surface = "window", label = "Star Citizen", color = "#c03030", cancel = false } = {}) {
  await page.evaluate(({ surface, label, color, cancel }) => {
    window.__picks = 0; window.__stopped = 0;
    navigator.mediaDevices.getDisplayMedia = async () => {
      window.__picks++;
      if (cancel) throw new DOMException("Permission denied", "NotAllowedError");
      const c = document.createElement("canvas"); c.width = 320; c.height = 180;
      const g = c.getContext("2d"), paint = () => { g.fillStyle = color; g.fillRect(0, 0, 320, 180); };
      paint(); const timer = setInterval(paint, 30);
      const stream = c.captureStream(30), track = stream.getVideoTracks()[0];
      const get = track.getSettings.bind(track);
      track.getSettings = () => ({ ...get(), displaySurface: surface });
      Object.defineProperty(track, "label", { value: label });
      const stop = track.stop.bind(track);
      track.stop = () => { window.__stopped++; clearInterval(timer); stop(); };
      return stream;
    };
  }, { surface, label, color, cancel });
}
const isRed = page => page.evaluate(() => new Promise(res => {
  const src = (document.body.style.backgroundImage.match(/url\("(.*)"\)/) || [])[1];
  if (!src) return res(false);
  const img = new Image();
  img.onload = () => { const c = document.createElement("canvas"); c.width = 4; c.height = 4; const g = c.getContext("2d"); g.drawImage(img, 0, 0, 4, 4); const d = g.getImageData(1, 1, 1, 1).data; res(d[0] > 150 && d[1] < 90); };
  img.onerror = () => res(false); img.src = src;
}));

test.describe("in a normal browser", () => {
  test("first Capture Cockpit opens the Capture dialog on Pick the Game Window, never OBS's password", async ({ app, page }) => {
    await app.open({ query: "?edit" }); await closeWelcome(page);
    await page.click("#capture-btn");
    await expect(page.locator("#obs-dlg")).toHaveClass(/open/);
    await expect(page.locator("#cap-way-window input")).toBeChecked();
    await expect(page.locator("#obs-pw")).toBeHidden();
    await expect(page.locator("#obs-port")).toBeHidden();
    await expect(page.locator("#obs-go")).toHaveText("Pick Window");
    await expect(page.locator("#cap-obs-note")).toBeHidden();
  });

  test("Pick Window captures the game window straight away, stops sharing, and is remembered", async ({ app, page }) => {
    await app.open({ query: "?edit" }); await closeWelcome(page);
    await fakePicker(page);
    await page.click("#capture-btn");
    await page.click("#obs-go");
    await expect(page.locator("#toast")).toHaveText("Captured Star Citizen.");
    expect(await isRed(page)).toBe(true);
    expect(await page.evaluate(() => [window.__picks, window.__stopped, localStorage.getItem("joi.capture")])).toEqual([1, 1, "window"]);
    expect(await page.evaluate(() => localStorage.getItem("joi.reference"))).toMatch(/^data:image\/jpeg;base64,/);
    // Next time: no dialog, straight to the browser's picker.
    await page.evaluate(() => toast(""));
    await page.click("#capture-btn");
    await expect(page.locator("#obs-dlg")).not.toHaveClass(/open/);
    await expect.poll(() => page.evaluate(() => window.__picks)).toBe(2);
    // The menu offers a way to change it, and no second capture button.
    await page.click("#bg-menu-btn");
    await expect(page.locator("#bg-menu")).toContainText("Change How You Capture");
    await expect(page.locator("#bg-menu")).not.toContainText("Capture Now");
    await expect(page.locator("#bg-menu")).not.toContainText("Connect to OBS");
  });

  test("Entire Screen counts down so the pilot can switch to the game", async ({ app, page }) => {
    await app.open({ query: "?edit", storage: { "joi.capture": "window" } }); await closeWelcome(page);
    await fakePicker(page, { surface: "monitor" });
    await page.click("#capture-btn");
    await expect(page.locator("#toast")).toContainText("Switch to your game. Capturing in 5 s");
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.__stopped)).toBe(0);
    await expect(page.locator("#toast")).toHaveText("Captured your screen.", { timeout: 8000 });
    expect(await isRed(page)).toBe(true);
  });

  test("a browser tab is refused, a closed picker says nothing was shared, a black window explains why", async ({ app, page }) => {
    await app.open({ query: "?edit", storage: { "joi.capture": "window" } }); await closeWelcome(page);
    const before = await background(page);
    await fakePicker(page, { surface: "browser" });
    await page.click("#capture-btn");
    await expect(page.locator("#toast")).toContainText("That's a browser tab");
    await fakePicker(page, { cancel: true });
    await page.click("#capture-btn");
    await expect(page.locator("#toast")).toHaveText("Capture canceled. Nothing was shared.");
    await fakePicker(page, { color: "#000000" });
    await page.click("#capture-btn");
    await expect(page.locator("#toast")).toContainText("came back black");
    expect(await background(page)).toBe(before);
    expect(await page.evaluate(() => window.__stopped)).toBe(1);   // sharing stopped even though nothing was kept
  });
});

test.describe("inside OBS", () => {
  const inObs = page => page.addInitScript(() => { window.obsstudio = { pluginVersion: "2.24.0" }; });

  test("no window picker; with OBS's WebSocket server off it falls back to Paste, with no password prompt", async ({ app, page }) => {
    await inObs(page);
    await page.routeWebSocket(/^ws:\/\/localhost:4455\/?$/, ws => ws.close({ code: 1006 }));
    await app.open({ query: "?edit" }); await closeWelcome(page);
    await page.click("#capture-btn");
    await expect(page.locator("#cap-way-window")).toBeHidden();
    await expect(page.locator("#cap-obs-note")).toBeVisible();
    await expect(page.locator("#cap-way-paste input")).toBeChecked();
    await expect(page.locator("#cap-obs-state")).toHaveText(/isn't answering/);
    await expect(page.locator("#obs-pw")).toBeHidden();
    await expect(page.locator("#obs-err")).toBeHidden();
    await expect(page.locator("#cap-paste")).toBeFocused();
  });

  test("with an OBS WebSocket password, it stays on Paste and only says OBS wants one: no password form", async ({ app, page }) => {
    await inObs(page);
    await page.routeWebSocket(/^ws:\/\/localhost:4455\/?$/, ws => {
      ws.send(JSON.stringify({ op: 0, d: { obsWebSocketVersion: "5.5.0", rpcVersion: 1, authentication: { salt: "c2FsdA==", challenge: "Y2hhbGxlbmdl" } } }));
    });
    await app.open({ query: "?edit" }); await closeWelcome(page);
    await page.click("#capture-btn");
    await expect(page.locator("#cap-obs-state")).toHaveText(/asks for its WebSocket password/);
    await expect(page.locator("#cap-way-paste input")).toBeChecked();
    await expect(page.locator("#obs-pw")).toBeHidden();
    await expect(page.locator("#obs-err")).toBeHidden();
    await expect(page.locator("#cap-paste")).toBeFocused();
    // Choosing From OBS is what brings the password field.
    await page.click("#cap-way-obs");
    await expect(page.locator("#obs-pw")).toBeVisible();
  });

  test("with OBS's WebSocket server on and no password, From OBS is ready at once", async ({ app, page }) => {
    await inObs(page);
    await page.routeWebSocket(/^ws:\/\/localhost:4455\/?$/, ws => {
      ws.send(JSON.stringify({ op: 0, d: { obsWebSocketVersion: "5.5.0", rpcVersion: 1 } }));
      ws.onMessage(raw => {
        const m = JSON.parse(raw);
        if (m.op === 1) return ws.send(JSON.stringify({ op: 2, d: { negotiatedRpcVersion: 1 } }));
        const reply = d => ws.send(JSON.stringify({ op: 7, d: { requestType: m.d.requestType, requestId: m.d.requestId, requestStatus: { result: true, code: 100 }, responseData: d } }));
        if (m.d.requestType === "GetInputList") reply({ inputs: [{ inputName: "SC Window", inputKind: "window_capture", unversionedInputKind: "window_capture" }] });
        else ws.send(JSON.stringify({ op: 7, d: { requestType: m.d.requestType, requestId: m.d.requestId, requestStatus: { result: false, code: 702, comment: "no" } } }));
      });
    });
    await app.open({ query: "?edit" }); await closeWelcome(page);
    await page.click("#capture-btn");
    await expect(page.locator("#cap-way-obs input")).toBeChecked();
    await expect(page.locator("#obs-go")).toHaveText("Capture in 5 s");
    await expect(page.locator("#obs-pw")).toBeHidden();
    await expect(page.locator("#obs-source")).toHaveValue("SC Window");
  });
});

test("a pasted screenshot becomes the background, from the dialog's box or anywhere in the editor", async ({ app, page }) => {
  await app.open({ query: "?edit" }); await closeWelcome(page);
  const paste = (target, color) => page.evaluate(async ([target, color]) => {
    const c = document.createElement("canvas"); c.width = 1920; c.height = 1080;
    const g = c.getContext("2d"); g.fillStyle = color; g.fillRect(0, 0, 1920, 1080);
    const blob = await new Promise(r => c.toBlob(r, "image/png"));
    const dt = new DataTransfer(); dt.items.add(new File([blob], "image.png", { type: "image/png" }));
    const el = target ? document.querySelector(target) : document.body;
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  }, [target, color]);
  await page.click("#capture-btn");
  await page.click("#cap-way-paste");
  await expect(page.locator("#obs-go")).toBeHidden();
  await page.click("#cap-paste");
  await paste("#cap-paste", "#c03030");
  await expect(page.locator("#obs-dlg")).not.toHaveClass(/open/);
  await expect(page.locator("#toast")).toHaveText("Captured your screenshot.");
  expect(await isRed(page)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem("joi.capture"))).toBe("paste");
  expect(await page.evaluate(() => localStorage.getItem("joi.reference"))).toMatch(/^data:image\/jpeg;base64,/);   // re-encoded small enough to keep
  // Anywhere on the stage works too, without opening anything.
  await page.evaluate(() => { localStorage.removeItem("joi.reference"); document.body.style.backgroundImage = ""; });
  await paste(null, "#c03030");
  await expect.poll(() => isRed(page)).toBe(true);
  // Text pasted into the box changes nothing and says what's wrong.
  await page.click("#capture-btn");
  await page.evaluate(() => { const dt = new DataTransfer(); dt.setData("text/plain", "hello"); document.querySelector("#cap-paste").dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); });
  await expect(page.locator("#obs-err")).toHaveText(/wasn't a picture/);
  await expect(page.locator("#cap-paste")).toHaveText("Click here, then press Ctrl+V");
});

test("the 21:9 sample shows its real shape on a 16:9 screen instead of a crop that looks like the 16:9 one", async ({ app, page }) => {
  await app.open({ query: "?edit" }); await closeWelcome(page);
  await expect.poll(() => page.evaluate(() => availableSamples.length)).toBeGreaterThanOrEqual(2);
  await page.click("#bg-menu-btn");
  await page.getByRole("menuitemradio", { name: /21:9/ }).click();
  const css = await page.evaluate(() => { const s = getComputedStyle(document.body); return [s.backgroundSize, s.backgroundRepeat, s.backgroundImage]; });
  expect(css[0]).toBe("contain");
  expect(css[1]).toBe("no-repeat");
  expect(css[2]).toContain("21by9.jpg");
});

test.describe("in a small window", () => {
  test.use({ viewport: { width: 960, height: 600 } });
  test("Cancel and the main button stay in view whichever way is picked", async ({ app, page }) => {
    await page.routeWebSocket(/^ws:\/\/localhost:4455\/?$/, ws => ws.close({ code: 1006 }));
    await app.open({ query: "?edit" }); await closeWelcome(page);
    await page.click("#capture-btn");
    for (const way of ["window", "obs", "paste"]) {
      await page.click("#cap-way-" + way);
      for (const b of ['[data-obs="cancel"]', "#obs-go"]) if (await page.locator("#obs-dlg " + b).isVisible())
        await expect(page.locator("#obs-dlg " + b), `${way} ${b}`).toBeInViewport({ ratio: 1 });
    }
    // Try Again keeps the keyboard where it was when OBS still doesn't answer.
    await page.click("#cap-way-obs");
    await page.locator("#obs-go", { hasText: "Try Again" }).click();
    await expect(page.locator("#obs-go")).toBeFocused();
  });
});
