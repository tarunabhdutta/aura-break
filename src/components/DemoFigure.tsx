import { ease, glow, useCanvas } from "../world/canvas";
import { BodyCanvas, hasBodyGuide } from "./BodyGuide";

// The guide: a figure of living light, drawn in code on a 240 x 240 stage so it can stand
// inside any place in the valley. Amber marks what the movement is about.
const TEAL = "#6fe3d6";
const AMBER = "#ffc163";
const CORE = "#effffc";
const CORE_AMBER = "#fff3d8";

type Pt = [number, number];
type Pose = { head: Pt; lines: Pt[][] };
type Demo = {
  secs: number;
  poses: Pose[];
  amber?: number[]; // indexes into lines
  props?: Pt[][]; // fixed scenery: chair, wall, floor
  headR?: number;
};

const CHAIR: Pt[][] = [[[72, 148], [72, 225]], [[60, 148], [120, 148]], [[60, 148], [60, 80]]];
const FLOOR: Pt[] = [[20, 228], [220, 228]];

const DEMOS: Record<string, Demo> = {
  move_backext: {
    secs: 7,
    amber: [0],
    props: [FLOOR],
    poses: [
      { head: [112, 38], lines: [[[112, 58], [112, 95], [112, 132]], [[112, 64], [94, 96], [106, 124]], [[112, 132], [112, 180], [112, 226], [130, 226]]] },
      { head: [92, 46], lines: [[[97, 64], [113, 98], [122, 134]], [[100, 70], [86, 100], [110, 126]], [[122, 134], [116, 180], [112, 226], [130, 226]]] },
    ],
  },
  move_catcow: {
    secs: 8,
    amber: [0],
    props: CHAIR,
    poses: [
      { head: [122, 40], lines: [[[108, 60], [92, 84], [84, 116], [88, 146]], [[108, 66], [132, 100], [158, 142]], [[88, 146], [160, 146], [160, 226]]] },
      { head: [136, 54], lines: [[[116, 70], [84, 86], [68, 114], [90, 146]], [[116, 76], [138, 106], [158, 142]], [[90, 146], [160, 146], [160, 226]]] },
    ],
  },
  move_wrist: {
    secs: 6,
    amber: [1, 2, 3, 4, 5],
    poses: [
      { head: [0, 0], lines: [[[20, 130], [120, 130]], [[120, 130], [172, 80]], [[120, 130], [190, 96]], [[120, 130], [198, 118]], [[120, 130], [194, 140]], [[120, 130], [160, 172]]] },
      { head: [0, 0], lines: [[[20, 130], [120, 130]], [[120, 130], [142, 112]], [[120, 130], [146, 118]], [[120, 130], [148, 126]], [[120, 130], [146, 134]], [[120, 130], [136, 146]]] },
      { head: [0, 0], lines: [[[20, 130], [120, 130]], [[120, 130], [106, 58]], [[120, 130], [126, 52]], [[120, 130], [144, 58]], [[120, 130], [158, 70]], [[120, 130], [170, 106]]] },
      { head: [0, 0], lines: [[[20, 130], [120, 130]], [[120, 130], [170, 158]], [[120, 130], [158, 190]], [[120, 130], [142, 204]], [[120, 130], [122, 208]], [[120, 130], [92, 176]]] },
    ],
  },
  move_neck: {
    secs: 9,
    amber: [1],
    headR: 26,
    poses: [
      { head: [120, 92], lines: [[[60, 176], [120, 154], [180, 176]], [[120, 154], [120, 118]]] },
      { head: [152, 106], lines: [[[60, 176], [120, 154], [180, 176]], [[120, 154], [134, 126]]] },
      { head: [120, 118], lines: [[[60, 176], [120, 154], [180, 176]], [[120, 154], [120, 144]]] },
      { head: [88, 106], lines: [[[60, 176], [120, 154], [180, 176]], [[120, 154], [106, 126]]] },
      { head: [120, 92], lines: [[[60, 176], [120, 154], [180, 176]], [[120, 154], [120, 118]]] },
    ],
  },
  move_shoulder: {
    secs: 5,
    amber: [0],
    poses: [
      { head: [120, 44], lines: [[[72, 92], [120, 82], [168, 92]], [[120, 82], [120, 170]], [[72, 92], [60, 140], [66, 186]], [[168, 92], [180, 140], [174, 186]]] },
      { head: [120, 44], lines: [[[74, 70], [120, 76], [166, 70]], [[120, 76], [120, 170]], [[74, 70], [60, 120], [66, 166]], [[166, 70], [180, 120], [174, 166]]] },
      { head: [120, 44], lines: [[[64, 84], [120, 80], [176, 84]], [[120, 80], [120, 170]], [[64, 84], [50, 132], [58, 178]], [[176, 84], [190, 132], [182, 178]]] },
      { head: [120, 44], lines: [[[72, 100], [120, 84], [168, 100]], [[120, 84], [120, 170]], [[72, 100], [60, 148], [66, 194]], [[168, 100], [180, 148], [174, 194]]] },
    ],
  },
  move_chestopen: {
    secs: 8,
    amber: [1],
    props: [[[40, 14], [40, 228]], FLOOR],
    poses: [
      { head: [122, 42], lines: [[[122, 62], [122, 136]], [[122, 72], [44, 72], [44, 34]], [[122, 136], [116, 226]], [[122, 136], [132, 226]], [[122, 72], [146, 120], [150, 156]]] },
      { head: [146, 42], lines: [[[146, 62], [140, 136]], [[146, 72], [44, 72], [44, 34]], [[140, 136], [130, 226]], [[140, 136], [150, 226]], [[146, 72], [172, 118], [176, 156]]] },
    ],
  },
  move_legsup: {
    secs: 6,
    amber: [1],
    props: [[[196, 14], [196, 212]], [[14, 212], [226, 212]]],
    poses: [
      { head: [44, 194], lines: [[[62, 200], [116, 202], [156, 204]], [[156, 204], [184, 134], [186, 66], [168, 52]], [[70, 200], [108, 208], [140, 210]]] },
      { head: [44, 194], lines: [[[62, 196], [116, 198], [156, 204]], [[156, 204], [184, 134], [186, 66], [168, 52]], [[70, 197], [108, 208], [140, 210]]] },
    ],
  },
  move_twist: {
    secs: 9,
    amber: [0],
    props: CHAIR.slice(0, 0),
    poses: [
      { head: [120, 44], lines: [[[72, 90], [120, 84], [168, 90]], [[120, 84], [120, 174]], [[72, 90], [62, 136], [84, 170]], [[168, 90], [178, 136], [156, 170]], [[92, 174], [92, 226]], [[148, 174], [148, 226]]] },
      { head: [136, 46], lines: [[[96, 96], [124, 84], [158, 80]], [[124, 84], [120, 174]], [[96, 96], [108, 140], [150, 168]], [[158, 80], [192, 112], [190, 160]], [[92, 174], [92, 226]], [[148, 174], [148, 226]]] },
      { head: [120, 44], lines: [[[72, 90], [120, 84], [168, 90]], [[120, 84], [120, 174]], [[72, 90], [62, 136], [84, 170]], [[168, 90], [178, 136], [156, 170]], [[92, 174], [92, 226]], [[148, 174], [148, 226]]] },
      { head: [104, 46], lines: [[[82, 80], [116, 84], [144, 96]], [[116, 84], [120, 174]], [[82, 80], [48, 112], [50, 160]], [[144, 96], [132, 140], [90, 168]], [[92, 174], [92, 226]], [[148, 174], [148, 226]]] },
    ],
  },
};

