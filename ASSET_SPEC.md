# AURA BREAK — Asset Specification

Everything the app plays or shows. All assets live under
`src-tauri/assets/` and are bundled into the installer. The build's
`generate_manifest.ps1` SHA-256s every file here.

```
src-tauri/assets/
├─ vo/         voice-over WAVs  (rendered from vo_scripts.txt)
├─ demo/       pose/drill demo animations (APNG + MP4)
├─ ambient/    looping background tracks (OGG)
├─ cues/       short notification sounds (WAV)
├─ tts/        Piper engine + voice model
└─ manifest.sha256   (generated at build time)
```

General audio rule: **−16 LUFS integrated, true-peak ≤ −1 dBTP, no
clipping.** Normalize with `ffmpeg -i in.wav -af loudnorm=I=-16:TP=-1 out.wav`.

---

## 1. Voice-Over (`assets/vo/*.wav`)

- **Source:** `assets/vo/vo_scripts.txt` → render with `scripts/render_vo.ps1`.
- **Engine:** Piper, calm female English voice.
- **Format:** WAV, 22050 Hz mono (Piper native), −16 LUFS.
- **Files:** one per `=== id ===` block — `eye_202020.wav`, `breath_box.wav`,
  `move_backext.wav`, … (24 total). Names must match `content.rs` `vo_asset`.

## 2. Demo Animations (`assets/demo/*.apng` + `*.mp4`)

Minimalist **vector silhouette** loops — a single line-figure performing the
movement. Aesthetic = cinema HUD.

| Spec | Value |
|---|---|
| Style | Single teal (`#4fd1c5`) line-figure, side profile, on transparent/dark |
| Canvas | 480 × 480 px, transparent background (APNG) |
| Loop | Seamless; one full movement cycle, 3–6 s |
| Frame rate | 24 fps |
| Formats | `name.apng` (primary, transparent) + `name.mp4` (H.264 fallback) |
| Accent | Optional amber (`#f0b54f`) motion-arc trail showing the path |
| File size | Target < 1.5 MB APNG per clip |

**Special overlays:**
- `move_backext`, `move_catcow` — include a thin **spine-curve highlight**
  so the safe range of motion reads clearly.
- `pacer.apng` — a plain expanding/contracting ring (used by all breath
  protocols and `eye_palming`, where the eyes are closed).
- `candle.apng` — a softly flickering candle flame (for `eye_trataka`).
- `ambient.apng` — a slow dark gradient shimmer (meditation tracks).

**Required demo files** (match `content.rs` `demo_asset`):
`eye_202020, eye_figure8, eye_blink, move_backext, move_catcow, move_wrist,
move_neck, move_shoulder, move_chestopen, move_legsup, move_twist` — plus the
shared `pacer`, `candle`, `ambient`.

Production options: animate in After Effects / Blender grease-pencil and
export APNG, or hand off these specs to a motion artist. They are
work-for-hire / self-made — no stock licensing.

## 3. Ambient Tracks (`assets/ambient/*.ogg`)

Seamless loops, OGG Vorbis q6, 44.1 kHz stereo, −16 LUFS, 3–10 min each.

| File | Description |
|---|---|
| `tanpura.ogg` | Tanpura drone in C# — steady, non-distracting |
| `rain.ogg` | Gentle rain (no thunder) |
| `forest.ogg` | Forest birdsong, daytime |
| `lofi.ogg` | Soft instrumental lo-fi, no vocals |
| `river.ogg` | Flowing water, neutral |
| `binaural_focus.ogg` | 14 Hz beta binaural+isochronic blend |
| `binaural_recovery.ogg` | 7 Hz theta blend |
| `binaural_rest.ogg` | 3 Hz delta blend |

Sourcing: CC0 (Freesound CC0 / Pixabay) or self-recorded. Binaural tracks
are **generated** by pure-tone synthesis at build — no licensing. `silence`
is handled in code (no file needed).

## 4. Notification Cues (`assets/cues/*.wav`)

WAV, 44.1 kHz, < 2 s, −16 LUFS, gentle attack/release (no harsh transient).

| File | Use |
|---|---|
| `bowl.wav` | Single Tibetan singing-bowl strike — micro-break |
| `bell.wav` | Soft two-note bell — short/long break |
| `chime_up.wav` | Rising 3-note — break complete |
| `chime_soft.wav` | Low single tone — wind-down |

## 5. TTS Engine (`assets/tts/`)

| File | Notes |
|---|---|
| `piper.exe` | Piper TTS binary (Windows x64). License: MIT |
| `voices/en_female.onnx` + `.onnx.json` | Piper voice model. MIT / public-domain |

Download Piper + a calm female English voice from the Piper project;
place here. Used both at build (pre-render VO) and at runtime (dynamic
strings). Document the exact voice in `THIRD_PARTY_NOTICES.md`.

---

## Build-time checklist

1. Place `piper.exe` + voice in `assets/tts/`.
2. `.\scripts\render_vo.ps1` → fills `assets/vo/`.
3. Normalize every `vo/` and `cues/` WAV to −16 LUFS.
4. Drop ambient OGGs into `assets/ambient/` (generate binaural ones).
5. Place demo APNG/MP4 files in `assets/demo/`.
6. `build_installer.ps1` runs `generate_manifest.ps1` automatically.
