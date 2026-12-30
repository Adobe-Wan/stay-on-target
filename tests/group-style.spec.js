// Groups with a background, border and effects of their own (AdobeWan, 2026-12-30: "add the ability to give properties to
// layer groups, including background color, opacity, border styles, border radius, etc."): the Group tab sets them, one
// plate behind the group's widgets shows them, and a group nobody styled draws nothing.
const { test, expect } = require("./fixtures/app");
const h = require("./fixtures/gamepad");

const VID = h.DEV.virpil().id, GREY = { background: "solid", bgColor: "#24303c" };
const bar = (id, y, o = {}) => ({ id, type: "axis", x: 500, y, label: id, match: VID, nth: 0, axes: { a: 2 }, inv: {}, orient: "h", bg: "#0a1c1a", border: "#39bba9", bgAlpha: 0, group: "g1", ...o });
const pair = (settings = {}, more = []) => ({ ver: 3, savedAt: 1, settings: { ...GREY, ...settings }, widgets: [bar("roll", 400), bar("thr", 500), ...more] });
const styled = (o = {}, more) => pair({ groupStyles: { g1: { on: true, bgAlpha: 60, pad: 8, ...o } } }, more);
const open = (app, profile) => app.open({ profile, devices: [h.DEV.virpil()], query: "?edit", storage: { "joi.sections": JSON.stringify({ border: true, effects: true }) } });
const pick = page => page.evaluate(() => { panelTab = "group"; setSelection(["roll", "thr"]); });
const plate = page => page.evaluate(() => { const e = document.querySelector(".gplate"); return e && { x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight }; });
const around = (page, ids, pad) => page.evaluate(([ids, pad]) => { const u = unionBox(profile.widgets.filter(w => ids.includes(w.id))); return { x: u.x - pad, y: u.y - pad, w: u.w + 2 * pad, h: u.h + 2 * pad }; }, [ids, pad]);
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));

