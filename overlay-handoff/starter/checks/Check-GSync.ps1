<#
G-Sync check for an overlay. Does the monitor keep following the game's frame rate with the overlay showing?

  Right-click this file > Run with PowerShell, and say Yes to run as administrator (PresentMon needs it).
  Set your names once in the param line below: the game's and the overlay's process names, without .exe, and the
  overlay's Hide hotkey.
  (or in an administrator PowerShell:  powershell -ExecutionPolicy Bypass -File .\Check-GSync.ps1)

Before you start
  - The game running in Borderless, parked somewhere quiet, with its frame rate capped well below your monitor's
    maximum (for example 120 on a 240 Hz monitor), so a working G-Sync shows a clearly different number.
  - Your monitor's own refresh-rate counter turned on in its on-screen menu (the hardware counter, not a game or
    NVIDIA overlay).
  - The overlay running and showing.
  - Intel PresentMon's command-line exe (free, https://github.com/GameTechDev/PresentMon/releases) saved next to this
    file, or the Intel PresentMon app installed. This script looks in both places.

What happens
  Two 30-second recordings of the game's frames: A with the overlay showing, B with it hidden (its Hide hotkey).
  It beeps once when a recording starts and twice when it ends, so you can stay in the game. Afterwards you type
  what your monitor's counter showed in each, and it prints PASS or FAIL.

It only reads Windows' own frame timing for the game (the same data PresentMon and CapFrameX use). It changes
nothing and sends nothing anywhere. Results are saved next to this file.
#>
param([int]$Seconds = 30, [string]$PresentMon = "", [string]$Game = "StarCitizen", [string]$Overlay = "Overlay-Starter", [string]$HideKey = "Ctrl+Alt+J")
$ErrorActionPreference = "Stop"

function Find-PresentMon {
  if ($PresentMon -and (Test-Path $PresentMon)) { return (Resolve-Path $PresentMon).Path }
  $here = Get-ChildItem -Path $PSScriptRoot -Filter "PresentMon*.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($here) { return $here.FullName }
  foreach ($root in @("$env:ProgramFiles\Intel\PresentMon", "${env:ProgramFiles(x86)}\Intel\PresentMon")) {
    $f = Get-ChildItem -Path $root -Recurse -Filter "PresentMon*.exe" -ErrorAction SilentlyContinue |
      Where-Object { $_.Name -notmatch "Service|Capture|App" } | Select-Object -First 1
    if ($f) { return $f.FullName }
  }
  $cmd = Get-Command "PresentMon*.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($cmd) { return $cmd.Source }
  return $null
}

