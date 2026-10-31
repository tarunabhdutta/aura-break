; ============================================================================
;  AURA BREAK - One-Click Offline Installer
;  NSIS script. Produces a single self-contained AuraBreak_Setup_*.exe.
;  Zero network at install time. Everything is embedded.
; ============================================================================

Unicode true
ManifestDPIAware true

; ---- Version (injected by build_installer.ps1; defaults here for manual runs)
!ifndef VERSION
  !define VERSION "0.1.0"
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
OutFile "${OUTDIR}\AuraBreak_Setup_v${VERSION}_offline.exe"
BrandingText "${APP_NAME} v${VERSION} - 100% offline build (${GIT_SHA})"

; ---- Maximum compression: LZMA, solid, large dictionary ---------------------
SetCompressor /SOLID lzma
SetCompressorDictSize 128

; ---- Multi-user: "for me only" (no UAC) OR "all users" (UAC) ----------------
!define MULTIUSER_EXECUTIONLEVEL Highest
!define MULTIUSER_MUI
!define MULTIUSER_INSTALLMODE_COMMANDLINE
!define MULTIUSER_INSTALLMODE_INSTDIR "${APP_ID}"
!define MULTIUSER_INSTALLMODE_INSTALL_REGISTRY_KEY "${REG_ROOT_KEY}"
!define MULTIUSER_INSTALLMODE_INSTALL_REGISTRY_VALUENAME "InstallPath"
!include "MultiUser.nsh"
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"
!include "WinVer.nsh"
!include "x64.nsh"

; ---- Runtime variables ------------------------------------------------------
Var PortableMode        ; "1" when installing to a USB / external drive
Var ExistingInstall     ; path of a detected prior install, or ""
Var InstallAction       ; "fresh" | "upgrade" | "repair" | "clean"
Var RestorePath         ; backup .zip passed via --restore
Var LaunchAfter

; ============================================================================
;  UI
; ============================================================================
!define MUI_ABORTWARNING
!ifndef ICONFILE
  !define ICONFILE "..\src-tauri\icons\icon.ico"
!endif
!define MUI_ICON   "${ICONFILE}"
!define MUI_UNICON "${ICONFILE}"
!define MUI_WELCOMEPAGE_TITLE "${APP_NAME}"
!define MUI_WELCOMEPAGE_TEXT  "A quiet, 100% offline wellness coach for long creative days.$\r$\n$\r$\nThis installer is fully self-contained - it makes no internet connection and bundles everything the app needs. Keep it as a permanent backup."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE_NAME}"
!define MUI_FINISHPAGE_RUN_TEXT "Launch ${APP_NAME}"
!define MUI_FINISHPAGE_RUN_FUNCTION "LaunchApp"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_LICENSE "license.txt"
Page custom ExistingInstallPage ExistingInstallPageLeave
!insertmacro MULTIUSER_PAGE_INSTALLMODE
Page custom PortablePage PortablePageLeave
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
Page custom RestorePage RestorePageLeave
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
UninstPage custom un.KeepDataPage un.KeepDataPageLeave
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "English"

; ============================================================================
;  Init - parse CLI, detect prior install
; ============================================================================
Function .onInit
  !insertmacro MULTIUSER_INIT
  StrCpy $PortableMode "0"
  StrCpy $InstallAction "fresh"
  StrCpy $LaunchAfter "1"

  ; --restore "<path-to-backup.zip>"
  ${GetParameters} $R0
  ${GetOptions} $R0 "--restore" $RestorePath
  ${GetOptions} $R0 "--portable" $R1
  IfErrors +2 0
    StrCpy $PortableMode "1"
  ClearErrors

  ; Detect an existing install (per HKCU\Software\AuraBreak\InstallPath)
  ReadRegStr $ExistingInstall HKCU "${REG_ROOT_KEY}" "InstallPath"
  ${If} $ExistingInstall == ""
    ReadRegStr $ExistingInstall HKLM "${REG_ROOT_KEY}" "InstallPath"
  ${EndIf}
