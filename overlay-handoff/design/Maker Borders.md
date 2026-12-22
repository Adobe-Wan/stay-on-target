# Maker Borders

Each shipmaker frames its projected readouts its own way. Verseglass keeps those border styles as a product-neutral set any product can use: the styles, every maker's definition, tokens, CSS properties, and an exact renderer, `Verseglass.frame` (in `components/bundle.js`). Version 4.0.1, 2026-12-18 (4.0.1 fixes the hexagon outset on short wide boxes). The Maker Borders component draws every style.

## Rules

1. **Newest wins.** When a maker contradicts itself, its newest flight-ready ship sets its current style. Older styles stay as **generations**, chosen with `data-vg-gen` (`legacy`, `classic`, `stinger`). A generation is a whole style: it takes nothing from the maker's current one.
2. **Content is never cut.** A frame with cut or rounded corners grows past the content box until its corners, and the lines on them, clear the content: `Verseglass.frame.outset(spec, w, h)`. Bars drawn outside the box need no outset. Glass under content stays a full rectangle.
3. **Concentric corners.** An inner line's radius is the outer radius minus the gap between them.
4. **Position mirrors.** A box is `left`, `center` or `right` in its group. Rail puts its thick part and hook on the box's own side, in the middle when centered. Slanted cuts its own side, both when centered. Tag cuts top-left and bottom-right on the left, top-right and bottom-left on the right, all four when centered. Slant Bar, Side Bar and Bar Brackets put the bar on the outer side, both sides when centered. A group reads as one mirrored set.
5. **Glow is for lines.** A glow never touches the fill, so frames never look washed out.
6. **Glass matches the maker's projected elements**, not only its screen fill.
7. **Strokes are exempt from base 4.** Everything else follows it.

## Makers

| Maker | id | Style | Weight | Color | Ink | Glass | Follows position |
|---|---|---|---|---|---|---|---|
| Aegis Dynamics | `aegis` | Rail (`rail`) | 1 px | `#6EDFF3` |  |  | yes |
| Anvil Aerospace | `anvil` | Inset Panel (`inset`) | 1 px | `#39BBA9` | `#3BC4AE` | `#0C1A20` at 85% | no |
| Anvil Aerospace · `legacy` | `anvil` | Brackets (`brackets`) | 1.5 px | `#5FFAEE` |  |  | no |
| AopoA | `aopoa` | Slant Bar (`slant-bar`) | 2.5 px | `#22DCFE` | `#BCFF28` | `#0B3A44` at 30% | yes |
| ARGO Astronautics | `argo` | Tag (`tag`) | 2 px | `#F4EC8B` | `#F4EC8B` |  | yes |
| Banu Souli | `banu` | Bar Brackets (`bar-brackets`) | 2 px | `#FB7B3B` | `#FCFF4A` | `#3A140A` at 35% | yes |
| Consolidated Outland | `consolidated` | Cap Bar (`cap-bar`) | 1 px | `#E8F2F2` | `#EEFF6F` | `#3E4C52` at 45% | no |
| Crusader Industries | `crusader` | Side Bar (`side-bar`) | 2.5 px | `#15A2E8` | `#20DCFE` | `#0A2C44` at 30% | yes |
| Drake Interplanetary | `drake` | Brackets (`brackets`) | 2.5 px | `#E59A3C` |  | `#C47412` at 25% to 34% | no |
| Esperia | `esperia` | Round Brackets (`round-brackets`) | 2 px | `#FC7057` |  |  | no |
| Esperia · `stinger` | `esperia` | Cap Bar (`cap-bar`) | 3 px | `#A873F9` | `#D9C8FF` | `#2A1050` at 55% | no |
| GATAC Manufacture | `gatac` | Hexagon (`hexagon`) | 1 px | `#776EFF` |  |  | no |
| Grey's Market | `greys` | CRT Bezel (`crt`) | 3 px | `#2B2E27` | `#BEFA94` | `#0F2A12` at 88% | no |
| Kruger Intergalactic | `kruger` | Rounded (`rounded`) | 2 px | `#95FDDC` |  |  | no |
| Mirai | `mirai` | Slanted (`slanted`) | 1 px | `#3AC2EE` |  |  | yes |
| MISC | `misc` | Round Brackets (`round-brackets`) | 3 px | `#F1D256` |  |  | no |
| Origin Jumpworks | `origin` | Round Brackets (`round-brackets`) | 1 px | `#92C7FB` |  | `#0C1A2A` at 60% | no |
| Roberts Space Industries | `rsi` | Angled Slab (`slab`) | 1 px | `#E6E8F5` | `#E6E8F5` | `#1A1D2A` at 80% | no |
| Roberts Space Industries · `legacy` | `rsi` | Notched (`notched`) | 2 px | `#C3E4FF` |  |  | no |
| Roberts Space Industries · `classic` | `rsi` | Round Brackets (`round-brackets`) | 2 px | `#A2ACE9` |  |  | no |

