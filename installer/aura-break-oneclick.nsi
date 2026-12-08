; ============================================================================
;  AURA BREAK - ONE-CLICK INSTALLER
;  Double-click. One small window with a progress bar. No questions.
;  It installs for the current user (no administrator prompt), keeps any data from an
;  earlier version, adds the desktop and Start menu shortcuts and opens the app.
;  Everything is embedded, so it works with no internet.
;  Silent mode for a script: AuraBreak_OneClick_Installer_v*.exe /S
; ============================================================================

Unicode true
ManifestDPIAware true

!ifndef VERSION
  !define VERSION "1.0.0"
!endif
!ifndef BUILD_DATE
  !define BUILD_DATE "unknown"
!endif
!ifndef GIT_SHA
  !define GIT_SHA "local"
!endif

!define APP_NAME      "AURA BREAK"
!define APP_ID        "AuraBreak"
!define PUBLISHER     "Tarunabh Dutta"
!define EXE_NAME      "aura-break.exe"
!define REG_ROOT_KEY  "Software\AuraBreak"
!define UNINST_KEY    "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_ID}"

!ifndef OUTDIR
  !define OUTDIR "..\dist"
!endif

Name "${APP_NAME} ${VERSION}"
Caption "${APP_NAME} - one-click installer"
OutFile "${OUTDIR}\AuraBreak_OneClick_Installer_v${VERSION}.exe"
BrandingText "${APP_NAME} v${VERSION} - works offline"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\${APP_NAME}"
AutoCloseWindow true
ShowInstDetails nevershow
SetCompressor /SOLID lzma
SetCompressorDictSize 128

!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"

!ifndef ICONFILE
  !define ICONFILE "..\src-tauri\icons\icon.ico"
!endif
!define MUI_ICON   "${ICONFILE}"
!define MUI_UNICON "${ICONFILE}"
!define MUI_PAGE_HEADER_TEXT "Installing ${APP_NAME}"
!define MUI_PAGE_HEADER_SUBTEXT "One moment. It works offline, and your data is kept."
!define MUI_INSTFILESPAGE_FINISHHEADER_TEXT "${APP_NAME} is installed"
!define MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT "Opening it now."

!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Function .onInit
  ; An earlier install keeps its folder, so there is only ever one copy.
  ReadRegStr $0 HKCU "${REG_ROOT_KEY}" "InstallPath"
  ${If} $0 != ""
    ${AndIf} ${FileExists} "$0\${EXE_NAME}"
    StrCpy $INSTDIR "$0"
  ${EndIf}
FunctionEnd

Section "AURA BREAK"
  ; The app may be sitting in the tray. Close it so its files can be replaced.
  nsExec::Exec 'taskkill /F /IM ${EXE_NAME}'
  Sleep 600

  SetOutPath "$INSTDIR"
  SetOverwrite on
  File "${EXE_NAME}"
  File /nonfatal "WebView2Loader.dll"
  RMDir /r "$INSTDIR\assets"
  File /r "assets"
  File /r "migrations"
  File "manifest.sha256"
  File "license.txt"

  Call EnsureWebView2
  Call EnsureVCRedist

  WriteRegStr HKCU "${REG_ROOT_KEY}" "InstallPath" "$INSTDIR"
  WriteRegStr HKCU "${REG_ROOT_KEY}" "Version"     "${VERSION}"
  WriteRegStr HKCU "${REG_ROOT_KEY}" "BuildDate"   "${BUILD_DATE}"
  WriteRegStr HKCU "${REG_ROOT_KEY}" "GitSha"      "${GIT_SHA}"
  WriteRegStr HKCU "${REG_ROOT_KEY}" "Portable"    "0"

  WriteRegStr HKCU "${UNINST_KEY}" "DisplayName"     "${APP_NAME}"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayVersion"  "${VERSION}"
  WriteRegStr HKCU "${UNINST_KEY}" "Publisher"       "${PUBLISHER}"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayIcon"     "$INSTDIR\${EXE_NAME}"
  WriteRegStr HKCU "${UNINST_KEY}" "UninstallString" "$INSTDIR\uninstall.exe"
  WriteRegStr HKCU "${UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKCU "${UNINST_KEY}" "EstimatedSize" $0

  CreateShortcut "$SMPROGRAMS\${APP_NAME}.lnk" "$INSTDIR\${EXE_NAME}"
  CreateShortcut "$DESKTOP\${APP_NAME}.lnk"    "$INSTDIR\${EXE_NAME}"
  WriteUninstaller "$INSTDIR\uninstall.exe"
SectionEnd

Function .onInstSuccess
  ; Open the app, but not in silent mode (a script install should not pop a window).
  ${IfNot} ${Silent}
    Exec '"$INSTDIR\${EXE_NAME}"'
  ${EndIf}
FunctionEnd

Function EnsureWebView2
  ReadRegStr $0 HKLM "SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  ${If} $0 == ""
    ReadRegStr $0 HKCU "SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  ${EndIf}
  ${If} $0 == ""
    DetailPrint "Installing the bundled web view (offline)..."
    SetOutPath "$TEMP"
    File "redist\MicrosoftEdgeWebView2RuntimeInstallerX64.exe"
    ExecWait '"$TEMP\MicrosoftEdgeWebView2RuntimeInstallerX64.exe" /silent /install' $1
    Delete "$TEMP\MicrosoftEdgeWebView2RuntimeInstallerX64.exe"
    SetOutPath "$INSTDIR"
  ${EndIf}
FunctionEnd

Function EnsureVCRedist
  ReadRegDWORD $0 HKLM "SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64" "Installed"
  ${If} $0 != 1
    DetailPrint "Installing the bundled runtime (offline)..."
    SetOutPath "$TEMP"
    File "redist\VC_redist.x64.exe"
    ExecWait '"$TEMP\VC_redist.x64.exe" /install /quiet /norestart' $1
    Delete "$TEMP\VC_redist.x64.exe"
    SetOutPath "$INSTDIR"
  ${EndIf}
FunctionEnd

; ---- Uninstaller. Your data in %APPDATA%\AuraBreak is always kept. ----------
Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM ${EXE_NAME}'
  Sleep 600
  Delete "$INSTDIR\${EXE_NAME}"
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\manifest.sha256"
  Delete "$INSTDIR\license.txt"
  Delete "$INSTDIR\uninstall.exe"
  RMDir /r "$INSTDIR\assets"
  RMDir /r "$INSTDIR\migrations"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\${APP_NAME}.lnk"
  Delete "$DESKTOP\${APP_NAME}.lnk"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "AURA BREAK"
  DeleteRegKey HKCU "${UNINST_KEY}"
  DeleteRegKey HKCU "${REG_ROOT_KEY}"
SectionEnd
