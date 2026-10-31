import { useEffect, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { api, minToHHMM, type RoutineAnchor } from "../lib/ipc";

// Settings — includes the editable-but-mandatory routine anchors panel.
export default function Settings() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [anchors, setAnchors] = useState<RoutineAnchor[]>([]);

  useEffect(() => {
    api.getSettings().then(setSettings);
    api.getRoutineAnchors().then(setAnchors);
  }, []);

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
    <div className="h-full overflow-y-auto bg-hud-bg text-hud-text p-8">
      <header className="flex items-center gap-4">
        <button onClick={() => (window.location.hash = "#/dashboard")}
          className="text-hud-dim">← Back</button>
        <h1 className="text-xl tracking-[0.25em] text-hud-teal">SETTINGS</h1>
      </header>

      <Tabs.Root defaultValue="schedule" className="mt-6">
        <Tabs.List className="flex gap-2 border-b border-hud-edge pb-2">
          {["schedule", "sensing", "circadian", "privacy"].map((t) => (
            <Tabs.Trigger key={t} value={t}
              className="px-3 py-1 rounded text-sm capitalize data-[state=active]:bg-hud-teal data-[state=active]:text-hud-bg">
              {t}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        {/* --- Schedule: mandatory routine anchors --- */}
        <Tabs.Content value="schedule" className="mt-5 space-y-4">
          <p className="text-hud-dim text-sm">
            Meals and your yoga class are <b>mandatory</b> — you can move the
            time within its allowed window, but the app keeps them in your day.
          </p>
          {anchors.map((a) => (
            <div key={a.id} className="rounded-lg bg-hud-panel border border-hud-edge p-4 flex items-center gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span>{a.label}</span>
                  {a.mandatory && (
                    <span className="text-xs px-2 py-0.5 rounded bg-hud-amber/20 text-hud-amber">
                      mandatory
                    </span>
                  )}
                  {a.requires_confirm && (
                    <span className="text-xs text-hud-dim">tap to start each day</span>
                  )}
                </div>
                <div className="text-hud-dim text-xs mt-1">
                  Allowed window {minToHHMM(a.window_start_min)}–{minToHHMM(a.window_end_min)} ·
                  min {Math.round(a.min_duration_s / 60)} min
                </div>
              </div>
              <input
                type="time"
                defaultValue={minToHHMM(a.start_min)}
                onBlur={(e) => moveAnchor(a, e.target.value)}
                className="bg-hud-bg border border-hud-edge rounded px-2 py-1"
              />
            </div>
          ))}
          <button onClick={() => api.confirmYogaClass()}
            className="px-4 py-2 rounded bg-hud-teal text-hud-bg text-sm">
            Start today's yoga class (1 h)
          </button>
        </Tabs.Content>

        {/* --- Sensing --- */}
        <Tabs.Content value="sensing" className="mt-5 space-y-3">
          <Toggle label="Tier 1 — keystroke & mouse dynamics"
            on={settings.tier1_input === "on"}
            onToggle={(v) => set("tier1_input", v ? "on" : "off")} />
          <div className="rounded-lg bg-hud-panel border border-hud-edge p-4">
            <div className="flex items-center justify-between">
              <span>Tier 2 — webcam blink & posture</span>
              <span className="text-hud-dim text-sm">
                {settings.tier2_webcam === "on" ? "On" : "Off"}
              </span>
            </div>
            <p className="text-hud-dim text-xs mt-1">
              On-device only. Frames are never saved or transmitted.
            </p>
            {settings.tier2_webcam !== "on" && (
              <button onClick={() => api.enableWebcam(true).then(() => set("tier2_webcam", "on"))}
                className="mt-2 text-sm text-hud-teal">Enable webcam (opens consent)</button>
            )}
          </div>
          <button onClick={() => api.recalibrateStrain()}
            className="text-sm text-hud-teal">Recalibrate Strain Index</button>
        </Tabs.Content>

        {/* --- Circadian --- */}
        <Tabs.Content value="circadian" className="mt-5 space-y-3">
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
        <Tabs.Content value="privacy" className="mt-5 space-y-2 text-sm">
          <p className="text-hud-dim">
            AURA BREAK has no network capability. All data lives in
            %APPDATA%/AuraBreak/data.sqlite on this machine only.
          </p>
          <button onClick={() => api.exportData("csv")}
            className="text-hud-teal">Export all data (CSV)</button>
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}

function Toggle({ label, on, onToggle }: { label: string; on: boolean; onToggle: (v: boolean) => void }) {
  return (
    <div className="rounded-lg bg-hud-panel border border-hud-edge p-4 flex items-center justify-between">
      <span>{label}</span>
      <button onClick={() => onToggle(!on)}
        className={`w-12 h-6 rounded-full ${on ? "bg-hud-teal" : "bg-hud-edge"}`}>
        <div className={`w-5 h-5 rounded-full bg-hud-bg transition-transform ${on ? "translate-x-6" : "translate-x-1"}`} />
      </button>
    </div>
  );
}
function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="rounded-lg bg-hud-panel border border-hud-edge p-4 flex items-center justify-between">
      <span>{label}</span>
      <input type="time" defaultValue={value} onBlur={(e) => onChange(e.target.value)}
        className="bg-hud-bg border border-hud-edge rounded px-2 py-1" />
    </div>
  );
}
