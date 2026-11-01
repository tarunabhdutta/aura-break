import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { api, type Protocol } from "../lib/ipc";

// Tier-2 floating mini HUD — translucent, corner-docked. Rust closes this
// window when a break starts, snoozes or is skipped.
export default function Hud({ query }: { query: URLSearchParams }) {
  const anchor = query.get("anchor");
  return anchor ? (
    <AnchorCard kind={anchor} label={query.get("label") ?? anchor} urgent={query.get("urgent") === "1"} />
  ) : (
    <BreakCard query={query} />
  );
}

function BreakCard({ query }: { query: URLSearchParams }) {
  const protocolId = query.get("p") ?? "eye.202020";
  const breakId = Number(query.get("b") ?? -1);
  const breakType = query.get("t") ?? "short";
  const [protocol, setProtocol] = useState<Protocol | null>(null);
  const [noSnooze, setNoSnooze] = useState(false);

  useEffect(() => {
    api.getContentPack().then((pack) => {
      setProtocol(pack.find((x) => x.id === protocolId) ?? pack[0]);
    });
  }, [protocolId]);

  async function snooze() {
    const r = await api.snoozeBreak(breakId, 5);
    if (!r.ok) setNoSnooze(true);
  }

  if (!protocol) return <div className="hud-transparent h-full" />;

  return (
    <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="hud-transparent h-full p-2">
      <div className="rounded-xl bg-hud-panel/90 backdrop-blur border border-hud-edge p-4 text-hud-text">
        <div className="flex items-center justify-between">
          <span className="text-hud-teal tracking-widest text-sm uppercase">{protocol.name}</span>
          <button onClick={() => api.skipBreak(breakId, "not_now")} aria-label="Skip this break"
            className="text-hud-dim hover:text-hud-text">✕</button>
        </div>
        <p className="mt-1 text-xs text-hud-dim">{protocol.mechanism}</p>
        <div className="mt-3 flex gap-2">
          <button onClick={() => api.startBreakNow(breakType, protocol.id, breakId)}
            className="flex-1 py-1.5 rounded bg-hud-teal text-hud-bg text-sm">Start now</button>
          <button onClick={snooze} disabled={noSnooze}
            className="flex-1 py-1.5 rounded border border-hud-edge text-sm disabled:opacity-40">
            {noSnooze ? "No snoozes left" : "Snooze 5 min"}
          </button>
        </div>
      </div>
    </motion.div>
  );
}

function AnchorCard({ kind, label, urgent }: { kind: string; label: string; urgent: boolean }) {
  return (
    <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="hud-transparent h-full p-2">
      <div className="rounded-xl bg-hud-panel/90 backdrop-blur border border-hud-edge p-4 text-hud-text">
        <div className={`tracking-widest text-sm uppercase ${urgent ? "text-hud-amber" : "text-hud-teal"}`}>{label}</div>
        <p className="mt-1 text-xs text-hud-dim">
          {urgent ? "Its window closes in 15 minutes." : "It's time. The screen can wait."}
        </p>
        <div className="mt-3 flex gap-2">
          <button onClick={() => api.anchorDone(kind)} className="flex-1 py-1.5 rounded bg-hud-teal text-hud-bg text-sm">
            {kind === "yoga" ? "Starting it" : "Done"}
          </button>
          <button onClick={() => api.closeAnchor()} className="flex-1 py-1.5 rounded border border-hud-edge text-sm">Later</button>
        </div>
      </div>
    </motion.div>
  );
}
