// Golden tests that fail on this checkout today, by exact test title, each with its entry in
// docs/regression-report.md. They run as "expected to fail", so the suite stays green while the report is open,
// and turns red the moment one is fixed (delete its line then) or a new one appears.
//
// Never add a line here to hide a new failure. A new failure means a change broke something that worked.
// A new line needs AdobeWan's yes and an entry in the report.
module.exports = {
};
