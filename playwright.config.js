// Playwright config for the StayOnTarget.html test suite. The page is opened straight from disk (file://);
// there is no server. Two gates (docs/TESTING.md):
//   npm run test:pr   the pull request gate: everything except @full and @soak (golden and no-duplicate-controls included)
//   npm test          the full gate (main, releases, "done"): everything except @soak
//   npm run test:soak only the @soak test
// Every run writes test-results/report.json; `npm run test:health` reads it (slowest, flaky, over budget, overlap).
const fs = require("fs");
const { defineConfig, devices } = require("@playwright/test");

// Claude's cloud machines come with their own Chromium, often a different build from the one this Playwright version
// asks for, and can't download that one. CHROMIUM names another browser, as in tests/tools. CI always uses Playwright's.
const CLOUD_CHROMIUM = "/opt/pw-browsers/chromium";
const chromium = process.env.CI ? "" : process.env.CHROMIUM || (fs.existsSync(CLOUD_CHROMIUM) ? CLOUD_CHROMIUM : "");

module.exports = defineConfig({
  testDir: "tests",
  testMatch: "*.spec.js",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,   // a test that fails once on CI is retried and reported as flaky; a real failure still blocks
  workers: process.env.CI ? 2 : undefined,
  timeout: 60_000,
  reporter: [["list"], ["json", { outputFile: "test-results/report.json" }], ...(process.env.CI ? [["html", { open: "never" }]] : [])],
  expect: {
    timeout: 5_000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: "disabled", caret: "hide", scale: "css" }
  },
  snapshotPathTemplate: "{testDir}/__screenshots__/{testFilePath}/{arg}-{platform}{ext}",
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: 1600, height: 900 },
    deviceScaleFactor: 1,
    actionTimeout: 5_000,
    ...(chromium ? { launchOptions: { executablePath: chromium } } : {}),
    trace: "retain-on-failure"
  },
  projects: [{ name: "chromium" }]
});
