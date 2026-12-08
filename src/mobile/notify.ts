// Reminders: the phone tells you when a break is due, even with the app closed.
// They are notifications the phone itself keeps. Nothing is sent to any server.
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { LocalNotifications } from "@capacitor/local-notifications";
import { cycleMinutes, hhmm, inWorkHours, phaseAt, select } from "./engine";
import anchorsRaw from "./anchors.json";
import { dayKey, load } from "./store";

const native = () => Capacitor.isNativePlatform();
const CHANNEL = "breaks";
const WATER = "water";
const WATER_AHEAD = 10; // water reminders kept scheduled at any time
const AHEAD = 24; // breaks kept scheduled at any time
let timer: number | null = null;

export async function setupNotifications() {
  if (!native()) return;
  // The back button goes back to the valley first, and leaves the app from there.
  try {
    App.addListener("backButton", () => {
      const h = window.location.hash;
      if (h && h !== "#/" && h !== "#/dashboard") window.location.hash = "#/dashboard";
      else App.exitApp();
    });
  } catch { /* the phone's own back behaviour applies */ }
  try {
    await LocalNotifications.createChannel({ id: CHANNEL, name: "Break reminders", description: "A gentle reminder when a break is due", importance: 4, visibility: 1, vibration: true });
    await LocalNotifications.createChannel({ id: WATER, name: "Water reminders", description: "A gentle reminder to drink a glass of water", importance: 4, visibility: 1, vibration: true });
    LocalNotifications.addListener("localNotificationActionPerformed", (ev) => {
      const route = (ev.notification.extra as { route?: string } | undefined)?.route;
      if (route) window.location.hash = `#/${route}`;
    });
  } catch { /* the app still works without reminders */ }
}

export async function askPermission(): Promise<boolean> {
  if (!native()) return false;
  try {
    const cur = await LocalNotifications.checkPermissions();
    if (cur.display === "granted") return true;
    const r = await LocalNotifications.requestPermissions();
    return r.display === "granted";
  } catch { return false; }
}

export function rescheduleSoon() {
  if (!native()) return;
  if (timer !== null) clearTimeout(timer);
  timer = window.setTimeout(() => { timer = null; reschedule(); }, 800);
}

async function reschedule() {
  try {
    const s = load();
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
    if (s.settings.onboarded !== "true" || s.settings.paused === "true") return;
    const breaksOn = s.settings.reminders !== "off";
    const waterOn = s.settings.water_on !== "off";
    if (!breaksOn && !waterOn) return;
    if (!(await askPermission())) return;

    const start = hhmm(s.settings.work_start, 540);
    const end = hhmm(s.settings.work_end, 1260);
    const wind = hhmm(s.settings.wind_down_start, 1290);
    const cycle = cycleMinutes(s.settings.cycle_mode) * 60000;
    // How firmly Aura coaches: gentle asks once, firm asks again after ten minutes, drill-sergeant after five and ten.
    const again = s.settings.intensity === "drill-sergeant" ? [5, 10] : s.settings.intensity === "gentle" ? [] : [10];
    let limits: string[] = [];
    try { limits = JSON.parse(s.settings.limitations || "[]"); } catch { /* none */ }

    const items: Parameters<typeof LocalNotifications.schedule>[0]["notifications"] = [];
    let t = Math.max(s.nextBreakAt, Date.now() + 60000);
    let turn = s.turn;
    for (let k = 0, guard = 0; breaksOn && k < AHEAD && guard < 600; guard++) {
      if (inWorkHours(new Date(t), start, end)) {
        const d = new Date(t);
        const p = select(phaseAt(d, wind), d.getHours(), limits, turn++);
        items.push({
          id: 100 + k, channelId: CHANNEL, title: "Time for a short break",
          body: `${p.name}. ${p.mechanism}`, schedule: { at: d, allowWhileIdle: true },
          extra: { route: `break?p=${p.id}&b=-1&t=${p.category === "Meditation" ? "long" : "short"}` },
        });
        again.forEach((min, j) => items.push({
          id: 1000 + k * 3 + j, channelId: CHANNEL, title: "Your break is still waiting",
          body: p.name, schedule: { at: new Date(t + min * 60000), allowWhileIdle: true },
          extra: { route: `break?p=${p.id}&b=-1&t=${p.category === "Meditation" ? "long" : "short"}` },
        }));
        k++;
        t += cycle;
      } else t += 15 * 60000;
    }
    // Meals and stretch time repeat every day at their own hour.
    for (const a of breaksOn ? anchorsRaw : []) {
      const m = s.anchorStart[a.kind] ?? a.start_min;
      items.push({
        id: 10 + a.id, channelId: CHANNEL, title: a.label, body: "It is time. The screen can wait.",
        schedule: { on: { hour: Math.floor(m / 60), minute: m % 60 }, allowWhileIdle: true }, extra: { route: "dashboard" },
      });
    }
    // Water: a glass every so often inside the work hours, counted from the last glass logged.
    // Once today's glasses are done, nothing more is asked today. Logging a glass reschedules this.
    if (waterOn) {
      const every = Math.min(240, Math.max(15, Number(s.settings.water_every_min) || 60)) * 60000;
      const goal = Number(s.settings.water_goal) || 8;
      const today = dayKey();
      const doneToday = (s.hydration[today] ?? 0) >= goal;
      let w = Math.max((s.lastDrinkAt || 0) + every, Date.now() + 5 * 60000);
      for (let k = 0, guard = 0; k < WATER_AHEAD && guard < 400; guard++, w += every) {
        const d = new Date(w);
        if (doneToday && dayKey(d) === today) continue;
        if (!inWorkHours(d, start, end)) continue;
        items.push({
          id: 2000 + k, channelId: WATER, title: "Time for a glass of water",
          body: `Your goal today is ${goal} glasses. Drink one now, then tap + glass to log it.`,
          schedule: { at: d, allowWhileIdle: true }, extra: { route: "dashboard" },
        });
        k++;
      }
    }
    if (items.length) await LocalNotifications.schedule({ notifications: items });
  } catch { /* reminders are a convenience; the app does not depend on them */ }
}