test("a group has no background until Group Background is on; the tab sets it, and it survives a reload", async ({ app, page }) => {
  await open(app, pair());
  expect(await plate(page)).toBeNull();
  await page.evaluate(() => setSelection(["roll"]));
  await expect(page.locator("#ptab-group")).toHaveCount(0);   // one widget has no Group tab
  await page.evaluate(() => setSelection(["roll", "thr"]));
  await page.click("#ptab-group");
  await expect(page.locator("#sec-border")).toHaveCount(0);
  await page.locator("#panel .trow", { hasText: "Group Background" }).locator(".lab").click();
  expect(await plate(page)).toEqual(await around(page, ["roll", "thr"], 8));
  await page.click('#panel .frame-tile[data-v="inset"]');
  await page.locator("#panel .trow", { hasText: "Divider Line" }).locator(".lab").click();
  await expect(page.locator("#panel", { hasText: "Joins" })).toHaveCount(0);   // a plate already holds the group together
  expect(await page.evaluate(() => profile.settings.groupStyles)).toEqual({ g1: { on: true, frame: { k: "inset" }, divider: true } });
  const drawn = () => page.evaluate(() => document.querySelector(".gplate").innerHTML.replace(/id="f\d+|#f\d+/g, ""));
  const was = await drawn();
  expect(was).toContain("57,187,169");   // the border takes the widgets' own color until one is picked
  await app.reload("?edit");
  expect(await drawn()).toBe(was);
});

test("the plate goes behind its widgets, over what is behind the group, and follows them", async ({ app, page }) => {
  const under = bar("under", 440, { group: undefined }), p = styled({}, []); p.widgets.unshift(under);
  await open(app, p);
  expect(await page.evaluate(() => [...document.querySelectorAll("#stage > .widget, #stage > .gplate")].map(e => e.dataset.id || "plate"))).toEqual(["under", "plate", "roll", "thr"]);
  await page.evaluate(() => { const w = profile.widgets.find(w => w.id === "thr"); w.x += 60; w.y += 40; positionWidget(w); }); await frames(page);
  expect(await plate(page)).toEqual(await around(page, ["roll", "thr"], 8));
  await page.evaluate(() => { runtime.thr.root.style.paddingBottom = "40px"; }); await frames(page);   // grown without being moved
  expect(await plate(page)).toEqual(await around(page, ["roll", "thr"], 8));
});

test("its background picks up the group: drag it, double-click still goes in through a widget", async ({ app, page }) => {
  await open(app, styled({ pad: 32 }));
  const at = await page.evaluate(() => { const r = document.querySelector(".gplate").getBoundingClientRect(); return { x: r.left + 10, y: r.top + 10 }; });
  await page.mouse.click(at.x, at.y); await page.mouse.click(at.x, at.y);
  expect(await page.evaluate(() => [...selected].sort())).toEqual(["roll", "thr"]);
  const before = await page.evaluate(() => profile.widgets.map(w => [w.x, w.y]));
  await page.mouse.move(at.x, at.y); await page.mouse.down(); await page.keyboard.down("Control"); await page.mouse.move(at.x + 50, at.y + 30, { steps: 4 }); await page.mouse.up(); await page.keyboard.up("Control");
  const moved = await page.evaluate(() => profile.widgets.map(w => [w.x, w.y]));
  expect(moved[0][0]).toBeGreaterThan(before[0][0] + 20);
  expect(moved[1][0] - moved[0][0]).toBe(before[1][0] - before[0][0]);
  await frames(page); expect(await plate(page)).toEqual(await around(page, ["roll", "thr"], 32));
  // One widget picked alone: the background brings the whole group back.
  await page.evaluate(() => setSelection(["roll"])); await page.mouse.click(at.x + 50, at.y + 30);
  expect(await page.evaluate(() => selected.size)).toBe(2);
});

test("a cut corner keeps clear of the input at any padding", async ({ app, page }) => {
  const box = { id: "s", type: "stick", x: 500, y: 600, label: "S", match: VID, nth: 0, axes: { x: 0, y: 1 }, inv: {}, showTitle: false, showValues: false, showAxisLabels: false, pad: 0, group: "g1" };
  await open(app, styled({ pad: 0, frame: { k: "slanted" } }, [box]));
  const gap = await page.evaluate(() => { const c = canvasBox(profile.widgets.find(w => w.id === "s")), e = document.querySelector(".gplate"); return [c.x - e.offsetLeft, e.offsetTop + e.offsetHeight - c.y - c.h, frameOutset({ ...FRAME_DEF, k: "slanted" }, c.w, c.h)]; });
  expect(gap[2]).toBeGreaterThan(0);
  expect(Math.min(gap[0], gap[1])).toBeGreaterThanOrEqual(gap[2]);
});

test("Group opacity fades the background and the widgets together, with or without a background", async ({ app, page }) => {
  await open(app, styled({ opacity: 40 }, [bar("lone", 700, { group: undefined })]));
  const fades = () => page.evaluate(() => [".gplate", '[data-id="roll"]', '[data-id="thr"]', '[data-id="lone"]'].map(s => { const e = document.querySelector("#stage " + s); return e ? +getComputedStyle(e).opacity : null; }));
  expect(await fades()).toEqual([0.4, 0.4, 0.4, 1]);
  await page.evaluate(() => { delete profile.settings.groupStyles.g1.on; refreshWidget(profile.widgets[0]); }); await frames(page);
  expect(await fades()).toEqual([null, 0.4, 0.4, 1]);
});

test("Duplicate copies the look, Ungroup removes it, Undo brings it back, a new profile starts without it", async ({ app, page }) => {
  await open(app, styled({ frame: { k: "hexagon" } }));
  await pick(page);
  await page.keyboard.press("Control+d");
  expect(await page.locator(".gplate").count()).toBe(2);
  expect(await page.evaluate(() => { const all = Object.values(profile.settings.groupStyles); return [all.length, JSON.stringify(all[0]) === JSON.stringify(all[1]), all[0] === all[1]]; })).toEqual([2, true, false]);
  await page.evaluate(() => ungroupSelected());
  expect(await page.locator(".gplate").count()).toBe(1);
  expect(await page.evaluate(() => Object.keys(profile.settings.groupStyles))).toEqual(["g1"]);
  await page.evaluate(() => undo());
  expect(await page.locator(".gplate").count()).toBe(2);
  await page.evaluate(() => { setSelection(["thr"]); deleteSelected(); });   // one left keeps the background it stands on
  expect(await page.evaluate(() => Object.hasOwn(profile.settings.groupStyles, "g1"))).toBe(true);
  await page.evaluate(() => { setSelection(["roll"]); deleteSelected(); });
  expect(await page.evaluate(() => Object.hasOwn(profile.settings.groupStyles, "g1"))).toBe(false);
  await page.evaluate(() => { undo(); undo(); });
  await page.evaluate(() => addBlankLayout());
  expect(await page.evaluate(() => [profile.settings.groupStyles, document.querySelectorAll(".gplate").length])).toEqual([undefined, 0]);
});

test("grouping a styled group with another widget keeps its look inside; a file's bad values and lost groups are dropped", async ({ app, page }) => {
  await open(app, pair({ groupStyles: { g1: { on: true, bg: "red; }", bgAlpha: 900, frame: { k: "inset", join: "b", wt: 1e9 }, fx: { boxGlow: { on: true, b: 9999 }, textGlow: { on: true } }, evil: "<img>" }, gone: { on: true }, constructor: { on: true }, "a b": { on: true } } }, [bar("lone", 700, { group: undefined })]));
  expect(await page.evaluate(() => profile.settings.groupStyles)).toEqual({ g1: { on: true, bgAlpha: 100, frame: { k: "inset", wt: 8 }, fx: { boxGlow: { on: true, b: 64 } } } });
  await page.evaluate(() => { setSelection(["roll", "thr", "lone"]); groupSelected(); });
  expect(await page.evaluate(() => { const g = profile.widgets[0].group; return [g === "g1", profile.widgets.map(w => w.inner), Object.keys(profile.settings.groupStyles), document.querySelectorAll(".gplate").length]; })).toEqual([false, [["g1"], ["g1"], undefined], ["g1"], 1]);
});

test("a projector that stands on the background stays in front of it and can be dragged; its light fades with the group", async ({ app, page }) => {
  const holo = { on: true, rayMode: "edge", base: {} };
  await open(app, pair({ groupStyles: { g1: { on: true, bgAlpha: 100, opacity: 60 } } }, []));
  await page.evaluate(holo => { for (const w of profile.widgets) w.holo = holo; profile.widgets[1].y = 620; rebuildAll(); }, holo); await frames(page);
  const r = await page.evaluate(() => { const b = document.querySelector('.holo-rig[data-for="roll"] .holo-base').getBoundingClientRect(), p = document.querySelector(".gplate").getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    return { onPlate: y > p.top && y < p.bottom, hit: !!document.elementFromPoint(x, y).closest(".holo-base"), z: getComputedStyle(document.querySelector('.holo-rig[data-for="roll"]')).zIndex, fade: +getComputedStyle(document.querySelector('.holo-rig[data-for="roll"]')).opacity }; });
  expect(r).toEqual({ onPlate: true, hit: true, z: "1", fade: 0.6 });
  // A rig built again by itself (its widget grew) keeps the group's opacity at once.
  expect(await page.evaluate(() => { attachHolo(profile.widgets[0], runtime.roll); return getComputedStyle(runtime.roll.rig).opacity; })).toBe("0.6");
});

test("Previous Step in Bind Inputs brings a group's look back with the widget it had taken out", async ({ app, page }) => {
  await open(app, styled());
  const r = await page.evaluate(() => {
    startBinding(); startDeviceWizard(); wiz = { kind: "device", type: "axis", remap: "thr", axes: {}, inv: {}, step: 0, stage: "steps" }; bindQueue = ["thr"];
    bindMark(); profile.widgets = profile.widgets.filter(w => !["roll", "thr"].includes(w.id)); pruneGroups(profile.widgets, profile.settings);
    const gone = profile.settings.groupStyles; bindGoBack();
    return [gone, profile.settings.groupStyles];
  });
  expect(r).toEqual([undefined, { g1: { on: true, bgAlpha: 60, pad: 8 } }]);
});

test("shadow and glow follow the border's own outline, and leave a see-through background clean", async ({ app, page }) => {
  await open(app, styled({ frame: { k: "hexagon" }, fx: { boxGlow: { on: true }, boxShadow: { on: true } } }));
  const r = await page.evaluate(() => { const e = document.querySelector(".gplate"), d = VGF.path("hexagon", e.offsetWidth, e.offsetHeight, "center"); return [e.querySelector("mask path").getAttribute("d") === d, [...e.querySelectorAll("g[filter] > path")].map(p => p.getAttribute("d") === d), getComputedStyle(e).boxShadow]; });
  expect(r).toEqual([true, [true, true], "none"]);
});
