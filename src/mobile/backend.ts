// The phone's version of the desktop core. The screens call the same commands they call on the PC;
// here they are answered on the phone, from one small record that never leaves it.
import anchorsRaw from "./anchors.json";
import { PACK, autoAmbient, cycleMinutes, find, hhmm, inWorkHours, phaseAt, select } from "./engine";
import { audio } from "./audio";
import { dayKey, load, save, type BreakEvent } from "./store";
import { rescheduleSoon } from "./notify";
import type { DayPhase, EngineSnapshot, Protocol } from "../lib/ipc";

// ---- events: the screens listen for ticks and for a break that is due ----
type Listener = (payload: unknown) => void;
const listeners = new Map<string, Set<Listener>>();
export function listen(name: string, cb: Listener): () => void {
  if (!listeners.has(name)) listeners.set(name, new Set());
  listeners.get(name)!.add(cb);
  return () => listeners.get(name)?.delete(cb);
}
export function emit(name: string, payload?: unknown) {
  listeners.get(name)?.forEach((cb) => cb(payload));
}

export interface Prompt { breakId: number; protocolId: string; breakType: string; at: number }
let prompt: Prompt | null = null;
let inSession = false;
export const currentPrompt = () => prompt;

const REALM: Record<string, string> = { Eye: "eye", Breath: "breath", Move: "move", Meditation: "med" };
const limits = (): string[] => { try { return JSON.parse(load().settings.limitations || "[]"); } catch { return []; } };
const workStart = () => hhmm(load().settings.work_start, 540);
const workEnd = () => hhmm(load().settings.work_end, 1260);
const cycleMs = () => cycleMinutes(load().settings.cycle_mode) * 60000;
const phaseNow = (): DayPhase => phaseAt(new Date(), hhmm(load().settings.wind_down_start, 1290));

// The next moment a break can come: the time asked for, or the start of the next reminder window.
function scheduleNext(from: number, ms: number) {
  const s = load();
  let t = from + ms;
  for (let i = 0; i < 96 && !inWorkHours(new Date(t), workStart(), workEnd()); i++) t += 15 * 60000;
  s.nextBreakAt = t;
  s.snoozes = 0;
  save();
  rescheduleSoon();
}

function addEvent(e: Partial<BreakEvent>): BreakEvent {
  const s = load();
  const ev: BreakEvent = { id: s.seq++, ts: Date.now(), state: "planned", protocol: null, category: null, duration_s: 0, helpful: null, label: null, ...e };
  s.events.push(ev);
  if (s.events.length > 4000) s.events.splice(0, s.events.length - 4000);
  save();
  return ev;
}
const byId = (id: number) => load().events.find((e) => e.id === id);

function pick(): Protocol {
  const s = load();
  const d = new Date();
  const p = select(phaseNow(), d.getHours(), limits(), s.turn++);
  save();
  return p;
}

// ---- the clock: a break comes due, and the screens are told ----
function dueNow() {
  const p = pick();
  const ev = addEvent({ protocol: p.id, category: p.category });
  prompt = { breakId: ev.id, protocolId: p.id, breakType: p.category === "Meditation" ? "long" : "short", at: Date.now() };
  audio.cue("bell");
  audio.voice("say_break_due");
  emit("mobile://prompt", prompt);
}

// The screen stays on while a session runs, so the voice is not cut off by the phone going to sleep.
let wakeLock: { release: () => Promise<void> } | null = null;
async function keepAwake(on: boolean) {
  try {
    if (on) wakeLock = await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen") ?? null;
    else { await wakeLock?.release(); wakeLock = null; }
  } catch { /* the session still runs; the screen may dim */ }
}

let lastTick = 0;
function tick() {
  const s = load();
  if (s.settings.onboarded !== "true" || s.settings.paused === "true") return;
  const now = Date.now();
  if (s.nextBreakAt === 0) scheduleNext(now, cycleMs());
  // Opened long after a reminder came: do not spring an old break on the user.
  if (!prompt && !inSession && s.nextBreakAt > 0 && now - s.nextBreakAt > 10 * 60000) scheduleNext(now, cycleMs());
  if (!prompt && !inSession && s.nextBreakAt <= now && inWorkHours(new Date(), workStart(), workEnd())) dueNow();
  // A card left unanswered for ten minutes is a skipped break.
  if (prompt && now - prompt.at > 10 * 60000) {
    const ev = byId(prompt.breakId);
    if (ev) ev.state = "skipped";
    prompt = null;
    scheduleNext(now, cycleMs());
    emit("mobile://prompt", null);
  }
  if (now - lastTick >= 3000) {
    lastTick = now;
    emit("engine://tick", snapshot());
  }
}

