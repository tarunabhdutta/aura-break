import { ease, glow } from "../../world/canvas";
import {
  add, blend, bodyPrims, box, groundDisc, lerpCam, local, mix, resolve, solve, sub, View,
  type Cam, type PoseSpec, type Prim, type Res, type Skel, type V,
} from "./engine";

// A drill is a list of steps, each starting when the voice reaches it. Inside a step the body
// moves through key poses (times in seconds from the step's start), optionally on a loop.
export type Key = { t: number; p: PoseSpec; cue?: string };
export type Arrow = { pts: (s: Skel) => V[]; from?: number; to?: number };
export type Step = {
  at: number;
  title: string;
  text: string;
  keys: Key[];
  loop?: number;
  reps?: number;
  cam?: Cam;
  focus?: Focus[];
  arrows?: Arrow[];
};
export type Prop = { lo: V; hi: V; color: string };
export type Drill = { cam: Cam; stage: V; props: Prop[]; steps: Step[]; thumb: number };
export type Focus = "lowback" | "spine" | "upperback" | "chest" | "neck" | "shoulders" | "forearms" | "legs";

const BLEND_CAM = 1.8;

function stepAt(d: Drill, t: number) {
  let i = 0;
  while (i + 1 < d.steps.length && t >= d.steps[i + 1].at) i++;
  return i;
}

// Where step i puts the body at local time u; also which key it is heading for.
function evalStep(d: Drill, i: number, u: number): { res: Res; next: Key; rep: number } {
  const st = d.steps[i];
  const keys = st.keys;
  const first = keys[0];
  if (u < first.t) {
    const from = i > 0 ? evalStep(d, i - 1, st.at - d.steps[i - 1].at).res : resolve(first.p);
    return { res: blend(from, resolve(first.p), ease(Math.max(0, u) / first.t)), next: first, rep: 1 };
  }
  let v = u - first.t;
  let rep = 1;
  if (st.loop) {
    rep = Math.floor(v / st.loop) + 1;
    v %= st.loop;
  }
  for (let k = 0; k < keys.length - 1; k++) {
    const a = keys[k], b = keys[k + 1];
    const ta = a.t - first.t, tb = b.t - first.t;
    if (v < tb) return { res: blend(resolve(a.p), resolve(b.p), ease((v - ta) / (tb - ta))), next: b, rep };
  }
  const last = keys[keys.length - 1];
  if (st.loop && keys.length > 1) {
    const tl = last.t - first.t;
    return { res: blend(resolve(last.p), resolve(first.p), ease((v - tl) / (st.loop - tl))), next: first, rep };
  }
  return { res: resolve(last.p), next: last, rep };
}

export type Status = { step: number; cue: string; rep: number; reps: number };

const camOf = (d: Drill, i: number): Cam => d.steps[i].cam ?? (i > 0 ? camOf(d, i - 1) : d.cam);

function focusPoints(s: Skel, f: Focus): V[] {
  switch (f) {
    case "lowback": return [local(s.lumbar, [0, 0.06, -0.12])];
    case "spine": return [local(s.lumbar, [0, 0.07, -0.12]), local(s.chest, [0, 0.18, -0.13])];
    case "upperback": return [local(s.chest, [0, 0.2, -0.13])];
    case "chest": return [local(s.chest, [0.07, 0.19, 0.12]), local(s.chest, [-0.07, 0.19, 0.12])];
    case "neck": return [mix(s.neckBase, s.neckTop, 0.5)];
    case "shoulders": return [s.sh[0], s.sh[1]];
    case "forearms": return [mix(s.el[0], s.wr[0], 0.6), mix(s.el[1], s.wr[1], 0.6)];
    case "legs": return [mix(s.kn[0], s.an[0], 0.3), mix(s.kn[1], s.an[1], 0.3), mix(s.hip[0], s.kn[0], 0.5), mix(s.hip[1], s.kn[1], 0.5)];
  }
}

