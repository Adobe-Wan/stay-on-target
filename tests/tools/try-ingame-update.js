// Tries Update Notices for real, on Windows: an In-Game folder that says it is 3.1.0 looks up the newest release on GitHub,
// downloads it, swaps the files under the running app and starts again. Run by test-builds.yml on the In-Game zip just built.
//   node tests/tools/try-ingame-update.js "folder/Stay On Target In-Game"
// It talks to the page through WebView2's debugging port, which only this script turns on. Uses this PC's In-Game layouts,
// so it stops if there are any.
const { spawn, execSync } = require("child_process");
const { existsSync, readFileSync, writeFileSync, rmSync } = require("fs");
const { join, resolve } = require("path");
const dir = resolve(process.argv[2]), exe = join(dir, "StayOnTarget-InGame.exe"), page = join(dir, "StayOnTarget.html"), PORT = 9333;
if (existsSync(join(process.env.LOCALAPPDATA, "StayOnTarget", "InGame"))) throw new Error("This PC has In-Game layouts. Run this on one without them, such as GitHub's.");
const env = { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT} --remote-allow-origins=*` };
const wait = ms => new Promise(r => setTimeout(r, ms));
let last = "";
async function until(what, f, s = 60) {
  for (let i = 0; i < s * 2; i++) { const v = await f().catch(e => { last = String(e.cause || e); }); if (v) return v; await wait(500); }
  throw new Error(`Never happened: ${what}. Last error: ${last || "none"}`);
}
// What Windows has running, for the log when a step fails.
const state = async () => {
  try { console.log(execSync(`powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\"Name='msedgewebview2.exe' or Name='StayOnTarget-InGame.exe'\\" | Select-Object -ExpandProperty CommandLine"`).toString()); } catch (e) { console.log(String(e)); }
  console.log(await fetch(`http://127.0.0.1:${PORT}/json`).then(r => r.text()).catch(e => String(e.cause || e)));
};
async function run(js) {   // in the page
  const t = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t => t.url.includes("StayOnTarget.html")), ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  const r = await new Promise(ok => { ws.onmessage = m => ok(JSON.parse(m.data).result); ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: js, returnByValue: true } })); });
  ws.close(); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value;
}
const version = () => /const JOI_VERSION = "([^"]+)"/.exec(readFileSync(page, "utf8"))[1];
const pids = () => execSync('tasklist /fi "imagename eq StayOnTarget-InGame.exe" /fo csv /nh').toString().split(/\r?\n/).filter(l => l.startsWith('"Stay')).map(l => +l.split('","')[1]);
const stop = () => { try { execSync("taskkill /f /t /im StayOnTarget-InGame.exe", { stdio: "ignore" }); } catch (e) { /* none runs */ } };
(async () => {
const built = readFileSync(page, "utf8"), builtExe = readFileSync(exe);
rmSync(join(dir, "TEST-BUILD.txt"), { force: true });
writeFileSync(page, built.replace(/const JOI_VERSION = "[^"]+"/, 'const JOI_VERSION = "3.1.0"'));
writeFileSync(join(dir, "profile.js"), "window.JOI_PROFILE = " + readFileSync("tests/fixtures/valid.json", "utf8") + ";");
try {
  spawn(exe, { env, cwd: dir, stdio: "ignore" });
  await until("the page opens", () => run("typeof updateLook === 'function' && !!profile.widgets.length"));
  await wait(3000);
  if (await run("updates.state")) throw new Error("It looked for updates without the pilot's yes.");
  const old = pids();
  await run("updatesObj.v = true; updateLook(); setEditing(true); 1");
  const heard = await until("an answer from GitHub", () => run("updates.state !== 'looking' && updates.state"));
  if (heard !== "available") {
    const why = await run("updates.why");
    if (/too many checks/.test(why)) { console.log("::warning::GitHub's limit for this runner's address was used up, so the In-Game update was not tried."); process.exit(0); }
    throw new Error(`Expected an offer, got ${heard}: ${why}`);
  }
  console.log("Offered", await run("updates.offer.version"), "with notes for", await run("updates.offer.notes.map(n => n.version + ' (' + n.items.length + ')').join(', ')"));
  const offered = await run("updates.offer.version");
  await run("openUpdate(); document.querySelector('#update [data-update=go]').click(); 1");
  const end = await until("the new version starts by itself", async () => { const p = pids(); if (p.length === 1 && !old.includes(p[0])) return "started"; return await run("updates.state === 'failed' && updates.why"); }, 90);
  if (end !== "started") throw new Error("The update failed: " + end);
  await until("its page opens", () => run("typeof profile === 'object' && !!profile.widgets.length"));
  if (version() !== offered) throw new Error(`The folder holds ${version()}, not ${offered}`);
  if (!existsSync(join(dir, "docs", "Previous Version", "StayOnTarget-InGame.exe"))) throw new Error("The old exe isn't in docs\\Previous Version");
  if (existsSync(join(dir, "docs", "New Version"))) throw new Error("docs\\New Version was left behind");
  if (readFileSync(exe).equals(builtExe)) throw new Error("The exe wasn't replaced");
  console.log(`ok   3.1.0 became ${offered}, and In-Game started again by itself.`);
  // This build again, started as an update starts it: the editor opens, and What's New asks about the layout.
  stop(); await wait(2000); writeFileSync(page, built); writeFileSync(exe, builtExe);
  spawn(exe, ["--updated"], { env, cwd: dir, stdio: "ignore" });
  await until("the editor opens after an update, with What's New", () => run("editing && document.querySelector('#news').classList.contains('open')"));
  console.log("ok   after an update the editor opens and What's New asks about the layout.");
} catch (e) { await state(); throw e; } finally { stop(); }
console.log("All good."); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
