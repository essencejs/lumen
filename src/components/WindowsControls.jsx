import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { AnimatePresence, motion } from "motion/react";

const appWindow = getCurrentWindow();

function Icon({ children }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor"
      strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" className="relative">
      {children}
    </svg>
  );
}

export default function WindowControls() {
  const [hovered, setHovered] = useState(null);
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const check = () => appWindow.isMaximized().then(setMaximized);
    check();
    const unlisten = appWindow.onResized(check);
    return () => { unlisten.then((stop) => stop()); };
  }, []);

  const buttons = [
    { label: "Minimize", run: () => appWindow.minimize(), icon: <path d="M2 6h8" /> },
    {
      label: maximized ? "Restore" : "Maximize",
      run: () => appWindow.toggleMaximize(),
      icon: maximized ? (
        <>
          <rect x="1.5" y="3.5" width="7" height="7" rx="1.5" />
          <path d="M4 1.5h5A1.5 1.5 0 0 1 10.5 3v5" />
        </>
      ) : (
        <rect x="2" y="2" width="8" height="8" rx="1.8" />
      ),
    },
    { label: "Close", run: () => appWindow.close(), icon: <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" /> },
  ];

  return (
    <div className="relative mr-3 flex" onMouseLeave={() => setHovered(null)}>
      <AnimatePresence>
        {hovered !== null && (
          <motion.span
            className="absolute left-0 top-0 h-8 w-10 rounded-lg"
            initial={{ opacity: 0, x: hovered * 40 }}
            animate={{ opacity: 1, x: hovered * 40, backgroundColor: hovered === 2 ? "#e5484d" : "#262626" }}
            exit={{ opacity: 0 }}
            transition={{ type: "spring", stiffness: 450, damping: 36 }}
          />
        )}
      </AnimatePresence>

      {buttons.map((button, i) => (
        <motion.button
          key={i}
          aria-label={button.label}
          className="relative flex h-8 w-10 items-center justify-center text-neutral-300 hover:text-white"
          onMouseEnter={() => setHovered(i)}
          onClick={button.run}
          whileTap={{ scale: 0.9 }}
        >
          <Icon>{button.icon}</Icon>
        </motion.button>
      ))}
    </div>
  );
}