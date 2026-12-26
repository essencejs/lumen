import { useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TextAlign } from "@tiptap/extension-text-align";
import { TextStyle, Color } from "@tiptap/extension-text-style";
import { Placeholder } from "@tiptap/extensions";

export default function TextEditor({ id, onEditor, content, onContent }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TextStyle,
      Color,
      Placeholder.configure({ placeholder: "Type Something..." }),
    ],
    content: content ?? "",
    onUpdate: ({ editor }) => onContent(editor.getJSON()),
    autofocus: content ? false : "end",
  });

  useEffect(() => {
    if (!editor) return;
    onEditor(id, editor);
    return () => onEditor(id, null);
  }, [editor, id, onEditor]);

  // follow undo, redo and opening another board
  useEffect(() => {
    if (!editor || JSON.stringify(editor.getJSON()) === JSON.stringify(content)) return;
    if (content || !editor.isEmpty) editor.commands.setContent(content ?? "", { emitUpdate: false });
  }, [editor, content]);

  return <EditorContent editor={editor} className="min-h-24 cursor-text select-text text-sm" />;
}