function poseAt(demo: Demo, t: number): Pose {
  const n = demo.poses.length;
  const pos = ((t / demo.secs) % 1) * n;
  const i = Math.floor(pos);
  const a = demo.poses[i];
  const b = demo.poses[(i + 1) % n];
  const k = ease(pos - i);
  const mix = (p: Pt, q: Pt): Pt => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  return {
    head: mix(a.head, b.head),
    lines: a.lines.map((l, li) => l.map((p, pi) => mix(p, b.lines[li][pi]))),
  };
}

type Ctx = CanvasRenderingContext2D;

// A soft curve through the pose's points.
function smooth(l: Pt[]): Pt[] {
  if (l.length < 3) return l;
  const out: Pt[] = [];
  for (let i = 0; i < l.length - 1; i++) {
    const p0 = l[Math.max(0, i - 1)];
    const p1 = l[i];
    const p2 = l[i + 1];
    const p3 = l[Math.min(l.length - 1, i + 2)];
    for (let k = 0; k < 8; k++) {
      const u = k / 8;
      const u2 = u * u;
      const u3 = u2 * u;
      const f = (a: number, b: number, c: number, e: number) =>
        0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - e) * u2 + (3 * b - a - 3 * c + e) * u3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(l[l.length - 1]);
  return out;
}

function stroke(ctx: Ctx, c: Pt[]) {
  ctx.beginPath();
  c.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.stroke();
}

// One limb: broad haze, then glow, then a bright tapered core.
function limb(ctx: Ctx, l: Pt[], amber: boolean, w0: number, w1: number, alpha = 1) {
  const c = smooth(l);
  const color = amber ? AMBER : TEAL;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.globalCompositeOperation = "lighter";
  for (const [k, a] of [[3.4, 0.05], [2.3, 0.1], [1.5, 0.22]]) {
    ctx.globalAlpha = a * alpha;
    ctx.lineWidth = w0 * k;
    stroke(ctx, c);
  }
  ctx.strokeStyle = amber ? CORE_AMBER : CORE;
  ctx.globalAlpha = 0.95 * alpha;
  for (let i = 0; i < c.length - 1; i++) {
    const u = i / (c.length - 1);
    ctx.lineWidth = (w0 + (w1 - w0) * u) * (1 + 0.22 * Math.sin(u * Math.PI));
    ctx.beginPath();
    ctx.moveTo(c[i][0], c[i][1]);
    ctx.lineTo(c[i + 1][0], c[i + 1][1]);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

function headOf(ctx: Ctx, p: Pt, r: number, alpha = 1) {
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, TEAL, p[0], p[1], r * 3, 0.55 * alpha);
  ctx.globalCompositeOperation = "source-over";
  const g = ctx.createRadialGradient(p[0] - r * 0.3, p[1] - r * 0.35, r * 0.1, p[0], p[1], r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.55, CORE);
  g.addColorStop(1, TEAL);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawPose(ctx: Ctx, demo: Demo, pose: Pose, alpha = 1) {
  const amber = demo.amber ?? [];
  const fingers = pose.head[0] === 0;
  const width = (l: Pt[], thin: number) => {
    if (fingers) return thin;
    let len = 0;
    for (let i = 1; i < l.length; i++) len += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
    return Math.max(6, Math.min(15, len / 11));
  };
  pose.lines.forEach((l, i) => {
    if (!amber.includes(i)) { const w = width(l, i ? 5 : 8); limb(ctx, l, false, w, w * 0.55, alpha); }
  });
  if (pose.head[0] !== 0) headOf(ctx, pose.head, (demo.headR ?? 17) * 0.82, alpha);
  pose.lines.forEach((l, i) => {
    if (amber.includes(i)) { const w = width(l, 4.5); limb(ctx, l, true, w * 1.05, w * 0.6, alpha); }
  });
}

// Sparks that run along the part that is working.
function sparks(ctx: Ctx, demo: Demo, pose: Pose, t: number) {
  ctx.globalCompositeOperation = "lighter";
  (demo.amber ?? []).forEach((li, n) => {
    const c = smooth(pose.lines[li]);
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.45 + i / 3 + n * 0.17) % 1;
      const p = c[Math.floor(k * (c.length - 1))];
      glow(ctx, "#fff0c4", p[0], p[1], 8, Math.sin(k * Math.PI));
    }
  });
  ctx.globalCompositeOperation = "source-over";
}

function floorOf(demo: Demo) {
  for (const l of demo.props ?? []) if (l.length === 2 && l[0][1] === l[1][1] && l[0][1] > 200) return l[0][1];
  return null;
}

function Figure(ctx: Ctx, demo: Demo, t: number) {
  const floor = floorOf(demo);
  if (floor !== null) {
    // A pool of light on the ground, and the figure faintly mirrored in the stone.
    ctx.save();
    ctx.translate(120, floor);
    ctx.scale(1, 0.14);
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, TEAL, 0, 0, 120, 0.5);
    ctx.restore();
    ctx.save();
    ctx.translate(0, floor * 2);
    ctx.scale(1, -1);
    drawPose(ctx, demo, poseAt(demo, t), 0.14);
    ctx.restore();
  }
  ctx.strokeStyle = "rgba(225,240,245,.34)";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  demo.props?.forEach((l) => {
    if (l[0][1] === l[l.length - 1][1] && l[0][1] > 200) return;
    stroke(ctx, l);
  });
  for (const k of [3, 2, 1]) drawPose(ctx, demo, poseAt(demo, t - k * 0.11), 0.1);
  const pose = poseAt(demo, t);
  drawPose(ctx, demo, pose);
  sparks(ctx, demo, pose, t);
}

