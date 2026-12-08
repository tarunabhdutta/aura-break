import type { Protocol } from "./ipc";
import timing from "./vo_timing.json";
import { breathCycle } from "../components/BreathingPacer";

// How long the spoken guide for a session runs, in seconds.
export const voSecs = (p: Protocol) =>
  (timing as Record<string, number>)[p.vo_asset.replace(/^vo\//, "").replace(/\.ogg$/, "")] ?? 0;

// Breath: the spoken introduction, then whole rounds, each phase voiced, filling the session.
export function breathRounds(p: Protocol, voiceOn = true) {
  const intro = voiceOn ? Math.ceil(voSecs(p)) : 0;
  return Math.max(2, Math.round((p.duration_s - intro) / breathCycle(p.id)));
}

// Soft breath words used to be laid into the long quiet holds of the spoken guides. Since 1.5.1 the guide
// itself speaks through every session (scripts/vo_cues.py, built into assets/vo/*.ogg), so nothing is
// added here any more. The table stays, empty, so a session can still be given extra timed cues.
type Cue = [at: number, word: string, secs: number];
export const VOICE_FILL: Record<string, Cue[]> = {};

// The session lasts exactly as long as its guide, so the voice and the picture end together.
// Breath: introduction + whole rounds + a breath of rest. Everything else: the voice + a short close.
export function sessionSecs(p: Protocol, voiceOn = true) {
  const vo = Math.ceil(voSecs(p));
  if (p.category === "Breath") {
    const intro = voiceOn ? vo : 0;
    return intro + Math.ceil(breathRounds(p, voiceOn) * breathCycle(p.id)) + 2;
  }
  return vo > 0 ? vo + 3 : p.duration_s;
}
