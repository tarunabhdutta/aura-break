# ============================================================================
#  AURA BREAK - reproducible one-click offline installer build.
#  From a clean checkout this produces:
#     dist\AuraBreak_Setup_v<VERSION>_offline.exe   (single, self-contained)
#  plus its SHA-256. Run from the repo root:  .\build_installer.ps1
# ============================================================================
[CmdletBinding()]
param(
    [string]$Version = "1.2.0",
    [switch]$SkipSign,
    [switch]$Advanced,   # also build the wizard installer with options (portable, restore, clean reinstall)
    [string]$CertPath     = $env:AURABREAK_CERT_PATH,      # [CERT_PATH]
    [string]$CertPassword = $env:AURABREAK_CERT_PASSWORD,  # [CERT_PASSWORD]
    [string]$TimestampUrl = "http://timestamp.digicert.com" # [TIMESTAMP_URL]
)

$ErrorActionPreference = "Continue"   # native tools print progress on stderr; each step checks its exit code
$root      = $PSScriptRoot
$installer = Join-Path $root "installer"
$staging   = Join-Path $root "installer\stage"
$dist      = Join-Path $root "dist"
$redist    = Join-Path $installer "redist"

Write-Host "=== AURA BREAK installer build v$Version ===" -ForegroundColor Cyan

# ---- 0. Prerequisite check -------------------------------------------------
function Require($cmd, $hint) {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
        throw "Missing prerequisite '$cmd'. $hint"
    }
}
Require "node"      "Install Node.js 20+ from nodejs.org."
Require "pnpm"      "Run: npm install -g pnpm"
Require "cargo"     "Install Rust via rustup (rustup-init.exe, x86_64-pc-windows-msvc)."
Require "makensis"  "Install NSIS 3.x and add it to PATH."

# Embedded redists are not in the repository. Fetch them once: .\scripts\fetch_redist.ps1
$needRedist = @(
    "MicrosoftEdgeWebView2RuntimeInstallerX64.exe",  # Evergreen STANDALONE installer
    "VC_redist.x64.exe"
)
foreach ($f in $needRedist) {
    if (-not (Test-Path (Join-Path $redist $f))) {
        throw "Missing embedded redist: installer\redist\$f - run .\scripts\fetch_redist.ps1 (about 240 MB, once). See installer\PREREQUISITES.txt"
    }
}

# ---- 1. Frontend build -----------------------------------------------------
Write-Host "[1/6] Building React frontend..." -ForegroundColor Yellow
Push-Location $root
pnpm install --frozen-lockfile
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "pnpm install failed" }
pnpm build
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "front-end build failed" }
Pop-Location

# ---- 2. Rust core (release, x64) ------------------------------------------
Write-Host "[2/6] Compiling Rust core (release)..." -ForegroundColor Yellow
Push-Location (Join-Path $root "src-tauri")
# custom-protocol makes the app load its bundled front end, not the dev server
cargo build --release --target x86_64-pc-windows-msvc --features tauri/custom-protocol
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "cargo build failed" }
Pop-Location

# ---- 3. Stage payload ------------------------------------------------------
Write-Host "[3/6] Staging installer payload..." -ForegroundColor Yellow
if (Test-Path $staging) { Remove-Item $staging -Recurse -Force }
New-Item -ItemType Directory -Path $staging | Out-Null

$exe = Join-Path $root "src-tauri\target\x86_64-pc-windows-msvc\release\aura-break.exe"
Copy-Item $exe                                  (Join-Path $staging "aura-break.exe")
Copy-Item (Join-Path $root "src-tauri\assets")     (Join-Path $staging "assets") -Recurse
Copy-Item (Join-Path $root "src-tauri\migrations") (Join-Path $staging "migrations") -Recurse
Copy-Item (Join-Path $installer "license.txt")     (Join-Path $staging "license.txt")
Copy-Item (Join-Path $installer "aura-break.nsi")  (Join-Path $staging "aura-break.nsi")
Copy-Item (Join-Path $installer "aura-break-oneclick.nsi") (Join-Path $staging "aura-break-oneclick.nsi")
Copy-Item $redist                               (Join-Path $staging "redist") -Recurse
# WebView2Loader.dll ships beside the exe (Tauri build emits it).
$loader = Join-Path $root "src-tauri\target\x86_64-pc-windows-msvc\release\WebView2Loader.dll"
if (Test-Path $loader) { Copy-Item $loader (Join-Path $staging "WebView2Loader.dll") }

# ---- 4. SHA-256 integrity manifest ----------------------------------------
Write-Host "[4/6] Generating SHA-256 asset manifest..." -ForegroundColor Yellow
& (Join-Path $root "scripts\generate_manifest.ps1") -Root (Join-Path $staging "assets") `
    -Output (Join-Path $staging "manifest.sha256")

# ---- 5. NSIS compile -------------------------------------------------------
Write-Host "[5/6] Compiling NSIS installer..." -ForegroundColor Yellow
if (-not (Test-Path $dist)) { New-Item -ItemType Directory -Path $dist | Out-Null }
$buildDate = (Get-Date -Format "yyyy-MM-dd")
$gitSha    = "local"
try {
    $eap = $ErrorActionPreference; $ErrorActionPreference = "SilentlyContinue"
    $sha = & git rev-parse --short HEAD 2>$null
    $ErrorActionPreference = $eap
    if ($LASTEXITCODE -eq 0 -and $sha) { $gitSha = "$sha".Trim() }
} catch { $gitSha = "local" }

$iconFile = Join-Path $root "src-tauri\icons\icon.ico"
Push-Location $staging
# The one-click installer is the main one: double-click, no questions.
makensis "/DVERSION=$Version" "/DBUILD_DATE=$buildDate" "/DGIT_SHA=$gitSha" `
         "/DOUTDIR=$dist" "/DICONFILE=$iconFile" (Join-Path $staging "aura-break-oneclick.nsi")
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "makensis failed (one-click)" }
if ($Advanced) {
    makensis "/DVERSION=$Version" "/DBUILD_DATE=$buildDate" "/DGIT_SHA=$gitSha" `
             "/DOUTDIR=$dist" "/DICONFILE=$iconFile" (Join-Path $staging "aura-break.nsi")
    if ($LASTEXITCODE -ne 0) { Pop-Location; throw "makensis failed (advanced)" }
}
Pop-Location

$output = Join-Path $dist "AuraBreak_OneClick_Installer_v${Version}.exe"
if (-not (Test-Path $output)) { throw "Installer not produced at $output" }

# ---- 6. Code signing (optional) + SHA-256 of the installer -----------------
Write-Host "[6/6] Signing + hashing..." -ForegroundColor Yellow
if (-not $SkipSign -and $CertPath -and (Test-Path $CertPath)) {
    & signtool sign /f $CertPath /p $CertPassword `
        /tr $TimestampUrl /td sha256 /fd sha256 $output
    Write-Host "Signed with $CertPath"
} else {
    Write-Host "Unsigned build (no cert supplied). Documented + supported." -ForegroundColor DarkYellow
}

$hash = (Get-FileHash $output -Algorithm SHA256).Hash
$hash | Out-File (Join-Path $dist "AuraBreak_OneClick_Installer_v${Version}.exe.sha256") -Encoding ascii
& (Join-Path $root "scripts\deliver_installers.ps1") -Version $Version

Write-Host ""
Write-Host "=== BUILD COMPLETE ===" -ForegroundColor Green
Write-Host "Installer : $output"
Write-Host "SHA-256   : $hash"
Write-Host "The installer is also in: INSTALL AURA BREAK - one-click installers\"
