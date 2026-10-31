import { useEffect, useState } from "react";
import { motion } from "framer-motion";

// Visual breathing pacer — expanding/contracting ring, phase-coloured.
// Drives box, 4-7-8, coherent, bhramari etc. via a phase pattern (seconds).
type Phase = { label: string; secs: number; color: string };

const PATTERNS: Record<string, Phase[]> = {
  "breath.box": [
    { label: "Inhale", secs: 4, color: "#4fd1c5" },
    { label: "Hold", secs: 4, color: "#f0b54f" },
    { label: "Exhale", secs: 4, color: "#2a4a6b" },
    { label: "Hold", secs: 4, color: "#f0b54f" },
  ],
  "breath.478": [
    { label: "Inhale", secs: 4, color: "#4fd1c5" },
    { label: "Hold", secs: 7, color: "#f0b54f" },
    { label: "Exhale", secs: 8, color: "#2a4a6b" },
  ],
  "breath.coherent": [
    { label: "Inhale", secs: 6, color: "#4fd1c5" },
    { label: "Exhale", secs: 6, color: "#2a4a6b" },
  ],
};

export default function BreathingPacer({ protocolId }: { protocolId: string }) {
  const pattern = PATTERNS[protocolId] ?? PATTERNS["breath.coherent"];
  const [idx, setIdx] = useState(0);
  const phase = pattern[idx];

  useEffect(() => {
    const t = setTimeout(() => setIdx((i) => (i + 1) % pattern.length), phase.secs * 1000);
    return () => clearTimeout(t);
  }, [idx, phase.secs, pattern.length]);

  const expanded = phase.label === "Inhale" || (phase.label === "Hold" && idx <= 1);

  return (
    <div className="flex flex-col items-center gap-4">
      <motion.div
        className="rounded-full"
        animate={{
          scale: expanded ? 1 : 0.55,
          backgroundColor: phase.color,
        }}
        transition={{ duration: phase.secs, ease: "easeInOut" }}
        style={{ width: 180, height: 180, opacity: 0.85 }}
      />
      <div className="text-2xl tracking-widest text-hud-text">{phase.label}</div>
      <div className="text-sm text-hud-dim">{phase.secs}s</div>
    </div>
  );
}
