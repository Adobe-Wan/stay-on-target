@echo off
rem Gets a Stay On Target test build and puts it in "Stay On Target Test" on the Desktop. Double-click to run.
rem It asks which build you want. To skip the question: Get-Test-Build.cmd main, or Get-Test-Build.cmd 25 for PR 25.
rem It needs nothing installed: the rest of this file is a script for the PowerShell that comes with Windows.
rem More: docs/TEST-BUILDS.md
title Stay On Target Test Builds
set "SOT_SELF=%~f0"
set "SOT_PICK=%*"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& ([scriptblock]::Create(([IO.File]::ReadAllText($env:SOT_SELF) -split '(?m)^#### PowerShell.*$', 2)[1]))"
set "SOT_EXIT=%ERRORLEVEL%"
echo.
if not defined SOT_NO_PAUSE pause
exit /b %SOT_EXIT%

#### PowerShell from here on. Plain ASCII, and nothing newer than Windows PowerShell 5.1.
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"   # the progress bar makes downloads many times slower in 5.1
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.IO.Compression.FileSystem

# SOT_API and SOT_TEST_DIR are for the script's own test (tests/tools/try-get-test-build.ps1).
$api = if ($env:SOT_API) { $env:SOT_API } else { "https://api.github.com/repos/Adobe-Wan/stay-on-target" }
$home_ = if ($env:SOT_TEST_DIR) { $env:SOT_TEST_DIR } else { Join-Path ([Environment]::GetFolderPath("Desktop")) "Stay On Target Test" }
$obs = Join-Path $home_ "Stay On Target"
$inGame = Join-Path $home_ "Stay On Target In-Game"
$inGameExe = Join-Path $inGame "StayOnTarget-InGame.exe"
$temp = Join-Path ([IO.Path]::GetTempPath()) ("sot-test-build-" + [Guid]::NewGuid().ToString("N"))

function Stop-With([string]$message) { throw [OperationCanceledException]::new($message) }

function Read-BuildInfo([string]$folder) {
  $info = @{}
  $file = Join-Path $folder "TEST-BUILD.txt"
  if (Test-Path -LiteralPath $file) {
    foreach ($line in Get-Content -LiteralPath $file) { if ($line -match '^(\w+):\s*(.+?)\s*$') { $info[$Matches[1]] = $Matches[2] } }
  }
  $info
}

