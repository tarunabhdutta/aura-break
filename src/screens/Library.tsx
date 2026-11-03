import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { api, type Protocol } from "../lib/ipc";
import timing from "../lib/vo_timing.json";
import DemoFigure from "../components/DemoFigure";
import Scene from "../world/Scene";
import { BackBar, Page } from "../world/ui";
import { PLATES, REALMS, type Category } from "../world/plates";

function length(p: Protocol) {
  const vo = (timing as Record<string, number>)[p.vo_asset.replace(/^vo\//, "").replace(/\.ogg$/, "")] ?? 0;
  const secs = Math.max(p.duration_s, Math.ceil(vo) + 3);
  return secs < 90 ? `${secs} s` : `${Math.round(secs / 60)} min`;
}

// Every guided session, in the place it belongs to, to start by hand whenever you want one.
export default function Library({ query }: { query: URLSearchParams }) {
  const [pack, setPack] = useState<Protocol[]>([]);
  const [category, setCategory] = useState<Category>((query.get("realm") as Category) ?? "Eye");
  useEffect(() => { api.getContentPack().then(setPack); }, []);
  useEffect(() => {
    const r = query.get("realm") as Category | null;
    if (r) setCategory(r);
  }, [query.get("realm")]);

  const realm = REALMS.find((r) => r.category === category) ?? REALMS[0];

  return (
    <Page>
      <Scene plate={realm.plate} shade="deep">
        <div className="h-full flex flex-col">
          <BackBar title={realm.place} sub={realm.line} />
          <nav className="mt-4 flex gap-2 sm:gap-2.5 px-4 sm:px-8" role="tablist">
            {REALMS.map((r) => (
              <button key={r.category} role="tab" aria-selected={r.category === category}
                onClick={() => setCategory(r.category)}
                className={`realm-tab ${r.category === category ? "is-active" : ""}`}>
                <img src={PLATES[r.plate]} alt="" className="absolute inset-0 h-full w-full object-cover" />
                <span className="absolute inset-0 bg-black/45" />
                <span className="relative font-display text-[13px] sm:text-base text-white">{r.title}</span>
              </button>
            ))}
          </nav>
          <div className="mt-4 flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 pb-8">
            <AnimatePresence mode="wait">
              <motion.div key={category} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
                initial="hide" animate="show" exit={{ opacity: 0, transition: { duration: 0.15 } }}
                variants={{ show: { transition: { staggerChildren: 0.05 } } }}>
                {pack.filter((p) => p.category === category).map((p) => (
                  <SessionCard key={p.id} p={p} onStart={() => api.startBreakNow(category === "Meditation" ? "long" : "short", p.id)} />
                ))}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </Scene>
    </Page>
  );
}

function SessionCard({ p, onStart }: { p: Protocol; onStart: () => void }) {
  const [hover, setHover] = useState(false);
  return (
    <motion.button onClick={onStart} onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}
      className="session-card glass text-left"
      variants={{ hide: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0 } }}
      whileHover={{ y: -4 }} whileTap={{ scale: 0.98 }}>
      <div className="h-[92px] w-[92px] shrink-0">
        {p.category === "Breath"
          ? <Lotus active={hover} />
          : <DemoFigure name={p.demo_asset} paused={!hover} />}
      </div>
      <div className="min-w-0 flex-1 py-1">
        <div className="flex justify-between gap-3">
          <span className="font-display text-[17px] leading-tight text-white">{p.name}</span>
          <span className="whitespace-nowrap text-xs text-white/60">{length(p)}</span>
        </div>
        <p className="mt-1 text-xs leading-snug text-white/70 line-clamp-2">{p.mechanism}</p>
        {p.contraindication && <div className="mt-1 text-[11px] leading-snug text-amber-200/85 line-clamp-2">{p.contraindication}</div>}
      </div>
    </motion.button>
  );
}

function Lotus({ active }: { active: boolean }) {
  const petals = [-58, -36, -14, 14, 36, 58];
  return (
    <svg viewBox="0 0 92 92" className="h-full w-full" aria-hidden style={{ filter: "drop-shadow(0 0 10px rgba(79,209,197,.7))" }}>
      {petals.map((a) => (
        <motion.path key={a} d="M46 72C34 58 36 38 46 24C56 38 58 58 46 72Z"
          fill="#f7bfd2" stroke="rgba(255,255,255,.5)" strokeWidth=".6"
          animate={{ rotate: active ? [a * 0.45, a * 1.1, a * 0.45] : a * 0.8 }}
          transition={active ? { duration: 4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.6 }}
          style={{ transformOrigin: "46px 72px" }} />
      ))}
      <circle cx="46" cy="60" r="5" fill="#ffe7a8" />
    </svg>
  );
}
