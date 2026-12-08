import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { api, on, type Dashboard as DashData, type EngineSnapshot, type Journey, type WaterStatus } from "../lib/ipc";
import Scene from "../world/Scene";
import AuraWisp, { type Mood } from "../world/AuraWisp";
import { Glass, GlowButton, LanternIcon, Page, Ring, SpeechBubble } from "../world/ui";
import { REALMS, valleyFor, type Realm } from "../world/plates";
import { levelOf } from "../world/journey";

const CYCLE_S = 52 * 60;
const REALM_KEY: Record<string, string> = { Eye: "eye", Breath: "breath", Move: "move", Meditation: "med" };

// Home is the valley itself. Each place on the map is a kind of break; every lantern in the
// sky is a break you took. The live engine state and your day sit on glass along the bottom.
export default function Dashboard() {
  const [engine, setEngine] = useState<EngineSnapshot | null>(null);
  const [data, setData] = useState<DashData | null>(null);
  const [journey, setJourney] = useState<Journey | null>(null);
  const [range, setRange] = useState<"day" | "week">("day");
  const [hydration, setHydration] = useState(0);
  const [warmScreen, setWarmScreen] = useState(false);
  const [mood, setMood] = useState<string | null>(null);
  const [energy, setEnergy] = useState<number | null>(null);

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
    api.getSettings().then((s) => setWarmScreen(s.warm_screen_auto !== "off"));
    api.getJourney().then(setJourney).catch(() => {});
  }, []);

  useEffect(() => {
    api.getDashboard(range).then((d) => { setData(d); setHydration(d.hydration_glasses); });
  }, [range]);

  const [water, setWater] = useState<WaterStatus | null>(null);
  useEffect(() => {
    const load = () => api.getWaterStatus().then(setWater).catch(() => {});
    load();
    const t = window.setInterval(load, 30000);
    return () => window.clearInterval(t);
  }, []);

  async function drink() {
    const r = await api.logHydration(1);
    setHydration(r.total_today);
    api.getWaterStatus().then(setWater).catch(() => {});
  }

  const goalShown = (water?.goal ?? 8) * (range === "week" ? 7 : 1);
  const nextS = engine?.next_break_in_s ?? 0;
  const nextMin = Math.ceil(nextS / 60);
  const strain = Math.round(engine?.strain_index ?? 0);
  const total = journey?.total ?? 0;
  const level = levelOf(total);
  const auraMood: Mood = strain >= 70 ? "tired" : nextMin <= 2 ? "speak" : "calm";

  return (
    <Page>
      <Scene plate={valleyFor(engine?.day_phase)} lanternCount={Math.min(total, 60)}
        overlay={REALMS.map((r) => <Hotspot key={r.category} realm={r} count={journey?.by_realm[REALM_KEY[r.category]] ?? 0} />)}>
        <div className="absolute inset-0 pointer-events-none flex flex-col justify-between">
          <header className="pointer-events-auto flex items-start justify-between px-6 pt-5">
            <div>
              <h1 className="font-display text-3xl tracking-[0.16em] text-white drop-shadow-lg">AURA BREAK</h1>
              <div className="mt-1 flex items-center gap-2 text-sm text-amber-100/90">
                <LanternIcon size={12} />
                <span>{total} {total === 1 ? "lantern" : "lanterns"}</span>
                <span className="text-white/40">·</span>
                <span>{level.name}</span>
                {level.next && (
                  <span className="ml-1 inline-block h-1 w-16 rounded bg-white/15 overflow-hidden" title={`${level.next.at - total} more to ${level.next.name}`}>
                    <motion.span className="block h-full bg-amber-300" initial={{ width: 0 }} animate={{ width: `${level.progress * 100}%` }} transition={{ duration: 1.2 }} />
                  </span>
                )}
              </div>
              {warmScreen && engine && ["Evening", "Night", "WindDown"].includes(engine.day_phase) && (
                <p className="mt-2 max-w-[250px] text-xs leading-snug text-amber-200/90">
                  The sun is down. Turn on Night light in Windows to warm your screen.
                </p>
              )}
            </div>
            <div className="flex flex-col items-end gap-3">
              <nav className="flex gap-2 text-sm">
                <div className="glass flex p-0.5 !rounded-full">
                  {(["day", "week"] as const).map((r) => (
                    <button key={r} onClick={() => setRange(r)}
                      className={`px-3 py-1 rounded-full capitalize transition ${range === r ? "bg-hud-teal text-hud-bg" : "text-white/80 hover:text-white"}`}>
                      {r}
                    </button>
                  ))}
                </div>
                <button onClick={() => (window.location.hash = "#/library")} className="btn-ghost">Sessions</button>
                <button onClick={() => (window.location.hash = "#/settings")} className="btn-ghost">Settings</button>
              </nav>
              <div className="flex items-start gap-1">
                <SpeechBubble className="w-[300px]">
                  <p className="text-sm leading-snug text-white">{data?.insight ?? "Gathering data…"}</p>
                  <p className="mt-1 text-xs text-white/60">Dominant fatigue signal: {data?.dominant_fatigue ?? "—"}</p>
                  <div className="mt-2 flex items-center gap-1.5">
                    <span className="text-xs text-white/60 mr-0.5">Mood</span>
                    {(["good", "neutral", "low"] as const).map((m) => (
                      <button key={m} onClick={() => { setMood(m); api.submitMood(m); }} title={m} aria-label={`Mood ${m}`}
                        className={`check-pip capitalize ${mood === m ? "is-picked" : ""}`}><Face kind={m} /></button>
                    ))}
                    <span className="text-xs text-white/60 ml-2 mr-0.5">Energy</span>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} onClick={() => { setEnergy(n); api.submitEnergy(n); }} aria-label={`Energy ${n}`}
                        className={`check-pip text-xs ${energy === n ? "is-picked" : ""}`}>{n}</button>
                    ))}
                  </div>
                </SpeechBubble>
              </div>
            </div>
          </header>

          <footer className="pointer-events-auto px-4 pb-3">
            <div className="flex items-stretch gap-2.5">
              <Glass className="flex items-center gap-2 px-3 py-2 w-[352px] shrink-0"
                initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.7 }}>
                <AuraWisp size={84} mood={auraMood} tone={strain >= 70 ? "#f0b54f" : "#4fd1c5"} className="-ml-2 -mr-1" />
                <Ring value={1 - nextS / CYCLE_S} size={66} stroke={5}>
                  <span className="text-sm font-semibold tabular-nums text-white">{nextMin}m</span>
                </Ring>
                <div className="min-w-0 flex-1 pl-1">
                  <div className="text-xs text-white/60">{engine?.day_phase ?? ""}</div>
                  <div className="font-display text-lg text-white leading-tight">{engine?.state ?? "—"}</div>
                  <GlowButton onClick={() => api.startBreakNow("short")} className="mt-1.5 !py-1 !px-2.5 text-xs whitespace-nowrap">Start break now</GlowButton>
                </div>
              </Glass>
              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                <div className="flex-1 grid grid-cols-4 gap-2.5">
                  <Tile title="Focus" delay={0.05}>
                    <Big>{data ? (data.focus_seconds / 3600).toFixed(1) : "0"}<Unit>h</Unit></Big>
                    <div className="tile-bar"><motion.span animate={{ width: `${Math.min(100, ((data?.focus_seconds ?? 0) / 28800) * 100)}%` }} transition={{ duration: 1 }} /></div>
                  </Tile>
                  <Tile title="Breaks" delay={0.1}>
                    <Big>{data?.breaks_taken ?? 0}<Unit> taken</Unit></Big>
                    <div className="text-xs text-white/60">{data?.breaks_skipped ?? 0} skipped</div>
                  </Tile>
                  <Tile title="Hydration" delay={0.15} side={<Vessel fill={hydration / goalShown} />}>
                    <Big>{hydration}<Unit> / {goalShown}</Unit></Big>
                    <button data-sfx="water_drop" onClick={drink} className="text-xs text-hud-teal hover:text-white">+ glass</button>
                    <div className="text-[11px] leading-tight text-white/60">
                      {water?.on === false ? "reminders off" : water?.next_in_min == null ? (water ? "goal reached" : "") : `next reminder in ${water.next_in_min} min`}
                    </div>
                  </Tile>
                  <Tile title="Strain Index" delay={0.2} side={<Ember value={strain} />}>
                    <Big>{strain}</Big>
                    <div className="text-[11px] leading-tight text-white/60">{engine?.calibrating ? "calibrating — first 7 days" : "against your own week"}</div>
                  </Tile>
                </div>
                <div className="flex justify-end gap-4 pr-1 text-xs">
                  <button onClick={() => api.exportData("csv")} className="link-soft">Export CSV</button>
                  <button onClick={() => api.exportData("md")} className="link-soft">Export Markdown</button>
                  <button onClick={() => (window.location.hash = "#/log-break")} className="link-soft">Log a break</button>
                </div>
              </div>
            </div>
          </footer>
        </div>
      </Scene>
    </Page>
  );
}

