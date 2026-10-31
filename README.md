# AURA BREAK

Created by Tarunabh Dutta. [tdfilmstudio.com](https://tdfilmstudio.com)

AURA BREAK is an offline break coach for Windows. It watches your work rhythm through idle time, keyboard and mouse timing, full-screen applications and GPU-busy renders, then schedules escalating eye, back, breathing, yoga, meal and wind-down breaks. A local dashboard shows how the day went. It has no account and no network code.

It is for people who sit at a PC for long creative sessions.

**Current state:** the app runs, but this repository holds no media. The voice-over scripts are here, while the audio, demo animations, ambient tracks and voice engine have not been produced. Until they are, breaks are visual only, with no sound and no pose animation. [ASSET_SPEC.md](ASSET_SPEC.md) lists what is needed.

![The dashboard](screenshots/02-dashboard.png)

*Screenshots are from a build running on empty temporary data.*

## Features

- **Tray ring** showing the time to your next break, with a menu to open the dashboard, start a break, snooze 5 minutes, log a break, pause or quit.
- **Escalation:** a soft cue first, then a floating card, then a full-screen guided session if you ignore it.
- **Flow guard:** non-urgent breaks wait while you work full-screen in a creative application. Eye and lower-back breaks are not delayed.
- **Render detection:** when CPU or GPU stays busy on a long export, the wait becomes a longer recovery session. GPU load is read on NVIDIA cards through NVML. Other PCs use CPU load only.
- **Break library:** eye drills, breathing patterns with a visual pacer, movement, and meditation. Lower-back mode removes poses marked unsafe for it.
- **Daily anchors:** breakfast, lunch, dinner and a yoga class. You can move each within its window, but you cannot delete it.
- **Wind-down:** calmer breaks from the wind-down start time, and a warm-screen suggestion after sunset based on an approximate location.
- **Strain Index:** a score of how far today's typing and mouse rhythm deviates from your own 7-day baseline. It reads timing and counts only, never what you type.
- **Dashboard** with focus hours, breaks taken and skipped, hydration, the Strain Index trend and a plain insight, plus export to CSV or Markdown.

## Requirements

- Windows 10 or 11, 64-bit.
- To build: Node.js with pnpm, Rust stable (MSVC target), Visual Studio C++ Build Tools, and NSIS for the installer. `setup_prerequisites.ps1` installs them.

## Install

No prebuilt installer is published yet, so build from source.

1. Download this repository as a zip and unzip it, or `git clone` it.
2. Right-click `setup_prerequisites.ps1` and choose **Run with PowerShell** (once).
3. In PowerShell, in that folder, run:

   ```powershell
   pnpm install
   .\scripts\fetch_redist.ps1
   .\build_installer.ps1 -SkipSign
   ```

   `fetch_redist.ps1` downloads the Microsoft WebView2 and Visual C++ redistributables (about 240 MB) into `installer\redist\`. They are too large for this repository and are not committed. The script checks their size and Microsoft signature. See [installer/PREREQUISITES.txt](installer/PREREQUISITES.txt).
4. Run `dist\AuraBreak_Setup_v0.1.0_offline.exe`.

**Portable instead:** after building, run `.\make_portable.ps1`. It creates `dist\AuraBreak_Portable_v0.1.0.zip`. Unzip it anywhere and double-click `Start AURA BREAK.bat`. Data stays in the folder's `data` subfolder.

**Development run:** `pnpm tauri dev`.

## Run

Open AURA BREAK from the Start Menu or desktop shortcut. On first run a seven-step setup covers body limits, coaching style and sensing. Closing the window hides it to the tray, and the coaching continues. Use **Quit** in the tray menu to stop it. AURA BREAK does not set itself to start with Windows.

## Uninstall

Windows Settings, **Apps**, **AURA BREAK**, **Uninstall**. The uninstaller offers to keep or remove your data. For the portable version, delete its folder.

## Where your data lives

`%APPDATA%\AuraBreak\data.sqlite`, or the `data` folder in the portable version. Exports are written beside it as `aura_export.csv` and `aura_export.md`. To back up, copy that file while the app is closed.

## Limits

- **Not medical advice.** The break and wellness protocols are educational. For any back, eye or health concern, consult a qualified professional.
- **No media yet,** as described above.
- **No webcam sensing yet.** The webcam tier is a stub behind a compile-time feature, and MediaPipe is not integrated. Settings still shows the option.
- **Defaults suit late working hours:** work 11:00 to 03:00, wind-down from 01:30, firm coaching, and meal and yoga times in the migration. Work and wind-down times are editable, and meals and yoga move within their windows, under Settings.
- **Location is approximate.** It comes from the PC's time zone, with no setting to change it, so sunset times are rough.
- **Not all defaults have a screen.** The cycle (52 minutes focus, 17 minutes break) and the lockout setting have no Settings control in this version.
- **Log a break** in the tray menu opens the dashboard. There is no log form yet.
- **Light automated testing.** There are 3 unit tests. [QA_CHECKLIST.md](QA_CHECKLIST.md) is a manual checklist.
- The installer is not code-signed, so SmartScreen warns on first run.

More detail is in [docs/USER_GUIDE.md](docs/USER_GUIDE.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [DEVELOPER.md](DEVELOPER.md).

## Built with

Tauri 2, WebView2, React, Tailwind CSS, Framer Motion, Radix UI, SQLite (`rusqlite`) and `rodio`. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Screenshots

| First-run setup | Settings | Breathing break |
|---|---|---|
| ![First run](screenshots/01-first-run.png) | ![Settings](screenshots/03-settings.png) | ![Break](screenshots/04-breathing-break.png) |

## Licence

Copyright (c) 2026 Tarunabh Dutta (TD Film Studio). All rights reserved. See [LICENSE](LICENSE). Third-party components keep their own licences.
