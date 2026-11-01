# AURA BREAK Architecture

For how to add poses, breathing patterns and ambient tracks, see [DEVELOPER.md](../DEVELOPER.md). The audio is described in [ASSET_SPEC.md](../ASSET_SPEC.md), and the manual test plan is in [QA_CHECKLIST.md](../QA_CHECKLIST.md).

## Stack

- **Shell:** Tauri 2, a Rust core with a WebView2 window.
- **Front end:** React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Radix UI.
- **Database:** SQLite through `rusqlite` (bundled).
- **Audio:** `rodio`, playing pre-rendered voice, cue and ambient files.
- **GPU sensing:** `nvml-wrapper`, on by default as the `render-gpu` feature.
- **Installer:** NSIS, a hand-written script in `installer/aura-break.nsi`.

## Structure

```
src/screens/          Onboarding, Dashboard, Settings, Hud, BreakScreen, Library, LogBreak
src/components/       BreathingPacer (the lotus), DemoFigure (the body of light), both drawn live on canvas
src/world/            the valley: plates, Scene, Particles, AuraWisp (the guide), journey (levels), ui, canvas
src/assets/world/     eight location pictures, 2400 px JPEG
src/lib/ipc.ts        typed wrapper for commands and events
src-tauri/src/        one file per subsystem:
  scheduler.rs        the 1 Hz tick, the single source of time
  break_engine.rs     queueing and tiers, critical breaks
  strain_engine.rs    Strain Index from a 7-day baseline
  content.rs          the protocol library
  circadian.rs        sunset and wind-down, location from time zone
  input_dynamics.rs   keyboard and mouse timing and counts
  idle_monitor.rs     idle time
  window_watcher.rs   full-screen and creative application detection
  render_detector.rs  CPU and GPU busy detection
  notifier.rs         tray and escalation ladder
  audio_player.rs     audio thread: voice, cues, ducked ambient with fades
  manifest_verify.rs  checks assets against a SHA-256 manifest
  db.rs, ipc.rs       storage and commands
src-tauri/migrations/ SQLite schema and defaults
src-tauri/assets/     voice (vo/), cues (cues/), backgrounds (ambient/)
installer/            NSIS script, licence text, redist instructions
scripts/              audio mastering, redist download, manifest, offline validation
```

## Data flow

1. Sensors (input dynamics, idle, window watcher, render detector) update shared state on their own threads.
2. Every second, `scheduler.rs` advances the state machine, gating periodic work with `second % N`.
3. `strain_engine.rs` scores deviation from the baseline. `break_engine.rs` queues a break from the cycle, anchors, strain and circadian state.
4. `content.rs` selects a protocol from limitations, time of day and context.
5. `notifier.rs` plays the cue and spoken line, then climbs the ladder. It opens the HUD and break windows itself and destroys them when a break ends, so the next break always gets a fresh window. A break fires once, because the engine leaves Focus the moment it is queued.
6. Outcomes go to SQLite and feed the dashboard.

Data lives in `%APPDATA%\AuraBreak\data.sqlite`. Setting `AURABREAK_PORTABLE_DATA` to a folder redirects it, and the portable launcher sets it to its own `data` folder.

## Key decisions and why

