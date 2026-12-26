[← Guide](../../README.md#guide)

# Bindings

A binding tells a widget which control to follow. Take yours from Star Citizen, or show each control once.

Stay On Target never guesses what a device does. It asks for the six ways a ship moves: **pitch**, **yaw**, **roll**, **strafe left / right**, **strafe up / down** and **throttle** (forward / back). Any device can do any of them.

## Bindings from Star Citizen

Optional, and off until you press the button.

1. **In OBS,** open `StayOnTarget-Link.exe`, beside `StayOnTarget.html` in your folder. **In-Game** has it built in.
2. Press **Use My Star Citizen Bindings** on the Start screen. Already have a layout? The button is in a bar at the top of the editor. After **Not Now**, find it under **Profiles → + New From Template**. Your other profiles stay as they are.
3. **Check Your Controls** opens filled in. Move each control once and **Rebind** any that are wrong.

**What it reads:** which stick or pedal flies each of the six moves, and which way. For the mouse, also whether it is on pitch or yaw, and your keys for Interact, free look and Cycle Mouse Mode. It comes from the game's `actionmaps.xml` on your PC. The file is never changed, and nothing leaves your PC.

**What it still asks:** a move you have on a hat, a button or a second slider. If you fly two sticks of the same model, it asks which is which, once.

**Changes follow.** Rebind a flight control in Star Citizen and the widget follows. Widgets you bound yourself never change. Turn it off in **Settings → Star Citizen Bindings → Follow Changes in the Game**.

## Show each control

**Set Up by Hand** on the Start screen, or **Bind Inputs** on the home panel, asks for one move at a time.

- **Hands off first.** Then make the move, all the way, and let go. Whichever way your hand goes is the right way, so inverted pitch needs no setting.
- **Found the wrong one?** Press **Try Again**, or **Previous Step** if it moved on. **Start Over** redoes the whole widget.
- **Is This the Right Control?** shows when two axes moved or another widget has that control. Press **Use This** to keep it.
- **It's on Another Device** splits a stick widget in two, for example pitch on the stick and yaw on the pedals.
- **Skip for Now** leaves a control for later. **I Don't Use This** takes its widget off.

**Pedals** are asked what they do first: yaw, roll, strafe, throttle or something else. If they do a job that already has a widget, **My Pedals Do This** keeps just one.

## What you get for what you fly with

| You pick | Widgets |
|---|---|
| 2 joysticks (HOSAS) | Strafe, Throttle, Roll, Pitch / Yaw |
| Joystick and throttle (HOTAS) | Throttle, Strafe, Roll, Pitch / Yaw |
| Joystick and mouse (HOSAM) | Strafe, Throttle, Roll, a mouse Pitch / Yaw, LMB and RMB |
| Keyboard and mouse | Q W E, A S D, Ctrl and Space, a mouse Pitch / Yaw, LMB and RMB |
| Controller | Strafe, Throttle, Roll, Pitch / Yaw |
| Pedals, with anything | A Pedals widget |

Any other mix works too. Keys come with Star Citizen's defaults: W and S throttle, A and D strafe, Space and Ctrl strafe up and down, Q and E roll.

## Change one binding

Select the widget and press **Rebind** under its name (**Bind** if it has none). Move the new control. The widget keeps its name, place and colors.

To add one widget, press **+ Add** or **A**, pick Stick, Pedals, Button/Key, Throttle, Single Axis or Label, and make the move it asks for.

## Two identical sticks

They have the same name, so Stay On Target tells them apart by the order Windows gives them. If left and right come up swapped, select either one, open **Input** and press **Swap with Identical Device**. For a permanent fix, give one stick its own USB Product ID in its maker's software, then rebind it.
