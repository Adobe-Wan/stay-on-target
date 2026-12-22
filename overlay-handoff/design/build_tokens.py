#!/usr/bin/env python3
"""Verseglass token builder.

One source of truth -> tokens.css (CSS custom properties), tokens.json
(W3C Design Tokens Format 2025.10) and contrast-report.md (WCAG 2.2 maths
over the worst-case composite backdrop).

Run:  python3 build_tokens.py <out_dir>
"""
import json, sys, os

OUT = sys.argv[1] if len(sys.argv) > 1 else "."

# ---------------------------------------------------------------- primitives
# Verseglass 2.0 (2026-12-21): a hard-edged HUD look. Square corners with one chamfered corner, hairlines tinted with
# the accent instead of white, a cold blue-teal black for the ground and panels, one cyan accent, condensed caps for
# labels, tabs and buttons. Token names are unchanged from 1.x so every consumer keeps working; values moved.
P = {
  # night: the ground and the panel inks, a cold blue-teal black (names kept from 1.x, where they were navy)
  "navy.950": "#04080D", "navy.900": "#08111A", "navy.800": "#0C1822",
  "navy.700": "#13232F", "navy.600": "#1B3040", "navy.500": "#2A3A46",
  # steel: blue-teal neutrals for text
  "steel.50": "#EAF6FB", "steel.100": "#D3E5EE", "steel.200": "#B9CDD8",
  "steel.300": "#8FA8B6", "steel.400": "#6C8898", "steel.500": "#4C6474",
  # cyan: the one accent
  "cyan.200": "#BDF3FF", "cyan.300": "#8EEAFF", "cyan.400": "#5FD8F5",
  "cyan.500": "#47C3E6", "cyan.600": "#3CB4D7", "cyan.700": "#2878A0", "cyan.800": "#195A73",
  # blue: the 1.x accent, kept as primitives for anyone who pinned them. No semantic token points here now.
  "blue.200": "#C4E3FF", "blue.300": "#93CBFF", "blue.400": "#5EAEFA",
  "blue.500": "#2F8FE6", "blue.600": "#1D6FBF", "blue.900": "#06111C",
  # data: meter fills
  "teal.400": "#33D1B9",
  # status: separate from the accent so state never competes with brand
  "green.300": "#45E29B", "amber.300": "#FFB63F", "red.300": "#FF4C5F", "gold.300": "#FFD84D",
  "focus": "#FFD84D",
  "white": "#FFFFFF", "black": "#000000",
}

# alpha overlays (accent ink on the panel) and line strengths
ALPHA = {
  "ink.1": 0.04, "ink.2": 0.08, "ink.3": 0.14,
  "line.1": 0.10,   # dividers inside a panel
  "line.2": 0.16,   # panel and card edges
  "line.3": 0.48,   # control edges: the lowest accent alpha that keeps 3:1 on the panel over a white backdrop
  "line.4": 0.62,   # hovered control edge
  "highlight": 0.0, # no light catch on the top edge in 2.0: panels are flat
  "accent.soft": 0.10, "accent.selected": 0.20,
  "glass.panel": 0.92,   # editor panels, dialogs: near opaque, all text grades allowed
  "glass.hud": 0.90,     # chips and widgets over the game: text-1, text-2, text-3, accent and status
  "glass.menu": 0.96,    # popovers and menus
  "scrim": 0.55,
}

GLASS_BASE = P["navy.900"]
LINE_BASE = "cyan.400"   # lines are the accent at an alpha, not white

