// The movement guide's body: a jointed 3D figure solved from a pose, then drawn as shaded
// forms (ellipsoids and tapered capsules) through a perspective camera, painter-sorted.
// Units are metres; +y is up, the figure faces +z, its left side is +x.

export type V = [number, number, number];
type M = number[];
export type Frame = { o: V; m: M };

const DEG = Math.PI / 180;
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V): V => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

const mm = (A: M, B: M): M => {
  const r = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) r[i * 3 + j] += A[i * 3 + k] * B[k * 3 + j];
  return r;
};
const mv = (A: M, v: V): V => [
  A[0] * v[0] + A[1] * v[1] + A[2] * v[2],
  A[3] * v[0] + A[4] * v[1] + A[5] * v[2],
  A[6] * v[0] + A[7] * v[1] + A[8] * v[2],
];
const rx = (a: number): M => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; };
const ry = (a: number): M => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
const rz = (a: number): M => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };

// yaw (+ turns toward the figure's left), pitch (+ bends forward), roll (+ tips toward the figure's right)
export const euler = (e: V): M => mm(ry(e[0] * DEG), mm(rx(e[1] * DEG), rz(e[2] * DEG)));

// Root turns are blended as quaternions, so a body can swivel from sitting to lying cleanly.
type Q = [number, number, number, number];
function quat(m: M): Q {
  const t = m[0] + m[4] + m[8];
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    return [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, s / 4];
  }
  if (m[0] > m[4] && m[0] > m[8]) {
    const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2;
    return [s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s];
  }
  if (m[4] > m[8]) {
    const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2;
    return [(m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s, (m[2] - m[6]) / s];
  }
  const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2;
  return [(m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4, (m[3] - m[1]) / s];
}
function qmat([x, y, z, w]: Q): M {
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
    2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
    2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y),
  ];
}
function slerp(a: Q, b: Q, k: number): Q {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  let c = b;
  if (d < 0) { d = -d; c = [-b[0], -b[1], -b[2], -b[3]]; }
  if (d > 0.9995) {
    const r: Q = [lerp(a[0], c[0], k), lerp(a[1], c[1], k), lerp(a[2], c[2], k), lerp(a[3], c[3], k)];
    const l = Math.hypot(...r);
    return [r[0] / l, r[1] / l, r[2] / l, r[3] / l];
  }
  const th = Math.acos(d);
  const sa = Math.sin((1 - k) * th) / Math.sin(th);
  const sb = Math.sin(k * th) / Math.sin(th);
  return [a[0] * sa + c[0] * sb, a[1] * sa + c[1] * sb, a[2] * sa + c[2] * sb, a[3] * sa + c[3] * sb];
}

// ---- pose description -------------------------------------------------------------------

export type Space = "world" | "pelvis" | "chest";
// A hand: wrist target, which way the elbow points, which way the fingers point, which way
// the palm faces, how closed the fingers are (0 open, 1 fist) and how spread (0..1).
export type HandSpec = { p: V; s: Space; pole: V; dir: V; palm: V; curl: number; spread: number };
// A foot: ankle target (world), which way the knee points, which way the toes point.
export type FootSpec = { p: V; pole: V; dir: V };
export type PoseSpec = {
  root: V; rot: V;
  lumbar: V; chest: V; neck: V; head: V;
  shrugL: number; shrugR: number; proL: number; proR: number;
  hl: HandSpec; hr: HandSpec; fl: FootSpec; fr: FootSpec;
};
export type PosePatch = { [K in keyof PoseSpec]?: PoseSpec[K] extends V | number ? PoseSpec[K] : Partial<PoseSpec[K]> };

export function patch(base: PoseSpec, ...ps: PosePatch[]): PoseSpec {
  const out = { ...base } as Record<string, unknown>;
  for (const p of ps) {
    for (const [k, v] of Object.entries(p)) {
      if (v === undefined) continue;
      if (Array.isArray(v) || typeof v !== "object") out[k] = v;
      else out[k] = { ...(out[k] as object), ...v };
    }
  }
  return out as PoseSpec;
}

