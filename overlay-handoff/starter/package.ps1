# Builds dist\<Name>.zip: the exe, its web folder, the two check scripts and the licences.
#   .\package.ps1 -Exe target\release\Overlay-Starter.exe -Name "Overlay Starter"
# A build with the MSVC toolchain links Microsoft's WebView2 loader into the exe; a MinGW build needs WebView2Loader.dll
# beside it (-Loader). A build with the telemetry feature must carry RSI's licence (-Telemetry).
param([Parameter(Mandatory)][string]$Exe, [string]$Name = "Overlay Starter", [string]$Loader = "", [switch]$Telemetry)
$ErrorActionPreference = "Stop"
$dir = Join-Path "dist" $Name
New-Item -ItemType Directory -Force $dir | Out-Null
Copy-Item $Exe $dir
if ($Loader) { Copy-Item $Loader $dir }
Copy-Item web $dir -Recurse -Force
Copy-Item checks/Check-GSync.ps1, checks/Check-Performance.ps1, LICENSE $dir
if (Test-Path THIRD-PARTY-NOTICES.txt) { Copy-Item THIRD-PARTY-NOTICES.txt $dir }
else { Write-Warning "No THIRD-PARTY-NOTICES.txt. Make one before you publish: see docs/BEFORE-YOU-SHIP.md in the handoff kit." }
if ($Telemetry) { Copy-Item telemetry/LICENSE-STAR-CITIZEN-DEVELOPER-TERMS.txt $dir }
$zip = Join-Path "dist" "$($Name -replace ' ', '-').zip"
Compress-Archive -Path $dir -DestinationPath $zip -Force
Get-FileHash $zip -Algorithm SHA256 | Format-List
