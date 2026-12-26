import { SquareDashed, StickyNote, ListChecks, LayoutGrid, Shrink, MousePointer2, Copy, Trash2, X } from "lucide-react";
import ToolButtons from "./ToolButtons";

export default function FrameToolbar({ editor }) {
  return (
    <ToolButtons color={editor.color} actions={[
      ["color", "Change color", null, editor.nextColor],
      ["dashed", "Dashed border", SquareDashed, editor.toggleDashed, editor.dashed],
      ["note", "Add note inside", StickyNote, editor.addNote],
      ["checklist", "Add checklist inside", ListChecks, editor.addChecklist],
      ["tidy", "Tidy up contents", LayoutGrid, editor.tidy, false, editor.empty],
      ["fit", "Fit to contents", Shrink, editor.fit, false, editor.empty],
      ["select", "Select contents", MousePointer2, editor.selectContents, false, editor.empty],
      ["duplicate", "Duplicate with contents", Copy, editor.duplicate],
      ["all", "Delete with contents", Trash2, editor.removeAll],
      ["remove", "Delete frame, keep contents", X, editor.remove],
    ]} />
  );
}