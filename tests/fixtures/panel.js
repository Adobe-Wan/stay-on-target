// The widget panel's More fold (one at the end of the Layout and the Style tab): what pilots rarely change sits in it,
// and it starts closed. A test that clicks or looks at such a control opens it first.
//   MORE_OPEN: seed for storage["joi.sections"], for a test that needs it open from the start
//   openMore(page): opens it on the tab that shows now, the way a pilot does; does nothing when it is open
const MORE_OPEN = { "more-layout": true, "more-style": true };
async function openMore(page) {
  const more = page.locator('#panel .more-t[aria-expanded="false"]');
  if (await more.count()) await more.click();
}
module.exports = { MORE_OPEN, openMore };
