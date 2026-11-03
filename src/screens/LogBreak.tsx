import { useState } from "react";
import { api } from "../lib/ipc";
import Scene from "../world/Scene";
import { Glass, GhostButton, GlowButton, LanternRise, Page } from "../world/ui";

// A break you took away from the app still counts, and still lights a lantern.
export default function LogBreak() {
  const [label, setLabel] = useState("");
  const [minutes, setMinutes] = useState(15);
  const [saved, setSaved] = useState(false);

  async function save() {
    await api.logManualBreak(label.trim() || "Break", String(minutes));
    setSaved(true);
    setTimeout(() => { window.location.hash = "#/dashboard"; }, 2200);
  }

  return (
    <Page>
      <Scene plate="valleyDusk">
        <div className="h-full flex items-center justify-center p-4 sm:p-10">
          {saved ? <LanternRise caption="It counts. Another lantern is lit." /> : (
            <Glass className="w-[440px] max-w-full p-5 sm:p-8" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.7 }}>
              <h1 className="font-display text-3xl text-white">Log a break</h1>
              <label className="block mt-5 text-sm text-white/70">What was it?
                <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="A walk outside" className="field mt-1 w-full" />
              </label>
              <label className="block mt-4 text-sm text-white/70">How long, in minutes?
                <input type="number" min={1} max={480} value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value) || 1)} className="field mt-1 w-28" />
              </label>
              <div className="mt-7 flex justify-between">
                <GhostButton onClick={() => (window.location.hash = "#/dashboard")}>Cancel</GhostButton>
                <GlowButton onClick={save}>Save</GlowButton>
              </div>
            </Glass>
          )}
        </div>
      </Scene>
    </Page>
  );
}