$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) {
  Write-Host "Restarting as administrator (PresentMon reads Windows' frame timing, which needs it)..." -ForegroundColor Yellow
  Start-Process powershell -Verb RunAs -ArgumentList "-ExecutionPolicy Bypass -File `"$PSCommandPath`" -Seconds $Seconds -Game `"$Game`" -Overlay `"$Overlay`" -HideKey `"$HideKey`""
  exit
}

$pm = Find-PresentMon
if (-not $pm) {
  Write-Host "PresentMon wasn't found. Download PresentMon-<version>-x64.exe from https://github.com/GameTechDev/PresentMon/releases," -ForegroundColor Yellow
  Write-Host "save it next to this file ($PSScriptRoot), and run this again." -ForegroundColor Yellow
  Read-Host "Press Enter to close"; exit 1
}
if (-not (Get-Process -Name $Game -ErrorAction SilentlyContinue)) {
  Write-Host "$Game isn't running. Start it (Borderless, frame rate capped), then run this again." -ForegroundColor Yellow
  Read-Host "Press Enter to close"; exit 1
}
if (-not (Get-Process -Name $Overlay -ErrorAction SilentlyContinue)) {
  Write-Host "$Overlay isn't running. Start it first, so recording A has the overlay showing." -ForegroundColor Yellow
}

$stamp = Get-Date -Format "yyyy-MM-dd-HHmm"
function Record($tag, $what) {
  $csv = Join-Path $PSScriptRoot "GSync-Check-$stamp-$tag.csv"
  Write-Host ""
  Write-Host "Recording $tag ($what) starts in 10 seconds. Go back to the game now and keep the view still." -ForegroundColor Cyan
  Start-Sleep -Seconds 10
  [console]::Beep(880, 250)
  & $pm --process_name "$Game.exe" --output_file $csv --timed $Seconds --terminate_after_timed --stop_existing_session --no_console_stats 2>&1 | Out-Null
  [console]::Beep(660, 200); Start-Sleep -Milliseconds 150; [console]::Beep(660, 200)
  Write-Host "Recording $tag done." -ForegroundColor Cyan
  return $csv
}

# Reads PresentMon 1.x or 2.x CSV: frame rate from the frame time column, and how many frames Windows presented
# straight from the game (independent flip, the mode G-Sync needs in a window) rather than blending them.
function Summarize($csv) {
  if (-not (Test-Path $csv)) { return $null }
  $rows = Import-Csv $csv | Where-Object { $_.Application -match [regex]::Escape($Game) }
  if (-not $rows) { return $null }
  $col = @("FrameTime", "MsBetweenPresents", "msBetweenPresents") | Where-Object { $rows[0].PSObject.Properties.Name -contains $_ } | Select-Object -First 1
  $times = $rows | ForEach-Object { [double]($_.$col) } | Where-Object { $_ -gt 0 }
  $fps = if ($times) { [math]::Round(1000 / (($times | Measure-Object -Average).Average), 1) } else { 0 }
  $modes = $rows | Group-Object PresentMode | Sort-Object Count -Descending
  $indep = ($rows | Where-Object { $_.PresentMode -match "Independent Flip" }).Count
  [pscustomobject]@{ Frames = $rows.Count; Fps = $fps; IndependentPct = [math]::Round(100 * $indep / $rows.Count, 1); Modes = (($modes | ForEach-Object { "$($_.Name) $([math]::Round(100 * $_.Count / $rows.Count))%" }) -join ", ") }
}

Write-Host "G-Sync check: $Overlay over $Game" -ForegroundColor Cyan
Write-Host "PresentMon: $pm"
$a = Record "A" "overlay SHOWING"
Write-Host ""
Write-Host "Now press $HideKey in the game to HIDE the overlay." -ForegroundColor Yellow
$b = Record "B" "overlay HIDDEN"
Write-Host ""
Write-Host "Press $HideKey again to show the overlay. Then answer here:" -ForegroundColor Yellow
$hzA = Read-Host "What did your MONITOR's counter show during A (overlay showing)? Hz"
$hzB = Read-Host "And during B (overlay hidden)? Hz"

$sa = Summarize $a; $sb = Summarize $b
if (-not $sa -or -not $sb) {
  Write-Host "PresentMon recorded no $Game frames. Is the game running and in front? Run this again." -ForegroundColor Red
  Read-Host "Press Enter to close"; exit 1
}
function Verdict($s, $hz) {
  $h = 0.0; [void][double]::TryParse(($hz -replace "[^0-9.]", ""), [ref]$h)
  $follows = ($h -gt 0) -and ([math]::Abs($h - $s.Fps) -le 3)
  $flip = $s.IndependentPct -ge 95
  [pscustomobject]@{ "Game fps" = $s.Fps; "Monitor Hz" = $h; "Monitor follows fps" = $(if ($follows) { "yes" } else { "no" }); "Independent flip" = "$($s.IndependentPct)%"; "Present modes" = $s.Modes; Result = $(if ($follows -and $flip) { "PASS" } elseif ($follows) { "PASS (counter)" } else { "FAIL" }) }
}
$table = @(
  (Verdict $sa $hzA | Select-Object @{ n = "Run"; e = { "A overlay showing" } }, *),
  (Verdict $sb $hzB | Select-Object @{ n = "Run"; e = { "B overlay hidden" } }, *)
)
$table | Format-Table -AutoSize -Wrap
Write-Host "PASS: the monitor's counter is within 3 Hz of the game's frame rate, and at least 95% of frames are independent flip."
Write-Host "If A fails and B passes, the overlay turns G-Sync off on this PC: keep it hidden while you play ($HideKey), and note"
Write-Host "your NVIDIA driver, Windows build and whether the Tobii app (or another overlay) was running."
$out = Join-Path $PSScriptRoot "GSync-Check-$stamp.txt"
$table | Format-Table -AutoSize -Wrap | Out-String -Width 200 | Set-Content $out
Write-Host "Saved to $out (and the two PresentMon CSV files beside it)."
Read-Host "Press Enter to close"
