import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Search, Upload, X } from "lucide-react";
import { searchPhotos } from "../lib/images";

const topics = [["", "For you"], ["nature", "Nature"], ["workspace", "Workspace"], ["texture", "Texture"], ["architecture", "Architecture"], ["travel", "Travel"]];
const spring = { type: "spring", visualDuration: 0.4, bounce: 0.2 };
const empty = { items: [], more: false };

function Photo({ item, onPick }) {
  const [loaded, setLoaded] = useState(false);
  const pick = () => {
    const { used, color, name, ...image } = item;
    used?.();
    onPick(image);
  };
  return (
    <motion.button onClick={pick} aria-label={`Add ${item.alt}`}
      whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.95 }} transition={spring}
      className="group/photo relative mb-2 block w-full break-inside-avoid overflow-hidden rounded-xl focus-visible:ring-2 focus-visible:ring-white"
      style={{ background: item.color, aspectRatio: `${item.width} / ${item.height}` }}>
      <motion.img src={item.thumb} alt="" onLoad={() => setLoaded(true)} className="h-full w-full object-cover"
        initial={{ opacity: 0, filter: "blur(12px)" }}
        animate={loaded ? { opacity: 1, filter: "blur(0px)" } : undefined} transition={{ duration: 0.4 }} />
      <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent px-2 pb-1.5 pt-5 text-left text-[10px] text-white opacity-0 transition-opacity group-hover/photo:opacity-100 group-focus-visible/photo:opacity-100">
        {item.name}
      </span>
    </motion.button>
  );
}

export default function ImageMenu({ onPick, onFiles, onClose }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(empty);
  const [status, setStatus] = useState("loading");
  const [tries, setTries] = useState(0);
  const [over, setOver] = useState(false);
  const ref = useRef(null);
  const fileRef = useRef(null);
  const scrollRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => {
    const outside = (e) => {
      if (!ref.current.contains(e.target) && !e.target.closest('[data-tool="image"]')) onClose();
    };
    const escape = (e) => e.key === "Escape" && onClose();
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", escape);
    };
  }, [onClose]);

  useEffect(() => {
    const abort = new AbortController();
    setStatus("loading");
    const timer = setTimeout(async () => {
      try {
        const next = await searchPhotos(query.trim().toLowerCase(), page, abort.signal);
        if (abort.signal.aborted) return;
        setResult((old) => {
          if (page === 1) return next;
          const seen = new Set(old.items.map((i) => i.id));
          return { ...next, items: [...old.items, ...next.items.filter((i) => !seen.has(i.id))] };
        });
        setStatus("ready");
      } catch (error) {
        if (!abort.signal.aborted) setStatus(error.message);
      }
    }, query ? 400 : 0);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [query, page, tries]);

  // load the next page when the bottom comes into view
  useEffect(() => {
    if (status !== "ready" || !result.more) return;
    const watcher = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setPage((p) => p + 1),
      { root: scrollRef.current, rootMargin: "120px" }
    );
    watcher.observe(endRef.current);
    return () => watcher.disconnect();
  }, [status, result]);

  const search = (next) => {
    if (next === query) return;
    setQuery(next);
    setPage(1);
    setResult(empty);
    setStatus("loading");
    scrollRef.current.scrollTop = 0;
  };

  const failed = status !== "ready" && status !== "loading";

  return (
    <motion.div ref={ref} role="dialog" aria-label="Add image"
      initial={{ opacity: 0, x: -24, scale: 0.92, filter: "blur(10px)" }}
      animate={{ opacity: 1, x: 0, scale: 1, filter: "blur(0px)" }}
      exit={{ opacity: 0, x: -16, scale: 0.95, filter: "blur(8px)" }}
      transition={spring} style={{ y: "-50%" }}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOver(false)}
      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOver(false); onFiles(e.dataTransfer.files); }}
      className="absolute left-20 top-1/2 z-20 flex h-[min(600px,calc(100%-2rem))] w-[380px] max-w-[calc(100%-6rem)] origin-left flex-col gap-3 overflow-hidden rounded-3xl bg-panel/95 p-3 text-neutral-200 shadow-2xl shadow-black/70 ring-1 ring-white/10 backdrop-blur-xl"
    >
      <div className="flex gap-2">
        <label className="flex flex-1 items-center gap-2 rounded-full bg-white/5 px-4 focus-within:ring-1 focus-within:ring-white/40">
          <Search size={15} className="text-neutral-500" />
          <input autoFocus value={query} placeholder="Search photos" onChange={(e) => search(e.target.value)}
            className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none" />
          {query && <button aria-label="Clear search" onClick={() => search("")}><X size={14} /></button>}
        </label>
        <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.9 }} onClick={() => fileRef.current.click()}
          className="flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm text-black">
          <Upload size={15} /> Upload
        </motion.button>
      </div>

      <div className="flex shrink-0 gap-1 overflow-x-auto [scrollbar-width:none]">
        {topics.map(([id, label]) => (
          <button key={label} onClick={() => search(id)}
            className={`relative shrink-0 rounded-full px-3 py-1.5 text-xs ${query === id ? "text-white" : "text-neutral-500 hover:text-white"}`}>
            {query === id && <motion.span layoutId="topic" transition={spring} className="absolute inset-0 rounded-full bg-white/10" />}
            <span className="relative">{label}</span>
          </button>
        ))}
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto rounded-xl [scrollbar-width:thin]">
        <div className="columns-2 gap-2 px-1">
          {result.items.map((item) => <Photo key={item.id} item={item} onPick={onPick} />)}
          {status === "loading" && [140, 200, 170, 120, 190, 150].map((h, i) => (
            <div key={i} className="mb-2 animate-pulse break-inside-avoid rounded-xl bg-white/5" style={{ height: h }} />
          ))}
        </div>
        {failed && (
          <div className="px-4 py-8 text-center text-sm text-neutral-400">
            <p>{status}</p>
            <button onClick={() => setTries(tries + 1)} className="mt-3 rounded-full bg-white/10 px-4 py-1.5 text-xs text-white">
              Try again
            </button>
          </div>
        )}
        {status === "ready" && !result.items.length && (
          <p className="py-8 text-center text-sm text-neutral-500">No photos found. Try another word.</p>
        )}
        <div ref={endRef} className="h-px" />
      </div>

      <a href="https://unsplash.com/?utm_source=planner&utm_medium=referral" target="_blank" rel="noreferrer"
        className="text-center text-[11px] text-neutral-500 hover:text-white">
        Photos from Unsplash
      </a>

      <AnimatePresence>
        {over && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-2 flex items-center justify-center rounded-2xl border border-dashed border-white bg-black/80 text-sm">
            Drop to add to the board
          </motion.div>
        )}
      </AnimatePresence>
      <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
    </motion.div>
  );
}