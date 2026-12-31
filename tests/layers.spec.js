// AdobeWan's Beta5 feedback (2026-12-16), each point pinned:
//   - "the bounding boxes in v5 are still around the entire component, not the input itself": the hover frame, the
//     selection frame and the resize handles wrap the input area (the stick's grid, the bar, the dial);
//   - "incorporate ... the layer list. Layer names will be the Labels applied to the widgets": a Layers panel on the
//     left, a row per widget named by its Label, groups folded open with their members indented, top row in front;
//   - from the plan AdobeWan said yes to: a right-click menu whose items all repeat something the editor already
//     has (so it counts like a hotkey under the one-way-in rule), and one Pick button that takes a color from the
//     captured cockpit picture.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

const VID = h.DEV.virpil().id;
const stick = (o = {}) => ({ id: "s1", type: "stick", x: 400, y: 300, label: "Stick", match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {}, ...o });
const base = widgets => ({ ver: 3, savedAt: 1, settings: { background: "solid", bgColor: "#24303c" }, widgets });
// Drawing order back to front: Strafe, Pitch / Yaw (the two sticks, grouped), Roll, Unbound.
const four = () => base([
  stick({ id: "a", label: "Strafe", group: "g1" }), stick({ id: "b", x: 800, label: "Pitch / Yaw", nth: 1, group: "g1" }),
  { id: "c", type: "axis", x: 1100, y: 300, label: "Roll", match: VID, nth: 0, axes: { a: 2 }, inv: {} },
  stick({ id: "d", x: 400, y: 600, label: "Spare", match: undefined, axes: {} })]);
const open = async (app, page, profile = four()) => { await app.open({ profile, devices: [h.DEV.virpil(), h.DEV.virpil()], query: "?edit" }); await expect(page.locator("#layers")).toBeVisible(); };
const rows = page => page.evaluate(() => [...document.querySelectorAll("#layers .lrow")].map(r => (r.matches(".group") ? "group:" : r.matches(".member") ? "member:" : "") + r.querySelector(".nm").textContent));
const order = page => page.evaluate(() => profile.widgets.map(w => w.id).join(""));
const sel = page => page.evaluate(() => [...selected].sort().join(""));
const row = (page, id) => page.locator(`#layers .lrow[data-id="${id}"]`);
const menu = page => page.evaluate(() => [...document.querySelectorAll("#ctx button")].map(b => b.childNodes[0].textContent + (b.querySelector("kbd") ? " [" + b.querySelector("kbd").textContent + "]" : "")));
const rect = (page, sel) => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, sel);

test.describe("the frame wraps the input, not the box around the labels", () => {
  test("hover and selection outline the stick's grid; the resize handles sit on its corners", async ({ app, page }) => {
    await open(app, page);
    const root = '#stage .widget[data-id="d"]', area = root + " .inp-area";
    const out = s => page.evaluate(s => { const c = getComputedStyle(document.querySelector(s)); return c.outlineStyle + " " + c.outlineWidth; }, s);
    await page.evaluate(() => setSelection(["c"]));
    await page.hover(area);
    expect(await out(root)).toMatch(/^none/);
    expect(await out(area)).toBe("solid 1px");
    await page.evaluate(() => setSelection(["d"]));
    expect(await out(root)).toMatch(/^none/);
    expect(await out(area)).toBe("solid 2px");
    const a = await rect(page, area), rz = await rect(page, "#resize"), whole = await rect(page, root);
    for (const k of ["x", "y", "w", "h"]) expect(Math.abs(a[k] - rz[k]), k).toBeLessThanOrEqual(1);
    expect(whole.h).toBeGreaterThan(a.h + 8);   // the name and values are outside the frame
  });
});