export type Spine = {
  pelvis: Frame; lumbar: Frame; chest: Frame; neck: Frame; head: Frame;
  L0: V; waist: V; neckBase: V; neckTop: V; headC: V;
};

function spine(root: V, pm: M, s: { lumbar: V; chest: V; neck: V; head: V }): Spine {
  const L0 = add(root, mv(pm, [0, 0.05, -0.02]));
  const lm = mm(pm, euler(s.lumbar));
  const waist = add(L0, mv(lm, [0, 0.17, 0]));
  const cm = mm(lm, euler(s.chest));
  const neckBase = add(waist, mv(cm, [0, 0.3, -0.015]));
  const nm = mm(cm, euler(s.neck));
  const neckTop = add(neckBase, mv(nm, [0, 0.09, 0.008]));
  const hm = mm(nm, euler(s.head));
  const headC = add(neckTop, mv(hm, [0, 0.1, 0.02]));
  return {
    pelvis: { o: root, m: pm }, lumbar: { o: L0, m: lm }, chest: { o: waist, m: cm },
    neck: { o: neckBase, m: nm }, head: { o: headC, m: hm },
    L0, waist, neckBase, neckTop, headC,
  };
}

export type HandR = { p: V; pole: V; dir: V; palm: V; curl: number; spread: number };
export type FootR = { p: V; pole: V; dir: V };
export type Res = {
  root: V; q: Q; lumbar: V; chest: V; neck: V; head: V;
  shrugL: number; shrugR: number; proL: number; proR: number;
  hl: HandR; hr: HandR; fl: FootR; fr: FootR;
};

const frameOf = (sp: Spine, s: Space): Frame | null => (s === "world" ? null : s === "pelvis" ? sp.pelvis : sp.chest);

function resolveHand(h: HandSpec, sp: Spine): HandR {
  const f = frameOf(sp, h.s);
  const P = (v: V) => (f ? add(f.o, mv(f.m, v)) : v);
  const D = (v: V) => norm(f ? mv(f.m, v) : v);
  return { p: P(h.p), pole: D(h.pole), dir: D(h.dir), palm: D(h.palm), curl: h.curl, spread: h.spread };
}

export function resolve(s: PoseSpec): Res {
  const pm = euler(s.rot);
  const sp = spine(s.root, pm, s);
  return {
    root: s.root, q: quat(pm), lumbar: s.lumbar, chest: s.chest, neck: s.neck, head: s.head,
    shrugL: s.shrugL, shrugR: s.shrugR, proL: s.proL, proR: s.proR,
    hl: resolveHand(s.hl, sp), hr: resolveHand(s.hr, sp),
    fl: { p: s.fl.p, pole: norm(s.fl.pole), dir: norm(s.fl.dir) },
    fr: { p: s.fr.p, pole: norm(s.fr.pole), dir: norm(s.fr.dir) },
  };
}

const lerpHand = (a: HandR, b: HandR, k: number): HandR => ({
  p: mix(a.p, b.p, k), pole: norm(mix(a.pole, b.pole, k)), dir: norm(mix(a.dir, b.dir, k)),
  palm: norm(mix(a.palm, b.palm, k)), curl: lerp(a.curl, b.curl, k), spread: lerp(a.spread, b.spread, k),
});
const lerpFoot = (a: FootR, b: FootR, k: number): FootR => ({ p: mix(a.p, b.p, k), pole: norm(mix(a.pole, b.pole, k)), dir: norm(mix(a.dir, b.dir, k)) });

export function blend(a: Res, b: Res, k: number): Res {
  return {
    root: mix(a.root, b.root, k), q: slerp(a.q, b.q, k),
    lumbar: mix(a.lumbar, b.lumbar, k), chest: mix(a.chest, b.chest, k), neck: mix(a.neck, b.neck, k), head: mix(a.head, b.head, k),
    shrugL: lerp(a.shrugL, b.shrugL, k), shrugR: lerp(a.shrugR, b.shrugR, k), proL: lerp(a.proL, b.proL, k), proR: lerp(a.proR, b.proR, k),
    hl: lerpHand(a.hl, b.hl, k), hr: lerpHand(a.hr, b.hr, k), fl: lerpFoot(a.fl, b.fl, k), fr: lerpFoot(a.fr, b.fr, k),
  };
}

