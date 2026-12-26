import { useEffect, useRef } from "react";

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2;
const SMOOTHNESS = 50; // panning and zoom
const GLIDE = 280; // slide after release
const BOX_SMOOTHNESS = 35; // selection box stretch

const isTyping = (el) =>
  el?.isContentEditable || el?.matches("textarea, input:not([type=checkbox])");

export default function Canvas({ children, onSelectStart, onSelect, apiRef, options }) {
  const opts = useRef(options);
  opts.current = options;
  const canvasRef = useRef(null);
  const layerRef = useRef(null);
  const boxRef = useRef(null);
  const view = useRef({ x: 0, y: 0, zoom: 1 });
  const target = useRef({ x: 0, y: 0, zoom: 1 });
  const callbacks = useRef({});
  callbacks.current = { onSelectStart, onSelect };

  useEffect(() => {
    const el = canvasRef.current;
    const velocity = { x: 0, y: 0 };
    let pan = null;
    let box = null;
    let space = false;
    let frame = 0;
    let time = 0;

    const setCursor = () => {
      el.style.cursor = pan ? "grabbing" : space ? "grab" : "default";
    };

    const render = () => {
      const { x, y, zoom } = view.current;
      const { grid, gridGap, gridColor } = opts.current;
      const size = gridGap * zoom;
      const dot = Math.max(0.6, zoom);
      el.style.backgroundImage =
        grid === "none" ? "none"
        : grid === "lines" ? `linear-gradient(${gridColor} 1px, transparent 1px), linear-gradient(90deg, ${gridColor} 1px, transparent 1px)`
        : `radial-gradient(circle, ${gridColor} ${dot}px, transparent ${dot + 0.5}px)`;
      el.style.backgroundSize = `${size}px ${size}px`;
      el.style.backgroundPosition = `${x}px ${y}px`;
      layerRef.current.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;

      if (box) {
        Object.assign(boxRef.current.style, {
          left: `${Math.min(box.ax, box.x)}px`,
          top: `${Math.min(box.ay, box.y)}px`,
          width: `${Math.abs(box.x - box.ax)}px`,
          height: `${Math.abs(box.y - box.ay)}px`,
        });
      }
    };

    const tick = (now) => {
      const dt = Math.max(0, Math.min(now - time, 32));
      time = now;
      const v = view.current;
      const t = target.current;

      if (!pan) {
        t.x += velocity.x * dt;
        t.y += velocity.y * dt;
        const decay = Math.exp(-dt / GLIDE);
        velocity.x *= decay;
        velocity.y *= decay;
        if (Math.hypot(velocity.x, velocity.y) < 0.01) velocity.x = velocity.y = 0;
      }

      const ease = 1 - Math.exp(-dt / SMOOTHNESS);
      v.x += (t.x - v.x) * ease;
      v.y += (t.y - v.y) * ease;
      v.zoom += (t.zoom - v.zoom) * ease;

      let boxMoving = false;
      if (box) {
        const k = 1 - Math.exp(-dt / BOX_SMOOTHNESS);
        box.x += (box.tx - box.x) * k;
        box.y += (box.ty - box.y) * k;
        boxMoving = Math.hypot(box.tx - box.x, box.ty - box.y) > 0.1;
      }

      const settled =
        !boxMoving && !velocity.x && !velocity.y &&
        Math.abs(t.x - v.x) < 0.1 && Math.abs(t.y - v.y) < 0.1 && Math.abs(t.zoom - v.zoom) < 0.001;

      if (settled) Object.assign(v, t);
      render();
      frame = settled ? 0 : requestAnimationFrame(tick);
    };

    const start = () => {
      if (frame) return;
      time = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const point = (e) => {
      const rect = el.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const goTo = (x, y, zoom) => {
      Object.assign(target.current, { x, y, zoom });
      velocity.x = velocity.y = 0;
      start();
    };
    const clampZoom = (z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
    const zoomTo = (next) => {
      const t = target.current, zoom = clampZoom(next), ratio = zoom / t.zoom;
      const cx = el.clientWidth / 2, cy = el.clientHeight / 2;
      goTo(cx - (cx - t.x) * ratio, cy - (cy - t.y) * ratio, zoom);
    };
    apiRef.current = {
      zoomBy: (factor) => zoomTo(target.current.zoom * factor),
      reset: () => zoomTo(1),
      redraw: render,
      fit: () => {
        const rects = [...el.querySelectorAll("[data-module-id]")].map((n) => n.getBoundingClientRect());
        if (!rects.length) return goTo(0, 0, 1);
        const base = el.getBoundingClientRect(), v = view.current;
        const l = Math.min(...rects.map((r) => r.left)), r = Math.max(...rects.map((r) => r.right));
        const t = Math.min(...rects.map((r) => r.top)), b = Math.max(...rects.map((r) => r.bottom));
        const w = (r - l) / v.zoom, h = (b - t) / v.zoom;
        const zoom = clampZoom(Math.min((el.clientWidth - 160) / w, (el.clientHeight - 160) / h));
        const mx = ((l + r) / 2 - base.left - v.x) / v.zoom, my = ((t + b) / 2 - base.top - v.y) / v.zoom;
        goTo(el.clientWidth / 2 - mx * zoom, el.clientHeight / 2 - my * zoom, zoom);
      },
    };

    // runs before the modules see the click, so Space works on top of them too
    const onDown = (e) => {
      if (pan || box) return;

      if (e.button === 1 || (e.button === 0 && space)) {
        e.preventDefault();
        e.stopPropagation();
        el.setPointerCapture(e.pointerId);
        pan = { x: e.clientX, y: e.clientY, time: e.timeStamp };
        velocity.x = velocity.y = 0;
        Object.assign(target.current, view.current);
        setCursor();
      } else if (e.button === 0 && e.target === el) {
        document.activeElement?.blur();
        el.setPointerCapture(e.pointerId);
        const p = point(e);
        box = { ax: p.x, ay: p.y, x: p.x, y: p.y, tx: p.x, ty: p.y };
        callbacks.current.onSelectStart(e.shiftKey);
        render();
        boxRef.current.style.opacity = 1;
      }
    };

    const onMove = (e) => {
      if (pan) {
        const dx = e.clientX - pan.x;
        const dy = e.clientY - pan.y;
        const dt = Math.max(e.timeStamp - pan.time, 8);
        velocity.x = velocity.x * 0.5 + (dx / dt) * 0.5;
        velocity.y = velocity.y * 0.5 + (dy / dt) * 0.5;
        target.current.x += dx;
        target.current.y += dy;
        pan = { x: e.clientX, y: e.clientY, time: e.timeStamp };
        start();
      } else if (box) {
        const p = point(e);
        box.tx = p.x;
        box.ty = p.y;

        const rect = el.getBoundingClientRect();
        const left = rect.left + Math.min(box.ax, p.x);
        const right = rect.left + Math.max(box.ax, p.x);
        const top = rect.top + Math.min(box.ay, p.y);
        const bottom = rect.top + Math.max(box.ay, p.y);

        const ids = [...el.querySelectorAll("[data-module-id]")]
          .filter((node) => {
            const r = node.getBoundingClientRect();
            return r.left < right && r.right > left && r.top < bottom && r.bottom > top;
          })
          .map((node) => node.dataset.moduleId);

        callbacks.current.onSelect(ids);
        start();
      }
    };

    const onUp = (e) => {
      if (pan) {
        if (!opts.current.glide || e.timeStamp - pan.time > 80) velocity.x = velocity.y = 0;
        pan = null;
        setCursor();
        start();
      }
      if (box) {
        box = null;
        boxRef.current.style.opacity = 0;
      }
    };

    const onWheel = (e) => {
      e.preventDefault();
      const p = point(e);
      const t = target.current;
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, t.zoom * Math.exp(-e.deltaY * 0.0015 * opts.current.zoomSpeed)));
      const ratio = zoom / t.zoom;
      t.x = p.x - (p.x - t.x) * ratio;
      t.y = p.y - (p.y - t.y) * ratio;
      t.zoom = zoom;
      velocity.x = velocity.y = 0;
      start();
    };

    const onKey = (e) => {
      if (e.code !== "Space" || isTyping(e.target)) return;
      e.preventDefault();
      space = e.type === "keydown";
      setCursor();
    };

    const onBlur = () => {
      space = false;
      setCursor();
    };

    el.addEventListener("pointerdown", onDown, true);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", onBlur);
    render();

    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointerdown", onDown, true);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  useEffect(() => { apiRef.current.redraw(); }, [options]);

  return (
    <div ref={canvasRef} className="relative h-full w-full touch-none select-none overflow-hidden bg-canvas">
      <div ref={layerRef} className="absolute left-0 top-0 origin-top-left">
        {children}
      </div>
      <div
        ref={boxRef}
        className="pointer-events-none absolute rounded-md border border-white/30 bg-white/5 opacity-0 transition-opacity duration-200"
      />
    </div>
  );
}