# Publishing a new version

1. Merge one pull request that has everything the version needs:
   - the number, in `JOI_VERSION`, `link/Cargo.toml`, `ingame/Cargo.toml` and both `Cargo.lock` files (a test checks that they match),
   - `docs/release/RELEASE-NOTES-<version>.md`,
   - the guides check, below, with fresh pictures: `node tests/tools/make-docs-screenshots.js` (all of them, about 2 minutes) and `node tests/tools/make-ship-collage.js`,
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

Write them for a streamer who has never opened a config file. Keep the order of the last release's notes: which download, what's new, fixed, updating, help us test, known issues. Say what the pilot sees first, then how to turn it on. Put how it works in the guide and link to it.

## The guides check, every release

AdobeWan asked for this at every release (2026-12-31): the setup guides, instructions and release notes must be clear to a streamer with little technical background, with pictures that match the version being released. Do it in the release's pull request, after the last change to the app, and say there what you changed.

1. **Follow the steps, don't just read them.** Use a fresh profile and do exactly what the README, `docs/START-HERE.txt`, `ingame/README.txt`, `docs/guide/obs.md` and `docs/guide/in-game.md` say. Every button and setting they name must be on the screen, with that name. For OBS on Windows, start **Actions → Guide Check on Windows → Run workflow**: it follows both ways in the real OBS with the public download. To check a version before it is out, give it the pull request's test build, such as `test-builds/PR-95-StayOnTarget.zip`. Look at its pictures (**Artifacts**), not only its green mark.
2. **Read the changed pages as a newcomer,** with the `design:ux-copy` skill if you have it:
   - One action per step, in the order it is done. Start with the click, not the reason.
   - Automatic comes first: with Link, or In-Game, the layout changes by itself to fit the ship. Setting up by hand comes second, for pilots who want to design and manage their overlay (AdobeWan, 2026-12-31).
   - The first use of a technical word says what it means: source, canvas, binding, telemetry, tray, checksum.
   - After a step, say what the pilot should see. Say what to do when they don't.
   - "Live" means on air to a streamer. Don't use it for "working".
   - How it works, limits and file names come after the steps, or on another page.
3. **Retake every picture of the app** with `make-docs-screenshots.js`, and look at each one beside the text. A picture that didn't change needs no commit.
4. **Pictures of OBS** are real screenshots, from OBS 32.2. When OBS has a new major version, or its windows no longer match, retake them with `tests/tools/make-obs-screenshots.sh`.
5. **Links that expire:** check the Discord invite in the README, `docs/guide/troubleshooting.md` and the notes. The one there now ends on 2027-01-14.
6. Run `npx playwright test docs-links guide-page package-obs --trace off`.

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

Do [the guides check](#the-guides-check-every-release), and go through [docs/ui-review-checklist.md](docs/ui-review-checklist.md) first. It covers duplicate controls, the first run in OBS and in Chrome, defaults, and settings that carry over between copies.
