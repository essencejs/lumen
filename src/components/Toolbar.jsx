import { AnimatePresence, motion } from "motion/react";
import { Pointer, Type, SquarePlus, Spline, ChartLine, StickyNote, ListChecks, Scan, Image, Pencil } from "lucide-react";
import TextToolbar from "./TextToolbar";
import PlanToolbar from "./PlanToolbar";
import LineToolbar from "./LineToolbar";
import ChartToolbar from "./ChartToolbar";
import DrawToolbar from "./DrawToolbar";
import ChecklistToolbar from "./ChecklistToolbar";
import NoteToolbar from "./NoteToolbar";
import FrameToolbar from "./FrameToolbar";

const tools = [
  { id: "select", label: "Select", icon: Pointer },
  { id: "text", label: "Text", icon: Type },
  { id: "draw", label: "Draw", icon: Pencil },
  { id: "image", label: "Image", icon: Image },
  { id: "plan", label: "New plan", icon: SquarePlus },
  { id: "connect", label: "Connect", icon: Spline },
  { id: "chart", label: "Chart", icon: ChartLine },
  { id: "note", label: "Sticky note", icon: StickyNote },
  { id: "checklist", label: "Checklist", icon: ListChecks },
  { id: "frame", label: "Frame", icon: Scan },
];

const panels = { plan: PlanToolbar, line: LineToolbar, chart: ChartToolbar, drawing: DrawToolbar, checklist: ChecklistToolbar, note: NoteToolbar, frame: FrameToolbar };
const counts = { plan: 8, line: 10, text: 10, chart: 11, drawing: 11, checklist: 10, note: 10, frame: 10 };

// 40px per button, 4px gaps, 6px padding
const heightFor = (count) => count * 44 + 8;

export default function Toolbar({ active, onPick, editor, editorId }) {
  // the text editor has no "kind", so it falls back to text
  const count = !editor ? tools.length : counts[editor.kind ?? "text"];
  const Panel = panels[editor?.kind] ?? TextToolbar;

  return (
    <div className="pointer-events-none absolute inset-y-0 left-4 z-10 flex items-center">
      <motion.aside
        className="pointer-events-auto relative w-[52px] rounded-[26px] bg-panel/50 p-1 backdrop-blur-xl "
        initial={false}
        animate={{ height: heightFor(count) }}
        transition={{ type: "spring", visualDuration: 0.4, bounce: 0.25 }}
      >
        <AnimatePresence initial={false}>
          <motion.div
            key={editor ? editorId : "tools"}
            className="absolute left-1.5 top-1.5"
            initial={{ opacity: 0, scale: 0.8, filter: "blur(8px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.8, filter: "blur(8px)", pointerEvents: "none" }}
            transition={{ duration: 0.22 }}
          >
            {editor ? (
              <Panel editor={editor} />
            ) : (
              <div className="flex flex-col gap-1">
                {tools.map(({ id, label, icon: Icon }) => (
                  <motion.button
                    key={id}
                    data-tool={id}
                    title={label}
                    aria-label={label}
                    onClick={() => onPick(id)}
                    whileTap={{ scale: 0.88 }}
                    className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                      active === id ? "bg-[#262626] text-white" : "text-neutral-500 hover:text-neutral-200"
                    }`}
                  >
                    <Icon size={18} />
                  </motion.button>
                ))}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </motion.aside>
    </div>
  );
}