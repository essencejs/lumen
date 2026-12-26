import { motion } from "motion/react";
import { Plus, Calendar, Flag, CheckCheck, EyeOff, ArrowDownUp, Trash2, Eraser } from "lucide-react";

export default function PlanToolbar({ editor }) {
  const { plan, setPlan, newTask } = editor;
  const current = plan.tasks.find((t) => t.id === plan.active) ?? plan.tasks.at(-1);
  const setTasks = (change) =>
    setPlan((p) => {
      const tasks = change(p.tasks);
      return { ...p, tasks: tasks.length ? tasks : [newTask()] };
    });

  const actions = [
    ["Add task", Plus, () => {
      const task = newTask();
      setPlan((p) => ({ ...p, active: task.id, tasks: [...p.tasks, task] }));
    }],
    ["Due date", Calendar, () => document.getElementById(`due-${current.id}`)?.click()],
    ["High priority", Flag, () =>
      setTasks((list) => list.map((t) => (t.id === current.id ? { ...t, high: !t.high } : t))), current.high],
    ["Complete all", CheckCheck, () => {
      const done = !plan.tasks.every((t) => t.done);
      setTasks((list) => list.map((t) => ({ ...t, done })));
    }],
    ["Hide completed", EyeOff, () => setPlan((p) => ({ ...p, hideDone: !p.hideDone })), plan.hideDone],
    ["Sort by due date", ArrowDownUp, () =>
      setTasks((list) => list.toSorted((a, b) => (a.due || "9999").localeCompare(b.due || "9999")))],
    ["Delete task", Trash2, () => setTasks((list) => list.filter((t) => t.id !== current.id))],
    ["Clear completed", Eraser, () => setTasks((list) => list.filter((t) => !t.done))],
  ];

  return (
    <div className="flex flex-col gap-1">
      {actions.map(([label, Icon, run, on]) => (
        <motion.button
          key={label}
          title={label}
          aria-label={label}
          whileTap={{ scale: 0.88 }}
          onPointerDown={(e) => e.preventDefault()}
          onClick={run}
          className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
            on ? "bg-[#262626] text-white" : "text-neutral-400 hover:bg-white/5 hover:text-white"
          }`}
        >
          <Icon size={18} />
        </motion.button>
      ))}
    </div>
  );
}