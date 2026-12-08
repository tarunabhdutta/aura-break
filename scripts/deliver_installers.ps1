# Puts every installer where it can be found: one clearly named folder in the project root.
#   .\scripts\deliver_installers.ps1 -Version 1.4.0
# Build output stays in dist\, which a front-end build empties. This folder is never emptied.
param([string]$Version = "1.4.0")

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root "dist"
$out  = Join-Path $root "INSTALL AURA BREAK - one-click installers"
New-Item -ItemType Directory -Force -Path $out | Out-Null

function Put($from, $name) {
    if (Test-Path $from) {
        Copy-Item $from (Join-Path $out $name) -Force
        Write-Host "  $name"
        return $true
    }
    return $false
}

$win   = "1 - WINDOWS - ONE-CLICK INSTALLER - double-click this - AURA BREAK v$Version.exe"
$phone = "2 - ANDROID PHONE - INSTALL THIS APK - AURA BREAK v$Version.apk"
$zip   = "3 - WINDOWS - PORTABLE, no install, unzip and run - AURA BREAK v$Version.zip"

# A numbered file is replaced ONLY when its replacement exists. Nothing is deleted first (6 Nov 2026: a build of
# just the Windows installer used to wipe the phone APK and the portable zip from this folder).
function Replace-Numbered($prefix, $from, $name) {
    if (-not (Test-Path $from)) { Write-Host "  (no new $prefix file; the existing one is kept)"; return }
    Get-ChildItem $out -File -ErrorAction SilentlyContinue | Where-Object { $_.Name.StartsWith($prefix) } | Remove-Item -Force
    $null = Put $from $name
}
Replace-Numbered "1 - " (Join-Path $dist "AuraBreak_OneClick_Installer_v$Version.exe") $win
Replace-Numbered "3 - " (Join-Path $dist "AuraBreak_Portable_v$Version.zip") $zip
$apk = Join-Path $root "mobile/release\AuraBreak_v$Version.apk"
if (-not (Test-Path $apk)) {
    # no APK was built for this version: deliver the newest one that exists, under its own version number
    $latest = Get-ChildItem (Join-Path $root "mobile/release") -Filter "AuraBreak_v*.apk" -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1
    if ($latest) { $apk = $latest.FullName; $phone = "2 - ANDROID PHONE - INSTALL THIS APK - AURA BREAK " + ($latest.BaseName -replace '^AuraBreak_', '') + ".apk" }
}
Replace-Numbered "2 - " $apk $phone

$sums = @()
foreach ($f in Get-ChildItem $out -File | Where-Object { $_.Name -match '^[123] - ' }) {
    $sums += "{0}  {1}" -f (Get-FileHash $f.FullName -Algorithm SHA256).Hash, $f.Name
}
$sums | Set-Content (Join-Path $out "checksums.txt") -Encoding ascii
$help = @"
AURA BREAK $Version - how to install

WINDOWS PC: ONE CLICK
 1. Double-click the file that starts with "1 - WINDOWS - ONE-CLICK INSTALLER".
 2. If Windows shows a blue box saying "Windows protected your PC", click "More info", then "Run anyway".
    It appears because the installer is not code-signed yet.
 3. Wait about 20 seconds. AURA BREAK opens by itself, and a shortcut is added to your desktop.
    From then on it starts by itself whenever Windows starts, quietly in the tray (switch this off in Settings, Schedule).
 No questions are asked, and it works with no internet. Data from an earlier version is kept.
 To remove it: Windows Settings, Apps, AURA BREAK, Uninstall. Your data stays in %APPDATA%\AuraBreak.

ANDROID PHONE: THE APK
 1. Copy the file that starts with "2 - ANDROID PHONE" to your phone (USB cable, Google Drive, or email it to yourself).
 2. On the phone, open the file. If Android says installs from this source are blocked, tap Settings,
    switch on "Allow from this source", go back, and tap Install.
 3. If Google Play Protect says the developer is unknown, tap More details, then Install anyway.
 4. Open AURA BREAK and answer the seven cards. Allow notifications when it asks, so a reminder can arrive
    with the app closed. On some phones a reminder can arrive a few minutes late, because Android saves battery.
 To update: install the newer APK over the old one. Your lanterns and settings stay.
 The phone version has the valley, all 22 voiced sessions, the music, lanterns and levels, and reminders.
 It cannot sense typing, so it reminds you on a timer instead.

WINDOWS PC: PORTABLE, NO INSTALL
 Unzip the file that starts with "3 - WINDOWS - PORTABLE" anywhere, and double-click "Start AURA BREAK.bat".
 Its data stays in the folder's data subfolder.

checksums.txt lists the SHA-256 of each file, to prove a copy is intact.
"@
$help | Set-Content (Join-Path $out "START HERE - how to install.txt") -Encoding utf8
Write-Host "Delivered to: $out"
