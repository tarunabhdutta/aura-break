// The phone keeps everything on the phone: one small record in local storage, nothing sent anywhere.

export interface BreakEvent {
  id: number;
  ts: number;
  state: "planned" | "taken" | "skipped" | "manual";
  protocol: string | null;
  category: string | null;
  duration_s: number;
  helpful: number | null;
  label: string | null;
}

export interface Store {
  settings: Record<string, string>;
  events: BreakEvent[];
  hydration: Record<string, number>; // day -> glasses
  anchorDone: Record<string, boolean>; // day:kind -> done
  anchorStart: Record<string, number>; // kind -> minutes from midnight
  nextBreakAt: number;
  lastDrinkAt: number; // when the last glass was logged; the water reminders count from here
  snoozes: number;
  seq: number;
  turn: number;
}

const KEY = "aurabreak.phone.v1";

export const DEFAULT_SETTINGS: Record<string, string> = {
  onboarded: "false",
  intensity: "firm",
  limitations: "[]",
  voice_on: "on",
  voice_volume: "1.0",
  ambient: "auto",
  ambient_volume: "0.4",
  valley_music: "off",
  sfx_on: "on",
  sfx_volume: "0.7",
  cycle_mode: "52_17",
  work_start: "09:00",
  work_end: "21:00",
  wind_down_start: "21:30",
  wind_down_target: "23:00",
  warm_screen_auto: "on",
  reminders: "on",
  water_on: "on",
  water_every_min: "60",
  water_goal: "8",
  motion: "full",
};

function fresh(): Store {
  return { settings: { ...DEFAULT_SETTINGS }, events: [], hydration: {}, anchorDone: {}, anchorStart: {}, nextBreakAt: 0, lastDrinkAt: 0, snoozes: 0, seq: 1, turn: 0 };
}

let cache: Store | null = null;

export function load(): Store {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Store;
      s.settings = { ...DEFAULT_SETTINGS, ...s.settings };
      cache = { ...fresh(), ...s };
      return cache;
    }
  } catch { /* private mode or damaged: start fresh */ }
  cache = fresh();
  return cache;
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* the app still works for this session */ }
}

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