function Hotspot({ realm, count }: { realm: Realm; count: number }) {
  return (
    <button onClick={() => (window.location.hash = `#/library?realm=${realm.category}`)}
      className="hotspot" style={{ left: `${realm.map[0]}%`, top: `${realm.map[1]}%` }}
      aria-label={`${realm.place}: ${realm.title}`}>
      <span className="hotspot-ring" />
      <span className="hotspot-ring hotspot-ring-2" />
      <span className="hotspot-dot" />
      <span className={`hotspot-label ${realm.labelRight ? "to-right" : ""}`}>
        <span className="font-display text-[15px] leading-none text-white">{realm.place}</span>
        <span className="mt-0.5 flex items-center gap-1 text-[11px] leading-none text-white/70">
          {realm.title}
          {count > 0 && <><span className="text-white/30">·</span><LanternIcon size={7} />{count}</>}
        </span>
      </span>
    </button>
  );
}

function Tile({ title, children, side, delay = 0 }: { title: string; children: React.ReactNode; side?: React.ReactNode; delay?: number }) {
  return (
    <Glass className="relative overflow-hidden px-3 py-2 min-w-0"
      initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.7, delay }}>
      <div className="text-xs text-white/60">{title}</div>
      {children}
      {side && <div className="absolute right-2 bottom-2">{side}</div>}
    </Glass>
  );
}
const Big = ({ children }: { children: React.ReactNode }) => <div className="font-display text-2xl leading-tight text-white">{children}</div>;
const Unit = ({ children }: { children: React.ReactNode }) => <span className="font-sans text-xs text-white/60">{children}</span>;

