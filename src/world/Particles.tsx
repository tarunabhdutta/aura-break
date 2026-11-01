import { glow, isCalm, rnd, useCanvas } from "./canvas";

export type ParticleKind = "mist" | "motes" | "fireflies" | "embers" | "dust" | "ripples" | "needles";

const wrap = (v: number) => ((v % 1) + 1) % 1;

function mist(ctx: CanvasRenderingContext2D, t: number, w: number, h: number) {
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 7; i++) {
    const x = wrap(rnd(i, 1) + t * (0.004 + rnd(i, 2) * 0.006)) * (w * 1.6) - w * 0.3;
    const y = h * (0.38 + rnd(i, 3) * 0.3) + Math.sin(t * 0.13 + i) * h * 0.01;
    const rx = w * (0.26 + rnd(i, 4) * 0.2);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.2);
    glow(ctx, "#c8dcec", 0, 0, rx, 0.14 + 0.08 * Math.sin(t * 0.2 + i * 2));
    ctx.restore();
  }
  ctx.globalCompositeOperation = "source-over";
}

function motes(ctx: CanvasRenderingContext2D, t: number, w: number, h: number) {
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 34; i++) {
    const x = wrap(rnd(i, 5) + t * 0.006 * (0.4 + rnd(i, 6))) * w + Math.sin(t * 0.4 + i) * 12;
    const y = wrap(rnd(i, 7) - t * 0.008 * (0.4 + rnd(i, 8))) * h;
    glow(ctx, "#ffe9b8", x, y, 2.5 + rnd(i, 9) * 4, 0.25 + 0.35 * Math.sin(t * (0.7 + rnd(i, 1)) + i) ** 2);
  }
  ctx.globalCompositeOperation = "source-over";
}

function fireflies(ctx: CanvasRenderingContext2D, t: number, w: number, h: number) {
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 20; i++) {
    const a = t * (0.09 + rnd(i, 2) * 0.1);
    const x = (rnd(i, 3) + Math.sin(a + i) * 0.07 + Math.sin(a * 2.3 + i * 3) * 0.03) * w;
    const y = (0.42 + rnd(i, 4) * 0.5 + Math.cos(a * 1.4 + i) * 0.05) * h;
    const blink = Math.max(0, Math.sin(t * (0.8 + rnd(i, 5)) + i * 7)) ** 3;
    glow(ctx, "#ffd27a", x, y, 9, blink * 0.9);
    glow(ctx, "#fff3cf", x, y, 2.5, blink);
  }
  ctx.globalCompositeOperation = "source-over";
}

function embers(ctx: CanvasRenderingContext2D, t: number, w: number, h: number) {
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? rnd(i, 1) * 0.3 : 0.7 + rnd(i, 1) * 0.3;
    const life = wrap(rnd(i, 2) + t * (0.03 + rnd(i, 3) * 0.04));
    const x = side * w + Math.sin(t * 0.8 + i) * 16 * life;
    const y = h * (0.92 - life * 0.75);
    glow(ctx, "#ff9a3d", x, y, 3 + rnd(i, 4) * 4, (1 - life) * Math.min(1, life * 8) * 0.8);
  }
  ctx.globalCompositeOperation = "source-over";
}

function dust(ctx: CanvasRenderingContext2D, t: number, w: number, h: number) {
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 28; i++) {
    const x = wrap(rnd(i, 1) + t * 0.003 * (rnd(i, 2) - 0.5)) * w + Math.sin(t * 0.2 + i) * 10;
    const y = wrap(rnd(i, 3) + t * 0.002 * (0.3 + rnd(i, 4))) * h;
    glow(ctx, "#ffdcae", x, y, 2 + rnd(i, 5) * 3, 0.12 + 0.2 * Math.sin(t * 0.5 + i) ** 2);
  }
  ctx.globalCompositeOperation = "source-over";
}

function ripples(ctx: CanvasRenderingContext2D, t: number, w: number, h: number) {
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 5; i++) {
    const life = wrap(t / (7 + i) + rnd(i, 1));
    const x = (0.25 + rnd(i, 2) * 0.5) * w;
    const y = (0.55 + rnd(i, 3) * 0.25) * h;
    ctx.strokeStyle = `rgba(220,240,250,${0.28 * (1 - life)})`;
    for (const k of [1, 0.65]) {
      ctx.beginPath();
      ctx.ellipse(x, y, life * 110 * k, life * 22 * k, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function needles(ctx: CanvasRenderingContext2D, t: number, w: number, h: number) {
  ctx.lineWidth = 1.2;
  ctx.lineCap = "round";
  for (let i = 0; i < 12; i++) {
    const life = wrap(rnd(i, 1) + t * (0.018 + rnd(i, 2) * 0.02));
    const x = rnd(i, 3) * w + Math.sin(t * 0.7 + i) * 26 + life * 60;
    const y = life * h;
    const a = t * (0.6 + rnd(i, 4)) + i;
    ctx.strokeStyle = `rgba(190,215,200,${0.5 * Math.sin(life * Math.PI)})`;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * 6, y - Math.sin(a) * 6);
    ctx.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
    ctx.stroke();
  }
}

const KINDS = { mist, motes, fireflies, embers, dust, ripples, needles };

// One lantern for every break taken, floating over the lake on the valley map.
function lanterns(ctx: CanvasRenderingContext2D, t: number, w: number, h: number, n: number) {
  for (let i = 0; i < n; i++) {
    const x = (0.24 + rnd(i, 11) * 0.48 + Math.sin(t * 0.05 + i) * 0.012) * w;
    const y = (0.3 + rnd(i, 12) * 0.28 + Math.sin(t * 0.3 + i * 2) * 0.006) * h;
    const s = 3 + rnd(i, 13) * 4;
    const flick = 0.8 + 0.2 * Math.sin(t * 3 + i * 5);
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, "#ffb45a", x, y, s * 5, 0.55 * flick);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#ffe0a6";
    ctx.beginPath();
    ctx.moveTo(x - s * 0.7, y - s);
    ctx.lineTo(x + s * 0.7, y - s);
    ctx.lineTo(x + s * 0.45, y + s);
    ctx.lineTo(x - s * 0.45, y + s);
    ctx.closePath();
    ctx.fill();
  }
}

export default function Particles({ kinds, lanternCount = 0 }: { kinds: ParticleKind[]; lanternCount?: number }) {
  const ref = useCanvas((ctx, t, w, h) => {
    if (!isCalm()) for (const k of kinds) KINDS[k](ctx, t, w, h);
    if (lanternCount) lanterns(ctx, t, w, h, lanternCount);
  }, { fps: 24, maxScale: 1 });
  return <canvas ref={ref} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden />;
}