function drawArrow(ctx: CanvasRenderingContext2D, view: View, pts: V[], t: number, alpha: number) {
  const q = pts.map((p) => view.p(p));
  if (q.length < 2) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = "#ffc163";
  ctx.shadowBlur = 10;
  ctx.strokeStyle = "#ffd58a";
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 7]);
  ctx.lineDashOffset = -t * 22;
  ctx.beginPath();
  q.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.stroke();
  ctx.setLineDash([]);
  const a = q[q.length - 2], b = q[q.length - 1];
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  ctx.fillStyle = "#ffe2a8";
  ctx.beginPath();
  ctx.moveTo(b[0] + Math.cos(ang) * 9, b[1] + Math.sin(ang) * 9);
  ctx.lineTo(b[0] + Math.cos(ang + 2.5) * 9, b[1] + Math.sin(ang + 2.5) * 9);
  ctx.lineTo(b[0] + Math.cos(ang - 2.5) * 9, b[1] + Math.sin(ang - 2.5) * 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function renderDrill(ctx: CanvasRenderingContext2D, d: Drill, t: number, w: number, h: number, still = false): Status {
  const i = stepAt(d, t);
  const st = d.steps[i];
  const u = t - st.at;
  const { res, next, rep } = evalStep(d, i, u);
  const breath = still ? 0 : Math.sin((t / 5) * Math.PI * 2);
  const skel = solve(res);

  let cam = camOf(d, i);
  if (i > 0 && st.cam && u < BLEND_CAM) cam = lerpCam(camOf(d, i - 1), st.cam, ease(u / BLEND_CAM));
  const drift = still ? 0 : 7 * Math.sin(t * 0.13);
  const view = new View({ ...cam, yaw: cam.yaw + drift }, w, h);

  // stage, aura and props
  groundDisc(ctx, view, d.stage, 1.05, 0.8, "rgba(74,52,34,.78)", "rgba(40,28,18,0)");
  const aura = view.p(mix(skel.waist, skel.neckBase, 0.4));
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, "#4fd1c5", aura[0], aura[1], (view.focal * 0.75) / aura[2], 0.22);
  ctx.globalCompositeOperation = "source-over";
  const props: Prim[] = d.props.map((p) => box(view, p.lo, p.hi, p.color)).sort((a, b) => b.z - a.z);
  props.forEach((p) => p.draw(ctx));
  // contact shadows
  const contacts: V[] = [skel.an[0], skel.an[1], add(skel.pelvis.o, [0, -0.1, 0])];
  for (const c of contacts) {
    if (c[1] > 0.35) continue;
    groundDisc(ctx, view, [c[0], 0.003, c[2]], 0.13, 0.09, "rgba(10,6,4,.45)", "rgba(10,6,4,0)");
  }

  // the body
  bodyPrims(view, skel, { breath }).sort((a, b) => b.z - a.z).forEach((p) => p.draw(ctx));

  // what is working glows amber
  ctx.globalCompositeOperation = "lighter";
  const pulse = still ? 0.8 : 0.65 + 0.35 * Math.sin(t * 2.4);
  for (const f of st.focus ?? []) {
    for (const p of focusPoints(skel, f)) {
      const q = view.p(p);
      glow(ctx, "#ffb347", q[0], q[1], (view.focal * 0.1) / q[2], 0.42 * pulse);
    }
  }
  ctx.globalCompositeOperation = "source-over";

  // which way to move
  for (const a of st.arrows ?? []) {
    const from = a.from ?? 0, to = a.to ?? 1e9;
    if (u < from || u > to) continue;
    const fade = Math.min(1, (u - from) / 0.8, (to - u) / 0.8);
    drawArrow(ctx, view, a.pts(skel), t, Math.max(0, fade));
  }

  return { step: i, cue: next.cue ?? "", rep, reps: st.reps ?? 0 };
}

// An arc of points around a centre, in the plane of two directions.
export function arc(c: V, a: V, b: V, r: number, from: number, to: number, n = 22): V[] {
  const out: V[] = [];
  for (let k = 0; k <= n; k++) {
    const ang = ((from + ((to - from) * k) / n) * Math.PI) / 180;
    out.push(add(c, add([a[0] * r * Math.cos(ang), a[1] * r * Math.cos(ang), a[2] * r * Math.cos(ang)], [b[0] * r * Math.sin(ang), b[1] * r * Math.sin(ang), b[2] * r * Math.sin(ang)])));
  }
  return out;
}

export const line = (a: V, b: V): V[] => [a, mix(a, b, 0.5), b];
export { sub };
