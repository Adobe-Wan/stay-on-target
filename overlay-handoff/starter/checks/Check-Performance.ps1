<#
Performance check for an overlay. Run it while you play, with the game and the overlay open.

  Set your names once in the param line below: the game's and the overlay's process names, without .exe, and DATA_FOLDER
  from src/config.rs.

  Right-click this file > Run with PowerShell
  (or in PowerShell:  powershell -ExecutionPolicy Bypass -File .\Check-Performance.ps1 -Seconds 120)

Play for the first half with your hands off the sticks, then move both sticks in circles for the second half.
It reads, every 2 seconds, how much CPU, memory and GPU each of these uses, then prints a table with PASS or FAIL:
  - The overlay and its own WebView2 processes (msedgewebview2.exe started for it; WebView2 processes of
    other apps, such as Widgets or Teams, are left out), all together
  - The game, for comparison only
It only reads Windows' own counters. It changes nothing and sends nothing anywhere. Results are also saved as
Overlay-Performance-<date>.csv next to this file.
#>
param([int]$Seconds = 120, [string]$Game = "StarCitizen", [string]$Overlay = "Overlay-Starter", [string]$DataFolder = "OverlayStarter")
$ErrorActionPreference = "SilentlyContinue"
$cores = [Environment]::ProcessorCount
$samples = New-Object System.Collections.ArrayList

# The app's WebView2 processes carry its data folder on their command line.
function OverlayPids {
  $app = @(Get-Process -Name $Overlay | ForEach-Object Id)
  if (-not $app) { return @() }
  $web = Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Where-Object { $_.CommandLine -match [regex]::Escape("\$DataFolder\") } | ForEach-Object ProcessId
  @($app) + @($web)
}
function Snapshot($pids) {
  $ps = $pids | ForEach-Object { Get-Process -Id $_ } | Where-Object { $_ }
  if (-not $ps) { return $null }
  @{ cpu = ($ps | Measure-Object -Property TotalProcessorTime -Sum).Sum; ws = ($ps | Measure-Object WorkingSet64 -Sum).Sum; pids = @($ps.Id) }
}
function GpuPercent($pids) {
  $c = Get-Counter "\GPU Engine(*)\Utilization Percentage"
  if (-not $c) { return $null }
  $sum = 0
  foreach ($s in $c.CounterSamples) { foreach ($p in $pids) { if ($s.InstanceName -like "pid_$($p)_*") { $sum += $s.CookedValue } } }
  [math]::Round($sum, 2)
}
function GpuMemMB($pids) {
  $c = Get-Counter "\GPU Process Memory(*)\Dedicated Usage"
  if (-not $c) { return $null }
  $sum = 0
  foreach ($s in $c.CounterSamples) { foreach ($p in $pids) { if ($s.InstanceName -like "pid_$($p)_*") { $sum += $s.CookedValue } } }
  [math]::Round($sum / 1MB, 1)
}

Write-Host "$Overlay performance check: $Seconds seconds." -ForegroundColor Cyan
Write-Host "First half: hands off. Second half: move both sticks in circles." -ForegroundColor Cyan
$pids = OverlayPids
if (-not $pids) { Write-Host "$Overlay.exe isn't running. Start it first, then run this again." -ForegroundColor Yellow; Read-Host "Press Enter to close"; exit 1 }
$sc = @(Get-Process -Name $Game | ForEach-Object Id)
$prev = @{ o = Snapshot $pids; g = Snapshot $sc }; $t0 = Get-Date; $tPrev = $t0; $beeped = $false
while (((Get-Date) - $t0).TotalSeconds -lt $Seconds) {
  Start-Sleep -Seconds 2
  $el = ((Get-Date) - $t0).TotalSeconds
  $phase = if ($el -lt $Seconds / 2) { "rest" } else { "moving" }
  if ($phase -eq "moving" -and -not $beeped) { [console]::Beep(880, 250); $beeped = $true }
  $pids = OverlayPids
  $now = @{ o = Snapshot $pids; g = Snapshot $sc }; $t = Get-Date; $dt = ($t - $tPrev).TotalSeconds
  foreach ($k in @("o", "g")) {
    if ($now[$k] -and $prev[$k]) {
      $cpu = (($now[$k].cpu - $prev[$k].cpu).TotalSeconds / $dt / $cores) * 100
      [void]$samples.Add([pscustomobject]@{ time = $t.ToString("HH:mm:ss"); phase = $phase; process = $(if ($k -eq "o") { $Overlay } else { $Game }); cpu = [math]::Round($cpu, 3); mem_mb = [math]::Round($now[$k].ws / 1MB, 1); gpu = (GpuPercent $now[$k].pids); vram_mb = (GpuMemMB $now[$k].pids) })
    }
  }
  $prev = $now; $tPrev = $t
  Write-Progress -Activity "Measuring ($phase)" -PercentComplete ([math]::Min(100, $el / $Seconds * 100))
}
Write-Progress -Activity "Measuring" -Completed

# Budget: overlay under 2% CPU while inputs move and 0.3% at rest (of the whole PC), working
# set under 200 MB, video memory under 64 MB.
$rows = foreach ($p in @($Overlay, $Game)) {
  foreach ($ph in @("rest", "moving")) {
    $s = $samples | Where-Object { $_.process -eq $p -and $_.phase -eq $ph }
    if (-not $s) { continue }
    $cpu = [math]::Round(($s | Measure-Object cpu -Average).Average, 2)
    $mem = [math]::Round(($s | Measure-Object mem_mb -Maximum).Maximum, 1)
    $g = $s | Where-Object { $_.gpu -ne $null }; $gpu = if ($g) { [math]::Round(($g | Measure-Object gpu -Average).Average, 2) } else { "n/a" }
    $v = $s | Where-Object { $_.vram_mb -ne $null }; $vram = if ($v) { [math]::Round(($v | Measure-Object vram_mb -Maximum).Maximum, 1) } else { "n/a" }
    $result = "for comparison"
    if ($p -ne $Game) {
      $cpuMax = if ($ph -eq "rest") { 0.3 } else { 2 }
      $ok = ($cpu -le $cpuMax) -and ($mem -le 200) -and (($vram -eq "n/a") -or ($vram -le 64))
      $result = if ($ok) { "PASS" } else { "FAIL" }
    }
    [pscustomobject]@{ Process = $p; Phase = $ph; "CPU avg %" = $cpu; "Memory MB" = $mem; "GPU avg %" = $gpu; "Video memory MB" = $vram; Result = $result }
  }
}
$rows | Format-Table -AutoSize
Write-Host "Overlay budget: CPU under 0.3% at rest and 2% while moving (of the whole PC), memory under 200 MB, video memory under 64 MB."
Write-Host "CPU % is of all $cores logical processors together, as Task Manager shows it."
$csv = Join-Path $PSScriptRoot ("Overlay-Performance-" + (Get-Date -Format "yyyy-MM-dd-HHmm") + ".csv")
$samples | Export-Csv -NoTypeInformation -Path $csv
Write-Host "Saved every sample to $csv"
Read-Host "Press Enter to close"
