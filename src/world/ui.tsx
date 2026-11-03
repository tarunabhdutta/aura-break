import type { ButtonHTMLAttributes, ReactNode } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { glow, useCanvas } from "./canvas";

// The shared controls of the game: glass panels, glowing buttons, lantern switches.
export function Glass({ className = "", children, ...rest }: HTMLMotionProps<"div">) {
  return (
    <motion.div className={`glass ${className}`} {...rest}>
      {children as ReactNode}
    </motion.div>
  );
}

export function GlowButton({ className = "", children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={`btn-glow ${className}`} {...rest}>{children}</button>;
}

export function GhostButton({ className = "", children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={`btn-ghost ${className}`} {...rest}>{children}</button>;
}

export function Page({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={`h-full w-full ${className}`}
      initial={{ opacity: 0, scale: 1.015 }} animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}

export function BackBar({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <header className="flex items-center gap-3 sm:gap-5 px-4 sm:px-8 pt-[max(env(safe-area-inset-top),16px)] sm:pt-6">
      <button onClick={() => (window.location.hash = "#/dashboard")} className="btn-ghost text-sm">← Back</button>
      <div>
        <h1 className="font-display text-2xl sm:text-3xl tracking-wide text-white drop-shadow">{title}</h1>
        {sub && <p className="text-sm text-white/70">{sub}</p>}
      </div>
      <div className="ml-auto">{right}</div>
    </header>
  );
}

// A switch that is a small lantern: lit when on.
export function LanternToggle({ on, onToggle, label }: { on: boolean; onToggle: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onToggle(!on)}
      className={`lantern-switch ${on ? "is-on" : ""}`}>
      <span className="lantern-thumb" />
    </button>
  );
}

export function Ring({ value, size = 92, stroke = 6, color = "#4fd1c5", children }: {
  value: number; size?: number; stroke?: number; color?: string; children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth={stroke} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} animate={{ strokeDashoffset: c * (1 - Math.min(1, Math.max(0, value))) }}
          transition={{ duration: 0.8, ease: "easeOut" }} style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

export function SpeechBubble({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={`speech ${className}`}
      initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}

// A small lantern, as an icon.
export function LanternIcon({ size = 16, lit = true }: { size?: number; lit?: boolean }) {
  return (
    <svg width={size} height={size * 1.25} viewBox="0 0 16 20" aria-hidden
      style={lit ? { filter: "drop-shadow(0 0 5px #ffb45a)" } : undefined}>
      <path d="M4 3h8l2 11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" fill={lit ? "#ffd27a" : "rgba(255,255,255,.18)"} />
      <rect x="5" y="1" width="6" height="2" rx="1" fill={lit ? "#c98a3a" : "rgba(255,255,255,.25)"} />
      <rect x="5" y="16" width="6" height="2" rx="1" fill={lit ? "#c98a3a" : "rgba(255,255,255,.25)"} />
    </svg>
  );
}

// A lantern released: it lifts off, trailing sparks, and floats up out of the frame.
export function LanternRise({ caption }: { caption?: string }) {
  const ref = useCanvas((ctx, t, w, h) => {
    const life = Math.min(1, t / 3.6);
    const y = h * (0.78 - 0.5 * (1 - (1 - life) ** 2));
    const x = w / 2 + Math.sin(t * 1.3) * 10;
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, "#ffb45a", x, y, 90, 0.9);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.283 + i * 2.3;
      const k = (t * 0.5 + i * 0.07) % 1;
      glow(ctx, "#ffe2a8", x + Math.cos(a) * k * 46, y + 18 + k * 90, 7 * (1 - k), (1 - k) * 0.8);
    }
    ctx.globalCompositeOperation = "source-over";
    const s = 26;
    const g = ctx.createLinearGradient(0, y - s, 0, y + s);
    g.addColorStop(0, "#fff0c4");
    g.addColorStop(1, "#ff9f43");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - s * 0.72, y - s);
    ctx.lineTo(x + s * 0.72, y - s);
    ctx.quadraticCurveTo(x + s * 0.95, y, x + s * 0.5, y + s);
    ctx.lineTo(x - s * 0.5, y + s);
    ctx.quadraticCurveTo(x - s * 0.95, y, x - s * 0.72, y - s);
    ctx.fill();
  });
  return (
    <div className="absolute inset-0 pointer-events-none">
      <canvas ref={ref} className="absolute inset-0 w-full h-full" aria-hidden />
      {caption && (
        <motion.div className="absolute top-[42%] inset-x-0 text-center font-display text-3xl text-amber-50"
          style={{ textShadow: "0 2px 18px rgba(0,0,0,.85), 0 0 4px rgba(0,0,0,.6)" }}
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.6, duration: 1 }}>
          {caption}
        </motion.div>
      )}
    </div>
  );
}
