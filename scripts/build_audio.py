"""Turn the generated master takes into the app's audio.

    python scripts/build_audio.py <folder of master mp3s>

Voice: src-tauri/assets/vo/<id>.ogg, one file per block of vo_scripts.txt, with each
[pause N] written in as real silence. One gain for the whole voice, so every line sits
at the same level. Also writes src/lib/vo_timing.json for the break screen.
Cues: assets/cues/*.wav. Ambient: assets/ambient/*.ogg, crossfaded into seamless loops.
Binaural tracks are synthesised here, as exact cycles, so they loop without a click.

Running guidance: scripts/vo_cues.py lays short spoken lines (masters/fill/<id>.mp3) into the quiet
stretches of every long session, so the guide keeps talking to the end. Rebuild only the voice with
    python scripts/build_audio.py <folder of master mp3s> --voice-only
The build refuses to continue if a cue would run over a line the base voice already speaks.

Sound-effect masters are named sfx_<name>__t<take>.mp3. The take that measures best is
used, and scripts/audio_picks.json records the choice. Name a take there to override it.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.signal import iirnotch, sosfiltfilt, tf2sos

sys.path.insert(0, str(Path(__file__).resolve().parent))
import vo_cues_rich as vo_cues  # 1.5.2: the rich set (183 lines); the lean set is scripts/vo_cues.py

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "src-tauri" / "assets"
SR = 44100
VOICE_LUFS, CUE_LUFS, AMBIENT_LUFS = -16.0, -18.0, -20.0
PEAK_CEILING = 10 ** (-1.0 / 20)
CUES = ["bowl", "bell", "chime_up", "chime_soft"]
AMBIENT_WITH_DRONE_CHECK = ["rain", "forest", "river"]
AMBIENT_TONAL = ["tanpura", "lofi"]


def decode(path, channels):
    cmd = ["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", str(channels), "-ar", str(SR), "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, channels).copy()


def encode(data, path, args):
    path.parent.mkdir(parents=True, exist_ok=True)
    channels = data.shape[1]
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", str(channels), "-ar", str(SR), "-i", "-", *args,
           "-map_metadata", "-1", "-bitexact", str(path)]
    subprocess.run(cmd, input=data.astype(np.float32).tobytes(), check=True)


def lufs(data):
    channels = data.shape[1]
    cmd = ["ffmpeg", "-hide_banner", "-nostats", "-f", "f32le", "-ac", str(channels), "-ar", str(SR), "-i", "-",
           "-af", "ebur128=framelog=quiet", "-f", "null", "-"]
    err = subprocess.run(cmd, input=data.astype(np.float32).tobytes(), capture_output=True).stderr.decode()
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", err)[-1])


def to_level(data, target):
    data = data * 10 ** ((target - lufs(data)) / 20)
    peak = float(np.abs(data).max())
    return data * (PEAK_CEILING / peak) if peak > PEAK_CEILING else data


def trim(data, floor=0.003, pad=0.06):
    """Cut the silence the voice model leaves around a line."""
    loud = np.where(np.abs(data).max(axis=1) > floor)[0]
    if not len(loud):
        return data
    margin = int(pad * SR)
    return data[max(0, loud[0] - margin): min(len(data), loud[-1] + margin)]


def fade(data, seconds=0.02):
    n = min(int(seconds * SR), len(data) // 2)
    ramp = np.linspace(0, 1, n)[:, None]
    data[:n] *= ramp
    data[-n:] *= ramp[::-1]
    return data


def parse_scripts():
    blocks, cur = {}, None
    for line in (ASSETS / "vo" / "vo_scripts.txt").read_text(encoding="utf-8").splitlines():
        line = line.strip()
        m = re.match(r"=== (\w+) ===", line)
        if m:
            cur = m.group(1)
            blocks[cur] = []
        elif cur and line and not line.startswith("#"):
            pause = re.match(r"\[pause (\d+)\]", line)
            blocks[cur].append(float(pause.group(1)) if pause else line)
    return blocks


EXTRA_BLOCKS = {"say_water"}   # lines added after the first release; they never move the shared voice level


def speech_spans(data, floor=0.003, merge=0.6):
    """Seconds (start, end) where the voice speaks. Gaps shorter than `merge` belong to the same line."""
    win = int(0.05 * SR)
    n = len(data) // win
    rms = np.sqrt((data[: n * win, 0].reshape(n, win) ** 2).mean(axis=1))
    spans, start = [], None
    for i, v in enumerate(rms > floor):
        if v and start is None:
            start = i
        if not v and start is not None:
            spans.append([start * 0.05, i * 0.05])
            start = None
    if start is not None:
        spans.append([start * 0.05, n * 0.05])
    out = []
    for sp in spans:
        if out and sp[0] - out[-1][1] < merge:
            out[-1][1] = sp[1]
        else:
            out.append(sp)
    return out


def load_fills(masters):
    """The running-guidance lines, levelled together to the voice level."""
    lines = vo_cues.all_lines()
    takes = {}
    for text, tid in lines.items():
        path = masters / "fill" / f"{tid}.mp3"
        if not path.exists():
            raise SystemExit(f"missing fill take {path.name} for line: {text!r}")
        takes[tid] = fade(trim(decode(path, 1)))
    gain = 10 ** ((VOICE_LUFS - lufs(np.concatenate(list(takes.values())))) / 20)
    return {tid: t * gain for tid, t in takes.items()}


def lay_fills(vid, data, fills):
    """Place the session's cues into `data`. Raises if a cue would run over speech or over another cue."""
    cues = vo_cues.CUES.get(vid)
    if not cues:
        return data
    base = speech_spans(data)
    placed, problems = [], []
    for t, text in cues:
        take = fills[vo_cues.take_id(text)]
        a, b = t, t + len(take) / SR
        if b > len(data) / SR - 0.2:
            problems.append(f"{vid} @{t}: {text!r} runs past the end of the session voice ({len(data)/SR:.1f}s)")
        for s0, s1 in base:
            if a < s1 + 0.25 and b > s0 - 0.25:
                problems.append(f"{vid} @{t}-{b:.1f}: {text!r} runs over the base voice line at {s0:.1f}-{s1:.1f}")
        for (a2, b2, t2) in placed:
            if a < b2 + 0.2 and b > a2 - 0.2:
                problems.append(f"{vid} @{t}-{b:.1f}: {text!r} runs over the cue {t2!r} at {a2:.1f}-{b2:.1f}")
        placed.append((a, b, text))
    if problems:
        raise SystemExit(chr(10).join(problems))
    out = data.copy()
    for (a, b, text) in placed:
        take = fills[vo_cues.take_id(text)]
        i = int(a * SR)
        out[i: i + len(take)] += take
    return out


