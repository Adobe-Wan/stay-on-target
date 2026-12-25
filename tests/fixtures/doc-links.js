// Relative links, pictures and #anchors in Markdown pages, checked against the files on disk. No network.
const fs = require("fs"), path = require("path");

const REPO = "https://github.com/Adobe-Wan/stay-on-target";
const noCode = md => md.replace(/^[ \t]*```[^]*?^[ \t]*```/gm, "").replace(/`[^`\n]*`/g, "");
// A heading's anchor, the way GitHub makes it: links and formatting off, lowercase, punctuation gone, spaces to dashes.
const slug = t => t.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*`]/g, "").trim().toLowerCase().replace(/[^\p{L}\p{N}_\- ]/gu, "").replace(/ /g, "-");
function anchors(md) {
  const seen = {}, out = new Set();
  for (const [, t] of md.replace(/^[ \t]*```[^]*?^[ \t]*```/gm, "").matchAll(/^#{1,6} +(.+)$/gm)) { const s = slug(t); out.add(seen[s] ? `${s}-${seen[s]}` : s); seen[s] = (seen[s] || 0) + 1; }
  return out;
}
const targets = md => [...noCode(md).matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)].map(m => m[1] || m[2]);

// "page: link" for each one that leads nowhere. Links to this repository's own front page, files and pictures on GitHub count too.
function brokenLinks(root, pages) {
  const bad = [];
  for (const page of pages) for (const link of targets(fs.readFileSync(path.join(root, page), "utf8"))) {
    let [file, hash] = link.split("#"), base = path.dirname(page);
    const own = link.startsWith(REPO) && link.slice(REPO.length).match(/^(?:\/?(#.*)?|\/(?:blob|raw)\/main\/([^#]+)(#.*)?)$/);
    if (own) { base = ""; file = own[2] || "README.md"; hash = (own[1] || own[3] || "").slice(1); if (hash === "readme") hash = ""; }
    else if (/^[a-z]+:/i.test(link)) continue;
    const at = path.join(root, base, file ? decodeURIComponent(file) : path.basename(page));
    if (!fs.existsSync(at) || hash && !anchors(fs.readFileSync(at, "utf8")).has(hash)) bad.push(`${page}: ${link}`);
  }
  return bad;
}
const guidePages = root => fs.readdirSync(path.join(root, "docs/guide")).filter(f => f.endsWith(".md")).map(f => "docs/guide/" + f);
module.exports = { REPO, anchors, brokenLinks, guidePages };