// ---- eyes --------------------------------------------------------------
function Eye(ctx: Ctx, x: number, y: number, look: Pt, open = 1, scale = 1, pupil = 1) {
  const w = 62 * scale;
  const h = 40 * scale * Math.max(0.03, open);
  const almond = () => {
    ctx.beginPath();
    ctx.moveTo(x - w, y + 3 * scale);
    ctx.bezierCurveTo(x - w * 0.5, y - h * 1.15, x + w * 0.45, y - h * 1.2, x + w, y);
    ctx.bezierCurveTo(x + w * 0.5, y + h * 0.95, x - w * 0.45, y + h, x - w, y + 3 * scale);
    ctx.closePath();
  };
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, TEAL, x, y, w * 1.7, 0.5);
  ctx.globalCompositeOperation = "source-over";
  ctx.save();
  almond();
  ctx.clip();
  const white = ctx.createRadialGradient(x, y, 2, x, y, w);
  white.addColorStop(0, "#fbfdfd");
  white.addColorStop(0.7, "#e4edf0");
  white.addColorStop(1, "#a9bcc6");
  ctx.fillStyle = white;
  ctx.fillRect(x - w, y - w, w * 2, w * 2);
  const ir = 27 * scale;
  const ix = x + look[0] * 24 * scale;
  const iy = y + look[1] * 12 * scale * open;
  const iris = ctx.createRadialGradient(ix, iy, ir * 0.15, ix, iy, ir);
  iris.addColorStop(0, "#f4c56c");
  iris.addColorStop(0.35, "#4fd1c5");
  iris.addColorStop(0.8, "#1c6f78");
  iris.addColorStop(1, "#0b3840");
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(ix, iy, ir, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(230,255,250,.28)";
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(ix + Math.cos(a) * ir * 0.38, iy + Math.sin(a) * ir * 0.38);
    ctx.lineTo(ix + Math.cos(a) * ir * (0.8 + (i % 3) * 0.07), iy + Math.sin(a) * ir * (0.8 + (i % 3) * 0.07));
    ctx.stroke();
  }
  ctx.fillStyle = "#04090c";
  ctx.beginPath();
  ctx.arc(ix, iy, ir * 0.36 * pupil, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.9)";
  ctx.beginPath();
  ctx.ellipse(ix - ir * 0.3, iy - ir * 0.34, ir * 0.17, ir * 0.12, -0.5, 0, Math.PI * 2);
  ctx.fill();
  const lid = ctx.createLinearGradient(0, y - h, 0, y - h * 0.15);
  lid.addColorStop(0, "rgba(10,25,32,.65)");
  lid.addColorStop(1, "rgba(10,25,32,0)");
  ctx.fillStyle = lid;
  ctx.fillRect(x - w, y - h * 1.3, w * 2, h * 1.3);
  ctx.restore();
  ctx.strokeStyle = "#0d2028";
  ctx.lineWidth = 3 * scale;
  almond();
  ctx.stroke();
  ctx.lineWidth = 1.6 * scale;
  ctx.lineCap = "round";
  for (let i = 0; i < 11; i++) {
    const u = i / 10;
    const lx = x - w * 0.82 + u * w * 1.68;
    const ly = y - Math.sin(u * Math.PI) * h * 0.93 - 1;
    const tilt = (u - 0.5) * 0.7;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + Math.sin(tilt) * 11 * scale, ly - Math.cos(tilt) * 11 * scale * Math.max(0.35, open));
    ctx.stroke();
  }
}

