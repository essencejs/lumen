import { useState } from "react";
import { motion, useReducedMotionConfig } from "motion/react";

// the thumb's two edges move on different springs: the front one runs ahead, the back one catches up
const lead = { type: "spring", stiffness: 700, damping: 38 };
const trail = { type: "spring", stiffness: 260, damping: 24 };

export default function Toggle({ on, onChange, label = "Task done", color = "#ffffff" }) {
  const [pressed, setPressed] = useState(false);
  const reduced = useReducedMotionConfig();
  const release = () => setPressed(false);

  // 40px track, 18px thumb, 3px gap; holding it down stretches the thumb toward the other side
  const near = 3;
  const far = pressed ? 14 : 19;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      onPointerDown={() => setPressed(true)}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      className="relative h-6 w-10 shrink-0 cursor-pointer rounded-lg outline-none transition-[background-color] duration-300 focus-visible:ring-2 focus-visible:ring-white/60"
      style={{ backgroundColor: on ? color : "rgb(255 255 255 / 0.14)" }}
    >
      <motion.span
        aria-hidden
        className={`absolute bottom-[3px] top-[3px] rounded-[5px] shadow-sm shadow-black/30 transition-[background-color] duration-300 ${
          on ? "bg-black" : "bg-white"
        }`}
        initial={false}
        animate={{ left: on ? far : near, right: on ? near : far }}
        transition={reduced ? { duration: 0 } : { left: on ? trail : lead, right: on ? lead : trail }}
      />
    </button>
  );
}