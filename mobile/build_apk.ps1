# Builds the AURA BREAK Android app: the phone web build, the Android shell, a signed APK, and its checks.
#   .\mobile\build_apk.ps1 -Version 1.2.0
# Needs the Android toolchain (JDK 21, Android SDK 35) in a folder called _android_toolchain beside the project folder,
# or in the folder named by the environment variable AURABREAK_ANDROID_TOOLS, and the signing key in mobile\signing.
param([string]$Version = "1.2.0")

$ErrorActionPreference = "Continue"   # native tools print progress on stderr; failures are caught by their exit codes
$mobile = $PSScriptRoot
$root   = Split-Path -Parent $mobile
$tools  = if ($env:AURABREAK_ANDROID_TOOLS) { $env:AURABREAK_ANDROID_TOOLS } else { Join-Path (Split-Path -Parent $root) "_android_toolchain" }
$env:JAVA_HOME = (Get-ChildItem "$tools\jdk" -Directory | Where-Object { $_.Name -like "jdk-21*" } | Select-Object -First 1).FullName
$env:ANDROID_HOME = "$tools\sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME

Write-Host "[1/4] Building the phone web app..." -ForegroundColor Yellow
Push-Location $root
npm run build:mobile
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "web build failed" }
Pop-Location

Write-Host "[2/4] Packing it into the Android shell..." -ForegroundColor Yellow
Push-Location $mobile
npx cap sync android
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "cap sync failed" }
Pop-Location

Write-Host "[3/4] Building and signing the APK..." -ForegroundColor Yellow
Push-Location (Join-Path $mobile "android")
.\gradlew.bat assembleRelease
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "gradle failed" }
Pop-Location

Write-Host "[4/4] Checking the APK..." -ForegroundColor Yellow
$built = Join-Path $mobile "android\app\build\outputs\apk\release\app-release.apk"
$out = Join-Path $mobile "release"
New-Item -ItemType Directory -Force -Path $out | Out-Null
$apk = Join-Path $out "AuraBreak_v$Version.apk"
Copy-Item $built $apk -Force
$bt = "$tools\sdk\build-tools\35.0.0"
& "$bt\apksigner.bat" verify --verbose $apk
if ($LASTEXITCODE -ne 0) { throw "signature check failed" }
& "$bt\aapt2.exe" dump badging $apk | Select-String "package:|sdkVersion|targetSdkVersion|application-label:|uses-permission"
(Get-FileHash $apk -Algorithm SHA256).Hash | Out-File "$apk.sha256" -Encoding ascii
Write-Host "APK: $apk"
& (Join-Path $root "scripts\deliver_installers.ps1") -Version $Version
