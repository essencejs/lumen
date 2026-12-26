import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { animate, motion, useReducedMotionConfig } from "motion/react";
import { Flag, GripVertical } from "lucide-react";
import Toggle from "./Toggle";

const colors = ["#ffffff", "#60a5fa", "#4ade80", "#fbbf24", "#f472b6"];
const spring = { type: "spring", visualDuration: 0.4, bounce: 0.2 };
const blank = (id = crypto.randomUUID()) => ({ id, text: "", done: false });

// older checklists only stored which of three fixed tasks were ticked
function toList(content) {
  if (content?.items) return content;
  const items = content
    ? ["First task", "Second task", "Third task"].map((text, i) => ({ id: `task-${i}`, text, done: Boolean(content[i]) }))
    : [blank("task-0")];
  return { title: "", items, hideDone: false, color: colors[0] };
}

// completed tasks show at the bottom; their real place is kept, so unticking sends them back
const inOrder = ({ items, hideDone }) => [...items.filter((t) => !t.done), ...(hideDone ? [] : items.filter((t) => t.done))];

// reorders one group (open or done) without disturbing the other
const regroup = (items, group) => {
  const next = [...group];
  return items.map((t) => (t.done === group[0].done ? next.shift() : t));
};

export default function ChecklistModule({ id, content, onContent, onEditor, onRemove, onDuplicate }) {
  const data = useMemo(() => toList(content), [content]);
  const [active, setActive] = useState(null); // the task the toolbar acts on
  const [dragging, setDragging] = useState(null);
  const reduced = useReducedMotionConfig();

  const rows = useRef(new Map());
  const inputs = useRef(new Map());
  const tops = useRef(null);
  const drag = useRef(null);
  const wantFocus = useRef(null);
  const settleDelay = useRef(0);
  const latest = useRef();
  latest.current = { data, onContent, onRemove, onDuplicate };

  const update = useCallback((change) => latest.current.onContent((old) => change(toList(old))), []);
  const setItems = (change) =>
    update((list) => {
      const items = change(list.items);
      return { ...list, items: items.length ? items : [blank()] };
    });
  const patch = (taskId, values) => setItems((items) => items.map((t) => (t.id === taskId ? { ...t, ...values } : t)));

  const visible = inOrder(data);
  const done = data.items.filter((t) => t.done).length;
  const current = data.items.find((t) => t.id === active) ?? data.items.filter((t) => !t.done).at(-1) ?? data.items.at(-1);

  const addAfter = (afterId) => {
    const task = blank();
    setItems((items) => {
      const at = items.findIndex((t) => t.id === afterId);
      return items.toSpliced(at < 0 ? items.length : at + 1, 0, task);
    });
    setActive(task.id);
    wantFocus.current = task.id;
  };

  const step = (taskId, by) => {
    const task = data.items.find((t) => t.id === taskId);
    const group = data.items.filter((t) => t.done === task.done);
    const from = group.indexOf(task);
    const to = from + by;
    if (to < 0 || to >= group.length) return;
    setItems((items) => regroup(items, group.toSpliced(from, 1).toSpliced(to, 0, task)));
    wantFocus.current = taskId;
  };

  const onKeyDown = (e, task) => {
    if (e.nativeEvent.isComposing) return;
    const at = visible.findIndex((t) => t.id === task.id);
    const focus = (t) => t && inputs.current.get(t.id)?.focus({ preventScroll: true });
    if (e.key === "Enter") {
      e.preventDefault();
      addAfter(task.id);
    } else if (e.key === "Backspace" && !task.text && data.items.length > 1) {
      e.preventDefault();
      wantFocus.current = (visible[at - 1] ?? visible[at + 1])?.id;
      setItems((items) => items.filter((t) => t.id !== task.id));
    } else if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      step(task.id, e.key === "ArrowUp" ? -1 : 1);
    } else if (e.key === "ArrowUp" && e.target.selectionStart === 0) {
      e.preventDefault();
      focus(visible[at - 1]);
    } else if (e.key === "ArrowDown" && e.target.selectionStart === task.text.length) {
      e.preventDefault();
      focus(visible[at + 1]);
    } else if (e.key === "Escape") e.target.blur();
  };

  // drag by the grip. Positions use offsetTop, so it stays accurate at any canvas zoom.
  const startDrag = (e, task) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = rows.current.get(task.id);
    const zoom = el.getBoundingClientRect().width / el.offsetWidth;
    drag.current = { id: task.id, from: e.clientY, top: el.offsetTop, y: 0, zoom };
    setDragging(task.id);

    const move = (event) => {
      const d = drag.current;
      d.y = (event.clientY - d.from) / d.zoom;
      const { items } = latest.current.data;
      const me = items.find((t) => t.id === d.id);
      const group = items.filter((t) => t.done === me.done);
      const others = group.filter((t) => t !== me);
      const middle = d.top + d.y + el.offsetHeight / 2;
      const index = others.filter((t) => {
        const row = rows.current.get(t.id);
        return row.offsetTop + row.offsetHeight / 2 < middle;
      }).length;
      if (index !== group.indexOf(me)) setItems((list) => regroup(list, others.toSpliced(index, 0, me)));
      el.style.transform = `translateY(${d.top + d.y - el.offsetTop}px)`;
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      const offset = drag.current.top + drag.current.y - el.offsetTop;
      drag.current = null;
      setDragging(null);
      animate(el, { y: [offset, 0] }, reduced ? { duration: 0 } : spring);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  // glide rows from where they were to where they are now
  useLayoutEffect(() => {
    const before = tops.current;
    const now = new Map();
    for (const { id: taskId } of visible) {
      const el = rows.current.get(taskId);
      now.set(taskId, el.offsetTop);
      const d = drag.current;
      if (d?.id === taskId) el.style.transform = `translateY(${d.top + d.y - el.offsetTop}px)`;
      else if (before && !reduced) {
        if (!before.has(taskId)) animate(el, { opacity: [0, 1], y: [-6, 0] }, spring);
        else if (before.get(taskId) !== el.offsetTop) {
          const delta = before.get(taskId) - el.offsetTop;
          el.style.transform = `translateY(${delta}px)`;
          animate(el, { y: [delta, 0] }, { ...spring, delay: settleDelay.current });
        }
      }
    }
    tops.current = now;
    settleDelay.current = 0;

    const input = inputs.current.get(wantFocus.current);
    if (input) {
      input.focus({ preventScroll: true });
      input.setSelectionRange(input.value.length, input.value.length);
      wantFocus.current = null;
    }
  });

  // hand the toolbar its controls
  useEffect(() => {
    onEditor(id, {
      kind: "checklist",
      color: data.color,
      hideDone: data.hideDone,
      high: Boolean(current.high),
      allDone: done === data.items.length,
      add: () => addAfter(current.id),
      priority: () => patch(current.id, { high: !current.high }),
      checkAll: () => setItems((items) => items.map((t) => ({ ...t, done: !items.every((i) => i.done) }))),
      sort: () => setItems((items) => items.toSorted((a, b) => Boolean(b.high) - Boolean(a.high))),
      toggleHidden: () => update((list) => ({ ...list, hideDone: !list.hideDone })),
      nextColor: () => update((list) => ({ ...list, color: colors[(colors.indexOf(list.color) + 1) % colors.length] })),
      removeTask: () => {
        setActive(null);
        setItems((items) => items.filter((t) => t.id !== current.id));
      },
      clearDone: () => setItems((items) => items.filter((t) => !t.done)),
      duplicate: () => latest.current.onDuplicate(),
      remove: () => latest.current.onRemove(),
    });
  }, [id, data, active]);

  const started = data.items.length > 1 || data.items[0].text;

  return (
    <div>
      <div className="flex items-center gap-2 pr-5">
        <input aria-label="Checklist title" value={data.title} placeholder="Checklist"
          onChange={(e) => update((list) => ({ ...list, title: e.target.value }))}
          className="min-w-0 flex-1 select-text bg-transparent text-sm font-medium outline-none placeholder:text-neutral-400" />
        {started && <span className="text-xs tabular-nums text-neutral-500">{done}/{data.items.length}</span>}
      </div>

      <div role="progressbar" aria-label="Completed" aria-valuemin={0} aria-valuemax={data.items.length} aria-valuenow={done}
        className="mb-2 mt-2 h-0.5 overflow-hidden rounded-full bg-white/10">
        <motion.div className="h-full rounded-full" style={{ background: data.color }}
          initial={false} animate={{ width: `${(done / data.items.length) * 100}%` }} transition={spring} />
      </div>

      <ul className="relative -mx-2">
        {visible.map((task) => (
          <li key={task.id} ref={(el) => (el ? rows.current.set(task.id, el) : rows.current.delete(task.id))}
            className={`group/task relative flex items-start gap-2 rounded-lg py-1 pl-2 pr-1 ${
              dragging === task.id ? "z-10 bg-neutral-800 shadow-lg shadow-black/40" : "focus-within:bg-white/[0.04]"
            }`}>
            <Toggle label={task.text || "Task done"} on={task.done} color={data.color}
              onChange={(checked) => {
                settleDelay.current = 0.3; // let the line draw before the row moves
                setActive(task.id);
                patch(task.id, { done: checked });
              }} />

            {/* the hidden copy of the text sizes the box, and carries the line that strikes it out */}
            <div className={`grid min-w-0 flex-1 grid-cols-1 pt-0.5 transition-colors duration-300 ${task.done ? "text-neutral-500" : ""}`}>
              <span aria-hidden className="pointer-events-none whitespace-pre-wrap break-words text-sm text-transparent [grid-area:1/1]">
                <span className="box-decoration-clone bg-no-repeat transition-[background-size] duration-300"
                  style={{ backgroundImage: "linear-gradient(#737373, #737373)", backgroundPosition: "0 55%", backgroundSize: `${task.done ? 100 : 0}% 1px` }}>
                  {task.text || " "}
                </span>
              </span>
              <textarea rows={1} value={task.text} placeholder="To-do" aria-label="Task"
                ref={(el) => (el ? inputs.current.set(task.id, el) : inputs.current.delete(task.id))}
                onFocus={() => setActive(task.id)}
                onChange={(e) => patch(task.id, { text: e.target.value.replace(/\n/g, " ") })}
                onKeyDown={(e) => onKeyDown(e, task)}
                className="h-full w-full min-w-0 select-text resize-none overflow-hidden break-words bg-transparent p-0 text-sm outline-none [grid-area:1/1] placeholder:text-neutral-600" />
            </div>

            {task.high && <Flag size={12} aria-label="High priority" className="mt-1.5 shrink-0 fill-red-400 text-red-400" />}
            <button aria-label="Drag to reorder" title="Drag to reorder" onPointerDown={(e) => startDrag(e, task)}
              className="mt-[5px] shrink-0 cursor-grab touch-none text-neutral-600 opacity-0 outline-none hover:text-white focus-visible:opacity-100 group-hover/task:opacity-100 active:cursor-grabbing">
              <GripVertical size={14} />
            </button>
          </li>
        ))}
      </ul>

      {data.hideDone && done > 0 && (
        <button onClick={() => update((list) => ({ ...list, hideDone: false }))} className="mt-1 text-xs text-neutral-500 hover:text-white">
          {done} completed hidden
        </button>
      )}
    </div>
  );
}