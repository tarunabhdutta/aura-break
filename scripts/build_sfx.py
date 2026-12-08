"""AURA BREAK sound effects, synthesized entirely in code (no samples, no downloads).

    python scripts/build_sfx.py

Writes src-tauri/assets/sfx/*.ogg (48 kHz stereo, Vorbis q8) and src/lib/sfx_manifest.json.

Design
  Breath: every phase has its own sound, built to the phase's exact length.
    in    a warm A-major pad that rises two semitones and brightens, with air rising through it,
          swelling to full and easing off just before the turn. Opens with a bright glass "ting".
    out   a lower D-major pad that falls two semitones and darkens, with air falling through it,
          starting full and fading to nothing. Opens with a soft low bowl.
    hold  a still, quiet shimmer at one pitch, opened by a small wooden tick: nothing moves.
    hum   a low drone to hum along with (Bhramari).
    pump  a short soft puff with a low thump (Kapalabhati).
  Interface: tap, page whoosh, switch on/off, session arrival, step change, lantern, level-up,
  water drop, skip, yes.
All share one small synthetic room (convolution reverb), so they sound like one place.
"""
import json
import os
import subprocess
import tempfile

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "src-tauri", "assets", "sfx")
MANIFEST = os.path.join(ROOT, "src", "lib", "sfx_manifest.json")
rng = np.random.default_rng(7)

# Every breath length the app uses (seconds). BreathingPacer patterns and the movement-session breath cues.
BREATH = {
    "in": [3, 4, 5, 5.45, 5.6],
    "out": [4, 5, 5.45, 5.6, 6, 7, 8],
    "hold": [3, 4, 7],
    "hum": [8],
}


def tt(d):
    return np.arange(int(round(SR * d))) / SR


def band(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype="band", fs=SR, output="sos"), x)


def lowpass(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x)


def smooth(u):
    u = np.clip(u, 0, 1)
    return u * u * (3 - 2 * u)


def fade(x, a=0.005, r=0.02):
    n = len(x)
    e = np.ones(n)
    na, nr = max(1, int(a * SR)), max(1, int(r * SR))
    e[:na] = smooth(np.linspace(0, 1, na))
    e[-nr:] = np.minimum(e[-nr:], smooth(np.linspace(1, 0, nr)))
    return x * e


def bell(f, d, amp=1.0, decay=1.2, partials=((1, 1), (2.0, 0.28), (2.76, 0.32), (5.4, 0.12), (8.93, 0.05))):
    """A soft struck bell: inharmonic partials, the high ones dying first."""
    t = tt(d)
    x = np.zeros_like(t)
    for ratio, a in partials:
        fr = f * ratio
        if fr > SR / 2.2:
            continue
        x += a * np.sin(2 * np.pi * fr * t + rng.uniform(0, 6.28)) * np.exp(-t * ratio ** 0.7 / decay)
    return fade(x * amp, 0.002, 0.05)


def wood(f, d=0.25, amp=1.0):
    """A small wooden tick: a pitched body plus a click of noise."""
    t = tt(d)
    body = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.045) + 0.4 * np.sin(2 * np.pi * f * 2.57 * t) * np.exp(-t / 0.02)
    click = band(rng.standard_normal(len(t)), 1500, 6000) * np.exp(-t / 0.004) * 0.35
    return fade((body + click) * amp, 0.0005, 0.03)


def pad(d, root, chord, glide, bright_from, bright_to, amp_env):
    """A warm additive pad: each chord tone has soft harmonics; pitch glides by `glide` semitones."""
    t = tt(d)
    u = t / d
    bend = 2 ** (glide * smooth(u) / 12)
    bright = bright_from + (bright_to - bright_from) * smooth(u)
    x = np.zeros_like(t)
    for semis, w in chord:
        f0 = root * 2 ** (semis / 12)
        for h in range(1, 7):
            a = w * (1 / h ** 1.6) * (bright ** (h - 1))
            for det in (-0.12, 0.12):  # two slightly detuned voices: a gentle chorus
                ph = 2 * np.pi * np.cumsum(f0 * h * bend * 2 ** (det / 1200 * 10) * np.ones_like(t)) / SR
                x += a * 0.5 * np.sin(ph + rng.uniform(0, 6.28))
    return x * amp_env


def air(d, centres, amp_env):
    """Breath-like air: noise moving through bands; `centres` maps time (0..1) to a band weight curve."""
    t = tt(d)
    u = t / d
    n = rng.standard_normal(len(t))
    edges = [(250, 600), (600, 1200), (1200, 2400), (2400, 4800)]
    x = np.zeros_like(t)
    pos = centres(u)  # 0 (low band) .. 3 (high band)
    for i, (lo, hi) in enumerate(edges):
        w = np.clip(1 - np.abs(pos - i), 0, 1)
        x += band(n, lo, hi) * w
    return x * amp_env


