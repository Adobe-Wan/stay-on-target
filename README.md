<p align="center"><img src="docs/brand/readme-header-1280x320.png" width="640" alt="Stay On Target"></p>

# Stay On Target

Stay On Target shows your sticks, throttle, pedals, keys and mouse live over Star Citizen. Free, no account, and it stays offline unless you turn on update notices or check for updates.

![Two sticks, Roll and Throttle between the screens of an Aegis Gladius cockpit](docs/overlay.jpg)

## Which one do I need?

Pick by who should see it.

| | Your viewers | You |
|---|---|---|
| **Get** | **[Stay On Target for OBS](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget.zip)** | **[Stay On Target In-Game](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget-InGame.zip)** |
| **What it is** | A page you add to OBS | A Windows app that draws over your game |
| **Shows up in** | Your stream and recordings | Your own screen |

Want both? [Take your layout along](docs/guide/profiles.md#move-a-layout-between-obs-and-in-game). You need Windows 10 or 11. [All downloads](https://github.com/Adobe-Wan/stay-on-target/releases/latest).

## Set up in OBS

1. **Unzip.** Right-click [StayOnTarget.zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget.zip), choose **Extract All…**, and keep the folder somewhere permanent, such as Documents.
2. **Drag `StayOnTarget.html` onto OBS.** Drop it on the big picture in the middle.
3. **Open it.** Under **Sources**, click **StayOnTarget.html**, then press **Interact** below the picture. Make the new window bigger.
4. **Follow the four screens:**
   - **Start:** press **Set Up by Hand**. It needs no other app.
   - **Check Your Controls:** move each one until it says **Working**.
   - **Pick Your Ship:** press **Pick a Ship Myself**, choose yours, then **Place Layout**.
   - **You're Set:** press **Done** and close the window.

[The same steps with pictures, and the automatic way](docs/guide/obs.md) · [Dragging doesn't work?](docs/guide/obs.md#add-it-by-hand)

## Install Stay On Target In-Game

1. **Set the game to Borderless:** in Star Citizen, **Graphics → Window Mode → Borderless**.
2. **Unzip** [StayOnTarget-InGame.zip](https://github.com/Adobe-Wan/stay-on-target/releases/latest/download/StayOnTarget-InGame.zip) the same way, and run `StayOnTarget-InGame.exe`.
3. **Follow the four screens** over your game:
   - **Start:** press **Use My Star Citizen Bindings**, or **Set Up by Hand**.
   - **Check Your Controls:** move each one until it says **Working**.
   - **Pick Your Ship:** press **Next** to follow the ship you sit in ([one game setting](docs/guide/ship-detection.md#turn-it-on)), or **Pick a Ship Myself**.
   - **You're Set:** press **Start Flying**.

**Ctrl+Alt+E** opens the editor again. **Ctrl+Alt+H** hides the overlay.

[The same steps with pictures](docs/guide/in-game.md)

> **Windows warns about the app?** It isn't code-signed yet, so Windows doesn't know who made it. Choose **More info → Run anyway**.

## Guide

- [Ship layouts](docs/guide/ship-layouts.md) for 72 ships
- [Bindings](docs/guide/bindings.md), by hand or from Star Citizen
- [Keys and mouse](docs/guide/keys-and-mouse.md)
- [Ship Detection and Link](docs/guide/ship-detection.md)
- [Head tracking](docs/guide/head-tracking.md) with Beam Eye Tracker and Tobii, in In-Game (experimental)
- [Looks and themes](docs/guide/looks-and-themes.md)
- [Troubleshooting](docs/guide/troubleshooting.md)
- [Privacy](docs/guide/privacy.md)

**Stay On Target Link is optional.** `StayOnTarget-Link.exe`, in the OBS download, reads your ship and bindings from the game, and lights up keys while you fly. In-Game has it built in.

### Positioning

[Arrange widgets](docs/guide/arranging.md): move, align, group and keep your screens clear.

### From OBS

[Capture your cockpit](docs/guide/arranging.md#from-obs) to place widgets against your own view.

### Profiles and templates

[Profiles and backup](docs/guide/profiles.md): one per ship, sharing and updating.

### A device isn't showing up

Move it once: OBS lists a controller only after it moves. Still missing? See [troubleshooting](docs/guide/troubleshooting.md).

## Feedback and help

**Help → Send Feedback** in the app, the [Issues tab](https://github.com/Adobe-Wan/stay-on-target/issues/new?template=beta-feedback.yml), or [Discord](https://discord.gg/TSrKTfAav). Security problem? Report it [privately](SECURITY.md).

## License

[MIT](LICENSE). Credits are in [Privacy, license and credits](docs/guide/privacy.md#license-and-credits).

This is an unofficial Star Citizen fan project, not affiliated with the Cloud Imperium group of companies, and neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Star Citizen®, Roberts Space Industries® and Cloud Imperium® are trademarks of Cloud Imperium Rights LLC. Ship manufacturer names are used only to describe color themes.
