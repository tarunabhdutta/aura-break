// Sound effects, synthesized in code by scripts/build_sfx.py. Desktop plays them on the Rust audio thread,
// the phone with Web Audio; both obey Settings > Sound > Sound effects.
import { api } from "./ipc";
import manifest from "./sfx_manifest.json";

export type BreathKind = "in" | "out" | "hold" | "hum" | "pump";
export type UiSound =
  | "ui_tap" | "ui_nav" | "ui_on" | "ui_off" | "session_start" | "step"
  | "lantern" | "level_up" | "water_drop" | "skip" | "yes";

const last = new Map<string, number>();

// One sound; the same sound is never stacked within a short gap (a double click stays one click).
export function sfx(name: UiSound | string, gapMs = 90) {
  const now = performance.now();
  if (now - (last.get(name) ?? -1e9) < gapMs) return;
  last.set(name, now);
  api.playSfx(name).catch(() => {});
}

// The breath sound built for this exact phase length (the nearest one made, if a length is new).
export function breathSfx(kind: BreathKind, secs: number) {
  if (kind === "pump") return sfx("breath_pump", 0);
  const made = (manifest.breath as Record<string, number[]>)[kind] ?? [];
  if (!made.length) return;
  const ms = secs * 1000;
  const best = made.reduce((a, b) => (Math.abs(b - ms) < Math.abs(a - ms) ? b : a));
  sfx(`breath_${kind}_${best}`, 0);
}

export const breathKindOf = (word?: string): BreathKind | null =>
  word === "word_inhale" ? "in" : word === "word_exhale" ? "out" : word === "word_hold" ? "hold" : word === "word_hum" ? "hum" : null;
