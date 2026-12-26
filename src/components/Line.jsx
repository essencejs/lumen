import { useEffect, useRef } from "react";

const SIDES = {
  top: [0.5, 0, 0, -1], right: [1, 0.5, 1, 0],
  bottom: [0.5, 1, 0, 1], left: [0, 0.5, -1, 0],
};
const anchor = (box, side) => {
  const [fx, fy, nx, ny] = SIDES[side];
  return { x: box.x + box.w * fx, y: box.y + box.h * fy, nx, ny };
};
const spring = (p, t, k, c, dt) => {
  p.vx += ((t.x - p.x) * k - p.vx * c) * dt;
  p.vy += ((t.y - p.y) * k - p.vy * c) * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
};

export default function Line({ line, selected, onSelect, onChange }) {
  const svg = useRef(null);
  const els = useRef({});
  const latest = useRef(line);
  latest.current = line;
  const drag = useRef(null);
  const hover = useRef(null);
  const ripple = useRef(null);
  const set = (name) => (el) => { els.current[name] = el; };

  // screen space -> canvas space
  const space = () => {
    const o = svg.current.getBoundingClientRect();
    const zoom = o.width;
    return {
      point: (x, y) => ({ x: (x - o.left) / zoom, y: (y - o.top) / zoom }),
      box: (node) => {
        const r = node.getBoundingClientRect();
        return { x: (r.left - o.left) / zoom, y: (r.top - o.top) / zoom, w: r.width / zoom, h: r.height / zoom };
      },
    };
  };
  const find = (id) => document.querySelector(`[data-module-id="${id}"]`);

  useEffect(() => {
    const still = (p) => ({ x: p.x, y: p.y, vx: 0, vy: 0 });
    const a = still(latest.current.a);
    const b = still(latest.current.a); // starts at A, so the line stretches out
    const mid = still(latest.current.a);
    let frame;
    let last = performance.now();

    const tick = (now) => {
      const dt = Math.max(0, Math.min((now - last) / 1000, 0.032));
      last = now;
      const l = latest.current;
      const { box } = space();

      const resolve = (key) => {
        const end = l[key];
        if (!end.to) return end;
        const node = find(end.to);
        if (!node) {
          onChange(l.id, { [key]: { x: end.x, y: end.y } }); // module was deleted
          return end;
        }
        const p = anchor(box(node), end.side);
        end.x = p.x;
        end.y = p.y;
        return p;
      };
      const ta = resolve("a");
      const tb = resolve("b");
      spring(a, ta, 600, 38, dt);
      spring(b, tb, 600, 38, dt);

      const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      spring(mid, center, 220, l.elastic ? 9 : 30, dt);
      const ox = l.bend.x + (l.elastic ? mid.x - center.x : 0);
      const oy = l.bend.y + (l.elastic ? mid.y - center.y : 0);

      const pull = Math.max(40, Math.hypot(b.x - a.x, b.y - a.y) * 0.4);
      const dir = Math.sign(b.x - a.x) || 1;
      let d;
      if (l.shape === "straight") {
        d = `M${a.x},${a.y} Q${center.x + ox * 2},${center.y + oy * 2} ${b.x},${b.y}`;
      } else if (l.shape === "elbow") {
        const x = center.x + ox;
        d = `M${a.x},${a.y} L${x},${a.y} L${x},${b.y} L${b.x},${b.y}`;
      } else {
        const c1x = a.x + (ta.nx ?? dir) * pull + ox * 1.33;
        const c1y = a.y + (ta.ny ?? 0) * pull + oy * 1.33;
        const c2x = b.x + (tb.nx ?? -dir) * pull + ox * 1.33;
        const c2y = b.y + (tb.ny ?? 0) * pull + oy * 1.33;
        d = `M${a.x},${a.y} C${c1x},${c1y} ${c2x},${c2y} ${b.x},${b.y}`;
      }

      const e = els.current;
      e.path.setAttribute("d", d);
      e.hit.setAttribute("d", d);
      const length = e.path.getTotalLength();
      const half = e.path.getPointAtLength(length / 2);
      const place = (el, p) => { el.setAttribute("cx", p.x); el.setAttribute("cy", p.y); };
      place(e.a, a);
      place(e.b, b);
      place(e.bend, half);
      e.label.setAttribute("x", half.x);
      e.label.setAttribute("y", half.y - 12);

      [0, 1, 2].forEach((i) => {
        place(e[`dot${i}`], e.path.getPointAtLength(((now / 1800 + i / 3) % 1) * length));
      });

      // latch points on the module you're hovering
      const node = hover.current && find(hover.current);
      Object.keys(SIDES).forEach((side) => {
        e[side].style.opacity = node ? 1 : 0;
        if (node) place(e[side], anchor(box(node), side));
      });

      const age = ripple.current ? (now - ripple.current.time) / 450 : 1;
      e.ripple.style.opacity = age < 1 ? 1 - age : 0;
      if (age < 1) {
        place(e.ripple, ripple.current);
        e.ripple.setAttribute("r", 5 + age * 22);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const findLatch = (p, exclude) => {
    const { box } = space();
    for (const node of document.querySelectorAll("[data-module-id]")) {
      const id = node.dataset.moduleId;
      const r = box(node);
      if (id === exclude || p.x < r.x - 28 || p.x > r.x + r.w + 28 || p.y < r.y - 28 || p.y > r.y + r.h + 28) continue;
      const [best] = Object.keys(SIDES)
        .map((side) => ({ to: id, side, ...anchor(r, side) }))
        .sort((m, n) => Math.hypot(m.x - p.x, m.y - p.y) - Math.hypot(n.x - p.x, n.y - p.y));
      return { to: best.to, side: best.side, x: best.x, y: best.y };
    }
  };

  const down = (kind) => (e) => {
    if (e.button !== 0) return;
    document.activeElement?.blur();
    onSelect(line.id, e.shiftKey);
    e.target.setPointerCapture(e.pointerId);
    drag.current = { kind, from: space().point(e.clientX, e.clientY), line };
  };

  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    const p = space().point(e.clientX, e.clientY);
    const dx = p.x - d.from.x;
    const dy = p.y - d.from.y;
    const shift = (end) => (end.to ? end : { x: end.x + dx, y: end.y + dy });

    if (d.kind === "bend") {
      onChange(line.id, { bend: { x: d.line.bend.x + dx, y: d.line.bend.y + dy } });
    } else if (d.kind === "body") {
      onChange(line.id, { a: shift(d.line.a), b: shift(d.line.b) });
    } else {
      const other = d.kind === "a" ? line.b : line.a;
      const latch = findLatch(p, other.to);
      if (latch && latch.to !== hover.current) ripple.current = { ...latch, time: performance.now() };
      hover.current = latch?.to ?? null;
      onChange(line.id, { [d.kind]: latch ?? p });
    }
  };

  const up = () => { drag.current = null; hover.current = null; };

  const handle = `cursor-grab transition-opacity ${selected ? "opacity-100" : "pointer-events-none opacity-0"}`;
  const marker = (name, type) => (
    <marker id={`${name}-${line.id}`} viewBox="0 0 10 10" refX={type === "arrow" ? 9 : 5} refY="5"
      markerWidth="5" markerHeight="5" orient="auto-start-reverse" fill={line.color}>
      {type === "arrow" ? <path d="M0 0L10 5L0 10z" /> : <circle cx="5" cy="5" r="4" />}
    </marker>
  );
  const url = (name, type) => (type === "none" ? undefined : `url(#${name}-${line.id})`);

  return (
    <svg ref={svg} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      className={`absolute left-0 top-0 h-px w-px overflow-visible ${selected ? "z-20" : ""}`}>
      <defs>{marker("start", line.start)}{marker("end", line.end)}</defs>

      <path ref={set("path")} fill="none" stroke={line.color} strokeWidth={line.width}
        strokeLinecap="round" strokeLinejoin="round" strokeDasharray={line.dashed ? "6 8" : undefined}
        markerStart={url("start", line.start)} markerEnd={url("end", line.end)}
        style={{ filter: line.glow ? `drop-shadow(0 0 6px ${line.color})` : "none" }} />
      <path ref={set("hit")} fill="none" stroke="transparent" strokeWidth="18"
        className="cursor-pointer" onPointerDown={down("body")} />

      {[0, 1, 2].map((i) => (
        <circle key={i} ref={set(`dot${i}`)} r={line.width + 1} fill={line.color}
          className="pointer-events-none" style={{ display: line.flow ? "" : "none" }} />
      ))}

      <text ref={set("label")} textAnchor="middle" fill="white" stroke="#0d0d0d" strokeWidth="4"
        paintOrder="stroke" className="pointer-events-none text-xs">{line.label}</text>

      {Object.keys(SIDES).map((side) => (
        <circle key={side} ref={set(side)} r="4" fill="#0d0d0d" stroke="white" className="pointer-events-none opacity-0" />
      ))}
      <circle ref={set("ripple")} fill="none" stroke="white" className="pointer-events-none opacity-0" />

      <circle ref={set("a")} r="6" fill="white" className={handle} onPointerDown={down("a")} />
      <circle ref={set("b")} r="6" fill="white" className={handle} onPointerDown={down("b")} />
      <circle ref={set("bend")} r="4" fill="#0d0d0d" stroke="white" strokeWidth="1.5" className={handle}
        onPointerDown={down("bend")} onDoubleClick={() => onChange(line.id, { bend: { x: 0, y: 0 } })} />
    </svg>
  );
}