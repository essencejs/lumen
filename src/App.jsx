import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig } from "motion/react";
import Canvas from "./components/Canvas";
import Line from "./components/Line";
import Module from "./components/Module";
import Navbar from "./components/Navbar";
import Toolbar from "./components/Toolbar";
import DrawOverlay from "./components/DrawOverlay";
import { bounds, mapStrokes } from "./lib/drawing";
import SettingsPanel from "./components/SettingsPanel";
import useSettings, { themes } from "./lib/settings";
import ContextMenu from "./components/ContextMenu";
import useCommands from "./lib/useCommands";
import ImageMenu from "./components/ImageMenu";
import { fileToImage } from "./lib/images";
import useAutosave, { loadBoard } from "./lib/autosave";
import SaveNotice from "./components/SaveNotice";
import SaveRipple from "./components/SaveRipple";
import useFrames from "./lib/frames";
import Intro from "./components/Intro";

// the board starts only once the saved canvas has been read, so nothing overwrites it
export default function App() {
  const [saved, setSaved] = useState(); // undefined: loading, false: couldn't read
  useEffect(() => {
    loadBoard().then(setSaved, (error) => {
      console.error("Could not load the saved canvas", error);
      setSaved(false);
    });
  }, []);
  return saved === undefined ? null : <Board saved={saved} />;
}

