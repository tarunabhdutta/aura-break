# Downloads the two Microsoft redistributables the installer embeds into
# installer\redist\. Run once. This is a build step only: the finished installer
# and the app itself make no network connection.
#
#   .\scripts\fetch_redist.ps1
#   .\scripts\fetch_redist.ps1 -Force     (download again even if present)
[CmdletBinding()]
param([switch]$Force)
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"   # much faster Invoke-WebRequest on PowerShell 5.1
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$redist = Join-Path (Split-Path $PSScriptRoot -Parent) "installer\redist"
New-Item -ItemType Directory -Force -Path $redist | Out-Null

$files = @(
    @{ Name = "MicrosoftEdgeWebView2RuntimeInstallerX64.exe"; Url = "https://go.microsoft.com/fwlink/?linkid=2124701"; MinBytes = 100MB },
    @{ Name = "VC_redist.x64.exe";                            Url = "https://aka.ms/vs/17/release/vc_redist.x64.exe";  MinBytes = 10MB }
)

foreach ($f in $files) {
    $dest = Join-Path $redist $f.Name
    if ((Test-Path $dest) -and -not $Force) {
        Write-Host "  [ok]   $($f.Name) already present."
        continue
    }
    Write-Host "  [...]  Downloading $($f.Name) ..."
    $tmp = "$dest.part"
    Invoke-WebRequest -Uri $f.Url -OutFile $tmp -UseBasicParsing
    if ((Get-Item $tmp).Length -lt $f.MinBytes) {
        Remove-Item $tmp -Force
        throw "$($f.Name) is smaller than expected. Microsoft may have moved it. See installer\PREREQUISITES.txt."
    }
    $sig = Get-AuthenticodeSignature $tmp
    if ($sig.Status -ne "Valid" -or $sig.SignerCertificate.Subject -notmatch "Microsoft") {
        Remove-Item $tmp -Force
        throw "$($f.Name) does not carry a valid Microsoft signature."
    }
    Move-Item $tmp $dest -Force
    Write-Host "  [done] $($f.Name)"
}
Write-Host "Redistributables are ready in $redist"
