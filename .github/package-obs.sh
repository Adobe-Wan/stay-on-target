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

mkdir -p "$APP/docs"
cp StayOnTarget.html README.md SECURITY.md LICENSE "$APP/"
cp docs/START-HERE.txt "$APP/START HERE.txt"
cp -r docs/guide "$APP/docs/"
cp -r fonts "$APP/"   # licenses of the fonts inside StayOnTarget.html
if [ -f BETA.md ] && [[ "$TAG" == *-* ]]; then cp BETA.md "$APP/"; fi   # tester guide, betas only
if [ -d "Background Images for Edit Mode" ]; then cp -r "Background Images for Edit Mode" "$APP/"; fi
mkdir "$APP/docs/link"
cp -r "$LINK/." "$APP/docs/link/"
mv "$APP/docs/link/StayOnTarget-Link.exe" "$APP/"
# The pictures the README and the guide show, and no more: docs/ also holds working notes (product rules, regression
# report) pilots don't need. The guide is in docs/guide, so its ../setup/x.png is docs/setup/x.png.
for f in $(grep -oh 'docs/[A-Za-z0-9_./-]*\.\(png\|jpg\|gif\|svg\)' README.md; grep -oh '\.\./[A-Za-z0-9_/-]*\.\(png\|jpg\|gif\|svg\)' docs/guide/*.md | sed 's|^\.\./|docs/|'); do
  mkdir -p "$APP/$(dirname "$f")"; cp "$f" "$APP/$f"
done

# Full: every ship's cockpit screenshot too. The plain zip (Lite) carries only the 16:9 and 21:9 samples.
cd "$OUT"
rm -f StayOnTarget-Full.zip StayOnTarget.zip
zip -q -r -X StayOnTarget-Full.zip "Stay On Target"
rm -rf "Stay On Target/Background Images for Edit Mode/Ships"
zip -q -r -X StayOnTarget.zip "Stay On Target"
