import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

// Visual breathing pacer — expanding/contracting ring, phase-coloured.
// Each phase says whether the ring grows, and which word the voice speaks.
type Phase = { label: string; secs: number; color: string; size: number; word?: string };

const IN = "#4fd1c5";
const HOLD = "#f0b54f";
const OUT = "#2a4a6b";

const inhale = (secs: number, label = "Inhale"): Phase => ({ label, secs, color: IN, size: 1, word: "word_inhale" });
const exhale = (secs: number, label = "Exhale"): Phase => ({ label, secs, color: OUT, size: 0.55, word: "word_exhale" });
const hold = (secs: number, size: number): Phase => ({ label: "Hold", secs, color: HOLD, size, word: "word_hold" });

const PATTERNS: Record<string, Phase[]> = {
  "breath.box": [inhale(4), hold(4, 1), exhale(4), hold(4, 0.55)],
  "breath.478": [inhale(4), hold(7, 1), exhale(8)],
  "breath.coherent": [inhale(5.45), exhale(5.45)],
  "breath.nadi": [inhale(4, "Inhale left"), exhale(4, "Exhale right"), inhale(4, "Inhale right"), exhale(4, "Exhale left")],
  "breath.bhramari": [inhale(4), { label: "Hum", secs: 8, color: HOLD, size: 0.55, word: "word_hum" }],
  "breath.ujjayi": [inhale(5), exhale(5)],
  "breath.kapalabhati": [
    { label: "Pump", secs: 1, color: IN, size: 0.7 },
    { label: "Pump", secs: 1, color: OUT, size: 0.55 },
  ],
};

// The voice counts the first few rounds in; after that the ring is enough.
const SPOKEN_ROUNDS = 4;

export default function BreathingPacer({
  protocolId,
  waitSecs,
  onWord,
}: {
  protocolId: string;
  waitSecs: number;
  onWord: (word: string) => void;
}) {
  const pattern = PATTERNS[protocolId] ?? PATTERNS["breath.coherent"];
  const [listening, setListening] = useState(waitSecs > 0);
  const [idx, setIdx] = useState(0);
  const spoken = useRef(0);
  const phase = pattern[idx];

  useEffect(() => {
    if (waitSecs <= 0) return;
    const t = setTimeout(() => setListening(false), waitSecs * 1000);
    return () => clearTimeout(t);
  }, [waitSecs]);

  useEffect(() => {
    if (listening) return;
    if (phase.word && spoken.current < SPOKEN_ROUNDS * pattern.length) onWord(phase.word);
    spoken.current += 1;
    const t = setTimeout(() => setIdx((i) => (i + 1) % pattern.length), phase.secs * 1000);
    return () => clearTimeout(t);
  }, [idx, listening]);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="w-[200px] h-[200px] flex items-center justify-center">
        <motion.div
          className="rounded-full"
          animate={{
            scale: listening ? 0.55 : phase.size,
            backgroundColor: listening ? OUT : phase.color,
          }}
          transition={{ duration: listening ? 1 : phase.secs, ease: "easeInOut" }}
          style={{ width: 180, height: 180, opacity: 0.85 }}
        />
      </div>
      <div className="text-2xl tracking-widest text-hud-text">{listening ? "Listen" : phase.label}</div>
      <div className="text-sm text-hud-dim">{listening ? "the ring starts after the voice" : `${phase.secs}s`}</div>
    </div>
  );
}
