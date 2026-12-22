# Contrast

Verseglass 2.0. Every pair is measured on the **worst-case composite**: the glass fill at its token alpha, composited over a pure white backdrop, a mid grey (a blurred hangar wall or planet) and black. The lowest of the three is what is reported. Glass base is #08111A.

WCAG 2.2 targets: 4.5:1 for text (1.4.3), 3:1 for UI component edges, slider fills and focus rings (1.4.11).

| Pair | Foreground | Glass alpha | Worst backdrop | Composite | Ratio | Needs | Result |
|---|---|---|---|---|---|---|---|
| text-1 on glass.panel | #EAF6FB | 0.92 | white | #1C242C | 14.25 | 4.5 | pass |
| text-2 on glass.panel | #B9CDD8 | 0.92 | white | #1C242C | 9.55 | 4.5 | pass |
| text-3 on glass.panel | #8FA8B6 | 0.92 | white | #1C242C | 6.31 | 4.5 | pass |
| text-accent on glass.panel | #8EEAFF | 0.92 | white | #1C242C | 11.48 | 4.5 | pass |
| status-ok on glass.panel | #45E29B | 0.92 | white | #1C242C | 9.42 | 4.5 | pass |
| status-warn on glass.panel | #FFB63F | 0.92 | white | #1C242C | 8.98 | 4.5 | pass |
| status-danger on glass.panel | #FF4C5F | 0.92 | white | #1C242C | 4.82 | 4.5 | pass |
| accent fill (slider, switch) on glass.panel | #5FD8F5 | 0.92 | white | #1C242C | 9.43 | 3.0 | pass |
| focus ring on glass.panel | #FFD84D | 0.92 | white | #1C242C | 11.34 | 3.0 | pass |
| text-1 on glass.menu | #EAF6FB | 0.96 | white | #121B23 | 15.86 | 4.5 | pass |
| text-2 on glass.menu | #B9CDD8 | 0.96 | white | #121B23 | 10.63 | 4.5 | pass |
| text-3 on glass.menu | #8FA8B6 | 0.96 | white | #121B23 | 7.02 | 4.5 | pass |
| text-accent on glass.menu | #8EEAFF | 0.96 | white | #121B23 | 12.78 | 4.5 | pass |
| status-ok on glass.menu | #45E29B | 0.96 | white | #121B23 | 10.48 | 4.5 | pass |
| status-warn on glass.menu | #FFB63F | 0.96 | white | #121B23 | 9.99 | 4.5 | pass |
| status-danger on glass.menu | #FF4C5F | 0.96 | white | #121B23 | 5.37 | 4.5 | pass |
| accent fill (slider, switch) on glass.menu | #5FD8F5 | 0.96 | white | #121B23 | 10.50 | 3.0 | pass |
| focus ring on glass.menu | #FFD84D | 0.96 | white | #121B23 | 12.63 | 3.0 | pass |
| text-1 on glass.hud | #EAF6FB | 0.9 | white | #212931 | 13.41 | 4.5 | pass |
| text-2 on glass.hud | #B9CDD8 | 0.9 | white | #212931 | 8.99 | 4.5 | pass |
| text-accent on glass.hud | #8EEAFF | 0.9 | white | #212931 | 10.80 | 4.5 | pass |
| accent fill on glass.hud | #5FD8F5 | 0.9 | white | #212931 | 8.88 | 3.0 | pass |
| text-3 on glass.hud | #8FA8B6 | 0.9 | white | #212931 | 5.94 | 4.5 | pass |
| text-selected on glass.hud | #5FD8F5 | 0.9 | white | #212931 | 8.88 | 4.5 | pass |
| status-danger on glass.hud | #FF4C5F | 0.9 | white | #212931 | 4.54 | 4.5 | pass |
| text-disabled on glass.panel (decoration only, shown for the record) | #6C8898 | 0.92 | white | #1C242C | 4.19 | 3.0 | pass |
| line-control edge on glass.panel | cyan.400 @ 0.48 | 0.92 | white | #1C242C | 3.27 | 3.0 | pass |
| line-control edge on glass.hud | cyan.400 @ 0.48 | 0.9 | white | #212931 | 3.19 | 3.0 | pass |
| line-control edge on glass.menu | cyan.400 @ 0.48 | 0.96 | white | #121B23 | 3.40 | 3.0 | pass |
| text-on-accent on cyan.400 | #04080D | 1 | n/a | #5FD8F5 | 12.08 | 4.5 | pass |
| text-on-accent on cyan.300 | #04080D | 1 | n/a | #8EEAFF | 14.69 | 4.5 | pass |
| text-on-accent on cyan.500 | #04080D | 1 | n/a | #47C3E6 | 9.77 | 4.5 | pass |
| text-on-accent on amber.300 | #04080D | 1 | n/a | #FFB63F | 11.49 | 4.5 | pass |
| text-on-accent on green.300 | #04080D | 1 | n/a | #45E29B | 12.05 | 4.5 | pass |
| text-on-accent on gold.300 | #04080D | 1 | n/a | #FFD84D | 14.52 | 4.5 | pass |
| steel.50 on surface.raised | #EAF6FB | 1 | n/a | #0C1822 | 16.31 | 4.5 | pass |
| steel.200 on surface.raised | #B9CDD8 | 1 | n/a | #0C1822 | 10.93 | 4.5 | pass |
| steel.300 on surface.raised | #8FA8B6 | 1 | n/a | #0C1822 | 7.22 | 4.5 | pass |
| cyan.300 on surface.raised | #8EEAFF | 1 | n/a | #0C1822 | 13.14 | 4.5 | pass |

**Overall: all required pairs pass.**

Rule that falls out of the maths: the glass alpha is not a taste setting. 2.0's status red (#FF4C5F) is the darkest text color in the set, and it needs a panel alpha near 0.90 over a white backdrop. So glass.panel is 0.92 and glass.hud 0.90: every text grade passes on both. Anything more transparent is the app's own choice through its opacity control. Lines are the accent at an alpha: line.control (0.48) is the lowest that keeps a 3:1 edge (WCAG 1.4.11).
