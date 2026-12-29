# Publishing a new version

1. Merge one pull request that has everything the version needs:
   - the number, in `JOI_VERSION`, `link/Cargo.toml`, `ingame/Cargo.toml` and both `Cargo.lock` files (a test checks that they match),
   - `docs/release/RELEASE-NOTES-<version>.md`,
   - fresh pictures: `node tests/tools/make-docs-screenshots.js welcome ingame ships` and `node tests/tools/make-ship-collage.js`,
   - a saved layout from the last release, for the upgrade tests: `node tests/tools/make-old-profiles.js <last version>`.
2. Go to the **Actions** tab → **Release** → **Run workflow**, type the new version (for example `v1.1.0`) and click **Run workflow**.
3. After the tests and the two Windows builds (about 40 minutes), the release appears on the **Releases** page with `StayOnTarget.zip`, `StayOnTarget-Full.zip`, `StayOnTarget-InGame.zip` and `SHA256SUMS.txt` attached. Stay On Target Link has no zip of its own: `.github/package-obs.sh` puts its exe beside `StayOnTarget.html` in both OBS zips, and its read-me and licenses in `docs/link`. Each zip has the README's quick starts and `docs/guide` as one offline page, `docs/Guide.html`, which `.github/make-guide.js` builds from the Markdown: never edit it by hand. If any test or build fails, nothing is published. The zips also get a build attestation, GitHub's signed record of the commit and workflow that made them ([SECURITY.md](SECURITY.md#verifying-a-download)). `releases/latest` is what **Check for Updates** installs on pilots' PCs, so only mark a release Latest when everyone should get it.
4. Check what people get: the download link serves the new version, the zips match `SHA256SUMS.txt`, and the page inside equals `StayOnTarget.html` on `main`.

With AdobeWan's yes to the release, Claude does all four steps and starts the workflow through GitHub's API.

Pushing a version tag from the command line (`git tag v1.1.0 && git push origin v1.1.0`) does the same thing.

The download link in the README (`releases/latest/download/StayOnTarget.zip`) always serves the newest release, so it never needs editing.

Use `v` + three numbers: bump the last number for fixes (v1.0.1), the middle one for new features (v1.1.0), the first for a big change (v2.0.0).

## Release notes

Before you run the workflow, add `docs/release/RELEASE-NOTES-<version>.md` (for example `docs/release/RELEASE-NOTES-v2.0.0-beta.3.md`) in the same commit. The workflow uses it as the text of the release, so nothing needs pasting on GitHub. If the file is missing, the release gets GitHub's automatic notes (the list of commits) instead.

## Betas and release candidates

Add a suffix to test a version with a few people before everyone gets it: `v2.0.0-beta.1`, then `v2.0.0-beta.2` for fixes, then `v2.0.0-rc.1`, and finally plain `v2.0.0`.

- A version with a suffix is published as a **Pre-release**. It is not marked Latest, so the README's download link keeps serving the last full release. Send testers the beta's own link: `https://github.com/Adobe-Wan/stay-on-target/releases/download/v2.0.0-beta.1/StayOnTarget.zip`.
- Before building, the workflow runs the same lint and tests as every pull request. If they fail, nothing is published.
- A version that already has `StayOnTarget.zip` is never overwritten. If something was wrong, publish the next number.
- Stay On Target shows the version in the toolbar chip and in Help, from the `JOI_VERSION` line near the top of `StayOnTarget.html`.

## Test builds are not releases

The **Test Builds** Pre-release (tag `test-builds`) is filled in automatically so changes can be tried before a release. Don't edit it or give it a version. See [docs/TEST-BUILDS.md](docs/TEST-BUILDS.md).

## Before you release

`tests/docs-links.spec.js` checks the README, the guide (`docs/guide/`) and the release notes for broken links. The app and older releases link to headings in the README, so keep those headings.

Tell pilots what is new: add the release's features to `NEWS` in `StayOnTarget.html`, with the version in `since`. What's New shows them once after an update: new overlays with their switches (`row` and `key`), the rest as one line each. A new overlay or visible feature must have a switch, off in saved layouts, so pilots who keep their layout can still turn it on. The entries for Check for Updates say 3.3.0; change them if that release gets another number. Check for Updates and In-Game's Update Available window list the bold sentences that start a line in the release notes; the window also shows the text after them. So begin each feature with one, ending in a period, like `**Speed Wall is easier to see.**`

Go through [docs/ui-review-checklist.md](docs/ui-review-checklist.md) first. It covers duplicate controls, the first run in OBS and in Chrome, defaults, and settings that carry over between copies.
