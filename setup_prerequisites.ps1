# ============================================================================
#  AURA BREAK - Prerequisite Bootstrapper  (STEP 1 of 2)
#
#  This installs the tools needed to BUILD the AURA BREAK installer from
#  source. It is the ONLY step that uses the internet. After this finishes,
#  building the installer and running the app are 100% offline forever.
#
#  >>> A normal END USER does NOT need this script. <<<
#  The one-click installer already bundles WebView2 + VC++ Redist, so just
#  running AuraBreak_Setup_*.exe is enough to use the app. This script is
#  only for the machine that COMPILES the installer.
#
#  Usage (run in an elevated PowerShell):
#      .\setup_prerequisites.ps1
#      .\setup_prerequisites.ps1 -WhatIf      (preview only, installs nothing)
# ============================================================================
[CmdletBinding(SupportsShouldProcess)]
param(
    [switch]$IncludeBuildTools = $true   # MSVC C++ build tools (~2 GB)
)
$ErrorActionPreference = "Stop"
Write-Host "=== AURA BREAK - Prerequisite Setup (Step 1 of 2) ===" -ForegroundColor Cyan

# ---- winget must be present (ships with Windows 10 21H2+ / Windows 11) -----
if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
    Write-Host "winget not found. Install 'App Installer' from the Microsoft Store, then re-run." -ForegroundColor Red
    exit 1
}

$installed = 0
$skipped   = 0

function Ensure-Tool {
    param([string]$Name, [string]$Probe, [string]$WingetId, [string[]]$ExtraArgs = @())
    if (Get-Command $Probe -ErrorAction SilentlyContinue) {
        Write-Host "  [ok]   $Name already installed." -ForegroundColor Green
        $script:skipped++
        return
    }
    Write-Host "  [...]  Installing $Name ..." -ForegroundColor Yellow
    if ($PSCmdlet.ShouldProcess($Name, "winget install")) {
        winget install --id $WingetId --exact --silent `
            --accept-package-agreements --accept-source-agreements @ExtraArgs
        if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne -1978335189) {
            throw "winget failed for $Name (exit $LASTEXITCODE)"
        }
        $script:installed++
        Write-Host "  [done] $Name installed." -ForegroundColor Green
    }
}

# ---- 1. Rust toolchain (rustup -> stable x86_64-pc-windows-msvc) ------------
Ensure-Tool -Name "Rust (rustup)"      -Probe "cargo"    -WingetId "Rustlang.Rustup"

# ---- 2. Node.js LTS --------------------------------------------------------
Ensure-Tool -Name "Node.js LTS"        -Probe "node"     -WingetId "OpenJS.NodeJS.LTS"

# ---- 3. NSIS (installer compiler) ------------------------------------------
Ensure-Tool -Name "NSIS"               -Probe "makensis" -WingetId "NSIS.NSIS"

# ---- 4. Git (for the build's version stamp) --------------------------------
Ensure-Tool -Name "Git"                -Probe "git"      -WingetId "Git.Git"

# ---- 5. MSVC C++ Build Tools (links the Rust core) -------------------------
if ($IncludeBuildTools) {
    if (Test-Path "${env:ProgramFiles(x86)}\Microsoft Visual Studio\2022\BuildTools") {
        Write-Host "  [ok]   MSVC C++ Build Tools already installed." -ForegroundColor Green
        $skipped++
    } else {
        Write-Host "  [...]  Installing MSVC C++ Build Tools (~2 GB)..." -ForegroundColor Yellow
        if ($PSCmdlet.ShouldProcess("MSVC C++ Build Tools", "winget install")) {
            winget install --id Microsoft.VisualStudio.2022.BuildTools --exact --silent `
                --accept-package-agreements --accept-source-agreements `
                --override "--quiet --wait --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
            $installed++
        }
    }
}

# ---- 6. pnpm ----------------------------------------------------------------
# NOTE: `corepack enable` writes shims into C:\Program Files\nodejs and fails
# with EPERM unless elevated. `npm install -g pnpm` installs into the per-user
# npm prefix (%AppData%\npm) and needs NO admin rights - so we use that.
if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
    Write-Host "  [...]  Installing pnpm (user scope, no admin needed)..." -ForegroundColor Yellow
    if ($PSCmdlet.ShouldProcess("pnpm", "npm install -g pnpm")) {
        npm install -g pnpm
        if ($LASTEXITCODE -ne 0) { throw "pnpm install failed" }
        $installed++
        Write-Host "  [done] pnpm installed." -ForegroundColor Green
    }
} else {
    Write-Host "  [ok]   pnpm already available." -ForegroundColor Green
    $skipped++
}

Write-Host ""
Write-Host "=== Step 1 complete: $installed installed, $skipped already present ===" -ForegroundColor Green
Write-Host "CLOSE and REOPEN PowerShell so PATH updates take effect, then run:"
Write-Host "    .\build_installer.ps1            (Step 2 - builds the one-click installer)" -ForegroundColor Cyan
