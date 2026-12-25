# Runs tools/Get-Test-Build.cmd on Windows against a stand-in for GitHub: a local web server with the zips of a real build.
# The Test Builds workflow runs it (job try-script) with Windows PowerShell 5.1, the version every Windows 11 PC has.
#   -Zips  a folder with StayOnTarget-Full.zip and StayOnTarget-InGame.zip, each holding a TEST-BUILD.txt
param([Parameter(Mandatory)][string]$Zips)
$ErrorActionPreference = "Stop"
$cmd = Join-Path $PSScriptRoot "..\..\tools\Get-Test-Build.cmd"
$work = Join-Path ([IO.Path]::GetTempPath()) "try get-test-build"   # with a space, like the real folder
if (Test-Path $work) { Remove-Item $work -Recurse -Force }
$site = Join-Path $work "site"; $dir = Join-Path $work "Stay On Target Test"
New-Item -ItemType Directory (Join-Path $site "releases\tags") | Out-Null
$port = 8765
$url = "http://127.0.0.1:$port"
function Check([bool]$ok, [string]$what) { if ($ok) { "ok    $what" } else { throw "FAILED: $what" } }
function Save($value, [string]$path) { [IO.File]::WriteAllText((Join-Path $site $path), (ConvertTo-Json -InputObject $value -Depth 6)) }
function Get-Build([string]$pick, [string]$typed = "") {
  # Out-Host, so the function returns only the exit code.
  if ($pick) { & $cmd $pick | Out-Host } else { $typed | & $cmd | Out-Host }
  $LASTEXITCODE
}
function Publish([string[]]$prefixes, [string]$breakDigest = "") {
  $assets = foreach ($prefix in $prefixes) { foreach ($zip in "StayOnTarget-Full.zip", "StayOnTarget-InGame.zip") {
    $name = "$prefix-$zip"; Copy-Item (Join-Path $Zips $zip) (Join-Path $site $name) -Force
    $hash = (Get-FileHash (Join-Path $site $name) -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($prefix -eq $breakDigest) { $hash = "0" * 64 }
    @{ name = $name; browser_download_url = "$url/$name"; digest = "sha256:$hash"; updated_at = "2026-12-23T18:00:00Z" }
  } }
  Save @{ assets = @($assets) } "releases\tags\test-builds"
}

$env:SOT_API = $url; $env:SOT_TEST_DIR = $dir; $env:SOT_NO_PAUSE = "1"
$server = Start-Process python -ArgumentList "-m", "http.server", $port, "--bind", "127.0.0.1", "--directory", "`"$site`"" -PassThru -WindowStyle Hidden
try {
  for ($i = 0; $i -lt 40; $i++) { try { Invoke-WebRequest $url -UseBasicParsing | Out-Null; break } catch { Start-Sleep -Milliseconds 500 } }
  $exe = Join-Path $dir "Stay On Target In-Game\StayOnTarget-InGame.exe"
  $html = Join-Path $dir "Stay On Target\StayOnTarget.html"
  $note = Join-Path $dir "Stay On Target\TEST-BUILD.txt"

  Check ((Get-Build "main") -eq 1) "no Test Builds page yet: says so and stops"

  Save @(@{ number = 25; title = "A change to try"; head = @{ sha = "abc" } }) "pulls"
  Publish "main", "PR-25", "PR-9"
  Check ((Get-Build "404") -eq 1) "a number with no build: says so and stops"
  Check ((Get-Build "9") -eq 1) "a pull request that was closed is not offered"
  Check (-not (Test-Path $dir)) "nothing was written by any of those"

  Check ((Get-Build "PR 25") -eq 0) "gets PR 25 into a new folder"
  Check ((Test-Path $exe) -and (Test-Path $html) -and (Test-Path $note)) "OBS and In-Game are both unzipped"
  Check (Test-Path (Join-Path $dir "Stay On Target\StayOnTarget-Link.exe")) "Link is beside the overlay"
  Check ((Test-Path (Join-Path $dir "Stay On Target\docs\Guide.html")) -and (Test-Path (Join-Path $dir "Stay On Target In-Game\docs\Guide.html"))) "both have the guide"

  # A second time, over a folder in use: a running app, a profile.js and an edited file.
  Set-Content (Join-Path $dir "Stay On Target\profile.js") "mine"
  Set-Content $html "old"
  $real = (Get-FileHash $exe).Hash
  Copy-Item (Join-Path $env:SystemRoot "System32\PING.EXE") $exe -Force
  $old = Start-Process $exe -ArgumentList "-n", "300", "127.0.0.1" -PassThru -WindowStyle Hidden
  Check ((Get-Build "main") -eq 0) "gets main over it while the app is running"
  Check ($old.HasExited) "the running app was closed"
  Check ((Get-FileHash $exe).Hash -eq $real) "the app was replaced"
  Check ((Get-Item $html).Length -gt 100000) "the page was replaced"
  Check ((Get-Content (Join-Path $dir "Stay On Target\profile.js")) -eq "mine") "profile.js was kept"
  Get-Process StayOnTarget-InGame -ErrorAction SilentlyContinue | Stop-Process -Force
  Start-Sleep -Seconds 2

  # Double-clicked: no build named, answers typed (Enter for the build it offers, Enter to finish).
  Set-Content $html "old"
  Check ((Get-Build "" "`r`n") -eq 0) "double-click and Enter gets a build"
  Check ((Get-Item $html).Length -gt 100000) "the page was replaced again"

  Publish @("main") "main"
  Set-Content $html "old"
  Check ((Get-Build "main") -eq 1) "a download that doesn't match its checksum is refused"
  Check ((Get-Content $html) -eq "old") "and the folder is left as it was"
  Check (-not (Get-ChildItem ([IO.Path]::GetTempPath()) -Filter "sot-test-build-*")) "no temporary files are left behind"
  "All good."
} finally {
  Stop-Process $server -Force
  Get-Process StayOnTarget-InGame -ErrorAction SilentlyContinue | Stop-Process -Force
}
exit 0   # the last run above failed on purpose, and its exit code would count as this script's
