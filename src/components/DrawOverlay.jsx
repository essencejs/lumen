import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PenLine, Brush, Highlighter, Sparkles, Ellipsis, Minus, MoveUpRight, Square, Circle, Eraser, Undo2, Redo2, Trash2, X, Check } from "lucide-react";
import { strokeSvg } from "../lib/drawing";
import ColorPicker from "./ColorPicker";

const brushes = [
  ["pen", "Pen", PenLine], ["marker", "Marker", Brush], ["highlight", "Highlighter", Highlighter],
  ["neon", "Neon", Sparkles], ["dashed", "Dashed", Ellipsis], ["line", "Line", Minus],
  ["arrow", "Arrow", MoveUpRight], ["rect", "Rectangle", Square], ["ellipse", "Ellipse", Circle],
  ["eraser", "Eraser", Eraser],
];
export const colors = ["#f5f5f5", "#60a5fa", "#4ade80", "#fbbf24", "#f87171", "#c084fc"];
const shapes = ["line", "arrow", "rect", "ellipse"];
const spring = { type: "spring", visualDuration: 0.35, bounce: 0.3 };
const pill = "rounded-full bg-panel/90 p-1.5 shadow-2xl shadow-black/60 ring-1 ring-white/10 backdrop-blur-xl";

function Action({ label, icon: Icon, onClick, disabled }) {
  return (
    <motion.button title={label} aria-label={label} onClick={onClick} disabled={disabled}
      whileHover={{ y: -2 }} whileTap={{ scale: 0.85 }}
      className="flex h-10 w-10 items-center justify-center rounded-full text-neutral-400 hover:text-white disabled:opacity-30">
      <Icon size={17} />
    </motion.button>
  );
}