def build_voice(masters):
    blocks = parse_scripts()
    takes = {}
    for vid, parts in blocks.items():
        n = 0
        for part in parts:
            if isinstance(part, str):
                n += 1
                takes[(vid, n)] = fade(trim(decode(masters / f"{vid}__{n:02d}.mp3", 1)))
    long_lines = np.concatenate([t for (vid, _), t in takes.items() if len(t) > 2 * SR and vid not in EXTRA_BLOCKS])
    gain = 10 ** ((VOICE_LUFS - lufs(long_lines)) / 20)
    fills = load_fills(masters)
    timing = {}
    for vid, parts in blocks.items():
        out, n = [], 0
        for part in parts:
            if isinstance(part, str):
                n += 1
                out.append(takes[(vid, n)] * gain)
                if n < sum(isinstance(p, str) for p in parts):
                    out.append(np.zeros((int(0.25 * SR), 1)))
            else:
                out.append(np.zeros((int(part * SR), 1)))
        data = np.concatenate(out)
        data = lay_fills(vid, data, fills)
        data = np.clip(data, -PEAK_CEILING, PEAK_CEILING)
        encode(data, ASSETS / "vo" / f"{vid}.ogg", ["-c:a", "libvorbis", "-q:a", "3"])
        timing[vid] = round(len(data) / SR, 2)
    (ROOT / "src" / "lib" / "vo_timing.json").write_text(json.dumps(timing, indent=1) + chr(10), encoding="utf-8")
    cues = sum(len(c) for c in vo_cues.CUES.values())
    print(f"voice: {len(timing)} files, {sum(timing.values()) / 60:.1f} min, {cues} running-guidance cues laid in")


def takes_of(masters, name):
    return sorted(masters.glob(f"sfx_{name}__t*.mp3"))