test.describe("Layers panel", () => {
  test("on the left, a row per widget named by its Label, front on top, group members indented", async ({ app, page }) => {
    await open(app, page);
    expect(await rows(page)).toEqual(["Spare", "Roll", "group:Group of 2", "member:Pitch / Yaw", "member:Strafe"]);
    const box = await rect(page, "#layers"), panel = await rect(page, "#panel");
    expect(box.x + box.w).toBeLessThan(panel.x);
    expect(box.x).toBeLessThan(100);
    const left = await page.evaluate(() => [...document.querySelectorAll("#layers .lrow .nm")].map(n => Math.round(n.getBoundingClientRect().left)));
    expect(left[3]).toBeGreaterThan(left[2]);
    expect(left[3]).toBe(left[4]);
    // The home panel no longer lists the same widgets a second time.
    expect(await page.evaluate(() => [...document.querySelectorAll("#panel h4")].some(e => e.textContent === "On Screen"))).toBe(false);
    // A new Label is the layer's new name.
    await page.evaluate(() => { profile.widgets.find(w => w.id === "c").label = "Twist"; rebuildAll(); renderPanel(); });
    expect((await rows(page))[1]).toBe("Twist");
    // The dot says bound, not bound yet, or not connected.
    expect(await page.evaluate(() => [...document.querySelectorAll("#layers .lrow[data-id]")].map(r => r.dataset.id + ":" + ((r.querySelector(".dot") || {}).className || "")))).toEqual(
      expect.arrayContaining([expect.stringMatching(/^d:dot /), expect.stringMatching(/^a:/)]));
    expect(await row(page, "d").getAttribute("title")).not.toBe(await row(page, "a").getAttribute("title"));
  });

  test("a group folds; click, Ctrl+click and Shift+click select; the canvas selection lights its row", async ({ app, page }) => {
    await open(app, page);
    await page.click("#layers [data-fold]");
    expect(await rows(page)).toEqual(["Spare", "Roll", "group:Group of 2"]);
    await page.click("#layers [data-fold]");
    expect((await rows(page)).length).toBe(5);
    await row(page, "d").click();
    expect(await sel(page)).toBe("d");
    await row(page, "c").click({ modifiers: ["Control"] });
    expect(await sel(page)).toBe("cd");
    await row(page, "c").click({ modifiers: ["Control"] });
    expect(await sel(page)).toBe("d");
    await row(page, "d").click();
    await row(page, "b").click({ modifiers: ["Shift"] });   // from Spare down to Pitch / Yaw, through the group row
    expect(await sel(page)).toBe("abcd");
    await row(page, "c").click();
    await row(page, "d").click({ modifiers: ["Shift"] });   // and upward
    expect(await sel(page)).toBe("cd");
    await page.click("#layers .lrow.group");
    expect(await sel(page)).toBe("ab");
    await row(page, "a").click();   // one member alone, from the list
    expect(await sel(page)).toBe("a");
    await page.evaluate(() => setSelection(["c"]));
    await expect(row(page, "c")).toHaveClass(/sel/);
    await expect(row(page, "a")).not.toHaveClass(/sel/);
    await expect(row(page, "c")).toHaveAttribute("aria-selected", "true");
  });

  test("hovering a row outlines its widget's input on the canvas", async ({ app, page }) => {
    await open(app, page);
    await row(page, "c").hover();
    await expect(page.locator('#stage .widget[data-id="c"]')).toHaveClass(/layer-hover/);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('#stage .widget[data-id="c"] .inp-area')).outlineStyle)).toBe("solid");
    await page.locator("#layers .lrow.group").hover();
    await expect(page.locator('#stage .widget[data-id="c"]')).not.toHaveClass(/layer-hover/);
    await expect(page.locator("#stage .widget.layer-hover")).toHaveCount(0);
    await expect(page.locator('#picks .gpick.over[data-group="g1"]')).toHaveCount(1);   // one box round the group
  });

  test("dragging a row changes what is in front; Ctrl+] and Ctrl+[ do it from the keyboard; undo puts it back", async ({ app, page }) => {
    await open(app, page);
    expect(await order(page)).toBe("abcd");
    const drag = async (from, to, pos) => {
      const a = await from.boundingBox(), b = await to.boundingBox();
      await from.dragTo(to, { sourcePosition: { x: a.width / 2, y: a.height / 2 }, targetPosition: { x: b.width / 2, y: pos === "above" ? 3 : b.height - 3 } });
    };
    await drag(row(page, "c"), row(page, "d"), "above");   // Roll above Spare: Roll is now in front
    expect(await order(page)).toBe("abdc");
    expect((await rows(page))[0]).toBe("Roll");
    await drag(row(page, "c"), row(page, "a"), "below");   // Roll below Strafe: at the very back
    expect(await order(page)).toBe("cabd");
    await drag(page.locator("#layers .lrow.group"), row(page, "d"), "above");   // the whole group in front of everything
    expect(await order(page)).toBe("cdab");
    await page.keyboard.press("Control+z");
    expect(await order(page)).toBe("cabd");
    await page.evaluate(() => setSelection(["c"]));
    await page.mouse.move(800, 100);
    await page.keyboard.press("Control+]");
    expect(await order(page)).toBe("abdc");
    await page.keyboard.press("Control+[");
    expect(await order(page)).toBe("cabd");
    // What is in front is drawn last, so it is on top where two widgets overlap.
    expect(await page.evaluate(() => [...document.querySelectorAll("#stage .widget")].map(e => e.dataset.id).join(""))).toBe("cabd");
    await app.flushSave();
    expect((await app.profile()).widgets.map(w => w.id).join("")).toBe("cabd");
  });

  test("double-click or F2 renames a layer, which is the widget's Label", async ({ app, page }) => {
    await open(app, page);
    await row(page, "c").dblclick();
    await page.locator("#layers input").fill("Left Twist");
    await page.keyboard.press("Enter");
    expect((await rows(page))[1]).toBe("Left Twist");
    expect(await page.evaluate(() => profile.widgets.find(w => w.id === "c").label)).toBe("Left Twist");
    await expect(page.locator('#stage .widget[data-id="c"]')).toContainText("Left Twist");
    await page.evaluate(() => setSelection(["c"]));
    await page.mouse.move(800, 100);
    await page.keyboard.press("F2");   // with the widget selected on the canvas
    await page.locator("#layers input").fill("Nope");
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => profile.widgets.find(w => w.id === "c").label)).toBe("Left Twist");
    await expect(page.locator("#layers input")).toHaveCount(0);
  });

  // Spec 2026-12-18: P stays the right panel; the Layers drawer has its own handle and key (Shift+L, as L is Live).
  test("P hides the right panel only; the drawer's handle and Shift+L close Layers; no widgets, no Layers; the overlay never shows it", async ({ app, page }) => {
    await open(app, page);
    await page.mouse.move(800, 100);
    await page.keyboard.press("p");
    await expect(page.locator("#panel")).toBeHidden();
    await expect(page.locator("#layers")).toBeInViewport();
    await page.keyboard.press("p");
    await page.keyboard.press("Shift+L");
    await expect(page.locator("#layers")).not.toBeInViewport();
    await expect(page.locator("#layers-handle")).toHaveAttribute("aria-expanded", "false");
    await page.click("#layers-handle");
    await expect(page.locator("#layers")).toBeInViewport();
    expect(await page.evaluate(() => localStorage.getItem("joi.layersClosed"))).toBe("0");
    await page.evaluate(() => setEditing(false));
    await expect(page.locator("#layers")).toBeHidden();
    await page.evaluate(() => { setEditing(true); setSelection(profile.widgets.map(w => w.id)); deleteSelected(); });
    await expect(page.locator("#layers")).toBeHidden();
  });

  for (const vp of [{ width: 1280, height: 720 }, { width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
    test(`at ${vp.width}x${vp.height} Layers stays clear of the toolbar and the side panel`, async ({ app, page }) => {
      await page.setViewportSize(vp);
      await open(app, page);
      const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      const l = await rect(page, "#layers");
      expect(hit(l, await rect(page, "#toolbar"))).toBe(false);
      expect(hit(l, await rect(page, "#panel"))).toBe(false);
      expect(l.y + l.h).toBeLessThanOrEqual(vp.height);
      expect(l.w % 4).toBe(0);
    });
  }
});

