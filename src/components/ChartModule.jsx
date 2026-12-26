import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus, X } from "lucide-react";

const spring = { type: "spring", visualDuration: 0.5, bounce: 0.25 };
const row = (label, value) => ({ id: crypto.randomUUID(), label, value });
const field = "min-w-0 rounded bg-white/5 px-2 py-1 text-xs outline-none";

function curve(points, smooth) {
  return points.reduce((d, p, i) => {
    if (!i) return `M${p.x},${p.y}`;
    const a = points[i - 1];
    const before = points[i - 2] ?? a;
    const after = points[i + 1] ?? p;
    const c1 = smooth
      ? [a.x + (p.x - before.x) / 6, a.y + (p.y - before.y) / 6]
      : [a.x + (p.x - a.x) / 3, a.y + (p.y - a.y) / 3];
    const c2 = smooth
      ? [p.x - (after.x - a.x) / 6, p.y - (after.y - a.y) / 6]
      : [p.x - (p.x - a.x) / 3, p.y - (p.y - a.y) / 3];
    return `${d} C${c1} ${c2} ${p.x},${p.y}`;
  }, "");
}

export default function ChartModule({ id, onEditor, content, onContent }) {
  const [fallback] = useState(() => ({
    title: "", type: "line", color: "#60a5fa", smooth: true, values: false, grid: true, editing: false,
    data: [row("Mon", 12), row("Tue", 19), row("Wed", 8), row("Thu", 24), row("Fri", 17)],
  }));
  const chart = content ?? fallback;
  const setChart = (next) => onContent((old) => (typeof next === "function" ? next(old ?? fallback) : next));

  useEffect(() => {
    onEditor(id, { kind: "chart", chart, setChart });
    return () => onEditor(id, null);
  }, [id, onEditor, chart]);

  const set = (patch) => setChart((c) => ({ ...c, ...patch }));
  const { data, type, color } = chart;

  const nums = data.map((d) => Number(d.value) || 0);
  const max = Math.max(1, ...nums);
  const min = Math.min(0, ...nums);
  const slot = 200 / data.length;
  const y = (v) => 90 - ((v - min) / (max - min)) * 78;
  const points = nums.map((v, i) => ({ x: slot * (i + 0.5), y: y(v), v }));
  const line = curve(points, chart.smooth);
  const area = `${line} L${points.at(-1).x},${y(0)} L${points[0].x},${y(0)} Z`;

  const total = nums.reduce((sum, v) => sum + Math.max(0, v), 0) || 1;
  let used = 0;
  const slices = data.map((d, i) => {
    const share = (Math.max(0, nums[i]) / total) * 100;
    const slice = { ...d, share, start: used, shade: 1 - (i / data.length) * 0.75 };
    used += share;
    return slice;
  });

  const edit = (rowId, patch) => set({ data: data.map((d) => (d.id === rowId ? { ...d, ...patch } : d)) });

  // pasting "label, number" lines replaces the data
  const paste = (e) => {
    const rows = e.clipboardData.getData("text").trim().split(/\r?\n/)
      .map((l) => l.split(/[\t,;]/))
      .filter(([, v]) => v?.trim() && !isNaN(v))
      .map(([label, v]) => row(label.trim(), Number(v)));
    if (!rows.length) return;
    e.preventDefault();
    set({ data: rows });
  };

  return (
    <div>
      <input value={chart.title} onChange={(e) => set({ title: e.target.value })} placeholder="Chart"
        className="mb-2 w-full bg-transparent pr-6 text-sm font-semibold outline-none placeholder:text-neutral-600" />

      <AnimatePresence mode="popLayout" initial={false}>
        <motion.svg
          key={type === "area" ? "line" : type}
          viewBox="0 0 200 100"
          className="w-full overflow-visible"
          initial={{ opacity: 0, scale: 0.85, filter: "blur(8px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          exit={{ opacity: 0, scale: 0.9, filter: "blur(8px)" }}
          transition={{ duration: 0.3 }}
        >
          {chart.grid && type !== "donut" &&
            [12, 38, 64, 90].map((gy) => <line key={gy} x1="0" x2="200" y1={gy} y2={gy} stroke="#262626" />)}

          {(type === "line" || type === "area") && (
            <>
              <motion.path fill={color} initial={false}
                animate={{ d: area, opacity: type === "area" ? 0.22 : 0 }} transition={spring} />
              <motion.path fill="none" stroke={color} strokeWidth="2" strokeLinecap="round"
                initial={{ d: line, pathLength: 0 }} animate={{ d: line, pathLength: 1 }} transition={spring} />
              {points.map((p, i) => (
                <motion.circle key={data[i].id} r="2.5" fill={color}
                  initial={false} animate={{ cx: p.x, cy: p.y }} transition={spring} />
              ))}
            </>
          )}

          {type === "bar" && points.map((p, i) => (
            <motion.rect key={data[i].id} x={p.x - slot * 0.3} width={slot * 0.6} rx="3" fill={color}
              initial={{ y: y(0), height: 0 }}
              animate={{ y: Math.min(p.y, y(0)), height: Math.abs(y(0) - p.y) }}
              transition={{ ...spring, delay: i * 0.04 }} />
          ))}

          {type === "donut" && (
            <g transform="rotate(-90 100 50)">
              {slices.map((s) => (
                <motion.circle key={s.id} cx="100" cy="50" r="38" fill="none" stroke={color}
                  strokeOpacity={s.shade} strokeWidth="16" pathLength="100"
                  initial={{ strokeDasharray: "0 100", strokeDashoffset: 0 }}
                  animate={{ strokeDasharray: `${Math.max(0, s.share - 0.8)} ${100 - Math.max(0, s.share - 0.8)}`, strokeDashoffset: -s.start }}
                  transition={spring} />
              ))}
            </g>
          )}

          {chart.values && type !== "donut" && points.map((p, i) => (
            <text key={data[i].id} x={p.x} y={p.y - 5} textAnchor="middle" fontSize="8" fill="white">{p.v}</text>
          ))}
        </motion.svg>
      </AnimatePresence>

      <div className="mt-1 flex flex-wrap justify-around gap-x-2 text-[10px] text-neutral-500">
        {slices.map((s) => (
          <span key={s.id} className="flex items-center gap-1">
            {type === "donut" && <i className="h-2 w-2 rounded-full" style={{ background: color, opacity: s.shade }} />}
            {s.label}
            {type === "donut" && chart.values && ` ${Math.round(s.share)}%`}
          </span>
        ))}
      </div>

      <button onClick={() => set({ editing: !chart.editing })}
        className="mt-2 rounded bg-white/5 px-2 py-1 text-[11px] text-neutral-400 hover:bg-white/10">
        {chart.editing ? "Done" : "Edit data"}
      </button>

      <AnimatePresence>
        {chart.editing && (
          <motion.div className="overflow-hidden" initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring}>
            <div className="space-y-1 pt-2">
              {data.map((d) => (
                <div key={d.id} className="flex gap-1">
                  <input value={d.label} placeholder="Label" onPaste={paste}
                    onChange={(e) => edit(d.id, { label: e.target.value })} className={`${field} flex-1`} />
                  <input type="number" value={d.value} placeholder="0"
                    onChange={(e) => edit(d.id, { value: e.target.value })} className={`${field} w-16`} />
                  <button aria-label="Delete row" disabled={data.length === 1}
                    onClick={() => set({ data: data.filter((r) => r.id !== d.id) })}
                    className="px-1 text-neutral-500 hover:text-white disabled:opacity-30">
                    <X size={12} />
                  </button>
                </div>
              ))}
              <button onClick={() => set({ data: [...data, row("", 0)] })}
                className="flex items-center gap-1 py-1 text-xs text-neutral-400 hover:text-white">
                <Plus size={12} /> Add row
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}