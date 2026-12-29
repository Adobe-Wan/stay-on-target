#!/usr/bin/env bash
# Builds the two OBS downloads, StayOnTarget-Full.zip and StayOnTarget.zip (Lite), in <out>.
# Usage, from the repository's root: .github/package-obs.sh <link-folder> <out> [tag]
#   <link-folder>  Stay On Target Link as link/package.ps1 lays it out: the exe with its read-me and licenses.
#                  The exe goes beside StayOnTarget.html, so nobody has to look for it; the rest goes into docs/link/.
# The Release workflow runs this, and tests/package-obs.spec.js checks what ends up in the zips.
set -euo pipefail
LINK=$1 OUT=$2 TAG=${3:-}
APP="$OUT/Stay On Target"

# The docs and the app send OBS pilots to this folder: never build a zip without the helper or a license it must carry.
for f in StayOnTarget-Link.exe README.txt LICENSE-STAY-ON-TARGET.txt LICENSE-STAR-CITIZEN-DEVELOPER-TERMS.txt THIRD-PARTY-NOTICES.txt; do
  [ -s "$LINK/$f" ] || { echo "Missing $LINK/$f: build Stay On Target Link first (link/package.ps1)"; exit 1; }
done
[ ! -e "$APP" ] || { echo "$APP already exists: use an empty output folder"; exit 1; }

# A newcomer opens this folder and must see what to do: the read-me, the page to drag onto OBS, Link and the updater. The rest is in docs/.
mkdir -p "$APP/docs/licenses"
cp StayOnTarget.html "$APP/"
cp docs/START-HERE.txt "$APP/START HERE.txt"
cp "tools/Check for Updates.cmd" "$APP/"
if [ -f BETA.md ] && [[ "$TAG" == *-* ]]; then cp BETA.md "$APP/"; fi   # tester guide, betas only
# The app loads its sample cockpits from this folder beside the page.
if [ -d "Background Images for Edit Mode" ]; then cp -r "Background Images for Edit Mode" "$APP/"; fi
# The README's quick starts and docs/guide as one offline page: Windows opens a .md file as raw text.
node .github/make-guide.js obs "$APP/docs/Guide.html"
cp LICENSE "$APP/docs/licenses/LICENSE-STAY-ON-TARGET.txt"
cp fonts/OFL-*.txt "$APP/docs/licenses/"   # licenses of the fonts inside StayOnTarget.html
mkdir "$APP/docs/link"
cp -r "$LINK/." "$APP/docs/link/"
mv "$APP/docs/link/StayOnTarget-Link.exe" "$APP/"

# Full: every ship's cockpit screenshot too. The plain zip (Lite) carries only the 16:9 and 21:9 samples.
cd "$OUT"
rm -f StayOnTarget-Full.zip StayOnTarget.zip
zip -q -r -X StayOnTarget-Full.zip "Stay On Target"
rm -rf "Stay On Target/Background Images for Edit Mode/Ships"
zip -q -r -X StayOnTarget.zip "Stay On Target"
