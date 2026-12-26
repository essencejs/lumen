import { useState } from "react";
import { motion } from "motion/react";
import { Palette, ArrowLeft, ArrowRight, Spline, Ellipsis, Menu, Waves, Activity, Tag,
  Sparkles, ArrowLeftRight, Copy, Trash2 } from "lucide-react";

const colors = ["#d4d4d4", "#f87171", "#fbbf24", "#4ade80", "#60a5fa", "#c084fc"];
const next = (list, value) => list[(list.indexOf(value) + 1) % list.length];
const caps = ["none", "arrow", "dot"];

function Button({ label, Icon, on, onClick }) {
  return (
    <motion.button title={label} aria-label={label} whileTap={{ scale: 0.88 }} onClick={onClick}
      className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
        on ? "bg-[#262626] text-white" : "text-neutral-400 hover:bg-white/5 hover:text-white"
      }`}>
      <Icon size={18} />
    </motion.button>
  );
}

export default function LineToolbar({ editor }) {
  const { line: l, update, duplicate, remove } = editor;
  const [menu, setMenu] = useState(null);
  const toggle = (name) => setMenu(menu === name ? null : name);

  const flyout = (name, children) => menu === name && (
    <motion.div initial={{ opacity: 0, x: -8, filter: "blur(6px)" }} animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
      className="absolute left-full top-0 ml-4 flex items-center gap-1 rounded-xl bg-panel p-1.5 shadow-lg shadow-black/50">
      {children}
    </motion.div>
  );

  return (
    <div className="flex flex-col gap-1">
      <div className="relative">
        <Button label="Color" Icon={Palette} on={menu === "color"} onClick={() => toggle("color")} />
        {flyout("color", colors.map((color) => (
          <button key={color} aria-label={color} className="h-5 w-5 rounded-full" style={{ background: color }}
            onClick={() => update({ color })} />
        )))}
      </div>
      <Button label={`Start: ${l.start}`} Icon={ArrowLeft} on={l.start !== "none"} onClick={() => update({ start: next(caps, l.start) })} />
      <Button label={`End: ${l.end}`} Icon={ArrowRight} on={l.end !== "none"} onClick={() => update({ end: next(caps, l.end) })} />
      <Button label={`Shape: ${l.shape}`} Icon={Spline} onClick={() => update({ shape: next(["curve", "straight", "elbow"], l.shape) })} />
      <Button label="Dashed" Icon={Ellipsis} on={l.dashed} onClick={() => update({ dashed: !l.dashed })} />
      <Button label={`Weight: ${l.width}`} Icon={Menu} onClick={() => update({ width: next([1.5, 3, 5], l.width) })} />
      <Button label="Flow" Icon={Activity} on={l.flow} onClick={() => update({ flow: !l.flow })} />
      <Button label="Elastic" Icon={Waves} on={l.elastic} onClick={() => update({ elastic: !l.elastic })} />
      <div className="relative">
        <Button label="Label" Icon={Tag} on={menu === "label"} onClick={() => toggle("label")} />
        {flyout("label", (
          <input autoFocus value={l.label} placeholder="Label" onChange={(e) => update({ label: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && setMenu(null)} className="w-40 bg-transparent px-2 text-sm outline-none" />
        ))}
      </div>
      <div className="relative">
        <Button label="More" Icon={Ellipsis} on={menu === "more"} onClick={() => toggle("more")} />
        {flyout("more", (
          <>
            <Button label="Glow" Icon={Sparkles} on={l.glow} onClick={() => update({ glow: !l.glow })} />
            <Button label="Reverse" Icon={ArrowLeftRight} onClick={() => update({ a: l.b, b: l.a })} />
            <Button label="Duplicate" Icon={Copy} onClick={duplicate} />
            <Button label="Delete" Icon={Trash2} onClick={remove} />
          </>
        ))}
      </div>
    </div>
  );
}