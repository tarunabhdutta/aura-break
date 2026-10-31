# Renders every voice-over script in assets/vo/vo_scripts.txt to a WAV
# using the bundled Piper TTS engine. Run once before building the installer.
#
#   .\scripts\render_vo.ps1
#
# Output: src-tauri/assets/vo/<id>.wav  for each "=== <id> ===" block.
# Afterwards, normalize all WAVs to -16 LUFS (e.g. with ffmpeg loudnorm).
[CmdletBinding()]
param(
    [string]$Piper  = "src-tauri\assets\tts\piper.exe",
    [string]$Voice  = "src-tauri\assets\tts\voices\en_female.onnx",
    [string]$Script = "src-tauri\assets\vo\vo_scripts.txt"
)
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent

$piperExe  = Join-Path $root $Piper
$voiceFile = Join-Path $root $Voice
$scriptTxt = Join-Path $root $Script
$outDir    = Join-Path $root "src-tauri\assets\vo"

if (-not (Test-Path $piperExe))  { throw "Piper not found at $piperExe - download Piper and place it there." }
if (-not (Test-Path $voiceFile)) { throw "Voice model not found at $voiceFile" }

$lines = Get-Content $scriptTxt
$id = $null
$buf = New-Object System.Text.StringBuilder
$count = 0

function Flush {
    if ($id -and $buf.Length -gt 0) {
        $text = $buf.ToString().Trim()
        $out  = Join-Path $outDir "$id.wav"
        Write-Host "  rendering $id.wav"
        $text | & $piperExe --model $voiceFile --output_file $out
        $script:count++
    }
}

foreach ($line in $lines) {
    if ($line -match '^===\s*(.+?)\s*===$') {
        Flush
        $id = $Matches[1]
        $buf = New-Object System.Text.StringBuilder
    } elseif ($line -notmatch '^\s*#' -and $id) {
        [void]$buf.AppendLine($line)
    }
}
Flush

Write-Host "Rendered $count voice-over files to $outDir" -ForegroundColor Green
Write-Host "Next: normalize them to -16 LUFS before packaging."