# ---------------------------------------------------------------- semantic
S = {
  # surfaces
  "surface.ground":      ("color", "{navy.950}", "Opaque page ground when nothing shows through (editor preview, docs)."),
  "surface.panel":       ("color", "{navy.900}", "Opaque panel fill: sticky heads and feet, and every panel under Reduce Transparency."),
  "surface.raised":      ("color", "{navy.800}", "Opaque row and card fill inside a panel (list rows, recipe rows)."),
  "surface.plate":       ("color", "{navy.700}", "Empty meter track, segment off, thumbnail well."),
  "surface.glass":       ("color", ("{navy.900}", "{alpha.glass.panel}"), "Panel fill over the game. Paired with blur.panel. Alpha is the WCAG floor, not a taste."),
  "surface.glass-hud":   ("color", ("{navy.900}", "{alpha.glass.hud}"), "Chips and widgets drawn over the game."),
  "surface.glass-menu":  ("color", ("{navy.900}", "{alpha.glass.menu}"), "Menus, popovers, tooltips."),
  "surface.ink-1":       ("color", ("{cyan.400}", "{alpha.ink.1}"), "Resting field and row fill inside a panel."),
  "surface.ink-2":       ("color", ("{cyan.400}", "{alpha.ink.2}"), "Hover fill, selected row."),
  "surface.ink-3":       ("color", ("{cyan.400}", "{alpha.ink.3}"), "Pressed fill, active tile."),
  "surface.scrim":       ("color", ("{navy.950}", "{alpha.scrim}"), "Dim behind dialogs."),
  # text
  "text.1":   ("color", "{steel.50}",  "Primary text and values."),
  "text.2":   ("color", "{steel.200}", "Secondary text, descriptions, field labels."),
  "text.3":   ("color", "{steel.300}", "Tertiary: caps labels, units, placeholders."),
  "text.disabled": ("color", "{steel.400}", "Disabled text and decoration only. Below 4.5:1, never for content."),
  "text.on-accent": ("color", "{navy.950}", "Text on a filled accent or status control."),
  "text.accent":    ("color", "{cyan.300}", "Links, active state text."),
  "text.selected":  ("color", "{cyan.400}", "Selected tab and current item text."),
  # lines
  "line.subtle": ("color", ("{cyan.400}", "{alpha.line.1}"), "Dividers inside a panel."),
  "line.default": ("color", ("{cyan.400}", "{alpha.line.2}"), "Panel edge, card edge."),
  "line.control": ("color", ("{cyan.400}", "{alpha.line.3}"), "Resting edge of fields and buttons. 3:1 on the panel composite (WCAG 1.4.11)."),
  "line.strong": ("color", ("{cyan.400}", "{alpha.line.4}"), "Hovered edge of fields and buttons."),
  "line.highlight": ("color", ("{white}", "{alpha.highlight}"), "Light catch on the top edge of glass. Off (alpha 0) in 2.0."),
  "line.accent": ("color", "{cyan.400}", "Active, selected edge, the chamfer line on a selected tile."),
  # accent and status
  "accent.default": ("color", "{cyan.400}", "Primary fill, sliders, the selected tab rail."),
  "accent.hover":   ("color", "{cyan.300}", "Primary fill on hover."),
  "accent.strong":  ("color", "{cyan.500}", "Pressed primary fill, the far end of a meter gradient."),
  "accent.soft":    ("color", ("{cyan.400}", "{alpha.accent.soft}"), "Tint behind a selected tab or a hovered outline button."),
  "accent.selected": ("color", ("{cyan.400}", "{alpha.accent.selected}"), "Tint behind a pressed tile or a chosen segment."),
  "meter.fill":     ("color", "{teal.400}", "Meter and segment fill for a reading (not a state)."),
  "meter.track":    ("color", "{navy.700}", "Empty part of a meter or segment."),
  "status.ok":      ("color", "{green.300}", "Bound, connected, saved, a switch that is on."),
  "status.warn":    ("color", "{amber.300}", "Needs attention, unbound, over range, a mode that is held (lock)."),
  "status.danger":  ("color", "{red.300}", "Destructive action text and edge."),
  "status.danger-soft": ("color", ("{red.300}", 0.12), "Hover fill of a destructive button."),
  "status.warn-soft": ("color", ("{amber.300}", 0.12), "Fill behind a warning box or an amber pressed button."),
  "status.ok-soft": ("color", ("{green.300}", 0.25), "Track of a switch that is on."),
  "focus.ring":     ("color", "{focus}", "Keyboard focus ring. Warm on purpose: it is the one thing that is never cyan."),
}

