# Widgets and the editor

Part of the [product rules](../PRODUCT-RULES.md), which say how to read a date, a quote or "not decided".

All from AdobeWan unless marked.

## Widgets

- **A widget never changes size while inputs move.** Readouts reserve their width. (2026-10-07)
- Every axis can show a percent. (2026-10-06)
- **Values are on by default, inside the widget** (2026-12-21: "make the % labels appear by default, with a checkbox during the configuration process that defaults to on. Put the % on each axis line... You may need to move the label + bar inside the widget boxes. Put the Roll value underneath the 'arc' in small text as a %... No need to show axis labels, only the values, plus or minus sign, and percent."). New formations and ship layouts show sign, number and percent with no axis letters, laid over the input area (`valueIn`) so the box never grows. Sticks: up / down on the center line at the outer side (mirrored), left / right at the bottom center (AdobeWan picked this on a card, 2026-12-21). Roll: small text under the arc. Throttle: under the bar's center mark. One **Show Values** switch for every widget: its home is the Theme window (T), key V; setup's Check Your Controls and the Ship Layouts Look step show the same switch because AdobeWan asked for it there. The choice is saved in the profile (`settings.showValues`) and new widgets follow it. Saved layouts keep what they had until the pilot flips it.
- **Names and values fit their gauge, at 100% too** (AdobeWan, 2026-12-29, after a pilot's M60 hid its Roll arc behind the number: "shrink the font size if needed to make them fit. We want this to look clean and professional"). ROLL and THR are 8 px on a ship layout row under 48 px, and the arc is at least 8 px wider than "-100%". A row too low for names gets taller and keeps them (AdobeWan's pick, "Taller row, names stay"); where the cockpit has no room, the names go and the gauges stay full size.
- Effects start **off**: scanlines, Motion, Float, Flicker, Color Fringe. Pilots add effects step by step. Any new effect starts off too. (2026-10-17) AdobeWan's exceptions: Boost Glow is on in a new setup, and Quantum Travel is on everywhere, saved layouts too. (2026-12-27) Status Overlays and Speed Wall Indicators are on in a new setup. (2026-12-28)
- Padding does not change during a resize. Size sliders scale from the widget's center. (2026-10-17)
- A new default applies to **new** widgets only. A saved layout must look the same after an update. (2026-12-15) One approved exception: the Default theme's accent (#5FD8F5) and the widget typefaces (Barlow, JetBrains Mono) are Verseglass's in "All layouts, saved too". A color or font the pilot picked stays. (2026-12-27)
- Sizes stay subtle and streamer-friendly, and widgets must not cover MFDs, the HUD or the radar. (2026-12-14)
- **Never promise that viewers can't see the editor.** OBS's Interact window and the stream show one page, so while Edit Mode is open viewers see it, the cockpit picture and the zones. Edit Mode says "You're live: viewers can see the editor." while OBS streams, records or feeds a virtual camera; In-Game and a normal browser never do. (AdobeWan, 2026-12-29: "Capture Cockpit says viewers never see your picture. They can", then "Build all of it".)
- **Keep-clear zones are advice, not a rule.** A ship layout keeps its positions even where it overlaps a zone, and its zones and the amber warning start hidden. When the pilot sets a ship up on their own widgets (Choose Ship), the zones show, because the widgets were moved to fit them. Show Keep-Clear Zones (the ▾ beside Capture Cockpit) turns them on or off at any time. (AdobeWan 2026-12-17: "The keep clear is advice/a warning. Not a rule. Keep them hidden. But on the custom configuration wizard, show them.")
- **One control, one widget.** A physical control that does one job gets one widget for it. Pedals that are the throttle must not end up as a Throttle bar and a Pedals widget on the same axis. (2026-12-15: "during my bindings it mapped both throttle and pedals...this is strange.") In the build: the check offers My Pedals Do This and the separate bar leaves.

## Borders