test.describe("right-click menu", () => {
  test("on a widget: it is selected and the menu lists quick options, each a shortcut for what the editor already has", async ({ app, page }) => {
    await open(app, page);
    await page.click('#stage .widget[data-id="c"] .inp-area', { button: "right" });
    expect(await sel(page)).toBe("c");
    await expect(page.locator("#ctx")).toBeVisible();
    expect(await menu(page)).toEqual(["Rebind", "Rename [F2]", "Duplicate [Ctrl+D]", "Bring to Front [Ctrl+]]", "Send to Back [Ctrl+[]", "Remove [Del]"]);
    // One way in: whatever the menu offers without a key beside it is a button in the side panel too.
    const panel = await page.evaluate(() => [...document.querySelectorAll("#panel button")].map(b => b.textContent.trim()));
    expect(panel).toEqual(expect.arrayContaining(["Rebind", "Duplicate", "Remove"]));
    await page.keyboard.press("Escape");
    await expect(page.locator("#ctx")).toBeHidden();
    expect(await sel(page)).toBe("c");
    // A widget that was never bound offers Bind.
    await page.click('#stage .widget[data-id="d"] .inp-area', { button: "right" });
    expect((await menu(page))[0]).toBe("Bind");
    await page.mouse.click(800, 120);   // a click elsewhere closes it
    await expect(page.locator("#ctx")).toBeHidden();
  });

  test("a group member: Ungroup and Select Just This Widget; several loose widgets: Group", async ({ app, page }) => {
    await open(app, page);
    await page.click('#stage .widget[data-id="a"] .inp-area', { button: "right" });
    expect(await sel(page)).toBe("ab");   // a click on a member selects its group, as a left click does
    expect(await menu(page)).toEqual(["Select Just This Widget", "Duplicate [Ctrl+D]", "Ungroup [Ctrl+Shift+G]", "Bring to Front [Ctrl+]]", "Send to Back [Ctrl+[]", "Remove [Del]"]);
    await page.click('#ctx button:has-text("Select Just This Widget")');
    expect(await sel(page)).toBe("a");
    await page.click('#stage .widget[data-id="b"] .inp-area', { button: "right" });
    await page.click('#ctx button:has-text("Ungroup")');
    expect(await page.evaluate(() => profile.widgets.filter(w => w.group).length)).toBe(0);
    expect(await rows(page)).toEqual(["Spare", "Roll", "Pitch / Yaw", "Strafe"]);
    await page.evaluate(() => setSelection(["c", "d"]));
    await page.click('#stage .widget[data-id="c"] .inp-area', { button: "right" });
    expect(await sel(page)).toBe("cd");   // right-click inside the selection keeps it
    expect(await menu(page)).toContain("Group [Ctrl+G]");
    await page.click('#ctx button:has-text("Group")');
    expect(await rows(page)).toEqual(["group:Group of 2", "member:Spare", "member:Roll", "Pitch / Yaw", "Strafe"]);
  });

  test("its items do what they say: Duplicate, Bring to Front, Send to Back, Remove, Rebind, Rename", async ({ app, page }) => {
    await open(app, page);
    // On a slim bar the resize handles cover most of the input once it is selected: a right-click there counts too.
    const pick = async (id, name) => { const r = await rect(page, `#stage .widget[data-id="${id}"] .inp-area`); await page.mouse.click(r.x + r.w / 2, r.y + r.h / 2, { button: "right" }); await page.click(`#ctx button:has-text("${name}")`); await expect(page.locator("#ctx")).toBeHidden(); };
    await pick("c", "Send to Back");
    expect(await order(page)).toBe("cabd");
    await pick("c", "Bring to Front");
    expect(await order(page)).toBe("abdc");
    await pick("c", "Duplicate");
    expect(await page.evaluate(() => profile.widgets.length)).toBe(5);
    expect((await rows(page)).filter(r => r === "Roll").length).toBe(2);
    await page.keyboard.press("Control+z");
    await pick("d", "Remove");
    expect(await order(page)).toBe("abc");
    await pick("c", "Rename");
    await page.locator("#layers input").fill("Twist");
    await page.keyboard.press("Enter");
    expect((await rows(page))[0]).toBe("Twist");
    await pick("c", "Rebind");
    expect(await page.evaluate(() => wiz && wiz.remap)).toBe("c");
  });

  test("on a layer row, and from the keyboard with Shift+F10", async ({ app, page }) => {
    await open(app, page);
    await row(page, "c").click({ button: "right" });
    expect(await sel(page)).toBe("c");
    expect(await menu(page)).toContain("Send to Back [Ctrl+[]");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    await page.locator("#layers .lrow.group").click({ button: "right" });
    expect(await sel(page)).toBe("ab");
    expect(await menu(page)).toContain("Ungroup [Ctrl+Shift+G]");
    await page.keyboard.press("Escape");
    await page.evaluate(() => setSelection(["d"]));
    await page.mouse.move(800, 100);
    await page.keyboard.press("Shift+F10");
    await expect(page.locator("#ctx")).toBeVisible();
    expect((await menu(page))[0]).toBe("Bind");
    const m = await rect(page, "#ctx");
    expect(m.x).toBeGreaterThanOrEqual(8);
    expect(m.y + m.h).toBeLessThanOrEqual(900);
  });

  test("it stays out of the way: not on empty canvas, not in the overlay, not while typing", async ({ app, page }) => {
    await open(app, page);
    await page.mouse.click(1000, 800, { button: "right" });
    await expect(page.locator("#ctx")).toBeHidden();
    await page.evaluate(() => setEditing(false));
    await page.click('#stage .widget[data-id="c"]', { button: "right", force: true });
    await expect(page.locator("#ctx")).toBeHidden();
  });
});

