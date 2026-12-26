import { useState } from "react";
import { AArrowUp, AArrowDown, Bold, AlignCenter, List, CalendarDays, ClipboardCopy, Check, Copy, X } from "lucide-react";
import ToolButtons from "./ToolButtons";

export default function NoteToolbar({ editor }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await editor.copy();
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <ToolButtons color={editor.color} actions={[
      ["color", "Change color", null, editor.nextColor],
      ["bigger", "Bigger text", AArrowUp, editor.bigger, false, editor.largest],
      ["smaller", "Smaller text", AArrowDown, editor.smaller, false, editor.smallest],
      ["bold", "Bold", Bold, editor.toggleBold, editor.bold],
      ["center", "Center text", AlignCenter, editor.toggleCenter, editor.centered],
      ["list", "Bulleted list", List, editor.toggleList, editor.listed],
      ["date", "Add today's date", CalendarDays, editor.addDate],
      ["text", copied ? "Copied" : "Copy text", copied ? Check : ClipboardCopy, copy],
      ["duplicate", "Duplicate note", Copy, editor.duplicate],
      ["remove", "Delete note", X, editor.remove],
    ]} />
  );
}