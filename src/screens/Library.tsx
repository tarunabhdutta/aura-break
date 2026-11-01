import { useEffect, useState } from "react";
import { api, type Protocol } from "../lib/ipc";
import timing from "../lib/vo_timing.json";

const GROUPS: { key: Protocol["category"]; title: string }[] = [
  { key: "Eye", title: "Eyes" },
  { key: "Breath", title: "Breath" },
  { key: "Move", title: "Movement" },
  { key: "Meditation", title: "Meditation" },
];

function length(p: Protocol) {
  const vo = (timing as Record<string, number>)[p.vo_asset.replace(/^vo\//, "").replace(/\.ogg$/, "")] ?? 0;
  const secs = Math.max(p.duration_s, Math.ceil(vo) + 3);
  return secs < 90 ? `${secs} s` : `${Math.round(secs / 60)} min`;
}

// Every guided session, to start by hand whenever you want one.
export default function Library() {
  const [pack, setPack] = useState<Protocol[]>([]);
  useEffect(() => { api.getContentPack().then(setPack); }, []);

  return (
    <div className="h-full overflow-y-auto bg-hud-bg text-hud-text p-8">
      <header className="flex items-center gap-4">
        <button onClick={() => (window.location.hash = "#/dashboard")} className="text-hud-dim">← Back</button>
        <h1 className="text-xl tracking-[0.25em] text-hud-teal">SESSIONS</h1>
      </header>
      {GROUPS.map((g) => (
        <section key={g.key} className="mt-6">
          <h2 className="text-hud-amber text-sm">{g.title}</h2>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {pack.filter((p) => p.category === g.key).map((p) => (
              <button key={p.id}
                onClick={() => api.startBreakNow(g.key === "Meditation" ? "long" : "short", p.id)}
                className="text-left rounded-lg bg-hud-panel border border-hud-edge p-3 hover:border-hud-teal">
                <div className="flex justify-between gap-3">
                  <span>{p.name}</span>
                  <span className="text-hud-dim text-sm whitespace-nowrap">{length(p)}</span>
                </div>
                {p.contraindication && <div className="mt-1 text-xs text-amber-300/80">{p.contraindication}</div>}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
