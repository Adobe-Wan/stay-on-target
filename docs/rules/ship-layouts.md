# Ship layouts, Display Style and Projection

Part of the [product rules](../PRODUCT-RULES.md), which say how to read a date, a quote or "not decided". Keep-clear zones and borders: [widgets and the editor](widgets-and-editor.md).

All from AdobeWan unless marked.

## Display Style and Projection

- **Display Style**, at the top of the left panel in Edit Mode, switches a ship layout between Instrument Panel, Projection and Minimalist. It is the one visible switch and replaced the Look buttons on the ship's group in Layers. (AdobeWan, 2026-12-22: "In Edit Mode, add a lightweight way to switch between Instrument Panel, Projections, and Minimalist. Something like "Display Style" on the left hand panel.")
- **Switching keeps the pilot's work.** Bindings, names, text and highlight colors, added widgets and removed widgets stay in all three. Instrument Panel and Projection also keep spots and sizes, with no question: only light, glass and tilt change, and **X** swaps the two. Minimalist puts the sticks elsewhere, so it asks before it moves a widget the pilot moved. (AdobeWan, 2026-12-22: "need to be able to swap between instrument panels and projections more easily"; the X key and the details are Claude's.)
- **Projection is lit from the cockpit's own projector.** Where a ship's radar is projected from a lens above the widgets, every beam starts at that same point, at any distance; only a lens inside the radar's disc is left out. (AdobeWan, 2026-12-28, the Gladius: "they should have been able to 'emit' from the same place that the beams that make up the radar emit from, so they would look like part of the cockpit") A 64 px distance limit, Claude's choice on 2026-12-18, had moved the Gladius, Vanguard and Ares to light from below the screen.
- **Light from a ship's own emitter is a soft haze**, not lines: wide, uneven and subtle, with no outline, dot or wedge, so it holds up when head tracking moves the dash away from it. It is a Projector setting (Rays reach > Soft Haze). A layout saved earlier keeps its rays until Reset to Ship Layout. (AdobeWan, 2026-12-28: "Want to make sure things don't look blocky- they should look like natural projector beams that are subtle based on the in-game projectors"; picked from three mock-ups)
- **An emitter the pilot moved by hand stays where they put it** through Display Style, X and Minimalist. Only Reset to Ship Layout, or placing the ship again, puts back the ship's own. (AdobeWan, 2026-12-28: "some of my manually configured projector emitter positions got wiped")

## Placing a ship layout

- **Every way of placing a ship layout takes the pilot's own inputs along** (release 3 plan, 2026-12): setup, the Ships window and Ship Detection use one function (`placeShip`). Pedals, keys, mouse buttons and labels come too, bound, beside the ship's group. Pedals with no toe brakes are one axis, so they fill their job's own spot (Roll, Throttle, Yaw); with toe brakes they stay a Pedals widget. A stick whose two jobs are on two devices shows one bar for each, in the stick's spot and frame. A stick or bar is matched by the job the pilot gave it (its axis words, its name, the same axes in another profile, or Star Citizen's own bindings), never guessed; one whose job isn't known stays as it is. The next ship starts in the look the pilot chose last, Instrument Panel until then.

- **A new profile is suggested only when it protects something the pilot made.** (AdobeWan, 2026-12-23: "This profile system is confusing. If I'm using the suggested Drake Buccaneer profile, shouldn't it not create a new profile? I didn't customize anything". The details are Claude's.) A profile still as setup made it goes straight into the ship's layout, bindings kept, with no question. Binding, Show Values and I Don't Use This are part of setup, not changes. Once the pilot changed the profile, Place the Layout asks and suggests New Profile. The same goes for a profile that already holds a ship: as it was placed, replacing that ship is suggested; once the pilot moved or restyled it, New Profile is. Picking a Display Style is not a change. **This Profile** moves the pilot's own widgets; it never adds a second set (that choice is **Add Beside My Widgets**).

- **Ship Layouts always offers Let Telemetry Pick My Ship** (AdobeWan, 2026-12-29: "'use ship telemetry' should still be an option, in case they chose something custom and wanted to change it back"). It has setup's card and name, over the ships, and is picked while telemetry picks. Pressing it turns Ship Detection on (with its own dialog the first time), ends a pause, and loads the layout of the ship the pilot sits in now, not only the next one. The layout that was on screen stays in its own profile, unchanged. This is an exception to "one way in", beside Settings › Ship Detection. How it does this is Claude's.

- **The Drake Golem's row sits at the bottom center**, under the window's lower frame, not on the dash to the left. (AdobeWan, 2026-12-29, on the Golem OX: "placed off to the left, seems like they could be centered and affixed to the bottom"; the spot is from their screenshot.) A saved layout keeps its place until Reset to Ship Layout.

- **In Minimalist, Roll and Throttle stand midway between the sticks**, both gaps equal. On the Drake Clipper, Drake Cutter, P-72 and Razor they leave the spot the other two looks use (`mid` in the ship's look). The RAFT, Defender, Vulture, 600i and Mantis keep theirs far left, off the window. (AdobeWan, 2026-12-29: "Build all of it", on the 3.3.1 plan.) A saved layout keeps its place until Reset to Ship Layout.

- **Pedals beside a ship's row keep their whole percent on the screen**, 4 px clear of its edge. (Same yes.) Pedals in a saved layout stay where they are, and Reset to Ship Layout doesn't move them.

## AdobeWan's sample layouts

- They are made for Star Citizen with **Advanced HUD off**, and must say so when picked. (2026-12-15: "minimalist is advised that Advanced HUD be turned off. there should be a warning when it is selected, otherwise it will overlap in game elements")
