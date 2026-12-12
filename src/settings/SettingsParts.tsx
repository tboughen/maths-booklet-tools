import type { ReactNode } from "react";
import { Undo2 } from "lucide-react";
import { useSettingsSync } from "../site/siteSettings";
import type { Undo } from "./useSettings";

export function SaveLine({ undo, onUndo }: { undo: Undo | null; onUndo: () => void }) {
  const { status } = useSettingsSync();
  const words = status === "saving" ? "Saving…" : status === "saved" ? "Saved on the site. Only you can see your settings." : status === "error" ? "Could not save on the site just now. Your settings are kept on this computer and saved next time." : "Saved on this computer.";
  return (
    <p className="settings-save">
      <span role="status">{words}</span>
      {undo && <button type="button" className="settings-undo" onClick={onUndo}><Undo2 size={15} aria-hidden="true" />Undo {undo.words}</button>}
    </p>
  );
}

export function Row({ label, htmlFor, children, note }: { label: string; htmlFor?: string; children: ReactNode; note?: ReactNode }) {
  return (
    <div className="settings-row">
      {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span className="settings-label">{label}</span>}
      <div className="settings-control">{children}{note && <span className="settings-note">{note}</span>}</div>
    </div>
  );
}

