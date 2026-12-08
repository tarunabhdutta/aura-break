// The break rules of the desktop app, for the phone: which session comes next, what the sky is doing,
// and which background belongs to which session. The phone cannot sense typing, so breaks run on a timer.
import pack from "./pack.json";
import type { DayPhase, Protocol } from "../lib/ipc";

export const PACK = pack as Protocol[];
export const find = (id: string) => PACK.find((p) => p.id === id) ?? PACK[0];

// Long, floor-based, or special: the rotation never picks these by itself.
const NOT_AUTO = ["move.legsup", "eye.trataka", "breath.kapalabhati"];

export function allowedFor(p: Protocol, limits: string[]): boolean {
  return limits.every((l) => {
    if (l === "lumbar") return p.lumbar_safe && p.id !== "move.twist";
    if (l === "wrist") return p.id !== "move.wrist";
    if (l === "neck") return p.id !== "move.neck";
    if (l === "knee") return p.id !== "move.legsup";
    return true;
  });
}

const inHours = (p: Protocol, hour: number) => hour >= p.allowed_hours[0] && hour < p.allowed_hours[1];

export function select(phase: DayPhase, hour: number, limits: string[], turn: number): Protocol {
  if (limits.includes("lumbar") && turn % 3 === 2) return find("move.backext");
  if (phase === "WindDown" || phase === "Night") {
    // Calm, but not the same two drills every night: breathing, gentle movement and an eye rest take turns.
    const calm = ["breath.box", "move.catcow", "breath.coherent", "eye.palming", "breath.nadi", "move.neck", "breath.478", "move.shoulder", "breath.bhramari", "eye.blink"]
      .map(find)
      .filter((p) => allowedFor(p, limits) && (inHours(p, hour) || (p.id === "breath.478" && (hour >= 21 || hour < 7))));
    if (calm.length) return calm[turn % calm.length];
  }
  const pool = PACK.filter((p) => p.category !== "Meditation" && !NOT_AUTO.includes(p.id) && inHours(p, hour) && allowedFor(p, limits));
  return pool.length ? pool[turn % pool.length] : find("breath.coherent");
}

// The background each session gets when the user leaves it on Auto.
export function autoAmbient(p: Protocol): string {
  if (p.id === "breath.ujjayi") return "river";
  if (p.id === "breath.478" || p.id === "eye.trataka") return "binaural_rest";
  if (p.id === "breath.coherent") return "binaural_recovery";
  if (p.id === "breath.kapalabhati") return "binaural_focus";
  switch (p.category) {
    case "Eye": return "valley_ridge";
    case "Breath": return "valley_lake";
    case "Move": return "valley_terrace";
    default: return "tanpura";
  }
}

// ---- the sky: real sunrise and sunset from the phone's time zone ----
function solar(date: Date, lat: number, lon: number, tz: number) {
  const start = new Date(date.getFullYear(), 0, 0);
  const doy = Math.floor((date.getTime() - start.getTime()) / 86400000);
  const frac = ((2 * Math.PI) / 365) * (doy - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(frac) - 0.032077 * Math.sin(frac) - 0.014615 * Math.cos(2 * frac) - 0.040849 * Math.sin(2 * frac));
  const decl = 0.006918 - 0.399912 * Math.cos(frac) + 0.070257 * Math.sin(frac) - 0.006758 * Math.cos(2 * frac) + 0.000907 * Math.sin(2 * frac) - 0.002697 * Math.cos(3 * frac) + 0.00148 * Math.sin(3 * frac);
  const latR = (lat * Math.PI) / 180;
  const zen = (90.833 * Math.PI) / 180;
  const cosHa = Math.max(-1, Math.min(1, (Math.cos(zen) - Math.sin(latR) * Math.sin(decl)) / (Math.cos(latR) * Math.cos(decl))));
  const ha = (Math.acos(cosHa) * 180) / Math.PI;
  const noon = 720 - 4 * lon - eq + tz;
  return { sunrise: Math.round(noon - 4 * ha), sunset: Math.round(noon + 4 * ha) };
}

export const hhmm = (s: string, fallback: number) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : fallback;
};

export function phaseAt(d: Date, windDownStart: number): DayPhase {
  const tz = -d.getTimezoneOffset();
  const s = solar(d, 20, tz / 4, tz);
  const mins = d.getHours() * 60 + d.getMinutes();
  const winding = windDownStart < 180 ? mins >= windDownStart && mins < 180 : mins >= windDownStart || mins < 180;
  if (winding) return "WindDown";
  if (mins < 180 || mins >= 1320) return "Night";
  if (mins < s.sunrise) return "Predawn";
  if (mins < 720) return "Morning";
  if (mins < s.sunset) return "Day";
  return "Evening";
}

// Is this moment inside the user's reminder hours? The window may cross midnight.
export function inWorkHours(d: Date, start: number, end: number): boolean {
  const m = d.getHours() * 60 + d.getMinutes();
  return start <= end ? m >= start && m < end : m >= start || m < end;
}

export function cycleMinutes(mode: string): number {
  const n = Number(String(mode).split("_")[0]);
  return n === 25 || n === 52 || n === 90 ? n : 52;
}