# ---------------------------------------------------------------- scales
SPACE = {"1": 4, "2": 8, "3": 12, "4": 16, "5": 20, "6": 24, "8": 32, "10": 40, "12": 48}
# 2.0: square corners. Every radius token is 0 except pill (switch tracks, status dots). Shape comes from the cut.
RADIUS = {"xs": 0, "sm": 0, "md": 0, "lg": 0, "xl": 0, "pill": 999}
# The cut: one chamfered corner, top right. Controls clip it; panels and cards draw a hairline across it.
CUT = {"sm": 4, "md": 8, "lg": 12}
BLUR = {"panel": 12, "hud": 8, "menu": 16}
SIZE = {"control": 36, "control-sm": 28, "control-lg": 44, "touch": 44, "panel-w": 352, "icon": 20, "icon-sm": 16, "fab": 56, "thumb": 16, "switch-w": 36, "switch-h": 20, "chip-h": 24, "meter-h": 8, "track-h": 4, "rail": 2, "keel": 4}
# Base 4 (AdobeWan, 2026-10-24): every size, gap, radius and line box is a multiple of 4. Type sizes are even and
# each pairs with a line height that lands the line box on the grid: 12/16 14/20 16/24 20/24 24/32 28/32 32/40.
TYPE_SIZE = {"xs": 12, "sm": 14, "md": 16, "lg": 20, "xl": 24, "2xl": 28, "3xl": 32, "4xl": 40, "5xl": 48}
LINE_HEIGHT = {"xs": 16, "sm": 20, "md": 24, "lg": 24, "xl": 32, "2xl": 32, "3xl": 40, "4xl": 40, "5xl": 48}
TRACKING = {"caps": "0.12em", "button": "0.08em", "wide": "0.04em", "normal": "0"}
# Case of control text (buttons, tabs, segments) and of labels (eyebrows, field keys, chips, status bars). A product
# whose copy rules keep buttons in Title Case sets --vg-case-control: none and keeps the rest of the look.
CASE = {"control": "uppercase", "label": "uppercase"}
WEIGHT = {"regular": 400, "medium": 500, "semibold": 600, "bold": 700}
FONT = {
  # Barlow for text and figures, Barlow Semi Condensed for caps labels, tabs and buttons, JetBrains Mono for tags,
  # keys and times. All three are SIL OFL fonts shipped in fonts/ (woff2, Latin), so nothing loads from the network.
  # Bahnschrift is the Windows built-in in the same DIN family, so a page without the files still looks right.
  "ui": ['Barlow', 'Bahnschrift', 'Segoe UI', 'system-ui', 'sans-serif'],
  "label": ['Barlow Semi Condensed', 'Bahnschrift SemiCondensed', 'Bahnschrift', 'Segoe UI', 'sans-serif'],
  "data": ['JetBrains Mono', 'Cascadia Mono', 'Consolas', 'ui-monospace', 'monospace'],
}
DURATION = {"fast": 120, "base": 180, "slow": 260, "enter": 220, "exit": 140}
EASE = {
  "out": [0.22, 1.0, 0.36, 1.0],      # ease-out-quint-ish: settles fast
  "in": [0.55, 0.0, 1.0, 0.45],
  "in-out": [0.65, 0.0, 0.35, 1.0],
}
SHADOW = {
  "raised": [{"x": 0, "y": 8, "blur": 24, "spread": -8, "color": ("{black}", 0.5)}],
  "overlay": [{"x": 0, "y": 14, "blur": 44, "spread": 0, "color": ("{black}", 0.65)}],
  "glow": [{"x": 0, "y": 0, "blur": 8, "spread": 0, "color": ("{cyan.400}", 0.6)}],
}