// ---- the solved skeleton --------------------------------------------------------------

export const UPPER_ARM = 0.3, FOREARM = 0.265, THIGH = 0.44, SHIN = 0.43;

// Two-bone reach: the middle joint bends toward the pole.
function ik(a: V, target: V, l1: number, l2: number, pole: V): [V, V] {
  const d = sub(target, a);
  const dist = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, len(d)));
  const n = norm(d);
  const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let pp = sub(pole, mul(n, dot(pole, n)));
  if (len(pp) < 1e-5) pp = Math.abs(n[1]) < 0.9 ? cross(n, [0, 1, 0]) : cross(n, [1, 0, 0]);
  pp = norm(pp);
  return [add(add(a, mul(n, x)), mul(pp, h)), add(a, mul(n, dist))];
}

export type Skel = Spine & {
  sh: [V, V]; el: [V, V]; wr: [V, V]; hand: [HandR, HandR];
  hip: [V, V]; kn: [V, V]; an: [V, V]; foot: [FootR, FootR];
};

// Index 0 is the left side (+x), 1 the right.
export function solve(r: Res): Skel {
  const sp = spine(r.root, qmat(r.q), r);
  const shoulder = (side: number, shrug: number, pro: number) =>
    add(sp.neckBase, mv(sp.chest.m, [side * 0.175, -0.045 + shrug, 0.005 + pro]));
  const sh: [V, V] = [shoulder(1, r.shrugL, r.proL), shoulder(-1, r.shrugR, r.proR)];
  const aL = ik(sh[0], r.hl.p, UPPER_ARM, FOREARM, r.hl.pole);
  const aR = ik(sh[1], r.hr.p, UPPER_ARM, FOREARM, r.hr.pole);
  const hip: [V, V] = [add(r.root, mv(sp.pelvis.m, [0.09, -0.04, 0])), add(r.root, mv(sp.pelvis.m, [-0.09, -0.04, 0]))];
  const lL = ik(hip[0], r.fl.p, THIGH, SHIN, r.fl.pole);
  const lR = ik(hip[1], r.fr.p, THIGH, SHIN, r.fr.pole);
  return {
    ...sp, sh, el: [aL[0], aR[0]], wr: [aL[1], aR[1]], hand: [r.hl, r.hr],
    hip, kn: [lL[0], lR[0]], an: [lL[1], lR[1]], foot: [r.fl, r.fr],
  };
}

export const local = (f: Frame, v: V): V => add(f.o, mv(f.m, v));
export const axis = (f: Frame, v: V): V => mv(f.m, v);

// ---- camera ----------------------------------------------------------------------------

export type Cam = { yaw: number; pitch: number; dist: number; target: V; lens?: number };

export const lerpCam = (a: Cam, b: Cam, k: number): Cam => ({
  yaw: lerp(a.yaw, b.yaw, k), pitch: lerp(a.pitch, b.pitch, k), dist: lerp(a.dist, b.dist, k),
  target: mix(a.target, b.target, k), lens: lerp(a.lens ?? 1.4, b.lens ?? 1.4, k),
});

export class View {
  eye: V; r: V; u: V; f: V; focal: number; cx: number; cy: number;
  light: V = norm([-0.45, 0.85, 0.5]);
  lx: number; ly: number;
  constructor(c: Cam, w: number, h: number) {
    const cp = Math.cos(c.pitch * DEG);
    this.eye = add(c.target, [Math.sin(c.yaw * DEG) * cp * c.dist, Math.sin(c.pitch * DEG) * c.dist, Math.cos(c.yaw * DEG) * cp * c.dist]);
    this.f = norm(sub(c.target, this.eye));
    this.r = norm(cross(this.f, [0, 1, 0]));
    this.u = cross(this.r, this.f);
    this.focal = Math.min(w, h) * (c.lens ?? 1.4);
    this.cx = w / 2;
    this.cy = h / 2;
    const l2 = [dot(this.light, this.r), -dot(this.light, this.u)];
    const n = Math.hypot(l2[0], l2[1]) || 1;
    this.lx = l2[0] / n;
    this.ly = l2[1] / n;
  }
  p(v: V): [number, number, number] {
    const q = sub(v, this.eye);
    const z = Math.max(0.05, dot(q, this.f));
    return [this.cx + (this.focal * dot(q, this.r)) / z, this.cy - (this.focal * dot(q, this.u)) / z, z];
  }
  depth(v: V) { return dot(sub(v, this.eye), this.f); }
  toCam(v: V): V { return norm(sub(this.eye, v)); }
}