def room(x, rt=1.6, mix=0.22, pre=0.012):
    """A small, soft synthetic room: decorrelated decaying noise, darker as it decays."""
    n = int(rt * SR)
    t = np.arange(n) / SR
    out = []
    for ch in range(2):
        ir = rng.standard_normal(n) * np.exp(-6.9 * t / rt)
        ir = lowpass(ir, 6000) * (0.6 + 0.4 * np.exp(-t / 0.3))
        ir = np.concatenate([np.zeros(int(pre * SR) + ch * 37), ir])
        ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
        wet = fftconvolve(x, ir)[: len(x) + n]
        dry = np.concatenate([x, np.zeros(len(wet) - len(x))])
        out.append(dry * (1 - mix) + wet * mix * 1.6)
    st = np.stack(out, axis=1)
    # Trim the silent tail.
    env = np.abs(st).max(axis=1)
    last = np.nonzero(env > 1e-4 * env.max())[0]
    st = st[: last[-1] + 1] if len(last) else st
    k = min(len(st), int(0.08 * SR))
    st[-k:] *= np.linspace(1, 0, k)[:, None]
    return st


def place(total, *parts):
    """Mix (offset_seconds, signal) parts into one mono buffer of `total` seconds."""
    x = np.zeros(int(round(total * SR)))
    for off, s in parts:
        i = int(off * SR)
        s = s[: max(0, len(x) - i)]
        x[i : i + len(s)] += s
    return x


def norm(st, peak_db):
    p = np.abs(st).max() + 1e-12
    return st * (10 ** (peak_db / 20) / p)


def write(name, st, peak_db=-6.0):
    st = norm(st, peak_db)
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        w = os.path.join(tmp, "x.wav")
        wavfile.write(w, SR, (st * 32767).astype(np.int16))
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", w, "-c:a", "libvorbis", "-q:a", "8", os.path.join(OUT, name + ".ogg")],
            check=True,
        )
    return name


# ---------- breath ---------------------------------------------------------------------------
def breath_in(d):
    t = tt(d)
    u = t / d
    # Swell from soft to full by ~85 %, then ease away so the turn is clean.
    env = (0.18 + 0.82 * smooth(u / 0.85)) * smooth((1 - u) / 0.15)
    env = fade(env, 0.15, 0.05)
    p = pad(d, 220.0, [(0, 1.0), (7, 0.55), (12, 0.5), (16, 0.3)], +2.0, 0.35, 0.75, env)
    a = air(d, lambda u: 0.4 + 2.2 * smooth(u), env) * 0.18
    ting = bell(1760, min(d, 2.5), 0.5, decay=0.9)
    return room(place(d, (0, p), (0, a), (0, ting)), rt=1.8, mix=0.25)


def breath_out(d):
    t = tt(d)
    u = t / d
    # Full at once, then a long, even release to nothing.
    env = smooth(t / 0.35) * (1 - smooth(u)) ** 1.3
    env = fade(env, 0.05, 0.08)
    p = pad(d, 146.83, [(0, 1.0), (7, 0.5), (12, 0.45), (16, 0.2)], -2.0, 0.55, 0.15, env)
    a = air(d, lambda u: 2.6 - 2.4 * smooth(u), env) * 0.16
    bowl = bell(293.66, min(d, 3.5), 0.75, decay=1.6, partials=((1, 1), (2.71, 0.35), (5.02, 0.12)))
    return room(place(d, (0, p), (0, a), (0, bowl)), rt=2.0, mix=0.27)


def breath_hold(d):
    t = tt(d)
    env = fade(np.ones_like(t), 0.35, 0.45)
    x = (np.sin(2 * np.pi * 659.25 * t) + np.sin(2 * np.pi * 659.75 * t) + 0.4 * np.sin(2 * np.pi * 987.77 * t)) * env * 0.12
    tick = wood(1200, 0.3, 0.9)
    return room(place(d, (0, x), (0, tick)), rt=1.4, mix=0.25)


def breath_hum(d):
    t = tt(d)
    env = fade(np.ones_like(t), 0.6, 0.8)
    x = sum(np.sin(2 * np.pi * 110 * h * t * (1 + 0.0015 * (h % 2))) / h ** 1.4 for h in range(1, 8)) * env * 0.5
    x = lowpass(x, 1400)
    bowl = bell(220, min(d, 4), 0.6, decay=1.8, partials=((1, 1), (2.71, 0.3)))
    return room(place(d, (0, x), (0, bowl)), rt=2.0, mix=0.25)


def breath_pump():
    d = 0.42
    t = tt(d)
    puff = band(rng.standard_normal(len(t)), 700, 2600) * np.exp(-t / 0.07) * smooth(t / 0.006)
    thump = np.sin(2 * np.pi * 95 * t * (1 - 0.3 * t)) * np.exp(-t / 0.06)
    return room(puff * 0.8 + thump * 0.6, rt=0.9, mix=0.15)


# ---------- interface ------------------------------------------------------------------------
def ui_tap():
    x = place(0.25, (0, bell(1318.5, 0.25, 1, decay=0.08)), (0, wood(2400, 0.08, 0.25)))
    return room(x, rt=0.6, mix=0.12)