# ---------------------------------------------------------------- helpers
def hex_to_rgb(h):
  h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

def rgb_to_hex(rgb):
  return '#%02X%02X%02X' % tuple(int(round(c)) for c in rgb)

def resolve(ref):
  """{navy.900} -> hex; {alpha.x} -> float."""
  if isinstance(ref, str) and ref.startswith('{'):
    key = ref[1:-1]
    if key.startswith('alpha.'):
      return ALPHA[key[6:]]
    return P[key]
  return ref

def rgba_css(hexref, a):
  r, g, b = hex_to_rgb(resolve(hexref)); a = resolve(a)
  return f"rgba({r}, {g}, {b}, {a:g})"

def lum(rgb):
  def ch(c):
    c = c / 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
  r, g, b = rgb
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)

def contrast(fg, bg):
  l1, l2 = lum(fg), lum(bg)
  if l1 < l2: l1, l2 = l2, l1
  return (l1 + 0.05) / (l2 + 0.05)

def composite(top_hex, alpha, under_rgb):
  t = hex_to_rgb(top_hex)
  return tuple(alpha * t[i] + (1 - alpha) * under_rgb[i] for i in range(3))

# ---------------------------------------------------------------- CSS
def css_var_name(k): return '--vg-' + k.replace('.', '-')

css = []
css.append("/* Verseglass design tokens. Generated by build_tokens.py: edit the builder, not this file.\n"
           "   Tier 1 primitives (--vg-navy-900), tier 2 semantic (--vg-text-1). Components use tier 2 only.\n"
           "   Hex sRGB on purpose: some embedded browser hosts still run Chromium 103, which has no oklch(). */")
css.append(":root {")
css.append("  color-scheme: dark;")
css.append("  /* --- primitives --- */")
for k, v in P.items():
  css.append(f"  {css_var_name(k)}: {v};")
for k, v in ALPHA.items():
  css.append(f"  {css_var_name('alpha.'+k)}: {v:g};")
css.append("  /* --- semantic color --- */")
for k, (t, v, d) in S.items():
  val = rgba_css(*v) if isinstance(v, tuple) else resolve(v)
  css.append(f"  {css_var_name(k)}: {val};   /* {d} */")
css.append("  /* --- glass recipe --- */")
for k, v in BLUR.items():
  css.append(f"  --vg-blur-{k}: {v}px;")
css.append("  /* --- space (4px grid), radius, size --- */")
for k, v in SPACE.items(): css.append(f"  --vg-space-{k}: {v}px;")
for k, v in RADIUS.items(): css.append(f"  --vg-radius-{k}: {v}px;")
for k, v in CUT.items(): css.append(f"  --vg-cut-{k}: {v}px;")
for k, v in SIZE.items(): css.append(f"  --vg-size-{k}: {v}px;")
css.append("  /* --- type --- */")
for k, v in FONT.items():
  stack = ', '.join(f'"{f}"' if ' ' in f else f for f in v)
  css.append(f"  --vg-font-{k}: {stack};")
for k, v in TYPE_SIZE.items(): css.append(f"  --vg-text-{k}: {v}px;")
for k, v in LINE_HEIGHT.items(): css.append(f"  --vg-leading-{k}: {v}px;")
for k, v in TRACKING.items(): css.append(f"  --vg-tracking-{k}: {v};")
for k, v in WEIGHT.items(): css.append(f"  --vg-weight-{k}: {v};")
for k, v in CASE.items(): css.append(f"  --vg-case-{k}: {v};")
css.append("  /* --- motion --- */")
for k, v in DURATION.items(): css.append(f"  --vg-duration-{k}: {v}ms;")
for k, v in EASE.items(): css.append(f"  --vg-ease-{k}: cubic-bezier({', '.join(f'{x:g}' for x in v)});")
css.append("  /* --- elevation --- */")
for k, layers in SHADOW.items():
  parts = [f"{l['x']}px {l['y']}px {l['blur']}px {l['spread']}px {rgba_css(*l['color'])}" for l in layers]
  css.append(f"  --vg-shadow-{k}: {', '.join(parts)};")