// ---- materials and primitives ------------------------------------------------------------

export type Mat = { hi: string; base: string; lo: string };
export const SKIN: Mat = { hi: "#f3caa8", base: "#cf9572", lo: "#6f3f2a" };
export const TOP: Mat = { hi: "#86d9cf", base: "#2c8a85", lo: "#0f3a40" };
export const PANTS: Mat = { hi: "#727ca3", base: "#39425f", lo: "#151a2b" };
export const HAIR: Mat = { hi: "#7a5643", base: "#2d1e17", lo: "#0c0705" };

type Ctx = CanvasRenderingContext2D;
export type Prim = { z: number; draw: (ctx: Ctx) => void };

// The screen outline of an ellipsoid (exact for its centre's projection).
function outline(view: View, c: V, ax: [V, V, V]) {
  const [sx, sy, z] = view.p(c);
  const k = view.focal / z;
  let a = 0, b = 0, d = 0;
  for (const v of ax) {
    const x = k * dot(v, view.r);
    const y = -k * dot(v, view.u);
    a += x * x; b += x * y; d += y * y;
  }
  const tr = (a + d) / 2;
  const disc = Math.sqrt(Math.max(0, tr * tr - (a * d - b * b)));
  return { sx, sy, z, R1: Math.sqrt(tr + disc), R2: Math.sqrt(Math.max(0, tr - disc)), ang: 0.5 * Math.atan2(2 * b, a - d) };
}

type Blob = { c: V; ax: [V, V, V] };

function hull(pts: [number, number][]) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: [number, number][] = [], up: [number, number][] = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

// One continuous form wrapped around overlapping blobs (a trunk, a pelvis): each group is
// hulled, and all groups share one shading so no seams show between them.
export function shell(view: View, groups: Blob[][], mat: Mat, depthAt: V, across: [V, V], bias = 0): Prim {
  const polys = groups.map((g) => {
    const pts: [number, number][] = [];
    for (const bl of g) {
      const o = outline(view, bl.c, bl.ax);
      for (let i = 0; i < 28; i++) {
        const t = (i / 28) * Math.PI * 2;
        pts.push([
          o.sx + o.R1 * Math.cos(t) * Math.cos(o.ang) - o.R2 * Math.sin(t) * Math.sin(o.ang),
          o.sy + o.R1 * Math.cos(t) * Math.sin(o.ang) + o.R2 * Math.sin(t) * Math.cos(o.ang),
        ]);
      }
    }
    return hull(pts);
  });
  return {
    z: view.depth(depthAt) + bias,
    draw(ctx) {
      const a = view.p(across[0]), b = view.p(across[1]);
      let nx = b[0] - a[0], ny = b[1] - a[1];
      const R = Math.hypot(nx, ny) / 2 || 1;
      nx /= 2 * R; ny /= 2 * R;
      if (nx * view.lx + ny * view.ly < 0) { nx = -nx; ny = -ny; }
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const g = ctx.createLinearGradient(mx + nx * R * 1.25, my + ny * R * 1.25, mx - nx * R * 1.25, my - ny * R * 1.25);
      g.addColorStop(0, mat.base);
      g.addColorStop(0.2, mat.hi);
      g.addColorStop(0.55, mat.base);
      g.addColorStop(1, mat.lo);
      ctx.beginPath();
      for (const poly of polys) poly.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.fillStyle = g;
      ctx.fill("nonzero");
    },
  };
}

