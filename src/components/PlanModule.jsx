import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import DatePicker from "./DatePicker";
import Toggle from "./Toggle";

const newTask = () => ({ id: crypto.randomUUID(), text: "", done: false, due: "", high: false });

const pop = { type: "spring", visualDuration: 0.45, bounce: 0.35 };
const soft = { duration: 0.35, ease: "easeOut" };

export default function PlanModule({ id, onEditor, content, onContent }) {
  const [fallback] = useState(() => ({ title: "", tasks: [newTask()], active: null, hideDone: false }));
  const plan = content ?? fallback;
  const setPlan = (next) => onContent((old) => (typeof next === "function" ? next(old ?? fallback) : next));

  useEffect(() => {
    onEditor(id, { kind: "plan", plan, setPlan, newTask });
    return () => onEditor(id, null);
  }, [id, onEditor, plan]);

  useEffect(() => {
    if (plan.active) document.getElementById(`task-${plan.active}`)?.focus();
  }, [plan.active]);

  const update = (taskId, changes) =>
    setPlan((p) => ({ ...p, tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, ...changes } : t)) }));

  const onKeyDown = (e, task, index) => {
    if (e.key === "Enter") {
      const next = newTask();
      setPlan((p) => ({ ...p, active: next.id, tasks: p.tasks.toSpliced(index + 1, 0, next) }));
    }
    if (e.key === "Backspace" && !task.text && plan.tasks.length > 1) {
      e.preventDefault();
      const previous = plan.tasks[index - 1] ?? plan.tasks[index + 1];
      setPlan((p) => ({ ...p, active: previous.id, tasks: p.tasks.filter((t) => t.id !== task.id) }));
    }
  };

  const visible = plan.tasks.filter((t) => !(plan.hideDone && t.done));

  return (
    <div>
      <input
        value={plan.title}
        onChange={(e) => setPlan((p) => ({ ...p, title: e.target.value }))}
        placeholder="New Plan"
        className="mb-3 w-full bg-transparent pr-6 text-base font-semibold outline-none placeholder:text-neutral-600"
      />

      <AnimatePresence initial={false}>
        {visible.map((task) => (
          <motion.div
            key={task.id}
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0, opacity: 0, filter: "blur(8px)", overflow: "hidden" }}
            transition={pop}
          >
            {/* starts shrunk, squeezed and blurred, then comes in */}
            <motion.div
              className="flex origin-left items-start gap-2 pb-2 "
              initial={{ scaleX: 0.6, scaleY: 0.3, y: -14, opacity: 0, filter: "blur(10px)" }}
              animate={{ scaleX: 1, scaleY: 1, y: 0, opacity: 1, filter: "blur(0px)" }}
              transition={{ ...pop, opacity: soft, filter: soft }}
            >
              <Toggle on={task.done} onChange={(done) => update(task.id, { done })} />

              <motion.div
                className="min-w-0 flex-1"
                initial={false}
                animate={{ filter: task.done ? "blur(2.5px)" : "blur(0px)", opacity: task.done ? 0.45 : 1 }}
                whileHover={{ filter: "blur(0px)", opacity: task.done ? 0.8 : 1 }}
                transition={soft}
              >
                <input
                  id={`task-${task.id}`}
                  value={task.text}
                  onFocus={() => setPlan((p) => ({ ...p, active: task.id }))}
                  onChange={(e) => update(task.id, { text: e.target.value })}
                  onKeyDown={(e) => onKeyDown(e, task, plan.tasks.indexOf(task))}
                  placeholder="Add a task..."
                  className={`w-full bg-transparent text-sm outline-none placeholder:text-neutral-600 ${
                    task.done ? "line-through" : task.high ? "text-amber-300" : ""
                  }`}
                />
                <DatePicker id={`due-${task.id}`} value={task.due} onChange={(due) => update(task.id, { due })} />
              </motion.div>
            </motion.div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}