css.append("}")
css.append("""
/* Transparency modes. The OS setting (Chromium 118 and later) and an in-app switch
   both land on the same attribute, because some hosts, such as a streaming browser source, do not forward OS preferences. */
@media (prefers-reduced-transparency: reduce) {
  :root:not([data-vg-transparency="full"]) { --vg-surface-glass: var(--vg-navy-900); --vg-surface-glass-hud: var(--vg-navy-900);
    --vg-surface-glass-menu: var(--vg-navy-900); --vg-blur-panel: 0px; --vg-blur-hud: 0px; --vg-blur-menu: 0px; }
}
:root[data-vg-transparency="reduced"] { --vg-surface-glass: var(--vg-navy-900); --vg-surface-glass-hud: var(--vg-navy-900);
  --vg-surface-glass-menu: var(--vg-navy-900); --vg-blur-panel: 0px; --vg-blur-hud: 0px; --vg-blur-menu: 0px; }

/* More contrast: lines go solid, tertiary text steps up a grade. */
@media (prefers-contrast: more) {
  :root { --vg-line-control: var(--vg-steel-300); --vg-line-default: var(--vg-steel-400); --vg-text-3: var(--vg-steel-200); }
}
:root[data-vg-contrast="more"] { --vg-line-control: var(--vg-steel-300); --vg-line-default: var(--vg-steel-400); --vg-text-3: var(--vg-steel-200); }

/* Reduced motion: durations collapse to zero. Components read the tokens, so nothing else changes. */
@media (prefers-reduced-motion: reduce) {
  :root { --vg-duration-fast: 0ms; --vg-duration-base: 0ms; --vg-duration-slow: 0ms; --vg-duration-enter: 0ms; --vg-duration-exit: 0ms; }
}
:root[data-vg-motion="reduced"] { --vg-duration-fast: 0ms; --vg-duration-base: 0ms; --vg-duration-slow: 0ms; --vg-duration-enter: 0ms; --vg-duration-exit: 0ms; }
""")
open(os.path.join(OUT, "tokens.css"), "w").write('\n'.join(css) + '\n')

# ---------------------------------------------------------------- DTCG JSON
def color_token(hexv, alpha=1.0, desc=None):
  r, g, b = hex_to_rgb(hexv)
  t = {"$type": "color", "$value": {"colorSpace": "srgb", "components": [round(r/255, 4), round(g/255, 4), round(b/255, 4)], "alpha": alpha, "hex": hexv.lower()}}
  if desc: t["$description"] = desc
  return t

def nest(d, path, value):
  for p in path[:-1]: d = d.setdefault(p, {})
  d[path[-1]] = value

J = {"$description": "Verseglass 2.0: tokens for overlay UIs and tools that sit on top of a live game scene. Format: W3C Design Tokens 2025.10."}
for k, v in P.items(): nest(J, ["primitive"] + k.split('.'), color_token(v))
for k, v in ALPHA.items(): nest(J, ["alpha"] + k.split('.'), {"$type": "number", "$value": v})
for k, (t, v, d) in S.items():
  if isinstance(v, tuple):
    tok = color_token(resolve(v[0]), resolve(v[1]), d)   # DTCG colors carry alpha; alias would lose it
  else:
    tok = {"$type": "color", "$value": v.replace('{', '{primitive.'), "$description": d}
  nest(J, k.split('.'), tok)