FunctionEnd

; ============================================================================
;  Custom page: existing install -> Upgrade / Repair / Clean reinstall
; ============================================================================
Function ExistingInstallPage
  ${If} $ExistingInstall == ""
    Abort ; no prior install - skip this page
  ${EndIf}
  !insertmacro MUI_HEADER_TEXT "Existing installation found" \
    "${APP_NAME} is already installed at $ExistingInstall."
  nsDialogs::Create 1018
  Pop $0
  ${NSD_CreateRadioButton} 10 20 90% 12u "Upgrade  -  install v${VERSION}, keep all my data and settings"
  Pop $1
  ${NSD_Check} $1
  ${NSD_CreateRadioButton} 10 45 90% 12u "Repair  -  re-extract all app files and assets, keep my data"
  Pop $2
  ${NSD_CreateRadioButton} 10 70 90% 12u "Clean reinstall  -  WIPE %APPDATA%\AuraBreak first, then install"
  Pop $3
  nsDialogs::Show
FunctionEnd

Function ExistingInstallPageLeave
  ${NSD_GetState} $2 $R0
  ${If} $R0 == ${BST_CHECKED}
    StrCpy $InstallAction "repair"
  ${EndIf}
  ${NSD_GetState} $3 $R0
  ${If} $R0 == ${BST_CHECKED}
    StrCpy $InstallAction "clean"
  ${EndIf}
FunctionEnd

; ============================================================================
;  Custom page: portable install option
; ============================================================================
Function PortablePage
  !insertmacro MUI_HEADER_TEXT "Portable install" \
    "Optionally install onto a USB / external drive and carry AURA BREAK between machines."
  nsDialogs::Create 1018
  Pop $0
  ${NSD_CreateCheckbox} 10 20 95% 24u "Install as PORTABLE to a USB / external drive.$\r$\nThe app and all its data live inside the install folder."
  Pop $1
  ${If} $PortableMode == "1"
    ${NSD_Check} $1
  ${EndIf}
  StrCpy $R8 $1
  nsDialogs::Show
FunctionEnd

Function PortablePageLeave
  ${NSD_GetState} $R8 $R0
  ${If} $R0 == ${BST_CHECKED}
    StrCpy $PortableMode "1"
  ${Else}
    StrCpy $PortableMode "0"
  ${EndIf}
FunctionEnd

; ============================================================================
;  Custom page: restore from a previous backup
; ============================================================================
Function RestorePage
  !insertmacro MUI_HEADER_TEXT "Restore from a previous backup" \
    "Optional: import settings and history from a backup .zip you exported earlier."
  nsDialogs::Create 1018
  Pop $0
  ${NSD_CreateLabel} 10 10 95% 20u "Select a previously exported AURA BREAK backup .zip, or skip."
  Pop $0
  ${NSD_CreateText} 10 40 70% 12u "$RestorePath"
  Pop $R6
  ${NSD_CreateButton} 81% 39 17% 14u "Browse..."
  Pop $R7
  ${NSD_OnClick} $R7 RestoreBrowse
  nsDialogs::Show
FunctionEnd

Function RestoreBrowse
  nsDialogs::SelectFileDialog open "" "Backup archives|*.zip"
  Pop $0
  ${If} $0 != ""
    ${NSD_SetText} $R6 $0
  ${EndIf}
FunctionEnd

Function RestorePageLeave
  ${NSD_GetText} $R6 $RestorePath
FunctionEnd

