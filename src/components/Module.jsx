import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { X } from "lucide-react";
import TextEditor from "./TextEditor";
import PlanModule from "./PlanModule";
import ChartModule from "./ChartModule";
import ImageModule from "./ImageModule";
import ChecklistModule from "./ChecklistModule";
import NoteModule, { toNote } from "./NoteModule";
import FrameModule, { toFrame } from "./FrameModule";
import { toSvg } from "../lib/drawing";

const morph = { type: "spring", visualDuration: 0.5, bounce: 0.22 };
const DEFAULT_SIZE = { width: 224, height: undefined };
const MIN_WIDTH = 180;
const MIN_HEIGHT = 100;

const defaultSize = (module, base) => {
  if (module.type === "frame") return { width: 420, height: 300 };
  if (module.type === "drawing") return { width: module.drawing.width + 12, height: undefined };
  return { ...DEFAULT_SIZE, width: ["plan", "chart", "image"].includes(module.type) ? base + 64 : base };
};

export default function Module({ module, selected, onSelect, onMove, onRemove, onDuplicate, onEditor, onSize, onContent, baseWidth, radius, onGrab, onDrop, highlight, count, frameActions }) {
  const [size, setSize] = useState(() => module.size ?? defaultSize(module, baseWidth));
  const drag = useRef(null);
  const resize = useRef(null);
  const isText = module.type === "text";
  const isPlan = module.type === "plan";
  const isChart = module.type === "chart";
  const isImage = module.type === "image";
  const isDrawing = module.type === "drawing";
  const isChecklist = module.type === "checklist";
  const isNote = module.type === "note";
  const isFrame = module.type === "frame";
  const noteColor = isNote ? toNote(module.content).color : "";
  const frame = isFrame ? toFrame(module.content) : null;

  const onPointerDown = (e) => {
    if (e.button !== 0 || e.target.closest("button")) return;
    const stays = onSelect(module.id, e.shiftKey);
    if (!stays || e.target.closest("input, textarea, label, .tiptap")) return;

    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const zoom = el.getBoundingClientRect().width / el.offsetWidth;
    drag.current = { x: e.clientX, y: e.clientY, zoom };
    onGrab(module.id, e.shiftKey);
  };

  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    onMove((e.clientX - d.x) / d.zoom, (e.clientY - d.y) / d.zoom);
    drag.current = { ...d, x: e.clientX, y: e.clientY };
  };

  const stop = () => {
    if (drag.current) onDrop();
    drag.current = null;
  };

  const startResize = (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const el = e.currentTarget.closest("[data-module-id]");
    const zoom = el.getBoundingClientRect().width / el.offsetWidth;
    resize.current = { x: e.clientX, y: e.clientY, width: el.offsetWidth, height: el.offsetHeight, zoom };
  };

  const onResize = (e) => {
    const r = resize.current;
    if (!r) return;
    setSize({
      width: Math.max(MIN_WIDTH, r.width + (e.clientX - r.x) / r.zoom),
      height: Math.max(MIN_HEIGHT, r.height + (e.clientY - r.y) / r.zoom),
    });
  };

  const stopResize = () => {
    if (resize.current) onSize(module.id, size);
    resize.current = null;
  };

  // follow undo and redo
  useEffect(() => setSize(module.size ?? defaultSize(module, baseWidth)), [module.size, baseWidth]);

  const removeButton = (
    <button
      aria-label="Remove module"
      onClick={() => onRemove(module.id)}
      className={`absolute right-2 top-2 z-10 text-neutral-500 opacity-0 hover:text-white group-hover:opacity-100 ${
        isImage ? "rounded-full bg-black/60 p-1" : ""
      }`}
    >
      <X size={14} />
    </button>
  );

  const saved = { content: module.content, onContent: (next) => onContent(module.id, next) };

  const content = () => {
    if (isText) return <TextEditor id={module.id} onEditor={onEditor} {...saved} />;
    if (isPlan) return <PlanModule id={module.id} onEditor={onEditor} {...saved} />;
    if (isChart) return <ChartModule id={module.id} onEditor={onEditor} {...saved} />;
    if (isImage) return <ImageModule image={module.image} />;
    if (isChecklist)
      return <ChecklistModule id={module.id} onEditor={onEditor} onRemove={() => onRemove(module.id)}
        onDuplicate={() => onDuplicate(module.id)} {...saved} />;
    if (isDrawing)
      return <div className="[&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: toSvg(module.drawing) }} />;
    if (isNote)
      return <NoteModule id={module.id} onEditor={onEditor} onRemove={() => onRemove(module.id)}
        onDuplicate={() => onDuplicate(module.id)} {...saved} />;
    if (isFrame)
      return <FrameModule id={module.id} onEditor={onEditor} onRemove={() => onRemove(module.id)}
        count={count} actions={frameActions} {...saved} />;
    return null;
  };

  return (
    <motion.div
      data-module-id={module.id}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stop}
      onPointerCancel={stop}
      initial={{ x: module.x, y: module.y }}
      animate={{ x: module.x, y: module.y }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
      transition={{ type: "spring", stiffness: 600, damping: 45 }}
      style={{ width: size.width, minHeight: size.height }}
      className={`group absolute left-0 top-0 cursor-default ${isImage || isDrawing ? "p-1.5" : "p-4"}`}
    >
      <motion.div
        className={`absolute bg-panel shadow-lg shadow-black/40 ring-1 transition-shadow ${
          selected ? "ring-white/50" : "ring-transparent"
        } ${isDrawing || isFrame ? "!bg-transparent !shadow-none" : ""}`}
        initial={{ top: "36%", bottom: "36%", left: "32%", right: "32%", borderRadius: 40, opacity: 0 }}
        animate={{ top: "0%", bottom: "0%", left: "0%", right: "0%", borderRadius: radius, opacity: 1 }}
        transition={{ ...morph, opacity: { duration: 0.15 } }}
      >
        {noteColor && (
          <span className="absolute inset-0 rounded-[inherit] opacity-25 transition-colors duration-300" style={{ background: noteColor }} />
        )}
        {frame && (
          <span className="absolute inset-0 rounded-[inherit] border transition-colors duration-200"
            style={{
              borderStyle: frame.dashed && !highlight ? "dashed" : "solid",
              borderColor: `color-mix(in srgb, ${frame.color} ${highlight ? 90 : 40}%, transparent)`,
              background: `color-mix(in srgb, ${frame.color} ${highlight ? 16 : 6}%, transparent)`,
            }} />
        )}
      </motion.div>

      {removeButton}

      <motion.div
        className="relative"
        initial={{ opacity: 0, scale: 0.9, filter: "blur(10px)" }}
        animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
        transition={{ delay: 0.12, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        {content()}
      </motion.div>

      <button
        aria-label="Resize module"
        onPointerDown={startResize}
        onPointerMove={onResize}
        onPointerUp={stopResize}
        onPointerCancel={stopResize}
        onDoubleClick={() => { setSize(defaultSize(module, baseWidth)); onSize(module.id, undefined); }}
        className={`absolute bottom-1 right-1 cursor-nwse-resize touch-none p-1 text-neutral-500 transition-opacity hover:text-white group-hover:opacity-100 ${
          selected ? "opacity-100" : "opacity-0"
        }`}
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M9 1a8 8 0 0 1-8 8" />
        </svg>
      </button>
    </motion.div>
  );
}