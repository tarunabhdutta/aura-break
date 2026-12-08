import { useEffect, useState } from "react";
import { breathSfx } from "../lib/sfx";
import * as Tabs from "@radix-ui/react-tabs";
import { motion } from "framer-motion";
import { api, minToHHMM, type RoutineAnchor } from "../lib/ipc";
import Scene from "../world/Scene";
import { MOBILE } from "../mobile/flag";
import { BackBar, GlowButton, LanternToggle, Page } from "../world/ui";

// Settings — the study in the valley. Includes the editable-but-mandatory routine anchors.
export default function Settings() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [anchors, setAnchors] = useState<RoutineAnchor[]>([]);
  const [previewing, setPreviewing] = useState(false);

  useEffect(() => {
    api.getSettings().then(setSettings);
    api.getRoutineAnchors().then(setAnchors);
    return () => { api.previewAmbient(null); };
  }, []);

  function preview() {
    const on = !previewing;
    setPreviewing(on);
    const choice = settings.ambient ?? "auto";
    const name = choice === "auto" ? "valley_lake" : choice === "none" ? null : choice;
    api.previewAmbient(on ? name : null);
  }

  function set(key: string, value: string) {
    setSettings((s) => ({ ...s, [key]: value }));
    api.updateSetting(key, value);
  }

  async function moveAnchor(a: RoutineAnchor, hhmm: string) {
    const [h, m] = hhmm.split(":").map(Number);
    const res = await api.updateRoutineAnchor(a.id, h * 60 + m);
    setAnchors((list) =>
      list.map((x) => (x.id === a.id ? { ...x, start_min: res.applied_min } : x))
    );
  }

  return (
    <Page>
      <Scene plate="study">
        <div className="h-full flex flex-col">
          <BackBar title="Settings" sub="Your day, your sound, your data." />
          <Tabs.Root defaultValue="schedule" className="mt-4 flex-1 min-h-0 flex flex-col">
            <Tabs.List className="flex gap-2 px-4 sm:px-8 overflow-x-auto pb-1">
              {(MOBILE ? ["schedule", "sound", "circadian", "privacy", "motion"] : ["schedule", "sound", "sensing", "circadian", "privacy", "motion"]).map((t) => (
                <Tabs.Trigger key={t} value={t} className="tab-pill capitalize shrink-0">{t}</Tabs.Trigger>
              ))}
            </Tabs.List>

            <div className="mt-4 flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 pb-8 max-w-[860px] w-full">
              {/* --- Schedule: mandatory routine anchors --- */}
              <Tabs.Content value="schedule" className="space-y-3">
                <p className="text-white/75 text-sm">
                  {MOBILE ? "Meals and stretch time each send one reminder a day. You can move the time within its allowed window."
                    : <>Meals and your yoga class are <b className="text-white">mandatory</b> — you can move the
                  time within its allowed window, but the app keeps them in your day.</>}
                </p>
                {!MOBILE && (
                  <Toggle label="Start AURA BREAK when Windows starts"
                    on={settings.autostart !== "off"}
                    onToggle={(v) => set("autostart", v ? "on" : "off")} />
                )}
                <SunArc anchors={anchors} />
                {anchors.map((a) => (
                  <div key={a.id} className="glass row">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-white">{a.label}</span>
                        {a.mandatory && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-hud-amber/20 text-amber-200">
                            mandatory
                          </span>
                        )}
                        {a.requires_confirm && (
                          <span className="text-xs text-white/60">tap to start each day</span>
                        )}
                      </div>
                      <div className="text-white/60 text-xs mt-1">
                        Allowed window {minToHHMM(a.window_start_min)}–{minToHHMM(a.window_end_min)} ·
                        min {Math.round(a.min_duration_s / 60)} min
                      </div>
                    </div>
                    <input
                      type="time"
                      defaultValue={minToHHMM(a.start_min)}
                      onBlur={(e) => moveAnchor(a, e.target.value)}
                      className="field"
                    />
                  </div>
                ))}
                {!MOBILE && <GlowButton onClick={() => api.confirmYogaClass()} className="text-sm">
                  Start today's yoga class (1 h)
                </GlowButton>}
                <Choice label="Focus cycle" value={settings.cycle_mode ?? "52_17"}
                  onChange={(v) => set("cycle_mode", v)}
                  options={[["25_5", "25 min focus"], ["52_17", "52 min focus"], ["90_20", "90 min focus"]]} />
                {!MOBILE && <Choice label="Short prompt between main breaks (an eye drill or a quick movement)" value={settings.micro_interval_min ?? "20"}
                  onChange={(v) => set("micro_interval_min", v)}
                  options={[["10", "Every 10 min"], ["15", "Every 15 min"], ["20", "Every 20 min"], ["30", "Every 30 min"], ["45", "Every 45 min"], ["60", "Every 60 min"], ["0", "Off"]]} />}
                {MOBILE && <Toggle label="Break reminders" on={settings.reminders !== "off"}
                  onToggle={(v) => set("reminders", v ? "on" : "off")} />}
                <Toggle label="Water reminders: a card asks for a glass of water while you work"
                  on={settings.water_on !== "off"}
                  onToggle={(v) => set("water_on", v ? "on" : "off")} />
                {settings.water_on !== "off" && (
                  <>
                    <Choice label="Remind me every" value={settings.water_every_min ?? "60"}
                      onChange={(v) => set("water_every_min", v)}
                      options={[["30", "30 min"], ["45", "45 min"], ["60", "1 hour"], ["90", "90 min"], ["120", "2 hours"]]} />
                    <Choice label="Glasses a day" value={settings.water_goal ?? "8"}
                      onChange={(v) => set("water_goal", v)}
                      options={[["6", "6"], ["8", "8"], ["10", "10"], ["12", "12"]]} />
                    <p className="text-white/60 text-xs">
                      {MOBILE
                        ? "Reminders come only inside your work hours, and stop for the day once the glasses are done. Logging a glass restarts the wait."
                        : "The wait counts only time you are working at the screen, so nothing comes while you are away or on a break. It stops for the day once the glasses are done, and a glass you log restarts the wait."}
                    </p>
                  </>
                )}
                {!MOBILE && <Toggle label="Lock the keyboard and mouse for 90 seconds after 4 unbroken hours, if I keep ignoring breaks"
                  on={settings.lockout_enabled === "true"}
                  onToggle={(v) => set("lockout_enabled", v ? "true" : "false")} />}
              </Tabs.Content>

              {/* --- Sound --- */}
              <Tabs.Content value="sound" className="space-y-3">
                <p className="text-white/75 text-sm">
                  Every break already picks a fitting background by itself. Change these only if you want to.
                </p>
                <Toggle label="Spoken guidance" on={settings.voice_on !== "off"}
                  onToggle={(v) => set("voice_on", v ? "on" : "off")} />
                <Level label="Voice volume" value={settings.voice_volume ?? "1.0"}
                  onChange={(v) => set("voice_volume", v)} />
                <Toggle label="Sound effects: breath tones, taps, lanterns" on={settings.sfx_on !== "off"}
                  onToggle={(v) => set("sfx_on", v ? "on" : "off")} />
                <Level label="Effects volume" value={settings.sfx_volume ?? "0.7"}
                  onChange={(v) => set("sfx_volume", v)} />
                <Toggle label="Valley music on the dashboard" on={settings.valley_music === "on"}
                  onToggle={(v) => set("valley_music", v ? "on" : "off")} />
                <div className="glass p-4">
                  <div className="text-white">Background</div>
                  <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {[["auto", "Auto (fits each break)"], ["none", "Silence"], ["valley_ridge", "Valley ridge"],
                      ["valley_lake", "Valley lake"], ["valley_terrace", "Valley terrace"], ["rain", "Rain"],
                      ["river", "River"], ["forest", "Forest"], ["tanpura", "Tanpura"], ["lofi", "Lo-fi"],
                      ["binaural_focus", "Binaural: focus"], ["binaural_recovery", "Binaural: recovery"],
                      ["binaural_rest", "Binaural: rest"]].map(([v, text]) => {
                      const on = (settings.ambient ?? "auto") === v;
                      return (
                        <button key={v} aria-pressed={on} className={`sound-tile ${on ? "is-on" : ""}`}
                          onClick={() => {
                            set("ambient", v);
                            if (previewing) { setPreviewing(false); api.previewAmbient(null); }
                          }}>
                          <Bars on={on && v !== "none"} seed={v.length} />
                          <span>{text}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <Level label="Background volume" value={settings.ambient_volume ?? "0.4"}
                  onChange={(v) => set("ambient_volume", v)} />
                <div className="flex gap-4 text-sm">
                  <button onClick={preview} className="btn-ghost">
                    {previewing ? "Stop background" : "Hear background"}
                  </button>
                  <button onClick={() => api.playWord("say_done")} className="btn-ghost">Hear voice</button>
                  <button data-sfx="none" className="btn-ghost" onClick={() => {
                    breathSfx("in", 4);
                    setTimeout(() => breathSfx("out", 4), 4000);
                  }}>Hear a breath</button>
                </div>
                <p className="text-white/60 text-xs">Binaural tracks work best on headphones.</p>
              </Tabs.Content>

              {/* --- Sensing --- */}
              <Tabs.Content value="sensing" className="space-y-3">
                <Toggle label="Keystroke & mouse rhythm (timing and counts only, never what you type)"
                  on={settings.tier1_input === "on"}
                  onToggle={(v) => set("tier1_input", v ? "on" : "off")} />
                <button onClick={() => api.recalibrateStrain()} className="btn-ghost text-sm">Recalibrate Strain Index</button>
              </Tabs.Content>

              {/* --- Circadian --- */}
              <Tabs.Content value="circadian" className="space-y-3">
                <Field label="Work start" value={settings.work_start ?? ""}
                  onChange={(v) => set("work_start", v)} />
                <Field label="Work end" value={settings.work_end ?? ""}
                  onChange={(v) => set("work_end", v)} />
                <Field label="Wind-down start" value={settings.wind_down_start ?? ""}
                  onChange={(v) => set("wind_down_start", v)} />
                <Field label="Wind-down target bedtime" value={settings.wind_down_target ?? ""}
                  onChange={(v) => set("wind_down_target", v)} />
                <Toggle label="Auto warm-screen suggestion after sunset"
                  on={settings.warm_screen_auto === "on"}
                  onToggle={(v) => set("warm_screen_auto", v ? "on" : "off")} />
              </Tabs.Content>

              {/* --- Privacy --- */}
              <Tabs.Content value="privacy" className="space-y-3 text-sm">
                <p className="text-white/80">
                  {MOBILE ? "AURA BREAK collects nothing and sends nothing. Everything stays on this phone, and clearing the app's storage removes it."
                    : "AURA BREAK has no network capability. All data lives in %APPDATA%/AuraBreak/data.sqlite on this machine only."}
                </p>
                {!MOBILE && <button onClick={() => api.exportData("csv")} className="btn-ghost">Export all data (CSV)</button>}
              </Tabs.Content>

              {/* --- Motion --- */}
              <Tabs.Content value="motion" className="space-y-3">
                <Toggle label="Full motion in the valley (mist, drifting light, moving pictures). The guides always keep moving."
                  on={settings.motion !== "calm"}
                  onToggle={(v) => {
                    set("motion", v ? "full" : "calm");
                    document.documentElement.dataset.motion = v ? "full" : "calm";
                  }} />
                <p className="text-white/60 text-xs">{MOBILE ? "The app also follows the phone setting that turns off animations." : "The app also follows the Windows setting that turns off animation effects."}</p>
              </Tabs.Content>
            </div>
          </Tabs.Root>
        </div>
      </Scene>
    </Page>
  );
}

// Your anchors on the path of the sun across the day.
function SunArc({ anchors }: { anchors: RoutineAnchor[] }) {
  const now = new Date();
  const at = (min: number): [number, number] => {
    const k = min / 1440;
    return [20 + k * 760, 86 - Math.sin(k * Math.PI) * 70];
  };
  const [sx, sy] = at(now.getHours() * 60 + now.getMinutes());
  const arc = Array.from({ length: 49 }, (_, i) => at((i / 48) * 1440).join(",")).join(" ");
  return (
    <div className="glass px-3 pt-2 pb-1">
      <svg viewBox="0 0 800 104" className="w-full" role="img" aria-label="Your day on the path of the sun">
        <line x1="20" x2="780" y1="86" y2="86" stroke="rgba(255,255,255,.14)" />
        <polyline points={arc} fill="none" stroke="rgba(255,255,255,.28)" strokeWidth="1.5" strokeDasharray="3 5" />
        {anchors.map((a) => {
          const [x, y] = at(a.start_min);
          return (
            <g key={a.id}>
              <motion.circle cx={x} cy={y} r="5" fill={a.done_today ? "#4fd1c5" : "#f0b54f"}
                initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ filter: "drop-shadow(0 0 5px #f0b54f)" }} />
              <text x={x} y={y - 11} textAnchor="middle" fontSize="12" fill="rgba(255,255,255,.85)">{a.label}</text>
            </g>
          );
        })}
        <motion.circle cx={sx} cy={sy} r="9" fill="#fff0c0" animate={{ r: [8.5, 10, 8.5] }} transition={{ duration: 3, repeat: Infinity }}
          style={{ filter: "drop-shadow(0 0 10px #ffc163)" }} />
      </svg>
    </div>
  );
}

