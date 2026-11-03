# ============================================================================
#  AURA BREAK - Portable Build  (NO INSTALL needed)
#
#  Produces a self-contained folder + zip you can drop on a USB / SSD and run
#  by double-clicking aura-break.exe. No installer, no admin, no registry,
#  no internet. All data stays inside the folder (data\).
#
#  It bundles a FIXED-VERSION WebView2 runtime inside the folder, so the
#  portable build also works on machines that don't have WebView2 - making
#  it truly dependency-free.
#
#  Usage (after .\build_installer.ps1 has compiled the app at least once,
#  or run the cargo/pnpm build steps yourself):
#      .\make_portable.ps1
#      .\make_portable.ps1 -Version 1.2.0
# ============================================================================
[CmdletBinding()]
param([string]$Version = "1.2.0")
$ErrorActionPreference = "Stop"
$root = $PSScriptRoot

Write-Host "=== AURA BREAK portable build v$Version ===" -ForegroundColor Cyan

$exe = Join-Path $root "src-tauri\target\x86_64-pc-windows-msvc\release\aura-break.exe"
if (-not (Test-Path $exe)) {
    throw "aura-break.exe not built yet. Run the cargo/pnpm build first (see build_installer.ps1)."
}

$portable = Join-Path $root "dist\AuraBreak_Portable_v$Version"
if (Test-Path $portable) { Remove-Item $portable -Recurse -Force }
New-Item -ItemType Directory -Path $portable | Out-Null

# ---- app binary + assets ---------------------------------------------------
Copy-Item $exe                                     (Join-Path $portable "aura-break.exe")
Copy-Item (Join-Path $root "src-tauri\assets")     (Join-Path $portable "assets") -Recurse
Copy-Item (Join-Path $root "src-tauri\migrations") (Join-Path $portable "migrations") -Recurse
$loader = Join-Path $root "src-tauri\target\x86_64-pc-windows-msvc\release\WebView2Loader.dll"
if (Test-Path $loader) { Copy-Item $loader (Join-Path $portable "WebView2Loader.dll") }

# ---- fixed-version WebView2 runtime (truly dependency-free) ----------------
$wv2 = Join-Path $root "installer\redist\webview2-fixed"
if (Test-Path $wv2) {
    Copy-Item $wv2 (Join-Path $portable "webview2") -Recurse
    Write-Host "Bundled fixed-version WebView2 runtime."
} else {
    Write-Host "NOTE: fixed-version WebView2 not found - portable build will rely" -ForegroundColor DarkYellow
    Write-Host "      on the OS WebView2 (present on Win11 / updated Win10)."       -ForegroundColor DarkYellow
    Write-Host "      To bundle one, see installer\PREREQUISITES.txt."              -ForegroundColor DarkYellow
}

# ---- portable data folder + marker -----------------------------------------
New-Item -ItemType Directory -Path (Join-Path $portable "data") | Out-Null
"portable" | Out-File (Join-Path $portable "portable.flag") -Encoding ascii

# ---- a friendly launcher that pins data to this folder ---------------------
$launcher = @'
@echo off
rem AURA BREAK portable launcher - keeps all data inside this folder.
set "AURABREAK_PORTABLE_DATA=%~dp0data"
start "" "%~dp0aura-break.exe"
'@
$launcher | Out-File (Join-Path $portable "Start AURA BREAK.bat") -Encoding ascii

# ---- zip it ----------------------------------------------------------------
$zip = Join-Path $root "dist\AuraBreak_Portable_v$Version.zip"
if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path "$portable\*" -DestinationPath $zip
$hash = (Get-FileHash $zip -Algorithm SHA256).Hash
$hash | Out-File "$zip.sha256" -Encoding ascii

Write-Host ""
Write-Host "=== PORTABLE BUILD COMPLETE ===" -ForegroundColor Green
Write-Host "Folder : $portable"
Write-Host "Zip    : $zip"
Write-Host "SHA-256: $hash"
Write-Host "Copy the folder to any USB/SSD and double-click 'Start AURA BREAK.bat'."

& (Join-Path $PSScriptRoot "scripts\deliver_installers.ps1") -Version $Version
