[← Guide](../../README.md#guide)

# Profiles and backup

A profile is one layout: its widgets, places, colors and bindings. Keep one for each ship or setup. Everything saves by itself.

Open **Profiles** with the **Profile** button in the toolbar.

- **Switch:** click a profile.
- **+ New From Template** opens setup again and makes a new profile.
- **+ Blank Profile** starts empty. **Duplicate** copies the one on screen.
- **Delete** asks first. **Ctrl+Z** undoes any of these.

## Back up

A backup is one file, `profile.js`, with every profile in it. Keep it next to `StayOnTarget.html`: if OBS ever clears its saved data, your layouts come back from that file.

**Inside OBS,** which can't download files:

1. In **Profiles**, press **Download profile.js**. The file's text shows.
2. Press **Copy**, open Notepad and paste.
3. Choose **File → Save as**. Set **Save as type** to **All files**, type `profile.js` as the name, and save it in your Stay On Target folder.

**In In-Game or a browser,** press **Download profile.js** and save the file in that folder.

## Share a layout

Press **Download .json** and send that file. The other pilot presses **Import a Profile** in **Profiles**. It is added next to their own. With different hardware, they press **Rebind** on each widget.

**Never send your `profile.js`, and never use one from someone else.** It runs as a script when the overlay loads. A `.json` is only data.

## Move a layout between OBS and In-Game

1. In the version that has the layout, press **Download .json** (or **Download profile.js** for all of them).
2. In the other version, open **Profiles → Import a Profile** and pick the file.

## Where profiles live

In OBS's browser storage, or in `%LOCALAPPDATA%\StayOnTarget\InGame` for In-Game. They are not in the HTML file. Every copy of Stay On Target in the same OBS shares the same profiles, so an update keeps your layouts.

If `profile.js` sits next to `StayOnTarget.html`, it loads only when it is newer than what is already saved.

## The same overlay in several scenes

Every source with Stay On Target in one OBS shows the same profile. Change it in one, and the others follow by themselves.

Edit in one place at a time. If you change the same profile in two windows at once, nothing is lost: one version stays, and the other is kept in **Profiles** as **(Other Copy)**. Delete the one you don't want.

## Start over

**Settings → Start Over → Reset All** removes every profile and setting, and turns off Ship Detection, Star Citizen Bindings and following your Field of View. It can't be undone, so back up first.
