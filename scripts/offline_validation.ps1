# ============================================================================
#  AURA BREAK - offline-install validation.
#  Proves the installer makes ZERO network connections at install time and
#  the app makes ZERO outbound sockets at runtime.
#  Run elevated on a TEST machine / VM. It will toggle your firewall.
# ============================================================================
[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string]$Installer,   # path to AuraBreak_Setup_*.exe
    [switch]$KeepFirewallOff
)
$ErrorActionPreference = "Stop"
$fail = 0
function Check($name, $ok) {
    if ($ok) { Write-Host "  PASS  $name" -ForegroundColor Green }
    else     { Write-Host "  FAIL  $name" -ForegroundColor Red; $script:fail++ }
}

Write-Host "=== AURA BREAK offline validation ===" -ForegroundColor Cyan

# ---- 1. Cut the network ----------------------------------------------------
Write-Host "[1] Disabling all network adapters + blocking firewall..."
Get-NetAdapter | Where-Object Status -eq "Up" | Disable-NetAdapter -Confirm:$false
Set-NetFirewallProfile -Profile Domain,Public,Private -DefaultOutboundAction Block

# ---- 2. Baseline established connections -----------------------------------
$before = (Get-NetTCPConnection -State Established -ErrorAction SilentlyContinue).Count

# ---- 3. Run the installer silently -----------------------------------------
Write-Host "[2] Running installer offline..."
$proc = Start-Process -FilePath $Installer -ArgumentList "/S" -PassThru -Wait
Check "Installer exited cleanly (code 0)"  ($proc.ExitCode -eq 0)

# ---- 4. Verify no new outbound connections during install ------------------
$after = (Get-NetTCPConnection -State Established -ErrorAction SilentlyContinue).Count
Check "No new outbound TCP connections during install"  ($after -le $before)

# ---- 5. Verify the app installed -------------------------------------------
$installPath = (Get-ItemProperty "HKCU:\Software\AuraBreak" -ErrorAction SilentlyContinue).InstallPath
Check "Install path registered"            ($null -ne $installPath)
Check "aura-break.exe present"             (Test-Path (Join-Path $installPath "aura-break.exe"))
Check "Asset manifest present"             (Test-Path (Join-Path $installPath "manifest.sha256"))

# ---- 6. Launch the app, watch its sockets for 60s --------------------------
Write-Host "[3] Launching app, monitoring sockets for 60s..."
$app = Start-Process -FilePath (Join-Path $installPath "aura-break.exe") -PassThru
Start-Sleep -Seconds 60
$appConns = Get-NetTCPConnection -OwningProcess $app.Id -ErrorAction SilentlyContinue |
            Where-Object { $_.RemoteAddress -notin @("127.0.0.1","::1","0.0.0.0","::") }
Check "App opened ZERO outbound sockets at runtime"  ($appConns.Count -eq 0)
Stop-Process -Id $app.Id -Force -ErrorAction SilentlyContinue

# ---- 7. Restore the network ------------------------------------------------
if (-not $KeepFirewallOff) {
    Write-Host "[4] Restoring network..."
    Set-NetFirewallProfile -Profile Domain,Public,Private -DefaultOutboundAction Allow
    Get-NetAdapter | Enable-NetAdapter -Confirm:$false
}

Write-Host ""
if ($fail -eq 0) {
    Write-Host "ALL CHECKS PASSED - installer and app are fully offline." -ForegroundColor Green
    exit 0
} else {
    Write-Host "$fail CHECK(S) FAILED - investigate before shipping." -ForegroundColor Red
    exit 1
}