// ---- the eye sessions follow the guide's voice, second by second -----------------------------------
// The canvas clock runs from the moment the session opens, and the voice starts with it, so each scene
// below is a short score: what the eye does at which second, matching the spoken lines of
// src-tauri/assets/vo/<session>.ogg and the cues in scripts/vo_cues.py. (SceneCanvas adds 16 s to give the
// motion trail a past; `since` takes that back off.)
const since = (t: number) => Math.max(0, t - 16);
const eased = (x: number) => ease(Math.min(1, Math.max(0, x)));
// A lid that closes and opens again over `len` seconds, p seconds after the blink began.
const lidBlink = (p: number, len: number) => (p >= 0 && p < len ? 1 - Math.sin((p / len) * Math.PI) : 1);

function Scene202020(ctx: Ctx, t: number) {
  // "Find something far away" for the whole twenty seconds, then one full, slow blink when the voice says so.
  const s = since(t);
  const out = eased(s / 2) * (1 - eased((s - 34.6) / 1.6));
  const open = lidBlink(s - 33.3, 1.2);
  const y = 138;
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 26; i++) {
    const k = (i / 26 + t * 0.09) % 1;
    glow(ctx, "#fff1c9", 84 + k * 140 * out, y - k * 96 * out, 5 * (1 - k * 0.7), (1 - k) * 0.8 * out);
  }
  glow(ctx, AMBER, 224, 42, 16 + 3 * Math.sin(t * 2), out);
  ctx.globalCompositeOperation = "source-over";
  Eye(ctx, 78, y, [0.55 * out, -0.25 * out], Math.max(0.04, open), 0.9, 1 + 0.4 * out);
}

