import { useEffect, useRef } from "react";

export type Draw = (ctx: CanvasRenderingContext2D, t: number, w: number, h: number) => void;

export const isCalm = () => document.documentElement.dataset.motion === "calm";

// A canvas that fills its parent and redraws at a capped rate.
export function useCanvas(draw: Draw, { fps = 30, paused = false, maxScale = 2 } = {}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(draw);
  latest.current = draw;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = 0;
    let w = 0;
    let h = 0;
    const start = performance.now();
    const paint = (now: number) => {
      if (!w || !h) return;
      const s = canvas.width / w;
      ctx.setTransform(s, 0, 0, s, 0, 0);
      ctx.clearRect(0, 0, w, h);
      latest.current(ctx, (now - start) / 1000, w, h);
    };
    const size = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width;
      h = r.height;
      const s = Math.min(maxScale, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(w * s));
      canvas.height = Math.max(1, Math.round(h * s));
      paint(performance.now());
    };
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    size();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden || now - last < 1000 / fps) return;
      last = now;
      paint(now);
    };
    if (!paused) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [fps, paused, maxScale]);

  return ref;
}

export const rnd = (i: number, s = 0) => {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const ease = (x: number) => x * x * (3 - 2 * x);

const sprites = new Map<string, HTMLCanvasElement>();

// A soft round glow, drawn once per colour and reused.
export function glowSprite(color: string, size = 128) {
  const key = `${color}/${size}`;
  let c = sprites.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d")!;
    const r = size / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, color);
    grad.addColorStop(0.25, color + "99");
    grad.addColorStop(0.6, color + "22");
    grad.addColorStop(1, color + "00");
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    sprites.set(key, c);
  }
  return c;
}

export function glow(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, r: number, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}