Greycat Industrial has no measured style and uses the default (`all`, 1 px, `vg-line-accent`).

## Styles

| Name | id | Follows position | Shape |
|---|---|---|---|
| All | `all` | no | A line on all four sides, at the box's own corner radius. |
| Top | `top` | no | A line along the top only. |
| Bottom | `bottom` | no | A line along the bottom only. |
| Left and Right | `sides` | no | Lines down the left and right sides. |
| Brackets | `brackets` | no | Square brackets on the left and right. With dots, a small square sits inside each corner. |
| Corners | `corners` | no | Short marks at the four corners. |
| None | `none` | no | No line. The fill stays. |
| Rail | `rail` | yes | A heavy rail along the bottom. Its thick part and upturned hook sit on the position side; centered, the thick part is in the middle. Thin open brackets above. |
| Inset Panel | `inset` | no | A dark panel with one continuous thin line all the way round, corners rounded 2 px. |
| Slant Bar | `slant-bar` | yes | A slanted bar outside the outer side (center: both sides). The panel stays a plain rectangle. Short ink ticks under it. |
| Tag | `tag` | yes | An outline with 5 px cut corners that mirror by position (left: top-left and bottom-right; right: top-right and bottom-left; center: all four), with a second-color rule under it. |
| Bar Brackets | `bar-brackets` | yes | Brackets with 3 px rounded corners, plus a heavy bar outside the outer side. |
| Cap Bar | `cap-bar` | no | A rounded glass tile with a short bar floating over the top and a thin rule under it. |
| Side Bar | `side-bar` | yes | A bar outside the outer side (center: both sides) and faint square brackets. |
| Round Brackets | `round-brackets` | no | Brackets with 6 px rounded corners on the left and right. |
| Hexagon | `hexagon` | no | Pointed ends on wide boxes, cut corners on square ones, and a heavy bar floating the full width of the top. |
| CRT Bezel | `crt` | no | A heavy bezel, 8 px radius, round a scanlined screen, with a thin inner line in a second color whose corners are concentric with the bezel. |
| Rounded | `rounded` | no | A line on all sides with 12 px corners (a pill on short boxes). |
| Slanted | `slanted` | yes | Corners slanted on the position side (left or right), on both sides when centered. |
| Angled Slab | `slab` | no | A dark slab with its top corners angled 8 px and a bright top edge. |
| Notched | `notched` | no | Corners notched 5 px, heavy left and right edges wrapping the notches, faint top and bottom. |

## Tokens and properties

Tokens: `vg-border-<maker>-color`, `-weight`, and where measured `-ink`, `-accent-2`, `-glass`, `-glass-alpha`; a generation adds its name (`vg-border-rsi-legacy-color`). Under `data-vg-theme` (and `data-vg-gen`) the same values arrive as `--vg-border-color`, `--vg-border-weight`, `--vg-border-style`, `--vg-border-follows-position`, `--vg-border-ink`, `--vg-border-glass`, `--vg-border-glass-alpha` and `--vg-border-accent-2`.

Deprecated, kept until the next major version: `vg-mfd-<maker>-stroke`, `-stroke-weight`, `-ink`, `-glass`, `-legacy-stroke` and the properties `--vg-stroke-color`, `--vg-stroke-weight`, `--vg-hud-ink`, `--vg-hud-glass`. The keyword properties `--vg-stroke-sides`, `--vg-stroke-shape` and `--vg-stroke-position` are replaced by `--vg-border-style` and `--vg-border-follows-position`.

## The renderer

```js
const F = Verseglass.frame;
const m = F.forMaker("argo", { position: "left" });   // { spec, color, ink, glass }
const o = F.outset(m.spec, 160, 48);
el.innerHTML = F.svg(m.spec, 160 + 2 * o, 48 + 2 * o, {
  color: m.color, ink: m.ink, fill: m.glass ? F.rgba(m.glass.color, m.glass.alpha / 100) : "rgba(10,16,32,.6)"
});   // place at -o, -o behind the content, overflow visible
```

A spec is `{ style, position, weight, opacity, radius, dots, accent2, fade, glow, backing }`; only `style` is required. Also `path()`, `lines()`, `isPlain()`, `styles`, `makers`. The source, build and tests live in the design system's `maker-borders/` folder: edit `src/maker-borders.json`, run `node build.js` and `node test/frame.test.js`.

Measured from AdobeWan's 4K cockpit screenshots (20 cockpits on 2026-12-15, 51 more on 2026-12-16); release order for "newest" from the Star Citizen Wiki. Not yet reviewed in a live scene.
