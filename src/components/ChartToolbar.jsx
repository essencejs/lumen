import { motion } from "motion/react";
import { ChartLine, ChartArea, ChartColumn, ChartPie, Palette, Spline, Hash, Grid3x3, Table, ArrowDownWideNarrow, Shuffle } from "lucide-react";

const colors = ["#60a5fa", "#4ade80", "#fbbf24", "#f87171", "#c084fc", "#e5e5e5"];

export default function ChartToolbar({ editor }) {
  const { chart: c, setChart } = editor;
  const set = (patch) => setChart((old) => ({ ...old, ...patch }));

  const actions = [
    ["Line", ChartLine, () => set({ type: "line" }), c.type === "line"],
    ["Area", ChartArea, () => set({ type: "area" }), c.type === "area"],
    ["Bar", ChartColumn, () => set({ type: "bar" }), c.type === "bar"],
    ["Donut", ChartPie, () => set({ type: "donut" }), c.type === "donut"],
    ["Color", Palette, () => set({ color: colors[(colors.indexOf(c.color) + 1) % colors.length] })],
    ["Smooth", Spline, () => set({ smooth: !c.smooth }), c.smooth],
    ["Show values", Hash, () => set({ values: !c.values }), c.values],
    ["Grid", Grid3x3, () => set({ grid: !c.grid }), c.grid],
    ["Edit data", Table, () => set({ editing: !c.editing }), c.editing],
    ["Sort", ArrowDownWideNarrow, () => set({ data: c.data.toSorted((a, b) => b.value - a.value) })],
    ["Random values", Shuffle, () => set({ data: c.data.map((d) => ({ ...d, value: Math.ceil(Math.random() * 30) })) })],
  ];

  return (
    <div className="flex flex-col gap-1">
      {actions.map(([label, Icon, run, on]) => (
        <motion.button key={label} title={label} aria-label={label} whileTap={{ scale: 0.88 }} onClick={run}
          className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
            on ? "bg-[#262626] text-white" : "text-neutral-400 hover:bg-white/5 hover:text-white"
          }`}>
          <Icon size={18} style={label === "Color" ? { color: c.color } : undefined} />
        </motion.button>
      ))}
    </div>
  );
}