def steady_tones(mono):
    """Frequencies held at one narrow peak all the way through (a model artefact in ambience)."""
    size = 8192
    frames = np.lib.stride_tricks.sliding_window_view(mono, size)[:: size // 2]
    spec = 20 * np.log10(np.abs(np.fft.rfft(frames * np.hanning(size), axis=1)) + 1e-9)
    freqs = np.fft.rfftfreq(size, 1 / SR)
    found = []
    for i in np.where((freqs > 60) & (freqs < 1500))[0]:
        around = np.concatenate([spec[:, i - 12: i - 3], spec[:, i + 4: i + 13]], axis=1).mean(axis=1)
        if np.mean(spec[:, i] - around > 9) > 0.8:
            if not found or freqs[i] - found[-1] > 12:
                found.append(float(freqs[i]))
    return found


def notch(data, freqs):
    for f in freqs:
        b, a = iirnotch(f / (SR / 2), 12)
        data = sosfiltfilt(tf2sos(b, a), data, axis=0).astype(np.float32)
    return data


def cue_score(path):
    """Best cue: clean silence at the tail, and no burst above its own strike."""
    d = decode(path, 1)[:, 0]
    tail = float(np.sqrt(np.mean(d[-int(0.25 * SR):] ** 2)) + 1e-9)
    return 20 * np.log10(tail / (np.abs(d).max() + 1e-9))


def ambient_score(path, check_drone):
    """Best ambience: steadiest level over time, fewest stray tones."""
    d = decode(path, 1)[:, 0]
    size = SR // 2
    rms = np.sqrt(np.mean(d[: len(d) // size * size].reshape(-1, size) ** 2, axis=1)) + 1e-9
    wobble = float(np.std(20 * np.log10(rms)))
    return wobble + (2.0 * len(steady_tones(d)) if check_drone else 0)


def pick(masters, picks, name, score):
    if name in picks:
        return masters / picks[name]
    best = min(takes_of(masters, name), key=score)
    picks[name] = best.name
    return best


def seamless(data, seconds=2.0):
    n = int(seconds * SR)
    ramp = np.sqrt(np.linspace(0, 1, n))[:, None]
    head, body, tail = data[:n], data[n:-n], data[-n:]
    return np.concatenate([tail * ramp[::-1] + head * ramp, body])


def build_sfx(masters):
    picks_file = ROOT / "scripts" / "audio_picks.json"
    picks = json.loads(picks_file.read_text()) if picks_file.exists() else {}
    for name in CUES:
        data = decode(pick(masters, picks, name, cue_score), 2)
        data = trim(data, floor=0.002)
        data[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
        encode(to_level(data, CUE_LUFS), ASSETS / "cues" / f"{name}.wav", ["-c:a", "pcm_s16le"])
    for name in AMBIENT_WITH_DRONE_CHECK + AMBIENT_TONAL:
        check = name in AMBIENT_WITH_DRONE_CHECK
        data = decode(pick(masters, picks, name, lambda p: ambient_score(p, check)), 2)
        if check:
            tones = steady_tones(data.mean(axis=1))
            if tones:
                print(f"  {name}: notched {[round(t) for t in tones]} Hz")
                data = notch(data, tones)
        encode(to_level(seamless(data), AMBIENT_LUFS), ASSETS / "ambient" / f"{name}.ogg",
               ["-c:a", "libvorbis", "-q:a", "4"])
    picks_file.write_text(json.dumps(picks, indent=1) + "\n")
    print(f"sfx: {len(CUES)} cues, {len(AMBIENT_WITH_DRONE_CHECK + AMBIENT_TONAL)} ambiences")


def build_binaural():
    seconds = 60
    t = np.arange(seconds * SR) / SR
    rng = np.random.default_rng(7)
    # Soft noise bed: filtered in the frequency domain, so it wraps round without a seam.
    spec = np.fft.rfft(rng.standard_normal(len(t)))
    spec /= np.sqrt(np.maximum(np.fft.rfftfreq(len(t), 1 / SR), 20)) * np.maximum(np.fft.rfftfreq(len(t), 1 / SR) / 900, 1) ** 2
    bed = np.fft.irfft(spec, len(t))
    bed = bed / np.abs(bed).max()
    for name, carrier, beat in [("binaural_focus", 220, 14), ("binaural_recovery", 180, 7), ("binaural_rest", 136, 3)]:
        left = np.sin(2 * np.pi * carrier * t)
        right = np.sin(2 * np.pi * (carrier + beat) * t)
        pulse = 0.85 + 0.15 * np.sin(2 * np.pi * beat * t)
        data = np.stack([left * pulse * 0.5 + bed * 0.5, right * pulse * 0.5 + bed * 0.5], axis=1)
        encode(to_level(data, AMBIENT_LUFS), ASSETS / "ambient" / f"{name}.ogg", ["-c:a", "libvorbis", "-q:a", "3"])
    print("binaural: 3 loops")


if __name__ == "__main__":
    src = Path(sys.argv[1])
    build_voice(src)
    if "--voice-only" not in sys.argv:
        build_sfx(src)
        build_binaural()
