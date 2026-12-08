# AURA BREAK

Created by Tarunabh Dutta. [tdfilmstudio.com](https://tdfilmstudio.com)

AURA BREAK is an offline break coach for Windows. It watches your work rhythm through idle time, keyboard and mouse timing, full-screen applications and GPU-busy renders, then schedules escalating eye, back, breathing, yoga, meal and wind-down breaks. A local dashboard shows how the day went. It has no account and no network code.

It is for people who sit at a PC for long creative sessions.

Every break is spoken: 35 guided voice sessions and prompts, four chimes and twelve background tracks ship inside the app, and every movement has an animated demo. It never uses a camera.

The whole app is one living valley. Aura, a small water spirit, guides you. Each kind of break happens in its own place: the Far Ridge for eyes, the Lotus Lake for breath, the Cedar Terrace for movement and the Lamp Sanctum for meditation. Every break you finish lights a lantern over the valley, and nothing is ever taken away for a break you miss.

![The dashboard](screenshots/02-dashboard.png)

*Screenshots are from a build running on temporary test data.*

## Features

- **The valley:** the dashboard is a map of four locations, and clicking one opens its sessions. The valley follows the time of day, from morning to dusk to night.
- **Lanterns and levels:** every break taken or logged lights a lantern, from First Light up to Keeper of the Valley.
- **Living guides:** movements are drawn as a body of light, breathing as a lotus that opens and closes on the water, all animated live in code. **Settings, Motion** turns on calmer animation, and the app also follows the Windows setting.
- **Tray ring** showing the time to your next break, with a menu to open the dashboard, start a break, snooze 5 minutes, log a break, pause or quit.
- **Escalation:** a chime and a spoken line first, then a floating card, then a full-screen guided session if you ignore it. Gentle coaching stops at the card.
- **Flow guard:** non-urgent breaks wait while you work full-screen in a creative application. Eye and lower-back breaks are not delayed.
- **Render detection:** when a known render program (Media Encoder, Premiere, After Effects, Resolve, Blender, ffmpeg and others) runs with CPU or GPU busy for two minutes, the wait becomes a longer recovery session. GPU load is read on NVIDIA cards through NVML. Other PCs use CPU load only.
- **Sessions:** 22 guided eye drills, breathing patterns, movements and meditations, chosen for you in rotation or started by hand. Lower-back mode removes poses marked unsafe for it.
- **Sound:** spoken guidance with the background dipping under the voice. Backgrounds are three valley music beds (ridge, lake, terrace), rain, river, forest, tanpura, lo-fi and three binaural tracks, and Auto picks one to fit each break. A valley theme can also play quietly on the dashboard, and it is off until you switch it on. Settings has volumes, an off switch and a preview.
- **Daily anchors:** breakfast, lunch, dinner and a yoga class, each with a chime, a spoken reminder and a card to mark it done. You can move each within its window, but you cannot delete it.
- **Wind-down:** calmer breaks from the wind-down start time, and a warm-screen suggestion after sunset based on an approximate location.
- **Strain Index:** a score of how far today's typing and mouse rhythm deviates from your own 7-day baseline. It reads timing and counts only, never what you type.
- **Dashboard** with focus hours, breaks taken and skipped, hydration, the Strain Index trend and a plain insight, plus export to CSV or Markdown.

## Requirements

- Windows 10 or 11, 64-bit.
- To build: Node.js with pnpm, Rust stable (MSVC target), Visual Studio C++ Build Tools, and NSIS for the installer. `setup_prerequisites.ps1` installs them.

## Install

**[Download the latest installer](https://github.com/tarunabhdutta/aura-break/releases/latest)** (Windows and Android, version 1.5.2). The source below is an earlier version (1.2.0). To build it yourself:

1. Download this repository as a zip and unzip it, or `git clone` it.
2. Right-click `setup_prerequisites.ps1` and choose **Run with PowerShell** (once).
3. In PowerShell, in that folder, run:

   ```powershell
   pnpm install
   .\scripts\fetch_redist.ps1
   .\build_installer.ps1 -SkipSign
   ```

   `fetch_redist.ps1` downloads the Microsoft WebView2 and Visual C++ redistributables (about 240 MB) into `installer\redist\`. They are too large for this repository and are not committed. The script checks their size and Microsoft signature. See [installer/PREREQUISITES.txt](installer/PREREQUISITES.txt).
4. The build makes one installer, `dist\AuraBreak_OneClick_Installer_v1.2.0.exe`, and copies it with the portable zip into the folder `INSTALL AURA BREAK - one-click installers`. Double-click it. There are no questions: it installs for the current user (no administrator prompt), keeps the data of an earlier version, adds the shortcuts and opens the app. It works with no internet. To also build the wizard installer with options (portable target, restore from a backup, clean reinstall), run `.\build_installer.ps1 -SkipSign -Advanced`.

**Portable instead:** after building, run `.\make_portable.ps1`. It creates `dist\AuraBreak_Portable_v1.2.0.zip`. Unzip it anywhere and double-click `Start AURA BREAK.bat`. Data stays in the folder's `data` subfolder.

**Development run:** `pnpm tauri dev`.

### Android phone

The phone version has the valley, all 22 voiced sessions, the music, lanterns and levels, your day, and break reminders that arrive with the app closed. It cannot sense typing, so it reminds you on a timer. Everything stays on the phone.

1. Install the Android toolchain once (JDK 21 and Android SDK 35) and put its path in `mobile\build_apk.ps1`. Create a signing key with `python mobile\customize_android.py` after `npx cap add android` (inside `mobile`).
2. Run `.\mobile\build_apk.ps1`. It builds the phone web app (`npm run build:mobile`), packs it into the Android shell and signs the APK.
3. Copy `mobile\release\AuraBreak_v1.2.0.apk` to the phone, open it, and allow installs from that source. The signing key in `mobile\signing` must be kept: a phone only accepts an update signed with the same key.

The phone build replaces the desktop core with `src\mobile` (a small core that runs in the page and keeps its record in the phone's own storage). The desktop build contains none of it.

## Run

Open AURA BREAK from the Start Menu or desktop shortcut. On first run a seven-step setup covers body limits, coaching style and sensing. Closing the window hides it to the tray, and the coaching continues. Use **Quit** in the tray menu to stop it. AURA BREAK does not set itself to start with Windows.

## Uninstall

Windows Settings, **Apps**, **AURA BREAK**, **Uninstall**. The one-click uninstaller always keeps your data in `%APPDATA%\AuraBreak`; delete that folder to remove it too. For the portable version, delete its folder. On the phone, uninstall like any app.

## Where your data lives

`%APPDATA%\AuraBreak\data.sqlite`, or the `data` folder in the portable version. Exports are written beside it as `aura_export.csv` and `aura_export.md`. To back up, copy that file while the app is closed.

## Limits

- **Not medical advice.** The break and wellness protocols are educational. For any back, eye or health concern, consult a qualified professional.
- **Defaults suit late working hours:** work 11:00 to 03:00, wind-down from 01:30, firm coaching, and meal and yoga times in the migration. Work and wind-down times are editable, and meals and yoga move within their windows, under Settings.
- **Location is approximate.** It comes from the PC's time zone, with no setting to change it, so sunset times are rough.
- **The optional input lock needs administrator rights.** Windows ignores it when the app runs normally, so it then does nothing.
- **Memory:** the app and its WebView2 use about 250 MB of private memory (about 410 MB working set) in the tray, and about 1.5% of one CPU core. With the valley open it uses about 30% of one core. Measured on one PC.
- **Tests:** 13 unit tests, one of which decodes every shipped audio file. [QA_CHECKLIST.md](QA_CHECKLIST.md) is the manual checklist.
- The installer is not code-signed, so SmartScreen warns on first run.

More detail is in [docs/USER_GUIDE.md](docs/USER_GUIDE.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [DEVELOPER.md](DEVELOPER.md).

## Built with

Tauri 2, WebView2, React, Tailwind CSS, Framer Motion, Radix UI, SQLite (`rusqlite`) and `rodio`. Type is Marcellus and Manrope. The voice, most sounds and the eight location pictures were produced before the build and ship as plain files, so the app itself stays offline. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Screenshots

| First-run setup | Sound settings | Breathing break |
|---|---|---|
| ![First run](screenshots/01-first-run.png) | ![Settings](screenshots/03-settings.png) | ![Break](screenshots/04-breathing-break.png) |

## Licence

The code is open source under the [MIT licence](LICENSE). Audio, pictures, names and characters are not covered; see [ASSETS-LICENSE.md](ASSETS-LICENSE.md).
