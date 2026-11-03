# AURA BREAK — Developer Guide

## Stack
- **Shell:** Tauri 2 (Rust core + WebView2).
- **Frontend:** React 18 + TypeScript + Tailwind + Framer Motion + Radix UI.
- **DB:** SQLite via `rusqlite` (statically linked, `bundled` feature).
- **Audio:** `rodio`, playing pre-rendered files. There is no camera sensing.
- **Installer:** NSIS.

## Layout
```
src/                React app (screens/, components/, lib/ipc.ts)
src-tauri/src/       Rust core — one file per subsystem (see lib.rs)
src-tauri/migrations/ SQLite schema
src-tauri/assets/    audio: vo/, cues/, ambient/
installer/           NSIS script; redists fetched by scripts/fetch_redist.ps1
scripts/             audio mastering, manifest, offline-validation
```

## Build & run (dev)
```powershell
.\setup_prerequisites.ps1     # once — installs Rust/Node/pnpm/NSIS
pnpm install
pnpm tauri dev                # hot-reload dev build
.\scripts\fetch_redist.ps1     # once, about 240 MB, Microsoft redistributables
.\build_installer.ps1 -SkipSign # produces dist\AuraBreak_Setup_*.exe
.\make_portable.ps1           # produces the portable zip
```

## The golden rule
**No network code, ever.** Do not add an HTTP client crate, a fetch call,
an analytics SDK, or an auto-updater. The CSP and the absent `http`
allowlist in `tauri.conf.json` are deliberate. Any PR that adds a network
dependency must be rejected.

---

## How to add a new YOGA POSE / MOVEMENT

1. **Add the protocol** in `src-tauri/src/content.rs` — append a `Protocol`
   to `PACK`:
   ```rust
   Protocol { id: "move.newpose", name: "New Pose", category: Category::Move,
       duration_s: 120, lumbar_safe: true,          // <-- set honestly
       contraindication: "…", mechanism: "… (cite the physiology)",
       allowed_hours: (0, 24),
       vo_asset: "vo/move_newpose.ogg", demo_asset: "move_newpose" },
   ```
   - `lumbar_safe: false` excludes it for users with a back limitation.
2. **Add the demo** — add pose keyframes under the `demo_asset` name in
   `src/components/DemoFigure.tsx`. Check it on the `#/demo-sheet` page in
   `pnpm tauri dev`.
3. **Add the voice-over** — add a block to `assets/vo/vo_scripts.txt`, record its
   lines as master mp3s, and run `python scripts/build_audio.py <masters folder>`
   (see ASSET_SPEC.md).
4. (Optional) reference the id in `content::select` if it should be
   auto-chosen for a specific context.
5. Rebuild — `generate_manifest.ps1` will pick up the new assets.

## How to add a new BREATHWORK protocol

1. Add a `Protocol` with `category: Category::Breath` in `content.rs`.
2. **Add its pacer pattern** in `src/components/BreathingPacer.tsx` —
   extend the `PATTERNS` map with the inhale/hold/exhale seconds:
   ```ts
   "breath.newone": [inhale(5), exhale(5)],
   ```
3. Mind the time window: stimulating breaths (like Kapalabhati) must keep
   `allowed_hours` ending by 20 so the engine never offers them at night.
4. Add VO + rebuild.

## The phone build
`npm run build:mobile` builds the same screens with the desktop core swapped for `src/mobile` (aliases in `vite.mobile.config.ts`, flag `VITE_MOBILE` in `.env.mobile`). `mobile\build_apk.ps1` then packs it into the Android shell with Capacitor and signs the APK. A new command added to `src/lib/ipc.ts` needs a matching entry in `src/mobile/backend.ts`.

## Adding an ambient track
Add a master to `build_audio.py`, or drop a seamless-looping `.ogg` in
`src-tauri/assets/ambient/` at −20 LUFS, and add its id to the ambient picker
in `Settings.tsx`.
`audio_player::set_ambient` handles looping playback.

---

## Key concepts to know before changing the engine
- **Strain Index** (`strain_engine.rs`) scores *deviation from a learned
  7-day baseline*, not absolute values. Don't hard-code thresholds against
  raw keystroke rates.
- **Critical vs normal breaks** (`break_engine.rs`): `critical_reason`
  ("eye"/"lumbar") bypasses Flow Guard. Keep that.
- **Routine anchors** are editable but mandatory — never let an edit escape
  `clamp_anchor_time`, and never make a `mandatory` row deletable.
- The **1 Hz tick** in `scheduler.rs` is the single source of time. Add new
  periodic logic there, gated by `second % N`.

## IPC
Commands live in `ipc.rs`, registered in `lib.rs`'s `invoke_handler!`.
When you add one, mirror its types in `src/lib/ipc.ts`. Events use
`app.emit("namespace://name", payload)` and `on()` on the React side.
