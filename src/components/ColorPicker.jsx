import { useState } from "react";
import { motion } from "motion/react";
import { Pipette, Plus } from "lucide-react";

const spring = { type: "spring", stiffness: 900, damping: 50 };
const clamp = (n) => Math.min(1, Math.max(0, n));
const toHex2 = (n) => Math.round(n * 255).toString(16).padStart(2, "0");
const STORE = "saved-colors";

function hsvToHex({ h, s, v, a }) {
  const channel = (n) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  const rgb = `#${toHex2(channel(5))}${toHex2(channel(3))}${toHex2(channel(1))}`;
  return a < 1 ? rgb + toHex2(a) : rgb;
}

function hexToHsv(hex) {
  const [r, g, b, a = 1] = hex.slice(1).match(/../g).map((x) => parseInt(x, 16) / 255);
  const v = Math.max(r, g, b);
  const d = v - Math.min(r, g, b);
  let h = 0;
  if (d) h = v === r ? (g - b) / d : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: v ? d / v : 0, v, a };
}

const loadSaved = () => {
  try { return JSON.parse(localStorage.getItem(STORE)) ?? []; } catch { return []; }
};

// a draggable area; reports the position as 0..1
function Pad({ label, x, y = 0.5, onMove, className, style, thumb }) {
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    onMove(clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height));
  };
  const onKeyDown = (e) => {
    const step = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
    if (!step) return;
    e.preventDefault();
    onMove(clamp(x + step[0]), clamp(y + step[1]));
  };
  return (
    <div role="slider" aria-label={label} aria-valuenow={Math.round(x * 100)} tabIndex={0} onKeyDown={onKeyDown}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && move(e)}
      className={`relative cursor-crosshair touch-none ${className}`} style={style}>
      <motion.span className="pointer-events-none absolute -ml-2 -mt-2 h-4 w-4 rounded-full border-2 border-white shadow-md shadow-black/60"
        style={{ background: thumb }} initial={false}
        animate={{ left: `${x * 100}%`, top: `${y * 100}%` }} transition={spring} />
    </div>
  );
}

export default function ColorPicker({ value, onChange, className = "" }) {
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [text, setText] = useState(value);
  const [saved, setSaved] = useState(loadSaved);
  const hex = hsvToHex(hsv);
  const solid = hsvToHex({ ...hsv, a: 1 });

  const apply = (next) => {
    setHsv(next);
    setText(hsvToHex(next));
    onChange(hsvToHex(next));
  };

  const type = (e) => {
    setText(e.target.value);
    const clean = e.target.value.replace("#", "");
    if (/^([0-9a-f]{6}|[0-9a-f]{8})$/i.test(clean)) {
      const next = hexToHsv(`#${clean}`);
      setHsv(next);
      onChange(hsvToHex(next));
    }
  };

  const pickFromScreen = async () => {
    try {
      const { sRGBHex } = await new window.EyeDropper().open();
      apply({ ...hexToHsv(sRGBHex), a: hsv.a });
    } catch { /* cancelled */ }
  };

  const save = () => {
    const next = [hex, ...saved.filter((c) => c !== hex)].slice(0, 14);
    setSaved(next);
    try { localStorage.setItem(STORE, JSON.stringify(next)); } catch { /* storage full */ }
  };

  return (
    <motion.div
      // keeps Enter, Esc and Delete from reaching the canvas shortcuts
      onKeyDown={(e) => e.stopPropagation()}
      initial={{ opacity: 0, scale: 0.9, filter: "blur(8px)" }}
      animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
      exit={{ opacity: 0, scale: 0.9, filter: "blur(8px)" }}
      transition={{ duration: 0.2 }}
      className={`w-60 space-y-3 rounded-2xl bg-panel p-3 shadow-2xl shadow-black/70 ring-1 ring-white/10 ${className}`}
    >
      <Pad label="Saturation and brightness" x={hsv.s} y={1 - hsv.v} thumb={solid}
        onMove={(x, y) => apply({ ...hsv, s: x, v: 1 - y })} className="h-36 rounded-xl"
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))` }} />
      <Pad label="Hue" x={hsv.h / 360} thumb={`hsl(${hsv.h} 100% 50%)`}
        onMove={(x) => apply({ ...hsv, h: x * 359.9 })} className="h-3 rounded-full"
        style={{ background: "linear-gradient(to right, red, yellow, lime, cyan, blue, magenta, red)" }} />
      <Pad label="Opacity" x={hsv.a} thumb={solid}
        onMove={(x) => apply({ ...hsv, a: Math.max(0.05, x) })} className="h-3 rounded-full"
        style={{ background: `linear-gradient(to right, transparent, ${solid}), repeating-conic-gradient(#555 0 25%, #333 0 50%) 0 0 / 8px 8px` }} />

      <div className="flex items-center gap-2">
        <span className="h-8 w-8 shrink-0 rounded-lg ring-1 ring-white/20" style={{ background: hex }} />
        <input aria-label="Hex color" value={text} onChange={type} onBlur={() => setText(hex)} spellCheck={false}
          className="min-w-0 flex-1 select-text rounded-lg bg-white/5 px-2 py-1.5 text-xs uppercase text-neutral-200 outline-none focus:ring-1 focus:ring-white/40" />
        <span className="w-8 text-right text-xs text-neutral-500">{Math.round(hsv.a * 100)}%</span>
        {"EyeDropper" in window && (
          <button title="Pick from screen" aria-label="Pick from screen" onClick={pickFromScreen}
            className="text-neutral-400 hover:text-white"><Pipette size={15} /></button>
        )}
      </div>

      <div className="grid grid-cols-8 gap-1.5">
        <button title="Save color" aria-label="Save color" onClick={save}
          className="flex h-5 w-5 items-center justify-center rounded-md border border-dashed border-neutral-600 text-neutral-400 hover:text-white">
          <Plus size={12} />
        </button>
        {saved.map((c) => (
          <motion.button key={c} layout aria-label={`Color ${c}`} onClick={() => apply(hexToHsv(c))}
            whileHover={{ scale: 1.2 }} className="h-5 w-5 rounded-md ring-1 ring-white/10" style={{ background: c }} />
        ))}
      </div>
    </motion.div>
  );
}