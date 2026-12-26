import { useEffect, useRef } from "react";
import { motion } from "motion/react";

const items = ["cut", "copy", "paste", "duplicate", null, "front", "back", null, "svg", "png", "delete"];

export default function ContextMenu({ at, commands, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const away = (e) => !ref.current.contains(e.target) && onClose();
    const esc = (e) => e.key === "Escape" && onClose();
    const events = [["pointerdown", away], ["wheel", away], ["keydown", esc], ["blur", onClose]];
    events.forEach(([n, f]) => window.addEventListener(n, f, true));
    return () => events.forEach(([n, f]) => window.removeEventListener(n, f, true));
  }, [onClose]);

  return (
    <motion.div ref={ref} role="menu"
      initial={{ opacity: 0, scale: 0.9, filter: "blur(6px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
      exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.16 }}
      style={{ left: Math.min(at.x, window.innerWidth - 250), top: Math.max(8, Math.min(at.y, window.innerHeight - 390)) }}
      className="fixed z-40 w-60 origin-top-left select-none rounded-xl bg-panel p-1 text-sm text-neutral-200 shadow-2xl shadow-black/60 ring-1 ring-white/10">
      {items.map((id, i) => id === null ? <hr key={i} className="my-1 border-white/10" /> : (
        <button key={id} role="menuitem" disabled={commands[id].disabled}
          onClick={() => { commands[id].run(); onClose(); }}
          className="flex h-8 w-full items-center justify-between rounded-lg px-3 hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent">
          {commands[id].label}<span className="text-xs text-neutral-500">{commands[id].keys}</span>
        </button>
      ))}
    </motion.div>
  );
}