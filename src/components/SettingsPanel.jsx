import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useIsPresent, useMotionValue, useReducedMotionConfig, useTransform } from "motion/react";
import { Plus, RotateCcw, X } from "lucide-react";
import ColorPicker from "./ColorPicker";
import Toggle from "./Toggle";
import Slider from "./Slider";
import { defaults, themes, wallpapers } from "../lib/settings";
import { fileToImage } from "../lib/images";

const spring = { type: "spring", visualDuration: 0.4, bounce: 0.15 };
const lead = { type: "spring", stiffness: 700, damping: 45 };
const trail = { type: "spring", stiffness: 260, damping: 27 };
const tabs = [["look", "Look"], ["modules", "Modules"], ["canvas", "Canvas"]];
const fonts = [["inherit", "Default"], ["Georgia, serif", "Serif"], ["ui-monospace, monospace", "Mono"]];
const grids = [["dots", "Dots"], ["lines", "Lines"], ["none", "None"]];
const focus = "outline-none focus-visible:ring-1 focus-visible:ring-white/50";
// open: a small drop stretches sideways, then pours down. close: the same, backwards and quicker
const pour = { type: "spring", stiffness: 300, damping: 27 };
const drain = { type: "spring", stiffness: 420, damping: 38 };
// quiet everything except the slider being dragged
const fade = "transition-opacity duration-200 group-data-[peek]/m:opacity-0";

// words, with a marker beside the chosen one that stretches over to the next
function Words({ options, value, onChange, vertical = false }) {
  const reduced = useReducedMotionConfig();
  const box = useRef(null);
  const start = useMotionValue(0);
  const end = useMotionValue(0);
  const length = useTransform([start, end], ([a, b]) => Math.max(0, b - a));
  const last = useRef(null);

  useLayoutEffect(() => {
    const el = box.current.querySelector('[aria-pressed="true"]');
    if (!el) return;
    const a = vertical ? el.offsetTop + 8 : el.offsetLeft;
    const b = vertical ? el.offsetTop + el.offsetHeight - 8 : el.offsetLeft + el.offsetWidth;
    if (last.current === null || reduced) {
      start.jump(a);
      end.jump(b);
    } else {
      const forward = a > last.current;
      animate(start, a, forward ? trail : lead);
      animate(end, b, forward ? lead : trail);
    }
    last.current = a;
  }, [value, vertical, reduced]);

  return (
    <div ref={box} className={`relative flex ${vertical ? "flex-col items-start" : "gap-3.5"}`}>
      {options.map(([key, label]) => (
        <button key={key} onClick={() => onChange(key)} aria-pressed={value === key}
          className={`rounded-sm text-[13px] transition-colors ${vertical ? "py-2 pl-3 pr-2" : "py-1.5"} ${focus} ${value === key ? "text-white" : "text-neutral-500 hover:text-neutral-200"}`}>
          {label}
        </button>
      ))}
      <motion.span aria-hidden className={`absolute rounded-full bg-white ${vertical ? "left-0 top-0 w-0.5" : "bottom-0 left-0 h-px"}`}
        style={vertical ? { y: start, height: length } : { x: start, width: length }} />
    </div>
  );
}

function Dot({ name, on, onClick, style, children }) {
  return (
    <motion.button aria-label={name} title={name} aria-pressed={on} onClick={onClick} style={style}
      whileHover={{ scale: 1.15 }} whileTap={{ scale: 0.9 }} transition={spring}
      className={`grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-cover bg-center ring-1 ring-inset ring-white/20 focus-visible:ring-2 focus-visible:ring-white ${on ? "outline outline-1 outline-offset-[3px] outline-white" : "outline-none"}`}>
      {children}
    </motion.button>
  );
}

// opens and closes smoothly
function Reveal({ show, children }) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }} transition={spring} className="-mx-3 overflow-hidden px-3">
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Row({ label, children }) {
  return (
    <div className={`flex h-10 items-center justify-between text-[13px] text-neutral-400 ${fade}`}>
      {label}
      {children}
    </div>
  );
}

