import { useState } from "react";
import { api } from "../lib/ipc";

// A break you took away from the app still counts.
export default function LogBreak() {
  const [label, setLabel] = useState("");
  const [minutes, setMinutes] = useState(15);

  async function save() {
    await api.logManualBreak(label.trim() || "Break", String(minutes));
    window.location.hash = "#/dashboard";
  }

  return (
    <div className="h-full bg-hud-bg text-hud-text flex items-center justify-center p-10">
      <div className="w-[440px] rounded-2xl bg-hud-panel border border-hud-edge p-8">
        <h1 className="text-xl text-hud-teal">Log a break</h1>
        <label className="block mt-5 text-sm text-hud-dim">What was it?
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="A walk outside"
            className="mt-1 w-full bg-hud-bg border border-hud-edge rounded px-3 py-2 text-hud-text" />
        </label>
        <label className="block mt-4 text-sm text-hud-dim">How long, in minutes?
          <input type="number" min={1} max={480} value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value) || 1)}
            className="mt-1 w-28 bg-hud-bg border border-hud-edge rounded px-3 py-2 text-hud-text" />
        </label>
        <div className="mt-7 flex justify-between">
          <button onClick={() => (window.location.hash = "#/dashboard")}
            className="px-4 py-2 rounded border border-hud-edge">Cancel</button>
          <button onClick={save} className="px-4 py-2 rounded bg-hud-teal text-hud-bg">Save</button>
        </div>
      </div>
    </div>
  );
}
