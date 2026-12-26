import { useState } from "react";
import { useEditorState } from "@tiptap/react";
import { AnimatePresence, motion } from "motion/react";
import {
  Type, ListPlus, Bold, Italic, Strikethrough, List, ListOrdered, AlignLeft,
  AlignCenter, AlignRight, Link, Ellipsis, Code, Underline,
} from "lucide-react";

const colors = ["#ffffff", "#f87171", "#fbbf24", "#4ade80", "#60a5fa", "#c084fc"];
const alignIcons = { left: AlignLeft, center: AlignCenter, right: AlignRight };
const row = "whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm hover:bg-white/10";

function Button({ label, active, onClick, children }) {
  return (
    <motion.button
      title={label}
      aria-label={label}
      whileTap={{ scale: 0.88 }}
      onPointerDown={(e) => e.preventDefault()} // keeps your text selected
      onClick={onClick}
      className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
        active ? "bg-[#262626] text-white" : "text-neutral-400 hover:bg-white/5 hover:text-white"
      }`}
    >
      {children}
    </motion.button>
  );
}

export default function TextToolbar({ editor }) {
  const [menu, setMenu] = useState(null);
  const [url, setUrl] = useState("");

  const is = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      strike: editor.isActive("strike"),
      underline: editor.isActive("underline"),
      code: editor.isActive("code"),
      bullet: editor.isActive("bulletList"),
      ordered: editor.isActive("orderedList"),
      link: editor.isActive("link"),
      align: ["center", "right"].find((a) => editor.isActive({ textAlign: a })) ?? "left",
    }),
  });

  const chain = () => editor.chain().focus();
  const toggle = (name) => setMenu(menu === name ? null : name);
  const AlignIcon = alignIcons[is.align];
  const nextAlign = { left: "center", center: "right", right: "left" }[is.align];

  const flyout = (name, children) => (
    <AnimatePresence>
      {menu === name && (
        <motion.div
          className="absolute left-full top-0 ml-4 flex origin-left flex-col rounded-xl bg-panel p-1 shadow-lg shadow-black/50"
          initial={{ opacity: 0, scale: 0.85, x: -8, filter: "blur(6px)" }}
          animate={{ opacity: 1, scale: 1, x: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, scale: 0.9, x: -4, filter: "blur(6px)" }}
          transition={{ type: "spring", visualDuration: 0.3, bounce: 0.2 }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );

  const option = (label, run) => (
    <button
      className={row}
      onPointerDown={(e) => e.preventDefault()}
      onClick={() => { run(); setMenu(null); }}
    >
      {label}
    </button>
  );

  const applyLink = (e) => {
    if (e.key !== "Enter") return;
    if (url) chain().extendMarkRange("link").setLink({ href: url }).run();
    else chain().extendMarkRange("link").unsetLink().run();
    setMenu(null);
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="relative">
        <Button label="Text style" active={menu === "style"} onClick={() => toggle("style")}>
          <Type size={18} />
        </Button>
        {flyout("style", (
          <>
            {option("Normal", () => chain().setParagraph().run())}
            {option("Heading 1", () => chain().setHeading({ level: 1 }).run())}
            {option("Heading 2", () => chain().setHeading({ level: 2 }).run())}
            <div className="flex gap-1.5 px-3 py-2">
              {colors.map((c) => (
                <button
                  key={c}
                  aria-label={`Color ${c}`}
                  className="h-4 w-4 rounded-full"
                  style={{ background: c }}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => chain().setColor(c).run()}
                />
              ))}
            </div>
          </>
        ))}
      </div>

      <div className="relative">
        <Button label="Insert" active={menu === "insert"} onClick={() => toggle("insert")}>
          <ListPlus size={18} />
        </Button>
        {flyout("insert", (
          <>
            {option("Quote", () => chain().toggleBlockquote().run())}
            {option("Code block", () => chain().toggleCodeBlock().run())}
            {option("Divider", () => chain().setHorizontalRule().run())}
          </>
        ))}
      </div>

      <Button label="Bold" active={is.bold} onClick={() => chain().toggleBold().run()}><Bold size={18} /></Button>
      <Button label="Italic" active={is.italic} onClick={() => chain().toggleItalic().run()}><Italic size={18} /></Button>
      <Button label="Strikethrough" active={is.strike} onClick={() => chain().toggleStrike().run()}><Strikethrough size={18} /></Button>
      <Button label="Bullet list" active={is.bullet} onClick={() => chain().toggleBulletList().run()}><List size={18} /></Button>
      <Button label="Numbered list" active={is.ordered} onClick={() => chain().toggleOrderedList().run()}><ListOrdered size={18} /></Button>
      <Button label="Align" onClick={() => chain().setTextAlign(nextAlign).run()}><AlignIcon size={18} /></Button>

      <div className="relative">
        <Button
          label="Link"
          active={is.link}
          onClick={() => { setUrl(editor.getAttributes("link").href ?? ""); toggle("link"); }}
        >
          <Link size={18} />
        </Button>
        {flyout("link", (
          <input
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={applyLink}
            placeholder="Paste link, press Enter"
            className="w-52 bg-transparent px-3 py-2 text-sm outline-none"
          />
        ))}
      </div>

      <div className="relative">
        <Button label="More" active={menu === "more"} onClick={() => toggle("more")}>
          <Ellipsis size={18} />
        </Button>
        {flyout("more", (
          <>
            <Button label="Code" active={is.code} onClick={() => chain().toggleCode().run()}><Code size={18} /></Button>
            <Button label="Underline" active={is.underline} onClick={() => chain().toggleUnderline().run()}><Underline size={18} /></Button>
          </>
        ))}
      </div>
    </div>
  );
}