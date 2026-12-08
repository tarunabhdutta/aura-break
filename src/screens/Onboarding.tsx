import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { api } from "../lib/ipc";
import Scene from "../world/Scene";
import AuraWisp, { type Mood } from "../world/AuraWisp";
import { Glass, GhostButton, GlowButton, LanternIcon, Page } from "../world/ui";
import { REALMS, type PlateName } from "../world/plates";
import { MOBILE } from "../mobile/flag";

// 5-minute, 7-card onboarding: a walk through the valley with Aura. Card 3 captures physical
// limitations — flagging "lower back / slip disc" prunes loaded-flexion poses.
const CARDS: { id: string; plate: PlateName; mood: Mood }[] = [
  { id: "welcome", plate: "valley", mood: "happy" },
  { id: "day", plate: "ridge", mood: "speak" },
  { id: "body", plate: "terrace", mood: "calm" },
  { id: "goals", plate: "valleyDusk", mood: "speak" },
  { id: "style", plate: "sanctum", mood: "calm" },
  { id: "sensing", plate: "study", mood: "speak" },
  { id: "cycle", plate: "lake", mood: "happy" },
];

const STYLES: { id: string; line: string; tone: string; mood: Mood }[] = [
  { id: "gentle", line: "Asks softly and lets you choose.", tone: "#7fd8f0", mood: "calm" },
  { id: "firm", line: "Holds you to your breaks, kindly.", tone: "#4fd1c5", mood: "speak" },
  { id: "drill-sergeant", line: "Keeps at you until you stop.", tone: "#f0b54f", mood: "tired" },
];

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
    if (MOBILE) await (await import("../mobile/notify")).askPermission();
    await api.updateSetting("onboarded", "true");
    window.location.hash = "#/dashboard";
  }

  return (
    <Page>
      <Scene plate={card.plate}>
        <div className="h-full overflow-y-auto flex flex-col items-center justify-center p-3 sm:p-8">
          <Glass className="relative w-[640px] max-w-full p-4 sm:p-7">
            <div className="flex items-center gap-1.5" aria-label={`Step ${step + 1} of ${CARDS.length}`}>
              {CARDS.map((_, i) => <LanternIcon key={i} size={11} lit={i <= step} />)}
              <span className="ml-2 text-xs text-white/60">Step {step + 1} of {CARDS.length}</span>
            </div>

            <AnimatePresence mode="wait">
              <motion.div key={card.id} className="flex gap-3 min-h-[250px]"
                initial={{ opacity: 0, x: 26 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -26 }}
                transition={{ duration: 0.38, ease: "easeOut" }}>
                {card.id !== "style" && <AuraWisp size={110} mood={card.mood} className="-ml-3 mt-2 hidden sm:block" />}
                <div className="flex-1 min-w-0">
                  {card.id === "welcome" && (
                    <Section title="Welcome to AURA BREAK">
                      <p>A quiet coach for long creative days. 100% offline — nothing you
                        do here ever leaves this {MOBILE ? "phone" : "machine"}. No account, no cloud, no internet.</p>
                      <p className="mt-2 text-white/70">I am Aura. I live in this valley, and I will bring you here when it is time to rest.</p>
                    </Section>
                  )}

                  {card.id === "day" && (
                    <Section title="Your day">
                      <p className="text-white/80">{MOBILE
                        ? "Your reminder hours and your meal times are set in Settings. Breaks only come during those hours, and you can move any of them."
                        : "Work hours, meal times, and your daily yoga class are set up as editable anchors on the next screens and in Settings. You can move them — but the app keeps them in your day."}</p>
                    </Section>
                  )}

                  {card.id === "body" && (
                    <Section title="Your body">
                      <p className="text-white/80 mb-3">Anything we should protect? This
                        prunes poses that aren't safe for you.</p>
                      <div className="flex gap-4">
                        <BodyMap picked={limitations} onPick={toggle} />
                        <div className="flex-1">
                          {["lumbar", "knee", "wrist", "neck"].map((r) => (
                            <label key={r} className={`pick-row capitalize ${limitations.includes(r) ? "is-picked" : ""}`}>
                              <input type="checkbox" className="sr-only" checked={limitations.includes(r)}
                                onChange={() => toggle(r)} />
                              <span className="pick-dot" />
                              {r === "lumbar" ? "Lower back / slip disc" : r}
                            </label>
                          ))}
                        </div>
                      </div>
                      {limitations.includes("lumbar") && (
                        <p className="mt-2 text-amber-200/90 text-sm">
                          Lumbar-safe mode: loaded forward folds are replaced with a
                          standing back-extension as your 90-minute decompression move.
                        </p>
                      )}
                    </Section>
                  )}

                  {card.id === "goals" && (
                    <Section title="What matters most?">
                      <p className="text-white/80">Eyes · Back · Stress · Sleep — breaks rotate
                        through all of them, and eye and lower-back breaks always come first.</p>
                      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                        {REALMS.map((r) => (
                          <li key={r.category}>
                            <span className="font-display text-base text-white">{r.place}</span>
                            <span className="block text-xs text-white/70">{r.title}</span>
                          </li>
                        ))}
                      </ul>
                    </Section>
                  )}

                  {card.id === "style" && (
                    <Section title="Coaching style">
                      <div className="grid grid-cols-3 gap-2.5">
                        {STYLES.map((s) => (
                          <label key={s.id} className={`style-card capitalize ${intensity === s.id ? "is-picked" : ""}`}>
                            <input type="radio" name="intensity" className="sr-only" checked={intensity === s.id}
                              onChange={() => setIntensity(s.id)} />
                            <AuraWisp size={92} tone={s.tone} mood={intensity === s.id ? "happy" : s.mood} />
                            <span className="font-display text-base text-white">{s.id}</span>
                            <span className="mt-0.5 block text-center text-[11px] normal-case leading-snug text-white/70">{s.line}</span>
                          </label>
                        ))}
                      </div>
                    </Section>
                  )}

                  {card.id === "sensing" && (
                    <Section title={MOBILE ? "How reminders work" : "How AURA BREAK senses fatigue"}>
                      {MOBILE ? (
                        <p className="text-white/80">AURA BREAK counts the minutes and reminds you when a break is due, even
                          when the app is closed. <b className="text-white">It never reads what you type, and it never uses
                          the camera or the microphone.</b> You can turn reminders off in Settings.</p>
                      ) : (<>
                        <p className="text-white/80">AURA BREAK reads keystroke and mouse
                          <b className="text-white"> timing and counts only — never what you type.</b> It never
                          uses a camera. You can turn this sensing off in Settings.</p>
                        <Rhythm />
                      </>)}
                    </Section>
                  )}

                  {card.id === "cycle" && (
                    <Section title="You're set">
                      <p className="text-white/80">{MOBILE
                        ? "A reminder comes every 52 minutes during your day. A calm voice talks you through each break. You can change the cycle, voice and background in Settings."
                        : "A break comes after 52 minutes of focus, with a short eye break every 20. A calm voice talks you through each one. You can change the cycle, voice and background in Settings."}</p>
                    </Section>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="mt-4 flex justify-between">
              <GhostButton disabled={step === 0} onClick={() => setStep((s) => s - 1)} className="disabled:opacity-30">Back</GhostButton>
              {step < CARDS.length - 1 ? (
                <GlowButton onClick={() => setStep((s) => s + 1)}>Next</GlowButton>
              ) : (
                <GlowButton onClick={finish}>Finish</GlowButton>
              )}
            </div>
          </Glass>
        </div>
      </Scene>
    </Page>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-3">
      <h2 className="font-display text-2xl sm:text-3xl text-white mb-3">{title}</h2>
      <div className="leading-relaxed text-white/90">{children}</div>
    </div>
  );
}

// A body of light. Touch the part that needs care.
function BodyMap({ picked, onPick }: { picked: string[]; onPick: (r: string) => void }) {
  const zones: { id: string; x: number; y: number; r: number }[] = [
    { id: "neck", x: 40, y: 27, r: 8 },
    { id: "lumbar", x: 40, y: 64, r: 11 },
    { id: "wrist", x: 12, y: 78, r: 7 },
    { id: "wrist", x: 68, y: 78, r: 7 },
    { id: "knee", x: 31, y: 112, r: 7 },
    { id: "knee", x: 49, y: 112, r: 7 },
  ];
  return (
    <svg viewBox="0 0 80 150" width="86" height="161" className="shrink-0" role="group" aria-label="Body">
      <g fill="none" stroke="#bff6ee" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"
        style={{ filter: "drop-shadow(0 0 6px #4fd1c5)" }}>
        <path d="M40 26V72" />
        <path d="M18 36Q40 28 62 36" />
        <path d="M18 36L13 58L12 78" />
        <path d="M62 36L67 58L68 78" />
        <path d="M40 72L31 112L30 142" />
        <path d="M40 72L49 112L50 142" />
      </g>
      <circle cx="40" cy="13" r="10" fill="#effffc" style={{ filter: "drop-shadow(0 0 7px #4fd1c5)" }} />
      {zones.map((z, i) => {
        const on = picked.includes(z.id);
        return (
          <circle key={i} data-sfx="ui_tap" cx={z.x} cy={z.y} r={z.r} onClick={() => onPick(z.id)}
            className="cursor-pointer transition-all"
            fill={on ? "rgba(240,181,79,.85)" : "rgba(240,181,79,.14)"}
            stroke={on ? "#ffe2a8" : "rgba(255,255,255,.45)"} strokeWidth="1"
            style={on ? { filter: "drop-shadow(0 0 7px #f0b54f)" } : undefined} />
        );
      })}
    </svg>
  );
}

// Timing and counts: dots with no letters in them.
function Rhythm() {
  return (
    <div className="mt-4 flex items-end gap-1.5 h-10" aria-hidden>
      {Array.from({ length: 26 }).map((_, i) => (
        <motion.span key={i} className="w-1.5 rounded-full bg-hud-teal"
          animate={{ height: [6, 8 + ((i * 7) % 26), 6], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1.6 + (i % 5) * 0.2, repeat: Infinity, delay: i * 0.06, ease: "easeInOut" }}
          style={{ boxShadow: "0 0 6px #4fd1c5" }} />
      ))}
    </div>
  );
}
