import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotionConfig, useTransform } from "motion/react";

const follow = { type: "spring", stiffness: 800, damping: 52, mass: 0.6 };
const settle = { type: "spring", stiffness: 260, damping: 28 };
const elastic = { type: "spring", stiffness: 480, damping: 24 };

// one line: name, a hairline that swells when you touch it, number.
// onHold(true) fires once a real drag is under way, so the modal can get out of the way
export default function Slider({ label, value, min, max, step = 1, unit = "", accent = "#fff", onChange, onHold }) {
  const [held, setHeld] = useState(false);
  const [hover, setHover] = useState(false);
  const reduced = useReducedMotionConfig();
  const toPercent = (v) => Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100));

  const pos = useMotionValue(toPercent(value));
  const stretch = useMotionValue(0); // px pulled past an end
  const dragging = useRef(false);
  const emitted = useRef(value);
  const rect = useRef(null);
  const startX = useRef(0);
  const holdTimer = useRef(null);
  useEffect(() => () => clearTimeout(holdTimer.current), []);

  const move = (to, transition) => (reduced ? pos.jump(to) : animate(pos, to, transition));

  // follow changes from outside (keys, reset); during a drag the pointer is in charge
  useEffect(() => {
    emitted.current = value;
    if (!dragging.current) move(toPercent(value), settle);
  }, [value, min, max]);

  const commit = (n) => {
    const snapped = min + Math.round((n - min) / step) * step;
    const next = Number(Math.min(max, Math.max(min, snapped)).toFixed(2));
    if (next !== emitted.current) {
      emitted.current = next;
      onChange(next);
    }
  };

  const drag = (clientX, transition) => {
    const { left, width } = rect.current;
    const ratio = Math.min(1, Math.max(0, (clientX - left) / width));
    move(ratio * 100, transition); // continuous, even when the value is stepped
    commit(min + ratio * (max - min));
    const over = clientX < left ? clientX - left : clientX > left + width ? clientX - left - width : 0;
    if (!reduced) stretch.set(Math.sign(over) * 10 * (1 - Math.exp(-Math.abs(over) / 60)));
  };

  const release = () => {
    if (!dragging.current) return;
    dragging.current = false;
    setHeld(false);
    clearTimeout(holdTimer.current);
    onHold?.(false);
    move(toPercent(emitted.current), settle);
    animate(stretch, 0, elastic);
  };

  const onKeyDown = (e) => {
    const jumps = {
      ArrowLeft: value - step, ArrowDown: value - step, ArrowRight: value + step, ArrowUp: value + step,
      PageDown: value - step * 10, PageUp: value + step * 10, Home: min, End: max,
    };
    if (!(e.key in jumps)) return;
    e.preventDefault();
    commit(jumps[e.key]);
  };

  const fill = useTransform(pos, (p) => `${p}%`);
  const scaleX = useTransform(stretch, (s) => 1 + Math.abs(s) / (rect.current?.width || 130));
  const originX = useTransform(stretch, (s) => (s < 0 ? 1 : 0));

  return (
    <div data-held={held || undefined}
      className="-mx-3 flex h-10 items-center gap-3 rounded-xl px-3 text-[13px] transition-[opacity,background-color] duration-200 group-data-[peek]/m:opacity-0 data-[held]:!opacity-100 group-data-[peek]/m:data-[held]:bg-[var(--color-panel,#171717)]">
      <span className="w-[108px] shrink-0 text-neutral-400">{label}</span>
      <div
        role="slider" tabIndex={0} aria-label={label}
        aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={`${value}${unit}`}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          rect.current = e.currentTarget.getBoundingClientRect();
          dragging.current = true;
          setHeld(true);
          startX.current = e.clientX;
          holdTimer.current = setTimeout(() => onHold?.(true), 180); // a quick click shouldn't flash
          drag(e.clientX, settle);
        }}
        onPointerMove={(e) => {
          if (!dragging.current) return;
          if (Math.abs(e.clientX - startX.current) > 3) onHold?.(true);
          drag(e.clientX, follow);
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        onKeyDown={onKeyDown}
        className="flex h-full flex-1 cursor-ew-resize touch-none select-none items-center rounded-md outline-none focus-visible:ring-1 focus-visible:ring-white/40"
      >
        <motion.div className="relative w-full overflow-hidden rounded-full bg-white/[0.12]"
          style={{ scaleX, originX }} initial={false}
          animate={{ height: held ? 10 : hover ? 6 : 3 }} transition={elastic}>
          <motion.div className="absolute inset-y-0 left-0" style={{ width: fill, background: accent }} />
        </motion.div>
      </div>
      <span className="w-11 shrink-0 text-right tabular-nums text-neutral-200">{value}{unit}</span>
    </div>
  );
}