export default function SettingsPanel({ settings: s, set, onClose }) {
  const [picking, setPicking] = useState(null);
  const [[tab, direction], setTab] = useState(["look", 0]);
  const [error, setError] = useState("");
  const [peek, setPeek] = useState(false); // true while dragging a slider
  const fileRef = useRef(null);
  const scrollRef = useRef(null);
  const dialogRef = useRef(null);
  const present = useIsPresent(); // false while closing
  const reduced = useReducedMotionConfig();

  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  // take focus while open, hand it back afterwards
  useEffect(() => {
    const before = document.activeElement;
    dialogRef.current.focus();
    return () => before?.focus?.();
  }, []);

  const onKeyDown = (e) => {
    // plain keys (Delete, arrows, tool letters) stay in here and don't act on the canvas
    if (e.key !== "Escape" && !e.metaKey && !e.ctrlKey) e.stopPropagation();
    if (e.key !== "Tab") return;
    const items = [...dialogRef.current.querySelectorAll('button, input:not([hidden]), [tabindex="0"]')];
    const first = items[0];
    const last = items[items.length - 1];
    const edge = e.shiftKey ? first : last;
    if (document.activeElement === edge || document.activeElement === dialogRef.current) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  };

  const upload = async (file) => {
    if (!file) return;
    try {
      const { src } = await fileToImage(file, 1920);
      if (src.length > 3_500_000) return setError("That image is too large to remember. Try a smaller one or a JPG.");
      setError("");
      set({ wallpaper: `url("${src}")` });
    } catch {
      setError("Couldn't read that image.");
    }
  };

  const index = (key) => tabs.findIndex(([k]) => k === key);
  const openTab = (key) => {
    if (key === tab) return;
    setPicking(null);
    scrollRef.current.scrollTop = 0;
    setTab([key, Math.sign(index(key) - index(tab))]);
  };

  const slider = (key, label, min, max, step = 1, unit = "px") => (
    <Slider label={label} value={s[key]} min={min} max={max} step={step} unit={unit} accent={s.accent}
      onHold={setPeek} onChange={(v) => set({ [key]: v })} />
  );

  const toggle = (key, label) => (
    <Row label={label}><Toggle label={label} on={s[key]} onChange={(on) => set({ [key]: on })} /></Row>
  );

  const color = (key, label, fallback) => (
    <div className={fade}>
      <button onClick={() => setPicking(picking === key ? null : key)} aria-expanded={picking === key}
        className={`flex h-10 w-full items-center justify-between rounded-md text-[13px] text-neutral-400 hover:text-white ${focus}`}>
        {label}
        <span className="h-[22px] w-[22px] rounded-full ring-1 ring-inset ring-white/25" style={{ background: s[key] || fallback }} />
      </button>
      <Reveal show={picking === key}>
        <ColorPicker value={s[key] || fallback} onChange={(v) => set({ [key]: v })} className="my-1 !w-full !bg-white/5 !shadow-none" />
      </Reveal>
    </div>
  );

  const custom = s.wallpaper && !wallpapers.includes(s.wallpaper);

  const pages = {
    look: () => (<>
      <Row label="Theme">
        <div className="flex gap-2.5 pr-1">
          {Object.entries(themes).map(([name, c]) => (
            <Dot key={name} name={name} on={s.theme === name} style={{ background: c?.[0] ?? "var(--color-panel, #171717)" }}
              onClick={() => set({ theme: name, panelColor: "", canvasColor: "" })} />
          ))}
        </div>
      </Row>
      {color("panelColor", "Panel", themes[s.theme]?.[0] ?? "#171717")}
      {color("canvasColor", "Canvas", themes[s.theme]?.[1] ?? "#0a0a0a")}
      {color("accent", "Selection", "#ffffff")}
      <div className="h-4" />
      <Row label="Wallpaper">
        <div className="flex gap-2.5 pr-1">
          {wallpapers.map((w, i) => (
            <Dot key={i} name={w ? `Wallpaper ${i}` : "No wallpaper"} on={s.wallpaper === w}
              style={{ background: w || "transparent" }} onClick={() => set({ wallpaper: w })}>
              {!w && <span className="h-px w-3 -rotate-45 bg-neutral-500" />}
            </Dot>
          ))}
          <Dot name={custom ? "Replace image" : "Upload image"} on={Boolean(custom)}
            style={custom ? { backgroundImage: s.wallpaper } : undefined} onClick={() => fileRef.current.click()}>
            {!custom && <Plus size={12} className="text-neutral-400" />}
          </Dot>
        </div>
      </Row>
      {error && <p role="alert" className={`text-xs text-red-400 ${fade}`}>{error}</p>}
      <Reveal show={Boolean(s.wallpaper)}>
        {slider("wallDim", "Darken", 0, 80, 1, "%")}
        {slider("wallBlur", "Blur", 0, 30)}
      </Reveal>
    </>),

    modules: () => (<>
      {slider("moduleWidth", "Width", 180, 420, 4)}
      {slider("radius", "Roundness", 0, 32)}
      {slider("border", "Border", 0, 4)}
      {slider("opacity", "Opacity", 20, 100, 1, "%")}
      {slider("glass", "Frosted glass", 0, 30)}
      {toggle("shadow", "Shadows")}
      <div className="h-4" />
      <Row label="Font"><Words options={fonts} value={s.font} onChange={(font) => set({ font })} /></Row>
      {slider("textSize", "Text size", 11, 22)}
    </>),

    canvas: () => (<>
      <Row label="Grid"><Words options={grids} value={s.grid} onChange={(grid) => set({ grid })} /></Row>
      <Reveal show={s.grid !== "none"}>
        {slider("gridGap", "Spacing", 12, 60)}
        {color("gridColor", "Grid color", "#2a2a2a")}
      </Reveal>
      <div className="h-4" />
      {slider("zoomSpeed", "Zoom speed", 0.5, 2, 0.1, "×")}
      {toggle("glide", "Glide after panning")}
      {toggle("reduceMotion", "Reduce motion")}
    </>),
  };

  const narrow = window.innerWidth < 560;
  const full = { width: Math.min(600, window.innerWidth - 32), height: Math.min(440, window.innerHeight - 32) };
  const drop = reduced ? full : { width: 120, height: 48 };

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${present ? "" : "pointer-events-none"}`}>
      <motion.div aria-hidden onPointerDown={onClose} className="absolute inset-0 bg-black/40"
        initial={{ opacity: 0 }} animate={{ opacity: peek ? 0 : 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.28 }} />

      <motion.div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Settings" tabIndex={-1} onKeyDown={onKeyDown}
        data-peek={peek || undefined}
        initial={{ ...drop, opacity: 0, y: reduced ? 0 : 40 }}
        animate={{ ...full, opacity: 1, y: 0, transition: { width: pour, height: { ...pour, delay: 0.07 }, y: pour, opacity: { duration: 0.15 } } }}
        exit={{ ...drop, opacity: 0, y: reduced ? 0 : 28, transition: { height: drain, width: { ...drain, delay: 0.06 }, y: drain, opacity: { duration: 0.14, delay: reduced ? 0 : 0.14 } } }}
        style={{
          backgroundColor: peek ? "transparent" : "color-mix(in srgb, var(--color-panel, #0a0a0a) 96%, transparent)",
          backdropFilter: peek ? "blur(0px)" : "blur(20px) saturate(1.5)",
          WebkitBackdropFilter: peek ? "blur(0px)" : "blur(32px) saturate(1.5)",
          borderRadius: 12,
        }}
        className={`group/m relative flex items-center justify-center overflow-hidden text-neutral-200 shadow-2xl shadow-black/50 outline-none ring-1 ring-white/10 [transition:background-color_.2s,backdrop-filter_.2s,box-shadow_.2s] data-[peek]:shadow-none data-[peek]:ring-transparent`}>
        {/* stays full size, so nothing reflows while the glass around it changes shape */}
        <motion.div style={full} className={`relative flex shrink-0 ${narrow ? "flex-col" : ""}`}
          initial={{ opacity: 0, scale: reduced ? 1 : 0.94, filter: "blur(8px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: { ...pour, delay: reduced ? 0 : 0.12, filter: { duration: 0.25, delay: 0.12 } } }}
          exit={{ opacity: 0, scale: reduced ? 1 : 0.96, filter: "blur(6px)", transition: { duration: 0.11 } }}>

        <div className={`flex shrink-0 ${fade} ${narrow ? "items-center justify-between pl-5 pr-14 pt-4" : "w-40 flex-col justify-between border-r border-white/[0.07] p-5"}`}>
          <div>
            {!narrow && <h2 className="mb-5 pl-3 text-base font-semibold">Settings</h2>}
            <nav aria-label="Settings sections"><Words options={tabs} value={tab} onChange={openTab} vertical={!narrow} /></nav>
          </div>
          <button className={`flex items-center gap-2 rounded-sm py-1 text-xs text-neutral-500 hover:text-white ${narrow ? "" : "pl-3"} ${focus}`}
            onClick={() => { setPicking(null); set(defaults); }}><RotateCcw size={12} /> Reset all</button>
        </div>

        <div ref={scrollRef} className="relative min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden [scrollbar-width:none]">
          <AnimatePresence initial={false} mode="popLayout" custom={direction}>
            <motion.div key={tab} custom={direction}
              variants={{ enter: (d) => ({ y: d * 20, opacity: 0 }), show: { y: 0, opacity: 1 }, leave: (d) => ({ y: d * -20, opacity: 0 }) }}
              initial="enter" animate="show" exit="leave" transition={{ ...spring, opacity: { duration: 0.15 } }}
              className={`w-full pb-6 ${narrow ? "px-5 pt-4" : "px-7 pt-[60px]"}`}>
              {pages[tab]()}
            </motion.div>
          </AnimatePresence>
        </div>

        <button aria-label="Close settings" onClick={onClose}
          className={`absolute right-3 ${narrow ? "top-[18px]" : "top-3"} rounded-md p-1.5 text-neutral-500 hover:text-white ${fade} ${focus}`}><X size={16} /></button>
        <input ref={fileRef} type="file" accept="image/*" hidden
          onChange={(e) => { upload(e.target.files[0]); e.target.value = ""; }} />
        </motion.div>
      </motion.div>
    </div>
  );
}