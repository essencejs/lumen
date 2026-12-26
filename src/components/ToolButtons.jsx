import { motion } from "motion/react";

// actions: [key, label, icon or null for the color dot, run, on, disabled]
export default function ToolButtons({ actions, color }) {
  return (
    <div className="flex flex-col gap-1">
      {actions.map(([key, label, Icon, run, on, disabled]) => (
        <motion.button
          key={key}
          title={label}
          aria-label={label}
          disabled={disabled}
          whileTap={{ scale: 0.88 }}
          onPointerDown={(e) => e.preventDefault()} // keeps the cursor where you're typing
          onClick={run}
          className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors disabled:pointer-events-none disabled:opacity-30 ${
            on ? "bg-[#262626] text-white" : "text-neutral-400 hover:bg-white/5 hover:text-white"
          }`}
        >
          {Icon ? <Icon size={18} /> : (
            <span className="h-4 w-4 rounded-full ring-1 ring-white/25 transition-colors" style={{ background: color || "transparent" }} />
          )}
        </motion.button>
      ))}
    </div>
  );
}