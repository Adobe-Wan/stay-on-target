// AdobeWan's Beta4 feedback (2026-12-15), each point pinned:
//   - the welcome asks "Select the flight inputs that you use" (Joystick, Throttle, Pedals, Keyboard, Mouse,
//     Controller); two joysticks make a HOSAS, and pedals are one input among the six, not a side checkbox;
//   - one control, one widget: pedals that are the throttle never end up as a Throttle bar and a Pedals widget on the
//     same axis;
//   - snapping and aligning go by the input area (the stick's grid, the bar, the dial), not the box around the labels;
//   - names in a setup's row never run into each other;
//   - AdobeWan's cockpit layouts say they need Advanced HUD off;
//   - a stick's values hang off its gate, on the side the pilot picks.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");
const { openMore } = require("./fixtures/panel");
const { DEV, AX, throwAxis } = h;

const THREE = [DEV.virpil(), DEV.virpil(), DEV.trudder()];   // slot 0 left stick, slot 1 right stick, slot 2 pedals
const P = 2;
const waitStage = (page, st) => expect.poll(() => page.evaluate(() => wiz && wiz.stage), { timeout: 5000 }).toBe(st);
const labels = page => page.evaluate(() => profile.widgets.map(w => w.label));
const skip = page => h.clickAction(page, "Skip for Now");
const shots = process.env.SHOTS;
const shot = async (page, name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };

test.describe("select the flight inputs that you use", () => {
  test("six inputs; two joysticks make a HOSAS; nothing is set up until something is picked", async ({ app, page }) => {
    await app.open({ devices: THREE });
    await page.click("#welcome-hand-go");
    await expect(page.locator("#welcome-hw-title")).toHaveText("Select the flight inputs that you use");
    await expect(page.locator("#welcome-presets [data-input]")).toHaveText([/^Joystick/, /^Throttle/, /^Pedals/, /^Keyboard/, /^Mouse/, /^Controller/]);
    await expect(page.locator("#welcome-pedals")).toHaveCount(0);   // no orphaned pedals checkbox
    await expect(page.locator("#welcome-go")).toBeDisabled();
    await page.click('#welcome-presets [data-input="joystick"]');
    await expect(page.locator('#welcome-presets [data-input="joystick"]')).toContainText("1 Joystick");
    await page.click('#welcome-presets [data-sticks="2"]');
    await expect(page.locator('#welcome-presets [data-input="joystick"]')).toContainText("2 Joysticks");
    await expect(page.locator("#welcome-sum")).toContainText("HOSAS: adds Strafe, Throttle, Roll and Pitch / Yaw");
    await page.click('#welcome-presets [data-input="pedals"]');
    await expect(page.locator("#welcome-sum")).toContainText("HOSAS + Pedals: adds Strafe, Throttle, Roll, Pedals and Pitch / Yaw");
    await shot(page, "20-inputs");
    await page.click("#welcome-go");
    await expect(page.locator("#welcome")).not.toHaveClass(/open/);
    expect(await labels(page)).toEqual(["Strafe", "Throttle", "Roll", "Pedals", "Pitch / Yaw"]);
    await expect(page.locator("#wiz-title")).toHaveText("What Do Your Pedals Do in the Game?");   // still asked, never assumed
  });

  test("the setups pilots know by name come out as before, and every other mix covers each job at most once", async ({ app, page }) => {
    await app.open({});
    const out = await page.evaluate(() => {
      const kinds = ["throttle", "pedals", "keyboard", "mouse", "controller"], res = [];
      for (let n = 0; n <= 2; n++) for (let m = 0; m < 32; m++) {
        const sel = { ...newInputSel(), joystick: n }; kinds.forEach((k, i) => { sel[k] = !!(m >> i & 1); });
        const pr = buildSetup(sel); if (!pr) { res.push({ sel, none: true }); continue; }
        const ws = pr.groups.flat().map(c => c.w), jobs = [];
        for (const w of ws) { if (w.key) continue; if (w.type === "stick") jobs.push(jobOf(w, "x"), jobOf(w, "y")); else if (w.type !== "pedals") jobs.push(jobOf(w, w.type === "throttle" ? "t" : "a")); }
        res.push({ sel, id: pr.id, name: pr.name, labels: ws.filter(w => !w.key).map(w => w.label), jobs, text: JSON.stringify(pr) });
      }
      return res;
    });
    expect(out.filter(o => o.none).length).toBe(1);   // only the empty pick
    const find = (n, ...ks) => out.find(o => !o.none && o.sel.joystick === n && ["throttle", "pedals", "keyboard", "mouse", "controller"].every(k => o.sel[k] === ks.includes(k)));
    expect([find(2).id, find(2).name]).toEqual(["hosas", "HOSAS"]);
    expect(find(2, "pedals").name).toBe("HOSAS + Pedals");
    expect(find(1, "throttle").id).toBe("hotas");
    expect(find(1, "mouse").id).toBe("hosam");
    expect(find(0, "keyboard", "mouse").id).toBe("wasd-mouse");
    expect(find(0, "pedals").labels).toEqual(["Pedals"]);
    expect(find(0, "controller").labels).toEqual(["Strafe", "Throttle", "Roll", "Pitch / Yaw"]);
    expect(find(1).labels).toEqual(["Throttle", "Roll", "Pitch / Yaw"]);
    for (const o of out.filter(o => !o.none)) {
      const jobs = o.jobs.filter(Boolean);
      expect(new Set(jobs).size, `${o.name}: no job twice (${jobs})`).toBe(jobs.length);
      expect(o.text, o.name).not.toMatch(/strafefb|Up \/ Down/);
      expect(o.labels.filter(l => l === "Pedals").length).toBe(o.sel.pedals ? 1 : 0);
    }
  });

  test("a keyboard and a joystick: the keys come bound, and only the stick's jobs are asked", async ({ app, page }) => {
    await app.open({ devices: THREE });
    await app.pickInputs({ joystick: 1, keyboard: true });
    expect(await page.evaluate(() => activeLayout().name)).toBe("Joystick + Keyboard");
    expect(await page.evaluate(() => profile.widgets.filter(w => !w.key).map(w => w.label))).toEqual(["Roll", "Pitch / Yaw"]);
    expect(await page.evaluate(() => profile.widgets.filter(w => w.key).map(w => w.job))).toEqual(["Roll Left", "Throttle Forward", "Roll Right", "Strafe Left", "Throttle Back", "Strafe Right", "Strafe Down", "Strafe Up"]);
    await expect(page.locator("#wiz-body .kicker")).toHaveText("Bind Inputs · 1 of 2 · Roll");
  });
});

