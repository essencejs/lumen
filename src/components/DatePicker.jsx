import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parse = (value) => (value ? new Date(`${value}T00:00`) : new Date());
const spring = { type: "spring", visualDuration: 0.35, bounce: 0.2 };
const slide = {
  enter: (dir) => ({ x: dir * 40, opacity: 0, filter: "blur(4px)" }),
  center: { x: 0, opacity: 1, filter: "blur(0px)" },
  exit: (dir) => ({ x: dir * -40, opacity: 0, filter: "blur(4px)" }),
};

export default function DatePicker({ id, value, onChange }) {
  const [pos, setPos] = useState(null); // open when set
  const [month, setMonth] = useState(() => parse(value));
  const [dir, setDir] = useState(1);
  const trigger = useRef(null);
  const popup = useRef(null);
  const uid = useId();

  const toggle = () => {
    if (pos) return setPos(null);
    const r = trigger.current.getBoundingClientRect();
    const above = r.bottom + 340 > window.innerHeight;
    setMonth(parse(value));
    setPos({
      left: Math.max(8, Math.min(r.left, window.innerWidth - 264)),
      ...(above ? { bottom: window.innerHeight - r.top + 8 } : { top: r.bottom + 8 }),
      origin: above ? "bottom left" : "top left",
    });
  };

  useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    const outside = (e) => {
      if (!popup.current?.contains(e.target) && !trigger.current.contains(e.target)) close();
    };
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close();
    };
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("wheel", close);
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("wheel", close);
    };
  }, [pos]);

  const year = month.getFullYear();
  const m = month.getMonth();
  const blanks = new Date(year, m, 1).getDay();
  const days = new Date(year, m + 1, 0).getDate();

  const go = (step) => {
    setDir(step);
    setMonth(new Date(year, m + step, 1));
  };
  const pick = (date) => {
    onChange(date);
    setPos(null);
  };
  const inDays = (n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return iso(d);
  };

  return (
    <>
      <button
        id={id}
        ref={trigger}
        onClick={toggle}
        className="mt-1 rounded bg-white/5 px-1.5 py-0.5 text-[11px] text-neutral-400 hover:bg-white/10"
      >
        {value ? parse(value).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "Set due date"}
      </button>

      {createPortal(
        <AnimatePresence>
          {pos && (
            <motion.div
              ref={popup}
              onPointerDown={(e) => e.stopPropagation()}
              style={{ left: pos.left, top: pos.top, bottom: pos.bottom, transformOrigin: pos.origin }}
              className="fixed z-50 w-64 select-none rounded-2xl bg-panel p-3 shadow-xl shadow-black/60 ring-1 ring-white/10"
              initial={{ opacity: 0, scale: 0.85, filter: "blur(8px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 0.9, filter: "blur(8px)" }}
              transition={spring}
            >
              <div className="mb-2 flex items-center justify-between text-sm">
                <button aria-label="Previous month" onClick={() => go(-1)} className="rounded-full p-1.5 hover:bg-white/10">
                  <ChevronLeft size={16} />
                </button>
                {month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
                <button aria-label="Next month" onClick={() => go(1)} className="rounded-full p-1.5 hover:bg-white/10">
                  <ChevronRight size={16} />
                </button>
              </div>

              <div className="grid grid-cols-7 text-center text-[11px] text-neutral-500">
                {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => <span key={d}>{d}</span>)}
              </div>

              <div className="relative h-48 overflow-hidden">
                <AnimatePresence initial={false} custom={dir} mode="popLayout">
                  <motion.div
                    key={`${year}-${m}`}
                    custom={dir}
                    variants={slide}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={spring}
                    className="grid w-full grid-cols-7"
                  >
                    {Array.from({ length: blanks }, (_, i) => <span key={`blank-${i}`} />)}
                    {Array.from({ length: days }, (_, i) => {
                      const date = iso(new Date(year, m, i + 1));
                      const chosen = date === value;
                      return (
                        <button
                          key={date}
                          onClick={() => pick(date)}
                          className={`relative h-8 rounded-full text-xs ${chosen ? "text-black" : "hover:bg-white/10"} ${
                            date === iso(new Date()) && !chosen ? "ring-1 ring-inset ring-white/30" : ""
                          }`}
                        >
                          {chosen && (
                            <motion.span layoutId={`${uid}-${year}-${m}`} className="absolute inset-0.5 rounded-full bg-white" />
                          )}
                          <span className="relative">{i + 1}</span>
                        </button>
                      );
                    })}
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="mt-2 flex gap-1 text-xs">
                {[["Today", inDays(0)], ["Tomorrow", inDays(1)], ["Clear", ""]].map(([label, date]) => (
                  <button key={label} onClick={() => pick(date)} className="flex-1 rounded-lg bg-white/5 py-1.5 hover:bg-white/10">
                    {label}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}