export default function DrawOverlay({ initial, onDone, onCancel }) {
  const [history, setHistory] = useState({ past: [], now: initial, future: [] });
  const [draft, setDraft] = useState(null);
  const [brush, setBrush] = useState("pen");
  const [color, setColor] = useState(colors[0]);
  const [size, setSize] = useState(4);
  const [drawing, setDrawing] = useState(false);
  const [picking, setPicking] = useState(false);
  const down = useRef(false);
  const live = useRef(null); // the stroke being drawn
  const frame = useRef(0);
  const strokes = history.now;
  const done = useMemo(() => strokes.map(strokeSvg).join(""), [strokes]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // redraw at most once per screen frame
  const paint = () => {
    frame.current ||= requestAnimationFrame(() => {
      frame.current = 0;
      setDraft(live.current && { ...live.current });
    });
  };

  const commit = (next) => setHistory((h) => ({ past: [...h.past, h.now], now: next, future: [] }));
  const undo = () => setHistory((h) => h.past.length
    ? { past: h.past.slice(0, -1), now: h.past.at(-1), future: [h.now, ...h.future] } : h);
  const redo = () => setHistory((h) => h.future.length
    ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) } : h);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onCancel();
      if (e.key === "Enter") onDone(strokes);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const erase = (e) => {
    const i = document.elementFromPoint(e.clientX, e.clientY)?.dataset?.i;
    if (i !== undefined) commit(strokes.filter((_, n) => n !== Number(i)));
  };

  const point = (e) => ({
    x: e.clientX, y: e.clientY,
    ...(e.pointerType === "pen" && { pressure: e.pressure }),
  });

  const start = (e) => {
    if (e.button !== 0) return;
    document.activeElement?.blur();
    e.currentTarget.setPointerCapture(e.pointerId);
    down.current = true;
    setDrawing(true);
    setPicking(false);
    if (brush === "eraser") return erase(e);
    const p = point(e);
    live.current = { type: brush, color, size, points: [p, p] };
    paint();
  };

  const move = (e) => {
    if (!down.current) return;
    if (brush === "eraser") return erase(e);
    const d = live.current;
    if (!d) return;
    const a = d.points[0];

    if (shapes.includes(d.type)) {
      let p = point(e);
      // Shift: straight 45° lines, perfect squares and circles
      if (e.shiftKey) {
        const dx = p.x - a.x, dy = p.y - a.y;
        if (d.type === "rect" || d.type === "ellipse") {
          const s = Math.max(Math.abs(dx), Math.abs(dy));
          p = { x: a.x + s * Math.sign(dx), y: a.y + s * Math.sign(dy) };
        } else {
          const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
          const length = Math.hypot(dx, dy);
          p = { x: a.x + length * Math.cos(angle), y: a.y + length * Math.sin(angle) };
        }
      }
      d.points = [a, p];
    } else {
      // every mouse sample, not just one per frame
      const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
      for (const ev of events.length ? events : [e.nativeEvent]) {
        const raw = point(ev);
        const last = d.points.at(-1);
        // the pen smooths itself; the other brushes get a stabilizer
        if (d.type !== "pen") {
          raw.x = last.x + (raw.x - last.x) * 0.5;
          raw.y = last.y + (raw.y - last.y) * 0.5;
        }
        d.points = [...d.points, raw];
      }
    }
    paint();
  };

  const end = () => {
    down.current = false;
    setDrawing(false);
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    const d = live.current;
    live.current = null;
    setDraft(null);
    if (d) commit([...strokes, d]);
  };

  return (
    <motion.div className="fixed inset-0 z-30 select-none text-neutral-300"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="pointer-events-none absolute inset-3 rounded-3xl border border-dashed border-white/30"
        initial={{ scale: 1.03 }} animate={{ scale: 1 }} />
      <svg className={`h-full w-full touch-none bg-black/30 ${brush === "eraser" ? "cursor-cell" : "cursor-crosshair"}`}
        onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        <g dangerouslySetInnerHTML={{ __html: done }} />
        {draft && <g dangerouslySetInnerHTML={{ __html: strokeSvg(draft, "live") }} />}
      </svg>

      <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center px-3">
        <motion.div
          className={`flex flex-col items-center gap-2 ${drawing ? "pointer-events-none" : "pointer-events-auto"}`}
          initial={{ y: 80, opacity: 0, scale: 0.9 }}
          animate={{ y: drawing ? 16 : 0, opacity: drawing ? 0.2 : 1, scale: drawing ? 0.97 : 1 }}
          exit={{ y: 80, opacity: 0 }} transition={spring}
        >
          <AnimatePresence>
            {picking && brush !== "eraser" && <ColorPicker value={color} onChange={setColor} />}
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {brush !== "eraser" && (
              <motion.div className={`flex items-center gap-3 px-4 ${pill}`}
                initial={{ opacity: 0, y: 12, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.9 }} transition={spring}>
                {colors.map((c) => (
                  <motion.button key={c} aria-label={`Color ${c}`} onClick={() => { setColor(c); setPicking(false); }}
                    whileHover={{ scale: 1.2 }} whileTap={{ scale: 0.9 }}
                    className="relative h-6 w-6 rounded-full" style={{ background: c }}>
                    {color === c && (
                      <motion.span layoutId="color-ring" transition={spring}
                        className="absolute -inset-1 rounded-full border-2 border-white" />
                    )}
                  </motion.button>
                ))}
                <motion.button title="Custom color" aria-label="Custom color" aria-expanded={picking}
                  onClick={() => setPicking((open) => !open)} whileHover={{ scale: 1.2 }} whileTap={{ scale: 0.9 }}
                  className="relative h-6 w-6 rounded-full" style={{ background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }}>
                  {!colors.includes(color) && (
                    <motion.span layoutId="color-ring" transition={spring} className="absolute -inset-1 rounded-full border-2 border-white" />
                  )}
                </motion.button>
                <span className="h-6 w-px bg-white/10" />
                <input type="range" aria-label="Brush size" min="1" max="24" value={size}
                  onChange={(e) => setSize(Number(e.target.value))} className="w-24 accent-white" />
                <span className="flex h-7 w-7 items-center justify-center">
                  <motion.i className="rounded-full" animate={{ width: size + 3, height: size + 3, backgroundColor: color }} transition={spring} />
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div layout className={`flex max-w-[95vw] flex-wrap items-center justify-center gap-0.5 ${pill}`}>
            {brushes.map(([id, label, Icon]) => (
              <motion.button key={id} title={label} aria-label={label} onClick={() => setBrush(id)}
                whileHover={{ y: -3 }} whileTap={{ scale: 0.85 }}
                className={`relative flex h-10 w-10 items-center justify-center rounded-full ${
                  brush === id ? "text-black" : "text-neutral-400 hover:text-white"
                }`}>
                {brush === id && <motion.span layoutId="brush" transition={spring} className="absolute inset-0 rounded-full bg-white" />}
                <Icon size={17} className="relative" />
              </motion.button>
            ))}
            <span className="mx-1 h-6 w-px bg-white/10" />
            <Action label="Undo" icon={Undo2} onClick={undo} disabled={!history.past.length} />
            <Action label="Redo" icon={Redo2} onClick={redo} disabled={!history.future.length} />
            <Action label="Clear" icon={Trash2} onClick={() => commit([])} disabled={!strokes.length} />
            <span className="mx-1 h-6 w-px bg-white/10" />
            <Action label="Cancel" icon={X} onClick={onCancel} />
            <motion.button onClick={() => onDone(strokes)} whileTap={{ scale: 0.92 }}
              className="flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm text-black">
              <Check size={16} /> Done
            </motion.button>
          </motion.div>
        </motion.div>
      </div>
    </motion.div>
  );
}