test.describe("one control, one widget", () => {
  test("the pedals are shown for Throttle after they have a Pedals widget: My Pedals Do This leaves one widget", async ({ app, page }) => {
    await app.open({ devices: THREE, confirm: true });
    await app.pickInputs("hosas", { pedals: true });
    await h.chooseJob(page, "rudder");                         // "Something Else": the pilot did not say throttle
    await app.play(throwAxis(P, 5, AX.rudder, 0, 1)); await waitStage(page, "check");
    await h.clickAction(page, "Use This");
    for (let i = 0; i < 2; i++) await h.clickAction(page, "Skip, I Don't Have This");   // toe brakes
    await skip(page);                                          // Strafe, for later
    expect(await page.evaluate(() => wiz.label)).toBe("Throttle");
    await app.play(throwAxis(P, 5, AX.rudder, 0, -1)); await waitStage(page, "check");   // forward is the other way from "right pedal"
    await expect(page.locator("#wiz-check-merge")).toContainText("These are your pedals, which already have a Pedals widget");
    await expect(page.locator("#wiz-check-dup")).toHaveCount(0);
    await expect(page.locator("#wiz-body .actions button", { hasText: "Use It for Both" })).toHaveCount(0);
    await shot(page, "21-pedals-merge");
    await expect(page.locator("#wiz-use")).toBeEnabled({ timeout: 5000 });
    await h.clickAction(page, "My Pedals Do This");
    expect(await labels(page)).toEqual(["Strafe", "Roll", "Pedals", "Pitch / Yaw"]);
    const ped = await page.evaluate(() => { const w = profile.widgets.find(o => o.type === "pedals"); return { job: w.axisNames, inv: w.inv.r, axes: w.axes }; });
    expect(ped.job).toBe("fwd");
    expect(ped.inv).toBe(true);                                 // forward the way the pilot just pushed
    expect(await app.toast()).toContain("the separate Throttle widget was removed");
    expect(await page.evaluate(() => wiz.label)).toBe("Roll");  // and binding goes on
    // Nothing shares an axis in the end.
    await skip(page); await skip(page);
    await expect(page.locator("#wiz-title")).toHaveText("Check Your Controls");
    await expect(page.locator("#wiz-body")).not.toContainText("Shares an axis");
    await expect(page.locator("#wiz-body")).toContainText("F/B");
  });

  test("the pedals are bound after a Throttle bar already reads them: the bar leaves and the pedals take its job", async ({ app, page }) => {
    await app.open({ devices: THREE, confirm: true });
    await app.pickInputs("hosas", { pedals: true });
    await skip(page); await skip(page);                         // pedals and Strafe, for later
    expect(await page.evaluate(() => wiz.label)).toBe("Throttle");
    await app.play(throwAxis(P, 5, AX.rudder, 0, 1)); await waitStage(page, "check");
    await h.clickAction(page, "Use This");
    await page.evaluate(() => { closeWizard(); startBinding(); });   // Bind Inputs again: pedals first
    await h.chooseJob(page, "rudder");
    await app.play(throwAxis(P, 5, AX.rudder, 0, 1)); await waitStage(page, "check");
    await expect(page.locator("#wiz-check-merge")).toContainText("Your Throttle widget already reads this control");
    await expect(page.locator("#wiz-use")).toBeEnabled({ timeout: 5000 });
    await h.clickAction(page, "My Pedals Do This");
    expect(await labels(page)).toEqual(["Strafe", "Roll", "Pedals", "Pitch / Yaw"]);
    expect(await page.evaluate(() => wiz.job)).toBe("fwd");
  });
});

