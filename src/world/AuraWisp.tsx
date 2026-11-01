import { glow, useCanvas } from "./canvas";

export type Mood = "calm" | "happy" | "tired" | "speak" | "sleep";

// Aura, the small spirit of light who lives in the valley and looks after your day.
function drawAura(
  ctx: CanvasRenderingContext2D, t: number, w: number, h: number,
  mood: Mood, tone: string, fps: number,
) {
  void fps;
  const r = Math.min(w, h) * 0.29;
  const cx = w / 2;
  const breathe = 1 + Math.sin(t * 0.9) * 0.035;
  const cy = h * 0.6 + Math.sin(t * 1.1) * r * 0.08;
  const sway = Math.sin(t * 1.7) * r * 0.2 + Math.sin(t * 3.1) * r * 0.05;

  ctx.globalCompositeOperation = "lighter";
  glow(ctx, tone, cx, cy - r * 0.2, r * 2.5, 0.6 + 0.12 * Math.sin(t * 1.3));
  ctx.globalCompositeOperation = "source-over";

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(breathe, 2 - breathe);

  ctx.beginPath();
  ctx.moveTo(sway, -r * 1.78);
  ctx.bezierCurveTo(r * 0.3 + sway * 0.5, -r * 1.05, r * 1.05, -r * 0.6, r, r * 0.1);
  ctx.bezierCurveTo(r * 0.97, r * 0.72, r * 0.5, r, 0, r);
  ctx.bezierCurveTo(-r * 0.5, r, -r * 0.97, r * 0.72, -r, r * 0.1);
  ctx.bezierCurveTo(-r * 1.05, -r * 0.6, -r * 0.3 + sway * 0.5, -r * 1.05, sway, -r * 1.78);
  ctx.closePath();
  const body = ctx.createRadialGradient(0, -r * 0.1, r * 0.05, 0, r * 0.05, r * 1.65);
  body.addColorStop(0, "#fbfffe");
  body.addColorStop(0.42, "#d8fbf5");
  body.addColorStop(0.72, tone);
  body.addColorStop(1, tone + "88");
  ctx.fillStyle = body;
  ctx.fill();

  // Face
  const ink = "#0c2a34";
  const blinkPhase = (t + 1.3) % 4.3;
  const blink = blinkPhase < 0.16 ? Math.abs(blinkPhase - 0.08) / 0.08 : 1;
  const ex = r * 0.36;
  const ey = -r * 0.02;
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.lineCap = "round";
  ctx.lineWidth = r * 0.075;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    if (mood === "happy") {
      ctx.arc(s * ex, ey + r * 0.05, r * 0.15, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else if (mood === "sleep") {
      ctx.arc(s * ex, ey - r * 0.04, r * 0.15, Math.PI * 0.1, Math.PI * 0.9);
      ctx.stroke();
    } else {
      const open = (mood === "tired" ? 0.55 : 1) * blink;
      ctx.ellipse(s * ex, ey, r * 0.13, Math.max(r * 0.02, r * 0.2 * open), 0, 0, Math.PI * 2);
      ctx.fill();
      if (open > 0.4) {
        ctx.save();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(s * ex + r * 0.04, ey - r * 0.07 * open, r * 0.045, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    glow(ctx, "#ffb27a", s * r * 0.62, r * 0.24, r * 0.26, 0.5);
    ctx.fillStyle = ink;
  }
  ctx.beginPath();
  if (mood === "speak") {
    const open = 0.05 + 0.09 * Math.abs(Math.sin(t * 8) * Math.sin(t * 3.1));
    ctx.ellipse(0, r * 0.34, r * 0.11, r * open, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood === "happy") {
    ctx.arc(0, r * 0.2, r * 0.19, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  } else if (mood === "tired") {
    ctx.moveTo(-r * 0.09, r * 0.36);
    ctx.lineTo(r * 0.09, r * 0.36);
    ctx.stroke();
  } else {
    ctx.arc(0, r * 0.22, r * 0.12, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
  }
  ctx.restore();

  // Three motes that keep it company
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 3; i++) {
    const a = t * (0.7 + i * 0.17) + (i * Math.PI * 2) / 3;
    const mx = cx + Math.cos(a) * r * 1.45;
    const my = cy - r * 0.2 + Math.sin(a) * r * 0.55 + Math.sin(t + i) * r * 0.1;
    glow(ctx, "#fff1c9", mx, my, r * 0.24, 0.85);
    glow(ctx, "#fff1c9", cx + Math.cos(a - 0.2) * r * 1.45, cy - r * 0.2 + Math.sin(a - 0.2) * r * 0.55, r * 0.12, 0.35);
  }
  ctx.globalCompositeOperation = "source-over";
}

export default function AuraWisp({
  size = 96, mood = "calm", tone = "#4fd1c5", className = "",
}: { size?: number; mood?: Mood; tone?: string; className?: string }) {
  const ref = useCanvas((ctx, t, w, h) => drawAura(ctx, t, w, h, mood, tone, 30));
  return (
    <div className={`relative shrink-0 ${className}`} style={{ width: size, height: size }}>
      <canvas ref={ref} className="absolute inset-0 w-full h-full" role="img" aria-label="Aura" />
    </div>
  );
}