for k, v in SPACE.items(): nest(J, ["space", k], {"$type": "dimension", "$value": {"value": v, "unit": "px"}})
for k, v in RADIUS.items(): nest(J, ["radius", k], {"$type": "dimension", "$value": {"value": v, "unit": "px"}})
for k, v in CUT.items(): nest(J, ["cut", k], {"$type": "dimension", "$value": {"value": v, "unit": "px"}, "$description": "Chamfer on the top-right corner: controls clip it, panels draw a hairline across it."})
for k, v in BLUR.items(): nest(J, ["blur", k], {"$type": "dimension", "$value": {"value": v, "unit": "px"}})
for k, v in SIZE.items(): nest(J, ["size", k], {"$type": "dimension", "$value": {"value": v, "unit": "px"}})
for k, v in FONT.items(): nest(J, ["font", "family", k], {"$type": "fontFamily", "$value": v})
for k, v in TYPE_SIZE.items(): nest(J, ["font", "size", k], {"$type": "dimension", "$value": {"value": v, "unit": "px"}})
for k, v in WEIGHT.items(): nest(J, ["font", "weight", k], {"$type": "fontWeight", "$value": v})
for k, v in CASE.items(): nest(J, ["font", "case", k], {"$type": "string", "$value": v, "$description": "CSS text-transform for " + k + " text."})
for k, v in TRACKING.items(): nest(J, ["font", "letterSpacing", k], {"$type": "dimension", "$value": {"value": float(v.replace("em", "") or 0), "unit": "em"} if v != "0" else {"value": 0, "unit": "px"}})
for k, v in LINE_HEIGHT.items(): nest(J, ["font", "lineHeight", k], {"$type": "dimension", "$value": {"value": v, "unit": "px"}})
for k, v in DURATION.items(): nest(J, ["motion", "duration", k], {"$type": "duration", "$value": {"value": v, "unit": "ms"}})
for k, v in EASE.items(): nest(J, ["motion", "ease", k], {"$type": "cubicBezier", "$value": v})
for k, layers in SHADOW.items():
  nest(J, ["shadow", k], {"$type": "shadow", "$value": [
    {"color": color_token(resolve(l['color'][0]), l['color'][1])["$value"],
     "offsetX": {"value": l['x'], "unit": "px"}, "offsetY": {"value": l['y'], "unit": "px"},
     "blur": {"value": l['blur'], "unit": "px"}, "spread": {"value": l['spread'], "unit": "px"}} for l in layers]})
# Manufacturer MFD theme sets (themes/mfd-themes.json is their source: measured in game, approved by AdobeWan).
# Each set carries the four palette colors a widget uses and the six accent tokens it overrides under
# [data-vg-theme="<id>"] (themes/mfd-themes.css). Pick a set; do not mix colors across sets.
_tj = os.path.join(os.path.dirname(os.path.abspath(__file__)), "themes", "mfd-themes.json")
if os.path.exists(_tj):
  J["theme"] = {"$description": "Manufacturer MFD theme sets, one per Star Citizen shipmaker. Apply with data-vg-theme on the root element; each set swaps only the accent tokens."}
  for t in json.load(open(_tj))["themes"]:
    if not t.get("verseglass"): continue
    c = t["joi"]["colors"]; vg = t["verseglass"]
    g = {"$description": "%s. %s, %s confidence. Ships: %s." % (t["name"], t.get("verification", ""), t.get("confidence", ""), ", ".join(t.get("ships_sampled") or []))}
    g["palette"] = {
      "primary": color_token(c["primary"], 1.0, "MFD text. Widget labels and values."),
      "accent": color_token(c["accent"], 1.0, "Key color of the power screen. Live marks, bars, pressed buttons."),
      "background": color_token(c["background"], 1.0, "MFD screen fill. Widget panel fill."),
      "border": color_token(t["joi"]["border"], 1.0, "MFD outline. Widget border."),
    }
    g["accent"] = {
      "default": color_token(vg["--vg-accent-default"], 1.0, "Overrides accent.default."),
      "hover": color_token(vg["--vg-accent-hover"], 1.0, "Overrides accent.hover."),
      "strong": color_token(vg["--vg-accent-strong"], 1.0, "Overrides accent.strong."),
      "soft": color_token(vg["--vg-accent-default"], 0.14, "Overrides accent.soft."),
    }
    g["text"] = {"accent": color_token(vg["--vg-text-accent"], 1.0, "Overrides text.accent.")}
    g["line"] = {"accent": color_token(vg["--vg-line-accent"], 1.0, "Overrides line.accent.")}
    if t.get("stroke"):   # the maker's own border styling, derived from its projected HUD strip (AdobeWan, 2026-12-16)
      k = t["stroke"]
      g["stroke"] = {
        "$description": "Border styling of this maker's projected elements. Ships: %s. Extra: %s." % (k["ships_sampled"], k["extra"]),
        "color": color_token(k["color"], 1.0, "Stroke color of widget frames in this maker's look."),
        "weight": {"$type": "dimension", "$value": {"value": k["weight_px"], "unit": "px"}, "$description": "Stroke weight. Strokes are exempt from the base 4 rule."},
        "sides": {"$type": "string", "$value": k["sides"], "$description": "Which sides are drawn: all, top, bottom, left-right, brackets, round-brackets, corners or rail."},
        "shape": {"$type": "string", "$value": k["shape"], "$description": "Corner shape: square, rounded, chamfered (all four corners cut) hexagon or slanted."},
        "followsPosition": {"$type": "boolean", "$value": bool(k.get("follows_position")), "$description": "True when the style differs for left, center and right widgets."},
      }
    J["theme"][t["id"]] = g
