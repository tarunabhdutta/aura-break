import { useEffect, useState } from "react";
import { api, on, type Dashboard as DashData, type EngineSnapshot } from "../lib/ipc";

// Local-only telemetry dashboard + the live engine ring.
export default function Dashboard() {
  const [engine, setEngine] = useState<EngineSnapshot | null>(null);
  const [data, setData] = useState<DashData | null>(null);
  const [range, setRange] = useState<"day" | "week">("day");
  const [hydration, setHydration] = useState(0);
  const [warmScreen, setWarmScreen] = useState(false);

  useEffect(() => {
    api.getEngineState().then(setEngine).catch(() => {});
    const un = on<EngineSnapshot>("engine://tick", setEngine);
    return () => { un.then((u) => u()); };
  }, []);

  useEffect(() => {
    api.getSettings().then((s) => setWarmScreen(s.warm_screen_auto !== "off"));
  }, []);

  useEffect(() => {
    api.getDashboard(range).then((d) => { setData(d); setHydration(d.hydration_glasses); });
  }, [range]);

  async function drink() {
    const r = await api.logHydration(1);
    setHydration(r.total_today);
  }

  const nextMin = engine ? Math.ceil(engine.next_break_in_s / 60) : 0;

  return (
    <div className="h-full overflow-y-auto bg-hud-bg text-hud-text p-8">
      <header className="flex items-center justify-between">
        <h1 className="text-xl tracking-[0.25em] text-hud-teal">AURA BREAK</h1>
        <nav className="flex gap-2 text-sm">
          {(["day", "week"] as const).map((r) => (
            <button key={r} onClick={() => setRange(r)}
              className={`px-3 py-1 rounded ${range === r ? "bg-hud-teal text-hud-bg" : "border border-hud-edge"}`}>
              {r}
            </button>
          ))}
          <button onClick={() => (window.location.hash = "#/library")}
            className="px-3 py-1 rounded border border-hud-edge">Sessions</button>
          <button onClick={() => (window.location.hash = "#/settings")}
            className="px-3 py-1 rounded border border-hud-edge">Settings</button>
        </nav>
      </header>

      {/* Live engine state */}
      <section className="mt-6 rounded-xl bg-hud-panel border border-hud-edge p-5 flex items-center gap-6">
        <div className="w-20 h-20 rounded-full border-4 border-hud-teal flex items-center justify-center">
          <span className="text-lg">{nextMin}m</span>
        </div>
        <div>
          <div className="text-hud-dim text-sm">State</div>
          <div className="text-lg">{engine?.state ?? "—"} · {engine?.day_phase ?? ""}</div>
          <div className="text-hud-dim text-sm mt-1">
            Strain Index: <span className="text-hud-amber">{Math.round(engine?.strain_index ?? 0)}</span>
            {engine?.calibrating && <span className="ml-2 text-xs">(calibrating — first 7 days)</span>}
          </div>
        </div>
        <button onClick={() => api.startBreakNow("short")}
          className="ml-auto px-4 py-2 rounded bg-hud-teal text-hud-bg">Start break now</button>
      </section>

      {warmScreen && engine && ["Evening", "Night", "WindDown"].includes(engine.day_phase) && (
        <p className="mt-3 text-sm text-hud-amber">
          The sun is down. Turn on Night light in Windows to warm your screen.
        </p>
      )}

      {/* Trackers */}
      <section className="mt-6 grid grid-cols-3 gap-4">
        <Card title="Focus">
          <Big>{data ? (data.focus_seconds / 3600).toFixed(1) : "0"}h</Big>
        </Card>
        <Card title="Breaks">
          <Big>{data?.breaks_taken ?? 0}<span className="text-hud-dim text-base"> taken</span></Big>
          <div className="text-hud-dim text-sm">{data?.breaks_skipped ?? 0} skipped</div>
        </Card>
        <Card title="Hydration">
          <Big>{hydration}<span className="text-hud-dim text-base"> / 8</span></Big>
          <button onClick={drink} className="mt-1 text-sm text-hud-teal">+ glass</button>
        </Card>
      </section>

      {/* Insight */}
      <section className="mt-6 rounded-xl bg-hud-panel border border-hud-edge p-5">
        <div className="text-hud-amber text-sm">Insight</div>
        <p className="mt-1">{data?.insight ?? "Gathering data…"}</p>
        <p className="mt-2 text-hud-dim text-sm">
          Dominant fatigue signal: {data?.dominant_fatigue ?? "—"}
        </p>
      </section>

      {/* Quick check-ins */}
      <section className="mt-6 flex gap-3">
        <span className="text-hud-dim self-center text-sm">Mood:</span>
        {(["good", "neutral", "low"] as const).map((m) => (
          <button key={m} onClick={() => api.submitMood(m)}
            className="px-3 py-1 rounded border border-hud-edge text-sm capitalize">{m}</button>
        ))}
        <span className="text-hud-dim self-center text-sm ml-4">Energy:</span>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => api.submitEnergy(n)}
            className="w-8 h-8 rounded border border-hud-edge text-sm">{n}</button>
        ))}
      </section>

      <footer className="mt-8 flex gap-3 text-sm">
        <button onClick={() => api.exportData("csv")} className="text-hud-teal">Export CSV</button>
        <button onClick={() => api.exportData("md")} className="text-hud-teal">Export Markdown</button>
        <button onClick={() => (window.location.hash = "#/log-break")} className="text-hud-teal">Log a break</button>
      </footer>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-hud-panel border border-hud-edge p-4">
      <div className="text-hud-dim text-sm">{title}</div>
      {children}
    </div>
  );
}
function Big({ children }: { children: React.ReactNode }) {
  return <div className="text-2xl mt-1">{children}</div>;
}
