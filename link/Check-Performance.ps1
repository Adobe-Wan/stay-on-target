<#
Stay On Target Link: performance check. Run it while you fly, with Star Citizen, OBS and Stay On Target Link open.

  Right-click this file > Run with PowerShell
  (or in PowerShell:  powershell -ExecutionPolicy Bypass -File .\Check-Performance.ps1 -Seconds 120)

It reads, every 2 seconds, how much CPU, memory and GPU each of these uses, then prints a table with PASS or FAIL:
  - StayOnTarget-Link.exe   the tray helper
  - obs-browser-page.exe    OBS's browser sources, which draw the overlay (all of them together)
  - StarCitizen.exe         for comparison only
It only reads Windows' own counters. It changes nothing and sends nothing anywhere. Results are also saved as
Performance-Check-<date>.csv next to this file.
#>
param([int]$Seconds = 120)
$ErrorActionPreference = "SilentlyContinue"
$cores = [Environment]::ProcessorCount
$names = @("StayOnTarget-Link", "obs-browser-page", "StarCitizen")
$samples = @{}; foreach ($n in $names) { $samples[$n] = New-Object System.Collections.ArrayList }

function Snapshot {
  $o = @{}
  foreach ($n in $names) {
    $ps = Get-Process -Name $n
    if ($ps) { $o[$n] = @{ cpu = ($ps | Measure-Object -Property TotalProcessorTime -Sum).Sum; ws = ($ps | Measure-Object WorkingSet64 -Sum).Sum; pids = @($ps.Id) } }
  }
  $o
}
function GpuPercent($pids) {
  if (-not $pids) { return $null }
  $c = Get-Counter "\GPU Engine(*)\Utilization Percentage" -ErrorAction SilentlyContinue
  if (-not $c) { return $null }
  $sum = 0
  foreach ($s in $c.CounterSamples) { foreach ($p in $pids) { if ($s.InstanceName -like "pid_$($p)_*") { $sum += $s.CookedValue } } }
  [math]::Round($sum, 2)
}

Write-Host "Stay On Target performance check: $Seconds seconds. Keep flying; switch ships or walk around if you like." -ForegroundColor Cyan
if (-not (Get-Process -Name "StayOnTarget-Link")) { Write-Host "StayOnTarget-Link.exe isn't running. Start it first, then run this again." -ForegroundColor Yellow }
$prev = Snapshot; $t0 = Get-Date; $tPrev = $t0
while (((Get-Date) - $t0).TotalSeconds -lt $Seconds) {
  Start-Sleep -Seconds 2
  $now = Snapshot; $t = Get-Date; $dt = ($t - $tPrev).TotalSeconds
  foreach ($n in $names) {
    if ($now[$n] -and $prev[$n]) {
      $cpu = (($now[$n].cpu - $prev[$n].cpu).TotalSeconds / $dt / $cores) * 100
      $gpu = GpuPercent $now[$n].pids
      [void]$samples[$n].Add([pscustomobject]@{ time = $t.ToString("HH:mm:ss"); process = $n; cpu = [math]::Round($cpu, 3); mem_mb = [math]::Round($now[$n].ws / 1MB, 1); gpu = $gpu })
    }
  }
  $prev = $now; $tPrev = $t
  Write-Progress -Activity "Measuring" -PercentComplete ([math]::Min(100, ((Get-Date) - $t0).TotalSeconds / $Seconds * 100))
}
Write-Progress -Activity "Measuring" -Completed

# Limits for the helper; the overlay's numbers are shown to compare a run with Ship Detection on and off.
$limits = @{ "StayOnTarget-Link" = @{ cpuAvg = 0.5; cpuMax = 2; mem = 30; gpu = 0.1 } }
$rows = foreach ($n in $names) {
  $s = $samples[$n]
  if ($s.Count -eq 0) { [pscustomobject]@{ Process = "$n.exe"; "CPU avg %" = "-"; "CPU max %" = "-"; "Memory MB" = "-"; "GPU avg %" = "-"; Result = "not running" }; continue }
  $cpuAvg = [math]::Round(($s | Measure-Object cpu -Average).Average, 2)
  $cpuMax = [math]::Round(($s | Measure-Object cpu -Maximum).Maximum, 2)
  $mem = [math]::Round(($s | Measure-Object mem_mb -Maximum).Maximum, 1)
  $g = $s | Where-Object { $_.gpu -ne $null }
  $gpu = if ($g) { [math]::Round(($g | Measure-Object gpu -Average).Average, 2) } else { "n/a" }
  $result = "for comparison"
  if ($limits[$n]) {
    $l = $limits[$n]
    $ok = ($cpuAvg -le $l.cpuAvg) -and ($cpuMax -le $l.cpuMax) -and ($mem -le $l.mem) -and (($gpu -eq "n/a") -or ($gpu -le $l.gpu))
    $result = if ($ok) { "PASS" } else { "FAIL" }
  }
  [pscustomobject]@{ Process = "$n.exe"; "CPU avg %" = $cpuAvg; "CPU max %" = $cpuMax; "Memory MB" = $mem; "GPU avg %" = $gpu; Result = $result }
}
$rows | Format-Table -AutoSize
Write-Host "Helper limits: CPU under 0.5% on average and 2% at most (of the whole PC), memory under 30 MB, GPU 0%." 
Write-Host "CPU % is of all $cores logical processors together, as Task Manager shows it."
$csv = Join-Path $PSScriptRoot ("Performance-Check-" + (Get-Date -Format "yyyy-MM-dd-HHmm") + ".csv")
($names | ForEach-Object { $samples[$_] }) | Export-Csv -NoTypeInformation -Path $csv
Write-Host "Saved every sample to $csv"
Write-Host "G-Sync: this script can't see it. Use NVIDIA Control Panel > Display > G-SYNC Indicator (steps in the test guide)." -ForegroundColor Cyan
Read-Host "Press Enter to close"
