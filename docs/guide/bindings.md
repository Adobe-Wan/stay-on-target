[← Guide](../../README.md#guide)

# Bindings

A binding tells a widget (one part of your overlay, such as a stick or a bar) which control to follow. Take your bindings from Star Citizen, or show each control once.

Stay On Target never guesses what a device does. It asks for the six ways a ship moves: **pitch**, **yaw**, **roll**, **strafe left / right**, **strafe up / down** and **throttle** (forward / back). Any device can do any of them.

## Bindings from Star Citizen

Optional, and off until you press the button.

1. **In OBS,** first double-click `StayOnTarget-Link.exe`, in the same folder as `StayOnTarget.html`. **In-Game** has it built in.
2. Press **Use My Star Citizen Bindings** on the Start screen. Already have a layout? The button is in a bar at the top of the editor. After **Not Now**, find it under **Profiles → + New From Template**. Your other profiles stay as they are.
3. If the game has both a controller and the mouse set up for flying, **What Do You Want to Show?** asks which one your viewers see. **Other / Custom** goes through your controls one at a time instead.
4. **Check Your Controls** opens filled in. Move each control once and **Rebind** any that are wrong. If a controller's name doesn't say what it is (vJoy, for example), pick **Pedals**, **Throttle** or **Joystick** beside **This Is**. It only changes the name and picture in setup. **Match In-Game Curves and Saturation** is on here: each widget then shows about what your ship gets. Untick it to show how far your hand moves.

**What it reads:** which stick, pedal, hat, buttons or keys fly each of the six moves, which way, that axis's saturation and that move's curve. For the mouse, also whether it is on pitch or yaw, and your keys for Interact, free look and Cycle Mouse Mode. For [Stay on the Dash](head-tracking.md), what turns head tracking on or off. It comes from the game's `actionmaps.xml` on your PC. It also reads your Field of View (FOV), one number from the game's `attributes.xml`, to place your ship layouts around your cockpit. The files are never changed, and nothing leaves your PC.

**A stick and a mouse?** Star Citizen has the mouse on pitch and yaw beside your stick until you clear it. The Pitch / Yaw line then has **Show**: **Auto** follows the one you are flying with, or pick your stick or **Mouse** to show only that. You find the same choice later in the widget's **Input** tab.

**What it still asks:** a move you have on a second slider, or on something the overlay can't show. If you fly two sticks of the same model, it asks which is which, once.

**Saturation counts.** If you set an axis to 85% saturation in Star Citizen, the ship gets full input at 85% of your stick's travel, and the overlay reads 100% there too. Deadzones aren't counted, and widgets you bound yourself show your stick's own travel. **Settings → Star Citizen Bindings** shows what was found in your controls file. If a value is missing there, set it again in the game: the game keeps it for each stick's exact USB ID, which can change. Turn it off with **Match In-Game Saturation**.

**Curves count too, if you want.** With a curve of 2 on a move in Star Citizen, half a push gives the ship about 25%. With **Settings → Star Citizen Bindings → Match In-Game Curves** on, the dot, bar and percent show that 25%, so small moves look smaller. It is on after a new setup from the game, and off in layouts from before it. The line under the switch shows the curves found for the controls you fly with. One missing? The game keeps curves for each joystick number, so set it on the joystick that flies that move.

Both have one checkbox on **Check Your Controls**, and a switch each in Settings.

**Changes follow.** Rebind a flight control in Star Citizen and the widget follows. Widgets you bound yourself never change. Turn it off in **Settings → Star Citizen Bindings → Follow Changes in the Game**.

## Show each control

**Set Up by Hand** on the Start screen, or **Bind Inputs** on the home panel, asks for one move at a time.

- **Hands off first.** Then make the move, all the way, and let go. Whichever way your hand goes is the right way, so inverted pitch needs no setting.
- **Found the wrong one?** Press **Try Again**, or **Previous Step** if it moved on. **Start Over** redoes the whole widget.
- **On a hat, two buttons or two keys?** Press the one for the move it asks for. A hat gives both ways at once. After a button or a key, press the one for the other way.
- **I Aim With the Mouse** puts the mouse on Pitch / Yaw.
- **Is This the Right Control?** shows when two axes moved, another widget has that control, or you pressed a hat, a button or a key. Press **Use This** to keep it.
- **It's on Another Device** splits a stick widget in two, for example pitch on the stick and yaw on the pedals.
- **Skip for Now** leaves a control for later. **I Don't Use This** takes its widget off.

**Pedals** are asked what they do first: yaw, roll, strafe, throttle or something else. If they do a job that already has a widget, **My Pedals Do This** keeps just one.

## What you get for what you fly with

| You pick | Widgets |
|---|---|
| 2 joysticks (HOSAS) | Strafe, Throttle, Roll, Pitch / Yaw |
| Joystick and throttle (HOTAS) | Throttle, Strafe, Roll, Pitch / Yaw |
| Joystick and mouse (HOSAM) | Strafe, Throttle, Roll, a mouse Pitch / Yaw |
| Keyboard and mouse | Strafe, Throttle and Roll moved by your keys, a mouse Pitch / Yaw |
| Controller | Strafe, Throttle, Roll, Pitch / Yaw |
| Pedals, with anything | A Pedals widget |

Any other mix works too. Keys come with Star Citizen's defaults: W and S throttle, A and D strafe, Space and Ctrl strafe up and down, Q and E roll. They move the same widgets a stick would, with each key's name at the end it pushes toward. To show them as keycaps instead, pick **Keycaps** under **Show Keys As**, in Check Your Controls or later in the Theme window (**T**).

## Change one binding

Select the widget and press **Rebind** under its name (**Bind** if it has none). Move the new control, or pick one Star Citizen already has for that move. The widget keeps its name, place and colors.

To add one widget, press **+ Add** or **A**, pick Stick, Pedals, Button/Key, Throttle, Single Axis or Label, and make the move it asks for.

## Two identical sticks

They have the same name, so Stay On Target tells them apart by the order Windows gives them. If left and right come up swapped, select either one, open **Input** and press **Swap with Identical Device**. For a permanent fix, give one stick its own USB Product ID in its maker's software, then rebind it.
