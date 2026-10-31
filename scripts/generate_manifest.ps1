# Generates a SHA-256 manifest of every bundled asset.
# The app verifies this manifest on first run (manifest_verify.rs) and
# refuses to start if any asset is missing or tampered.
# Format per line:  <sha256><two spaces><relative/path>
[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string]$Root,
    [Parameter(Mandatory)] [string]$Output
)
$ErrorActionPreference = "Stop"

if (-not (Test-Path $Root)) { throw "Asset root not found: $Root" }
$rootFull = (Resolve-Path $Root).Path
$lines = New-Object System.Collections.Generic.List[string]

Get-ChildItem -Path $rootFull -Recurse -File | Sort-Object FullName | ForEach-Object {
    $hash = (Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower()
    # Path is relative to the install root, i.e. prefixed with "assets/".
    $rel  = "assets/" + $_.FullName.Substring($rootFull.Length + 1).Replace('\','/')
    $lines.Add("$hash  $rel")
}

Set-Content -Path $Output -Value $lines -Encoding ascii
Write-Host "Manifest: $($lines.Count) assets -> $Output"
