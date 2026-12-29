# Builds StayOnTarget-InGame.zip: the exe, the overlay page and its read-me on top, and in docs the guide as one page
# (.github/make-guide.js, which needs Node), the two check scripts and the licenses it must carry. A build with the
# MSVC toolchain links Microsoft's WebView2 loader into the exe; a MinGW build needs WebView2Loader.dll beside it (-Loader).
param([string]$Exe, [string]$Out = "dist", [string]$Loader = "")
$ErrorActionPreference = "Stop"
$dir = Join-Path $Out "Stay On Target In-Game"
New-Item -ItemType Directory -Force $dir | Out-Null
Copy-Item $Exe (Join-Path $dir "StayOnTarget-InGame.exe")
if ($Loader) { Copy-Item $Loader (Join-Path $dir "WebView2Loader.dll") }
Copy-Item StayOnTarget.html, ingame/README.txt $dir   # the app opens both from its own folder
Copy-Item "tools/Check for Updates.cmd" $dir
$docs = Join-Path $dir "docs"; $licenses = Join-Path $docs "licenses"
New-Item -ItemType Directory -Force $licenses | Out-Null
node .github/make-guide.js ingame (Join-Path $docs "Guide.html")
if ($LASTEXITCODE -ne 0) { throw "Guide.html was not made: see the message above (this needs Node.js)" }
Copy-Item ingame/Check-GSync.ps1, ingame/Check-Performance.ps1 $docs
Copy-Item ingame/THIRD-PARTY-NOTICES.txt, link/LICENSE-STAR-CITIZEN-DEVELOPER-TERMS.txt $licenses
Copy-Item LICENSE (Join-Path $licenses "LICENSE-STAY-ON-TARGET.txt")
Copy-Item fonts/OFL-*.txt $licenses   # licenses of the fonts inside StayOnTarget.html
Compress-Archive -Path $dir -DestinationPath (Join-Path $Out "StayOnTarget-InGame.zip") -Force
Get-FileHash (Join-Path $Out "StayOnTarget-InGame.zip") -Algorithm SHA256 | Format-List
