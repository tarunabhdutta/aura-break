import { useEffect, useRef, useState } from "react";
import { ease, glow, useCanvas } from "../world/canvas";
import { breathKindOf, breathSfx, type BreathKind } from "../lib/sfx";

// The breathing guide: a lotus on the water that opens as you breathe in and closes as you
// breathe out. Each phase says how far it opens, and which word the voice speaks.
type Phase = { label: string; secs: number; color: string; size: number; word?: string; sfx?: BreathKind };

const IN = "#4fd1c5";
const HOLD = "#f0b54f";
const OUT = "#7fb2e6";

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
  // One round: a breath in, ten light pumps out, then a slow recovery breath.
  "breath.kapalabhati": [
    inhale(3, "Breathe in"),
    ...Array.from({ length: 10 }, (_, i): Phase => ({
      label: `Pump ${i + 1}`, secs: 1, color: i % 2 ? OUT : IN, size: i % 2 ? 0.55 : 0.7,
      word: i === 0 ? "word_exhale" : undefined, sfx: "pump",
    })),
    inhale(4, "Deep breath in"),
    hold(3, 1),
    exhale(5, "Slow exhale"),
  ],
};

const patternOf = (id: string) => PATTERNS[id] ?? PATTERNS["breath.coherent"];

// Seconds in one round of a breath pattern.
export const breathCycle = (id: string) => patternOf(id).reduce((sum, p) => sum + p.secs, 0);

function petal(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, wid: number, angle: number, a: string, b: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const g = ctx.createLinearGradient(0, 0, 0, -len);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  ctx.fillStyle = g;
  ctx.strokeStyle = "rgba(255,255,255,.25)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(wid, -len * 0.3, wid * 0.8, -len * 0.75, 0, -len);
  ctx.bezierCurveTo(-wid * 0.8, -len * 0.75, -wid, -len * 0.3, 0, 0);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function lotus(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, open: number, color: string, t: number) {
  const spread = 0.5 + open * 1.0;
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, color, x, y - s * 0.55, s * (1.0 + open * 0.8), 0.7);
  ctx.globalCompositeOperation = "source-over";
  // Back to front: wide outer petals first, then the inner cup.
  for (const [n, len, wid, sp, a, b] of [
    [9, 1, 0.26, 1, "#d76f96", "#ffd6e4"],
    [7, 0.86, 0.24, 0.72, "#e88bab", "#ffe4ee"],
    [5, 0.68, 0.2, 0.42, "#f5b3c8", "#fff5f8"],
  ] as [number, number, number, number, string, string][]) {
    const order = Array.from({ length: n }, (_, i) => i - (n - 1) / 2).sort((p, q) => Math.abs(q) - Math.abs(p));
    for (const i of order) {
      const angle = (i / ((n - 1) / 2)) * spread * sp + Math.sin(t * 0.8 + i) * 0.012;
      petal(ctx, x, y, s * len, s * wid, angle, a, b);
    }
  }
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, "#fff0c0", x, y - s * 0.28, s * 0.3 * (0.6 + open), 0.9);
  ctx.globalCompositeOperation = "source-over";
}