def ui_nav():
    d = 0.55
    t = tt(d)
    env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
    x = air(d, lambda u: 0.3 + 2.4 * u, env) * 0.7 + np.sin(2 * np.pi * 330 * t) * env * 0.15
    return room(x, rt=1.0, mix=0.2)


def ui_on():
    return room(place(0.6, (0, bell(659.25, 0.5, 0.8, decay=0.25)), (0.08, bell(987.77, 0.5, 1, decay=0.3))), rt=1.0, mix=0.2)


def ui_off():
    return room(place(0.6, (0, bell(987.77, 0.5, 0.8, decay=0.25)), (0.08, bell(659.25, 0.5, 0.9, decay=0.3))), rt=1.0, mix=0.2)


def session_start():
    d = 3.2
    t = tt(d)
    env = smooth(t / 0.7) * np.exp(-np.maximum(t - 0.7, 0) / 1.0)
    p = pad(d, 220.0, [(0, 1), (4, 0.6), (7, 0.6), (12, 0.4)], 0, 0.5, 0.5, env)
    return room(place(d, (0, p * 0.5), (0.35, bell(880, 2.5, 0.6, 1.2)), (0.55, bell(1318.5, 2.2, 0.45, 1.0))), rt=2.4, mix=0.3)


def step():
    return room(place(0.5, (0, bell(523.25, 0.5, 1, decay=0.16, partials=((1, 1), (4.0, 0.25), (9.9, 0.05)))), (0, wood(1046, 0.1, 0.25))), rt=1.0, mix=0.18)


def lantern():
    notes = [880, 987.77, 1108.73, 1318.51, 1479.98, 1760]  # A major pentatonic, rising
    parts = [(i * 0.11, bell(f, 2.2, 0.75, decay=0.9)) for i, f in enumerate(notes)]
    d = 3.0
    t = tt(d)
    shimmer = band(rng.standard_normal(len(t)), 5000, 11000) * np.exp(-t / 0.7) * smooth(t / 0.3) * 0.04
    return room(place(d, *parts, (0.2, shimmer)), rt=2.6, mix=0.32)


def level_up():
    d = 4.2
    t = tt(d)
    env = smooth(t / 0.4) * np.exp(-np.maximum(t - 0.4, 0) / 1.4)
    chord = pad(d, 220.0, [(0, 1), (4, 0.7), (7, 0.7), (12, 0.6), (16, 0.35)], 0, 0.6, 0.6, env) * 0.45
    notes = [440, 554.37, 659.25, 880, 1108.73, 1318.51, 1760]
    parts = [(0.05 + i * 0.09, bell(f, 2.6, 0.7, decay=1.0)) for i, f in enumerate(notes)]
    return room(place(d, (0, chord), *parts, (0.75, bell(2217.46, 2.4, 0.4, 1.2))), rt=2.8, mix=0.32)


def water_drop():
    d = 0.6
    t = tt(d)
    f = 650 + 1300 * np.exp(-t / 0.018)
    drop = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.09) * smooth(t / 0.002)
    ring = np.sin(2 * np.pi * 1180 * t) * np.exp(-np.maximum(t - 0.03, 0) / 0.12) * (t > 0.03) * 0.3
    return room(drop + ring, rt=1.2, mix=0.25)


def skip():
    return room(place(0.7, (0, bell(659.25, 0.6, 0.7, decay=0.22)), (0.1, bell(493.88, 0.6, 0.8, decay=0.3))), rt=1.0, mix=0.2)


def yes():
    return room(place(1.4, (0, bell(1108.73, 1.3, 0.8, decay=0.6)), (0.07, bell(1318.51, 1.3, 0.8, decay=0.7)), (0.14, bell(1760, 1.3, 0.6, 0.7))), rt=1.8, mix=0.28)


def main():
    made = {"breath": {}, "ui": []}
    for kind, lengths in BREATH.items():
        fn = {"in": breath_in, "out": breath_out, "hold": breath_hold, "hum": breath_hum}[kind]
        made["breath"][kind] = []
        for d in lengths:
            ms = int(round(d * 1000))
            write(f"breath_{kind}_{ms}", fn(d), {"in": -9, "out": -9, "hold": -14, "hum": -12}[kind])
            made["breath"][kind].append(ms)
    made["breath"]["pump"] = [0]
    write("breath_pump", breath_pump(), -10)
    for name, fn, peak in [
        ("ui_tap", ui_tap, -16), ("ui_nav", ui_nav, -15), ("ui_on", ui_on, -13), ("ui_off", ui_off, -13),
        ("session_start", session_start, -9), ("step", step, -13), ("lantern", lantern, -8),
        ("level_up", level_up, -6), ("water_drop", water_drop, -10), ("skip", skip, -13), ("yes", yes, -10),
    ]:
        write(name, fn(), peak)
        made["ui"].append(name)
    with open(MANIFEST, "w") as f:
        json.dump(made, f, indent=1)
    print("wrote", sum(len(v) for v in made["breath"].values()) + len(made["ui"]), "sounds to", OUT)


if __name__ == "__main__":
    main()
