[← Guide](../../README.md#guide)

# Ship Detection and Link

With Ship Detection on, your layout changes by itself when you change ships, and the overlay hides on foot, in menus and in gunner or crew seats. It is the first choice if you want to set up once and forget it. It uses Star Citizen's own Game Telemetry: live flight data the game shares with programs on your PC.

**Don't want this?** Pick your ship yourself in **Ship Layouts** (S). Sticks and pedals work without any of it.

## What is Stay On Target Link?

A small helper app for the OBS version: `StayOnTarget-Link.exe`, in the same folder as the overlay. A page in OBS can't read the game, so Link does it and passes on three things:

- your ship and seat, for Ship Detection
- your [Star Citizen bindings](bindings.md#bindings-from-star-citizen)
- [keys that light up while you fly](keys-and-mouse.md#keys-while-you-fly-in-obs)

Link has no window, only an icon by the clock. Nothing runs until you start it. **In-Game has it built in,** so skip step 2 below.

## Turn it on

1. **In Star Citizen,** open **Options → Comms, FOIP, VR & Head Tracking** and set **Game Telemetry** to **Yes**. If you see *Local Services Access* there, choose **Local Only**.
2. **In OBS only:** double-click `StayOnTarget-Link.exe`. If Windows warns you, choose **More info → Run anyway**. When it asks, press **Start With Windows**, so it is always ready.
3. **In Stay On Target,** open the editor and press **Ship Layouts** (S). Press **Let Telemetry Pick My Ship**. During setup, the same card is on the Pick Your Ship screen, already picked: press **Next**.
4. **Sit in a pilot seat** in the game. The layout for that ship loads.

**To check it,** open **Settings → Ship Detection** in the editor. It says **Connected to Star Citizen**, or what is still missing.

<p align="center"><img src="../settings-ship-detection.png" width="300" alt="Settings with Ship Detection open under Star Citizen: Pick Layouts, Manually or With Telemetry, and what is shared"></p>

**Asked for a passphrase?** Usually Link reads it from the game. If the tray says it needs one, copy **Game Telemetry Passphrase** from the same page of the game's options. Then right-click the tray icon → **Paste Passphrase** (In-Game: **Paste Telemetry Passphrase**).

## Choose what happens

- **Auto** switches layouts and hides the overlay when you aren't piloting. It keeps showing in ground vehicles. Until it has picked your first ship, the starting layout from setup also hides while Star Citizen is closed or its Game Telemetry is off.
- **Custom** lets you choose for each situation.
- **Controls** sets a key or button for **Show Anyway** (Insert by default), **Load Offered Layout** and **Pause Ship Detection**.

**In the pause menu** (Esc), Auto hides the overlay after about 2 seconds, and it comes back about a second after you close the menu. The game doesn't tell other programs that this menu is open, so Link or In-Game notices your Esc press and then the mouse pointer. Opened another way, such as from a gamepad, the menu isn't noticed and the overlay stays.

**Picked a ship yourself?** It shows until you sit in another. To go back sooner, open **Ship Layouts** (S) and press **Let Telemetry Pick My Ship**: the layout for the ship you're in loads, and yours stays in your profiles.

While you are in the editor, nothing switches or hides. It offers the ship's layout instead.

## Choose what shows

**You're Set**, the last step of setup, lists what shows over your game, each with its own switch. All five are on in a new setup:

- **Input Overlays:** your sticks, throttle, pedals, keys and mouse. Off hides them in flight. The editor still shows them.
- **Status Overlays:** your ship's hull and shield.
- **Speed Wall Indicators:** the warning at the edge of the screen.
- **Quantum Travel** and **Boost Glow**.

The same switches, with more options, are in the **Theme** window under **In Flight**. They count for all your profiles. All but Input Overlays need Ship Detection on. In layouts you made before 3.1, Status Overlays and Speed Wall Indicators stay off until you turn them on.

## Boost Glow

While your ship boosts, whatever you are pushing glows, and a soft pulse of light runs in the direction you push. The game says when you boost, so it works for sticks, pedals, throttles, keys and the mouse, and there is nothing to bind. It needs Ship Detection on.

A new setup turns it on. The switch is on **You're Set**, the last step of setup, and later in the **Theme** window. It counts for all your profiles.

## Quantum Travel

In Quantum your sticks have nothing to show, so a tunnel in your ship maker's style takes their place. Pick another maker's Color Theme and the tunnel changes with your widgets.

- **Lining up:** a glowing dot draws a portal around your widgets as you calibrate, before you commit to the jump. If your calibration drops, the dot backs up.
- **Jumping:** the dots in your sticks race to the center, everything flies past and the tunnel opens, with the time to arrival under it.
- **Arriving:** your destination grows out of the center: a planet or moon, a station, a place on the surface, asteroids, or a plain marker when the game gives no name. Then your widgets come back.

It is on until you turn it off, also in layouts you made before it came. The switch is on **You're Set**, the last step of setup, and later in the **Theme** window. **Preview a Jump** in the Theme window plays it over your layout without the game. It counts for all your profiles and needs Ship Detection on. With your system's reduced motion setting on, the tunnel holds still.

## Speed Wall

Every ship runs out of acceleration at some speed, and it differs by direction. Speed Wall shows that at the edge of the screen for the way you are pushing.

- **Getting close:** a soft glow grows in from the edge, first yellow, then orange. Right, left, up and down each have their own edge. Forward lights all four edges, and back lights the four corners.
- **At the wall:** the glow turns red and flashes once, with a few sparks, and **WALL** blinks. If you keep pushing, it settles to a quieter glow after a second.

Its switch is **Speed Wall Indicators**. In the **Theme** window, **Red Below** sets how few Gs count as the wall: 1.25 G is close to a full stop in acceleration, and 2.5 G or 3.5 G turn red sooner. **Preview the Speed Wall** plays all six without the game.

### Early Warning (Experimental)

Turn it on under **Experimental Features**, in **Settings** or folded away on **You're Set**, the last step of setup, with Speed Wall Indicators on. It warns sooner, so you can stay off the wall:

- **Without boost,** a ship pushes at full strength until its top speed and then stops dead. The glow counts down to that speed instead, from about a second before. This needs the ship's top speed, which only the Gladius has so far, and it works in SCM mode.
- **With boost,** red comes when a quarter of your ship's full push is left. **Red Below** isn't used.
- **EASE OFF** shows from orange on. If you are running away and want full speed, ignore it or turn Early Warning off.

Experimental features are off until you turn them on. They may be unstable, and may change or go away. The others are [Shield Recharge Countdown](#shield-recharge-countdown-experimental), [Hide Behind the mobiGlas](#hide-behind-the-mobiglas-experimental) and [Stay on the Dash](head-tracking.md), for head tracking.

Good to know:

- It works in space only. In an atmosphere, landed or in Quantum it stays quiet.
- It is silent in NAV mode, so it leaves you alone on a trip. In SCM it is on. This needs the newest Stay On Target Link or Stay On Target In-Game.
- It knows which way you push from your layout, so it covers only the strafes and throttle your layout shows. Push nearly all the way for it to count.
- It learns each ship's strength as you fly: push a direction for a second and it knows. Without boost a ship stops gaining speed all at once, so red can come with no yellow first.
- Pushing two directions at once shows only the red.
- With your system's reduced motion setting on, nothing blinks or sparks.

The idea is Yie's.

## Status Overlays: hull and shield

Your ship's hull and shield in percent, over the game. Hull is always green and Shield always blue. Both have the soft green, pale blue and glow of the game's own display. Below half, each turns yellow, then orange, then red as it runs out, and the part you just lost shows in a muted red for a moment.

Its switch is **Status Overlays**. In the **Theme** window, **Position** says where it goes:

- **Arcs:** two thin arcs around the crosshair, Hull on the left and Shield on the right. A green cross ends Hull and a blue shield ends Shield, each with its percent below it. On the Aegis Gladius, C.O. Mustang Alpha and Anvil Paladin the percents are on the outer side of those signs, because a game readout or the radar is below. A new setup starts here, except in the **Minimalist** Display Style, which starts on **Bar** because its own marks are beside the crosshair.
- **Sides:** the same two arcs, farther out, left and right of the game's Advanced HUD.

  Arcs and Sides have three looks, under **Look**. **Ring** is a thin line with open gaps, like the game's own NAV ring, and what you have lost is a dim line. **Band** is a solid band, and what you have lost is dark red. **Gauge** is small ticks between two rails, like the game's speed gauge. A new setup starts on Ring. A layout from before 3.4.0 keeps Band until you pick another. All three have a soft dark edge that keeps them readable on a bright sky and can't be seen in space.
- **Bar:** two small bars just above your ship's dash, Shield in blue over Hull in green, each with its percent at its end. Shield is in five segments of 20%, Hull in ten of 10%. What you have lost is dim red. The border and glass around them are your ship's own, as on its flight widgets.
- **Diagram:** beside the game's ship diagram, top left. On ships that report four shield faces, each one has its own number here.
- **Crosshair:** two numbers to the right of the crosshair, or to the left on the C2 Hercules and Pitbull, whose radar is on the right.

It stays off your ship's radar and crosshair by itself. To put it somewhere else, turn on **Edit Mode** and drag it like any widget, or pick **Hull and Shield** under **Layers**. The arrow keys nudge it, and the panel on the right has **X**, **Y** and **Size**. The first time you move or resize it, choose where that counts: **This Profile** or **All Profiles**. **Layers** shows it under the one you chose. Drag it under your profile's name, or pick **This Profile** under **Moves Count In** on the right, to give that profile its own spot; moving it elsewhere then leaves it alone. Drag it back to share its spot. Layers marks it **Moved** when it isn't where it started, and **Reset Position and Size** takes back only the spot this profile uses. A corner handle resizes Arcs and Sides around the crosshair.

Hull and Shield is a group. To move one by itself, double-click it, or pick it under **Layers**, then drag it. It stays in the group: click once to move both, and **Esc** goes back from one to the pair. **Reset Position and Size** on one puts only that one back.

To make them two layers, right-click them, or pick **Hull and Shield** under **Layers**, and press **Separate Hull and Shield** on the right. Each is then a layer of its own, with its own position and size. On **Bar**, each gets your ship's border. **Combine Hull and Shield** puts the pair back where it was. Each position (Arcs, Sides, Bar, Diagram, Crosshair) is separated by itself, and **Moves Count In** covers both parts.

You can edit it like any widget. Give it a **Name** on the right, or press F2. **Style** has a background, a border in any manufacturer's style, effects and opacity, for the pair or for one part you double-clicked; on Arcs and Sides the background goes behind each one, so the crosshair stays clear. **Send to Back** (Ctrl+[) puts it behind your widgets in this profile, or drag its row in **Layers**. Shift+click selects it together with widgets, to move and line them up. **Reset Style** takes the style away again.

**Bars**, in the same panel, sets how each bar is drawn: **Segments**, from 1 to 20, and **Bar Width**, from 2 to 12 px. They count for the position you are on, in every profile. While the two are combined, Bar Width sets both; separated, each has its own. **Reset Bars** goes back to the start: Hull in 10 segments and Shield in 5. If you already used Sides before its bars became thinner, they stay as they were until you pick Sides again under **Position** or press **Reset Bars**. Crosshair has numbers only, so it has no bars to set.

It needs Ship Detection on, and hides in Quantum while the tunnel is open and in mining and salvage modes, where the game needs the room. Arcs hide while you scan too, because the game's scan readouts sit on them. The game doesn't report armor, so there is no armor number. In NAV mode a low shield raises no alarm. Arcs and Sides show only Hull there, so the game's Quantum arc and its icon stay in view. Both follow your **Field of View**, as the game's own HUD does. The places are measured on a 16:9 screen.

### Shield Recharge Countdown (Experimental)

Turn it on under **Experimental Features**, in **Settings** or on **You're Set**, with Status Overlays on. After a hit, a thin blue line beside Shield fills up. When it is full, your shield starts to recharge and the line goes away. Another hit starts it over. A shield that is down waits longer, so the line fills more slowly.

- **It has two timers.** A shield that was hit and still holds waits one time. A shield that is down waits almost twice as long. If you are hit again while it is down, the line can slide back, because the wait gets longer.
- **It learns each ship as you fly.** The game doesn't say how long a shield waits. A ship starts with the time of the shield it comes with, from the [Star Citizen Wiki](https://starcitizen.tools), and one recharge is enough to set both of its times. A new ship of the same kind, as after each duel in Arena Commander, keeps them, and so does closing the overlay. Settings shows the times of the ship you sit in.
- **A wrong time corrects itself.** It keeps the last five times of each ship. After you change the shield generator, two recharges are enough.
- **Going to NAV and back is ignored,** because shields go down there on purpose. The line is back once your shield has started to come back.

It needs the newest Stay On Target Link or In-Game to know about hits on a shield that is down.

The times stay in this browser or OBS on your PC.

## Hide Behind the mobiGlas (Experimental)

Turn it on under **Experimental Features**, in **Settings** or on **You're Set**, the last step of setup. The overlay hides while your mobiGlas is open and comes back when it closes, however you close it. The editor always shows.

- **How it knows.** The game doesn't tell other programs when the mobiGlas is open. So when you press what you have set in the game for **mobiGlas**, **Map** or **CommLink App**, on any key, stick or gamepad, Link or In-Game looks at the bottom of the screen Star Citizen is on for the mobiGlas's row of tabs. It looks four times a second, for 8 seconds and while the mobiGlas is open, and never saves or sends a picture. It follows changes to those bindings within a minute.
- **What it costs.** Looking takes some of your processor and graphics card. The rest of the time it only checks those few bindings. If the game stutters when you open your mobiGlas, turn it off.
- **Opened any other way,** such as from the inner thought wheel, the mobiGlas isn't noticed and the overlay stays. After you switch back to the game, it looks once by itself.
- **If it can't tell,** the overlay stays, as if the switch were off. That can happen when something covers most of the tabs, or when Windows doesn't let it see your screen.
- **In OBS** it needs Ship Detection on and Stay On Target Link running, on the PC the game runs on. In-Game needs neither.
- It has been tried on pictures from one PC with a 16:9 screen, not yet on ultrawide screens, in HDR or with your head turned.

## Update needed

If the overlay and Link come from different downloads, the overlay says so for a few seconds when it opens, and the editor shows **Update Needed**. Quit the old Link from its icon by the clock, then use the overlay and Link from your newest folder. In OBS, also press **Refresh cache of current page** in the source's Properties. In OBS the note stays away while you stream or record. The editor shows it at any time.

This note works offline: it only compares the overlay with the Link that is running, so it can't tell you about a new release you haven't downloaded. To hear about one, double-click **Check for Updates** in your folder, or turn on **Update Notices** in In-Game.

## What it shares

Only between the game and the overlay, on your PC:

- the ship's name, maker and type, your seat, and whether the ship is landed or boosting
- whether you are in a menu. For the pause menu, Link checks your Esc key and whether the mouse pointer shows, only while Star Citizen is in front, and passes on neither
- with **Quantum Travel** on: how far you have calibrated, the time to arrival and the kind of place ahead. Link never passes on the place's name
- with **Speed Wall** on: your speed, Gs and master mode, while you fly in space
- with **Status Overlays** on: your ship's hull, its shield, each shield face, its master mode (SCM, NAV or stealth), whether its hit warning light is on, and whether you are scanning, mining or salvaging
- with **Hide Behind the mobiGlas** on: whether your mobiGlas is open, and which controller buttons open it. Link looks at the bottom of your game's screen to know, only after you press something that opens it, and never saves or sends the picture
- the up and down of the keys your widgets show, while Star Citizen is in front. Link sends these only to an OBS Browser source with **Local file** ticked. **Show Keys While You Fly** turns them off
- how far the mouse moves while Star Citizen is in front, if your layout has a Pitch / Yaw widget, and the up and down of your Interact, free look and mouse mode keys. It goes to the same source only. **Show Mouse While You Fly** turns it on or off

Link sends nothing over the internet, and Stay On Target never presses anything in the game. More in [Privacy](privacy.md).
