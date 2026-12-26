import { useEffect, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import { Palette, Pipette, Plus, Minus, PaintBucket, Pencil, Copy, FileCode, FileImage, Clipboard, Trash2 } from "lucide-react";
import { colors } from "./DrawOverlay";
import ColorPicker from "./ColorPicker";
import { exportDrawing, toSvg } from "../lib/drawing";

const style = "relative flex h-10 w-10 items-center justify-center rounded-full text-neutral-400 hover:bg-white/5 hover:text-white";

export default function DrawToolbar({ editor }) {
  const { drawing: d, update, edit, duplicate, remove } = editor;
  const [picking, setPicking] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const outside = (e) => !ref.current.contains(e.target) && setPicking(false);
    window.addEventListener("pointerdown", outside, true);
    return () => window.removeEventListener("pointerdown", outside, true);
  }, []);

  const restyle = (change) => update({ strokes: d.strokes.map((s) => ({ ...s, ...change(s) })) });
  const color = d.strokes[0]?.color ?? colors[0];

  const actions = [
    ["Next color", Palette, () => { const next = colors[(colors.indexOf(color) + 1) % colors.length]; restyle(() => ({ color: next })); }],
    ["Thicker", Plus, () => restyle((s) => ({ size: Math.min(40, s.size * 1.25) }))],
    ["Thinner", Minus, () => restyle((s) => ({ size: Math.max(1, s.size / 1.25) }))],
    ["Background", PaintBucket, () => update({ background: d.background ? null : "#171717" })],
    ["Edit drawing", Pencil, edit],
    ["Duplicate", Copy, duplicate],
    ["Export SVG", FileCode, () => exportDrawing(d, "svg")],
    ["Export PNG", FileImage, () => exportDrawing(d, "png")],
    ["Copy SVG code", Clipboard, () => navigator.clipboard.writeText(toSvg(d))],
    ["Delete", Trash2, remove],
  ];

  return (
    <div className="flex flex-col gap-1">
      <div ref={ref} className="relative">
        <button title="Custom color" aria-label="Custom color" aria-expanded={picking}
          onClick={() => setPicking((open) => !open)} className={style}>
          <Pipette size={18} style={{ color }} />
        </button>
        <AnimatePresence>
          {picking && (
            <ColorPicker value={color} onChange={(next) => restyle(() => ({ color: next }))}
              className="absolute left-14 top-0 origin-top-left" />
          )}
        </AnimatePresence>
      </div>
      {actions.map(([label, Icon, run]) => (
        <button key={label} title={label} aria-label={label} onClick={run} className={style}><Icon size={18} /></button>
      ))}
    </div>
  );
}