test.describe("Pick takes a color from the cockpit picture", () => {
  // A 320 x 180 picture: left half #204060, right half #c08040, with one stray white pixel in the right half.
  const capture = page => page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = 320; c.height = 180; const g = c.getContext("2d");
    g.fillStyle = "#204060"; g.fillRect(0, 0, 320, 180); g.fillStyle = "#c08040"; g.fillRect(160, 0, 160, 180); g.fillStyle = "#ffffff"; g.fillRect(240, 90, 1, 1);
    useCapture(c.toDataURL("image/png"), "from a test");
  });
  const openPop = async page => {
    await page.evaluate(() => setSelection(["c"]));
    await page.click('#panel button:has-text("Style")');
    await page.click('#panel button.sec-t:has-text("Color Theme")');
    await page.locator("#panel button.cpick").first().click();
    await expect(page.locator(".cpop")).toBeVisible();
  };

  test("one Pick button; a click on the picture sets the color to the average of a 5 x 5 patch", async ({ app, page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await open(app, page);
    await capture(page);
    await openPop(page);
    await expect(page.locator(".cpop button.drop")).toHaveCount(1);
    await expect(page.locator(".cpop button.drop")).toHaveText("Pick");
    await page.click(".cpop button.drop");
    await expect(page.locator("#pick")).toBeVisible();
    await page.mouse.move(1000, 200);   // right half of the picture, drawn 5x on a 1600 x 900 screen
    await expect(page.locator("#pick-loupe")).toBeVisible();
    await expect(page.locator("#pick-hex")).toHaveText("#C08040");
    await page.mouse.click(1000, 200);
    await expect(page.locator("#pick")).toBeHidden();
    await expect(page.locator(".cpop")).toBeVisible();   // the picker stays open with the new color in it
    await expect(page.locator(".cpop .hexin")).toHaveValue(/^#c08040$/i);
    // On the stray white pixel: 24 orange pixels and 1 white one average out, so the glint doesn't decide the color.
    await page.click(".cpop button.drop");
    await expect(page.locator("#pick")).toBeVisible();
    await page.mouse.click(240 * 5 + 2, 90 * 5 + 2);
    const hex = await page.locator(".cpop .hexin").inputValue();
    expect(hex.toLowerCase()).toBe("#c38548");
    // Esc cancels and changes nothing.
    await page.click(".cpop button.drop");
    await expect(page.locator("#pick")).toBeVisible();
    await page.mouse.move(300, 300);
    await expect(page.locator("#pick-hex")).toHaveText("#204060");
    await page.keyboard.press("Escape");
    await expect(page.locator("#pick")).toBeHidden();
    await expect(page.locator(".cpop .hexin")).toHaveValue(hex);
  });

  test("with no picture of your own it says to capture the cockpit first, or uses the browser's picker where there is one", async ({ app, page }) => {
    await open(app, page);
    await page.evaluate(() => { clearReference(); window.EyeDropper = undefined; });
    await openPop(page);
    await page.click(".cpop button.drop");
    await expect(page.locator("#pick")).toBeHidden();
    await expect(page.locator("#toast")).toContainText("Capture your cockpit first");
    await page.evaluate(() => { window.EyeDropper = class { open() { return Promise.resolve({ sRGBHex: "#123456" }); } }; });
    await page.click(".cpop button.drop");
    await expect(page.locator(".cpop .hexin")).toHaveValue("#123456");
  });
});
