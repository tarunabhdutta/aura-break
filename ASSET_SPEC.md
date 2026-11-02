# AURA BREAK: Audio and Demos

Everything the app plays lives under `src-tauri/assets/` and is bundled into the installer. The build's `generate_manifest.ps1` records a SHA-256 of every file.

```
src-tauri/assets/
├─ vo/         voice sessions and prompts (OGG), with vo_scripts.txt
├─ cues/       bowl, bell, chime_up, chime_soft (WAV)
├─ ambient/    looping backgrounds (OGG)
└─ manifest.sha256   (generated at build time)
```

## Voice

- **Source text:** `assets/vo/vo_scripts.txt`, one `=== id ===` block per file. `[pause N]` is N seconds of silence.
- **Recording:** a calm female voice in ElevenLabs, one mp3 per line between pauses, named `<id>__<nn>.mp3`.
- **Mastering:** `python scripts/build_audio.py <masters folder>` writes one OGG per block with the pauses in place, at one gain for the whole voice (−16 LUFS), and writes `src/lib/vo_timing.json`.
- **Names:** a session's file must match its `vo_asset` in `content.rs`. A unit test fails if one is missing.

## Cues and backgrounds

Masters are named `sfx_<name>__t<take>.mp3`. `build_audio.py` measures each take and uses the best, and records the choice in `scripts/audio_picks.json`. Name a take there to override it.

| File | Use |
|---|---|
| `cues/bowl.wav` | Micro break |
| `cues/bell.wav` | Short and long breaks |
| `cues/chime_up.wav` | Session complete |
| `cues/chime_soft.wav` | Wind-down, meals, yoga |
| `ambient/rain, forest, river` | Nature backgrounds. Steady hums are notched out, and each is crossfaded into a seamless loop |
| `ambient/valley_ridge, valley_lake, valley_terrace` | Music beds for eye, breath and movement breaks. Each is the steadiest stretch of a longer take, crossfaded into a seamless loop by `build_music.py` |
| `ambient/valley_theme` | The dashboard's valley theme. It keeps its whole length and is crossfaded into a loop by `build_music.py` |
| `ambient/tanpura, lofi` | Tonal backgrounds, crossfaded into a seamless loop |
| `ambient/binaural_focus, recovery, rest` | 14, 7 and 3 Hz beats, synthesised by `build_audio.py` as exact cycles |

Cues sit at −18 LUFS and backgrounds at −20 LUFS. The peak ceiling is −1 dBFS.

## Demos

Demos are drawn live on canvas, in `src/components/DemoFigure.tsx`: a teal (`#4fd1c5`) body of light with amber (`#f0b54f`) on the part that matters, moved between pose keyframes. They need no files. Breathing sessions use the lotus in `src/components/BreathingPacer.tsx`.

## Location pictures

Eight 2400 x 1340 JPEGs at quality 88 in `src/assets/world/`, 3.7 MB in all: valley (morning, dusk, night), ridge, lake, terrace, sanctum and study. They are mapped by `src/world/plates.ts`.
