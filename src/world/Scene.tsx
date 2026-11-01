import { useEffect, type ReactNode } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import Particles from "./Particles";
import { AMBIENCE, FLAMES, PLATES, type PlateName } from "./plates";
import { isCalm } from "./canvas";

// A place in the valley: the photograph, its moving air, its flames, and a slight lean
// toward the pointer. `overlay` is laid out in percent of the image, so a hotspot stays
// on the thing it marks at any window size.
export default function Scene({
  plate, overlay, lanternCount, pull, shade = "soft", children,
}: {
  plate: PlateName;
  overlay?: ReactNode;
  lanternCount?: number;
  pull?: boolean;
  shade?: "soft" | "deep" | "none";
  children?: ReactNode;
}) {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 30, damping: 18 });
  const y = useSpring(my, { stiffness: 30, damping: 18 });

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (isCalm()) return;
      mx.set((0.5 - e.clientX / window.innerWidth) * 18);
      my.set((0.5 - e.clientY / window.innerHeight) * 10);
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, [mx, my]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-hud-bg text-hud-text">
      <AnimatePresence initial={false}>
        <motion.div key={plate} className="absolute inset-0"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 1.6, ease: "easeInOut" }}>
          <motion.div className="plate-box" style={{ x, y }}>
            <div className={`absolute inset-0 ${pull ? "pull-peak" : "ken-burns"}`}>
              <img src={PLATES[plate]} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
              {FLAMES[plate]?.map(([fx, fy, r], i) => (
                <span key={i} className="flame-glow"
                  style={{ left: `${fx}%`, top: `${fy}%`, width: `${r}%`, animationDelay: `${i * -0.37}s` }} />
              ))}
            </div>
            <Particles kinds={AMBIENCE[plate]} lanternCount={lanternCount} />
            {overlay && <div className="absolute inset-0">{overlay}</div>}
          </motion.div>
        </motion.div>
      </AnimatePresence>
      {shade !== "none" && <div className={`absolute inset-0 pointer-events-none shade-${shade}`} />}
      <div className="absolute inset-0">{children}</div>
    </div>
  );
}