json.dump(J, open(os.path.join(OUT, "tokens.json"), "w"), indent=2)

# ---------------------------------------------------------------- contrast report
WHITE, BLACK = (255, 255, 255), (0, 0, 0)
GREY = hex_to_rgb("#9AA6B2")   # a bright hangar wall / planet surface after blur
rows = []
def check(label, fg_hex, surface_alpha, need, large=False):
  worst = None
  for name, under in (("white", WHITE), ("grey", GREY), ("black", BLACK)):
    bg = composite(GLASS_BASE, surface_alpha, under)
    r = contrast(hex_to_rgb(fg_hex), bg)
    if worst is None or r < worst[1]: worst = (name, r, bg)
  ok = worst[1] >= need
  rows.append((label, fg_hex, f"{surface_alpha:g}", worst[0], rgb_to_hex(worst[2]), f"{worst[1]:.2f}", f"{need:.1f}", "pass" if ok else "FAIL"))
  return ok

allok = True
for alpha_name in ("glass.panel", "glass.menu"):
  a = ALPHA[alpha_name]
  allok &= check(f"text-1 on {alpha_name}", P["steel.50"], a, 4.5)
  allok &= check(f"text-2 on {alpha_name}", P["steel.200"], a, 4.5)
  allok &= check(f"text-3 on {alpha_name}", P["steel.300"], a, 4.5)
  allok &= check(f"text-accent on {alpha_name}", P["cyan.300"], a, 4.5)
  allok &= check(f"status-ok on {alpha_name}", P["green.300"], a, 4.5)
  allok &= check(f"status-warn on {alpha_name}", P["amber.300"], a, 4.5)
  allok &= check(f"status-danger on {alpha_name}", P["red.300"], a, 4.5)
  allok &= check(f"accent fill (slider, switch) on {alpha_name}", P["cyan.400"], a, 3.0)
  allok &= check(f"focus ring on {alpha_name}", P["focus"], a, 3.0)
