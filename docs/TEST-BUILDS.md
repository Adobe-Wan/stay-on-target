# Trying a change before it is released

Every pull request, and `main` after every merge, gets its own test build of Stay On Target for OBS and Stay On Target In-Game. They are the same zips a release ships, built the same way.

## The quick way: double-click

1. **Once:** open the [Test Builds page](https://github.com/Adobe-Wan/stay-on-target/releases/tag/test-builds), click **Get-Test-Build.cmd** under **Assets**, and move the file to your desktop. If Windows asks whether to run it the first time, that is because it came from the internet.
2. **Every time after that:** double-click it, type a pull request's number (or just press Enter), and wait for **Done**.

It downloads the build, unzips it, and puts it in **Stay On Target Test** on your desktop:

- `Stay On Target` is the OBS version. Point a test source in OBS at its `StayOnTarget.html` once. After each new build, open the source's **Properties** and click **Refresh cache of current page**.
- `Stay On Target In-Game` is the overlay for your own screen. If the test copy is running, the script closes it, replaces it and starts it again.

It never touches a folder outside **Stay On Target Test**, so your everyday copy stays as it is. Files you add to the test folder yourself, such as `profile.js`, are kept. `TEST-BUILD.txt` in each folder says which build you have.

The script installs nothing and needs no GitHub account. To skip its question, run it with a name: `Get-Test-Build.cmd main` or `Get-Test-Build.cmd 25`.

## The same builds on GitHub

- **From a pull request:** open the **Pull requests** tab and click the pull request. In the box with the checks near the bottom, find **Test Build** and click it (or **Details** beside it). That opens the Test Builds page. Files starting with `PR-25-` belong to pull request 25.
- **From the front page:** click **Releases** on the right, then **Test Builds (Not a Release)**.

Under **Assets**, `StayOnTarget-Full.zip` and `StayOnTarget.zip` (Lite, without the ship cockpits) are for OBS, and `StayOnTarget-InGame.zip` is the overlay.

A build is ready about 10 minutes after a push. It doesn't wait for the tests, so look at the checks too. When a pull request is merged or closed, its files go away with the next build, and its change is in `main`.

## Words you will meet

| Word | What it means here |
| --- | --- |
| **Branch** | A separate copy of the project where a change is made. `main` is the one everybody gets. |
| **Commit** | One saved step on a branch, with a note saying what changed. |
| **Push** | Sending commits from a computer to GitHub. Each push to a pull request makes a new test build. |
| **Pull request (PR)** | "Please put this branch's changes into `main`." It is where the change is read, tested and discussed. |
| **Merge** | Saying yes: the changes become part of `main`. Nobody's download changes yet. |
| **Release** | Publishing `main` as a numbered version. Only this changes what the public download links give people. |

## For whoever works on the builds

- `.github/workflows/test-builds.yml` builds the zips and runs the script on Windows against them. `.github/workflows/publish-test-builds.yml` puts them on the page. GitHub runs the second one only from `main`, so a pull request can't change what is published.
- The page is a Pre-release with the fixed tag `test-builds`. It is never Latest, so `releases/latest` is not affected. Pull requests from forks are built but not published.
- Changes to docs or tests alone don't make a build.
