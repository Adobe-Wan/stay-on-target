[← Guide](../../README.md#guide)

# Troubleshooting

## A device isn't showing up

Open the editor and press **Check Devices**, under **Devices** on the home panel.

- **Move it once.** A controller is listed only after it moves. Push a pedal all the way.
- **Does Windows see it?** Press Win+R and type `joy.cpl`.
- **Four at most in OBS.** OBS and browsers show four controllers. Unplug what you don't need, such as a spare gamepad or a virtual controller from Steam or vJoy. In-Game shows up to eight.
- **Still missing?** Close other apps that read controllers, unplug the device, plug it back in and refresh the page.

**In-Game:** right-click the tray icon → **Controller Report**. It lists every controller the app sees. Send it with your feedback: it holds product names and USB ids only. With HidHide, add `StayOnTarget-InGame.exe` to its allowed apps.

## The In-Game overlay doesn't show

Set Star Citizen to **Borderless**, and press **Ctrl+Alt+H** in case the overlay is hidden. With **Hide Outside Star Citizen** on, as it is in a new setup, it shows only while the game is the window you are using. With Ship Detection on, it hides on foot and in menus: press **Insert** to show it anyway.

## I can't click the In-Game overlay

Press **Ctrl+Alt+E** first. Until then, clicks go to the game.

## Inputs freeze while the game is in front

- **Only keys freeze, in OBS?** That is expected without [Stay On Target Link](keys-and-mouse.md#keys-while-you-fly-in-obs).
- **Is the scene live?** In OBS, Stay On Target pauses while its source is hidden or its scene isn't on Program.
- **Does the game run as administrator?** Then run OBS or Stay On Target In-Game as administrator too, or run none of them that way.
- **OBS 31 or newer with a gamepad:** close OBS, right-click its shortcut, choose **Properties**, and add this to the end of **Target**, after a space. OBS users report that it helps.

  ```
  --disable-features=EnableWindowsGamingInputDataFetcher
  ```

## Left and right sticks are swapped

See [Two identical sticks](bindings.md#two-identical-sticks).

## Nothing happens when I press Use My Star Citizen Bindings

In OBS, start `StayOnTarget-Link.exe`: setup goes on by itself. If the controls file isn't found, start the game once.

## The overlay lags or OBS drops frames

- Turn on **Settings → Performance → Lighter Drawing**. It sets **Draw rate** to 30 FPS, [Projector](looks-and-themes.md#projector) **Motion** to Still and **Reduce transparency** to on. Turn it off and your own choices come back.
- Want only part of that? Set **Draw rate** to **30 FPS**, or use **Still** for the Projector.
- Make the Browser source the size of your canvas, not larger, at 60 FPS or 30.
- In OBS, keep **Settings → Advanced → Enable Browser Source Hardware Acceleration** on.
- Smooth but a little behind the game? Add a **Render Delay** filter to your game capture, starting at 30 to 50 ms.

## Keycaps don't light up while I fly

Check that Link runs, Ship Detection is on and connected, and your Browser source has **Local file** ticked. More in [Keys and mouse](keys-and-mouse.md#keys-while-you-fly-in-obs).

## My layout is gone, or a new version shows the old file

- Look in **Profiles**: an update never deletes any.
- Old file? Press **Refresh cache of current page** in the source's properties, then restart OBS.
- OBS cleared its cache? Put your `profile.js` [backup](profiles.md#back-up) next to `StayOnTarget.html`.

## Windows warns about the download

The apps aren't code-signed yet. Choose **More info → Run anyway**. To check a file first, open PowerShell in its folder, run `Get-FileHash .\StayOnTarget.zip`, and compare the result with `SHA256SUMS.txt` on the release page.

## Still stuck?

**Help → Send Feedback** opens a form, or gives you its link in OBS. Say whether you use OBS or In-Game, your version (top of **Help**) and what you fly with. Attach a `.json` if it helps, never your `profile.js`. Or ask on [Discord](https://discord.gg/TSrKTfAav).
