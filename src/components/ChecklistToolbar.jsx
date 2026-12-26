import { motion } from "motion/react";
import { Plus, Flag, CheckCheck, ArrowUpNarrowWide, EyeOff, Trash2, Eraser, Copy, X } from "lucide-react";

export default function ChecklistToolbar({ editor }) {
  const actions = [
    ["add", "Add task", Plus, editor.add],
    ["flag", "High priority", Flag, editor.priority, editor.high],
    ["all", editor.allDone ? "Uncheck all" : "Check all", CheckCheck, editor.checkAll],
    ["sort", "Sort by priority", ArrowUpNarrowWide, editor.sort],
    ["hide", "Hide completed", EyeOff, editor.toggleHidden, editor.hideDone],
    ["color", "Change color", null, editor.nextColor],
    ["delete", "Delete task", Trash2, editor.removeTask],
    ["clear", "Clear completed", Eraser, editor.clearDone],
    ["copy", "Duplicate checklist", Copy, editor.duplicate],
    ["remove", "Delete checklist", X, editor.remove],
  ];

  return (
    <div className="flex flex-col gap-1">
      {actions.map(([key, label, Icon, run, on]) => (
        <motion.button
          key={key}
          title={label}
          aria-label={label}
          whileTap={{ scale: 0.88 }}
          onPointerDown={(e) => e.preventDefault()} // keeps the cursor in the task you're on
          onClick={run}
          className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
            on ? "bg-[#262626] text-white" : "text-neutral-400 hover:bg-white/5 hover:text-white"
          }`}
        >
          {Icon ? <Icon size={18} /> : (
            <span className="h-4 w-4 rounded-full ring-1 ring-white/25 transition-colors" style={{ background: editor.color }} />
          )}
        </motion.button>
      ))}
    </div>
  );
}