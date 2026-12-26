import { useCallback, useEffect, useRef, useState } from "react";

// IndexedDB rather than localStorage: images on the canvas would fill localStorage quickly
let database;
const open = () =>
  (database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("canvas", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("board");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));

const run = async (mode, action) => {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("board", mode);
    const request = action(transaction.objectStore("board"));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
};

export const loadBoard = async () => (await run("readonly", (store) => store.get("current"))) ?? null;
const saveBoard = (board) => run("readwrite", (store) => store.put(board, "current"));

// saves shortly after the last change, or at once on Ctrl/Cmd+S
// `notice` is { status: "saved" | "error", id, manual } or null
export default function useAutosave(modules, lines, enabled = true) {
  const [notice, setNotice] = useState(null);
  const saved = useRef({ modules, lines }); // what's already on disk
  const latest = useRef();
  latest.current = { modules, lines };

  const save = useCallback(async (manual = false) => {
    const board = latest.current;
    try {
      if (!enabled) throw new Error("The saved canvas couldn't be read, so it won't be overwritten");
      await saveBoard(board);
      saved.current = board;
      setNotice({ status: "saved", id: Date.now(), manual });
    } catch (error) {
      console.error("Save failed", error);
      setNotice({ status: "error", id: Date.now() });
    }
  }, [enabled]);

  const unsaved = () => saved.current.modules !== latest.current.modules || saved.current.lines !== latest.current.lines;

  useEffect(() => {
    if (!unsaved()) return;
    const timer = setTimeout(() => unsaved() && save(), 800);
    return () => clearTimeout(timer);
  }, [modules, lines, save]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "s") return;
      e.preventDefault(); // not the browser's "save page"
      if (!e.repeat) save(true);
    };
    const onHide = () => document.visibilityState === "hidden" && unsaved() && save(); // don't lose the last edit
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [save]);

  // "Saved" leaves by itself; an error stays until a save works
  useEffect(() => {
    if (notice?.status !== "saved") return;
    const timer = setTimeout(() => setNotice(null), 1800);
    return () => clearTimeout(timer);
  }, [notice]);

  return notice;
}