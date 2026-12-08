// The phone's sound: the same voice, cues and backgrounds as the desktop app, played with the Web Audio
// API so the loops have no gap. The background glides to its level and dips under the voice.
import { load } from "./store";

const DUCK = 0.35;
const FADE_STEP = 0.02;
const BASE = "audio/";

let ctx: AudioContext | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();

interface Track { src: AudioBufferSourceNode; gain: GainNode; level: number }
let voice: Track | null = null;
let ambient: (Track & { name: string }) | null = null;
const leaving: Track[] = [];
let valley = false;
let inUse = false;
let timer: number | null = null;

function context(): AudioContext | null {
  if (!ctx) {
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
    } catch { return null; }
  }
  return ctx;
}

function buffer(path: string): Promise<AudioBuffer | null> {
  let p = buffers.get(path);
  if (!p) {
    p = fetch(BASE + path)
      .then((r) => r.arrayBuffer())
      .then((a) => context()!.decodeAudioData(a))
      .catch(() => null);
    buffers.set(path, p);
    // A decoded theme is large. Keep only the current background and the small files.
    if (path.startsWith("ambient/") && buffers.size > 6) {
      for (const k of buffers.keys()) if (k.startsWith("ambient/") && k !== path) { buffers.delete(k); break; }
    }
  }
  return p;
}

const level = (key: string, d: number) => Math.max(0, Math.min(1, parseFloat(load().settings[key] ?? "") || d));
const voiceOn = () => load().settings.voice_on !== "off";

function play(buf: AudioBuffer, loop: boolean, gain: number): Track {
  const c = context()!;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = loop;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(g).connect(c.destination);
  src.start();
  return { src, gain: g, level: gain };
}

function ensureTimer() {
  if (timer !== null) return;
  timer = window.setInterval(() => {
    // The background glides toward its level, ducked while the voice speaks.
    if (ambient) {
      const target = level("ambient_volume", 0.4) * (voice ? DUCK : 1);
      ambient.level += Math.max(-FADE_STEP, Math.min(FADE_STEP, target - ambient.level));
      ambient.gain.gain.value = ambient.level;
    }
    for (let i = leaving.length - 1; i >= 0; i--) {
      const t = leaving[i];
      t.level -= FADE_STEP;
      if (t.level <= 0) {
        try { t.src.stop(); } catch { /* already stopped */ }
        leaving.splice(i, 1);
      } else t.gain.gain.value = t.level;
    }
  }, 40);
}

export const audio = {
  // Browsers play sound only after a touch. Called from the first tap anywhere.
  unlock() {
    const c = context();
    if (c && c.state === "suspended") c.resume().catch(() => {});
  },
  suspend() { ctx?.suspend().catch(() => {}); },
  resume() { ctx?.resume().catch(() => {}); },

  async cue(name: string) {
    const c = context(); if (!c) return;
    const b = await buffer(`cues/${name}.wav`);
    if (b) play(b, false, 0.9);
  },

  // Sound effects: breath phases, taps, arrivals, lanterns. Their own switch and level.
  async sfx(name: string) {
    if (load().settings.sfx_on === "off") return;
    const c = context(); if (!c) return;
    const b = await buffer(`sfx/${name}.ogg`);
    if (b) play(b, false, level("sfx_volume", 0.7));
  },

  async word(name: string) {
    if (!voiceOn()) return;
    const c = context(); if (!c) return;
    const b = await buffer(`vo/${name}.ogg`);
    if (b) play(b, false, level("voice_volume", 1));
  },

  async voice(name: string) {
    if (!voiceOn()) return;
    const c = context(); if (!c) return;
    ensureTimer();
    const b = await buffer(`vo/${name}.ogg`);
    if (!b) return;
    audio.stopVoice();
    const t = play(b, false, level("voice_volume", 1));
    voice = t;
    t.src.onended = () => { if (voice === t) voice = null; };
  },

  stopVoice() {
    if (voice) {
      try { voice.src.onended = null; voice.src.stop(); } catch { /* already stopped */ }
      voice = null;
    }
  },

  // A break's own background, or with null the valley theme if the dashboard wants it, or silence.
  async ambient(name: string | null) {
    inUse = name !== null;
    const next = name ?? (valley ? "valley_theme" : null);
    await setAmbient(next);
  },

  // The dashboard asks for the valley theme while it is on screen. A break's own background wins.
  async valley(on: boolean) {
    valley = on && load().settings.valley_music === "on";
    if (inUse) return;
    await setAmbient(valley ? "valley_theme" : null);
  },
};

async function setAmbient(name: string | null) {
  if (ambient && ambient.name === name) return;
  if (ambient) {
    leaving.push(ambient);
    ambient = null;
  }
  if (!name) return;
  const c = context(); if (!c) return;
  ensureTimer();
  const b = await buffer(`ambient/${name}.ogg`);
  if (!b || (ambient as unknown)) return;
  const t = play(b, true, 0);
  ambient = Object.assign(t, { name });
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) audio.suspend(); else audio.resume();
});
for (const ev of ["pointerdown", "touchstart", "keydown"]) {
  window.addEventListener(ev, () => audio.unlock(), { passive: true });
}