- **No network code.** There is no HTTP client, analytics or updater, the content security policy is strict, and `scripts/offline_validation.ps1` checks for this. Any change adding a network dependency must be rejected.
- **Strain is relative.** It scores deviation from your own baseline, because raw keystroke rates mean little across people.
- **Critical breaks bypass flow guard.** `critical_reason` ("eye" or "lumbar") skips Flow Guard.
- **No camera.** Fatigue is read from input timing only. Webcam sensing was removed as impractical.
- **Voice is pre-rendered.** Sessions ship as plain audio so playback needs no engine and no network. `[pause N]` tags in `vo_scripts.txt` become real silence at mastering, and `vo_timing.json` makes sure a session never ends before its voice.
- **Anchors are editable but mandatory.** Every edit passes through `clamp_anchor_time`, and a mandatory row cannot be deleted.
- **Input sensing reads timing and counts,** never key values.
- **An offline installer.** The NSIS script embeds the WebView2 and Visual C++ redistributables so install needs no internet. That adds about 240 MB. They are not in git. `scripts/fetch_redist.ps1` downloads them from Microsoft and checks size and signature.
- **The world sleeps when nobody can see it.** A hidden WebView2 window keeps animating, which cost 43% of one CPU core in the tray. `useWindowAwake` in `App.tsx` takes the whole page down while the main window is hidden, which brought that to about 1.5%.
- **Pictures, then code.** The eight plates are the only pictures. Everything that moves on top of them (Aura, particles, flames, lanterns, guides) is drawn live, so the animation needs no video files and no network. `Scene.tsx` keeps overlays pinned to image percent, so a hotspot stays on its place at any window size.
- **Lanterns never punish.** The count only rises. A missed break takes nothing away, because a wellness app must not add guilt.
- **Location comes from the PC clock.** `circadian::resolve_location` uses the time zone for longitude and a fixed latitude of 20 degrees unless stored settings override them. There is no location screen.

## Known gaps

- `manifest_verify` logs a failure and continues rather than refusing to start. It skips in dev builds, which have no manifest.
- `BlockInput`, behind the optional lockout, needs administrator rights, so it does nothing in a normal run.
- Few onboarding answers are collected. "Your day" and "What matters most" are explanations only.

## Build

```powershell
.\setup_prerequisites.ps1        # once
pnpm install
pnpm tauri dev                   # development
.\scripts\fetch_redist.ps1       # once, about 240 MB
.\build_installer.ps1 -SkipSign  # dist\AuraBreak_Setup_v<version>_offline.exe
.\make_portable.ps1              # dist\AuraBreak_Portable_v<version>.zip
```

Without the redistributables, `build_installer.ps1` stops at once and names `fetch_redist.ps1`.

Before a public build, set `$env:RUSTFLAGS = "--remap-path-prefix=$env:USERPROFILE=~"` so local folder paths stay out of the binary.

## Test

- `cargo test --lib` in `src-tauri`: 13 unit tests covering location and day phases, the break clock, snooze, protocol rotation and limits, render-program matching, and that every shipped audio file decodes.
- `AURABREAK_PORTABLE_DATA`, `AURABREAK_TEST_WINDOWED`, `AURABREAK_TEST_QUIET` and `AURABREAK_TEST_MICRO_S` let a build run on temporary data, in a normal window, muted and with a short break interval, for end-to-end checks.
- `pnpm build`: type-checks and bundles the front end.
- `scripts/offline_validation.ps1` and `QA_CHECKLIST.md`: manual verification of an installed build.

## Release

Build the installer, follow `QA_CHECKLIST.md` on a clean machine, and attach the installer as a release asset. It is about 240 MB, so it belongs in a release and not in git. A code-signing certificate can be used by omitting `-SkipSign`.

## Lessons

- **A plain `cargo build` loads the dev server.** Without `tauri/custom-protocol` the release exe looks for `localhost:1420` and shows a connection error. `build_installer.ps1` passes the feature.
- **Tauri 2 needs a capability file for events.** Without `src-tauri/capabilities/default.json`, `listen` is refused, and the dashboard's live tick and tray navigation silently do nothing.
- **Only a packaged run finds these.** Both faults above passed every build step, and appeared only when the built exe was started.
- **Generated files and redistributables stay out of git.** The redistributable folder holds a README and instructions only.
- **Do not hard-code a place.** Location defaults now come from the PC clock.
- **Test the whole day, not the moment.** A wrong `||` made wind-down last all day, which only a run at noon showed. A fragment like `ame` in a process list matched `GameBar`, and a CPU reading taken once on a new `System` is meaningless, which together offered false render breaks.
- **Docs must match the repository.** State plainly what is stubbed or missing, because a reader cannot tell from a feature list.
