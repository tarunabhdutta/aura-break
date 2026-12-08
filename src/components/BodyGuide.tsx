import { useRef, useState } from "react";
import { useCanvas } from "../world/canvas";
import { DRILLS } from "./body/drills";
import { renderDrill, type Status } from "./body/player";
import { sfx } from "../lib/sfx";

export const BODY_DRILLS = Object.keys(DRILLS);
export const hasBodyGuide = (name: string) => name in DRILLS;

// The 3D movement guide. `at` shifts the clock (seconds into the session); a paused guide
// shows the drill's most telling pose.
export function BodyCanvas({ name, paused = false, at = 0, onStatus }: {
  name: string; paused?: boolean; at?: number; onStatus?: (s: Status) => void;
}) {
  const drill = DRILLS[name];
  const last = useRef("");
  const ref = useCanvas((ctx, clock, w, h) => {
    const t = paused ? drill.thumb : clock + at;
    const s = renderDrill(ctx, drill, t, w, h, paused);
    const key = `${s.step}|${s.cue}|${s.rep}`;
    if (onStatus && key !== last.current) {
      last.current = key;
      onStatus(s);
    }
  }, { paused, fps: 30 });
  return <canvas ref={ref} className="w-full h-full" role="img" aria-label={`${name} demonstration`} />;
}

// The guide with its step card: what to do now, in words, beside the figure doing it.
export default function BodyGuide({ name, at = 0 }: { name: string; at?: number }) {
  const drill = DRILLS[name];
  const [s, setS] = useState<Status>({ step: 0, cue: "", rep: 1, reps: 0 });
  // A soft marimba note marks each new step of the drill.
  const onStatus = (n: Status) => {
    setS((o) => { if (n.step > o.step) sfx("step", 400); return n; });
  };
  const step = drill.steps[s.step];
  return (
    <div className="flex w-full flex-col items-center gap-3 lg:flex-row lg:items-stretch lg:justify-center lg:gap-6">
      <div className="aspect-square w-[min(46vh,88vw,520px)] shrink-0">
        <BodyCanvas name={name} at={at} onStatus={onStatus} />
      </div>
      <div className="w-full max-w-[min(88vw,420px)] rounded-2xl border border-white/15 bg-black/45 p-4 text-left shadow-xl backdrop-blur-sm lg:self-center">
        <div className="flex items-center justify-between gap-3 text-[11px] uppercase tracking-[0.25em] text-amber-200/90">
          <span>Step {s.step + 1} of {drill.steps.length}</span>
          {s.reps > 0 && <span className="tracking-normal normal-case text-white/70">Round {Math.min(s.rep, s.reps)} of {s.reps}</span>}
        </div>
        <h2 className="mt-1 font-display text-2xl text-white">{step.title}</h2>
        <p className="mt-1.5 text-[15px] leading-snug text-white/90">{step.text}</p>
        {s.cue && (
          <div className="mt-3 inline-block rounded-full bg-amber-300/90 px-3 py-1 text-sm font-semibold text-[#2b1a08] shadow">{s.cue}</div>
        )}
        <ol className="mt-3 hidden space-y-0.5 border-t border-white/10 pt-2 text-[13px] text-white/45 sm:block">
          {drill.steps.map((st, i) => (
            <li key={i} className={i === s.step ? "text-amber-100" : i < s.step ? "text-white/60" : ""}>
              {i < s.step ? "✓" : i === s.step ? "▸" : "·"} {st.title}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
