import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { api, type Protocol } from "../lib/ipc";
import AuraWisp from "../world/AuraWisp";
import { PLATES, realmOf, type PlateName } from "../world/plates";

// Tier-2 floating mini HUD — a small window on the valley, corner-docked, with Aura asking.
// Rust closes this window when a break starts, snoozes or is skipped.
export default function Hud({ query }: { query: URLSearchParams }) {
  const anchor = query.get("anchor");
  if (query.get("water")) {
    return <WaterCard glasses={Number(query.get("n") ?? 0)} goal={Number(query.get("goal") ?? 8)} />;
  }
  return anchor ? (
    <AnchorCard kind={anchor} label={query.get("label") ?? anchor} urgent={query.get("urgent") === "1"} />
  ) : (
    <BreakCard query={query} />
  );
}

function Card({ plate, tone, mood, children }: { plate: PlateName; tone?: string; mood?: "calm" | "speak"; children: React.ReactNode }) {
  return (
    <motion.div className="hud-transparent h-full p-1.5"
      initial={{ opacity: 0, x: 40, scale: 0.97 }} animate={{ opacity: 1, x: 0, scale: 1 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
      <div className="relative h-full overflow-hidden rounded-2xl border border-white/15 text-white hud-card">
        <img src={PLATES[plate]} alt="" className="absolute inset-0 h-full w-full object-cover ken-burns" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/55 to-black/35" />
        <div className="relative h-full flex items-center gap-1 pl-1 pr-3">
          <AuraWisp size={84} mood={mood ?? "speak"} tone={tone} />
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </div>
    </motion.div>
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
    <Card plate={realmOf(protocol.category).plate}>
      <div className="flex items-start justify-between gap-2">
        <span className="font-display text-[17px] leading-tight">{protocol.name}</span>
        <button data-sfx="skip" onClick={() => api.skipBreak(breakId, "not_now")} aria-label="Skip this break"
          className="text-white/60 hover:text-white">✕</button>
      </div>
      <p className="mt-0.5 text-[11px] leading-snug text-white/75 line-clamp-2">{protocol.mechanism}</p>
      <div className="mt-2 flex gap-2">
        <button onClick={() => api.startBreakNow(breakType, protocol.id, breakId)}
          className="btn-glow flex-1 !py-1 !px-2 text-xs">Start now</button>
        <button onClick={snooze} disabled={noSnooze}
          className="btn-ghost flex-1 !py-1 !px-2 text-xs disabled:opacity-40">
          {noSnooze ? "No snoozes left" : "Snooze 5 min"}
        </button>
      </div>
    </Card>
  );
}

// A glass of water, asked for at a steady rhythm. One tap logs it; "Later" brings the card back in about 15 minutes.
function WaterCard({ glasses, goal }: { glasses: number; goal: number }) {
  const left = Math.max(0, goal - glasses);
  return (
    <Card plate="lake" tone="#4fd1c5">
      <div className="font-display text-[17px] leading-tight">Time for a glass of water</div>
      <p className="mt-0.5 text-[11px] leading-snug text-white/75">
        {glasses} of {goal} glasses today{left > 0 ? `. ${left} to go.` : "."}
      </p>
      <div className="mt-2 flex gap-2">
        <button data-sfx="water_drop" onClick={() => api.waterDrank()} className="btn-glow flex-1 !py-1 !px-2 text-xs">
          I drank a glass
        </button>
        <button onClick={() => api.waterLater()} className="btn-ghost flex-1 !py-1 !px-2 text-xs">Later</button>
      </div>
    </Card>
  );
}

function AnchorCard({ kind, label, urgent }: { kind: string; label: string; urgent: boolean }) {
  return (
    <Card plate={kind === "yoga" ? "terrace" : "valleyDusk"} tone={urgent ? "#f0b54f" : undefined}>
      <div className={`font-display text-[17px] leading-tight ${urgent ? "text-amber-200" : ""}`}>{label}</div>
      <p className="mt-0.5 text-[11px] leading-snug text-white/75">
        {urgent ? "Its window closes in 15 minutes." : "It's time. The screen can wait."}
      </p>
      <div className="mt-2 flex gap-2">
        <button onClick={() => api.anchorDone(kind)} className="btn-glow flex-1 !py-1 !px-2 text-xs">
          {kind === "yoga" ? "Starting it" : "Done"}
        </button>
        <button onClick={() => api.closeAnchor()} className="btn-ghost flex-1 !py-1 !px-2 text-xs">Later</button>
      </div>
    </Card>
  );
}