export default function BreathingPacer({
  protocolId,
  waitSecs,
  rounds,
  onWord,
}: {
  protocolId: string;
  waitSecs: number;
  rounds: number;
  onWord: (word: string) => void;
}) {
  const pattern = patternOf(protocolId);
  const [listening, setListening] = useState(waitSecs > 0);
  const [idx, setIdx] = useState(0);
  const [step, setStep] = useState(0);
  const finished = step >= rounds * pattern.length;
  const phase = finished ? { ...exhale(1, "Rest"), size: 0.55 } : pattern[idx];

  // What the drawing reads, so it never waits on React.
  const live = useRef({ start: performance.now(), from: 0.55, to: 0.55, secs: 1, color: OUT, idx: 0, listening });

  useEffect(() => {
    if (waitSecs <= 0) return;
    const t = setTimeout(() => setListening(false), waitSecs * 1000);
    return () => clearTimeout(t);
  }, [waitSecs]);

  useEffect(() => {
    const now = performance.now();
    const l = live.current;
    const k = Math.min(1, (now - l.start) / (l.secs * 1000));
    live.current = {
      start: now,
      from: l.from + (l.to - l.from) * ease(k),
      to: listening ? 0.55 : phase.size,
      secs: listening ? 1 : phase.secs,
      color: listening ? OUT : phase.color,
      idx,
      listening,
    };
    // The voice speaks every phase of every round, so it never falls silent mid-session.
    if (listening || finished) return;
    // Each phase has its own sound, made to its exact length: rising for in, falling for out, still for hold.
    const kind = phase.sfx ?? breathKindOf(phase.word);
    if (kind) breathSfx(kind, phase.secs);
    if (phase.word) onWord(phase.word);
    const t = setTimeout(() => {
      setIdx((i) => (i + 1) % pattern.length);
      setStep((s) => s + 1);
    }, phase.secs * 1000);
    return () => clearTimeout(t);
  }, [step, listening]);

  const ref = useCanvas((ctx, t, w, h) => {
    const l = live.current;
    const k = Math.min(1, (performance.now() - l.start) / (l.secs * 1000));
    const open = l.from + (l.to - l.from) * ease(k);
    const s = Math.min(w, h) * 0.3;
    const x = w / 2;
    const y = h * 0.68;
    const cy = y - s * 0.4;
    const u = (open - 0.55) / 0.45;

    // Reflection on the water
    ctx.save();
    ctx.translate(0, y * 2);
    ctx.scale(1, -0.45);
    ctx.globalAlpha = 0.28;
    lotus(ctx, x, y, s, u, l.color, t);
    ctx.restore();
    ctx.globalAlpha = 1;

    // The pattern's own figure, around the flower
    if (!l.listening) {
      ctx.lineCap = "round";
      if (protocolId === "breath.box") {
        const a = s * 1.3;
        ctx.strokeStyle = "rgba(255,255,255,.22)";
        ctx.lineWidth = 2;
        ctx.strokeRect(x - a, cy - a, a * 2, a * 2);
        const pos = (l.idx + k) / 4;
        const trail = 14;
        for (let i = trail; i >= 0; i--) {
          const p = (pos - i * 0.006 + 1) % 1;
          const side = Math.floor(p * 4);
          const q = p * 4 - side;
          const [px, py] = [
            [x - a + q * 2 * a, cy + a],
            [x + a, cy + a - q * 2 * a],
            [x + a - q * 2 * a, cy - a],
            [x - a, cy - a + q * 2 * a],
          ][side];
          ctx.globalCompositeOperation = "lighter";
          glow(ctx, l.color, px, py, i === 0 ? 20 : 9, (1 - i / trail) * 0.8);
          ctx.globalCompositeOperation = "source-over";
        }
      } else if (protocolId === "breath.478" || protocolId === "breath.bhramari" || protocolId === "breath.coherent" || protocolId === "breath.ujjayi") {
        const total = pattern.reduce((sum, p) => sum + p.secs, 0);
        const r = s * 1.38;
        let at = -Math.PI / 2;
        pattern.forEach((p, i) => {
          const span = (p.secs / total) * Math.PI * 2;
          ctx.strokeStyle = i === l.idx ? p.color : "rgba(255,255,255,.2)";
          ctx.lineWidth = i === l.idx ? 5 : 3;
          ctx.beginPath();
          ctx.arc(x, cy, r, at + 0.05, at + (i === l.idx ? span * k : span) - 0.05);
          ctx.stroke();
          at += span;
        });
      } else if (protocolId === "breath.nadi") {
        const left = /left/i.test(pattern[l.idx].label);
        for (const side of [-1, 1]) {
          const active = (side < 0) === left;
          ctx.globalCompositeOperation = "lighter";
          glow(ctx, l.color, x + side * s * 1.9, cy, active ? 60 : 16, active ? 0.85 : 0.25);
          ctx.globalCompositeOperation = "source-over";
        }
      } else if (protocolId === "breath.kapalabhati") {
        ctx.strokeStyle = l.color;
        ctx.lineWidth = 3;
        ctx.globalAlpha = 1 - k;
        ctx.beginPath();
        ctx.ellipse(x, y, s * (0.6 + k * 1.3), s * (0.15 + k * 0.32), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (protocolId === "breath.bhramari" && pattern[l.idx].word === "word_hum") {
        for (let i = 0; i < 4; i++) {
          const q = (t * 0.6 + i / 4) % 1;
          ctx.strokeStyle = `rgba(240,181,79,${0.7 * (1 - q)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let a = 0; a <= 64; a++) {
            const an = (a / 64) * Math.PI * 2;
            const r = s * (0.5 + q * 1.1) + Math.sin(an * 14 + t * 18) * 2.5;
            ctx[a ? "lineTo" : "moveTo"](x + Math.cos(an) * r, cy + Math.sin(an) * r);
          }
          ctx.stroke();
        }
      }
    }
    lotus(ctx, x, y, s, u, l.color, t);
  });

  return (
    <div className="flex flex-col items-center">
      <div className="w-[min(56vh,520px)] h-[min(44vh,440px)]">
        <canvas ref={ref} className="w-full h-full" role="img" aria-label="Breathing guide" />
      </div>
      <div className="font-display text-3xl tracking-wide text-white drop-shadow-lg">{listening ? "Listen" : phase.label}</div>
      <div className="mt-1 text-sm text-white/70">
        {listening ? "the lotus starts after the voice" : finished ? "well done" : `${phase.secs}s · round ${Math.floor(step / pattern.length) + 1} of ${rounds}`}
      </div>
    </div>
  );
}
