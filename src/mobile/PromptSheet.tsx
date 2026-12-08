// A break is due. Where the PC floats a small card over the desktop, the phone slides one up from the bottom.
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "../lib/ipc";
import AuraWisp from "../world/AuraWisp";
import { find } from "./engine";
import { currentPrompt, listen, type Prompt } from "./backend";

export default function PromptSheet() {
  const [prompt, setPrompt] = useState<Prompt | null>(currentPrompt());
  const [noSnooze, setNoSnooze] = useState(false);
  useEffect(() => listen("mobile://prompt", (p) => { setPrompt(p as Prompt | null); setNoSnooze(false); }), []);
  const p = prompt ? find(prompt.protocolId) : null;

  return (
    <AnimatePresence>
      {prompt && p && (
        <motion.div key={prompt.breakId} className="fixed inset-x-0 bottom-0 z-50 px-3 pb-[max(env(safe-area-inset-bottom),12px)]"
          initial={{ y: 220, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 220, opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>
          <div className="glass hud-card flex items-center gap-1 pl-1 pr-3 py-2">
            <AuraWisp size={78} mood="speak" />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <span className="font-display text-[17px] leading-tight text-white">{p.name}</span>
                <button data-sfx="skip" onClick={() => api.skipBreak(prompt.breakId, "not_now")} aria-label="Skip this break"
                  className="px-1 text-white/60">✕</button>
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-white/75 line-clamp-2">{p.mechanism}</p>
              <div className="mt-2 flex gap-2">
                <button onClick={() => api.startBreakNow(prompt.breakType, p.id, prompt.breakId)} className="btn-glow flex-1 !py-1.5 !px-2 text-sm">Start now</button>
                <button disabled={noSnooze}
                  onClick={async () => { const r = await api.snoozeBreak(prompt.breakId, 5); if (!r.ok) setNoSnooze(true); }}
                  className="btn-ghost flex-1 !py-1.5 !px-2 text-sm disabled:opacity-40">{noSnooze ? "No snoozes left" : "Snooze 5 min"}</button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
