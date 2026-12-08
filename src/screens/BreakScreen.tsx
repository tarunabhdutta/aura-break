import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { api, type Protocol } from "../lib/ipc";
import { breathRounds, sessionSecs, voSecs, VOICE_FILL } from "../lib/session";
import { breathKindOf, breathSfx, sfx } from "../lib/sfx";
import BreathingPacer from "../components/BreathingPacer";
import DemoFigure from "../components/DemoFigure";
import BodyGuide, { hasBodyGuide } from "../components/BodyGuide";
import Scene from "../world/Scene";
import AuraWisp from "../world/AuraWisp";
import { GhostButton, GlowButton, LanternRise, Page } from "../world/ui";
import { realmOf } from "../world/plates";
import { levelOf } from "../world/journey";

// Leave the session: Rust closes a real break window; the main window just navigates.
function leave() {
  if (getCurrentWindow().label === "main") window.location.hash = "#/dashboard";
}

// Tier-3 full-screen guided break: you go to the place, and the guide shows you what to do.
export default function BreakScreen({ query }: { query: URLSearchParams }) {
  const protocolId = query.get("p") ?? "eye.202020";
  const breakId = Number(query.get("b") ?? -1);
  const [protocol, setProtocol] = useState<Protocol | null>(null);
  const [total, setTotal] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [done, setDone] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [lanterns, setLanterns] = useState(0);
  const audioStarted = useRef(false);

  useEffect(() => {
    const cues: ReturnType<typeof setTimeout>[] = [];
    Promise.all([api.getContentPack(), api.getSettings()]).then(([pack, settings]) => {
      const p = pack.find((x) => x.id === protocolId) ?? pack[0];
      setProtocol(p);
      const voice = settings.voice_on !== "off";
      setVoiceOn(voice);
      setTotal(sessionSecs(p, voice));
      setRemaining(sessionSecs(p, voice));
      if (!audioStarted.current) {
        audioStarted.current = true;
        api.startSessionAudio(p.id);
        // Quiet holds in the spoken guide carry soft breath words, timed from the voice's start.
        // Each cue also carries its rising or falling breath sound, sized to that breath.
        sfx("session_start");
        for (const [at, word, secs] of VOICE_FILL[p.id] ?? []) {
          cues.push(setTimeout(() => {
            breathSfx(breathKindOf(word)!, secs);
            if (voice) api.playWord(word);
          }, at * 1000));
        }
      }
    });
    api.getJourney().then((j) => setLanterns(j.total)).catch(() => {});
    return () => { cues.forEach(clearTimeout); api.stopSessionAudio(); };
  }, [protocolId]);

  useEffect(() => {
    if (remaining <= 0) return;
    const t = setInterval(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => clearInterval(t);
  }, [remaining > 0]);

  useEffect(() => {
    if (protocol && total > 0 && remaining === 0 && !done) {
      setDone(true);
      api.finishSessionAudio();
      // The lantern rises with a run of bells; a new level gets the full bloom.
      setTimeout(() => sfx(levelOf(lanterns + 1).number > levelOf(lanterns).number ? "level_up" : "lantern"), 700);
    }
  }, [remaining, protocol, done, total]);

  const isBreath = protocol?.category === "Breath";
  const elapsed = total - remaining;
  const pct = total ? (elapsed / total) * 100 : 0;

  async function finish(helpful?: number) {
    await api.completeBreak(breakId, elapsed, helpful);
    leave();
  }
  async function skip() {
    await api.skipBreak(breakId, "not_now");
    leave();
  }

  const clock = useMemo(
    () => `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`,
    [remaining]
  );

  if (!protocol) return <div className="h-full bg-hud-bg" />;

  const realm = realmOf(protocol.category);
  const newTotal = lanterns + 1;
  const levelUp = levelOf(newTotal).number > levelOf(lanterns).number;

  return (
    <Page>
      <Scene plate={realm.plate} pull={protocol.id === "eye.202020"} shade="deep">
        <div className="relative h-full w-full flex flex-col items-center px-4 sm:px-10 pt-[max(env(safe-area-inset-top),20px)] sm:pt-7 pb-[max(env(safe-area-inset-bottom),20px)] sm:pb-6">
          <motion.div className="text-center" initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9 }}>
            <div className="text-xs uppercase tracking-[0.35em] text-amber-200/90">{realm.place}</div>
            <h1 className="mt-1 font-display text-3xl sm:text-4xl tracking-wide text-white drop-shadow-lg">{protocol.name}</h1>
            {!done && <p className="mx-auto mt-2 max-w-2xl text-sm leading-snug text-white/80 drop-shadow">{protocol.mechanism}</p>}
          </motion.div>

          <div className="flex-1 min-h-0 w-full flex items-center justify-center">
            <AnimatePresence mode="wait">
              {!done ? (
                <motion.div key="guide" className="flex items-center justify-center"
                  initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.03 }} transition={{ duration: 0.8 }}>
                  {isBreath ? (
                    <BreathingPacer
                      protocolId={protocol.id}
                      waitSecs={voiceOn ? Math.ceil(voSecs(protocol)) : 0}
                      rounds={breathRounds(protocol, voiceOn)}
                      onWord={(w) => api.playWord(w)}
                    />
                  ) : hasBodyGuide(protocol.demo_asset) ? (
                    <BodyGuide name={protocol.demo_asset} />
                  ) : (
                    <div className="w-[min(50vh,88vw,500px)] h-[min(50vh,88vw,500px)]">
                      <DemoFigure name={protocol.demo_asset} />
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div key="done" className="absolute inset-0"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }}>
                  <LanternRise caption={levelUp ? `You are now ${levelOf(newTotal).name}` : `Lantern ${newTotal} is lit in your valley`} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="relative w-full max-w-xl">
            <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
              <motion.div className="h-full rounded-full bg-gradient-to-r from-hud-teal to-amber-300"
                animate={{ width: `${pct}%` }} transition={{ ease: "linear", duration: 1 }}
                style={{ boxShadow: "0 0 12px #4fd1c5" }} />
            </div>
            <div className="mt-1.5 text-center text-sm tabular-nums text-white/80">{clock}</div>
          </div>

          {protocol.contraindication && (
            <p className="mt-2 rounded-full bg-black/40 px-3 py-1 text-xs text-amber-200/90">⚠ {protocol.contraindication}</p>
          )}

          <div className="relative mt-2 flex items-center justify-center">
            {!done ? (
              <GhostButton data-sfx="skip" onClick={skip}>Skip</GhostButton>
            ) : (
              <motion.div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.7 }}>
                <AuraWisp size={92} mood="happy" />
                <div className="flex flex-col items-center gap-2">
                  <p className="font-display text-xl text-white">Did that help?</p>
                  <div className="flex gap-2.5">
                    <GlowButton data-sfx="yes" onClick={() => finish(1)}>Yes</GlowButton>
                    <GhostButton onClick={() => finish(0)}>A little</GhostButton>
                    <GhostButton onClick={() => finish(-1)}>Not really</GhostButton>
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </Scene>
    </Page>
  );
}