; ============================================================================
;  Main install section
; ============================================================================
Section "AURA BREAK" SecMain
  SectionIn RO

  ; --- Clean reinstall: wipe user data first --------------------------------
  ${If} $InstallAction == "clean"
    RMDir /r "$APPDATA\${APP_ID}"
    DetailPrint "Clean reinstall: removed $APPDATA\${APP_ID}"
  ${EndIf}

  ; --- Portable: redirect data folder beside the binary ---------------------
  ${If} $PortableMode == "1"
    StrCpy $INSTDIR "$INSTDIR"
    CreateDirectory "$INSTDIR\data"
    FileOpen $0 "$INSTDIR\portable.flag" w
    FileWrite $0 "portable"
    FileClose $0
    DetailPrint "Portable mode: data folder = $INSTDIR\data"
  ${EndIf}

  SetOutPath "$INSTDIR"
  SetOverwrite on

  ; --- The compiled app + all bundled assets (embedded in this .exe) --------
  File "${EXE_NAME}"
  File /nonfatal "WebView2Loader.dll"
  File /r "assets"
  File /r "migrations"
  File "manifest.sha256"
  File "license.txt"

  ; --- WebView2 Evergreen runtime - silent install ONLY if missing ----------
  Call EnsureWebView2

  ; --- Visual C++ Redistributable - silent install ONLY if missing ----------
  Call EnsureVCRedist

  ; --- Restore a backup if one was provided ---------------------------------
  ${If} $RestorePath != ""
    DetailPrint "Restoring data from $RestorePath"
    Call RestoreBackup
  ${EndIf}

  ; --- Registry: install path, version, uninstall entry ---------------------
  WriteRegStr SHCTX "${REG_ROOT_KEY}" "InstallPath" "$INSTDIR"
  WriteRegStr SHCTX "${REG_ROOT_KEY}" "Version"     "${VERSION}"
  WriteRegStr SHCTX "${REG_ROOT_KEY}" "BuildDate"   "${BUILD_DATE}"
  WriteRegStr SHCTX "${REG_ROOT_KEY}" "GitSha"      "${GIT_SHA}"
  WriteRegStr SHCTX "${REG_ROOT_KEY}" "Portable"    "$PortableMode"

  WriteRegStr SHCTX "${UNINST_KEY}" "DisplayName"     "${APP_NAME}"
  WriteRegStr SHCTX "${UNINST_KEY}" "DisplayVersion"  "${VERSION}"
  WriteRegStr SHCTX "${UNINST_KEY}" "Publisher"       "${PUBLISHER}"
  WriteRegStr SHCTX "${UNINST_KEY}" "DisplayIcon"     "$INSTDIR\${EXE_NAME}"
  WriteRegStr SHCTX "${UNINST_KEY}" "UninstallString" "$INSTDIR\uninstall.exe"
  WriteRegStr SHCTX "${UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegDWORD SHCTX "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD SHCTX "${UNINST_KEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD SHCTX "${UNINST_KEY}" "EstimatedSize" $0

  ; --- Shortcuts ------------------------------------------------------------
  ${If} $PortableMode == "0"
    CreateShortcut "$SMPROGRAMS\${APP_NAME}.lnk" "$INSTDIR\${EXE_NAME}"
    CreateShortcut "$DESKTOP\${APP_NAME}.lnk"    "$INSTDIR\${EXE_NAME}"
  ${EndIf}

  WriteUninstaller "$INSTDIR\uninstall.exe"
SectionEnd

; ============================================================================
;  WebView2 - install the EMBEDDED standalone runtime only if absent
; ============================================================================
Function EnsureWebView2
  ; Evergreen runtime presence is recorded in the registry by Microsoft.
  ReadRegStr $0 HKLM \
    "SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  ${If} $0 == ""
    ReadRegStr $0 HKCU \
      "SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  ${EndIf}
  ${If} $0 == ""
    DetailPrint "WebView2 runtime not found - installing bundled copy (offline)..."
    SetOutPath "$TEMP"
    ; This bootstrapper is the EMBEDDED standalone installer, NOT a downloader.
    File "redist\MicrosoftEdgeWebView2RuntimeInstallerX64.exe"
    ExecWait '"$TEMP\MicrosoftEdgeWebView2RuntimeInstallerX64.exe" /silent /install' $1
    Delete "$TEMP\MicrosoftEdgeWebView2RuntimeInstallerX64.exe"
    DetailPrint "WebView2 runtime installed (exit $1)."
    SetOutPath "$INSTDIR"
  ${Else}
    DetailPrint "WebView2 runtime already present (v$0) - skipping."
  ${EndIf}