- **Border Options** is the one control for a widget's border: its color, opacity, weight, style and Position. The old Border color folded into it (it is no longer in Colors). Style tiles are live previews in the widget's current colors. (2026-12-16: "more universal" than Stroke Options; Sides as "live preview tiles in the colors already selected in the UI")
- Each maker has its own border style, taken from the readouts it projects in its cockpits. When a maker contradicts itself, its **newest** flight-ready ship sets the style; older cockpits keep theirs. (2026-12-16)
- A group of widgets reads as one **mirrored** set: an asymmetric style puts its heavy side Left on the left widget and Right on the right one. A frame never cuts into a stick's input area. (2026-12-16)

- **Corner size** is in Border Options for every style that has corners, on widgets and groups. (AdobeWan, 2026-12-30, approving one Verseglass addition: an adjustable corner size on every border style, with today's sizes as the defaults.) Each style starts at the size measured on its maker's ships, and nothing is saved while it stays there. Styles measured square (Brackets, Corners, Rail, Side Bar) start at 0. All keeps using Corner radius. Picking another style brings that style's own corners (Claude's choice).
- A widget saved before Border Options has the plain border (All) it always had.

## Groups

- **A group can have a look of its own:** background, opacity, padding, corner radius, a border in any Border Options style, a divider line, a drop shadow and an outer glow. They are on the **Group** tab, shown while a whole group is selected, beside Layout and Style, which edit the widgets in it. (AdobeWan, 2026-12-30: "add the ability to give properties to layer groups, including background color, opacity, border styles, border radius, etc.")
- **It starts off.** Group Background is a switch per group, and a group nobody styled draws nothing, in saved layouts and new ones. A ship's own group, which moves everything together, has no background: "No background behind EVERYTHING." (AdobeWan, 2026-12-30)
- **The manufacturer look must be buildable with the editor's own tools** (AdobeWan, 2026-12-30), so a group and a widget share one Border Options and one Effects section and draw through the same code. A color the pilot hasn't picked follows the group's first widget (Claude's choice).
- Group opacity fades the background and the widgets by the same amount. (2026-12-30, the plan AdobeWan approved.) Where a widget with its own background overlaps the group's, both show, unlike Figma, which flattens a group first (Claude's choice: widgets stay separate elements).
- **Groups can sit inside groups**, as in Figma (AdobeWan, 2026-12-30: "Group for moving components / Left Joystick / Nested group/container: roll + Throttle, styled for a shared background plus border / Right stick"). Each click goes one group in, each Esc one out, Ungroup takes off one level, and Layers shows them indented.
- **What stands on a group's background is drawn together with it.** A widget outside the group is in front of all of it or behind all of it. A group with a background keeps it when only one of its widgets is left (Claude's choices).
- **Auto Layout** is a switch on a group's Group tab, with Direction (Side by Side, Stacked), one Gap and Alignment; space round the group stays Padding. (AdobeWan, 2026-12-30: "Reference figma for how groups/autolayout can be used for positioning or styling", then "Agreed with your recommendations" on a clickable mockup.)
  - **Off** in saved layouts, new groups and ship layouts. Turning it on takes the order, direction, gap and alignment the group already has.
  - **The middle of the group stays put** when it grows, not the top left as in Figma, because ship layouts are placed round the middle of the dash.
  - It moves widgets **only in Edit Mode**, on an edit. Loading, flying and Ship Detection never do.
  - It replaces **Arrange** for a group; Arrange stays for loose widgets. Align, Place and X / Y are off wherever Auto Layout decides the spot.
  - A Display Style switch keeps the ship's own spots, and Auto Layout goes on from them. Reset to Ship Layout turns it off. (Claude's choice)
  - When the Field of View or the ship's fit changes, a ship's group on Auto Layout moves **in one piece**. Moved by hand off the ship's spot, it stays there, whole.
  - Left out: wrapping, stretching a widget to fill space, and different gaps in one group.
