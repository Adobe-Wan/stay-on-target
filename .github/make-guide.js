#!/usr/bin/env node
// Builds Guide.html: the README's quick starts and every page of docs/guide as one offline page with its pictures inside,
// because Windows opens a .md file as raw text. The Markdown stays the one source; nothing here is written by hand.
// Usage, from anywhere: node .github/make-guide.js <obs|ingame> <file to write>
// .github/package-obs.sh and ingame/package.ps1 run this and put the page at docs/Guide.html, one folder below
// StayOnTarget.html, so nobody drags the wrong page onto OBS. It needs only Node, which the GitHub runners have.
// It knows the Markdown these pages use, and stops on a picture or a link that leads nowhere.
const fs = require("fs"), path = require("path");

const ROOT = path.resolve(__dirname, "..");
const REPO = "https://github.com/Adobe-Wan/stay-on-target";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\r\n?/g, "\n");
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// A heading's anchor, the way GitHub makes it: links and formatting off, lowercase, punctuation gone, spaces to dashes.
const slug = t => t.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*`]/g, "").trim().toLowerCase().replace(/[^\p{L}\p{N}_\- ]/gu, "").replace(/ /g, "-");

// What each download's guide holds, in reading order. A guide page missing here is added at the end, never left out.
// In-Game pilots don't set anything up in OBS: their guide leaves that page and the parts between <!-- obs-only --> and
// <!-- /obs-only --> out, with their pictures. Links to those go to the guide on GitHub.
const KINDS = {
  obs: { title: "Stay On Target Guide", start: ["Which one do I need?", "Set up in OBS", "Install Stay On Target In-Game"], first: ["obs"], leave: [] },
  ingame: { title: "Stay On Target In-Game Guide", start: ["Install Stay On Target In-Game"], first: ["in-game"], leave: ["obs"] }
};
const ORDER = ["bindings", "ship-layouts", "arranging", "looks-and-themes", "keys-and-mouse", "ship-detection", "profiles", "in-game", "head-tracking", "troubleshooting", "privacy"];
const PICS = { ".png": "image/png", ".jpg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml" };

function pagesFor(kind) {
  const k = KINDS[kind], readme = read("README.md"), all = fs.readdirSync(path.join(ROOT, "docs/guide")).filter(f => f.endsWith(".md")).map(f => f.slice(0, -3)).sort();
  const names = [...new Set([...k.first, ...ORDER, ...all])].filter(n => all.includes(n) && !k.leave.includes(n));
  const start = k.start.map(h => {
    const m = ("\n" + readme).split(/\n(?=## )/).find(s => s.startsWith("## " + h + "\n"));
    if (!m) throw new Error(`README.md has no "## ${h}"`);
    return m;
  });
  const cut = md => kind === "ingame" ? md.replace(/<!-- obs-only -->[^]*?<!-- \/obs-only -->/g, "") : md;
  return [{ file: "README.md", id: "start", md: "# Start here\n\n" + start.join("\n\n") },
    ...names.map(n => ({ file: `docs/guide/${n}.md`, id: n, md: cut(read(`docs/guide/${n}.md`)) })),
    { file: "SECURITY.md", id: "security", md: read("SECURITY.md") }]
    .map(p => ({ ...p, md: p.md.replace(/^\[← Guide\].*\n/, "").replace(/<!--[^]*?-->/g, "") }));
}

function makeGuide(kind) {
  if (!KINDS[kind]) throw new Error("Say which guide: obs or ingame");
  const pages = pagesFor(kind), byFile = new Map(pages.map(p => [p.file, p]));
  for (const p of pages) {
    const heads = [...p.md.replace(/^[ \t]*```[^]*?^[ \t]*```/gm, "").matchAll(/^(#+) +(.+)$/gm)];
    p.title = heads[0][2]; p.anchors = new Set(heads.map(h => slug(h[2]))); p.subs = heads.filter(h => h[1] === "##").map(h => h[2]);
  }
  const idOf = (p, a) => a && a !== slug(p.title) ? `${p.id}--${a}` : p.id;

  function href(p, link) {
    if (/^https?:/.test(link)) return link;
    const [file, hash = ""] = link.split("#"), at = file ? path.posix.join(path.posix.dirname(p.file), decodeURIComponent(file)) : p.file;
    if (!fs.existsSync(path.join(ROOT, at))) throw new Error(`${p.file}: ${link} leads nowhere`);
    if (at === "LICENSE") return "licenses/LICENSE-STAY-ON-TARGET.txt";
    const to = byFile.get(at);
    if (to && (!hash || to.anchors.has(hash))) return "#" + idOf(to, hash);
    return `${REPO}/blob/main/${at}${hash ? "#" + hash : ""}`;   // not in this guide: the same page on GitHub
  }
  function pic(p, src, alt, width) {
    const at = path.posix.join(path.posix.dirname(p.file), src), type = PICS[path.extname(at).toLowerCase()];
    if (!type) throw new Error(`${p.file}: ${src} is not a picture this page can hold`);
    return `<img src="data:${type};base64,${fs.readFileSync(path.join(ROOT, at)).toString("base64")}" alt="${esc(alt)}"${width ? ` width="${width}"` : ""}>`;
  }
  function inline(p, text) {
    const kept = [], keep = h => `\u0000${kept.push(h) - 1}\u0000`;
    const out = esc(text.replace(/`([^`]+)`/g, (_, c) => keep(`<code>${esc(c)}</code>`))
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => keep(pic(p, src, alt)))
      .replace(/\]\(([^)\s]+)\)/g, (_, to) => { const h = href(p, to); return "]" + keep(`${esc(h)}${h.startsWith("#") ? "" : "\" target=\"_blank\" rel=\"noopener noreferrer"}`); }))
      // eslint-disable-next-line no-control-regex
      .replace(/\[([^\]]+)\](\u0000\d+\u0000)/g, "<a href=\"$2\">$1</a>")
      .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*([^*\s][^*]*)\*/g, "<i>$1</i>");
    // eslint-disable-next-line no-control-regex
    const back = s => s.replace(/\u0000(\d+)\u0000/g, (_, n) => back(kept[n]));
    return back(out);
  }
  // Blocks: headings, lists (nested, with blocks in them), tables, quotes, code, the centered pictures, paragraphs.
  function blocks(p, lines) {
    const out = [];
    for (let i = 0; i < lines.length;) {
      const l = lines[i]; let m;
      if (!l.trim()) { i++; continue; }
      if (/^\s*```/.test(l)) {
        const code = []; for (i++; i < lines.length && !/^\s*```/.test(lines[i]); i++) code.push(lines[i]);
        i++; out.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`);
      } else if ((m = l.match(/^(#{1,6}) +(.+)$/))) {
        const n = m[1].length; out.push(`<h${n} id="${n === 1 ? p.id : idOf(p, slug(m[2]))}">${inline(p, m[2])}</h${n}>`); i++;
        if (n === 1 && p.subs.length > 1) out.push(`<p class="on">${p.subs.map(s => `<a href="#${idOf(p, slug(s))}">${esc(s.replace(/[*`]/g, ""))}</a>`).join("")}</p>`);
      } else if ((m = l.match(/^<p align="center">(<img [^>]+>)<\/p>$/))) {
        const at = n => (m[1].match(new RegExp(` ${n}="([^"]*)"`)) || [])[1] || ""; out.push(`<p class="pic">${pic(p, at("src"), at("alt"), at("width"))}</p>`); i++;
      } else if (/^\|/.test(l)) {
        const rows = []; for (; i < lines.length && /^\|/.test(lines[i]); i++) rows.push(lines[i].trim().slice(1, -1).split("|").map(c => inline(p, c.trim())));
        const row = (r, t) => `<tr>${r.map(c => `<${t}>${c}</${t}>`).join("")}</tr>`;
        out.push(`<div class="table"><table><thead>${row(rows[0], "th")}</thead><tbody>${rows.slice(2).map(r => row(r, "td")).join("")}</tbody></table></div>`);
      } else if (/^> ?/.test(l)) {
        const q = []; for (; i < lines.length && /^>/.test(lines[i]); i++) q.push(lines[i].replace(/^> ?/, "")); out.push(`<blockquote>${blocks(p, q)}</blockquote>`);
      } else if ((m = l.match(/^([-*]|\d+\.) +/))) {
        const tag = /\d/.test(m[1]) ? "ol" : "ul", items = [], mark = tag === "ol" ? /^\d+\. +/ : /^[-*] +/;
        while (i < lines.length && (m = lines[i].match(mark))) {
          const w = m[0].length, item = [lines[i].slice(w)];
          for (i++; i < lines.length; i++) {
            if (lines[i].startsWith(" ")) item.push(lines[i].slice(Math.min(w, lines[i].search(/\S|$/))));
            else if (!lines[i].trim() && (lines[i + 1] || "").startsWith(" ")) item.push("");
            else break;
          }
          while (i < lines.length && !lines[i].trim() && mark.test(lines[i + 1] || "")) i++;   // a blank line between two steps: still one list
          items.push(`<li>${blocks(p, item).replace(/^<p>([^]*?)<\/p>/, "$1")}</li>`);
        }
        out.push(`<${tag}>${items.join("")}</${tag}>`);
      } else {
        const t = [l]; for (i++; i < lines.length && lines[i].trim() && !/^(#|\||>|```|[-*] |\d+\. |<p )/.test(lines[i]); i++) t.push(lines[i]);
        out.push(`<p>${inline(p, t.join(" "))}</p>`);
      }
    }
    return out.join("\n");
  }

  const app = read("StayOnTarget.html"), version = app.match(/const JOI_VERSION = "([^"]+)"/)[1], icon = app.match(/<link rel="icon"[^>]*href="(data:[^"]+)"/)[1], title = KINDS[kind].title;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="icon" href="${icon}">
<style>${CSS}</style>
</head>
<body>
<nav aria-label="Pages"><p class="brand"><img alt="" width="24" height="24" src="${icon}"><b>${title}</b><span>${version}</span></p>
<ul>${pages.map(p => `<li><a href="#${p.id}">${esc(p.title)}</a></li>`).join("")}</ul></nav>
<main>
${pages.map(p => `<article>\n${blocks(p, p.md.split("\n"))}\n</article>`).join("\n")}
</main>
</body>
</html>
`;
}

// Verseglass colors (the --vg-* tokens in StayOnTarget.html), and the same hues on white for a PC set to light.
const CSS = `
:root { color-scheme: light dark; --ground: #F3F8FA; --panel: #FFFFFF; --raised: #E6F0F4; --text: #13232F; --soft: #41596A; --line: #C3D5DE; --link: #0A6C88; --accent: #0E88AB; }
@media (prefers-color-scheme: dark) { :root { --ground: #04080D; --panel: #08111A; --raised: #13232F; --text: #EAF6FB; --soft: #B9CDD8; --line: #234050; --link: #8EEAFF; --accent: #5FD8F5; } }
* { box-sizing: border-box; }
html { scroll-padding-top: 16px; }
body { margin: 0; background: var(--ground); color: var(--text); font: 16px/24px Barlow, "Segoe UI", system-ui, sans-serif; display: grid; grid-template-columns: 256px minmax(0, 1fr); }
nav { position: sticky; top: 0; height: 100vh; overflow: auto; padding: 24px 16px; background: var(--panel); border-right: 1px solid var(--line); }
.brand { display: flex; flex-wrap: wrap; align-items: center; gap: 0 8px; margin: 0 0 16px; padding: 0 8px; }
.brand b { flex: 1; min-width: 0; }
.brand span { flex-basis: 100%; padding-left: 32px; color: var(--soft); font-size: 12px; }
nav ul { list-style: none; margin: 0; padding: 0; } nav li { margin: 0; }
nav a { display: block; padding: 8px; color: var(--text); text-decoration: none; }
nav a:hover { background: var(--raised); }
main { padding: 32px; max-width: 880px; width: 100%; margin: 0 auto; }
article { padding-bottom: 32px; }
article + article { border-top: 4px solid var(--accent); padding-top: 32px; }
h1 { font-size: 32px; line-height: 40px; margin: 0 0 16px; }
h2 { font-size: 24px; line-height: 32px; margin: 40px 0 12px; padding-top: 16px; border-top: 1px solid var(--line); }
h3 { font-size: 20px; line-height: 28px; margin: 28px 0 8px; }
p, ul, ol { margin: 0 0 16px; }
li { margin-bottom: 8px; } li > ul, li > ol { margin: 8px 0 0; } li > p { margin-top: 8px; }
a { color: var(--link); } a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.on { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 14px; }
img { max-width: 100%; height: auto; vertical-align: middle; } .pic { text-align: center; margin: 24px 0; }
code { font: 14px/20px "JetBrains Mono", "Cascadia Mono", Consolas, monospace; background: var(--raised); padding: 0 4px; border-radius: 4px; overflow-wrap: anywhere; }
pre { background: var(--raised); padding: 12px 16px; border-radius: 4px; white-space: pre-wrap; } pre code { padding: 0; background: none; }
.table { overflow-x: auto; margin: 0 0 16px; } table { border-collapse: collapse; width: 100%; }
th, td { text-align: left; vertical-align: top; padding: 8px 12px; border-bottom: 1px solid var(--line); } th { color: var(--soft); font-size: 14px; }
blockquote { margin: 0 0 16px; padding: 12px 16px; border-left: 4px solid var(--accent); background: var(--raised); } blockquote p:last-child { margin: 0; }
@media (max-width: 800px) {
  body { display: block; } main { padding: 24px 16px; }
  nav { position: static; height: auto; padding: 16px; border: 0; border-bottom: 1px solid var(--line); } nav ul { columns: 2; } nav li { break-inside: avoid; }
}
@media print { nav { display: none; } body { display: block; } }
`;

module.exports = { makeGuide, slug };
if (require.main === module) {
  const [kind, out] = process.argv.slice(2);
  if (!KINDS[kind] || !out) { console.error("Usage: node .github/make-guide.js <obs|ingame> <file to write>"); process.exit(2); }
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, makeGuide(kind));
}
