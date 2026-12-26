import { useCallback, useEffect, useMemo, useRef } from "react";

export const noteColors = ["#fbbf24", "#fb7185", "#60a5fa", "#4ade80", "#a78bfa", ""]; // "" is a plain note
const sizes = ["text-xs", "text-sm", "text-base", "text-lg"];
const BULLET = "• ";

// older notes were saved as just their text
export function toNote(content) {
  const base = { title: "", text: "", color: noteColors[0], size: 1, bold: false, align: "left" };
  return typeof content === "string" ? { ...base, text: content } : { ...base, ...content };
}

export default function NoteModule({ id, content, onContent, onEditor, onRemove, onDuplicate }) {
  const data = useMemo(() => toNote(content), [content]);
  const area = useRef(null);
  const caret = useRef(null); // where to put the cursor after we change the text ourselves
  const latest = useRef();
  latest.current = { data, onContent, onRemove, onDuplicate };

  const update = useCallback((change) => latest.current.onContent((old) => change(toNote(old))), []);
  const set = (values) => update((note) => ({ ...note, ...values }));

  const replace = (text, cursor) => {
    caret.current = cursor;
    set({ text });
  };

  useEffect(() => {
    if (caret.current === null) return;
    area.current.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [data.text]);

  const lines = data.text.split("\n");
  const listed = lines.some((l) => l) && lines.every((l) => !l || l.startsWith(BULLET));

  const insert = (piece) => {
    const el = area.current;
    const typing = document.activeElement === el;
    const start = typing ? el.selectionStart : data.text.length;
    const end = typing ? el.selectionEnd : data.text.length;
    const space = start && !/\s$/.test(data.text.slice(0, start)) ? " " : "";
    replace(data.text.slice(0, start) + space + piece + data.text.slice(end), start + space.length + piece.length);
  };

  // Enter carries a bullet onto the next line; Enter on an empty bullet ends the list
  const onKeyDown = (e) => {
    if (e.key === "Escape") return e.target.blur();
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    const { selectionStart: at, selectionEnd: to } = e.target;
    const lineStart = data.text.lastIndexOf("\n", at - 1) + 1;
    const line = data.text.slice(lineStart, at);
    if (!line.startsWith(BULLET)) return;
    e.preventDefault();
    if (line === BULLET) replace(data.text.slice(0, lineStart) + data.text.slice(to), lineStart);
    else replace(`${data.text.slice(0, at)}\n${BULLET}${data.text.slice(to)}`, at + 1 + BULLET.length);
  };

  useEffect(() => {
    onEditor(id, {
      kind: "note",
      color: data.color,
      bold: data.bold,
      centered: data.align === "center",
      listed,
      smallest: data.size === 0,
      largest: data.size === sizes.length - 1,
      nextColor: () => set({ color: noteColors[(noteColors.indexOf(data.color) + 1) % noteColors.length] }),
      bigger: () => set({ size: Math.min(sizes.length - 1, data.size + 1) }),
      smaller: () => set({ size: Math.max(0, data.size - 1) }),
      toggleBold: () => set({ bold: !data.bold }),
      toggleCenter: () => set({ align: data.align === "center" ? "left" : "center" }),
      toggleList: () => {
        const next = lines.map((l) => (listed ? l.replace(BULLET, "") : l || lines.length === 1 ? BULLET + l : l)).join("\n");
        replace(next, next.length);
        area.current.focus({ preventScroll: true });
      },
      addDate: () => insert(new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })),
      copy: () => navigator.clipboard.writeText([data.title, data.text].filter(Boolean).join("\n\n")),
      duplicate: () => latest.current.onDuplicate(),
      remove: () => latest.current.onRemove(),
    });
  }, [id, data]);

  const type = `${sizes[data.size]} ${data.bold ? "font-semibold" : ""} ${data.align === "center" ? "text-center" : ""}`;

  return (
    <div>
      <input aria-label="Note title" value={data.title} placeholder="Note" onChange={(e) => set({ title: e.target.value })}
        className={`mb-2 w-full select-text bg-transparent pr-5 text-sm font-semibold outline-none placeholder:text-white/40 ${data.align === "center" ? "pl-5 text-center" : ""}`} />
      {/* the hidden copy of the text makes the box grow as you type */}
      <div className="grid min-h-24 grid-cols-1">
        <span aria-hidden className={`invisible whitespace-pre-wrap break-words [grid-area:1/1] ${type}`}>{data.text + " "}</span>
        <textarea ref={area} rows={1} value={data.text} aria-label="Note text" placeholder="Jot something down"
          onChange={(e) => set({ text: e.target.value })} onKeyDown={onKeyDown}
          className={`h-full w-full min-w-0 select-text resize-none overflow-hidden break-words bg-transparent p-0 outline-none [grid-area:1/1] placeholder:text-white/30 ${type}`} />
      </div>
    </div>
  );
}