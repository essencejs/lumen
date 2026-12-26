import { useCallback, useEffect, useMemo, useRef } from "react";

export const frameColors = ["#a3a3a3", "#60a5fa", "#4ade80", "#fbbf24", "#f472b6", "#a78bfa"];

export const toFrame = (content) => ({ title: "", color: frameColors[0], dashed: true, ...content });

// only the header: the space below is for whatever you put in the frame
export default function FrameModule({ id, content, count = 0, actions, onContent, onEditor, onRemove }) {
  const data = useMemo(() => toFrame(content), [content]);
  const latest = useRef();
  latest.current = { onContent, onRemove, actions };

  const set = useCallback((values) => latest.current.onContent((old) => ({ ...toFrame(old), ...values })), []);

  useEffect(() => {
    const run = (name, ...args) => () => latest.current.actions[name](id, ...args);
    onEditor(id, {
      kind: "frame",
      color: data.color,
      dashed: data.dashed,
      empty: !count,
      nextColor: () => set({ color: frameColors[(frameColors.indexOf(data.color) + 1) % frameColors.length] }),
      toggleDashed: () => set({ dashed: !data.dashed }),
      addNote: run("add", "note"),
      addChecklist: run("add", "checklist"),
      tidy: run("tidy"),
      fit: run("fit"),
      selectContents: run("select"),
      duplicate: run("duplicate"),
      removeAll: run("removeAll"),
      remove: () => latest.current.onRemove(),
    });
  }, [id, data, count]);

  return (
    <div className="flex items-center gap-2 pr-5">
      <input aria-label="Frame title" value={data.title} placeholder="Frame" onChange={(e) => set({ title: e.target.value })}
        className="min-w-0 flex-1 select-text bg-transparent text-sm font-medium outline-none placeholder:text-neutral-400" />
      {count > 0 && <span className="shrink-0 text-xs tabular-nums text-neutral-500">{count} {count === 1 ? "item" : "items"}</span>}
    </div>
  );
}