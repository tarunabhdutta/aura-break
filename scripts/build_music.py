"""Turn the generated music takes into the app's background beds.

    python scripts/build_music.py <folder of music wavs>

Each bed is cut from the steadiest stretch of the take that measures best, then crossfaded
into a seamless loop and levelled like the other backgrounds. The choice is written to
scripts/music_picks.json. Name a take there to override it.

Takes are named APP-0n_<name>__a.wav and __b.wav. The valley theme keeps its whole length.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "src-tauri" / "assets" / "ambient"
SR = 44100
AMBIENT_LUFS = -20.0
PEAK_CEILING = 10 ** (-1.0 / 20)
LOOP_SECONDS = 72.0
FADE_SECONDS = 3.0
# bed name, file stem, whole track (True) or the steadiest stretch (False)
BEDS = [
    ("valley_ridge", "APP-01_ridge_eyes", False),
    ("valley_lake", "APP-02_lake_breath", False),
    ("valley_terrace", "APP-03_terrace_move", False),
    ("valley_sanctum", "APP-04_sanctum_meditation", False),
    ("valley_theme", "APP-05_valley_theme", True),
]


def decode(path):
    cmd = ["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()


def encode(data, path):
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-i", "-",
           "-c:a", "libvorbis", "-q:a", "4", "-map_metadata", "-1", "-bitexact", str(path)]
    subprocess.run(cmd, input=data.astype(np.float32).tobytes(), check=True)


def lufs(data):
    cmd = ["ffmpeg", "-hide_banner", "-nostats", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-i", "-",
           "-af", "ebur128=framelog=quiet", "-f", "null", "-"]
    err = subprocess.run(cmd, input=data.astype(np.float32).tobytes(), capture_output=True).stderr.decode()
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", err)[-1])


def to_level(data, target):
    data = data * 10 ** ((target - lufs(data)) / 20)
    peak = float(np.abs(data).max())
    return data * (PEAK_CEILING / peak) if peak > PEAK_CEILING else data


def seamless(data, seconds):
    n = int(seconds * SR)
    ramp = np.sqrt(np.linspace(0, 1, n))[:, None]
    head, body, tail = data[:n], data[n:-n], data[-n:]
    return np.concatenate([tail * ramp[::-1] + head * ramp, body])


def frames_db(mono, step=SR // 2):
    n = len(mono) // step
    x = mono[: n * step].reshape(n, step)
    return 20 * np.log10(np.sqrt(np.mean(x ** 2, axis=1)) + 1e-9)


def bands(mono):
    """24-band log spectrum of a short stretch, for comparing the two ends of a loop."""
    spec = np.abs(np.fft.rfft(mono * np.hanning(len(mono)))) ** 2
    freqs = np.fft.rfftfreq(len(mono), 1 / SR)
    edges = np.geomspace(60, 12000, 25)
    return np.array([10 * np.log10(spec[(freqs >= a) & (freqs < b)].sum() + 1e-12) for a, b in zip(edges[:-1], edges[1:])])


def centroid_series(mono, step=SR // 2):
    n = len(mono) // step
    out = []
    freqs = np.fft.rfftfreq(step, 1 / SR)
    win = np.hanning(step)
    for i in range(n):
        s = np.abs(np.fft.rfft(mono[i * step:(i + 1) * step] * win))
        out.append(float((freqs * s).sum() / (s.sum() + 1e-9)))
    return np.array(out)


def seam_cost(mono, a, b):
    """How different the stretch before the loop point is from the stretch after the start."""
    k = SR * 4
    d = float(np.mean(np.abs(bands(mono[a:a + k]) - bands(mono[b - k:b]))))
    level = abs(20 * np.log10(np.sqrt(np.mean(mono[a:a + k] ** 2)) + 1e-9) - 20 * np.log10(np.sqrt(np.mean(mono[b - k:b] ** 2)) + 1e-9))
    return d + level


def best_window(data):
    mono = data.mean(axis=1)
    db = frames_db(mono)
    cen = centroid_series(mono)
    span = int(LOOP_SECONDS * 2)
    median = float(np.median(db))
    best = None
    for s in range(0, len(db) - span, 2):
        w = db[s:s + span]
        if w.mean() < median - 3:
            continue
        wobble = float(np.std(w))
        gaps = max(0.0, median - float(w.min())) * 0.5
        cwob = float(np.std(cen[s:s + span]) / (np.mean(cen[s:s + span]) + 1e-9)) * 10
        seam = seam_cost(mono, s * (SR // 2), (s + span) * (SR // 2))
        score = wobble + gaps + cwob + 0.6 * seam
        if best is None or score < best[0]:
            best = (score, s / 2.0, wobble, gaps, seam)
    return best


def whole_track(data):
    mono = data.mean(axis=1)
    keep = np.where(np.abs(mono) > 10 ** (-50 / 20))[0]
    data = data[keep[0]: keep[-1] + 1]
    mono = data.mean(axis=1)
    return data, seam_cost(mono, 0, len(mono))


def main(folder):
    picks_file = ROOT / "scripts" / "music_picks.json"
    picks = json.loads(picks_file.read_text()) if picks_file.exists() else {}
    for name, stem, whole in BEDS:
        takes = sorted(folder.glob(f"{stem}__*.wav"))
        if not takes:
            print(f"  {name}: no takes yet, skipped")
            continue
        seen, uniq = set(), []
        for t in takes:  # two takes that are the same file count once
            key = t.stat().st_size
            if key not in seen:
                seen.add(key)
                uniq.append(t)
        scored = []
        for t in uniq:
            data = decode(t)
            if whole:
                cut, cost = whole_track(data)
                scored.append((cost, t, cut, f"whole track, seam cost {cost:.1f}"))
            else:
                score, start, wobble, gaps, seam = best_window(data)
                cut = data[int(start * SR): int((start + LOOP_SECONDS) * SR)]
                scored.append((score, t, cut, f"from {start:.1f} s, wobble {wobble:.2f} dB, gaps {gaps:.1f}, seam {seam:.1f}, score {score:.2f}"))
        for sc, t, _, why in scored:
            print(f"  {name}: {t.name}  {why}")
        if name in picks and (folder / picks[name]).exists():
            chosen = next(s for s in scored if s[1].name == picks[name]) if any(s[1].name == picks[name] for s in scored) else min(scored, key=lambda s: s[0])
        else:
            chosen = min(scored, key=lambda s: s[0])
        picks[name] = chosen[1].name
        loop = seamless(chosen[2], FADE_SECONDS)
        out = to_level(loop, AMBIENT_LUFS)
        encode(out, ASSETS / f"{name}.ogg")
        print(f"  {name}: using {chosen[1].name}, loop {len(out) / SR:.1f} s")
    picks_file.write_text(json.dumps(picks, indent=1) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
