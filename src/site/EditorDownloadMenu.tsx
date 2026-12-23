import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { WordSetupDialog } from "./WordSetupDialog";

/** The two menus of a diagram tool's action bar: what leaves as a picture, and the editable file. */
export type MenuKind = "download" | "file";

export interface DownloadAction {
  label: string;
  /** Which menu of a diagram tool lists the item. File when not given. */
  menu?: MenuKind;
  action: () => void | Promise<void>;
  disabled?: boolean;
  description?: string;
  success?: string;
  separator?: boolean;
  picker?: boolean;
  /** In the Download menu's "Which copy?" layout: the copy the item downloads. */
  group?: CopyGroup;
  /** The button's own words in that layout ("SVG"); `label` stays its full name for screen readers. */
  short?: string;
}
export type CopyGroup = "pupil" | "answers" | "both";
const COPY_GROUPS: Record<CopyGroup, { title: string; text: string }> = {
  pupil: { title: "Pupil copy", text: "What pupils get: every pupil space left empty." },
  answers: { title: "Answers copy", text: "Each pupil space filled with its saved answer in red." },
  both: { title: "Both", text: "" },
};
/**
 * Under the copies (shown only in a tool that offers Pupil, Answers and Both): what the copy buttons copy. In most
 * tools they copy what the screen shows; a tool whose copy buttons always copy the pupil copy (the graph, which has
 * no Show answers switch) passes `copyNote` to say so instead.
 */
export const COPY_MENU_NOTE = "Copy image and Copy for Word copy the copy on screen.";
/** The note for a tool whose copy buttons always copy the pupil copy. */
export const COPY_MENU_NOTE_PUPIL = "Copy image and Copy for Word always copy the pupil copy.";
/** The File menu item whose success shows a short "Saved to file" check (improvement list U42). */
export const SAVE_EDITABLE_LABEL = "Save editable file";
export const SAVED_NOTE = "Saved to file";
/** How long the check stays beside the File button. */
export const SAVED_NOTE_MS = 3000;
export const LINK_DESCRIPTION =
  "For colleagues: it opens the whole resource, answers included. Never send it to pupils.";
export const SAVE_DESCRIPTION = "Includes hidden answers.";
export const WORD_SETUP_LABEL = "First-time Word setup";

/**
 * One active, viewport-bounded menu. Import/recovery dialogs stay outside it. A diagram tool has
 * two buttons, Download and File, and passes the one that is open; a page with a single File
 * button passes true and gets every item.
 */
