// The valley on a phone, standing up: the map on top, then Aura and the next break, your day, the four places
// and today's routine. Same world, same words as the desktop dashboard, laid out for one thumb.
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { api, on, type Dashboard as DashData, type EngineSnapshot, type Journey, type RoutineAnchor } from "../lib/ipc";
import Scene from "../world/Scene";
import AuraWisp, { type Mood } from "../world/AuraWisp";
import { Glass, GlowButton, LanternIcon, Page, Ring } from "../world/ui";
import { PLATES, REALMS, valleyFor } from "../world/plates";
import { levelOf } from "../world/journey";

const REALM_KEY: Record<string, string> = { Eye: "eye", Breath: "breath", Move: "move", Meditation: "med" };

export default function MobileDashboard() {
  const [engine, setEngine] = useState<EngineSnapshot | null>(null);
  const [data, setData] = useState<DashData | null>(null);
  const [journey, setJourney] = useState<Journey | null>(null);
  const [anchors, setAnchors] = useState<RoutineAnchor[]>([]);
  const [range, setRange] = useState<"day" | "week">("day");
  const [hydration, setHydration] = useState(0);
  const [goal, setGoal] = useState(8);
  const [mood, setMood] = useState<string | null>(null);
  useEffect(() => { api.getWaterStatus().then((w) => setGoal(w.goal)).catch(() => {}); }, []);

  useEffect(() => {
    api.getEngineState().then(setEngine).catch(() => {});
    const un = on<EngineSnapshot>("engine://tick", setEngine);
    return () => { un.then((u) => u()); };
  }, []);
  // The valley theme plays while the dashboard is on screen, if it is switched on in Settings.
  useEffect(() => {
    api.setValleyMusic(true).catch(() => {});
    return () => { api.setValleyMusic(false).catch(() => {}); };
  }, []);
  useEffect(() => {
    api.getJourney().then(setJourney).catch(() => {});
    api.getRoutineAnchors().then(setAnchors).catch(() => {});
  }, []);
  useEffect(() => {
    api.getDashboard(range).then((d) => { setData(d); setHydration(d.hydration_glasses); });
  }, [range]);

  const nextS = engine?.next_break_in_s ?? 0;
  const cycleS = 52 * 60;
  const nextMin = Math.ceil(nextS / 60);
  const total = journey?.total ?? 0;
  const level = levelOf(total);
  const auraMood: Mood = nextMin <= 2 && engine?.state === "Focus" ? "speak" : "calm";
  const stateText = engine?.state === "Away" ? "Resting" : engine?.state === "Paused" ? "Paused" : "Focus";
  const go = (h: string) => { window.location.hash = h; };

  return (
    <Page>
      <Scene plate={valleyFor(engine?.day_phase)} lanternCount={Math.min(total, 40)} shade="deep">
        <div className="h-full overflow-y-auto px-4 pb-28 pt-[max(env(safe-area-inset-top),18px)]">
          <header className="flex items-start justify-between">
            <div>
              <h1 className="font-display text-[26px] tracking-[0.14em] text-white drop-shadow-lg">AURA BREAK</h1>
              <div className="mt-1 flex items-center gap-2 text-[13px] text-amber-100/90">
                <LanternIcon size={11} />
                <span>{total} {total === 1 ? "lantern" : "lanterns"}</span>
                <span className="text-white/40">·</span>
                <span>{level.name}</span>
              </div>
              {level.next && (
                <span className="mt-1.5 block h-1 w-40 rounded bg-white/15 overflow-hidden" title={`${level.next.at - total} more to ${level.next.name}`}>
                  <motion.span className="block h-full bg-amber-300" initial={{ width: 0 }} animate={{ width: `${level.progress * 100}%` }} transition={{ duration: 1.2 }} />
                </span>
              )}
            </div>
            <div className="glass flex p-0.5 !rounded-full text-sm">
              {(["day", "week"] as const).map((r) => (
                <button key={r} onClick={() => setRange(r)}
                  className={`px-3 py-1 rounded-full capitalize transition ${range === r ? "bg-hud-teal text-hud-bg" : "text-white/80"}`}>{r}</button>
              ))}
            </div>
          </header>

          <div className="relative mt-4 aspect-video w-full overflow-hidden rounded-2xl border border-white/15 shadow-[0_10px_34px_rgba(0,0,0,.45)]">
            <img src={PLATES[valleyFor(engine?.day_phase)]} alt="The valley" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
            <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
            {REALMS.map((r) => (
              <button key={r.category} onClick={() => go(`#/library?realm=${r.category}`)} aria-label={`${r.place}: ${r.title}`}
                className="hotspot" style={{ left: `${r.map[0]}%`, top: `${r.map[1]}%` }}>
                <span className="hotspot-ring" /><span className="hotspot-dot" />
                <span className="hotspot-label hotspot-label-compact">
                  <span className="font-display text-[12px] leading-none text-white">{r.title}</span>
                </span>
              </button>
            ))}
          </div>

          <Glass className="mt-3 flex items-center gap-2 px-3 py-2" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.6 }}>
            <AuraWisp size={78} mood={auraMood} className="-ml-2 -mr-1" />
            <Ring value={engine?.state === "Focus" ? 1 - nextS / cycleS : 0} size={62} stroke={5}>
              <span className="text-sm font-semibold tabular-nums text-white">{engine?.state === "Focus" ? `${nextMin}m` : "—"}</span>
            </Ring>
            <div className="min-w-0 flex-1 pl-1">
              <div className="text-xs text-white/60">{engine?.day_phase ?? ""}</div>
              <div className="font-display text-lg leading-tight text-white">{stateText}</div>
              <GlowButton onClick={() => api.startBreakNow("short")} className="mt-1.5 !py-1.5 !px-3 text-sm whitespace-nowrap">Start break now</GlowButton>
            </div>
          </Glass>

          <div className="mt-3 grid grid-cols-3 gap-2.5">
            <Tile title="Breaks"><Big>{data?.breaks_taken ?? 0}</Big><div className="text-[11px] text-white/60">{data?.breaks_skipped ?? 0} skipped</div></Tile>
            <Tile title="Water"><Big>{hydration}<span className="text-xs text-white/60"> / {goal}</span></Big>
              <button data-sfx="water_drop" onClick={async () => setHydration((await api.logHydration(1)).total_today)} className="text-xs text-hud-teal">+ glass</button></Tile>
            <Tile title="Active days"><Big>{journey?.days_active ?? 0}</Big><div className="text-[11px] text-white/60">with a break</div></Tile>
          </div>

          <Glass className="mt-3 px-3 py-2.5">
            <p className="text-sm leading-snug text-white">{data?.insight ?? "Gathering your day…"}</p>
            <div className="mt-2 flex items-center gap-1.5">
              <span className="mr-1 text-xs text-white/60">Mood</span>
              {(["good", "neutral", "low"] as const).map((m) => (
                <button key={m} onClick={() => { setMood(m); api.submitMood(m); }} aria-label={`Mood ${m}`}
                  className={`check-pip capitalize ${mood === m ? "is-picked" : ""}`}><Face kind={m} /></button>
              ))}
            </div>
          </Glass>

          <h2 className="mt-5 mb-2 font-display text-lg text-white">The four places</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {REALMS.map((r) => (
              <button key={r.category} onClick={() => go(`#/library?realm=${r.category}`)}
                className="relative h-[92px] overflow-hidden rounded-xl border border-white/20 text-left">
                <img src={PLATES[r.plate]} alt="" className="absolute inset-0 h-full w-full object-cover" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/75 to-black/10" />
                <span className="absolute inset-x-2.5 bottom-2">
                  <span className="block font-display text-[15px] leading-tight text-white">{r.place}</span>
                  <span className="flex items-center gap-1 text-[11px] text-white/75">{r.title}
                    {(journey?.by_realm[REALM_KEY[r.category]] ?? 0) > 0 && <><LanternIcon size={7} />{journey?.by_realm[REALM_KEY[r.category]]}</>}
                  </span>
                </span>
              </button>
            ))}
          </div>

          <h2 className="mt-5 mb-2 font-display text-lg text-white">Your day</h2>
          <Glass className="divide-y divide-white/10">
            {anchors.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <div className="min-w-0">
                  <div className={`text-sm ${a.done_today ? "text-white/50 line-through" : "text-white"}`}>{a.label}</div>
                  <div className="text-xs text-white/55">{clock(a.start_min)}</div>
                </div>
                {a.done_today ? <span className="text-xs text-hud-teal">Done</span> : (
                  <button className="btn-ghost !py-1 !px-3 text-xs"
                    onClick={async () => { await api.anchorDone(a.kind); setAnchors(await api.getRoutineAnchors()); }}>Done</button>
                )}
              </div>
            ))}
          </Glass>
        </div>

        <nav className="absolute inset-x-0 bottom-0 z-10 flex justify-center gap-2 px-3 pb-[max(env(safe-area-inset-bottom),10px)] pt-2 bg-gradient-to-t from-black/70 to-transparent">
          <button onClick={() => go("#/library")} className="btn-ghost flex-1 text-sm">Sessions</button>
          <button onClick={() => go("#/log-break")} className="btn-ghost flex-1 text-sm">Log a break</button>
          <button onClick={() => go("#/settings")} className="btn-ghost flex-1 text-sm">Settings</button>
        </nav>
      </Scene>
    </Page>
  );
}

const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

function Tile({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Glass className="px-3 py-2 min-w-0" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.6 }}>
      <div className="text-xs text-white/60">{title}</div>
      {children}
    </Glass>
  );
}
const Big = ({ children }: { children: React.ReactNode }) => <div className="font-display text-2xl leading-tight text-white">{children}</div>;

function Face({ kind }: { kind: "good" | "neutral" | "low" }) {
  const mouth = kind === "good" ? "M6 12q4 4 8 0" : kind === "neutral" ? "M6.5 13h7" : "M6 14q4-3.5 8 0";
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden>
      <circle cx="7" cy="8" r="1.3" fill="currentColor" /><circle cx="13" cy="8" r="1.3" fill="currentColor" />
      <path d={mouth} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