# Apps running from the test folder. An app that is running can't be replaced, so they are closed first and started again after.
function Get-TestApps {
  @(Get-Process -Name "StayOnTarget-InGame", "StayOnTarget-Link" -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -and $_.Path.StartsWith($home_ + "\", [StringComparison]::OrdinalIgnoreCase) })
}

try {
  Write-Host ""
  Write-Host "  Stay On Target Test Builds" -ForegroundColor Cyan
  Write-Host ""

  try { $release = Invoke-RestMethod "$api/releases/tags/test-builds" -UseBasicParsing }
  catch {
    $status = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 0 }
    if ($status -eq 404) { Stop-With "There are no test builds on GitHub yet." }
    if ($status -eq 403 -or $status -eq 429) { Stop-With "GitHub allows 60 of these checks an hour, and this PC has used them. Try again later." }
    Stop-With "Can't reach GitHub. Check your internet connection and try again.`n  ($($_.Exception.Message))"
  }
  # The titles of the open pull requests. Without them the list still works, with numbers only.
  $pulls = $null
  try { $pulls = @{}; foreach ($p in (Invoke-RestMethod "$api/pulls?state=open&per_page=100" -UseBasicParsing)) { $pulls["$($p.number)"] = $p } } catch { $pulls = $null }

  # A build is listed once both of its zips are there.
  $assets = @{}; foreach ($a in $release.assets) { $assets[$a.name] = $a }
  $builds = @()
  foreach ($a in $release.assets) {
    if ($a.name -notmatch '^(main|PR-(\d+))-StayOnTarget-Full\.zip$') { continue }
    $prefix = $Matches[1]; $number = $Matches[2]
    if (-not $assets.ContainsKey("$prefix-StayOnTarget-InGame.zip")) { continue }
    if ($number -and $pulls -and -not $pulls.ContainsKey($number)) { continue }   # merged or closed since
    $builds += [pscustomobject]@{
      Prefix = $prefix
      Key = if ($number) { $number } else { "main" }
      Name = if ($number) { "PR $number" } else { "main" }
      Title = if (-not $number) { "Everything merged so far" } elseif ($pulls) { $pulls[$number].title } else { "" }
      Head = if ($number -and $pulls) { $pulls[$number].head.sha } else { "" }
      Time = ([DateTimeOffset]::Parse([string]$a.updated_at, [Globalization.CultureInfo]::InvariantCulture)).LocalDateTime
      Order = if ($number) { [int]$number } else { [int]::MaxValue }
    }
  }
  $builds = @($builds | Sort-Object Order -Descending)
  if ($builds.Count -eq 0) { Stop-With "No test build is ready right now. If one was just started, try again in about 10 minutes." }

  $pick = "$env:SOT_PICK".Trim(' "')   # "PR 25" arrives with its quotes
  if (-not $pick) {
    $last = (Read-BuildInfo $obs)["Build"]
    $default = @($builds | Where-Object { $_.Name -eq $last }) + $builds | Select-Object -First 1
    foreach ($b in $builds) {
      Write-Host ("  {0,-8}" -f $b.Name) -ForegroundColor White -NoNewline
      Write-Host ("{0}  " -f $b.Title) -NoNewline
      Write-Host ("built {0:ddd MMM d, h:mm tt}" -f $b.Time) -ForegroundColor DarkGray
    }
    Write-Host ""
    $pick = "$(Read-Host "  Type main or a PR number, then Enter. Just Enter gets $($default.Name)")".Trim()
    if (-not $pick) { $pick = $default.Key }
  }
  $key = ($pick -replace '^(?i:pr)?[\s#-]*', '').ToLowerInvariant()
  $build = $builds | Where-Object { $_.Key -eq $key } | Select-Object -First 1
  if (-not $build) { Stop-With "There is no test build called '$pick'. Ready now: $(($builds | ForEach-Object { $_.Name }) -join ', ')." }

  # Download and unzip somewhere temporary first, so a download that fails leaves the test folder as it was.
  Write-Host ""
  Write-Host "  Downloading $($build.Name)..."
  New-Item -ItemType Directory $temp | Out-Null
  foreach ($zip in "StayOnTarget-Full.zip", "StayOnTarget-InGame.zip") {
    $asset = $assets["$($build.Prefix)-$zip"]; $file = Join-Path $temp $zip
    try { Invoke-WebRequest $asset.browser_download_url -OutFile $file -UseBasicParsing }
    catch { Stop-With "The download of $zip failed. A newer build may be replacing it right now: try again in a minute.`n  ($($_.Exception.Message))" }
    if ($asset.digest -and $asset.digest -ne "sha256:$((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant())") {
      Stop-With "The download of $zip is not the file GitHub lists. A newer build may be replacing it right now: try again in a minute."
    }
    [IO.Compression.ZipFile]::ExtractToDirectory($file, (Join-Path $temp "new"))
  }
  $info = Read-BuildInfo (Join-Path $temp "new\Stay On Target")
  if ($info["Commit"] -ne (Read-BuildInfo (Join-Path $temp "new\Stay On Target In-Game"))["Commit"]) {
    Stop-With "A newer build is being put on GitHub right now. Try again in a minute."
  }

  $running = Get-TestApps
  $restart = @($running | ForEach-Object { $_.Path } | Select-Object -Unique)
  if ($running.Count) {
    Write-Host "  Closing the test copy that is running..."
    try { $running | Stop-Process -Force; $running | Wait-Process -Timeout 10 }
    catch { Stop-With "The test copy is still running and can't be closed from here. Close it from its icon by the clock, then try again." }
  }

  # Copied over what is there: files of yours in the folder (profile.js, your own screenshots) stay.
  New-Item -ItemType Directory -Force $home_ | Out-Null
  for ($try = 1; ; $try++) {
    try { Copy-Item -Path (Join-Path $temp "new\*") -Destination $home_ -Recurse -Force; break }
    catch {
      if ($try -ge 5) { Stop-With "Windows would not replace a file in $home_, so the folder may be half updated. Close whatever uses it and run this again.`n  ($($_.Exception.Message))" }
      Start-Sleep -Seconds 1
    }
  }

  Write-Host ""
  Write-Host "  Done. You have $($build.Name)" -ForegroundColor Green -NoNewline
  if ($build.Title) { Write-Host " ($($build.Title))" -NoNewline }
  Write-Host ", commit $("$($info["Commit"])".PadRight(7).Substring(0, 7))."
  if ($build.Head -and $info["Commit"] -ne $build.Head) {
    Write-Host "  This pull request has a newer change that is still being built. Run this again in about 10 minutes to get it." -ForegroundColor Yellow
  }
  Write-Host ""
  Write-Host "  OBS      $(Join-Path $obs "StayOnTarget.html")"
  Write-Host "           In OBS, open the source's Properties and click 'Refresh cache of current page'."
  Write-Host "  In-Game  $inGameExe"
  Write-Host ""

  if ($restart.Count) {
    foreach ($path in $restart) { Start-Process -FilePath $path -WorkingDirectory (Split-Path $path) }
    Write-Host "  The test copy that was running has been started again."
  } elseif (-not $env:SOT_PICK) {
    $answer = "$(Read-Host "  Type I to start In-Game, F to open the folder, or just Enter to finish")".Trim()
    if ($answer -eq "i") {
      if (Get-Process -Name "StayOnTarget-InGame" -ErrorAction SilentlyContinue) {
        Write-Host "  Your everyday In-Game is running. Quit it from its icon by the clock, or you will see two overlays." -ForegroundColor Yellow
      }
      Start-Process -FilePath $inGameExe -WorkingDirectory $inGame
    } elseif ($answer -eq "f") { Start-Process explorer.exe "`"$home_`"" }
  }
  $code = 0
} catch {
  Write-Host ""
  Write-Host "  $($_.Exception.Message)" -ForegroundColor Yellow
  $code = 1
} finally {
  if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue }
}
exit $code
