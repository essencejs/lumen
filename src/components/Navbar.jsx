import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import ProgressiveBlur from "./ProgressiveBlur";
import WindowControls from "./WindowsControls";
import logo from "../assets/lumenlogo.svg";

/* command ids from useCommands */
const menus = {
  Projects: { width: 220, actions: ["new", "open"] },
  File: { width: 260, actions: ["save", "saveAs", "svg", "png"] },
  Edit: { width: 230, actions: ["undo", "redo", "cut", "copy", "paste", "duplicate", "delete", "all"] },
  View: { width: 230, actions: ["zoomIn", "zoomOut", "zoomReset", "fit", "grid", "fullscreen", "settings"] },
};

const spring = { type: "spring", stiffness: 420, damping: 34 };

export default function Navbar({ commands }) {
  const [open, setOpen] = useState(null);
  const [hovered, setHovered] = useState(null);
  const navRef = useRef(null);
  const itemRefs = useRef({});

  const measure = (name) => {
    const el = itemRefs.current[name];
    return el && { x: el.offsetLeft, width: el.offsetWidth };
  };
  const pill = measure(hovered ?? open);
  const button = open && measure(open);

  const panel = open && {
    x: button.x,
    y: 12,
    width: menus[open].width,
    height: menus[open].actions.length * 36 + 8,
  };
  const start = button && { x: button.x, y: -36, width: button.width, height: 36 };

  useEffect(() => {
    const onPointer = (e) => !navRef.current.contains(e.target) && setOpen(null);
    const onKey = (e) => e.key === "Escape" && setOpen(null);
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const handleAction = (id) => {
    commands[id].run();
    setOpen(null);
  };

  return (
    <header data-tauri-drag-region className="absolute inset-x-0 top-0 z-10 flex h-16 select-none items-center gap-6 pl-5">
      <ProgressiveBlur />

      <img src={logo} alt="Lumen" className="pointer-events-none h-6 w-6" />

      <nav ref={navRef} className="relative flex gap-1 rounded-xl p-1 text-sm" onMouseLeave={() => setHovered(null)}>
        <div className="absolute inset-0 -z-10 rounded-xl bg-panel/70 backdrop-blur-xl" />

        <AnimatePresence>
          {pill && (
            <motion.div
              className="pointer-events-none absolute left-0 top-1 -z-10 h-9 rounded-lg bg-[#262626]"
              initial={{ opacity: 0, ...pill }}
              animate={{ opacity: 1, ...pill }}
              exit={{ opacity: 0 }}
              transition={spring}
            />
          )}
        </AnimatePresence>

        {Object.keys(menus).map((name) => (
          <button
            key={name}
            ref={(el) => { itemRefs.current[name] = el; }}
            className="rounded-lg px-4 py-2"
            onMouseEnter={() => {
              setHovered(name);
              if (open) setOpen(name);
            }}
            onClick={() => setOpen(open === name ? null : name)}
          >
            {name}
          </button>
        ))}

        <AnimatePresence>
          {open && (
            <motion.div key="menu" className="absolute left-0 top-full" exit={{ opacity: 0 }}>
              <motion.div
                className="absolute left-0 top-0 overflow-hidden rounded-xl bg-panel shadow-lg shadow-black/50"
                initial={start}
                animate={panel}
                transition={spring}
              >
                <AnimatePresence>
                  <motion.div
                    key={open}
                    className="absolute left-0 top-0 p-1"
                    style={{ width: menus[open].width }}
                    initial={{ opacity: 0, filter: "blur(6px)" }}
                    animate={{ opacity: 1, filter: "blur(0px)" }}
                    exit={{ opacity: 0, filter: "blur(6px)" }}
                    transition={{ duration: 0.18 }}
                  >
                    {menus[open].actions.map((action) => (
                      <button
                        key={action}
                        disabled={commands[action].disabled}
                        className="flex h-9 w-full items-center justify-between whitespace-nowrap rounded-lg px-3 transition-colors duration-200 hover:bg-white/10 disabled:opacity-30"
                        onClick={() => handleAction(action)}
                      >
                        {commands[action].label}
                        <span className="text-xs text-neutral-500">{commands[action].keys}</span>
                      </button>
                    ))}
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      <div data-tauri-drag-region className="h-full flex-1" />
      <WindowControls />
    </header>
  );
}