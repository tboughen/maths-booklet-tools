import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { HistoryButtons } from "./HistoryButtons";
import { ShortcutsCard } from "./ShortcutsCard";
import "./shortcuts-card.css";
import type { MenuKind } from "./EditorDownloadMenu";
import { exampleOfStep } from "../editor-kit/labels";

/** Starts the print-font fetch once, on the first sign of an export (U57). */
let preloaded = false;
function preloadExportFonts() {
  if (preloaded) return;
  preloaded = true;
  void import("../export/portable").then((m) => m.preloadPortableFonts()).catch(() => (preloaded = false));
}
import {
  ChevronDown,
  Copy,
  Download,
  LoaderCircle,
  RotateCcw,
  X,
} from "lucide-react";

interface EditorToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** Name of the step Undo would reverse, such as "add row" (U8). */
  undoLabel?: string;
  /** Name of the step Redo would restore. */
  redoLabel?: string;
  /** `history.resetStep`: set while the latest event is a newly made Reset step (U25). */
  resetStep?: number;
  /** False while the page is switched away from; the reset notice closes then. */
  active?: boolean;
  onReset: () => void;
  resetDisabled?: boolean;
  exportDisabled?: boolean;
  busy?: boolean;
  onCopy: () => void;
  onCopyClipboard: () => void;
  /** Which of the two menus is open, if either. */
  menuOpen: MenuKind | false;
  /** Pressing Download or File opens that menu, or closes it if it is the one open. */
  onMenuChange: (open: MenuKind | false) => void;
  menuId?: string;
  menuDisabled?: boolean;
  /** The tool's `ExampleGallery`: its "Examples" button sits before Start again. */
  examples?: ReactNode;
  /** The tool's answers switch (`AnswerPreviewToggle` or `AnswerCopyToggle`), if it has hidden answers. */
  answers?: ReactNode;
  /**
   * The step note from `useUndoNote` (editor-kit): what an undoable step that used to ask "Are you sure?" did, shown
   * in the same place and style as the Start again notice, with Undo. The Start again or example notice wins.
   */
  stepNote?: { text: string; onClose: () => void };
}

/** Common document actions; specialist editing controls belong to the inspector. */
export function EditorToolbar(props: EditorToolbarProps) {
  return (
    <>
      <Toolbar {...props} />
      {/* Out of sight beside the settings until a keyboard reaches it: one press skips the diagram's many targets. */}
      <button
        type="button"
        className="editor-inspector-link"
        onClick={(event) => {
          const inspector = event.currentTarget.closest(".workspace")?.querySelector<HTMLElement>(".inspector-stack");
          if (inspector) {
            inspector.tabIndex = -1;
            inspector.focus();
            inspector.scrollIntoView({ block: "start", behavior: "auto" });
          }
        }}
      >
        Edit settings ↓
      </button>
    </>
  );
}