function Bars({ on, seed }: { on: boolean; seed: number }) {
  return (
    <span className="flex items-end gap-0.5 h-4" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <motion.span key={i} className="w-1 rounded-sm bg-current"
          animate={on ? { height: [4, 8 + ((seed + i * 5) % 8), 4] } : { height: 4 }}
          transition={on ? { duration: 0.9 + i * 0.2, repeat: Infinity, ease: "easeInOut" } : { duration: 0.3 }} />
      ))}
    </span>
  );
}

function Toggle({ label, on, onToggle }: { label: string; on: boolean; onToggle: (v: boolean) => void }) {
  return (
    <div className="glass row justify-between">
      <span className="text-white">{label}</span>
      <LanternToggle on={on} onToggle={onToggle} label={label} />
    </div>
  );
}
function Choice({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: string[][];
}) {
  return (
    <div className="glass row justify-between">
      <span className="text-white">{label}</span>
      <div className="flex gap-1.5">
        {options.map(([v, text]) => (
          <button key={v} aria-pressed={value === v} onClick={() => onChange(v)}
            className={`tab-pill ${value === v ? "is-active" : ""}`}>{text}</button>
        ))}
      </div>
    </div>
  );
}
function Level({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="glass row justify-between gap-6">
      <span className="text-white">{label}</span>
      <input type="range" min={0} max={1} step={0.05} defaultValue={value} key={value === undefined ? 0 : 1}
        onChange={(e) => onChange(e.target.value)} className="w-40 sm:w-56 accent-[#4fd1c5]" />
    </div>
  );
}
function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="glass row justify-between">
      <span className="text-white">{label}</span>
      <input type="time" defaultValue={value} key={value ? "set" : "empty"} onBlur={(e) => onChange(e.target.value)} className="field" />
    </div>
  );
}
