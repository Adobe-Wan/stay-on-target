@echo off
rem Updates the copy of Stay On Target in this folder. Double-click to run.
rem It goes on the internet only when you run it: it asks GitHub for the newest release, tells you what is new, and
rem changes nothing until you say so. Your layouts, profile.js and pictures of your own stay.
rem It needs nothing installed: the rest of this file is a script for the PowerShell that comes with Windows.
title Stay On Target: Check for Updates
set "SOT_SELF=%~f0"
rem All on one line: an update replaces this file while it runs, so nothing may be read from it after PowerShell is done.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& ([scriptblock]::Create(([IO.File]::ReadAllText($env:SOT_SELF) -split '(?m)^#### PowerShell.*$', 2)[1]))" && exit /b 0 || exit /b 1

#### PowerShell from here on. Plain ASCII, and nothing newer than Windows PowerShell 5.1.
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"   # the progress bar makes downloads many times slower in 5.1
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.IO.Compression.FileSystem

# SOT_API and SOT_NO_PAUSE are for the script's own test (tests/tools/try-check-for-updates.ps1).
$api = if ($env:SOT_API) { $env:SOT_API } else { "https://api.github.com/repos/Adobe-Wan/stay-on-target" }
$from = if ($env:SOT_API) { "$env:SOT_API/" } else { "https://github.com/Adobe-Wan/stay-on-target/releases/download/" }
$here = Split-Path $env:SOT_SELF
$temp = Join-Path ([IO.Path]::GetTempPath()) ("sot-update-" + [Guid]::NewGuid().ToString("N"))
$backup = Join-Path (Join-Path $here "docs") "Previous Version"

function Stop-With([string]$message) { throw [OperationCanceledException]::new($message) }