export function ellipsoid(view: View, c: V, ax: [V, V, V], mat: Mat, extra?: (ctx: Ctx) => void, bias = 0): Prim | null {
  const { sx, sy, z, R1, R2, ang } = outline(view, c, ax);
  if (R1 < 0.3) return null;
  return {
    z: z + bias,
    draw(ctx) {
      const g = ctx.createRadialGradient(sx + view.lx * R1 * 0.42, sy + view.ly * R1 * 0.42, R1 * 0.04, sx, sy, R1 * 1.04);
      g.addColorStop(0, mat.hi);
      g.addColorStop(0.5, mat.base);
      g.addColorStop(1, mat.lo);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(sx, sy, R1, Math.max(0.3, R2), ang, 0, Math.PI * 2);
      ctx.fill();
      extra?.(ctx);
    },
  };
}

export function sphere(view: View, c: V, r: number, mat: Mat, bias = 0) {
  return ellipsoid(view, c, [[r, 0, 0], [0, r, 0], [0, 0, r]], mat, undefined, bias);
}

export function capsule(view: View, a: V, b: V, ra: number, rb: number, mat: Mat, line = true, bias = 0): Prim {
  const pa = view.p(a), pb = view.p(b);
  const r1 = (view.focal * ra) / pa[2], r2 = (view.focal * rb) / pb[2];
  const z = (pa[2] + pb[2]) / 2 + bias;
  return {
    z,
    draw(ctx) {
      const dx = pb[0] - pa[0], dy = pb[1] - pa[1];
      const L = Math.hypot(dx, dy);
      ctx.beginPath();
      if (L <= Math.abs(r1 - r2) + 0.01) {
        const big = r1 > r2 ? pa : pb;
        ctx.arc(big[0], big[1], Math.max(r1, r2), 0, Math.PI * 2);
      } else {
        const ang = Math.atan2(dy, dx);
        const th = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / L)));
        ctx.arc(pa[0], pa[1], r1, ang + th, ang + 2 * Math.PI - th);
        ctx.arc(pb[0], pb[1], r2, ang - th, ang + th);
        ctx.closePath();
      }
      let nx = L ? -dy / L : 0, ny = L ? dx / L : 1;
      if (nx * view.lx + ny * view.ly < 0) { nx = -nx; ny = -ny; }
      const R = Math.max(r1, r2);
      const mx = (pa[0] + pb[0]) / 2, my = (pa[1] + pb[1]) / 2;
      const g = ctx.createLinearGradient(mx + nx * R, my + ny * R, mx - nx * R, my - ny * R);
      g.addColorStop(0, mat.base);
      g.addColorStop(0.2, mat.hi);
      g.addColorStop(0.55, mat.base);
      g.addColorStop(1, mat.lo);
      ctx.fillStyle = g;
      ctx.fill();
      if (line) {
        ctx.strokeStyle = "rgba(25,12,8,.32)";
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    },
  };
}