function snapshot(): EngineSnapshot {
  const s = load();
  const away = s.settings.paused === "true" ? "Paused" : !inWorkHours(new Date(), workStart(), workEnd()) ? "Away" : inSession ? "ShortBreak" : "Focus";
  return {
    state: away as EngineSnapshot["state"],
    next_break_in_s: Math.max(0, Math.round((s.nextBreakAt - Date.now()) / 1000)),
    strain_index: 0,
    tier: 0,
    active_protocol: prompt?.protocolId ?? null,
    day_phase: phaseNow(),
    calibrating: false,
  };
}

// ---- the numbers on the dashboard ----
function since(ms: number) { return load().events.filter((e) => e.ts >= ms && e.state !== "planned"); }
function startOfDay(d = new Date()) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
const done = (e: BreakEvent) => e.state === "taken" || e.state === "manual";

function dashboard(range: string) {
  const from = range === "week" ? startOfDay(new Date(Date.now() - 6 * 86400000)) : startOfDay();
  const evs = since(from);
  const taken = evs.filter(done).length;
  const skipped = evs.filter((e) => e.state === "skipped").length;
  let glasses = 0;
  const h = load().hydration;
  for (let i = 0; i < (range === "week" ? 7 : 1); i++) glasses += h[dayKey(new Date(Date.now() - i * 86400000))] ?? 0;
  const hour = new Date().getHours();
  const insight = taken > 0
    ? `You have taken ${taken} ${taken === 1 ? "break" : "breaks"} ${range === "week" ? "this week" : "today"}. Keep it up.`
    : range === "week" ? "No breaks yet this week. The first one lights the first lantern."
    : hour < 12 ? "A first break today will light a lantern in your valley." : "Take a short break. It lights a lantern in your valley.";
  return {
    range, focus_seconds: 0, breaks_taken: taken, breaks_skipped: skipped, hydration_glasses: glasses,
    avg_strain: 0, dominant_fatigue: "none", insight,
  };
}

function journey() {
  const evs = load().events.filter(done);
  const by: Record<string, number> = {};
  for (const e of evs) if (e.category && REALM[e.category]) by[REALM[e.category]] = (by[REALM[e.category]] ?? 0) + 1;
  return { total: evs.length, by_realm: by, days_active: new Set(evs.map((e) => dayKey(new Date(e.ts)))).size };
}

// ---- the routine anchors: meals and stretch time ----
interface Anchor { id: number; kind: string; label: string; start_min: number; window_start_min: number; window_end_min: number; min_duration_s: number; mandatory: boolean; requires_confirm: boolean; enabled: boolean; done_today: boolean }
function anchors(): Anchor[] {
  const s = load();
  return (anchorsRaw as Anchor[]).map((a) => ({ ...a, start_min: s.anchorStart[a.kind] ?? a.start_min, done_today: !!s.anchorDone[`${dayKey()}:${a.kind}`] }));
}

// ---- the commands ----
type Args = Record<string, unknown>;
const ok = { ok: true };

function startBreak(breakType?: string, protocolId?: string, breakId?: number) {
  let ev = breakId !== undefined && breakId >= 0 ? byId(breakId) : undefined;
  const p = protocolId ? find(protocolId) : ev?.protocol ? find(ev.protocol) : pick();
  if (!ev) ev = addEvent({ protocol: p.id, category: p.category });
  prompt = null;
  inSession = true;
  emit("mobile://prompt", null);
  window.location.hash = `#/break?p=${p.id}&b=${ev.id}&t=${breakType ?? "short"}`;
  return { break_id: ev.id, protocol_id: p.id };
}

