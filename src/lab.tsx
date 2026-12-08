// Development only (body-lab.html): every movement drill at a chosen moment, to check poses.
// ?t=12 freezes all drills at 12 s; ?d=move_twist&t=5,20,40 shows one drill at several times.
import { createRoot } from "react-dom/client";
import "./styles.css";
import { useCanvas } from "./world/canvas";
import { DRILLS } from "./components/body/drills";
import { renderDrill } from "./components/body/player";
import BodyGuide from "./components/BodyGuide";
import DemoFigure from "./components/DemoFigure";

function Frozen({ name, t }: { name: string; t: number }) {
  const ref = useCanvas((ctx, _c, w, h) => { renderDrill(ctx, DRILLS[name], t, w, h, true); }, { paused: true });
  return <canvas ref={ref} className="w-full h-full" />;
}

const q = new URLSearchParams(location.search);
const one = q.get("d");
const times = (q.get("t") ?? "").split(",").filter(Boolean).map(Number);

function Lab() {
  // ?eye=eye_figure8&t=5,20,33 shows an eye scene at those seconds of its session
  const eye = q.get("eye");
  if (eye) return (
    <div className="grid grid-cols-4 gap-2 p-2">
      {times.map((tt, i) => (
        <div key={i} className="rounded bg-[#2c3f3a]">
          <div className="aspect-square"><DemoFigure name={eye} paused at={tt} /></div>
          <div className="text-center text-xs text-white/70">{eye} @ {tt}s</div>
        </div>
      ))}
    </div>
  );
  if (q.get("live") && one) return <div className="p-6"><BodyGuide name={one} at={times[0] ?? 0} /></div>;
  const cells = one
    ? times.map((t) => ({ name: one, t }))
    : Object.keys(DRILLS).map((name) => ({ name, t: times[0] ?? DRILLS[name].thumb }));
  return (
    <div className="grid grid-cols-4 gap-2 p-2">
      {cells.map((c, i) => (
        <div key={i} className="rounded bg-[#2c3f3a]">
          <div className="aspect-square"><Frozen name={c.name} t={c.t} /></div>
          <div className="text-center text-xs text-white/70">{c.name} @ {c.t}s</div>
        </div>
      ))}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Lab />);
