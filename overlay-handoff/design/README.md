Verseglass is an interface system for overlays and tools that sit on top of Star Citizen, Squadron 42 or any live scene, made to be shared by any product. Version 2.0 reads as a ship's instrument: deep navy plates, one cyan accent drawn in hairlines, square edges with a single cut corner, condensed type for everything that names a thing, and WCAG 2.2 AA by construction. It shares a world with the game (cold light, precise type, quiet motion) and stays readable over anything the game puts behind it.

Every token is prefixed `vg-` and compiles to a `--vg-*` custom property. Component classes are `.vg-block`, `.vg-block__part`, `.vg-block--variant`.

## Principles

1. **Readable over anything.** The backdrop is not ours: black space one second, a white planet the next. Glass alphas are measured so every text grade passes 4.5:1 over pure white (see Contrast). Never put text on glass thinner than `vg-surface-glass-hud`.
2. **Square, with one cut.** Corners are square (`vg-radius-*` are 0). Every control clips its top-right corner (`vg-cut-sm`, 4px); panels, dialogs and the toolbar clip a larger one (`vg-cut-lg`, 12px) and draw a hairline across it, so the edge reads as one line. Only switch tracks and status dots are round.
3. **Lines are light, not white.** Every hairline is the accent at an alpha: `vg-line-subtle` (0.10), `vg-line-default` (0.16), `vg-line-control` (0.48, the 3:1 floor), `vg-line-strong` (0.62). Fills inside glass are the accent at 0.04 to 0.14, never white.
4. **One sheet of glass per stack.** A panel blurs the scene once. Everything inside it is flat: `vg-surface-raised` for controls, `vg-surface-ink-*` for hover and pressed. Never nest a second blur.
5. **State lives in ARIA.** Style selected, pressed and current from `aria-selected`, `aria-pressed` and `aria-current`. Never add an `.active` class that can drift from what a screen reader hears.
6. **Labels sit next to their values.** A field is one box with its key and value side by side. Never use space-between to push a label to one edge and its value to the other.
7. **Base 4.** Every space, size, cut, blur, font size and line box is a multiple of 4 px. Strokes (1px lines, 2px rails) are the only exception. Element defaults follow it too (96 px = 4 × 24).
8. **Motion is a courtesy.** Three durations and two easings, all 0ms under reduced motion. No float, flicker or ambient drift.
9. **Cyan is the instrument, gold is the hand.** One cyan accent does hover, selection, rails and primary actions. `vg-focus-ring` is gold and the only non-cyan thing ever drawn around a control. Status never borrows the accent; a switch that is on is `vg-status-ok` green.

## Content

- US spelling. Sentences, short and plain, everywhere text is content.
- Words that name things (buttons, tabs, section titles, field keys, eyebrows, chips) are set in the label face. Field keys, eyebrows and chips are always caps (`vg-case-label`). Buttons, tabs and titles follow `vg-case-control`: uppercase by default. A product whose rule is Title Case ("Add Item", "Snap On") sets it to `none` and keeps its words.
- Name things by what the person sees or holds, in their words, not internal ids.
- Status words are one or two words in a Chip: "Ready", "Pending", "On screen".
- Hints tell the next action ("Press a key to assign it."), never blame ("Invalid input").
- No emoji. Glyphs like + and the undo arrows are text.

## Color

