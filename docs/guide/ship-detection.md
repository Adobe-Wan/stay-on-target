[← Guide](../../README.md#guide)

# Ship Detection and Link

With Ship Detection on, your layout changes with your ship. The overlay hides on foot, in menus and in gunner or crew seats. It is optional and off until you turn it on. It uses Star Citizen's own Game Telemetry, on your PC.

## What is Stay On Target Link?

A small tray app, `StayOnTarget-Link.exe`, beside the overlay in the OBS downloads. It is not an overlay, and nothing runs until you start it. It gives the overlay in OBS three things:

- your ship and seat, for Ship Detection
- your [Star Citizen bindings](bindings.md#bindings-from-star-citizen)
- [keys that light up while you fly](keys-and-mouse.md#keys-while-you-fly-in-obs)

Sticks and pedals work without it. **In-Game has it built in.**

## Turn it on

1. **In Star Citizen:** **Options → Comms, FOIP, VR & Head Tracking → Game Telemetry: Yes**. If you see *Local Services Access* there, choose **Local Only**.
2. **In OBS only:** open `StayOnTarget-Link.exe`. The first time, it asks whether to start with Windows: press **Start With Windows** and it is always ready. It has no window, just a tray icon by the clock. Right-click it to change that.
3. **In Stay On Target:** on setup's Pick Your Ship screen, **Let Telemetry Pick My Ship** is already picked: press **Next**. Later, use **Settings → Star Citizen → Ship Detection → Pick Layouts: With Telemetry**.
4. **Take a pilot seat.** The layout loads.

<p align="center"><img src="../settings-ship-detection.png" width="300" alt="Settings with Ship Detection open under Star Citizen: Pick Layouts, Manually or With Telemetry, and what is shared"></p>

**Asked for a passphrase?** Usually Link reads it from the game. If the tray says it needs one, copy **Game Telemetry Passphrase** from the same page of the game's options. Then right-click the tray icon → **Paste Passphrase** (In-Game: **Paste Telemetry Passphrase**).

## Choose what happens

- **Auto** switches layouts and hides the overlay when you aren't piloting. It keeps showing in ground vehicles.
- **Custom** lets you choose for each situation.
- **Controls** sets a key or button for **Show Anyway** (Insert by default), **Load Offered Layout** and **Pause Ship Detection**.

While you are in the editor, nothing switches or hides. It offers the ship's layout instead.

## Glow on Boost

Your Throttle lights up while your ship is boosting. The game says when, so it works for sticks, pedals and keys, and there is nothing to bind. It needs Ship Detection on.

It is on for new Throttle widgets. For one you already have, select it and turn on **Glow on Boost** under **Show**.

## What it shares

Only between the game and the overlay, on your PC:

- the ship's name, maker and type, your seat, and whether the ship is landed or boosting
- the up and down of the keys your widgets show. Link sends these only to an OBS Browser source with **Local file** ticked. **Show Keys While You Fly** turns them off
- how far the mouse moves while Star Citizen is in front, if your layout has a Pitch / Yaw widget, and the up and down of your Interact, free look and mouse mode keys. It goes to the same source only. **Show Mouse While You Fly** turns it on or off

Nothing goes on the internet, and Stay On Target never presses anything in the game. More in [Privacy](privacy.md).
