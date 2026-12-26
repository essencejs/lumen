import { AnimatePresence, motion } from "motion/react";
import { Check, CircleAlert } from "lucide-react";

const hidden = { opacity: 0, filter: "blur(12px)", y: 8, scale: 0.96 };
const shown = { opacity: 1, filter: "blur(0px)", y: 0, scale: 1 };

export default function SaveNotice({ notice }) {
  const failed = notice?.status === "error";
  return (
    <div role="status" className="pointer-events-none fixed bottom-4 right-4 z-[60]">
      <AnimatePresence mode="popLayout">
        {notice && (
          <motion.div key={notice.status} initial={hidden} animate={shown} exit={hidden}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center gap-2 rounded-full py-2 pl-3 pr-3.5 text-xs text-neutral-200 shadow-lg shadow-black/40 ring-1 ring-white/10"
            style={{
              background: "color-mix(in srgb, var(--color-panel, #171717) 70%, transparent)",
              backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)",
            }}>
            {failed ? <CircleAlert size={13} className="text-red-400" /> : <Check size={13} />}
            {failed ? "Couldn't save" : "Saved"}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}