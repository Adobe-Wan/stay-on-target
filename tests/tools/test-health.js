#!/usr/bin/env node
// Test health check: reads one or more Playwright JSON reports and says where the suite's time goes, which tests only
// passed on a retry (flaky, hidden by CI's one retry), which run long for the gate they are in, and which titles look
// like the same check written twice. It changes nothing and never fails a build; it is there to be read.
//
//   npm run test:health                        reads test-results/report.json (written by every run, see playwright.config.js)
//   node tests/tools/test-health.js a.json b.json   several reports, for example one per CI shard
//
// In CI it also appends the same text to the job summary ($GITHUB_STEP_SUMMARY), so each run shows it on its page.
// Budgets: a test over 30 s that is not tagged @full, or a spec over 120 s of test time, is listed as "over budget".
const fs = require("fs");
const path = require("path");

const TEST_BUDGET_S = 30, SPEC_BUDGET_S = 120, TOP = 15;
// Specs with a budget of their own, with the reason. The duplicate-controls scan clicks every control of every view
// on a fresh page, and stays in the PR gate (AdobeWan's one-way-in rule), so it gets more time, but not unlimited.
const OWN_BUDGET = { "no-duplicate-controls.spec.js": { test: 180, spec: 600 } };
const budget = (file, kind) => (OWN_BUDGET[file] || {})[kind] || (kind === "test" ? TEST_BUDGET_S : SPEC_BUDGET_S);
const files = process.argv.slice(2).length ? process.argv.slice(2) : [path.join("test-results", "report.json")];

const tests = [];   // { file, title, tags, status, durS, retries, outcome }
let wallS = 0;
for (const f of files) {
  if (!fs.existsSync(f)) { console.log(`No report at ${f}. Run the tests first (npm test or npm run test:full).`); process.exit(0); }
  const r = JSON.parse(fs.readFileSync(f, "utf8"));
  wallS = Math.max(wallS, (r.stats && r.stats.duration || 0) / 1000);
  const walk = (suite, trail) => {
    const t2 = suite.title && !/\.spec\.js$/.test(suite.title) ? [...trail, suite.title] : trail;
    for (const spec of suite.specs || []) for (const t of spec.tests || []) {
      const results = t.results || [];
      tests.push({
        file: spec.file, title: [...t2, spec.title].join(" › "), tags: (spec.tags || []).map(t => t.startsWith("@") ? t : "@" + t),
        durS: results.reduce((a, x) => a + (x.duration || 0), 0) / 1000,
        retries: Math.max(0, results.length - 1), outcome: t.status   // expected | unexpected | flaky | skipped
      });
    }
    for (const s of suite.suites || []) walk(s, t2);
  };
  for (const s of r.suites || []) walk(s, []);
}

const fmt = s => s >= 60 ? `${(s / 60).toFixed(1)} min` : `${s.toFixed(1)} s`;
const count = o => tests.filter(t => t.outcome === o).length;
const total = tests.reduce((a, t) => a + t.durS, 0);
const out = [];
out.push("## Test health", "");
out.push(`${tests.length} tests: ${count("expected")} passed, ${count("unexpected")} failed, ${count("flaky")} flaky, ${count("skipped")} skipped.`);
out.push(`Test time ${fmt(total)} (all workers added up), wall time ${fmt(wallS)}.`, "");

const bySpec = new Map();
for (const t of tests) { const s = bySpec.get(t.file) || { n: 0, s: 0 }; s.n++; s.s += t.durS; bySpec.set(t.file, s); }
out.push(`### Slowest specs`, "", "| Spec | Tests | Time | Share |", "| --- | ---: | ---: | ---: |");
for (const [f, s] of [...bySpec].sort((a, b) => b[1].s - a[1].s).slice(0, TOP))
  out.push(`| ${f} | ${s.n} | ${fmt(s.s)} | ${total ? Math.round(100 * s.s / total) : 0}% |`);
out.push("", "### Slowest tests", "", "| Test | Time | Tags |", "| --- | ---: | --- |");
for (const t of [...tests].sort((a, b) => b.durS - a.durS).slice(0, TOP))
  out.push(`| ${t.file} › ${t.title} | ${fmt(t.durS)} | ${t.tags.join(" ")} |`);

const flaky = tests.filter(t => t.outcome === "flaky");
out.push("", "### Flaky (passed only on a retry)", "");
out.push(flaky.length ? flaky.map(t => `- ${t.file} › ${t.title}`).join("\n") : "None in this run.");

// A spec's time in the PR gate: its tests that are not @full or @soak.
const prGate = new Map();
for (const t of tests) if (!t.tags.includes("@full") && !t.tags.includes("@soak")) prGate.set(t.file, (prGate.get(t.file) || 0) + t.durS);
const over = [
  ...tests.filter(t => t.durS > budget(t.file, "test") && !t.tags.includes("@full") && !t.tags.includes("@soak")).map(t => `- test ${t.file} › ${t.title}: ${fmt(t.durS)} (budget ${budget(t.file, "test")} s, or tag it @full)`),
  ...[...prGate].filter(([f, s]) => s > budget(f, "spec")).map(([f, s]) => `- spec ${f}: ${fmt(s)} in the PR gate (budget ${budget(f, "spec")} s)`)
];
out.push("", "### Over budget", "", over.length ? over.join("\n") : "Nothing.");

// Overlap: the same title twice, or two titles in different specs that share most of their words.
const words = s => new Set(s.toLowerCase().replace(/\(seed \d+\)|\d+ x \d+/g, "").match(/[a-z][a-z']{2,}/g) || []);
const seen = new Map(), dupTitles = [], near = [];
for (const t of tests) { const k = t.title.toLowerCase(); if (seen.has(k) && seen.get(k) !== t.file) dupTitles.push(`- "${t.title}" in ${seen.get(k)} and ${t.file}`); seen.set(k, t.file); }
const leaf = tests.map(t => ({ t, w: words(t.title.split(" › ").pop()) })).filter(x => x.w.size >= 5);
for (let i = 0; i < leaf.length; i++) for (let j = i + 1; j < leaf.length; j++) {
  const a = leaf[i], b = leaf[j];
  if (a.t.file === b.t.file) continue;
  let inter = 0; for (const w of a.w) if (b.w.has(w)) inter++;
  const jac = inter / (a.w.size + b.w.size - inter);
  if (jac >= 0.6) near.push({ jac, s: `- ${a.t.file} › ${a.t.title}\n  ${b.t.file} › ${b.t.title} (${Math.round(jac * 100)}% same words)` });
}
out.push("", "### Possible overlap (check by hand: a golden test and a feature test may rightly check the same thing)", "");
out.push([...dupTitles, ...near.sort((a, b) => b.jac - a.jac).slice(0, TOP).map(x => x.s)].join("\n") || "None found.");
out.push("");

const text = out.join("\n");
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + "\n");