// Where the eyes look, from -1 to 1 on each axis, at second s of the figure-of-eight session:
//   0 - 17.7 the figure-eight one way, 17.7 - 29.5 the other way, 29.5 - 42.5 left and right (left at 32, 36, 40; right at 34, 38, 42),
//   42.5 - 54.4 up and down (up at 44.5, 48.5, 52.5; down at 46.5, 50.5), then the eyes rest and blink five times.
function gazeAt(s: number): Pt {
  const A = 0.9;
  const fig = (a: number): Pt => [Math.sin(a), Math.sin(a * 2)];
  const segs: { from: number; fn: (s: number) => Pt }[] = [
    { from: 0, fn: (x) => fig(A * x) },
    { from: 17.7, fn: (x) => fig(A * 17.7 - A * (x - 17.7)) },
    { from: 29.5, fn: (x) => [-Math.cos((Math.PI * (x - 32)) / 2), 0] },
    { from: 42.5, fn: (x) => [0, -Math.cos((Math.PI * (x - 44.5)) / 2)] },
    { from: 54.4, fn: () => [0, 0] },
  ];
  let i = 0;
  while (i + 1 < segs.length && s >= segs[i + 1].from) i++;
  const here = segs[i].fn(s);
  const into = (s - segs[i].from) / 0.9;
  if (i > 0 && into < 1) {
    const before = segs[i - 1].fn(s);
    const k = ease(Math.max(0, into));
    return [before[0] + (here[0] - before[0]) * k, before[1] + (here[1] - before[1]) * k];
  }
  return here;
}

function SceneFigure8(ctx: Ctx, t: number) {
  const s = since(t);
  const at = (g: Pt): Pt => [120 + 96 * g[0], 62 + 36 * g[1]];
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 44; i++) {
    const p = at(gazeAt(Math.max(0, s - i * 0.07)));
    glow(ctx, i < 3 ? "#fff1c9" : AMBER, p[0], p[1], 11 - i * 0.18, (1 - i / 44) * 0.8);
  }
  ctx.globalCompositeOperation = "source-over";
  // five quick blinks to finish, after "Five blinks to finish."
  let open = 1;
  for (let k = 0; k < 5; k++) open = Math.min(open, lidBlink(s - (55.6 + k * 0.8), 0.45));
  Eye(ctx, 120, 170, gazeAt(s), Math.max(0.04, open), 0.95);
}

