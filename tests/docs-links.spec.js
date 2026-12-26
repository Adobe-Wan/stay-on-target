// The README, the guide and the newest release notes: no link, picture or #anchor leads nowhere, and the README stays
// short enough to start from. Nothing here opens the app or the network.
const { test, expect } = require("@playwright/test");
const fs = require("fs"), path = require("path");
const { REPO, anchors, brokenLinks, guidePages } = require("./fixtures/doc-links");

const ROOT = path.resolve(__dirname, "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
// Every release's notes from 2.1.0 on: their pages are on GitHub and point at this README.
const num = f => f.match(/v(\d+)\.(\d+)\.(\d+)\.md$/).slice(1).reduce((n, x) => n * 1000 + +x, 0);
const notes = fs.readdirSync(path.join(ROOT, "docs/release")).filter(f => /^RELEASE-NOTES-v\d+\.\d+\.\d+\.md$/.test(f) && num(f) >= 2001000).map(f => "docs/release/" + f);

test("every link, picture and anchor in the README, the guide and the release notes exists", () => {
  expect(brokenLinks(ROOT, ["README.md", ...guidePages(ROOT), ...notes])).toEqual([]);
});

test("the README has every heading the app links to, and links every guide page", () => {
  const readme = read("README.md"), have = anchors(readme);
  const wanted = [...read("StayOnTarget.html").matchAll(new RegExp(REPO + "#([a-z0-9-]+)", "g"))].map(m => m[1]);
  expect(wanted.length).toBeGreaterThan(0);
  expect(wanted.filter(a => !have.has(a))).toEqual([]);
  expect(guidePages(ROOT).filter(p => !readme.includes(`](${p}`))).toEqual([]);
});

test("the README is a start, not the manual: at most 600 words to read", () => {
  const seen = read("README.md").replace(/<[^>]+>/g, "").replace(/\]\([^)]*\)/g, "]");
  expect(seen.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length).toBeLessThanOrEqual(600);
});
