import { useEffect, useRef } from "react";
import { save, open } from "@tauri-apps/plugin-dialog";
import { writeFile, readTextFile } from "@tauri-apps/plugin-fs";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { exportDrawing } from "./drawing";

const mod = navigator.platform.startsWith("Mac") ? "⌘" : "Ctrl+";
const filters = [{ name: "Lumen board", extensions: ["lumen"] }];
const typing = (el) => el.isContentEditable || el.matches?.("textarea, input:not([type=checkbox])");

export default function useCommands(p) {
  const { modules, setModules, lines, setLines, selected, setSelected, canvas, addFiles } = p;
  const past = useRef([]), future = useRef([]), present = useRef({ modules, lines });
  const clip = useRef({ modules: [], lines: [] });
  const file = useRef(null);
  const down = useRef(false);
  const live = useRef({});

  const commit = () => {
    const now = present.current;
    if (now.modules === modules && now.lines === lines) return;
    const next = { modules, lines };
    present.current = next;
    // focusing a task or opening the data editor isn't an undo step
    const snapshot = (board) => JSON.stringify(board, (key, v) => (key === "active" || key === "editing" ? undefined : v));
    if (snapshot(now) === snapshot(next)) return;
    past.current = [...past.current.slice(-99), now];
    future.current = [];
  };
  // one undo step once things stop changing and the mouse is up
  useEffect(() => {
    let timer;
    const tryCommit = () => (down.current ? (timer = setTimeout(tryCommit, 200)) : commit());
    timer = setTimeout(tryCommit, 250);
    return () => clearTimeout(timer);
  }, [modules, lines]);

  const restore = (from, to) => {
    if (!from.current.length) return;
    to.current.push(present.current);
    present.current = from.current.pop();
    setModules(present.current.modules);
    setLines(present.current.lines);
    setSelected([]);
  };
  const undo = () => { commit(); restore(past, future); };
  const redo = () => { commit(); restore(future, past); };

  const picked = () => ({
    modules: modules.filter((m) => selected.includes(m.id)),
    lines: lines.filter((l) => selected.includes(l.id)),
  });
  const insert = (items, shift = 30) => {
    const ids = new Map(items.modules.map((m) => [m.id, crypto.randomUUID()]));
    // copied plans need their own task ids, or focus jumps to the original
    const fresh = (content) => content?.tasks
      ? { ...content, active: null, tasks: content.tasks.map((t) => ({ ...t, id: crypto.randomUUID() })) }
      : content;
    const nextModules = items.modules.map((m) => ({ ...m, content: fresh(m.content), id: ids.get(m.id), x: m.x + shift, y: m.y + shift }));
    const end = (e) => ({ ...e, x: e.x + shift, y: e.y + shift, to: e.to && (ids.get(e.to) ?? e.to) });
    const nextLines = items.lines.map((l) => ({ ...l, id: crypto.randomUUID(), a: end(l.a), b: end(l.b) }));
    setModules((list) => [...list, ...nextModules]);
    setLines((list) => [...list, ...nextLines]);
    setSelected([...nextModules, ...nextLines].map((i) => i.id));
  };
  const remove = () => {
    setModules((list) => list.filter((m) => !selected.includes(m.id)));
    setLines((list) => list.filter((l) => !selected.includes(l.id)));
    setSelected([]);
  };
  const copy = () => {
    clip.current = picked();
    // replaces any copied image, so paste gives back the modules
    navigator.clipboard.writeText("lumen-selection").catch(() => {});
  };
  const paste = () => insert(clip.current);
  const reorder = (front) => setModules((list) => {
    const a = list.filter((m) => !selected.includes(m.id)), b = list.filter((m) => selected.includes(m.id));
    return front ? [...a, ...b] : [...b, ...a];
  });

  const load = (board) => { setModules(board.modules); setLines(board.lines); setSelected([]); };
  const write = async (as) => {
    const path = (!as && file.current) || (await save({ defaultPath: "board.lumen", filters }));
    if (!path) return;
    await writeFile(path, new TextEncoder().encode(JSON.stringify({ modules, lines })));
    file.current = path;
  };
  const openFile = async () => {
    const path = await open({ filters });
    if (!path) return;
    const board = JSON.parse(await readTextFile(path));
    if (!Array.isArray(board.modules) || !Array.isArray(board.lines)) throw new Error("Not a Lumen board");
    load(board);
    file.current = path;
  };

  const none = !selected.length;
  const drawing = modules.find((m) => selected.length === 1 && m.id === selected[0] && m.type === "drawing")?.drawing;
  const c = (label, run, keys = "", disabled = false) => ({
    label, keys, disabled,
    run: () => Promise.resolve(run()).catch((e) => console.error(label, e)),
  });

  const commands = {
    new: c("New Board", () => { load({ modules: [], lines: [] }); file.current = null; }, `${mod}N`),
    open: c("Open…", openFile, `${mod}O`),
    save: c("Save", () => write(false), `${mod}S`),
    saveAs: c("Save As…", () => write(true), `${mod}Shift+S`),
    svg: c("Export Drawing SVG", () => exportDrawing(drawing, "svg"), "", !drawing),
    png: c("Export Drawing PNG", () => exportDrawing(drawing, "png"), "", !drawing),
    undo: c("Undo", undo, `${mod}Z`),
    redo: c("Redo", redo, `${mod}Y`),
    cut: c("Cut", () => { copy(); remove(); }, `${mod}X`, none),
    copy: c("Copy", copy, `${mod}C`, none),
    paste: c("Paste", paste, `${mod}V`),
    duplicate: c("Duplicate", () => insert(picked()), `${mod}D`, none),
    delete: c("Delete", remove, "Del", none),
    all: c("Select All", () => setSelected([...modules, ...lines].map((i) => i.id)), `${mod}A`),
    front: c("Bring to Front", () => reorder(true), `${mod}]`, none),
    back: c("Send to Back", () => reorder(false), `${mod}[`, none),
    zoomIn: c("Zoom In", () => canvas.current.zoomBy(1.25), `${mod}+`),
    zoomOut: c("Zoom Out", () => canvas.current.zoomBy(0.8), `${mod}-`),
    zoomReset: c("Actual Size", () => canvas.current.reset(), `${mod}0`),
    fit: c("Fit to Screen", () => canvas.current.fit(), "Shift+1"),
    grid: c("Toggle Grid", p.toggleGrid, `${mod}'`),
    settings: c("Settings…", p.openSettings, `${mod},`),
    fullscreen: c("Full Screen", async () => {
      const win = getCurrentWindow();
      await win.setFullscreen(!(await win.isFullscreen()));
    }, "F11"),
  };
  live.current = { commands, p };

  useEffect(() => {
    const keys = {
      n: "new", o: "open", s: "save", z: "undo", y: "redo", x: "cut", c: "copy", d: "duplicate",
      a: "all", "]": "front", "[": "back", "=": "zoomIn", "+": "zoomIn", "-": "zoomOut", 0: "zoomReset", "'": "grid", ",": "settings",
    };
    const onKey = (e) => {
      const { commands, p } = live.current;
      if (p.drawing) return; // draw mode has its own shortcuts
      const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
      let name = ctrl ? keys[k] : null;
      if (ctrl && e.shiftKey && k === "z") name = "redo";
      if (ctrl && e.shiftKey && k === "s") name = "saveAs";
      if (!ctrl && (k === "delete" || k === "backspace")) name = "delete";
      if (!ctrl && e.shiftKey && e.code === "Digit1") name = "fit";
      if (k === "f11") name = "fullscreen";
      // while typing, the text field keeps its own shortcuts
      if (typing(e.target) && !["new", "open", "save", "saveAs"].includes(name)) return;
      if (k === "escape") return p.setSelected([]);
      if (!name) return;
      e.preventDefault();
      if (!commands[name].disabled) commands[name].run();
    };
    const onPaste = (e) => {
      const { commands, p } = live.current;
      if (p.drawing || typing(e.target)) return;
      if (e.clipboardData.files.length) addFiles(e.clipboardData.files);
      else commands.paste.run();
    };
    const press = () => (down.current = true), release = () => (down.current = false);
    const events = [["keydown", onKey], ["paste", onPaste], ["pointerdown", press], ["pointerup", release], ["pointercancel", release]];
    events.forEach(([n, f]) => window.addEventListener(n, f, true));
    return () => events.forEach(([n, f]) => window.removeEventListener(n, f, true));
  }, [addFiles]);

  return commands;
}