import DemoFigure, { DEMO_NAMES } from "../components/DemoFigure";

// Development only (#/demo-sheet): every demo loop on one page, to check the drawing.
export default function DemoSheet() {
  return (
    <div className="h-full overflow-y-auto bg-hud-bg text-hud-dim p-4 grid grid-cols-5 gap-3">
      {DEMO_NAMES.map((n) => (
        <div key={n} className="rounded bg-hud-panel border border-hud-edge p-2">
          <DemoFigure name={n} />
          <div className="text-xs text-center">{n}</div>
        </div>
      ))}
    </div>
  );
}
