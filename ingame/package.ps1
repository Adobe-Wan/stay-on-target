# Builds StayOnTarget-InGame.zip: the exe, the overlay page, its read-me, the two check scripts and the licences it must
# carry. A build with the MSVC toolchain links Microsoft's WebView2 loader into the exe; a MinGW build needs
# WebView2Loader.dll beside it (-Loader).
param([string]$Exe, [string]$Out = "dist", [string]$Loader = "")
$ErrorActionPreference = "Stop"
$dir = Join-Path $Out "Stay On Target In-Game"
New-Item -ItemType Directory -Force $dir | Out-Null
Copy-Item $Exe (Join-Path $dir "StayOnTarget-InGame.exe")
if ($Loader) { Copy-Item $Loader (Join-Path $dir "WebView2Loader.dll") }
Copy-Item StayOnTarget.html, ingame/README.txt, ingame/Check-GSync.ps1, ingame/Check-Performance.ps1, ingame/THIRD-PARTY-NOTICES.txt $dir
Copy-Item link/LICENSE-STAR-CITIZEN-DEVELOPER-TERMS.txt $dir
Copy-Item LICENSE (Join-Path $dir "LICENSE-STAY-ON-TARGET.txt")
New-Item -ItemType Directory -Force (Join-Path $dir "fonts") | Out-Null
Copy-Item fonts/OFL-*.txt (Join-Path $dir "fonts")   # licenses of the fonts inside StayOnTarget.html
Compress-Archive -Path $dir -DestinationPath (Join-Path $Out "StayOnTarget-InGame.zip") -Force
Get-FileHash (Join-Path $Out "StayOnTarget-InGame.zip") -Algorithm SHA256 | Format-List
