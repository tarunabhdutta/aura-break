# AURA BREAK — Developer Guide

## Stack
- **Shell:** Tauri 2 (Rust core + WebView2).
- **Frontend:** React 18 + TypeScript + Tailwind + Framer Motion + Radix UI.
- **DB:** SQLite via `rusqlite` (statically linked, `bundled` feature).
- **Audio:** `rodio`. **TTS:** Piper, to be added under `src-tauri/assets/tts/` (not in this repository). **CV:** a stub behind the `vision` feature; MediaPipe is not integrated.
- **Installer:** NSIS.

## Layout
```
src/                React app (screens/, components/, lib/ipc.ts)
src-tauri/src/       Rust core — one file per subsystem (see lib.rs)
src-tauri/migrations/ SQLite schema
src-tauri/assets/    media: vo/ scripts here; demo/, ambient/, cues/, tts/ to be produced
installer/           NSIS script; redists fetched by scripts/fetch_redist.ps1
scripts/             manifest + offline-validation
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
       vo_asset: "vo/move_newpose.wav", demo_asset: "demo/move_newpose.apng" },
   ```
   - `lumbar_safe: false` excludes it for users with a back limitation.
2. **Add the demo** — a looping vector silhouette APNG at
   `src-tauri/assets/demo/move_newpose.apng`.
3. **Add the voice-over** — write the script, render it to
   `src-tauri/assets/vo/move_newpose.wav` (see TTS below), normalize to
   −16 LUFS.
4. (Optional) reference the id in `content::select` if it should be
   auto-chosen for a specific context.
5. Rebuild — `generate_manifest.ps1` will pick up the new assets.

## How to add a new BREATHWORK protocol

1. Add a `Protocol` with `category: Category::Breath` in `content.rs`.
2. **Add its pacer pattern** in `src/components/BreathingPacer.tsx` —
   extend the `PATTERNS` map with the inhale/hold/exhale seconds:
   ```ts
   "breath.newone": [
     { label: "Inhale", secs: 5, color: "#4fd1c5" },
     { label: "Exhale", secs: 5, color: "#2a4a6b" },
   ],
   ```
3. Mind the time window: stimulating breaths (like Kapalabhati) must keep
   `allowed_hours` ending by 20 so the engine never offers them at night.
4. Add VO + rebuild.

## How to add a new TTS VOICE

1. Obtain a Piper voice model (`.onnx` + `.onnx.json`) — MIT/PD licensed.
2. Drop it in `src-tauri/assets/tts/voices/<name>.onnx`.
3. Update `tts_engine.rs` `piper_paths()` to resolve the new voice, or
   make it read the `voice` setting key and map names → files.
4. Pre-render the fixed break scripts to WAV at build time with that voice
   (a build step calling `piper.exe`), so playback stays zero-latency.
5. Add the voice to the onboarding/settings voice picker in React.
6. Update `THIRD_PARTY_NOTICES.md` with the voice's attribution.

## Adding an ambient track
Drop a seamless-looping `.ogg` in `src-tauri/assets/ambient/`, normalize to
−16 LUFS, and add its id to the ambient picker in `Settings.tsx`.
`audio_player::set_ambient` handles looping playback.

---

## Key concepts to know before changing the engine
- **Strain Index** (`strain_engine.rs`) scores *deviation from a learned
  7-day baseline*, not absolute values. Don't hard-code thresholds against
  raw keystroke rates.
- **Critical vs normal breaks** (`break_engine.rs`): `critical_reason`
  ("eye"/"lumbar") bypasses Flow Guard and enters at Tier 2. Keep that.
- **Routine anchors** are editable but mandatory — never let an edit escape
  `clamp_anchor_time`, and never make a `mandatory` row deletable.
- The **1 Hz tick** in `scheduler.rs` is the single source of time. Add new
  periodic logic there, gated by `second % N`.

## IPC
Commands live in `ipc.rs`, registered in `lib.rs`'s `invoke_handler!`.
When you add one, mirror its types in `src/lib/ipc.ts`. Events use
`app.emit("namespace://name", payload)` and `on()` on the React side.