function SceneBlink(ctx: Ctx, t: number) {
  // 7.3 - 29.2 s: twenty soft blinks, one every 1.1 s. 35 - 58.9 s: ten firm squeezes, shut for two seconds each, one every 2.4 s.
  const s = since(t);
  let open = 1;
  let ring = -1; // seconds since the lids last opened, for the ring of moisture
  if (s >= 7.3 && s < 29.2) {
    const p = (s - 7.3) % 1.1;
    open = lidBlink(p, 0.55);
    ring = p >= 0.55 ? p - 0.55 : -1;
  } else if (s >= 35 && s < 58.9) {
    const p = (s - 35) % 2.4;
    open = p < 0.2 ? 1 - eased(p / 0.2) : p < 2.0 ? 0 : eased((p - 2.0) / 0.4);
    ring = p >= 2.0 ? p - 2.0 : -1;
  } else if (s >= 58.9) {
    const p = (s - 58.9) % 3.6;
    open = lidBlink(p, 0.6);
    ring = p >= 0.6 && p < 1.6 ? p - 0.6 : -1;
  }
  if (ring >= 0 && ring < 1.6) {
    // Each blink spreads a cool ring of moisture across the eye.
    const k = ring / 1.6;
    ctx.strokeStyle = `rgba(170,240,235,${0.6 * (1 - k)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(120, 120, 60 + k * 58, 36 + k * 60, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (open < 0.1 && s >= 35 && s < 58.9) {
    // a firm squeeze: the lids are held shut and a faint tension glows round them
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, AMBER, 120, 120, 80, 0.28);
    ctx.globalCompositeOperation = "source-over";
  }
  Eye(ctx, 120, 120, [Math.sin(t * 0.3) * 0.1, 0], Math.max(0.04, open), 1.4);
}

function ScenePalming(ctx: Ctx, t: number) {
  // 0 - 9 s the palms are rubbed warm; the hands cup the eyes from 9 s; at 58.5 s they lower into soft light.
  const s = since(t);
  const heat = eased(s / 9);
  const lower = eased((s - 58.5) / 2.5);
  const warm = (0.25 + 0.3 * heat + 0.25 * Math.sin(t * 0.9) * heat) * (1 - 0.6 * lower);
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, "#ff9a3d", 120, 122, 112 + 6 * Math.sin(t * 0.9), warm * 0.8);
  ctx.globalCompositeOperation = "source-over";
  const face = ctx.createRadialGradient(120, 96, 8, 120, 112, 74);
  face.addColorStop(0, "rgba(239,255,252,.92)");
  face.addColorStop(0.75, "rgba(111,227,214,.7)");
  face.addColorStop(1, "rgba(111,227,214,.12)");
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.ellipse(120, 112, 54, 70, 0, 0, Math.PI * 2);
  ctx.fill();
  // rubbing: the palms slide against each other in front of the face before they cup the eyes
  const rub = s < 9.1 ? Math.sin(s * 11) * 5 * (1 - eased((s - 7.5) / 1.6)) : 0;
  const drop = lower * 120;
  for (const sd of [-1, 1]) {
    limb(ctx, [[120 + sd * 34, 124 + drop * 0.5], [120 + sd * 66, 176 + drop * 0.3], [120 + sd * 76, 236]], true, 13, 15);
    ctx.save();
    ctx.translate(120 + sd * 30, 104 + drop + sd * rub);
    ctx.rotate(sd * -0.32);
    const palm = ctx.createRadialGradient(0, 2, 2, 0, 0, 34);
    palm.addColorStop(0, "#fff3d8");
    palm.addColorStop(1, "#f0a94a");
    ctx.fillStyle = palm;
    ctx.beginPath();
    ctx.ellipse(0, 4, 26, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    for (let f = 0; f < 4; f++) {
      const x0 = 120 + sd * (16 + f * 11);
      limb(ctx, [[x0, 92 + drop + sd * rub], [x0 - sd * (10 - f * 2), 72 - f + drop], [x0 - sd * (17 - f * 4), 56 + f * 4 + drop]], true, 7, 4.5);
    }
  }
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 8; i++) {
    const k = (t * 0.12 + i / 8) % 1;
    glow(ctx, "#ffe2a8", 120 + Math.sin(i * 2.4) * 64 * k, 150 - k * 80, 4, Math.sin(k * Math.PI));
  }
  if (lower > 0) glow(ctx, "#fff5da", 120, 110, 130, 0.5 * lower);
  ctx.globalCompositeOperation = "source-over";
}

function SceneCandle(ctx: Ctx, t: number) {
  const f = Math.sin(t * 7) * 0.5 + Math.sin(t * 11.3) * 0.3 + Math.sin(t * 3.1) * 0.2;
  const tip = 44 + f * 6;
  const sway = Math.sin(t * 2.3) * 3 + f * 2;
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, "#ff9a3d", 120, 92, 108 + f * 6, 0.85);
  glow(ctx, "#ffd27a", 120, 98, 48 + f * 3, 0.9);
  ctx.globalCompositeOperation = "source-over";
  const wax = ctx.createLinearGradient(96, 0, 144, 0);
  wax.addColorStop(0, "#6b4a2b");
  wax.addColorStop(0.45, "#f2d7a8");
  wax.addColorStop(1, "#6b4a2b");
  ctx.fillStyle = wax;
  ctx.beginPath();
  ctx.roundRect(98, 142, 44, 84, 5);
  ctx.fill();
  ctx.strokeStyle = "#20140c";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(120, 142);
  ctx.lineTo(120 + sway * 0.1, 126);
  ctx.stroke();
  const flame = ctx.createRadialGradient(120, 112, 2, 120, 98, 42);
  flame.addColorStop(0, "#ffffff");
  flame.addColorStop(0.3, "#fff0b5");
  flame.addColorStop(0.65, "#ffb545");
  flame.addColorStop(1, "#f9742a");
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(120 + sway, tip);
  ctx.bezierCurveTo(146, 86, 142, 126, 120, 130);
  ctx.bezierCurveTo(98, 126, 94, 86, 120 + sway, tip);
  ctx.fill();
}

function SceneAmbient(ctx: Ctx, t: number) {
  for (let i = 0; i < 4; i++) {
    const k = (t / 14 + i / 4) % 1;
    ctx.strokeStyle = `rgba(190,240,235,${Math.sin(k * Math.PI) * 0.55})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(120, 150, 20 + k * 104, 8 + k * 38, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, AMBER, 120, 120, 62 + 7 * Math.sin(t * 0.55), 0.85);
  glow(ctx, "#fff5da", 120, 120, 24 + 3 * Math.sin(t * 0.55), 1);
  ctx.globalCompositeOperation = "source-over";
}

const SCENES: Record<string, (ctx: Ctx, t: number) => void> = {
  eye_202020: Scene202020,
  eye_figure8: SceneFigure8,
  eye_blink: SceneBlink,
  eye_palming: ScenePalming,
  candle: SceneCandle,
  ambient: SceneAmbient,
};

export const DEMO_NAMES = [...Object.keys(SCENES), ...Object.keys(DEMOS)];

// Movement drills use the detailed 3D guide; the eye and ambient scenes stay as they are.
// `at` (seconds into the session) freezes a paused scene at that moment; the dev lab uses it to check the eye scores.
export default function DemoFigure({ name, paused = false, at }: { name: string; paused?: boolean; at?: number }) {
  if (hasBodyGuide(name)) return <BodyCanvas name={name} paused={paused} />;
  return <SceneCanvas name={name} paused={paused} at={at} />;
}

function SceneCanvas({ name, paused, at }: { name: string; paused: boolean; at?: number }) {
  const ref = useCanvas((ctx, clock, w, h) => {
    const t = paused ? (at !== undefined ? at + 16 : 2.2) : clock + 16; // past zero, so the motion trail always has a past
    const u = Math.min(w, h) / 240;
    ctx.save();
    ctx.translate((w - 240 * u) / 2, (h - 240 * u) / 2);
    ctx.scale(u, u);
    const Scene = SCENES[name];
    const demo = DEMOS[name];
    if (Scene) Scene(ctx, t);
    else if (demo) Figure(ctx, demo, t);
    else SceneAmbient(ctx, t);
    ctx.restore();
  }, { paused, fps: 30 });
  return <canvas ref={ref} className="w-full h-full" role="img" aria-label={`${name} demonstration`} />;
}
