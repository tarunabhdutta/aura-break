import { useState } from "react";
import { api } from "../lib/ipc";

// 5-minute, 7-card onboarding. Card 3 captures physical limitations —
// flagging "lower back / slip disc" prunes loaded-flexion poses.
const CARDS = [
  "welcome", "day", "body", "goals", "style", "sensing", "cycle",
] as const;

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const [limitations, setLimitations] = useState<string[]>([]);
  const [intensity, setIntensity] = useState("firm");
  const card = CARDS[step];

  function toggle(region: string) {
    setLimitations((l) =>
      l.includes(region) ? l.filter((x) => x !== region) : [...l, region]
    );
  }

  async function finish() {
    await api.updateSetting("intensity", intensity);
    await api.updateSetting("limitations", JSON.stringify(limitations));
    await api.updateSetting("onboarded", "true");
    window.location.hash = "#/dashboard";
  }

  return (
    <div className="h-full bg-hud-bg text-hud-text flex items-center justify-center p-10">
      <div className="w-[560px] rounded-2xl bg-hud-panel border border-hud-edge p-8">
        <div className="text-hud-dim text-xs">Step {step + 1} of {CARDS.length}</div>

        {card === "welcome" && (
          <Section title="Welcome to AURA BREAK">
            <p>A quiet coach for long creative days. 100% offline — nothing you
              do here ever leaves this machine. No account, no cloud, no internet.</p>
          </Section>
        )}

        {card === "day" && (
          <Section title="Your day">
            <p className="text-hud-dim">Work hours, meal times, and your daily
              yoga class are set up as editable anchors on the next screens and
              in Settings. You can move them — but the app keeps them in your day.</p>
          </Section>
        )}

        {card === "body" && (
          <Section title="Your body">
            <p className="text-hud-dim mb-3">Anything we should protect? This
              prunes poses that aren't safe for you.</p>
            {["lumbar", "knee", "wrist", "neck"].map((r) => (
              <label key={r} className="flex items-center gap-2 py-1 capitalize">
                <input type="checkbox" checked={limitations.includes(r)}
                  onChange={() => toggle(r)} />
                {r === "lumbar" ? "Lower back / slip disc" : r}
              </label>
            ))}
            {limitations.includes("lumbar") && (
              <p className="mt-2 text-amber-300/80 text-sm">
                Lumbar-safe mode: loaded forward folds are replaced with a
                standing back-extension as your 90-minute decompression move.
              </p>
            )}
          </Section>
        )}

        {card === "goals" && (
          <Section title="What matters most?">
            <p className="text-hud-dim">Eyes · Back · Stress · Sleep — breaks rotate
              through all of them, and eye and lower-back breaks always come first.</p>
          </Section>
        )}

        {card === "style" && (
          <Section title="Coaching style">
            {["gentle", "firm", "drill-sergeant"].map((i) => (
              <label key={i} className="flex items-center gap-2 py-1 capitalize">
                <input type="radio" name="intensity" checked={intensity === i}
                  onChange={() => setIntensity(i)} />
                {i}
              </label>
            ))}
          </Section>
        )}

        {card === "sensing" && (
          <Section title="How AURA BREAK senses fatigue">
            <p className="text-hud-dim">AURA BREAK reads keystroke and mouse
              <b> timing and counts only — never what you type.</b> It never
              uses a camera. You can turn this sensing off in Settings.</p>
          </Section>
        )}

        {card === "cycle" && (
          <Section title="You're set">
            <p className="text-hud-dim">A break comes after 52 minutes of focus,
              with a short eye break every 20. A calm voice talks you through each
              one. You can change the cycle, voice and background in Settings.</p>
          </Section>
        )}

        <div className="mt-8 flex justify-between">
          <button disabled={step === 0} onClick={() => setStep((s) => s - 1)}
            className="px-4 py-2 rounded border border-hud-edge disabled:opacity-30">Back</button>
          {step < CARDS.length - 1 ? (
            <button onClick={() => setStep((s) => s + 1)}
              className="px-4 py-2 rounded bg-hud-teal text-hud-bg">Next</button>
          ) : (
            <button onClick={finish}
              className="px-4 py-2 rounded bg-hud-teal text-hud-bg">Finish</button>
          )}
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-3">
      <h2 className="text-xl text-hud-teal mb-3">{title}</h2>
      <div className="leading-relaxed">{children}</div>
    </div>
  );
}