# The version a StayOnTarget.html says it is, or nothing.
function Read-Version([string]$folder) {
  $page = Join-Path $folder "StayOnTarget.html"
  if ((Test-Path -LiteralPath $page) -and [IO.File]::ReadAllText($page) -match 'const JOI_VERSION = "(\d+\.\d+\.\d+)(-[\w.]+)?"') { "$($Matches[1])$($Matches[2])" }
}
# Is version $a older than $b? A beta is older than the release it became.
function Test-Older([string]$a, [string]$b) {
  $x = $a -split "-", 2; $y = $b -split "-", 2
  if ([version]$x[0] -ne [version]$y[0]) { return [version]$x[0] -lt [version]$y[0] }
  $x.Count -gt 1 -and $y.Count -eq 1
}
function Get-Sha256([string]$file) { (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant() }

# Link and In-Game running from this folder. A running app can't be replaced, so they are closed and started again.
function Get-Apps {
  @(Get-Process -Name "StayOnTarget-InGame", "StayOnTarget-Link" -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -and $_.Path.StartsWith($here.TrimEnd("\") + "\", [StringComparison]::OrdinalIgnoreCase) })
}
# Asks first, so the editor closes and saves; what is still open after five seconds is ended.
function Close-Apps($apps) {
  foreach ($a in $apps) { try { & taskkill.exe /PID $a.Id 2>&1 | Out-Null } catch { } }
  for ($i = 0; $i -lt 10 -and @($apps | Where-Object { -not $_.HasExited }).Count; $i++) { Start-Sleep -Milliseconds 500 }
  $left = @($apps | Where-Object { -not $_.HasExited })
  if ($left.Count) { $left | Stop-Process -Force; $left | Wait-Process -Timeout 10 }
}
# Whatever has the file open (a virus scanner, a backup) usually lets go within a second.
function Copy-Over([string]$source, [string]$target) {
  New-Item -ItemType Directory -Force (Split-Path $target) | Out-Null
  for ($try = 1; ; $try++) {
    try { Copy-Item -LiteralPath $source -Destination $target -Force; return }
    catch { if ($try -ge 5) { throw }; Start-Sleep -Seconds 1 }
  }
}

$restart = @()
try {
  Write-Host ""
  Write-Host "  Stay On Target: Check for Updates" -ForegroundColor Cyan
  Write-Host ""

  $have = Read-Version $here
  if (-not $have) { Stop-With "StayOnTarget.html isn't beside this file. Unzip the whole download, then run this from inside its folder." }
  if (Test-Path -LiteralPath (Join-Path $here "TEST-BUILD.txt")) { Stop-With "This folder is a test build, and releases don't replace those. Get-Test-Build gets newer ones." }
  if (Test-Path -LiteralPath (Join-Path $here "StayOnTarget-InGame.exe")) { $zip = "StayOnTarget-InGame.zip"; $name = "In-Game" }
  elseif (Test-Path -LiteralPath (Join-Path $here "Background Images for Edit Mode\Ships")) { $zip = "StayOnTarget-Full.zip"; $name = "for OBS (Full)" }
  else { $zip = "StayOnTarget.zip"; $name = "for OBS (Lite)" }

  try { $release = Invoke-RestMethod "$api/releases/latest" -UseBasicParsing }
  catch {
    $status = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 0 }
    if ($status -eq 403 -or $status -eq 429) { Stop-With "GitHub allows 60 of these checks an hour, and this connection has used them. Try again later." }
    Stop-With "Can't reach GitHub. Check your internet connection and try again.`n  ($($_.Exception.Message))"
  }
  $new = "$($release.tag_name)" -replace '^v', ''
  if ($new -notmatch '^\d+\.\d+\.\d+$') { Stop-With "GitHub's answer names no release. Try again later." }

  Write-Host "  In this folder   $have, $name"
  Write-Host "  Newest release   $new"
  Write-Host ""

  if (-not (Test-Older $have $new)) {
    Write-Host "  You have the newest version." -ForegroundColor Green
  } else {
    # The headlines of the release notes: lines that start with bold words ending in a period.
    $news = @([regex]::Matches("$($release.body)", '(?m)^(?:- )?\*\*([^*\r\n]+\.)\*\*') | ForEach-Object { ($_.Groups[1].Value -replace '[^\x20-\x7E]', '').Trim() } | Select-Object -First 12)
    if ($news.Count) { Write-Host "  New in $new" -ForegroundColor White; foreach ($n in $news) { Write-Host "  - $n" } }
    Write-Host "  More: https://github.com/Adobe-Wan/stay-on-target/releases/tag/v$new" -ForegroundColor DarkGray
    Write-Host ""

    $asset = $release.assets | Where-Object { $_.name -eq $zip } | Select-Object -First 1
    if (-not $asset -or -not "$($asset.browser_download_url)".StartsWith($from, [StringComparison]::OrdinalIgnoreCase) -or "$($asset.digest)" -notmatch '^sha256:[0-9a-f]{64}$') {
      Stop-With "Release $new has no $zip this can check. Get it from the address above."
    }
    Write-Host "  Your layouts, profile.js and own pictures stay. Files that change are kept in docs\Previous Version."
    if ((Get-Apps).Count) { Write-Host "  Stay On Target closes while it updates, and opens again after." }
    $answer = "$(Read-Host ("  Type Y to update ({0:0.#} MB), or just Enter to leave everything as it is" -f ($asset.size / 1MB)))".Trim()
    if ($answer -notmatch '^(?i:y|yes)$') { Stop-With "Nothing was changed." }

    # Downloaded and checked somewhere temporary first, so a download that fails leaves this folder as it was.
    Write-Host ""
    Write-Host "  Downloading..."
    New-Item -ItemType Directory $temp | Out-Null
    $file = Join-Path $temp $zip
    try { Invoke-WebRequest $asset.browser_download_url -OutFile $file -UseBasicParsing }
    catch { Stop-With "The download failed. Nothing was changed. Try again in a minute.`n  ($($_.Exception.Message))" }
    if ($asset.digest -ne "sha256:$(Get-Sha256 $file)") { Stop-With "The download is not the file GitHub lists, so it was thrown away. Nothing was changed. Try again in a minute." }
    [IO.Compression.ZipFile]::ExtractToDirectory($file, (Join-Path $temp "new"))
    $source = @(Get-ChildItem -LiteralPath (Join-Path $temp "new") -Directory)[0].FullName
    if ((Read-Version $source) -ne $new) { Stop-With "The download doesn't hold version $new. Nothing was changed." }

    # Only the files that differ are replaced. Files the release doesn't have are the pilot's own and are never touched.
    $changes = @(Get-ChildItem -LiteralPath $source -Recurse -File | ForEach-Object {
      $part = $_.FullName.Substring($source.Length + 1); $target = Join-Path $here $part; $there = Test-Path -LiteralPath $target
      if (-not $there -or (Get-Sha256 $target) -ne (Get-Sha256 $_.FullName)) { [pscustomobject]@{ New = $_.FullName; Target = $target; Backup = Join-Path $backup $part; There = $there } }
    })

    $apps = Get-Apps
    $restart = @($apps | ForEach-Object { $_.Path } | Select-Object -Unique)
    if ($apps.Count) {
      Write-Host "  Closing Stay On Target..."
      try { Close-Apps $apps }
      catch { $restart = @(); Stop-With "Stay On Target is still running. Right-click its icon by the clock, choose Quit, then run this again. Nothing was changed." }
    }

    Write-Host "  Updating..."
    $done = @()
    try {
      if (Test-Path -LiteralPath $backup) { Remove-Item -LiteralPath $backup -Recurse -Force }   # one version back is kept
      foreach ($c in $changes) { if ($c.There) { Copy-Over $c.Target $c.Backup } }
      foreach ($c in $changes) { $done += $c; Copy-Over $c.New $c.Target }
    } catch {
      $why = $_.Exception.Message; $stuck = $false
      foreach ($c in $done) {
        try { if ($c.There) { Copy-Over $c.Backup $c.Target } elseif (Test-Path -LiteralPath $c.Target) { Remove-Item -LiteralPath $c.Target -Force } }
        catch { $same = -not $c.There; try { $same = $same -or (Get-Sha256 $c.Backup) -eq (Get-Sha256 $c.Target) } catch { }; if (-not $same) { $stuck = $true } }
      }
      if ($stuck) { Stop-With "Windows would not replace a file, and not every file could be put back. Your old files are in $backup.`n  ($why)" }
      Stop-With "Windows would not replace a file, so everything was put back. If Link or In-Game is running, quit it from its icon by the clock and run this again.`n  ($why)"
    }

    Write-Host ""
    Write-Host "  Done. This folder now has $new." -ForegroundColor Green
    if ($zip -ne "StayOnTarget-InGame.zip") {
      Write-Host "  One more step in OBS: right-click the Stay On Target source, choose Properties, then click"
      Write-Host "  'Refresh cache of current page'." -ForegroundColor White
    }
    Write-Host "  Using the OBS version and In-Game? Update both: each folder has its own Check for Updates."
  }
  $code = 0
} catch {
  Write-Host ""
  Write-Host "  $($_.Exception.Message)" -ForegroundColor Yellow
  $code = 1
} finally {
  foreach ($path in $restart) { try { Start-Process -FilePath $path -WorkingDirectory (Split-Path $path) } catch { Write-Host "  Start $(Split-Path $path -Leaf) again yourself." -ForegroundColor Yellow } }
  if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue }
}
Write-Host ""
if (-not $env:SOT_NO_PAUSE) { Read-Host "  Press Enter to close" | Out-Null }
exit $code