export function EditorDownloadMenu({
  id,
  open,
  active = true,
  onClose,
  actions,
  onMessage,
  onBusyChange,
  wordHelp = false,
  copyNote = COPY_MENU_NOTE,
}: {
  /** What the copy buttons copy, said under the copies in the "Which copy?" layout. */
  copyNote?: string;
  /** Add "First-time Word setup" at the end, for tools that copy for Word. */
  wordHelp?: boolean;
  id: string;
  open: boolean | MenuKind;
  active?: boolean;
  onClose: () => void;
  actions: DownloadAction[];
  onMessage: (message: string, error?: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const invoking = useRef(false);
  const [busy, setBusy] = useState(false);
  const [wordSetup, setWordSetup] = useState(false);
  const [position, setPosition] = useState({
    top: 0,
    left: 0,
    maxHeight: 300,
    width: 300,
  });
  // A short visible check beside the File button after Save editable file. It is screen chrome
  // drawn on the page body, never inside the resource, so no export can include it.
  const [saved, setSaved] = useState<{ top: number; left: number } | null>(
    null,
  );
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(null), SAVED_NOTE_MS);
    return () => clearTimeout(timer);
  }, [saved]);
  const callbacks = useRef({ onClose, active, open });
  callbacks.current = { onClose, active, open };
  // The button that opened the menu, kept after it closes so that focus can return there.
  const kind = useRef<MenuKind | undefined>(undefined);
  if (typeof open === "string") kind.current = open;
  const trigger = useCallback(
    () =>
      globalThis.document.querySelector<HTMLButtonElement>(
        kind.current ? `button[data-menu-id="${id}"][data-menu="${kind.current}"]` : `button[aria-controls="${id}"]`,
      ),
    [id],
  );
  const close = (focus = false) => {
    const restore = focus && callbacks.current.open;
    callbacks.current.onClose();
    if (restore)
      requestAnimationFrame(() => {
        if (callbacks.current.active) trigger()?.focus({ preventScroll: true });
      });
  };
  useLayoutEffect(() => {
    if (!open || !active) return;
    const place = () => {
      const rect = trigger()?.getBoundingClientRect();
      if (!rect) return;
      const viewport = window.visualViewport;
      const topEdge = viewport?.offsetTop ?? 0,
        leftEdge = viewport?.offsetLeft ?? 0;
      const height = viewport?.height ?? innerHeight,
        width = viewport?.width ?? innerWidth;
      const menuWidth = Math.min(300, width - 16);
      const below = topEdge + height - rect.bottom - 16;
      const above = rect.top - topEdge - 16;
      const useBelow = below >= Math.min(280, above);
      const maxHeight = Math.max(
        48,
        Math.min(height - 16, useBelow ? below : above),
      );
      const measured = Math.min(menu.current?.scrollHeight ?? 320, maxHeight);
      const desiredTop = useBelow ? rect.bottom + 4 : rect.top - measured - 4;
      setPosition({
        top: Math.max(
          topEdge + 8,
          Math.min(desiredTop, topEdge + height - measured - 8),
        ),
        left: Math.max(
          leftEdge + 8,
          Math.min(rect.right - menuWidth, leftEdge + width - menuWidth - 8),
        ),
        maxHeight,
        width: menuWidth,
      });
    };
    place();
    const frame = requestAnimationFrame(() => {
      const items = menu.current?.querySelectorAll<HTMLButtonElement>(
        "button:not(:disabled)",
      );
      const button = trigger();
      const last = button?.dataset.menuFocus === "last";
      // Read once: a later click with the mouse starts from the first item again.
      delete button?.dataset.menuFocus;
      (last ? items?.[items.length - 1] : items?.[0])?.focus();
      place();
    });
    const outside = (e: PointerEvent) => {
      const node = e.target as Node;
      if (!menu.current?.contains(node) && !trigger()?.contains(node))
        callbacks.current.onClose();
    };
    window.addEventListener("pointerdown", outside);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
    };
  }, [open, active, trigger]);
  useLayoutEffect(() => {
    if (!active && open) callbacks.current.onClose();
  }, [active, open]);
  const savedNote =
    saved && active
      ? createPortal(
          // The tool's status line announces the save, so screen readers do not hear it twice.
          <div
            className="resource-saved-note"
            aria-hidden="true"
            data-testid="saved-note"
            style={{
              position: "fixed",
              top: saved.top,
              left: saved.left,
              zIndex: 1000,
              padding: "4px 10px",
              borderRadius: 6,
              background: "var(--green)",
              color: "var(--paper)",
              fontWeight: 600,
              fontSize: "var(--button-label)",
              lineHeight: 1.4,
              pointerEvents: "none",
            }}
          >
            ✓ {SAVED_NOTE}
          </div>,
          globalThis.document.body,
        )
      : null;
  const wordSetupDialog = wordSetup && active ? <WordSetupDialog onClose={() => setWordSetup(false)} /> : null;
  if (!open || !active)
    return (
      <>
        {savedNote}
        {wordSetupDialog}
      </>
    );
  const listed = typeof open === "string" ? actions.filter((item) => (item.menu ?? "file") === open) : actions;
  const items: DownloadAction[] = wordHelp && open !== "download"
    ? [...listed, { label: WORD_SETUP_LABEL, action: () => setWordSetup(true), separator: true, picker: true }]
    : listed;
  async function invoke(item: DownloadAction) {
    if (invoking.current || item.disabled) return;
    invoking.current = true;
    setBusy(true);
    onBusyChange?.(true);
    let success = false;
    try {
      await item.action();
      success = true;
      if (item.success) onMessage(item.success);
      if (item.label === SAVE_EDITABLE_LABEL) {
        // Tools without their own success text still get an announced confirmation.
        if (!item.success) onMessage(`${SAVED_NOTE}.`);
        const rect = trigger()?.getBoundingClientRect();
        setSaved({
          top: rect ? rect.bottom + 4 : 8,
          left: rect ? Math.max(8, rect.left) : 8,
        });
      }
    } catch (error) {
      onMessage(
        error instanceof Error
          ? error.message
          : "This action could not be completed. Try again, or save an editable file from the File menu.",
        true,
      );
    } finally {
      invoking.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
    if (success) close(!item.picker);
    else
      requestAnimationFrame(() => {
        if (callbacks.current.active && callbacks.current.open) {
          [
            ...(menu.current?.querySelectorAll<HTMLButtonElement>(
              "button:not(:disabled)",
            ) ?? []),
          ]
            .find((button) => button.getAttribute("aria-label") === item.label)
            ?.focus();
        }
      });
  }
  const menuPortal = createPortal(
    <div
      ref={menu}
      id={id}
      className="resource-download-menu"
      role="menu"
      aria-label={open === "download" ? "Download" : "File"}
      aria-busy={busy}
      style={position}
      onKeyDown={(e) => {
        const items = [
          ...(menu.current?.querySelectorAll<HTMLButtonElement>(
            "button:not(:disabled)",
          ) ?? []),
        ];
        const index = items.indexOf(
          globalThis.document.activeElement as HTMLButtonElement,
        );
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
          e.preventDefault();
          e.stopPropagation();
          const next =
            e.key === "Home"
              ? 0
              : e.key === "End"
                ? items.length - 1
                : (index + (e.key === "ArrowDown" ? 1 : -1) + items.length) %
                  items.length;
          items[next]?.focus();
        }
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          close(true);
        }
        if (e.key === "Tab") {
          e.preventDefault();
          e.stopPropagation();
          const button = trigger();
          const focusable = [
            ...globalThis.document.querySelectorAll<HTMLElement>(
              'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]',
            ),
          ].filter(
            (el) =>
              !menu.current?.contains(el) &&
              el.getClientRects().length &&
              !el.closest("[hidden],[inert]"),
          );
          const start = button ? focusable.indexOf(button) : -1;
          close();
          focusable[start + (e.shiftKey ? -1 : 1)]?.focus();
        }
      }}
    >
      {items.some((item) => item.group) && <p className="md-copy-menu-head">Which copy?</p>}
      {items.map((item, index) => {
        if (item.group && items[index - 1]?.group === item.group) return null;
        if (item.group) {
          const members = items.filter((other) => other.group === item.group);
          const info = COPY_GROUPS[item.group];
          const note = members.find((other) => other.description)?.description;
          return (
            <div key={item.group} className={`md-copy-group md-copy-${item.group}`} role="group" aria-label={item.group === "both" ? "Both copies" : info.title}>
              {item.group !== "both" && (
                <div className="md-copy-title">
                  <strong>{info.title}</strong>
                  {item.group === "answers" && <span className="md-copy-tag">ANSWERS</span>}
                  <small>{info.text}</small>
                  {note && item.group === "answers" && (
                    <small className="md-copy-note" id={`${id}-description-${index}`}>
                      {note}
                    </small>
                  )}
                </div>
              )}
              <div className="md-copy-formats">
                {members.map((member) => (
                  <button
                    key={member.label}
                    role="menuitem"
                    aria-label={member.label}
                    aria-describedby={item.group === "answers" && note ? `${id}-description-${index}` : undefined}
                    title={member.group === "both" ? member.description : undefined}
                    tabIndex={-1}
                    disabled={busy || member.disabled}
                    onClick={() => void invoke(member)}
                  >
                    {member.short ?? member.label}
                    {member.group === "both" && member.description && <small>{member.description}</small>}
                  </button>
                ))}
              </div>
            </div>
          );
        }
        return (
          <div key={item.label}>
            {item.separator && index > 0 && <div role="separator" />}
            <button
              role="menuitem"
              aria-label={item.label}
              aria-describedby={
                item.description ? `${id}-description-${index}` : undefined
              }
              tabIndex={-1}
              disabled={busy || item.disabled}
              onClick={() => void invoke(item)}
            >
              <strong>{item.label}</strong>
              {item.description && (
                <small id={`${id}-description-${index}`}>
                  {item.description}
                </small>
              )}
            </button>
          </div>
        );
      })}
      {items.some((item) => item.group) && <p className="md-copy-menu-note">{copyNote}</p>}
    </div>,
    globalThis.document.body,
  );
  return (
    <>
      {savedNote}
      {menuPortal}
      {wordSetupDialog}
    </>
  );
}
