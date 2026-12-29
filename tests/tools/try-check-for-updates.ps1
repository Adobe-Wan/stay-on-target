# Runs tools/Check for Updates.cmd on Windows, from inside a folder it updates, against a stand-in for GitHub: a local
# web server with the zips of a real build. The Test Builds workflow runs it (job try-script) with Windows PowerShell 5.1.
#   -Zips  a folder with StayOnTarget.zip, StayOnTarget-Full.zip and StayOnTarget-InGame.zip
param([Parameter(Mandatory)][string]$Zips)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression.FileSystem
$Zips = (Resolve-Path $Zips).Path
$work = Join-Path ([IO.Path]::GetTempPath()) "try check & updates"   # a space and an &, as a pilot's folder can have
if (Test-Path $work) { Remove-Item $work -Recurse -Force }
$site = Join-Path $work "site"; $dirs = Join-Path $work "folders"
New-Item -ItemType Directory (Join-Path $site "releases"), $dirs | Out-Null
$port = 8766
$url = "http://127.0.0.1:$port"
function Check([bool]$ok, [string]$what) { if ($ok) { "ok    $what" } else { throw "FAILED: $what" } }
# Double-clicks the script in a folder and types an answer. What it said is in $script:said.
function Update([string]$dir, [string]$typed = "y") {
  $script:said = ($typed | & (Join-Path $dir "Check for Updates.cmd") | Out-String); $code = $LASTEXITCODE
  $script:said | Out-Host
  $code
}
function Set-Version([string]$dir, [string]$version) {
  $page = Join-Path $dir "StayOnTarget.html"
  [IO.File]::WriteAllText($page, ([IO.File]::ReadAllText($page) -replace 'const JOI_VERSION = "[^"]+"', "const JOI_VERSION = `"$version`""))
}
function Publish([string]$tag, [string]$breakDigest = "") {
  $assets = foreach ($zip in "StayOnTarget.zip", "StayOnTarget-Full.zip", "StayOnTarget-InGame.zip") {
    $file = Join-Path $site $zip; $hash = (Get-FileHash $file -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($zip -eq $breakDigest) { $hash = "0" * 64 }
    @{ name = $zip; size = (Get-Item $file).Length; browser_download_url = "$url/$zip"; digest = "sha256:$hash" }
  }
  $body = "Words.`n`n**A new thing.** It does this.`n- **Another one.** And that.`n**Start here:** not news"
  [IO.File]::WriteAllText((Join-Path $site "releases\latest"), (ConvertTo-Json -InputObject @{ tag_name = $tag; body = $body; assets = @($assets) } -Depth 6))
}

$env:SOT_API = $url; $env:SOT_NO_PAUSE = "1"
$server = Start-Process python -ArgumentList "-m", "http.server", $port, "--bind", "127.0.0.1", "--directory", "`"$site`"" -PassThru -WindowStyle Hidden
$apps = @()
try {
  # The release is the build's own zips without their TEST-BUILD.txt; the pilot's folders are the same files, dated back.
  foreach ($zip in "StayOnTarget.zip", "StayOnTarget-Full.zip", "StayOnTarget-InGame.zip") {
    $dir = Join-Path $dirs ($zip -replace "\.zip$", "")
    [IO.Compression.ZipFile]::ExtractToDirectory((Join-Path $Zips $zip), $dir)
    Get-ChildItem $dir -Recurse -Filter "TEST-BUILD.txt" | Remove-Item
    [IO.Compression.ZipFile]::CreateFromDirectory($dir, (Join-Path $site $zip))
  }
  for ($i = 0; $i -lt 40; $i++) { try { Invoke-WebRequest $url -UseBasicParsing | Out-Null; break } catch { Start-Sleep -Milliseconds 500 } }
  $lite = Join-Path $dirs "StayOnTarget\Stay On Target"; $full = Join-Path $dirs "StayOnTarget-Full\Stay On Target"; $inGame = Join-Path $dirs "StayOnTarget-InGame\Stay On Target In-Game"
  $now = [regex]::Match([IO.File]::ReadAllText((Join-Path $lite "StayOnTarget.html")), 'const JOI_VERSION = "([^"]+)"').Groups[1].Value
  $html = Join-Path $lite "StayOnTarget.html"; $new = (Get-FileHash $html).Hash

  Check ((Update $lite) -eq 1) "no answer from GitHub: says so and stops"
  Publish "v$now"
  Check ((Update $lite) -eq 0 -and $said -match "You have the newest version") "the same version: nothing to do"
  Set-Version $lite "99.0.0"
  Check ((Update $lite) -eq 0 -and $said -match "You have the newest version") "a newer version than the release is never put back"

  Set-Version $lite "1.0.0"
  Check ((Update $lite "") -eq 1 -and $said -match "Nothing was changed") "just Enter changes nothing"
  Check ($said -match "- A new thing\." -and $said -match "- Another one\." -and $said -notmatch "Start here") "it lists what is new"
  Check (-not (Test-Path (Join-Path $lite "docs\Previous Version"))) "and wrote nothing"

  # Lite, with files of the pilot's own, and an older copy of this script, which replaces itself while it runs.
  Set-Content (Join-Path $lite "profile.js") "mine"
  Set-Content (Join-Path $lite "Background Images for Edit Mode\My Cockpit.jpg") "mine"
  $self = Join-Path $lite "Check for Updates.cmd"; $selfNew = (Get-FileHash $self).Hash
  [IO.File]::WriteAllText($self, ([IO.File]::ReadAllText($self) -replace "@echo off\r\n", "@echo off`r`nrem An older copy, of another length.`r`n"))
  Check ((Update $lite) -eq 0) "updates Lite"
  Check ((Get-FileHash $html).Hash -eq $new) "the page is the release's"
  Check ((Get-FileHash $self).Hash -eq $selfNew) "the script replaced itself"
  Check ((Get-Content (Join-Path $lite "profile.js")) -eq "mine" -and (Get-Content (Join-Path $lite "Background Images for Edit Mode\My Cockpit.jpg")) -eq "mine") "the pilot's own files stay"
  Check (-not (Test-Path (Join-Path $lite "Background Images for Edit Mode\Ships"))) "Lite stays Lite"
  Check ([IO.File]::ReadAllText((Join-Path $lite "docs\Previous Version\StayOnTarget.html")) -match 'JOI_VERSION = "1\.0\.0"') "the old page is kept"
  Check (@(Get-ChildItem (Join-Path $lite "docs\Previous Version") -Recurse -File).Count -eq 2) "and only files that changed are"
  Check ($said -match "Refresh cache of current page") "it says what to do in OBS"

  Set-Version $full "1.0.0"
  Check ((Update $full) -eq 0 -and $said -match "\(Full\)") "a Full folder gets Full"

  # In-Game while it runs.
  $exe = Join-Path $inGame "StayOnTarget-InGame.exe"; $real = (Get-FileHash $exe).Hash
  Set-Version $inGame "1.0.0"
  Copy-Item (Join-Path $env:SystemRoot "System32\PING.EXE") $exe -Force
  $old = Start-Process $exe -ArgumentList "-n", "300", "127.0.0.1" -PassThru -WindowStyle Hidden; $apps += $old
  Check ((Update $inGame) -eq 0) "updates In-Game while it is running"
  Check ($old.HasExited -and (Get-FileHash $exe).Hash -eq $real) "the running app was closed and replaced"
  Start-Sleep -Seconds 2
  $again = @(Get-Process StayOnTarget-InGame -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }); $apps += $again
  Check ($again.Count -eq 1) "and opened again"
  $again | Stop-Process -Force; $again | Wait-Process -Timeout 10

  # A file Windows won't replace: everything goes back.
  Set-Version $lite "1.0.0"; $was = (Get-FileHash $html).Hash
  Set-Content (Join-Path $lite "docs\Guide.html") "old"
  $lock = [IO.File]::Open($html, "Open", "Read", "Read")
  try { Check ((Update $lite) -eq 1 -and $said -match "everything was put back") "a file in use: says so and stops" } finally { $lock.Close() }
  Check ((Get-FileHash $html).Hash -eq $was -and (Get-Content (Join-Path $lite "docs\Guide.html")) -eq "old") "and the folder is as it was"

  Publish "v$now" "StayOnTarget.zip"
  Check ((Update $lite) -eq 1 -and (Get-FileHash $html).Hash -eq $was) "a download that doesn't match its checksum is refused"
  Set-Content (Join-Path $lite "TEST-BUILD.txt") "Build: main"
  Check ((Update $lite) -eq 1 -and $said -match "test build") "a test build is left alone"
  Check (-not (Get-ChildItem ([IO.Path]::GetTempPath()) -Filter "sot-update-*")) "no temporary files are left behind"
  "All good."
} finally {
  Stop-Process $server -Force
  foreach ($a in $apps) { if (-not $a.HasExited) { $a | Stop-Process -Force -ErrorAction SilentlyContinue } }
}
exit 0   # the last run above failed on purpose, and its exit code would count as this script's
