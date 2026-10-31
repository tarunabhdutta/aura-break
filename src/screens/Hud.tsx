import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { api, type Protocol } from "../lib/ipc";

// Tier-2 floating mini HUD — translucent, corner-docked, with countdown.
export default function Hud({ query }: { query: URLSearchParams }) {
  const protocolId = query.get("p") ?? "eye.202020";
  const breakId = Number(query.get("b") ?? -1);
  const [protocol, setProtocol] = useState<Protocol | null>(null);
  const [secs, setSecs] = useState(0);

  useEffect(() => {
    api.getContentPack().then((pack) => {
      const p = pack.find((x) => x.id === protocolId) ?? pack[0];
      setProtocol(p);
      setSecs(p.duration_s);
    });
  }, [protocolId]);

  useEffect(() => {
    const t = setInterval(() => setSecs((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  async function start() {
    await api.startBreakNow("short");
    window.location.hash = `#/break?p=${protocolId}&b=${breakId}`;
  }
  async function snooze() {
    await api.snoozeBreak(5);
    await getCurrentWindow().close();
  }
  async function skip() {
    await api.skipBreak(breakId, "not_now");
    await getCurrentWindow().close();
  }

  if (!protocol) return <div className="hud-transparent h-full" />;

  return (
    <motion.div
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      className="hud-transparent h-full p-2"
    >
      <div className="rounded-xl bg-hud-panel/90 backdrop-blur border border-hud-edge p-4 text-hud-text">
        <div className="flex items-center justify-between">
          <span className="text-hud-teal tracking-widest text-sm uppercase">{protocol.name}</span>
          <button onClick={skip} className="text-hud-dim hover:text-hud-text">✕</button>
        </div>
        <p className="mt-1 text-xs text-hud-dim">{protocol.mechanism}</p>
        <div className="mt-2 text-right text-xs text-hud-dim">
          {String(Math.floor(secs / 60)).padStart(2, "0")}:{String(secs % 60).padStart(2, "0")}
        </div>
        <div className="mt-2 flex gap-2">
          <button onClick={start} className="flex-1 py-1.5 rounded bg-hud-teal text-hud-bg text-sm">Start now</button>
          <button onClick={snooze} className="flex-1 py-1.5 rounded border border-hud-edge text-sm">Snooze</button>
        </div>
      </div>
    </motion.div>
  );
}