a = ALPHA["glass.hud"]
allok &= check("text-1 on glass.hud", P["steel.50"], a, 4.5)
allok &= check("text-2 on glass.hud", P["steel.200"], a, 4.5)
allok &= check("text-accent on glass.hud", P["cyan.300"], a, 4.5)
allok &= check("accent fill on glass.hud", P["cyan.400"], a, 3.0)
# text-3 on hud is documented as not allowed; report it anyway
allok &= check("text-3 on glass.hud", P["steel.300"], a, 4.5)
allok &= check("text-selected on glass.hud", P["cyan.400"], a, 4.5)
allok &= check("status-danger on glass.hud", P["red.300"], a, 4.5)
check("text-disabled on glass.panel (decoration only, shown for the record)", P["steel.400"], ALPHA["glass.panel"], 3.0)
# control edge: white at line.3 alpha composited onto the panel composite, vs the panel composite
for alpha_name in ("glass.panel", "glass.hud", "glass.menu"):
  a = ALPHA[alpha_name]
  worst = None
  for name, under in (("white", WHITE), ("grey", GREY), ("black", BLACK)):
    bg = composite(GLASS_BASE, a, under)
    lc = hex_to_rgb(P[LINE_BASE])
    edge = tuple(ALPHA["line.3"] * lc[i] + (1 - ALPHA["line.3"]) * bg[i] for i in range(3))
    r = contrast(edge, bg)
    if worst is None or r < worst[1]: worst = (name, r, bg, edge)
  ok = worst[1] >= 3.0; allok &= ok
  rows.append((f"line-control edge on {alpha_name}", f"{LINE_BASE} @ {ALPHA['line.3']:g}", f"{a:g}", worst[0], rgb_to_hex(worst[2]), f"{worst[1]:.2f}", "3.0", "pass" if ok else "FAIL"))
# text on accent and status fills (filled buttons, the held lock, a filled warning chip)
for fill in ("cyan.400", "cyan.300", "cyan.500", "amber.300", "green.300", "gold.300"):
  r = contrast(hex_to_rgb(P["navy.950"]), hex_to_rgb(P[fill])); ok = r >= 4.5; allok &= ok
  rows.append((f"text-on-accent on {fill}", P["navy.950"], "1", "n/a", P[fill], f"{r:.2f}", "4.5", "pass" if ok else "FAIL"))
# text on opaque raised rows
for t_ in ("steel.50", "steel.200", "steel.300", "cyan.300"):
  r = contrast(hex_to_rgb(P[t_]), hex_to_rgb(P["navy.800"])); ok = r >= 4.5; allok &= ok
  rows.append((f"{t_} on surface.raised", P[t_], "1", "n/a", P["navy.800"], f"{r:.2f}", "4.5", "pass" if ok else "FAIL"))

md = ["# Verseglass contrast report", "",
      "Generated by `build_tokens.py` (Verseglass 2.0). Every pair is measured on the **worst-case composite**: the glass fill at its token alpha, composited over a pure white backdrop, a mid grey (a blurred hangar wall or planet) and black. The lowest of the three is what is reported. Glass base is " + GLASS_BASE + ".", "",
      "WCAG 2.2 targets: 4.5:1 for text (1.4.3), 3:1 for UI component edges, slider fills and focus rings (1.4.11).", "",
      "| Pair | Foreground | Glass alpha | Worst backdrop | Composite | Ratio | Needs | Result |", "|---|---|---|---|---|---|---|---|"]
for r_ in rows: md.append("| " + " | ".join(r_) + " |")
md += ["", f"**Overall: {'all required pairs pass' if allok else 'FAILURES PRESENT'}.**", "",
       "Rule that falls out of the maths: the glass alpha is not a taste setting. 2.0's status red (#FF4C5F) is the darkest text color in the set, and it needs a panel alpha near 0.90 over a white backdrop. So glass.panel is 0.92 and glass.hud 0.90: every text grade passes on both. Anything more transparent is the app's own choice through its opacity control. Lines are the accent at an alpha: line.control (0.48) is the lowest that keeps a 3:1 edge (WCAG 1.4.11)."]
open(os.path.join(OUT, "contrast-report.md"), "w").write('\n'.join(md) + '\n')
print("OK" if allok else "FAIL")
for r_ in rows:
  if r_[-1] == "FAIL": print("  ", r_)