- **Style on a whole ship reaches the background Roll and Throttle share**, because those two have none of their own. Picked by themselves, Style gives each its own. A background tilts when all its widgets have the same tilt (Claude's choices).

## Lining things up

- **Snapping and alignment go by the input area** (the stick's grid, the bar, the dial), not the box around the name and values. (2026-12-15: "make the snapping apply to the input areas instead of the box surrounding the labels, etc. People will want to line up grids")
- Labels hang off the input without moving it, and the pilot can choose which side a value sits on. (2026-12-15: "users should be able to switch the side that their labels show up on... we want the alignment of those separate labels to be related to the actual input, not the bounding box of the labels.")
- Each value's side is the pilot's choice, per widget: a stick's up / down value left or right and its left / right value below or above; a bar's value below, above, left or right. Defaults are **symmetrical**: the left stick is as far from the center as the right stick, measured by grids and bars, with values mirrored. (2026-12-16: "It should be symmetrical, so the left stick is the same distance from the center as the right stick. The padding/alignment is based on the grids/bars, not the labels. User should be able to customize which side of the widget each axis value/label gets placed.")
- Names in a row must never run into a neighbor's. (2026-12-15, from a screenshot where STRAFE, THROTTLE and PITCH / YAW ran together; the rule's wording is Claude's.)
- **The frame goes around the input too.** Hovering, selecting and the resize handles outline the input area, not the box around the name and values. (2026-12-16: "the bounding boxes in v5 are still around the entire component, not the input itself.") The Keep-Clear warning still outlines the whole widget, because the labels are what would cover an MFD (Claude's choice).

- **The keys a designer's hands know** (AdobeWan, 2026-12-31: "5 fixes: yes", on the proposals of the editor pressure test).
  - Undo, redo, Delete and Esc work while a switch or a slider has focus. A slider keeps its arrow keys, and a field that is typed in keeps every key.
  - **Align moves a group that is picked whole as one object**: by itself against the screen, its own background included; next to other things, against them.
  - While dragging, **Alt** moves a copy and leaves the original, **Shift** keeps to one axis, and **Ctrl** alone turns snapping off (Shift did too, before).
  - **Esc never leaves Edit Mode.** It steps back until nothing is selected. E, the Edit Mode switch and, In-Game, Ctrl+Alt+E leave.
  - Claude's choices: Alt can also be pressed after the drag began; a copy of part of a group stands outside it, as with Ctrl+D; to line up a group's own widgets with each other, ungroup them, pick fewer of them in Layers, or use Auto Layout.

## Theme window

- **The Theme window never covers the toolbar.** It starts below it, and what doesn't fit scrolls. (AdobeWan, 2026-12-29: "the theme window is full height, with no ability to shrink. Make it so it doesn't overlap the tool bar buttons") The bottom edge drags to make it shorter, and the height is remembered (Claude's way to give it the ability to shrink).

## Layers

- The left panel is as tall as what it lists, not the whole screen; the layer list gets a scroll bar only when the screen is too short for it. (AdobeWan, 2026-12-22)
- The Layers panel sits on the left and lists every widget, front first, with groups folded open and their members indented. **A layer's name is the widget's Label.** (2026-12-16: "Layer names will be the Labels applied to the widgets.") It replaces the home panel's On Screen list, so there is one list. **A grouped layer always lists what is in it** (AdobeWan, 2026-12-29: "Any layers that are grouped should have the contained items within"): Hull and Shield too.
- **Hull and Shield follows the rules of any other group** (AdobeWan, 2026-12-30: "For some reasons the 'all profiles' elements don't follow the same rules"). A double-click picks the part under the pointer ("double clicking on the elements should select the sub-elements"), and so does its row in Layers; Esc steps back to the pair. A right-click offers Separate and its other actions, on the canvas and in Layers, in OBS and In-Game. Ctrl+Shift+G separates, Ctrl+G combines. **A part moved by itself stays grouped** (AdobeWan's pick, 2026-12-30: "Stay grouped"): the pair then moves and resizes both. Differences kept, with the reason (Claude's): no Duplicate (there is one), no Rename (their names say what they are), no order (always in front), and it isn't selected together with widgets, because its spot can count in every profile and theirs can't.
- **Pick** takes a color from the pilot's own cockpit capture (which carries their ReShade look), averaged over a 5 x 5 patch. There is one Pick button. (2026-12-16, AdobeWan's yes to the plan)
