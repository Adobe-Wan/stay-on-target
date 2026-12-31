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

**You're Set**, the last step of setup, has a switch for each of these. All five are on in a new setup:

| Switch | What it shows |
|---|---|
| **Input Overlays** | Your sticks, throttle, pedals, keys and mouse |
| **Status Overlays** | Your ship's [hull and shield](#status-overlays-hull-and-shield) |
| **Speed Wall Indicators** | A [warning at the edge of the screen](#speed-wall) near your ship's top speed |
| **Quantum Travel** | A [tunnel and the time to arrival](#quantum-travel) |
| **Boost Glow** | A [glow on what you push](#boost-glow) while you boost |

To change them later, open the **Theme** window (T) and look under **In Flight**. They count for all your profiles. All but Input Overlays need Ship Detection on. In layouts you made before 3.1, Status Overlays and Speed Wall Indicators stay off until you turn them on.

## Boost Glow

While your ship boosts, whatever you are pushing glows, and a soft pulse of light runs in the direction you push. It works for sticks, pedals, throttles, keys and the mouse. There is nothing to bind: the game says when you boost.

## Quantum Travel

In Quantum your sticks have nothing to show, so a tunnel in your ship maker's style takes their place.

- **Lining up:** a glowing dot draws a portal around your widgets while you calibrate. Widgets at the bottom edge move up to its middle, and go back afterward.
- **Jumping:** the tunnel opens, with the time to arrival under it.
- **Arriving:** your destination grows out of the center, and your widgets come back.

To see it without the game, press **Preview a Jump** in the Theme window. It is on until you turn it off, also in older layouts. If your system reduces motion, the tunnel holds still.

## Speed Wall

Every ship stops gaining speed at some point, and it differs by direction. The edge of the screen warns you, on the side you are pushing toward.

- **Getting close:** a soft yellow glow, then orange.
- **At the wall:** red, with **WALL** blinking. If you keep pushing, it gets quieter after a second.

Right, left, up and down each have their own edge. Forward lights all four edges, and back lights the four corners.

**Too early or too late?** In the **Theme** window, **Red Below** sets how weak your push gets before it turns red. A higher number turns red sooner. **Preview the Speed Wall** plays all six directions without the game.

Good to know:

- It works in space and in SCM mode. It stays quiet in an atmosphere, landed, in Quantum and in NAV mode.
- It covers only the strafes and throttle your layout shows, and only when you push nearly all the way.
- It learns each ship as you fly: push a direction for a second and it knows.
- Without boost a ship stops gaining speed all at once, so red can come with no yellow first.
- If your system reduces motion, nothing blinks.

The idea is Yie's.

## Status Overlays: hull and shield

Your ship's hull and shield in percent. Hull is green and Shield is blue. Below half, each turns yellow, then orange, then red.

It hides in Quantum, and in mining and salvage modes, where the game needs the room. The game doesn't report armor, so there is no armor number.

### Pick a position and a look

In the **Theme** window, under **Status Overlays**, choose a **Position**:

| Position | Where it goes |
|---|---|
| **Arcs** | Around the crosshair, Hull on the left and Shield on the right. A new setup starts here |
| **Sides** | The same arcs, farther out, beside the game's Advanced HUD |
| **Bar** | Two small bars just above your ship's dash. The **Minimalist** Display Style starts here |
| **Diagram** | Beside the game's ship diagram, top left. On ships with four shield faces, each has its own number |
| **Crosshair** | Two numbers beside the crosshair |

Arcs and Sides also have three looks. Open the editor, click Hull and Shield, and choose one under **Look**, in the panel on the right:

- **Ring:** a thin line with open gaps, like the game's NAV ring. A new setup starts here.
- **Band:** a solid band. Layouts from before 3.4.0 keep this one until you pick another.
- **Gauge:** small ticks between two rails, like the game's speed gauge.

In NAV mode, Arcs and Sides show only Hull, so the game's Quantum arc stays in view. Arcs also hide while you scan. Both follow your **Field of View**.

### Move, resize and style it

Open the editor and click Hull and Shield, or pick it under **Layers**. Then edit it like any widget:

- **Move:** drag it, or use the arrow keys. **Resize:** drag a corner.
- **For one profile or all?** The first time you move it, choose **This Profile** or **All Profiles**. Change it later under **Moves Count In**, on the right.
- **Style:** the **Style** tab has a background, a border, effects and opacity. **Reset Style** takes them away.
- **Put it behind your widgets:** press **Send to Back** (Ctrl+[), or drag its row in **Layers**.
- **Go back:** **Reset Position and Size**.

**Move only one of them:** double-click Hull or Shield, then drag it. **Esc** goes back to the pair. For two layers of their own, press **Separate Hull and Shield** on the right. **Combine Hull and Shield** joins them again. Each Position is separated by itself.

**Bars**, in the same panel, sets how many **Segments** each bar has, from 1 to 20, and its **Bar Width**, from 2 to 12 px. Arcs and Sides have two more sliders there, from 0 to 4 px:

- **Stroke Width:** the thin dark line around the bars and their icons. It keeps them readable on a bright sky, so they can be hard to see there at 0.
- **Drop Shadow:** a shadow down and to the right, like the game's own lines have. It starts at 0, which is none.

**Reset Bars** puts all of this back. Crosshair has numbers only, so it has no bars.

The places are measured on a 16:9 screen.

## Experimental features

These are new ideas to try early. They may be unstable, and may change or go away, so they are off until you turn them on under **Experimental Features**, in **Settings** or on **You're Set**. One more, [Stay on the Dash](head-tracking.md), is for head tracking.

### Early Warning (Experimental)

Warns you before you reach the [Speed Wall](#speed-wall), so you can stay off it. **EASE OFF** shows from orange on. Turn on Speed Wall Indicators too.

It works in the ships Speedwall Lab has measured in flight: the **Gladius**, **F7A Hornet Mk II**, **M80** and **Arrow**. In any other ship you get the usual Speed Wall warning.

- **Without boost,** a ship pushes at full strength until its top speed, then stops dead. The glow starts about a second before that, and EASE OFF shows about half a second before. Forward you get there so fast that it starts with EASE OFF.
- **At that top speed,** WALL shows once, then the edge stays quiet, so you can cruise there. It warns again after you slow down by a tenth.
- **With boost,** EASE OFF shows when your ship gives half of the push you are asking for, and WALL at a quarter. **Ease Off Below**, under the switch, changes the half to 40% or 60%. **Red Below** counts for the other ships.
- **Part pushes count too,** while you fly decoupled. Coupled, only a push of 85% or more does.

It has limits. Boosting backward and sideways at once, the wall comes too fast for a warning. Turning while you push can also set it off when there is no wall.

Running away at full speed? Ignore it.

### Shield Recharge Countdown (Experimental)

After a hit, a thin blue line beside Shield fills up. When it is full, your shield starts to recharge. Another hit starts it over. Turn on Status Overlays too.

- **A shield that is down waits almost twice as long,** so the line fills more slowly.
- **It learns each ship.** It starts with times from the [Star Citizen Wiki](https://starcitizen.tools) and corrects itself after one recharge. After you change the shield generator, it needs two.
- **It ignores a trip to NAV and back,** because shields go down there on purpose.

Settings shows the times of the ship you sit in. They stay on your PC.

## Hide Behind the mobiGlas (Experimental)

The overlay hides while your mobiGlas is open, and comes back when you close it. Turn it on under **Experimental Features**, in **Settings** or on **You're Set**.

- **In OBS** it needs Ship Detection on and Stay On Target Link running. In-Game needs neither.
- **It notices your keys and buttons** for **mobiGlas**, **Map** and **CommLink App**, as you set them in the game. Opened another way, such as from the inner thought wheel, the mobiGlas isn't noticed.
- **How it knows:** after such a press, Link or In-Game looks at the bottom of the game's screen for the mobiGlas's row of tabs, four times a second, for 8 seconds and while the mobiGlas is open. After you switch back to the game, it looks once. The pictures are never saved or sent.
- **If the game stutters** when you open your mobiGlas, turn this off.
- **If it can't tell,** the overlay stays. It has been tried on one PC with a 16:9 screen, not on ultrawide, in HDR or with your head turned.

## Update needed

If the overlay and Link come from different downloads, the overlay says so for a few seconds when it opens, and the editor shows **Update Needed**. Quit the old Link from its icon by the clock, then use the overlay and Link from your newest folder. In OBS, also press **Refresh cache of current page** in the source's Properties. In OBS the note stays away while you stream or record. The editor shows it at any time.

This note works offline: it only compares the overlay with the Link that is running, so it can't tell you about a new release you haven't downloaded. To hear about one, double-click **Check for Updates** in your folder, or turn on **Update Notices** in In-Game.

## What it shares

Only between the game and the overlay, on your PC:

- the ship's name, maker and type, your seat, and whether the ship is landed or boosting
- whether you are in a menu. For the pause menu, Link checks your Esc key and whether the mouse pointer shows, only while Star Citizen is in front, and passes on neither
- with **Quantum Travel** on: how far you have calibrated, the time to arrival and the kind of place ahead. Link never passes on the place's name
- with **Speed Wall** on: your speed, Gs, master mode and whether you fly coupled, while you fly in space
- with **Status Overlays** on: your ship's hull, its shield, each shield face, its master mode (SCM, NAV or stealth), whether its hit warning light is on, and whether you are scanning, mining or salvaging
- with **Hide Behind the mobiGlas** on: whether your mobiGlas is open, and which controller buttons open it. Link looks at the bottom of your game's screen to know, only after you press something that opens it, and never saves or sends the picture
- the up and down of the keys your widgets show, while Star Citizen is in front. Link sends these only to an OBS Browser source with **Local file** ticked. **Show Keys While You Fly** turns them off
- how far the mouse moves while Star Citizen is in front, if your layout has a Pitch / Yaw widget, and the up and down of your Interact, free look and mouse mode keys. It goes to the same source only. **Show Mouse While You Fly** turns it on or off

Link sends nothing over the internet, and Stay On Target never presses anything in the game. More in [Privacy](privacy.md).
