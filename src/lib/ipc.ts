// Typed bridge to the Rust core. Mirrors src-tauri/src/ipc.rs.
// Keep these types in sync with the Rust structs (Phase 3 IPC contract).
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

export type EngineState =
  | "Boot" | "Idle" | "Focus" | "MicroBreak" | "ShortBreak" | "LongBreak"
  | "MealBreak" | "WindDown" | "Away" | "KnownAbsence" | "RenderMode" | "Paused";

export type DayPhase =
  | "Predawn" | "Morning" | "Day" | "Evening" | "Night" | "WindDown";

export interface EngineSnapshot {
  state: EngineState;
  next_break_in_s: number;
  strain_index: number;
  tier: number;
  active_protocol: string | null;
  day_phase: DayPhase;
  calibrating: boolean;
}

export interface Protocol {
  id: string;
  name: string;
  category: "Eye" | "Breath" | "Move" | "Meditation";
  duration_s: number;
  lumbar_safe: boolean;
  contraindication: string;
  mechanism: string;
  allowed_hours: [number, number];
  vo_asset: string;
  demo_asset: string;
}

export interface RoutineAnchor {
  id: number;
  kind: string;
  label: string;
  start_min: number;
  window_start_min: number;
  window_end_min: number;
  min_duration_s: number;
  mandatory: boolean;
  requires_confirm: boolean;
  enabled: boolean;
  done_today: boolean;
}

// Lanterns: every break ever taken, by the part of the valley it belongs to.
export interface Journey {
  total: number;
  by_realm: Record<string, number>;
  days_active: number;
}

export interface Dashboard {
  range: string;
  focus_seconds: number;
  breaks_taken: number;
  breaks_skipped: number;
  hydration_glasses: number;
  avg_strain: number;
  dominant_fatigue: string;
  insight: string;
}

// Water reminders: glasses drunk today, the day's goal, and minutes of work until the next card.
export interface WaterStatus {
  on: boolean;
  glasses: number;
  goal: number;
  next_in_min: number | null;
}

// ---- command wrappers ----------------------------------------------
export const api = {
  getEngineState: () => invoke<EngineSnapshot>("get_engine_state"),
  startBreakNow: (break_type?: string, protocol_id?: string, break_id?: number) =>
    invoke("start_break_now", { breakType: break_type, protocolId: protocol_id, breakId: break_id }),
  snoozeBreak: (break_id: number, minutes: number) =>
    invoke<{ ok: boolean }>("snooze_break", { breakId: break_id, minutes }),
  skipBreak: (break_id: number, reason: string) =>
    invoke("skip_break", { breakId: break_id, reason }),
  completeBreak: (break_id: number, duration_s: number, helpful?: number) =>
    invoke("complete_break", { breakId: break_id, durationS: duration_s, helpful }),
  startSessionAudio: (protocol_id: string) => invoke("start_session_audio", { protocolId: protocol_id }),
  stopSessionAudio: () => invoke("stop_session_audio"),
  finishSessionAudio: () => invoke("finish_session_audio"),
  playWord: (word: string) => invoke("play_word", { word }),
  playSfx: (name: string) => invoke("play_sfx", { name }),
  previewAmbient: (name: string | null) => invoke("preview_ambient", { name }),
  setValleyMusic: (on: boolean) => invoke("set_valley_music", { on }),
  anchorDone: (kind: string) => invoke("anchor_done", { kind }),
  closeAnchor: () => invoke("close_anchor"),
  logManualBreak: (label: string, start?: string, end?: string) =>
    invoke("log_manual_break", { label, start, end }),
  logHydration: (glasses: number) => invoke<{ total_today: number }>("log_hydration", { glasses }),
  waterDrank: () => invoke<{ total_today: number }>("water_drank"),
  waterLater: () => invoke("water_later"),
  getWaterStatus: () => invoke<WaterStatus>("get_water_status"),
  logMeal: (meal_type: string, on_time?: boolean) =>
    invoke("log_meal", { mealType: meal_type, onTime: on_time }),
  submitEnergy: (energy: number, flow?: number) => invoke("submit_energy", { energy, flow }),
  submitMood: (mood: string, note?: string) => invoke("submit_mood", { mood, note }),
  getDashboard: (range: "day" | "week") => invoke<Dashboard>("get_dashboard", { range }),
  getJourney: () => invoke<Journey>("get_journey"),
  getSettings: () => invoke<Record<string, string>>("get_settings"),
  updateSetting: (key: string, value: string) => invoke("update_setting", { key, value }),
  getRoutineAnchors: () => invoke<RoutineAnchor[]>("get_routine_anchors"),
  updateRoutineAnchor: (id: number, new_start_min: number) =>
    invoke<{ ok: boolean; applied_min: number; clamped: boolean }>(
      "update_routine_anchor", { id, newStartMin: new_start_min }),
  confirmYogaClass: () => invoke("confirm_yoga_class"),
  getContentPack: () => invoke<Protocol[]>("get_content_pack"),
  recalibrateStrain: () => invoke("recalibrate_strain"),
  exportData: (format: "csv" | "md") => invoke<{ path: string }>("export_data", { format }),
  pauseApp: () => invoke("pause_app"),
  resumeApp: () => invoke("resume_app"),
};

export function on<T>(event: string, cb: (payload: T) => void): Promise<UnlistenFn> {
  return listen<T>(event, (e) => cb(e.payload));
}

export const minToHHMM = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