- Ground: `vg-surface-ground` (navy-950, #04080D) only where nothing shows through.
- Glass: `vg-surface-glass` (navy-900 at 0.92) for panels and dialogs, `vg-surface-glass-hud` (0.90) for chips and HUD elements over the game, `vg-surface-glass-menu` (0.96) for menus. Pair each with its blur: `vg-blur-panel` 12px, `vg-blur-hud` 8px, `vg-blur-menu` 16px. `vg-surface-panel` is the same navy, opaque: sticky heads and feet, and every panel under Reduce Transparency.
- Raised: `vg-surface-raised` (navy-800) behind buttons, fields and rows; `vg-surface-plate` (navy-700) for wells and meter tracks.
- Text: `vg-text-1` for values and primary text, `vg-text-2` for descriptions and secondary text, `vg-text-3` for keys, units and placeholders. `vg-text-selected` (the accent) for the selected tab and chosen item, `vg-text-accent` for links, `vg-text-on-accent` on accent fills, `vg-text-disabled` for decoration only.
- Accent: `vg-accent-default` (cyan-400, #5FD8F5) for fills, rails and lit edges, `vg-accent-hover`, `vg-accent-strong` pressed, `vg-accent-soft` behind an accent edge, `vg-accent-selected` for a chosen tile or pressed toggle.
- Meters: `vg-meter-fill` (teal) on `vg-meter-track`, with `vg-shadow-glow`.
- Status: `vg-status-ok` green, `vg-status-warn` amber, `vg-status-danger` red, each with a `-soft` fill. Always with a word; color only confirms.
- Neutrals are steel, never pure grey. Primitives (`vg-navy-*`, `vg-steel-*`, `vg-cyan-*`, `vg-teal-400`, `vg-gold-300`) exist so semantic tokens can be re-pointed in one place; components use semantic tokens only. `vg-blue-*` stay as 1.x primitives for products that still point at them.

## The layering model

| Layer | What | Surface | Blur | Allowed text |
|---|---|---|---|---|
| L0 | The game, a stream scene, a screenshot | none | none | none |
| L1 | Scrim behind dialogs | `vg-surface-scrim` | none | none |
| L2 | Panels, toolbar, dialogs | `vg-surface-glass` (0.92) | `vg-blur-panel` | all |
| L2h | Chips and HUD elements over the game | `vg-surface-glass-hud` (0.90) | `vg-blur-hud` | all |
| L2m | Menus, popovers, tooltips | `vg-surface-glass-menu` (0.96) | `vg-blur-menu` | all |
| L3 | Buttons, fields, rows, tiles inside glass | `vg-surface-raised`, `vg-surface-ink-1/2/3` | never | all |

The darkest text color is status red, and it sets the floor: 0.90 is the lowest navy alpha where it still passes 4.5:1 over white. When an app lets the user lower an element's opacity, that is the user's choice; below 0.90 only text-1, text-2 and the accent are guaranteed.

The glass recipe:

```css
.vg-glass {
  background-color: var(--vg-surface-glass);
  backdrop-filter: blur(var(--vg-blur-panel));
  border: 1px solid var(--vg-line-default);
  clip-path: polygon(0 0, calc(100% - var(--vg-cut-lg)) 0, 100% var(--vg-cut-lg), 100% 100%, 0 100%);
  /* the hairline across the cut */
  background-image: linear-gradient(225deg, transparent 50%, var(--vg-line-default) 50%, var(--vg-line-default) calc(50% + 1px), transparent calc(50% + 1px));
  background-size: var(--vg-cut-lg) var(--vg-cut-lg); background-position: top right; background-repeat: no-repeat; background-origin: border-box;
}
```

## Type

Three faces, all under the SIL Open Font License, shipped as Latin woff2 subsets in `fonts/` (no web font service).

- **Text** (`ui` family, `vg-font-ui`): Barlow, then Bahnschrift and Segoe UI. Body, hints, descriptions, values in fields.
- **Label** (`label` family, `vg-font-label`): Barlow Semi Condensed, then Bahnschrift SemiCondensed. Buttons and tabs at semibold with `vg-tracking-button` (0.08em); titles at bold with `vg-tracking-wide` (0.04em), panel titles in caps; keys, eyebrows and chips at semibold caps with `vg-tracking-caps` (0.12em).
- **Data** (`data` family, `vg-font-data`): JetBrains Mono, then Cascadia Mono, for values, units, keys and coordinates, always with `font-variant-numeric: tabular-nums`.
- Scale (size / line box): 12/16, 14/20, 16/24, 20/24, 24/32, 28/32, 32/40, 40/40, 48/48. Size and line box tokens are `vg-text-*` and `vg-leading-*` with matching suffixes; always use the pair.
- Weights 400, 500, 600, and `vg-weight-bold` 700 for titles in the label face only. Titles get `text-wrap: balance`.
- A product that inlines the fonts into one offline file adds `font-src data:` to its Content Security Policy; nothing is fetched.

## Spacing, cut, size

- Space: `vg-space-1` 4, `-2` 8, `-4` 16, `-6` 24, `-8` 32 are the primary steps; `-3` 12 and `-5` 20 are half steps for dense panel work; `-10` 40 and `-12` 48 for page spacing.
- Cut: controls `vg-cut-sm` (4), tiles and cards `vg-cut-md` (8), panels, dialogs and the toolbar `vg-cut-lg` (12). Radius tokens stay at 0 so older rules square up; `vg-radius-pill` is for switch tracks only.
- Controls are `vg-size-control` (36) tall, small `vg-size-control-sm` (28). Use `vg-size-touch` (44) for in-game and touch surfaces.

## Signature marks

Only these:

- **The cut:** one chamfered corner, top right, on every control and panel, with a hairline across it on panels and cards.
- **The hatch:** slanted stripes in `vg-line-strong` before an eyebrow, or beside a title or a maker name (`.vg-hatch`).
- **The rail:** a 2px accent line under the selected tab (`vg-size-rail`), and the 4px keel on the current list row (`vg-size-keel`).
- **The lit cut:** a chosen tile or card turns its edge and its cut hairline to the accent.

## Modes

Each mode follows the OS media query and an attribute on `<html>`, because some hosts (a streaming browser source, for one) do not forward OS preferences. Apps should offer the switch themselves.

| Mode | Media query | Attribute | Effect |
|---|---|---|---|
| Reduced transparency | `prefers-reduced-transparency: reduce` | `data-vg-transparency="reduced"` | Glass goes opaque navy-900, blur 0. `full` overrides the OS. |
| More contrast | `prefers-contrast: more` | `data-vg-contrast="more"` | `vg-line-control` and `vg-line-default` go solid steel, `vg-text-3` steps up to steel-200. |
| Reduced motion | `prefers-reduced-motion: reduce` | `data-vg-motion="reduced"` | Every `vg-duration-*` goes to 0ms. |

The color themes "Reduced transparency" and "More contrast" on this page preview the first two modes' color changes.

## Focus

One rule: a 2px `vg-focus-ring` outline, drawn inside the control's edge (`outline-offset: -2px`) so the cut corner never clips it. It passes 3:1 on every glass grade and is never confused with selection, which is always cyan.

## Iconography and logo

Verseglass ships no icon set and no logo. Glyphs such as + and the undo and redo arrows are set as text. When an app draws icons, size them with `vg-size-icon` (20) or `vg-size-icon-sm` (16), color them `vg-text-2` at rest and `vg-accent-default` when active or beside a title, and give icon-only buttons an `aria-label`. Products set their name in plain type, in the label face.

## What this system refuses

- Rounded corners, pill buttons, more than one cut corner on a control.
- White hairlines or white fills inside glass.
- Four-corner brackets, scanlines, chromatic fringing, flicker, anything that moves on its own.
- Pure greys, Inter, and bold in the text face.
- Space-between label and value rows.
- Glass below the measured alpha, and a blur inside a blur.

## Manufacturer theme sets

Seventeen shipmaker palettes, measured in game, are first-class tokens: `vg-mfd-<id>-text`, `-accent`, `-fill` and `-outline` (for example `vg-mfd-drake-accent`). They are unchanged in 2.0. Use one set at a time for anything drawn over the game, and `data-vg-theme="<id>"` to re-point the editor accent to match. The Manufacturer themes page lists every set, its ids, its values and the ships it was measured from. Each maker's border style, ink and glass are in Maker Borders, with an exact renderer, `Verseglass.frame`. Maker borders are drawn as measured and are never clipped by the cut.

## Using it in code

The token source of truth is `build_tokens.py` in the `design-system/` folder, kept apart from any product's repository: it generates `tokens.css`, `tokens.json` (W3C Design Tokens 2025.10) and the contrast report. `components.css` holds the `.vg-*` classes and `themes/mfd-themes.css` the manufacturer themes. This system's `components/bundle.css` is those stylesheets together, with `@font-face` rules for `fonts/`, and its tokens are the same values in this page's format. A product that ships as one offline file can paste its own copy of the tokens and inline the fonts as data URLs. Hosts as old as Chromium 103 must work, so values stay hex and rgba, never `oklch()` or `color-mix()`. See Adopting for how a product takes the system on, including the changes from 1.x to 2.0.