// A widget's input area and box, in layout pixels, by its name.
const geo = (page, name) => page.evaluate(n => { const w = profile.widgets.find(o => o.label === n), i = inputBox(w), b = boxOf(w); return { i, b, x: w.x, y: w.y }; }, name);
// Drag a widget by the middle of its input area, by (dx, dy) layout pixels.
async function drag(app, page, name, dx, dy) {
  const at = await page.evaluate(n => { const w = profile.widgets.find(o => o.label === n), r = runtime[w.id].canvas.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, k: overlayScale() }; }, name);
  await page.mouse.move(at.x, at.y); await page.mouse.down();
  for (let s = 1; s <= 6; s++) await page.mouse.move(at.x + dx * at.k * s / 6, at.y + dy * at.k * s / 6);
  await page.mouse.up(); await app.frames(2);
}
// Two sticks whose labels differ: one with its values under the gate, one with a value column on its left.
async function twoSticks(app, page) {
  await app.open({ devices: THREE });
  await app.pickInputs("hosas");
  await page.evaluate(() => {
    closeWizard();
    const s = profile.widgets.find(o => o.label === "Strafe"), p = profile.widgets.find(o => o.label === "Pitch / Yaw");
    for (const w of [s, p]) { delete w.showTitle; delete w.showValues; }   // names on, values beside the gates (the labels move the gates in their boxes)
    for (const w of profile.widgets) delete w.valueIn;   // a setup now shows values inside the input areas (2026-12-21); these tests pin the outside placements
    delete s.valueLayout; p.valueSide = "left"; s.x = 400; s.y = 300; p.x = 800; p.y = 520;
    profile.settings.gridSnap = false; rebuildAll(); save();
  });
  await app.frames(2);
}