const hex = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const shadeHex = (h: string, k: number) => { const [r, g, b] = hex(h); return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`; };

// An axis-aligned block (chair parts, posts, walls, a mat).
export function box(view: View, lo: V, hi: V, color: string): Prim {
  const c = mix(lo, hi, 0.5);
  const faces: { n: V; pts: V[] }[] = [
    { n: [1, 0, 0], pts: [[hi[0], lo[1], lo[2]], [hi[0], hi[1], lo[2]], [hi[0], hi[1], hi[2]], [hi[0], lo[1], hi[2]]] },
    { n: [-1, 0, 0], pts: [[lo[0], lo[1], lo[2]], [lo[0], lo[1], hi[2]], [lo[0], hi[1], hi[2]], [lo[0], hi[1], lo[2]]] },
    { n: [0, 1, 0], pts: [[lo[0], hi[1], lo[2]], [lo[0], hi[1], hi[2]], [hi[0], hi[1], hi[2]], [hi[0], hi[1], lo[2]]] },
    { n: [0, -1, 0], pts: [[lo[0], lo[1], lo[2]], [hi[0], lo[1], lo[2]], [hi[0], lo[1], hi[2]], [lo[0], lo[1], hi[2]]] },
    { n: [0, 0, 1], pts: [[lo[0], lo[1], hi[2]], [hi[0], lo[1], hi[2]], [hi[0], hi[1], hi[2]], [lo[0], hi[1], hi[2]]] },
    { n: [0, 0, -1], pts: [[lo[0], lo[1], lo[2]], [lo[0], hi[1], lo[2]], [hi[0], hi[1], lo[2]], [hi[0], lo[1], lo[2]]] },
  ];
  return {
    z: view.depth(c),
    draw(ctx) {
      for (const f of faces) {
        const fc = mix(f.pts[0], f.pts[2], 0.5);
        if (dot(f.n, sub(view.eye, fc)) <= 0) continue;
        const lit = 0.5 + 0.5 * Math.max(0, dot(f.n, view.light));
        ctx.fillStyle = shadeHex(color, lit);
        ctx.beginPath();
        f.pts.forEach((p, i) => { const q = view.p(p); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,.25)";
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
    },
  };
}

// A flat, soft-edged disc on the ground (a stage of light, or a contact shadow).
export function groundDisc(ctx: Ctx, view: View, c: V, rx: number, rz: number, inner: string, outer: string) {
  const pts: [number, number][] = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const q = view.p([c[0] + Math.cos(a) * rx, c[1], c[2] + Math.sin(a) * rz]);
    pts.push([q[0], q[1]]);
  }
  const ctr = view.p(c);
  let R = 0;
  for (const p of pts) R = Math.max(R, Math.hypot(p[0] - ctr[0], p[1] - ctr[1]));
  const g = ctx.createRadialGradient(ctr[0], ctr[1], 0, ctr[0], ctr[1], R);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.fill();
}

// ---- the body as primitives ----------------------------------------------------------------

function rotateToward(v: V, toward: V, angDeg: number): V {
  const perp = norm(sub(toward, mul(v, dot(toward, v))));
  const a = angDeg * DEG;
  return norm(add(mul(v, Math.cos(a)), mul(perp, Math.sin(a))));
}
function rotateAbout(v: V, ax: V, angDeg: number): V {
  const a = angDeg * DEG, c = Math.cos(a), s = Math.sin(a);
  return add(add(mul(v, c), mul(cross(ax, v), s)), mul(ax, dot(ax, v) * (1 - c)));
}

function handPrims(view: View, wr: V, h: HandR, side: number, out: (Prim | null)[]) {
  const d = h.dir;
  const pn = norm(sub(h.palm, mul(d, dot(h.palm, d))));
  const thumbSide = mul(norm(cross(d, pn)), side === 1 ? -1 : 1);
  out.push(ellipsoid(view, add(add(wr, mul(d, 0.05)), mul(pn, -0.004)), [mul(d, 0.054), mul(thumbSide, 0.043), mul(pn, 0.018)], SKIN));
  const fingers: [number, number, number[]][] = [
    [0.027, 0, [0.04, 0.025, 0.02]], [0.009, 0.004, [0.045, 0.028, 0.021]],
    [-0.01, 0, [0.042, 0.026, 0.02]], [-0.027, -0.008, [0.032, 0.02, 0.018]],
  ];
  fingers.forEach(([off, ahead, segs], i) => {
    let p = add(add(wr, mul(d, 0.094 + ahead)), mul(thumbSide, off));
    const f0 = rotateAbout(d, pn, (1.5 - i) * h.spread * 13 * (side === 1 ? 1 : -1));
    let ang = 0;
    segs.forEach((l, j) => {
      ang += h.curl * [72, 95, 62][j];
      const dirj = rotateToward(f0, pn, ang);
      const q = add(p, mul(dirj, l));
      out.push(capsule(view, p, q, 0.0098 - j * 0.001, 0.0088 - j * 0.001, SKIN, true, -0.0005 * j));
      p = q;
    });
  });
  // The thumb opens away from the palm when the hand spreads, and folds across it in a fist.
  let p = add(add(add(wr, mul(d, 0.026)), mul(thumbSide, 0.03)), mul(pn, 0.012));
  const t0 = norm(add(add(mul(d, 0.65), mul(thumbSide, 0.45 + 0.45 * h.spread)), mul(pn, 0.25)));
  const across = norm(add(mul(thumbSide, -0.8), mul(pn, 0.6)));
  let ang = 0;
  [0.045, 0.032, 0.026].forEach((l, j) => {
    ang += h.curl * [20, 38, 40][j];
    const dirj = rotateToward(t0, across, ang);
    const q = add(p, mul(dirj, l));
    out.push(capsule(view, p, q, 0.012 - j * 0.0012, 0.0105 - j * 0.0012, SKIN));
    p = q;
  });
}

function footPrims(view: View, an: V, kn: V, f: FootR, out: (Prim | null)[]) {
  const d = f.dir;
  const up = norm(sub(sub(kn, an), mul(d, dot(sub(kn, an), d))));
  const sd = norm(cross(d, up));
  out.push(ellipsoid(view, add(add(an, mul(d, 0.06)), mul(up, -0.045)), [mul(d, 0.125), mul(sd, 0.046), mul(up, 0.034)], SKIN));
  out.push(sphere(view, add(add(an, mul(d, -0.02)), mul(up, -0.04)), 0.036, SKIN));
}

export type Look = { breath: number };

export function bodyPrims(view: View, s: Skel, look: Look): Prim[] {
  const out: (Prim | null)[] = [];
  const P = s.pelvis, Lm = s.lumbar, C = s.chest, H = s.head;
  const ax = (f: Frame, x: number, y: number, z: number): [V, V, V] => [axis(f, [x, 0, 0]), axis(f, [0, y, 0]), axis(f, [0, 0, z])];
  const b = 1 + 0.03 * look.breath;

  // pelvis and seat, as one form
  const pelvis: Blob = { c: local(P, [0, -0.015, 0]), ax: ax(P, 0.165, 0.105, 0.115) };
  const glutes: Blob[] = [1, -1].map((sx) => ({ c: local(P, [sx * 0.07, -0.05, -0.05]), ax: ax(P, 0.085, 0.09, 0.08) }));
  const belly: Blob = { c: local(Lm, [0, 0.085, 0.012]), ax: ax(Lm, 0.14 * (1 + 0.015 * look.breath), 0.115, 0.1 * b) };
  out.push(shell(view, [[pelvis, ...glutes], [pelvis, { c: local(Lm, [0, 0.03, 0.01]), ax: ax(Lm, 0.15, 0.04, 0.105) }]], PANTS, P.o,
    [local(P, [0.17, 0, 0]), local(P, [-0.17, 0, 0])]));
  // trunk, as one form from the waist to the shoulders
  const ribs: Blob = { c: local(C, [0, 0.125, 0]), ax: ax(C, 0.158 * b, 0.15, 0.115 * b) };
  const yoke: Blob = { c: local(C, [0, 0.24, -0.01]), ax: ax(C, 0.18, 0.068, 0.1) };
  const bust: Blob[] = [1, -1].map((sx) => ({ c: local(C, [sx * 0.058, 0.15, 0.072 * b]), ax: ax(C, 0.05, 0.045, 0.042) }));
  const caps: Blob[] = [0, 1].map((i) => ({ c: s.sh[i], ax: [[0.05, 0, 0], [0, 0.05, 0], [0, 0, 0.05]] as [V, V, V] }));
  const trap: Blob = { c: local(C, [0, 0.29, -0.02]), ax: ax(C, 0.07, 0.03, 0.06) };
  out.push(shell(view, [[belly, ribs, ...bust], [ribs, yoke, ...caps, trap]], TOP, local(C, [0, 0.12, 0]),
    [local(C, [0.17, 0.15, 0]), local(C, [-0.17, 0.15, 0])]));
  // neck and head
  out.push(capsule(view, add(s.neckBase, axis(s.neck, [0, -0.02, 0])), add(s.neckTop, axis(s.neck, [0, 0.02, 0])), 0.047, 0.044, SKIN, false));
  const fwd = axis(H, [0, 0, 1]);
  const facing = dot(fwd, view.toCam(s.headC));
  const hz = view.depth(s.headC);
  out.push({ z: hz + (facing > 0 ? 0.002 : -0.002), draw: (ctx) => ellipsoid(view, local(H, [0, 0.024, -0.02]), ax(H, 0.09, 0.098, 0.097), HAIR)?.draw(ctx) });
  out.push(ellipsoid(view, local(H, [0, 0, -0.105]), ax(H, 0.044, 0.044, 0.042), HAIR));
  for (const sx of [1, -1]) out.push(ellipsoid(view, local(H, [sx * 0.079, -0.008, -0.003]), ax(H, 0.012, 0.026, 0.017), SKIN));
  out.push(ellipsoid(view, s.headC, ax(H, 0.082, 0.108, 0.098), SKIN, (ctx) => face(ctx, view, H)));
  if (facing > 0.05) out.push(ellipsoid(view, local(H, [0, -0.016, 0.094]), ax(H, 0.011, 0.022, 0.016), SKIN, undefined, -0.003));

  // arms
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? 1 : -1;
    out.push(sphere(view, s.sh[i], 0.058, TOP));
    out.push(capsule(view, s.sh[i], mix(s.sh[i], s.el[i], 0.32), 0.056, 0.05, TOP, true, -0.001));
    out.push(capsule(view, s.sh[i], s.el[i], 0.047, 0.037, SKIN));
    out.push(capsule(view, s.el[i], s.wr[i], 0.038, 0.026, SKIN));
    handPrims(view, s.wr[i], s.hand[i], side, out);
  }
  // legs
  for (let i = 0; i < 2; i++) {
    const shin = sub(s.an[i], s.kn[i]);
    const front = norm(sub(s.foot[i].pole, mul(norm(shin), dot(s.foot[i].pole, norm(shin)))));
    out.push(capsule(view, s.hip[i], s.kn[i], 0.084, 0.058, PANTS));
    out.push(capsule(view, s.kn[i], s.an[i], 0.055, 0.036, PANTS));
    out.push(ellipsoid(view, add(mix(s.kn[i], s.an[i], 0.33), mul(front, -0.016)), [mul(norm(shin), 0.12), mul(front, 0.047), mul(norm(cross(shin, front)), 0.05)], PANTS));
    footPrims(view, s.an[i], s.kn[i], s.foot[i], out);
  }
  return out.filter((p): p is Prim => !!p);
}

// Eyes, brows and mouth, painted on the head where they face the camera.
function face(ctx: Ctx, view: View, H: Frame) {
  const toCam = view.toCam(H.o);
  const vis = (v: V) => dot(norm(axis(H, v)), toCam) > 0.12;
  ctx.lineCap = "round";
  for (const sx of [1, -1]) {
    const e: V = [sx * 0.031, 0.008, 0.086];
    if (!vis([sx * 0.45, 0.05, 1])) continue;
    ellipsoid(view, local(H, e), [axis(H, [0.011, 0, 0]), axis(H, [0, 0.0062, 0]), axis(H, [0, 0, 0.002])], { hi: "#4a3226", base: "#241610", lo: "#120a06" })?.draw(ctx);
    const b0 = view.p(local(H, [sx * 0.014, 0.03, 0.093]));
    const b1 = view.p(local(H, [sx * 0.048, 0.027, 0.082]));
    ctx.strokeStyle = "rgba(45,28,20,.85)";
    ctx.lineWidth = Math.max(0.8, (view.focal * 0.004) / b0[2]);
    ctx.beginPath();
    ctx.moveTo(b0[0], b0[1]);
    ctx.lineTo(b1[0], b1[1]);
    ctx.stroke();
  }
  if (vis([0, -0.4, 1])) {
    const m0 = view.p(local(H, [-0.018, -0.047, 0.084]));
    const mc = view.p(local(H, [0, -0.052, 0.09]));
    const m1 = view.p(local(H, [0.018, -0.047, 0.084]));
    ctx.strokeStyle = "rgba(120,52,44,.85)";
    ctx.lineWidth = Math.max(0.8, (view.focal * 0.0035) / mc[2]);
    ctx.beginPath();
    ctx.moveTo(m0[0], m0[1]);
    ctx.quadraticCurveTo(mc[0], mc[1], m1[0], m1[1]);
    ctx.stroke();
  }
}