const commands: Record<string, (a: Args) => unknown> = {
  get_engine_state: () => snapshot(),
  get_content_pack: () => PACK,
  get_settings: () => ({ ...load().settings }),
  update_setting: (a) => {
    const s = load();
    s.settings[String(a.key)] = String(a.value);
    save();
    const k = String(a.key);
    if (["cycle_mode", "work_start", "work_end", "reminders", "limitations", "onboarded", "water_on", "water_every_min", "water_goal"].includes(k)) {
      if (k === "onboarded" || k === "cycle_mode") scheduleNext(Date.now(), cycleMs());
      else rescheduleSoon();
    }
    return ok;
  },
  get_dashboard: (a) => dashboard(String(a.range)),
  get_journey: () => journey(),
  get_routine_anchors: () => anchors(),
  update_routine_anchor: (a) => {
    const an = anchors().find((x) => x.id === a.id);
    if (!an) return { ok: false, applied_min: 0, clamped: false };
    const want = Number(a.newStartMin);
    const applied = Math.max(an.window_start_min, Math.min(an.window_end_min, want));
    load().anchorStart[an.kind] = applied;
    save();
    rescheduleSoon();
    return { ok: true, applied_min: applied, clamped: applied !== want };
  },
  confirm_yoga_class: () => { load().anchorDone[`${dayKey()}:yoga`] = true; save(); return ok; },
  anchor_done: (a) => { load().anchorDone[`${dayKey()}:${a.kind}`] = true; save(); return ok; },
  close_anchor: () => ok,
  log_meal: (a) => { load().anchorDone[`${dayKey()}:${a.mealType}`] = true; save(); return ok; },
  log_hydration: (a) => {
    const s = load();
    const k = dayKey();
    s.hydration[k] = Math.max(0, (s.hydration[k] ?? 0) + Number(a.glasses));
    if (Number(a.glasses) > 0) s.lastDrinkAt = Date.now(); // a glass restarts the wait for the next reminder
    save();
    rescheduleSoon();
    return { total_today: s.hydration[k] };
  },
  get_water_status: () => {
    const s = load();
    const goal = Number(s.settings.water_goal) || 8;
    return { on: s.settings.water_on !== "off", glasses: s.hydration[dayKey()] ?? 0, goal, next_in_min: null };
  },
  submit_energy: () => ok,
  submit_mood: () => ok,
  log_manual_break: (a) => {
    addEvent({ state: "manual", label: String(a.label ?? "Break"), duration_s: (Number(a.start) || 15) * 60 });
    return ok;
  },
  start_break_now: (a) => startBreak(a.breakType as string | undefined, a.protocolId as string | undefined, a.breakId as number | undefined),
  snooze_break: (a) => {
    const s = load();
    if (s.snoozes >= 2) return { ok: false };
    s.snoozes += 1;
    s.nextBreakAt = Date.now() + Number(a.minutes) * 60000;
    prompt = null;
    save();
    emit("mobile://prompt", null);
    rescheduleSoon();
    return ok;
  },
  skip_break: (a) => {
    const ev = byId(Number(a.breakId));
    if (ev) { ev.state = "skipped"; save(); }
    prompt = null;
    inSession = false;
    scheduleNext(Date.now(), cycleMs());
    emit("mobile://prompt", null);
    return ok;
  },
  complete_break: (a) => {
    const ev = byId(Number(a.breakId));
    if (ev) { ev.state = "taken"; ev.duration_s = Number(a.durationS) || 0; ev.helpful = (a.helpful as number | undefined) ?? null; }
    else addEvent({ state: "taken", duration_s: Number(a.durationS) || 0 });
    save();
    prompt = null;
    inSession = false;
    scheduleNext(Date.now(), cycleMs());
    return ok;
  },
  start_session_audio: (a) => {
    const p = find(String(a.protocolId));
    const choice = load().settings.ambient ?? "auto";
    audio.ambient(choice === "none" ? null : choice === "auto" ? autoAmbient(p) : choice);
    audio.voice(p.vo_asset.replace(/^vo\//, "").replace(/\.ogg$/, ""));
    keepAwake(true);
    return ok;
  },
  stop_session_audio: () => { audio.stopVoice(); audio.ambient(null); inSession = false; keepAwake(false); return ok; },
  finish_session_audio: () => {
    keepAwake(false);
    audio.stopVoice();
    audio.ambient(null);
    audio.cue("chime_up");
    setTimeout(() => audio.voice("say_done"), 1800);
    return ok;
  },
  play_word: (a) => { audio.word(String(a.word)); return ok; },
  play_sfx: (a) => { audio.sfx(String(a.name)); return ok; },
  preview_ambient: (a) => { audio.ambient((a.name as string | null) ?? null); return ok; },
  set_valley_music: (a) => { audio.valley(!!a.on); return ok; },
  recalibrate_strain: () => ok,
  export_data: () => ({ path: "" }),
  pause_app: () => { load().settings.paused = "true"; save(); rescheduleSoon(); return ok; },
  resume_app: () => { load().settings.paused = "false"; save(); scheduleNext(Date.now(), cycleMs()); return ok; },
};

export async function invoke<T>(cmd: string, args: Args = {}): Promise<T> {
  const fn = commands[cmd];
  if (!fn) throw new Error(`the phone does not use "${cmd}"`);
  return fn(args) as T;
}

export function startEngine() {
  load();
  tick();
  setInterval(tick, 1000);
  // A break opened from a reminder arrives straight at the session screen, so the screen decides.
  const follow = () => { inSession = window.location.hash.startsWith("#/break"); if (inSession) { prompt = null; emit("mobile://prompt", null); } };
  window.addEventListener("hashchange", follow);
  follow();
}