function Toolbar(props: EditorToolbarProps) {
  const bar = useRef<HTMLDivElement>(null);
  // Reset is confirmed first; once done, a visible notice offers Undo until the next change (U25).
  // The history marks a newly recorded reset step with its own number and clears it on the next undo, redo or
  // change, so the notice opens for each new reset and never for an undo or redo that lands on one.
  // Seeded with no reset, so a toolbar that mounts just after one (a page swapping its editor) still shows it.
  const [trackedReset, setTrackedReset] = useState<number | undefined>();
  const [noticeOpen, setNoticeOpen] = useState(false);
  if (trackedReset !== props.resetStep) {
    setTrackedReset(props.resetStep);
    setNoticeOpen(props.resetStep !== undefined);
  }
  // A page that is switched away from closes its notice, so it is not waiting there on return.
  if (noticeOpen && props.active === false) setNoticeOpen(false);
  // Set when the notice closes with focus inside it (by its buttons, a key, a later step or a page switch).
  const focusAfterNotice = useRef(false);
  useEffect(() => {
    if (noticeOpen || !focusAfterNotice.current) return;
    focusAfterNotice.current = false;
    // The notice's buttons are gone, so keep focus in the toolbar: Undo if it can still act, else Reset.
    const undo = bar.current?.querySelector<HTMLButtonElement>('button[aria-label="Undo"]:not(:disabled)');
    (undo ?? bar.current?.querySelector<HTMLButtonElement>(".reset-button"))?.focus();
  }, [noticeOpen]);
  const closeNotice = () => setNoticeOpen(false);
  useLayoutEffect(() => {
    const element = bar.current;
    const parent = element?.parentElement;
    if (!element || !parent) return;
    const measure = () => {
      parent.style.setProperty(
        "--editor-toolbar-height",
        `${element.getBoundingClientRect().height}px`,
      );
      const stage = parent.querySelector<HTMLElement>(":scope > .editor-stage");
      if (!stage?.clientWidth) return;
      // Where the stage starts in the card: the answers label sits over its top corner.
      parent.style.setProperty("--editor-stage-top", `${stage.offsetTop}px`);
      const top = stage.getBoundingClientRect().top + window.scrollY;
      // On a window too short for the editor frame, the stage and the foot strip under it end
      // together just above the foot of the window. Rows a tool keeps under the strip follow on,
      // as they always have: counting them here would squeeze the diagram on a laptop.
      const foot = parent.querySelector<HTMLElement>(":scope > .editor-foot");
      parent.style.setProperty(
        "--resource-stage-height",
        `${Math.max(320, window.innerHeight - top - (foot?.offsetHeight ?? 0) - 20)}px`,
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(parent);
    for (const row of parent.querySelectorAll(":scope > .editor-foot, :scope > .editor-stage")) observer.observe(row);
    // A row arriving above the stage (a warning, a pending note) moves it without resizing anything.
    const rows = new MutationObserver(measure);
    rows.observe(parent, { childList: true });
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      rows.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  return (
    <div
      ref={bar}
      className="editor-toolbar"
      role="group"
      aria-label="Resource utilities"
    >
      <div className="tool-group" role="group" aria-label="History, examples and start again">
        <HistoryButtons
          canUndo={props.canUndo}
          canRedo={props.canRedo}
          onUndo={props.onUndo}
          onRedo={props.onRedo}
          undoLabel={props.undoLabel}
          redoLabel={props.redoLabel}
        />
        {props.examples}
        <button
          className="tool-button reset-button"
          disabled={props.resetDisabled}
          aria-label="Start again"
          title="Start again from this tool's starting resource"
          onClick={props.onReset}
        >
          <RotateCcw size={17} aria-hidden="true" />
          <span>Start again</span>
        </button>
      </div>
      {props.answers ? <div className="editor-view-actions">{props.answers}</div> : null}
      <div
        className="editor-copy-actions"
        // Export intent: fetch the print fonts before the click (U57).
        onPointerEnter={preloadExportFonts}
        onFocus={preloadExportFonts}
      >
        <button
          className="copy-main clipboard-copy"
          disabled={props.exportDisabled || props.busy}
          title="A picture for slides or the board"
          onClick={props.onCopyClipboard}
        >
          <Copy size={17} aria-hidden="true" />
          Copy image
        </button>
        <div className="editor-file-actions">
          <button
            className="copy-main"
            disabled={props.exportDisabled || props.busy}
            title="Pastes into Word at the real print size shown under the diagram"
            onClick={props.onCopy}
          >
            {props.busy ? (
              <LoaderCircle className="spin" size={17} aria-hidden="true" />
            ) : (
              <Copy size={17} aria-hidden="true" />
            )}
            {props.busy ? "Preparing…" : "Copy for Word"}
          </button>
          <MenuButton kind="download" label="Download" disabled={props.exportDisabled || props.busy} menuOpen={props.menuOpen} menuId={props.menuId} onMenuChange={props.onMenuChange}>
            <Download className="menu-icon" size={17} aria-hidden="true" />
          </MenuButton>
          <MenuButton kind="file" label="File" disabled={(props.menuDisabled ?? props.exportDisabled) || props.busy} menuOpen={props.menuOpen} menuId={props.menuId} onMenuChange={props.onMenuChange} />
        </div>
      </div>
      <ShortcutsCard active={props.active} anchor={bar} />
      {/* The live region is always mounted, so screen readers announce the notice when it appears. */}
      <div className="editor-reset-status" aria-live="polite">
        {!noticeOpen && props.stepNote && (
          <StepNotice
            text={props.stepNote.text}
            canUndo={props.canUndo}
            onUndo={() => {
              props.stepNote?.onClose();
              props.onUndo();
            }}
            onDismiss={props.stepNote.onClose}
            onCloseWithFocus={() => (focusAfterNotice.current = true)}
          />
        )}
        {noticeOpen && (
          <ResetNotice
            example={exampleOfStep(props.undoLabel)}
            canUndo={props.canUndo}
            onUndo={() => {
              closeNotice();
              props.onUndo();
            }}
            onDismiss={closeNotice}
            onCloseWithFocus={() => (focusAfterNotice.current = true)}
          />
        )}
      </div>
    </div>
  );
}

/**
 * Download or File: a button that opens its menu (`EditorDownloadMenu`), which finds it by
 * `data-menu-id` and `data-menu`. Only the button whose menu is open says that it controls it.
 */
function MenuButton({
  kind,
  label,
  disabled,
  menuOpen,
  menuId,
  onMenuChange,
  children,
}: Pick<EditorToolbarProps, "menuOpen" | "menuId" | "onMenuChange"> & { kind: MenuKind; label: string; disabled?: boolean; children?: ReactNode }) {
  const open = menuOpen === kind;
  return (
    <button
      className="file-menu-button"
      data-menu={kind}
      data-menu-id={menuId}
      disabled={disabled}
      aria-label={label}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={open ? menuId : undefined}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          event.currentTarget.dataset.menuFocus = event.key === "ArrowUp" ? "last" : "first";
          if (!open) onMenuChange(kind);
        }
        if (event.key === "Enter" || event.key === " ") event.currentTarget.dataset.menuFocus = "first";
      }}
      onClick={() => onMenuChange(open ? false : kind)}
    >
      {children}
      <span>{label}</span> <ChevronDown size={16} aria-hidden="true" />
    </button>
  );
}

/**
 * The undo toast after a step that loads a whole resource without asking first (U25, USE-55): "Started again. Undo"
 * or "Example loaded: Missing hypotenuse. Undo". Says, as it closes, whether focus was inside it.
 */
/** The step note: "✓ Pasted 3 rows. Undo", in the Start again notice's place and style. */
function StepNotice(props: { text: string; canUndo: boolean; onUndo: () => void; onDismiss: () => void; onCloseWithFocus: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(props.onCloseWithFocus);
  latest.current = props.onCloseWithFocus;
  useLayoutEffect(() => {
    const element = box.current;
    return () => {
      if (element?.contains(document.activeElement)) latest.current();
    };
  }, []);
  return (
    <div ref={box} className="editor-reset-notice editor-step-notice">
      <span>✓ {props.text.replace(/[.!]$/, "")}.</span>
      <button type="button" className="editor-reset-undo" aria-label="Undo this step" disabled={!props.canUndo} onClick={props.onUndo}>
        Undo
      </button>
      <button type="button" className="editor-reset-close" aria-label="Dismiss notice" onClick={props.onDismiss}>
        <X size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

function ResetNotice(props: { example?: string; canUndo: boolean; onUndo: () => void; onDismiss: () => void; onCloseWithFocus: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(props.onCloseWithFocus);
  latest.current = props.onCloseWithFocus;
  // Runs before React removes the buttons, while the focused one is still in the document.
  useLayoutEffect(() => {
    const element = box.current;
    return () => {
      if (element?.contains(document.activeElement)) latest.current();
    };
  }, []);
  return (
    <div ref={box} className="editor-reset-notice">
      <span>{props.example ? `✓ Example loaded: ${props.example}.` : "✓ Started again."}</span>
      <button
        type="button"
        className="editor-reset-undo"
        aria-label={props.example ? "Undo loading the example" : "Undo start again"}
        disabled={!props.canUndo}
        onClick={props.onUndo}
      >
        Undo
      </button>
      <button type="button" className="editor-reset-close" aria-label="Dismiss notice" onClick={props.onDismiss}>
        <X size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
