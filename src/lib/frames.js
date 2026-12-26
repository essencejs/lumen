import { useEffect, useMemo, useRef, useState } from "react";

// A frame holds whatever sits inside it: a module belongs when its middle is within the frame.
// Sizes come from the page; offsetWidth and offsetHeight aren't affected by zoom.
const rectOf = (m) => {
  const el = document.querySelector(`[data-module-id="${m.id}"]`);
  return { x: m.x, y: m.y, w: el?.offsetWidth ?? 224, h: el?.offsetHeight ?? 160 };
};
const area = (r) => r.w * r.h;
const holds = (frame, r) => {
  const x = r.x + r.w / 2;
  const y = r.y + r.h / 2;
  return x > frame.x && x < frame.x + frame.w && y > frame.y && y < frame.y + frame.h;
};

export function membersOf(frame, list) {
  const box = rectOf(frame);
  return list.filter((m) => {
    if (m.id === frame.id) return false;
    const r = rectOf(m);
    return (m.type !== "frame" || area(r) < area(box)) && holds(box, r);
  });
}

const PAD = 16;
const HEADER = 48;
const GAP = 12;

export default function useFrames({ modules, setModules, selected, setSelected, baseWidth }) {
  const followers = useRef(new Set());
  const [grabbed, setGrabbed] = useState(null);
  const [counts, setCounts] = useState({});

  useEffect(() => {
    const request = requestAnimationFrame(() =>
      setCounts(Object.fromEntries(modules.filter((m) => m.type === "frame").map((f) => [f.id, membersOf(f, modules).length])))
    );
    return () => cancelAnimationFrame(request);
  }, [modules]);

  // the frame a dragged module would land in, so it can light up
  const target = useMemo(() => {
    const moving = modules.find((m) => m.id === grabbed);
    if (!moving || moving.type === "frame") return null;
    const r = rectOf(moving);
    const under = modules.filter((f) => f.type === "frame" && holds(rectOf(f), r));
    return under.sort((a, b) => area(rectOf(a)) - area(rectOf(b)))[0]?.id ?? null;
  }, [modules, grabbed]);

  // contents are decided as the drag starts, so a frame doesn't sweep up what it passes over
  const grab = (id, additive) => {
    const ids = additive ? [...selected, id] : selected.includes(id) ? selected : [id];
    const frames = modules.filter((m) => m.type === "frame" && ids.includes(m.id));
    followers.current = new Set(frames.flatMap((f) => membersOf(f, modules)).map((m) => m.id));
    setGrabbed(id);
  };

  const drop = () => {
    followers.current = new Set();
    setGrabbed(null);
  };

  const move = (dx, dy) => {
    const extra = followers.current;
    setModules((list) =>
      list.map((m) => (selected.includes(m.id) || extra.has(m.id) ? { ...m, x: m.x + dx, y: m.y + dy } : m))
    );
  };

  const withFrame = (id, change) =>
    setModules((list) => {
      const frame = list.find((m) => m.id === id);
      return frame ? change(list, frame, rectOf(frame), membersOf(frame, list)) : list;
    });

  const actions = {
    add: (id, type) => {
      const newId = crypto.randomUUID();
      withFrame(id, (list, frame, box, members) => {
        const y = members.length ? Math.max(...members.map((m) => m.y + rectOf(m).h)) + GAP : box.y + HEADER;
        const size = { width: Math.max(box.w, baseWidth + PAD * 2), height: Math.max(box.h, y - box.y + 180 + PAD) };
        return [...list.map((m) => (m.id === id ? { ...m, size } : m)), { id: newId, type, x: box.x + PAD, y }];
      });
      setSelected([newId]);
    },

    // lay the contents out in rows, then make the frame as tall as they need
    tidy: (id) =>
      withFrame(id, (list, frame, box, members) => {
        if (!members.length) return list;
        const nested = new Set(members.filter((m) => m.type === "frame").flatMap((f) => membersOf(f, list)).map((m) => m.id));
        const items = members.filter((m) => !nested.has(m.id)).sort((a, b) => a.y - b.y || a.x - b.x);
        const width = Math.max(box.w, ...items.map((m) => rectOf(m).w + PAD * 2));
        const shifts = new Map();
        let x = PAD;
        let y = HEADER;
        let row = 0;
        for (const item of items) {
          const r = rectOf(item);
          if (x > PAD && x + r.w > width - PAD) {
            x = PAD;
            y += row + GAP;
            row = 0;
          }
          const shift = { dx: box.x + x - item.x, dy: box.y + y - item.y };
          shifts.set(item.id, shift);
          if (item.type === "frame") membersOf(item, list).forEach((m) => shifts.set(m.id, shift));
          x += r.w + GAP;
          row = Math.max(row, r.h);
        }
        const size = { width, height: y + row + PAD };
        return list.map((m) => {
          if (m.id === id) return { ...m, size };
          const shift = shifts.get(m.id);
          return shift ? { ...m, x: m.x + shift.dx, y: m.y + shift.dy } : m;
        });
      }),

    // shrink or grow the frame around what's in it
    fit: (id) =>
      withFrame(id, (list, frame, box, members) => {
        if (!members.length) return list;
        const rects = members.map(rectOf);
        const x = Math.min(...rects.map((r) => r.x)) - PAD;
        const y = Math.min(...rects.map((r) => r.y)) - HEADER;
        const size = {
          width: Math.max(180, Math.max(...rects.map((r) => r.x + r.w)) + PAD - x),
          height: Math.max(100, Math.max(...rects.map((r) => r.y + r.h)) + PAD - y),
        };
        return list.map((m) => (m.id === id ? { ...m, x, y, size } : m));
      }),

    select: (id) => {
      const frame = modules.find((m) => m.id === id);
      setSelected(membersOf(frame, modules).map((m) => m.id));
    },

    // the copy lands beside the original, contents and all
    duplicate: (id) => {
      const copyId = crypto.randomUUID();
      withFrame(id, (list, frame, box, members) => [
        ...list,
        ...[frame, ...members].map((m) => ({ ...m, id: m.id === id ? copyId : crypto.randomUUID(), x: m.x + box.w + 24 })),
      ]);
      setSelected([copyId]);
    },

    removeAll: (id) => {
      withFrame(id, (list, frame, box, members) => {
        const gone = new Set([id, ...members.map((m) => m.id)]);
        return list.filter((m) => !gone.has(m.id));
      });
      setSelected([]);
    },
  };

  return { grab, drop, move, target, counts, actions };
}