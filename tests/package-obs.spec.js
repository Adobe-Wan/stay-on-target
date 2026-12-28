// What the OBS downloads hold. The Release workflow builds them with .github/package-obs.sh; this runs the same script
// with a stand-in for the Windows build of Stay On Target Link and reads the zips.
// AdobeWan, 2026-12-23: "combine Stay On Target Link into the OBS Packages."
const { test, expect } = require("@playwright/test");
const { execFileSync, spawnSync } = require("child_process");
const fs = require("fs"), path = require("path");

const ROOT = path.resolve(__dirname, "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
// AdobeWan, 2026-12-24: "putting the link .exe in a separate file is a barrier to adoption": it is beside the overlay.
const inZip = f => "Stay On Target/" + (f.endsWith(".exe") ? f : "docs/link/" + f);
const LINK_FILES = ["StayOnTarget-Link.exe", "README.txt", "LICENSE-STAY-ON-TARGET.txt", "LICENSE-STAR-CITIZEN-DEVELOPER-TERMS.txt", "THIRD-PARTY-NOTICES.txt"];

test.skip(process.platform === "win32", "the script runs on Linux, as in the Release workflow");

function linkFolder(dir, files = LINK_FILES) {
  const link = path.join(dir, "link-app"); fs.mkdirSync(link);
  for (const f of files) fs.writeFileSync(path.join(link, f), "stand-in for " + f);
  return link;
}
const pack = (link, out) => spawnSync("bash", [".github/package-obs.sh", link, out, "v9.9.9"], { cwd: ROOT, encoding: "utf8" });
const names = zip => execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" }).trim().split("\n");

test("Lite and Full both hold the overlay and Link's exe side by side; only Full has the ship cockpits", () => {
  const out = test.info().outputPath("dist"), r = pack(linkFolder(test.info().outputPath()), out);
  expect(r.status, r.stdout + r.stderr).toBe(0);
  const lite = names(path.join(out, "StayOnTarget.zip")), full = names(path.join(out, "StayOnTarget-Full.zip"));
  for (const zip of [lite, full]) {
    expect(zip).toEqual(expect.arrayContaining(["Stay On Target/StayOnTarget.html", "Stay On Target/START HERE.txt", "Stay On Target/docs/Guide.html", ...["LICENSE-STAY-ON-TARGET.txt", "OFL-Barlow.txt", "OFL-JetBrainsMono.txt"].map(f => "Stay On Target/docs/licenses/" + f), ...LINK_FILES.map(inZip)]));
  }
  // The folder a newcomer opens shows what to do and no more, and there is one page to drag onto OBS.
  const dir = test.info().outputPath("unzipped"); execFileSync("unzip", ["-q", path.join(out, "StayOnTarget.zip"), "-d", dir]);
  const app = path.join(dir, "Stay On Target");
  expect(fs.readdirSync(app).sort()).toEqual(["Background Images for Edit Mode", "Check for Updates.cmd", "START HERE.txt", "StayOnTarget-Link.exe", "StayOnTarget.html", "docs"]);
  // The updater goes out byte for byte: cmd.exe needs its CRLF line endings, and PowerShell 5.1 reads it as plain ASCII.
  const updater = fs.readFileSync(path.join(app, "Check for Updates.cmd"), "latin1");
  expect(updater).toBe(fs.readFileSync(path.join(ROOT, "tools/Check for Updates.cmd"), "latin1"));
  expect(updater).not.toMatch(/[^\r]\n|[^\r\n\x20-\x7E]/);
  expect(fs.readdirSync(path.join(app, "docs")).sort()).toEqual(["Guide.html", "licenses", "link"]);
  expect(lite.filter(f => f.endsWith(".md"))).toEqual([]);
  const ships = zip => zip.filter(n => n.includes("Background Images for Edit Mode/Ships/"));
  expect(ships(lite)).toEqual([]);
  expect(ships(full).length).toBeGreaterThan(0);
});

test("no zip is built when Link's exe or a license it must carry is missing", () => {
  const out = test.info().outputPath("dist"), r = pack(linkFolder(test.info().outputPath(), LINK_FILES.slice(1)), out);
  expect(r.status).not.toBe(0);
  expect(r.stdout).toContain("StayOnTarget-Link.exe");
  expect(fs.existsSync(path.join(out, "StayOnTarget.zip"))).toBe(false);
});

test("both downloads start with a short way in: how to add the page to OBS, and how to start In-Game", () => {
  const start = read("docs/START-HERE.txt").trim().split("\n");
  expect(start.length).toBeLessThanOrEqual(14);
  // Dragging the page onto OBS comes first; adding it by hand is the way out when that does nothing.
  expect(start.join("\n")).toMatch(/Drag StayOnTarget\.html onto OBS[^]*Interact[^]*Dragging does nothing\?[^]*Browser[^]*Local file[^]*Width and Height[^]*Guide\.html/);
  for (const f of ["README.md", "docs/guide/obs.md"]) expect(read(f), f).toMatch(/Drag `StayOnTarget\.html`[^]*Interact/);
  const ingame = read("ingame/README.txt");
  expect(ingame.indexOf("START HERE")).toBeLessThan(ingame.indexOf("About"));
  expect(ingame.slice(ingame.indexOf("START HERE"), ingame.indexOf("About")).trim().split("\n").length).toBeLessThanOrEqual(12);
});

test("Link has no zip of its own: the app, the README and the release say it is beside the overlay", () => {
  for (const f of ["StayOnTarget.html", "README.md", "link/README.txt", ".github/workflows/release.yml"]) expect(read(f), f).not.toContain("StayOnTarget-Link.zip");
  for (const f of ["StayOnTarget.html", "README.md", "docs/START-HERE.txt", "docs/guide/obs.md", "docs/guide/bindings.md"]) { expect(read(f), f).toMatch(/StayOnTarget-Link\.exe/); expect(read(f), f).not.toMatch(/in the `?Stay On Target Link`? folder/); }
  expect(read("README.md")).toContain("**Stay On Target Link is optional.**");
});

// The apps' trays, their Controller Report and Link's hello all show this number, and testers quote it.
test("Link and In-Game carry the overlay's version", () => {
  const app = read("StayOnTarget.html").match(/const JOI_VERSION = "([^"]+)"/)[1];
  const toml = f => read(f).match(/^version = "([^"]+)"/m)[1];
  const lock = (f, name) => read(f).match(new RegExp(`name = "${name}"\\r?\\nversion = "([^"]+)"`))[1];
  expect({ link: toml("link/Cargo.toml"), linkLock: lock("link/Cargo.lock", "stay-on-target-link"), ingame: toml("ingame/Cargo.toml"),
    ingameLock: lock("ingame/Cargo.lock", "stay-on-target-ingame"), ingameLinkLock: lock("ingame/Cargo.lock", "stay-on-target-link") })
    .toEqual({ link: app, linkLock: app, ingame: app, ingameLock: app, ingameLinkLock: app });
});