test.describe("snapping and aligning go by the input area", () => {
  test("two sticks with different labels: their boxes differ, and a drag snaps grid to grid", async ({ app, page }) => {
    await twoSticks(app, page);
    const s = await geo(page, "Strafe"), p0 = await geo(page, "Pitch / Yaw");
    // The labels really do put the two gates at different places inside their boxes.
    expect(Math.abs((s.i.x - s.b.x) - (p0.i.x - p0.b.x))).toBeGreaterThan(8);
    // Drag Pitch / Yaw until its gate is 4 px short of level with Strafe's: it snaps level, top to top.
    await drag(app, page, "Pitch / Yaw", 0, s.i.y - p0.i.y + 4);
    const p1 = await geo(page, "Pitch / Yaw");
    // A widget sits on whole pixels and a gate's offset inside its box depends on the font's measured widths, so two
    // gates can be up to half a pixel off each from the shared line: within 1 px of each other.
    expect(Math.abs(p1.i.y - s.i.y)).toBeLessThanOrEqual(1);
    await shot(page, "22-snap-gates");
    // And under it: gate left edge to gate left edge, though the boxes' left edges are apart.
    await page.evaluate(() => { const p = profile.widgets.find(o => o.label === "Pitch / Yaw"); p.y = 520; positionWidget(p); });
    const p2 = await geo(page, "Pitch / Yaw");
    await drag(app, page, "Pitch / Yaw", s.i.x - p2.i.x + 4, 0);
    const p3 = await geo(page, "Pitch / Yaw");
    expect(Math.abs(p3.i.x - s.i.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(p3.b.x - s.b.x)).toBeGreaterThan(8);
  });

  test("a stick dragged to the middle of the screen centers its gate on the crosshair, not its box", async ({ app, page }) => {
    await twoSticks(app, page);
    const C = await page.evaluate(() => canvasSize()), p = await geo(page, "Pitch / Yaw");
    await drag(app, page, "Pitch / Yaw", C.w / 2 - (p.i.x + p.i.w / 2) + 3, C.h / 2 - (p.i.y + p.i.h / 2) - 3);
    const q = await geo(page, "Pitch / Yaw");
    expect(Math.abs(q.i.x + q.i.w / 2 - C.w / 2)).toBeLessThanOrEqual(0.75);
    expect(Math.abs(q.i.y + q.i.h / 2 - C.h / 2)).toBeLessThanOrEqual(0.75);
  });

  test("Align lines widgets up by their input areas: sticks, the Throttle bar and the Roll dial", async ({ app, page }) => {
    await twoSticks(app, page);
    await page.evaluate(() => { setSelection(profile.widgets.map(w => w.id)); align("vcenter"); });
    const mids = await page.evaluate(() => profile.widgets.map(w => { const i = inputBox(w); return i.y + i.h / 2; }));
    for (const m of mids) expect(Math.abs(m - mids[0]), "input centers level: " + mids).toBeLessThanOrEqual(1);
    await page.evaluate(() => { setSelection(profile.widgets.filter(w => w.type === "stick").map(w => w.id)); align("left"); });
    const lefts = await page.evaluate(() => profile.widgets.filter(w => w.type === "stick").map(w => inputBox(w).x));
    expect(Math.abs(lefts[0] - lefts[1])).toBeLessThanOrEqual(1);
    // One widget, to the screen: the gate sits on the middle.
    await page.evaluate(() => { setSelection([profile.widgets.find(o => o.label === "Pitch / Yaw").id]); align("hcenter"); });
    const g = await geo(page, "Pitch / Yaw"), C = await page.evaluate(() => canvasSize());
    expect(Math.abs(g.i.x + g.i.w / 2 - C.w / 2)).toBeLessThanOrEqual(1);
  });

  test("grid snap puts each input area's corner on the grid", async ({ app, page }) => {
    await twoSticks(app, page);
    await page.evaluate(() => { profile.settings.gridSnap = true; profile.settings.smartGuides = false; });
    await drag(app, page, "Pitch / Yaw", 37, 23); await drag(app, page, "Strafe", -29, 41);
    const gs = await page.evaluate(() => profile.settings.gridSize);
    for (const n of ["Pitch / Yaw", "Strafe"]) { const g = await geo(page, n); for (const v of [g.i.x, g.i.y]) expect(Math.abs(v / gs - Math.round(v / gs)) * gs, n).toBeLessThanOrEqual(0.75); }
  });
});

test.describe("a setup's row", () => {
  for (const [vw, vh] of [[1920, 1080], [1366, 768]]) test(`names and values never run into a neighbor (${vw} x ${vh})`, async ({ app, page }) => {
    await page.setViewportSize({ width: vw, height: vh });
    await app.open({ devices: THREE });
    await app.pickInputs("hosas", { pedals: true });
    await page.evaluate(() => closeWizard()); await app.frames(2);
    await shot(page, `23-row-${vw}`);
    // Every piece of text of every widget, as rectangles on the page.
    const rects = await page.evaluate(() => profile.widgets.map(w => {
      const root = runtime[w.id].root, out = [];
      for (const e of root.querySelectorAll("*")) { if (e.children.length || !e.textContent.trim() || getComputedStyle(e).visibility === "hidden") continue; const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); if (r.width) out.push([r.left, r.top, r.right, r.bottom]); }
      return { label: w.label, out };
    }));
    const meet = (a, b) => a[0] < b[2] - 0.5 && b[0] < a[2] - 0.5 && a[1] < b[3] - 0.5 && b[1] < a[3] - 0.5;
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++)
      for (const a of rects[i].out) for (const b of rects[j].out) expect(meet(a, b), `${rects[i].label} and ${rects[j].label} text overlaps`).toBe(false);
  });
});