function Board({ saved }) {
  const [modules, setModules] = useState(saved?.modules ?? []);
  const [lines, setLines] = useState(saved?.lines ?? []);
  const notice = useAutosave(modules, lines, saved !== false);
  const [selected, setSelected] = useState([]);
  const [tool, setTool] = useState("select");
  const [editors, setEditors] = useState({});
  const [imageMenu, setImageMenu] = useState(false);
  const closeImageMenu = useCallback(() => setImageMenu(false), []);
  const [draw, setDraw] = useState(null); // { strokes, id? } while drawing
  const baseSelection = useRef([]);
  const originRef = useRef(null); // marks where the canvas's 0,0 is on screen

  const editorId = selected.length === 1 ? selected[0] : null;
  const onEditor = useCallback(
    (id, editor) => setEditors((all) => ({ ...all, [id]: editor })),
    []
  );

  // what's typed inside a module lives on the module, so it saves and undoes
  const changeContent = useCallback(
    (id, next) =>
      setModules((list) =>
        list.map((m) => (m.id === id ? { ...m, content: typeof next === "function" ? next(m.content) : next } : m))
      ),
    []
  );

  // lines
  const changeLine = useCallback(
    (id, patch) => setLines((all) => all.map((l) => (l.id === id ? { ...l, ...patch } : l))),
    []
  );

  const removeLine = (id) => {
    setLines((all) => all.filter((l) => l.id !== id));
    setSelected([]);
  };

  const addLine = (base) => {
    const id = crypto.randomUUID();
    setLines((all) => [...all, { ...base, id }]);
    setSelected([id]);
  };

  const currentLine = lines.find((l) => l.id === editorId);
  const lineEditor = currentLine && {
    kind: "line",
    line: currentLine,
    update: (patch) => changeLine(currentLine.id, patch),
    remove: () => removeLine(currentLine.id),
    duplicate: () =>
      addLine({
        ...currentLine,
        a: { x: currentLine.a.x + 30, y: currentLine.a.y + 30 },
        b: { x: currentLine.b.x + 30, y: currentLine.b.y + 30 },
      }),
  };

  // at is a screen position; defaults to the middle of the window
  const addImage = useCallback((image, at) => {
    const origin = originRef.current.getBoundingClientRect();
    const x = ((at?.x ?? window.innerWidth / 2) - origin.x) / origin.width - 144;
    const y = ((at?.y ?? window.innerHeight / 2) - origin.y) / origin.width - 100;
    const id = crypto.randomUUID();
    setModules((list) => {
      const offset = (list.length % 6) * 20;
      return [...list, { id, type: "image", image, x: x + offset, y: y + offset }];
    });
    setSelected([id]);
  }, []);

  const addFiles = useCallback(async (files, at) => {
    const images = [...files].filter((f) => f.type.startsWith("image/"));
    setImageMenu(false);
    for (const file of images) {
      try {
        addImage(await fileToImage(file), at);
      } catch (error) {
        console.error("Could not read image", file.name, error);
      }
    }
  }, [addImage]);

  const current = modules.find((m) => m.id === editorId && m.type === "drawing");
  const drawingEditor = current && {
    kind: "drawing",
    drawing: current.drawing,
    update: (patch) =>
      setModules((list) => list.map((m) => (m.id === current.id ? { ...m, drawing: { ...m.drawing, ...patch } } : m))),
    edit: () => {
      // lay the strokes exactly over where the drawing is on screen
      const svg = document.querySelector(`[data-module-id="${current.id}"] svg`).getBoundingClientRect();
      const scale = svg.width / current.drawing.width;
      setDraw({ id: current.id, strokes: mapStrokes(current.drawing.strokes, scale, svg.x, svg.y) });
      setSelected([]);
    },
    duplicate: () => {
      const id = crypto.randomUUID();
      setModules((list) => [...list, { ...current, id, x: current.x + 30, y: current.y + 30 }]);
      setSelected([id]);
    },
    remove: () => {
      setModules((list) => list.filter((m) => m.id !== current.id));
      setSelected([]);
    },
  };

  const finishDrawing = (strokes) => {
    const old = modules.find((m) => m.id === draw.id);
    setDraw(null);
    if (!strokes.length) return setModules((list) => list.filter((m) => m.id !== draw.id));

    const origin = originRef.current.getBoundingClientRect();
    const zoom = origin.width;
    const box = bounds(strokes);
    const id = crypto.randomUUID();
    const drawing = {
      background: old?.drawing.background,
      width: Math.round(box.width / zoom),
      height: Math.round(box.height / zoom),
      strokes: mapStrokes(strokes, 1 / zoom, -box.x / zoom, -box.y / zoom),
    };
    // 6 is the module's padding, so the lines stay where they were drawn
    const next = { id, type: "drawing", drawing, x: (box.x - origin.x) / zoom - 6, y: (box.y - origin.y) / zoom - 6 };
    setModules((list) => [...list.filter((m) => m.id !== draw.id), next]);
    setSelected([id]);
  };

  const pickTool = (id) => {
    if (id === "draw") {
      setImageMenu(false);
      setSelected([]);
      return setDraw({ strokes: [] });
    }
    if (id === "image") return setImageMenu((open) => !open);
    setImageMenu(false);
    if (id === "select") return setTool(id);

    const origin = originRef.current.getBoundingClientRect();
    const zoom = origin.width;
    const centerX = (window.innerWidth / 2 - origin.x) / zoom;
    const centerY = (window.innerHeight / 2 - origin.y) / zoom;

    if (id === "connect") {
      // with two modules selected, this links them
      const [from, to] = modules.filter((m) => selected.includes(m.id));
      addLine({
        a: from ? { to: from.id, side: "right", x: centerX, y: centerY } : { x: centerX - 100, y: centerY },
        b: to ? { to: to.id, side: "left", x: centerX, y: centerY } : { x: centerX + 100, y: centerY },
        bend: { x: 0, y: 0 },
        color: "#d4d4d4",
        width: 1.5,
        shape: "curve",
        start: "none",
        end: "arrow",
        dashed: true,
        flow: false,
        glow: false,
        elastic: true,
        label: "",
      });
      return;
    }

    const offset = (modules.length % 6) * 20;
    const newId = crypto.randomUUID();

    setModules((list) => [
      ...list,
      {
        id: newId,
        type: id,
        x: centerX - (id === "frame" ? 210 : 112) + offset, // frames are bigger
        y: centerY - (id === "frame" ? 150 : 80) + offset,
      },
    ]);
    setSelected([newId]);
    setTool("select");
  };

  const startBox = (additive) => {
    baseSelection.current = additive ? selected : [];
    setSelected(baseSelection.current);
  };

  const boxSelect = (ids) => setSelected([...new Set([...baseSelection.current, ...ids])]);

  // returns false when a Shift+click removes the item from the selection
  const selectItem = (id, additive) => {
    const has = selected.includes(id);
    if (additive) {
      setSelected(has ? selected.filter((s) => s !== id) : [...selected, id]);
      return !has;
    }
    if (!has) setSelected([id]);
    return true;
  };

  const remove = (id) => {
    setModules((list) => list.filter((m) => m.id !== id));
    setSelected((list) => list.filter((s) => s !== id));
  };

  const duplicate = (id) => {
    const copyId = crypto.randomUUID();
    setModules((list) => {
      const m = list.find((item) => item.id === id);
      return m ? [...list, { ...m, id: copyId, x: m.x + 30, y: m.y + 30 }] : list;
    });
    setSelected([copyId]);
  };

  const canvas = useRef(null);
  const board = useRef(null); // everything the save ripple bends

  // the colour wave plays after a manual save, and once as the intro clears
  const [wave, setWave] = useState(null);
  const savedByHand = notice?.manual && notice.status === "saved" ? notice.id : null;
  useEffect(() => {
    if (savedByHand) setWave(savedByHand);
  }, [savedByHand]);
  const [settings, setSettings] = useSettings();
  const frames = useFrames({ modules, setModules, selected, setSelected, baseWidth: settings.moduleWidth });
  const [showSettings, setShowSettings] = useState(false);
  const closeSettings = useCallback(() => setShowSettings(false), []);
  const [menu, setMenu] = useState(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const commands = useCommands({
    modules, setModules, lines, setLines, selected, setSelected, canvas, addFiles, drawing: draw,
    openSettings: () => setShowSettings((open) => !open),
    toggleGrid: () => setSettings({ grid: settings.grid === "none" ? "dots" : "none" }),
  });

  const openMenu = (e) => {
    if (e.target.closest("input, textarea, .tiptap")) return;
    e.preventDefault();
    const id = e.target.closest("[data-module-id]")?.dataset.moduleId;
    if (!id) setSelected([]);
    else if (!selected.includes(id)) setSelected([id]);
    setMenu({ x: e.clientX, y: e.clientY });
  };

  const frameArea = (m) => (m.size?.width ?? 420) * (m.size?.height ?? 300);

  const renderModule = (m) => (
    <Module
      key={m.id}
      module={m}
      selected={selected.includes(m.id)}
      onSelect={selectItem}
      onMove={frames.move}
      onGrab={frames.grab}
      onDrop={frames.drop}
      highlight={frames.target === m.id}
      count={frames.counts[m.id]}
      frameActions={frames.actions}
      onRemove={remove}
      onDuplicate={duplicate}
      onEditor={onEditor}
      onContent={changeContent}
      baseWidth={settings.moduleWidth}
      radius={settings.radius}
      onSize={(id, size) => setModules((list) => list.map((m) => (m.id === id ? { ...m, size } : m)))}
    />
  );

  return (
    <MotionConfig reducedMotion={settings.reduceMotion ? "always" : "user"}>
    <div
      ref={board}
      className="relative h-full overflow-hidden"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        addFiles(e.dataTransfer.files, { x: e.clientX, y: e.clientY });
      }}
    >
      {settings.wallpaper && (
        <div className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: settings.wallpaper, backgroundSize: "cover", backgroundPosition: "center",
            filter: `brightness(${1 - settings.wallDim / 100}) blur(${settings.wallBlur}px)`,
            transform: `scale(${1 + settings.wallBlur / 300})` }} />
      )}
      <Navbar commands={commands} />
      <AnimatePresence>
        {menu && <ContextMenu at={menu} commands={commands} onClose={closeMenu} />}
      </AnimatePresence>
      <Toolbar
        active={imageMenu ? "image" : tool}
        onPick={pickTool}
        editor={lineEditor || drawingEditor || editors[editorId]}
        editorId={editorId}
      />
      <AnimatePresence>
        {imageMenu && (
          <ImageMenu
            onClose={closeImageMenu}
            onFiles={addFiles}
            onPick={(image) => { addImage(image); closeImageMenu(); }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {draw && <DrawOverlay initial={draw.strokes} onDone={finishDrawing} onCancel={() => setDraw(null)} />}
      </AnimatePresence>
      <AnimatePresence>
        {showSettings && <SettingsPanel settings={settings} set={setSettings} onClose={closeSettings} />}
      </AnimatePresence>
      <main className="h-full" onContextMenu={openMenu}>
        <Canvas options={settings} apiRef={canvas} onSelectStart={startBox} onSelect={boxSelect}>
          <span ref={originRef} className="absolute left-0 top-0 h-px w-px" />

          {/* frames sit underneath, biggest first, so lines and modules stay on top of them */}
          <AnimatePresence>
            {modules.filter((m) => m.type === "frame").sort((a, b) => frameArea(b) - frameArea(a)).map(renderModule)}
          </AnimatePresence>

          {lines.map((l) => (
            <Line
              key={l.id}
              line={l}
              selected={selected.includes(l.id)}
              onSelect={selectItem}
              onChange={changeLine}
            />
          ))}

          <AnimatePresence>
            {modules.filter((m) => m.type !== "frame" && m.id !== draw?.id).map(renderModule)}
          </AnimatePresence>
        </Canvas>
      </main>
    </div>
    {/* outside the board, so the ripple can bend the board without bending itself */}
    <SaveNotice notice={notice} />
    <SaveRipple target={board} trigger={wave} />
    <Intro background={settings.canvasColor || themes[settings.theme]?.[1]} onDone={() => setWave(Date.now())} />
    </MotionConfig>
  );
}