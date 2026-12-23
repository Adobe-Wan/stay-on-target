# Lays out the Stay On Target Link folder (the exe, its read-me, the performance check and the licenses it must carry) and
# zips it. The Release workflow puts the folder inside both OBS downloads (.github/package-obs.sh); the zip is only for
# test builds (link.yml) and is not a release download.
param([string]$Exe, [string]$Out = "dist")
$ErrorActionPreference = "Stop"
$dir = Join-Path $Out "Stay On Target Link"
New-Item -ItemType Directory -Force $dir | Out-Null
Copy-Item $Exe (Join-Path $dir "StayOnTarget-Link.exe")
Copy-Item link/README.txt, link/Check-Performance.ps1, link/LICENSE-STAR-CITIZEN-DEVELOPER-TERMS.txt, link/THIRD-PARTY-NOTICES.txt $dir
Copy-Item LICENSE (Join-Path $dir "LICENSE-STAY-ON-TARGET.txt")
Compress-Archive -Path $dir -DestinationPath (Join-Path $Out "StayOnTarget-Link.zip") -Force
Get-FileHash (Join-Path $Out "StayOnTarget-Link.zip") -Algorithm SHA256 | Format-List