test.describe("AdobeWan's cockpit layouts need Advanced HUD off", () => {
  test("picking one says so", async ({ app, page }) => {
    await app.open({});
    await page.evaluate(() => { closeWelcome(); addPreset("adobewan-minimalist"); });
    expect(await app.toast()).toContain("Turn Advanced HUD off in Star Citizen for this layout");
    await expect(page.locator("#toast")).toHaveClass(/show/);
    await shot(page, "24-hud-off");
  });
});

test.describe("a stick's values hang off its gate", () => {
  test("the up / down value is level with the gate's middle on the side picked, and the left / right value is centered under it", async ({ app, page }) => {
    await app.open({ devices: THREE });
    await app.pickInputs("hosas");
    await page.evaluate(() => { closeWizard(); for (const w of profile.widgets) { delete w.showTitle; delete w.showValues; delete w.valueIn; } rebuildAll(); });   // names on, values along the axes outside the gate (a setup shows them inside since 2026-12-21)
    const read = () => page.evaluate(() => {
      const w = profile.widgets.find(o => o.label === "Pitch / Yaw"), root = runtime[w.id].root, r = e => e.getBoundingClientRect();
      const g = r(runtime[w.id].canvas), y = r(root.querySelector(".ycol")), x = r(root.querySelector(".xval"));
      return { gx: g.left + g.width / 2, gy: g.top + g.height / 2, gl: g.left, gr: g.right, yl: y.left, yr: y.right, ymid: y.top + y.height / 2, xmid: x.left + x.width / 2 };
    });
    const a = await read();
    expect(a.yl).toBeGreaterThanOrEqual(a.gr);                  // on the right by default
    expect(Math.abs(a.ymid - a.gy)).toBeLessThanOrEqual(1);
    expect(Math.abs(a.xmid - a.gx)).toBeLessThanOrEqual(1);
    // Layout tab, Values, Side: Left. The gate stays where it was on screen; the value moves to its other side.
    await page.evaluate(() => setSelection([profile.widgets.find(o => o.label === "Pitch / Yaw").id]));
    await page.click('#panel [role=tab]:has-text("Layout")'); await openMore(page);
    await page.locator('#panel [aria-label="Side for the up and down value"] button', { hasText: "Left" }).click();
    await app.frames(2);
    const b = await read();
    expect(b.yr).toBeLessThanOrEqual(b.gl);
    expect(Math.abs(b.gx - a.gx)).toBeLessThanOrEqual(1); expect(Math.abs(b.gy - a.gy)).toBeLessThanOrEqual(1);
    expect(Math.abs(b.ymid - b.gy)).toBeLessThanOrEqual(1);
    expect(Math.abs(b.xmid - b.gx)).toBeLessThanOrEqual(1);
    await shot(page, "25-value-left");
  });
});
