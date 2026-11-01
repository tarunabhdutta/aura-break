import { useEffect, useRef, useState } from "react";

// Demo loops, drawn in code: a single teal line-figure on a 240 x 240 stage,
// amber for what the movement is about. Keyed on Protocol.demo_asset.
const TEAL = "#4fd1c5";
const AMBER = "#f0b54f";
const DIM = "#2a323b";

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

const ease = (x: number) => x * x * (3 - 2 * x);
const pts = (l: Pt[]) => l.map((p) => p.join(",")).join(" ");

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

function useClock(): number {
  const [t, setT] = useState(0);
  const start = useRef(performance.now());
  useEffect(() => {
    let raf = 0;
    const loop = (now: number) => {
      setT((now - start.current) / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return t;
}

function Figure({ demo, t }: { demo: Demo; t: number }) {
  const pose = poseAt(demo, t);
  const amber = demo.amber ?? [];
  return (
    <>
      {demo.props?.map((p, i) => (
        <polyline key={i} points={pts(p)} fill="none" stroke={DIM} strokeWidth={4} strokeLinecap="round" />
      ))}
      {pose.lines.map((l, i) => (
        <polyline key={i} points={pts(l)} fill="none" stroke={amber.includes(i) ? AMBER : TEAL}
          strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {pose.head[0] !== 0 && (
        <circle cx={pose.head[0]} cy={pose.head[1]} r={demo.headR ?? 17} fill="none" stroke={TEAL} strokeWidth={5} />
      )}
    </>
  );
}

// ---- eyes --------------------------------------------------------------
function Eye({ x, y, look, open = 1, scale = 1 }: { x: number; y: number; look: Pt; open?: number; scale?: number }) {
  const w = 62 * scale;
  const h = 34 * scale * open;
  return (
    <>
      <path d={`M ${x - w} ${y} Q ${x} ${y - h * 2} ${x + w} ${y} Q ${x} ${y + h * 2} ${x - w} ${y} Z`}
        fill="none" stroke={TEAL} strokeWidth={5} strokeLinejoin="round" />
      {open > 0.25 && (
        <circle cx={x + look[0] * 26 * scale} cy={y + look[1] * 14 * scale * open} r={15 * scale * Math.min(1, open + 0.1)} fill={TEAL} />
      )}
    </>
  );
}

function Scene202020({ t }: { t: number }) {
  const out = ease(Math.min(1, ((t % 8) / 2)));
  return (
    <>
      <line x1="70" y1="120" x2="222" y2="120" stroke={DIM} strokeWidth={3} strokeDasharray="4 8" />
      <circle cx="222" cy="120" r={4 + 2 * Math.sin(t * 2)} fill={AMBER} />
      <Eye x={70} y={120} look={[out, 0]} scale={0.8} />
    </>
  );
}

function SceneFigure8({ t }: { t: number }) {
  const a = t * 0.9;
  const [lx, ly]: Pt = [Math.sin(a), Math.sin(a * 2)];
  const curve = Array.from({ length: 80 }, (_, i) => {
    const u = (i / 79) * Math.PI * 2;
    return [120 + 92 * Math.sin(u), 66 + 38 * Math.sin(u * 2)] as Pt;
  });
  return (
    <>
      <polyline points={pts(curve)} fill="none" stroke={DIM} strokeWidth={3} />
      <circle cx={120 + 92 * lx} cy={66 + 38 * ly} r={7} fill={AMBER} />
      <Eye x={120} y={172} look={[lx, ly]} scale={0.85} />
    </>
  );
}

function SceneBlink({ t }: { t: number }) {
  const p = t % 2.4;
  const open = p < 0.5 ? 1 - Math.sin((p / 0.5) * Math.PI) : 1;
  return <Eye x={120} y={120} look={[0, 0]} open={Math.max(0.04, open)} scale={1.3} />;
}

function ScenePalming({ t }: { t: number }) {
  const glow = 0.25 + 0.15 * Math.sin(t * 0.9);
  return (
    <>
      <circle cx="120" cy="120" r="92" fill={AMBER} opacity={glow * 0.35} />
      <path d="M 66 124 Q 120 150 174 124" fill="none" stroke={TEAL} strokeWidth={5} strokeLinecap="round" />
      <path d="M 40 136 Q 44 62 120 60 Q 196 62 200 136" fill="none" stroke={AMBER} strokeWidth={5} strokeLinecap="round" />
      <path d="M 40 136 Q 60 176 92 182" fill="none" stroke={AMBER} strokeWidth={5} strokeLinecap="round" />
      <path d="M 200 136 Q 180 176 148 182" fill="none" stroke={AMBER} strokeWidth={5} strokeLinecap="round" />
    </>
  );
}

function SceneCandle({ t }: { t: number }) {
  const f = Math.sin(t * 7) * 0.5 + Math.sin(t * 11.3) * 0.3 + Math.sin(t * 3.1) * 0.2;
  const tip = 56 + f * 6;
  const sway = Math.sin(t * 2.3) * 3 + f * 2;
  return (
    <>
      <circle cx="120" cy="92" r={58 + f * 4} fill={AMBER} opacity={0.08} />
      <path d={`M ${120 + sway} ${tip} C ${146} 92 ${140} 124 120 126 C 100 124 94 92 ${120 + sway} ${tip} Z`} fill={AMBER} opacity={0.92} />
      <path d={`M ${120 + sway / 2} 92 C 130 106 128 122 120 124 C 112 122 110 106 ${120 + sway / 2} 92 Z`} fill="#fff4d6" />
      <line x1="120" y1="124" x2="120" y2="140" stroke={DIM} strokeWidth={3} />
      <rect x="98" y="140" width="44" height="84" rx="4" fill="none" stroke={TEAL} strokeWidth={5} />
    </>
  );
}

function SceneAmbient({ t }: { t: number }) {
  return (
    <>
      {[0, 1, 2].map((i) => {
        const k = ((t / 14 + i / 3) % 1);
        return <circle key={i} cx="120" cy="120" r={22 + k * 92} fill="none" stroke={TEAL}
          strokeWidth={3} opacity={Math.sin(k * Math.PI) * 0.75} />;
      })}
      <circle cx="120" cy="120" r={14 + 3 * Math.sin(t * 0.55)} fill={AMBER} opacity={0.85} />
    </>
  );
}

const SCENES: Record<string, (p: { t: number }) => JSX.Element> = {
  eye_202020: Scene202020,
  eye_figure8: SceneFigure8,
  eye_blink: SceneBlink,
  eye_palming: ScenePalming,
  candle: SceneCandle,
  ambient: SceneAmbient,
};

export const DEMO_NAMES = [...Object.keys(SCENES), ...Object.keys(DEMOS)];

export default function DemoFigure({ name }: { name: string }) {
  const t = useClock();
  const Scene = SCENES[name];
  const demo = DEMOS[name];
  return (
    <svg viewBox="0 0 240 240" className="w-full h-full" role="img" aria-label={`${name} demonstration`}>
      {Scene ? <Scene t={t} /> : demo ? <Figure demo={demo} t={t} /> : <SceneAmbient t={t} />}
    </svg>
  );
}