FunctionEnd

; ============================================================================
;  Visual C++ Redistributable - install EMBEDDED copy only if absent
; ============================================================================
Function EnsureVCRedist
  ReadRegDWORD $0 HKLM "SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64" "Installed"
  ${If} $0 != 1
    DetailPrint "VC++ Redistributable not found - installing bundled copy (offline)..."
    SetOutPath "$TEMP"
    File "redist\VC_redist.x64.exe"
    ExecWait '"$TEMP\VC_redist.x64.exe" /install /quiet /norestart' $1
    Delete "$TEMP\VC_redist.x64.exe"
    DetailPrint "VC++ Redistributable installed (exit $1)."
    SetOutPath "$INSTDIR"
  ${Else}
    DetailPrint "VC++ Redistributable already present - skipping."
  ${EndIf}
FunctionEnd

; ============================================================================
;  Restore - unzip a backup into the data folder
; ============================================================================
Function RestoreBackup
  ${If} $PortableMode == "1"
    StrCpy $R1 "$INSTDIR\data"
  ${Else}
    StrCpy $R1 "$APPDATA\${APP_ID}"
  ${EndIf}
  CreateDirectory "$R1"
  ; Extract the .zip backup with the built-in Windows tar.exe (bsdtar,
  ; present on Windows 10 1803+). No third-party plugin, no network.
  nsExec::ExecToLog '"$SYSDIR\tar.exe" -xf "$RestorePath" -C "$R1"'
  Pop $0
  DetailPrint "Restore result (0 = success): $0"
FunctionEnd

Function LaunchApp
  Exec "$INSTDIR\${EXE_NAME}"
FunctionEnd

; ============================================================================
;  Uninstaller
; ============================================================================
Var un.KeepData

Function un.KeepDataPage
  !insertmacro MUI_HEADER_TEXT "Your data" \
    "Choose whether to keep your settings and break history."
  nsDialogs::Create 1018
  Pop $0
  ${NSD_CreateCheckbox} 10 20 95% 12u "Keep my data and settings (recommended)"
  Pop $1
  ${NSD_Check} $1
  StrCpy $un.KeepData $1
  nsDialogs::Show
FunctionEnd

Function un.KeepDataPageLeave
  ${NSD_GetState} $un.KeepData $R0
  ${If} $R0 == ${BST_CHECKED}
    StrCpy $un.KeepData "1"
  ${Else}
    StrCpy $un.KeepData "0"
  ${EndIf}
FunctionEnd

Function un.onInit
  !insertmacro MULTIUSER_UNINIT
FunctionEnd

Section "Uninstall"
  Delete "$INSTDIR\${EXE_NAME}"
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\manifest.sha256"
  Delete "$INSTDIR\license.txt"
  Delete "$INSTDIR\portable.flag"
  Delete "$INSTDIR\uninstall.exe"
  RMDir /r "$INSTDIR\assets"
  RMDir /r "$INSTDIR\migrations"
  RMDir /r "$INSTDIR\data"      ; portable data folder
  RMDir "$INSTDIR"

  Delete "$SMPROGRAMS\${APP_NAME}.lnk"
  Delete "$DESKTOP\${APP_NAME}.lnk"

  ${If} $un.KeepData == "0"
    RMDir /r "$APPDATA\${APP_ID}"
  ${EndIf}

  DeleteRegKey SHCTX "${UNINST_KEY}"
  DeleteRegKey SHCTX "${REG_ROOT_KEY}"
SectionEnd
