# AURA BREAK: QA & Acceptance Checklist

## A. 10-Step Manual Offline-Install Test

Run on a **firewall-isolated** machine or VM. `scripts\offline_validation.ps1`
automates steps 2–6; this is the human walkthrough.

1. **Disconnect** — disable all network adapters; set firewall outbound = Block.
2. **Install** — double-click `AuraBreak_Setup_v1.0.0_offline.exe` → UAC (all-users)
   or no UAC (just-me) → progress bar completes. No "downloading…" text appears.
3. **Verify install** — `aura-break.exe`, `assets\`, `manifest.sha256` exist in
   the install dir; Start-menu shortcut present.
4. **Launch** — app cold-starts < 1.5 s; tray ring appears; onboarding shows.
5. **Verify offline at runtime** — `netstat -bn` shows aura-break.exe with **no**
   non-loopback remote endpoints. `Get-NetTCPConnection -OwningProcess <pid>` empty.
6. **Exercise features** — trigger a break, run a breathing pacer, log hydration,
   open dashboard, change a routine anchor, export CSV. All work, no network.
7. **Uninstall** — Add/Remove Programs → uninstall → choose **Keep my data** →
   app files gone, `%APPDATA%\AuraBreak\data.sqlite` retained.
8. **Reinstall** — re-run the same `.exe` → installer detects prior data →
   choose **Upgrade** → settings/history still present.
9. **Restore test** — copy `data.sqlite` aside, uninstall with data removed,
   reinstall, copy the file back with the app closed → history reappears.
10. **Portable test** — unzip the portable build to a USB drive; move the drive to
    a second offline PC; launch from the drive; data folder travels with it.

Repeat the install on: (a) your development PC, (b) a clean VM, (c) a portable SSD —
each must pass with zero internet.

## B. Smoke Test — Simulated 16-Hour Day

There is no clock override, so this table is checked live or by the unit tests
for day phases. `AURABREAK_TEST_MICRO_S=25` makes eye breaks come every 25 seconds.

| Time point | Expected |
|---|---|
| 10:45 cold start | Tray ring, morning light card |
| 11:52 micro-break | 20-20-20 fires; deferred if DCC fullscreen+input |
| 14:00 lunch anchor | Chime, spoken line, card with Done and Later |
| 15:30–16:30 yoga | "Start yoga class" confirm → nudges suspended, no skip penalty |
| 16:42 winter sunset | Warm-screen suggestion card |
| 18:00 90-min mark | `move.backext` (standing back-extension), NOT a forward fold |
| 21:00 dinner anchor | Card; urgent reminder if missed by 22:45 |
| 23:00 render starts | After 2 minutes of a render program with high load, a long recovery is offered with its spoken line |
| 01:30 | WIND_DOWN state; kapalabhati absent from pool |
| 02:30 | 4-7-8 offered; "land earlier tomorrow" message |
| Irregular 1 h away | Auto-classified long break, no penalty |

## C. Performance Budget Verification

| Metric | Budget | How to measure | Pass |
|---|---|---|---|
| Idle CPU | < 1% | Task Manager / `Get-Counter` over 5 min idle | ☐ |
| Resident RAM | < 250 MB | Task Manager → Working Set | ☐ |
| Cold start | < 1.5 s | stopwatch from launch to tray ring | ☐ |
| Notification latency | < 200 ms | break due → cue line in the log | ☐ |
| Outbound sockets (runtime) | 0 | `netstat -bn`, `offline_validation.ps1` | ☐ |
| Outbound sockets (install) | 0 | `offline_validation.ps1` step 4 | ☐ |
| Audio cues | −18 LUFS, no clipping | loudness meter on every WAV in assets\cues | ☐ |
| Sound | voice, cue and ambient audible, ambient dips under voice | listen to a full session | ☐ |
| Every screen keyboard-navigable | yes | Tab through tray menu, HUD, break, dashboard | ☐ |
| Integrity check | logs a tampered asset | flip one byte in an asset → error in the log, app still runs | ☐ |

## D. Acceptance Gate

Ship only when **all of A, B, C pass** AND `offline_validation.ps1` exits 0
on both a clean VM and a portable-SSD install.
