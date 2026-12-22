# Adopting

## Any product

Link or paste `tokens.css` and `components.css` from the `design-system/` folder (or use this system's compiled `tokens.css` and `components/bundle.css`), then re-point the six accent tokens that make the product its own:

```css
:root {
  --vg-accent-default: #7CD9C8;
  --vg-accent-hover:   #A6E8DC;
  --vg-accent-strong:  #4FBFAC;
  --vg-text-accent:    #A6E8DC;
  --vg-accent-soft:    rgba(124, 217, 200, 0.10);
  --vg-line-accent:    var(--vg-accent-default);
}
```

Lines and ink are the accent at an alpha, so re-point `--vg-line-*` and `--vg-surface-ink-*` with the new accent's rgb at the same alphas. Re-run the contrast check for the new accent against navy-900 at 0.92 and 0.90 (`build_tokens.py` does it when you change the primitive). Everything else, from spacing to focus, carries over unchanged, so two products feel like siblings instead of twins.

Load the fonts from `fonts/` (the `@font-face` rules are at the top of `components/bundle.css`), or inline them as data URLs in a product that ships as one offline file and add `font-src data:` to its Content Security Policy. If the product writes buttons, tabs and titles in Title Case, set `--vg-case-control: none`; keys, eyebrows and chips stay caps.

For shipmaker frames, load `components/bundle.js` and use `Verseglass.frame` (see Maker Borders). Never clip a maker border with the cut: a tile that carries one sets `clip-path: none`.

## Example: a single-file input overlay

One product, an input overlay that ships as one offline HTML file, pastes the tokens and a thin adapter into its single `<style>` (in rem, px ÷ 16, with a 16px base font). It inlines the three faces as data URLs and allows `font-src data:` only. Its editor chrome is restyled on Verseglass tokens and keeps its Title Case buttons (`--vg-case-control: none`); its own on-screen element variables stay untouched so existing snapshots don't change. A Reduce Transparency setting sets `data-vg-transparency="reduced"`, and `data-vg-theme` is set when every element shares one manufacturer theme.

| Before | Verseglass |
|---|---|
| `--ui-accent: #4fd1ff` | `vg-accent-default` for fills, `vg-text-accent` for text |
| `--panel: #0d131b` | `vg-surface-glass` over navy-900 |
| `--text: #e8f1f8` | `vg-text-1` |
| `--muted: #8a9aab` | `vg-text-3` |
| `--edge: rgba(255,255,255,.32)` | `vg-line-control` (the accent at 0.48, measured for 3:1) |
| `--hot: #ff5d73` | `vg-status-danger` |
| focus `#ffd34d` | `vg-focus-ring` |
| `"Segoe UI"` | the `ui` family, and the `label` family for controls and titles |

## From 1.x to 2.0

Token names are kept, so a 1.x product picks up 2.0 by taking the new values. What changes for it:

- Radius tokens are 0. Add the cut: `clip-path` with `vg-cut-sm` on controls, `vg-cut-lg` with the hairline on panels (see the README's glass recipe). Draw focus inside the edge (`outline-offset: -2px`).
- Lines and ink inside glass are cyan at an alpha, not white. `vg-line-highlight` is transparent.
- New tokens: `vg-surface-panel`, `-raised`, `-plate`; `vg-text-disabled`, `-selected`; `vg-line-strong`; `vg-accent-selected`; `vg-meter-fill`, `-track`; `vg-status-ok-soft`, `-warn-soft`; `vg-cut-*`; `vg-size-rail`, `-keel`; `vg-font-label`; `vg-tracking-button`; `vg-weight-bold`; `vg-text-4xl`, `-5xl`; `vg-case-control`, `vg-case-label`; `vg-shadow-glow`.
- Glass is denser (0.92 panel, 0.90 HUD, 0.96 menu) so status red passes on HUD glass too.
- Focus is gold #FFD84D; a switch that is on is green.
- Values that a product pins in tests (colors, fonts) change; manufacturer themes and maker borders do not.

## Changing a token

Edit the dictionaries at the top of `build_tokens.py`, run `python3 build_tokens.py .`, and attach the regenerated `contrast-report.md` to the change. Then update this design system to match so the two never drift.
