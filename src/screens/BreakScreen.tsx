import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { api, type Protocol } from "../lib/ipc";
import BreathingPacer from "../components/BreathingPacer";

// Tier-3 full-screen guided break: demo + voice + pacer + countdown.
export default function BreakScreen({ query }: { query: URLSearchParams }) {
  const protocolId = query.get("p") ?? "eye.202020";
  const breakId = Number(query.get("b") ?? -1);
  const [protocol, setProtocol] = useState<Protocol | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    api.getContentPack().then((pack) => {
      const p = pack.find((x) => x.id === protocolId) ?? pack[0];
      setProtocol(p);
      setRemaining(p.duration_s);
    });
  }, [protocolId]);

  useEffect(() => {
    if (remaining <= 0) return;
    const t = setInterval(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => clearInterval(t);
  }, [remaining > 0]);

  useEffect(() => {
    if (protocol && remaining === 0 && !done) setDone(true);
  }, [remaining, protocol, done]);

  const isBreath = protocol?.category === "Breath";
  const elapsed = protocol ? protocol.duration_s - remaining : 0;
  const pct = protocol ? (elapsed / protocol.duration_s) * 100 : 0;

  async function finish(helpful?: number) {
    if (protocol) {
      await api.completeBreak(breakId, "short", elapsed, helpful);
    }
    await getCurrentWindow().close();
  }
  async function skip() {
    await api.skipBreak(breakId, "not_now");
    await getCurrentWindow().close();
  }

  const clock = useMemo(
    () => `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`,
    [remaining]
  );

  if (!protocol) return <div className="h-full bg-hud-bg" />;

  return (
    <div className="h-full w-full bg-hud-bg flex flex-col items-center justify-center gap-8 p-12">
      <div className="text-center">
        <h1 className="text-3xl tracking-[0.3em] text-hud-teal uppercase">{protocol.name}</h1>
        <p className="mt-2 text-sm text-hud-dim">{protocol.mechanism}</p>
      </div>

      <div className="flex items-center gap-16">
        <div className="w-72 h-72 rounded-lg bg-hud-panel border border-hud-edge flex items-center justify-center overflow-hidden">
          {/* Demo silhouette loop — bundled APNG under /assets. */}
          <img
            src={`/assets/${protocol.demo_asset}`}
            alt={protocol.name}
            className="max-h-full max-w-full opacity-90"
            onError={(e) => ((e.target as HTMLImageElement).style.display = "none")}
          />
        </div>
        {isBreath && <BreathingPacer protocolId={protocol.id} />}
      </div>

      <div className="w-1/2">
        <div className="h-1.5 bg-hud-edge rounded">
          <motion.div
            className="h-full bg-hud-teal rounded"
            animate={{ width: `${pct}%` }}
            transition={{ ease: "linear" }}
          />
        </div>
        <div className="mt-2 text-center text-hud-dim text-sm">{clock}</div>
      </div>

      {protocol.contraindication && (
        <p className="text-amber-300/80 text-xs">⚠ {protocol.contraindication}</p>
      )}

      {!done ? (
        <div className="flex gap-4">
          <button onClick={skip} className="px-5 py-2 rounded border border-hud-edge text-hud-dim hover:text-hud-text">
            Skip — reason
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <p className="text-hud-text">Did that help?</p>
          <div className="flex gap-3">
            <button onClick={() => finish(1)} className="px-5 py-2 rounded bg-hud-teal text-hud-bg">Yes</button>
            <button onClick={() => finish(0)} className="px-5 py-2 rounded border border-hud-edge text-hud-text">A little</button>
            <button onClick={() => finish(-1)} className="px-5 py-2 rounded border border-hud-edge text-hud-dim">Not really</button>
          </div>
        </div>
      )}
    </div>
  );
}