// A clay vessel that fills as you drink.
function Vessel({ fill }: { fill: number }) {
  const h = Math.min(1, fill) * 30;
  return (
    <svg width="26" height="38" viewBox="0 0 26 38" aria-hidden>
      <defs><clipPath id="vessel"><path d="M9 3h8v5c5 3 7 8 7 13 0 8-5 14-11 14S2 29 2 21c0-5 2-10 7-13z" /></clipPath></defs>
      <g clipPath="url(#vessel)">
        <rect width="26" height="38" fill="rgba(255,255,255,.1)" />
        <motion.rect x="-6" width="38" animate={{ y: 35 - h, height: h + 3 }} transition={{ type: "spring", stiffness: 60, damping: 12 }} fill="#4fd1c5" />
      </g>
      <path d="M9 3h8v5c5 3 7 8 7 13 0 8-5 14-11 14S2 29 2 21c0-5 2-10 7-13z" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="1.3" />
    </svg>
  );
}

// An ember that burns brighter as strain rises.
function Ember({ value }: { value: number }) {
  const k = Math.min(1, value / 100);
  return (
    <motion.div className="rounded-full" animate={{ scale: [1, 1 + 0.12 * k + 0.03, 1] }} transition={{ duration: 3 - k * 1.6, repeat: Infinity, ease: "easeInOut" }}
      style={{ width: 26, height: 26, background: `radial-gradient(circle, #fff3d0 0%, #f0b54f ${30 + k * 20}%, rgba(240,120,50,${0.3 + k * 0.5}) 62%, transparent 74%)`, opacity: 0.45 + k * 0.55 }} aria-hidden />
  );
}

function Face({ kind }: { kind: "good" | "neutral" | "low" }) {
  const mouth = kind === "good" ? "M6 12q4 4 8 0" : kind === "neutral" ? "M6.5 13h7" : "M6 14q4-3.5 8 0";
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden>
      <circle cx="7" cy="8" r="1.3" fill="currentColor" />
      <circle cx="13" cy="8" r="1.3" fill="currentColor" />
      <path d={mouth} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
