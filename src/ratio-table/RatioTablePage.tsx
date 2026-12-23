import { useTitleNote } from "../site/TitleNote";
import { TITLE_NOTE_STEP, withAbout } from "../site/titleNoteData";
import { useWorkedNotes } from "../site/WorkedNotes";
import { WORKED_STEP, withWorkedNotes } from "../site/workedNotesData";
import { answerSize, workedIssue } from "../export/worked";
import { workedOf } from "../../packages/envelope-core/src/worked";
import { aboutOf } from "../../packages/envelope-core/src/about";
import { speakRatio } from "./speakRatio";
import { houseRatio } from "./house";
import { pathLink } from "../site/routes";
import { ExampleGallery, ReturnToDiagram } from "../examples/ExampleGallery";
import { StartFromStrip } from "../examples/StartFromStrip";
import {
  ratioGallery,
  ratioTeachingGallery,
} from "../examples/galleryCatalogue";
import { AnswerCopyToggle } from "../site/AnswerPreviewToggle";
import { EditorFoot } from "../site/EditorFoot";
import { EditorHint } from "../site/EditorHint";
import { ResourceSaveStatus } from "../site/ResourceSaveStatus";
import {
  EditorDownloadMenu,
  type MenuKind,
} from "../site/EditorDownloadMenu";
import { diagramFileMenu } from "../site/fileMenu";
import { CopyStatus } from "../site/CopyStatus";
import { answersCopyNote } from "../site/pupilSpaces";
import { formatResourceSize } from "../site/resourceSizeFormat";
import { copyPngToClipboard } from "../export/clipboard";
import { ratioPrintPng } from "./export";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, MousePointer2, Type, Wrench } from "lucide-react";
import { OptionsBox } from "../site/OptionsBox";
import { FoldCard } from "../site/CardHelp";
import { useMoreBelow } from "../site/useMoreBelow";
import { useCoarsePointer } from "../site/labelTargetHooks";
import { togglePupilSpace } from "../editor-kit/visibility";
import { cellVisibility, withCellVisibility } from "./cellVisibility";
import { spokenHeading } from "../../packages/ratio-table-core/src/schema";
import {
  applyRatioOperations,
  decodeRatio,
  starterRatioTable,
  parseRatioFile,
  ratioEditorLink,
  ratioMetrics,
  ratioWarnings,
  renderRatioSvg,
  RATIO_MAX_FILE_BYTES,
  RATIO_MAX_LINK_LENGTH,
} from "../../packages/ratio-table-core/src/interchange";
import type {
  RatioOperation,
  RatioEnvelope,
} from "../../packages/ratio-table-core/src/interchange";
import { downloadBlob } from "../export/clipboard";
import { copyRatioForWord, downloadRatioBoth, downloadRatioImage, hasRatioAnswers } from "./export";
import {
  loadRatioRecovery,
  saveRatio,
  startRatioAfterRecovery,
} from "./persistence";
import { RatioCanvas } from "./RatioCanvas";
import type { RatioSelection } from "./RatioCanvas";
import { RatioInspector } from "./RatioInspector";
import { RatioDialog } from "./RatioDialog";
import { EditorToolbar } from "../site/EditorToolbar";
import { PageHeading, Panel } from "../site/PageHeading";
import "./ratio-table.css";
import "../site/settings-kit.css";
import { handleUndoKeys, objectKeyCommand, useDocumentHistory, redoLabel as redoStepName, undoLabel as undoStepName, operationLabel, stepName, exampleStep } from "../editor-kit";
import { downloadName } from "../export/filenames";

type Pending = {
  title: string;
  envelope?: RatioEnvelope;
  action?: () => void;
  confirmLabel?: string;
  fromLink?: boolean;
  description?: string;
};
// Editing guides show where the empty rows are; they never appear in exports (U19). On unless
// the teacher has turned them off on this device.
const GUIDES_PREFERENCE = "maths-booklet-tools:ratio-table:guides";
function readGuidesPreference() {
  try {
    return localStorage.getItem(GUIDES_PREFERENCE) !== "off";
  } catch {
    return true;
  }
}
function saveGuidesPreference(on: boolean) {
  try {
    if (on) localStorage.removeItem(GUIDES_PREFERENCE);
    else localStorage.setItem(GUIDES_PREFERENCE, "off");
  } catch {
    // Optional device preference.
  }
}

/** The plain example a first visit opens on, and the Start from strip's pictures (campaign change 3). */
const FIRST_EXAMPLE = "ratio-plain-unitary";
const START_FROM = [FIRST_EXAMPLE, "ratio-plain-multiplier", "ratio-plain-recipe", "ratio-plain-best-buy", "ratio-simple", "ratio-fraction"];
export default function RatioTablePage({
  active = true,
}: {
  active?: boolean;
}) {
  const [opened] = useState({ example: null as string | null });
  const [startup] = useState(() =>
    loadRatioRecovery(() => {
      // Nothing saved on this device: open on a finished plain example (campaign change 3).
      const plain = ratioTeachingGallery.find((e) => e.id === FIRST_EXAMPLE);
      if (!plain) return houseRatio(starterRatioTable());
      opened.example = FIRST_EXAMPLE;
      return houseRatio(plain.make(false));
    }),
  );
  const [startedFrom, setStartedFrom] = useState(() => ({ id: opened.example, envelope: startup.envelope }));
  const [recovery, setRecovery] = useState(startup.recovery),
    [recoveryDownloaded, setRecoveryDownloaded] = useState(false);
  const {
    history,
    commit: record,
    undo: stepBack,
    redo: stepForward,
  } = useDocumentHistory<RatioEnvelope>(startup.envelope, {
    equals: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  });
  const [saveState, setSaveState] = useState(startup.error ? "error" : "saved");
  const [message, setMessage] = useState(startup.error ?? "");
  const [exportsOpen, setExportsOpen] = useState<MenuKind | false>(false);
  const [busy, setBusy] = useState(false),
    [zoom, setZoom] = useState(0),
    [viewScale, setViewScale] = useState(0),
    [guides, setGuides] = useState(readGuidesPreference);
  // The preview is the pupil copy unless the teacher asks to see hidden answers. Never saved.
  const [showAnswers, setShowAnswers] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null),
    [inputVersion, setInputVersion] = useState(0);
  const [selection, setSelection] = useState<RatioSelection>(null);
  const [selectionActive, setSelectionActive] = useState(false);
  const editor = useRef<HTMLDivElement>(null);
  const [boxAnchor, setBoxAnchor] = useState<HTMLElement | null>(null);
  const stackRef = useMoreBelow<HTMLElement>(),
    coarse = useCoarsePointer();
  const [tool, setTool] = useState<"edit" | "arrow">("edit");
  const [arrowFrom, setArrowFrom] = useState<string | null>(null);
  const [pendingInputs, setPendingInputs] = useState<Set<string>>(
    () => new Set(),
  );
  const file = useRef<HTMLInputElement>(null),
    current = useRef(history.present),
    blocked = useRef(recovery);
  current.current = history.present;
  blocked.current = recovery;
  const envelope = history.present,
    document = envelope.document,
    metrics = ratioMetrics(document),
    warnings = ratioWarnings(envelope),
    answerSvg = renderRatioSvg(document, "answer"),
    notesIssue = workedIssue(answerSvg, envelope);
  // Fields apply as typed (campaign change 2): a cell holding text that is not a number locks nothing; exports use the last good table.
  const exportDisabled = !!recovery || busy;
  const onInputPending = useCallback(
    (key: string, value: boolean) =>
      setPendingInputs((previous) => {
        if (previous.has(key) === value) return previous;
        const next = new Set(previous);
        if (value) next.add(key);
        else next.delete(key);
        return next;
      }),
    [],
  );
  const commit = useCallback((next: RatioEnvelope, label?: string) => {
    if (blocked.current)
      throw Error("Save the recovery copy before replacing the saved table.");
    record(next, label);
  }, [record]);
  function operations(ops: RatioOperation[]) {
    commit(applyRatioOperations(current.current, ops), operationLabel(ops));
  }
  /**
   * The options box sits beside the whole table, never over it: a box beside one cell would cover the next one, and
   * the table is typed in like a spreadsheet.
   */
  function openBox(from: HTMLElement) {
    setBoxAnchor(from);
  }
  /** Double-click a cell: a pupil space, and again back to the value (one undo step). */
  function toggleCell(rowId: string, column: number) {
    const cell = current.current.document.rows.find((r) => r.id === rowId)?.cells[column];
    if (!cell) return;
    const next = withCellVisibility(cell, togglePupilSpace(cellVisibility(cell)));
    if (typeof next === "string") return setMessage(next);
    attempt(() => operations([{ op: "set_cell", rowId, column: column as 0 | 1 | 2, cell: next }]));
  }
  function attempt(action: () => void) {
    try {
      action();
      setMessage("");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "The table could not be changed.",
      );
    }
  }
  const undo = useCallback(() => {
    stepBack();
    setInputVersion((v) => v + 1);
    setPendingInputs(new Set());
    setSelection(null);
    setArrowFrom(null);
    setTool("edit");
  }, [stepBack]);
  const redo = useCallback(() => {
    stepForward();
    setInputVersion((v) => v + 1);
    setPendingInputs(new Set());
    setSelection(null);
    setArrowFrom(null);
    setTool("edit");
  }, [stepForward]);
  useEffect(() => {
    if (recovery) return;
    setSaveState("saving");
    const timeout = window.setTimeout(() => {
      try {
        saveRatio(envelope);
        setSaveState("saved");
      } catch {
        setSaveState("error");
        setMessage(
          "Device storage is unavailable. Save an editable file to keep your work.",
        );
      }
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [envelope, recovery]);
  useEffect(() => {
    const flush = () => {
      if (!blocked.current) {
        try {
          saveRatio(current.current);
        } catch {
          /* The visible save state already handles storage failure. */
        }
      }
    };
    window.addEventListener("pagehide", flush);
    return () => {
      flush();
      window.removeEventListener("pagehide", flush);
    };
  }, []);
  useEffect(() => {
    function link() {
      if (
        !active ||
        !location.hash.startsWith("#ratio-table=") ||
        blocked.current
      )
        return;
      try {
        if (location.href.length > RATIO_MAX_LINK_LENGTH)
          throw Error(
            "This link is too large. Open the editable JSON instead.",
          );
        setPending({
          title: "Open this ratio table?",
          envelope: decodeRatio(location.hash.slice(13)),
          fromLink: true,
        });
      } catch (error) {
        setMessage(
          error instanceof Error ? error.message : "The link cannot be read.",
        );
      }
    }
    link();
    window.addEventListener("hashchange", link);
    return () => window.removeEventListener("hashchange", link);
  }, [active, recovery]);
  useEffect(() => {
    if (!active) return;
    function keyboard(e: KeyboardEvent) {
      if (globalThis.document.querySelector('[aria-modal="true"]')) return;
      const target = e.target as HTMLElement | null;
      if (target?.matches("input, select, textarea, [contenteditable='true']"))
        return;
      if (handleUndoKeys(e, { undo, redo })) return;
      if (e.key === "Escape") {
        setExportsOpen(false);
        setTool("edit");
        setArrowFrom(null);
      }
      const command = objectKeyCommand(e);
      if (command?.kind === "deselect" && !pendingInputs.size) setSelection(null);
      // U9: Delete removes the selected arrow, never a row or column.
      if (command?.kind === "delete" && selection?.kind === "step" && !pendingInputs.size && !recovery) {
        e.preventDefault();
        const from = selection.from;
        attempt(() => {
          operations([{ op: "remove_transition", from }]);
          setSelection(null);
        });
      }
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  });
  async function runExport(action: () => Promise<void>, success = "") {
    if (exportDisabled) return;
    setBusy(true);
    setExportsOpen(false);
    try {
      await action();
      setMessage(success);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "The export could not be prepared.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function openFile(selected: File | undefined) {
    if (!selected) return;
    try {
      if (selected.size > RATIO_MAX_FILE_BYTES)
        throw Error("Choose a ratio-table JSON smaller than 64 KiB.");
      setPending({
        title: "Open this ratio table?",
        envelope: parseRatioFile(await selected.text()),
      });
      setExportsOpen(false);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "The file cannot be read.",
      );
    }
    if (file.current) file.current.value = "";
  }
  const cancelPending = useCallback(() => {
    setPending((previous) => {
      if (previous?.fromLink)
        window.history.replaceState(
          null,
          "",
          location.pathname + location.search,
        );
      return null;
    });
  }, []);
  // Pupil spaces: hidden cells, headings and arrows. Each keeps its value, which the answers copy prints.
  const ratioSpaces =
    envelope.document.headings.filter((h) => h.hidden).length +
    envelope.document.rows.reduce((n, r) => n + r.cells.filter((c) => c.kind === "hidden").length, 0) +
    envelope.document.transitions.filter((t) => t.hidden).length;
  // What the screen and the copy buttons show (with no saved answers the two copies are the same).
  const ratioView: "pupil" | "answer" = showAnswers ? "answer" : "pupil";
  const ratioTally = { spaces: ratioSpaces, answered: ratioSpaces };
  /** Loads a whole table at once: an example or Start again. Undo brings the work back (USE-55). */
  function accept(next: RatioEnvelope, label: string) {
    if (recovery || pendingInputs.size > 0) return;
    attempt(() => {
      commit(next, label);
      setInputVersion((v) => v + 1);
      setSelection(null);
      setTool("edit");
      setArrowFrom(null);
    });
    setExportsOpen(false);
  }
  const structureDisabled = !!recovery;
  useEffect(() => {
    if (!active) return;
    function clickAway(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      // The options box sits outside the editor (it floats over the page); pressing in it keeps the selection.
      if (target.closest(".md-options-box")) return;
      if (
        event.composedPath().includes(editor.current as EventTarget) &&
        target.closest(
          ".ratio-inline-cell, .ratio-inline-heading, .ratio-inline-factor, .ratio-arrow-target, .ratio-row-target, .ratio-selection-panel input, .ratio-selection-panel select, .ratio-selection-panel button, .ratio-selection-panel label, [data-ratio-select], .ratio-action-pair button, .ratio-settings details button",
        )
      )
        return;
      setSelectionActive(false);
      setTool("edit");
      setArrowFrom(null);
      // Keep invalid panel drafts mounted, but clear all diagram selection.
      if (!Array.from(pendingInputs).some((key) => !key.startsWith("inline-")))
        setSelection(null);
    }
    globalThis.document.addEventListener("click", clickAway);
    return () => globalThis.document.removeEventListener("click", clickAway);
  }, [active, pendingInputs]);
  useEffect(() => {
    if (!selectionActive && !pendingInputs.size) setSelection(null);
  }, [selectionActive, pendingInputs]);
  useEffect(() => {
    if (boxAnchor && (!selection || !boxAnchor.isConnected)) setBoxAnchor(null);
  }, [boxAnchor, selection]);
  function showSelection(next: RatioSelection) {
    setSelection(next);
    setSelectionActive(true);
  }
  function selectItem(next: RatioSelection) {
    // A box holding text that can't be used stays open, so its reason stays in view (nothing else locks).
    if (
      Array.from(pendingInputs).some((key) => !key.startsWith("inline-")) &&
      JSON.stringify(selection) !== JSON.stringify(next)
    ) {
      setMessage(
        "A box beside the table holds a value that can't be used yet. Fix it, or press Escape there to put the last good value back.",
      );
      return;
    }
    showSelection(next);
  }
  function addRow() {
    attempt(() => {
      let index = 1;
      while (document.rows.some((row) => row.id === `row-${index}`)) index++;
      operations([
        {
          op: "add_row",
          after: document.rows.at(-1)!.id,
          row: {
            id: `row-${index}`,
            cells: document.headings.map(() => ({ kind: "empty" })),
          },
        },
      ]);
      setTool("edit");
      setArrowFrom(null);
      showSelection({ kind: "cell", rowId: `row-${index}`, column: 0 });
      requestAnimationFrame(() =>
        globalThis.document
          .querySelector<HTMLInputElement>(
            `[aria-label="Row ${document.rows.length + 1} ${document.headings[0].text} value"]`,
          )
          ?.focus(),
      );
    });
  }
  function addColumn() {
    attempt(() => {
      const column = document.headings.length;
      const text =
        ["x", "y", "z"].find(
          (name) => !document.headings.some((heading) => heading.text === name),
        ) ?? "z";
      operations([
        {
          op: "add_column",
          heading: {
            text,
            italic: true,
            direction: text === "x" ? "right" : text === "y" ? "up" : "none",
          },
        },
      ]);
      setTool("edit");
      setArrowFrom(null);
      showSelection({ kind: "heading", column });
      requestAnimationFrame(() =>
        globalThis.document
          .querySelector<HTMLInputElement>(
            `[aria-label="Edit column ${column + 1} heading"]`,
          )
          ?.focus(),
      );
    });
  }
  function arrowRow(rowId: string) {
    if (!arrowFrom || arrowFrom === rowId) {
      setArrowFrom(rowId);
      setMessage("Choose the row immediately below to add the scaling arrow.");
      return;
    }
    const index = document.rows.findIndex((row) => row.id === arrowFrom);
    if (document.rows[index + 1]?.id !== rowId) {
      setMessage(
        "Choose the row immediately below the highlighted row. Scaling arrows connect adjacent rows.",
      );
      return;
    }
    attempt(() => {
      const existing = document.transitions.find(
        (step) => step.from === arrowFrom,
      );
      operations([
        {
          op: "set_transition",
          transition: existing ?? {
            from: arrowFrom,
            to: rowId,
            operation: "multiply",
            // Unset until the teacher types it (NUM-15): prints as an answer line, never a wrong × 2.
            factor: "",
          },
        },
        {
          op: "set_annotation_visibility",
          mode: "annotated",
          showArrows: true,
          showOperations: true,
        },
      ]);
      showSelection({ kind: "step", from: arrowFrom });
      setArrowFrom(null);
      setTool("edit");
    });
  }
  function fill(from: string) {
    const step = document.transitions.find((step) => step.from === from);
    const target = document.rows.find((row) => row.id === step?.to);
    const action = (overwrite = false) =>
      attempt(() => operations([{ op: "fill_next_row", from, overwrite }]));
    if (target?.cells.some((cell) => cell.kind === "number" || cell.kind === "hidden" || (cell.kind === "empty" && cell.value !== undefined)))
      setPending({
        title: "Replace the next row's values?",
        action: () => action(true),
        confirmLabel: "Fill next row",
        description: `This will fill all ${document.headings.length} target cells using the selected scaling operation. You can undo this change.`,
      });
    else action();
  }
  function removeRow(rowId: string) {
    attempt(() => {
      operations([{ op: "remove_row", rowId }]);
      setSelection(null);
      setArrowFrom(null);
      setTool("edit");
    });
  }
  function removeColumn(column: number) {
    attempt(() => {
      operations([{ op: "remove_column", column: column as 0 | 1 | 2 }]);
      setSelection(null);
      setArrowFrom(null);
      setTool("edit");
    });
  }
  const removalRow =
    selection?.kind === "cell"
      ? selection.rowId
      : selection?.kind === "step"
        ? selection.from
        : document.rows.at(-1)!.id;
  const removalColumn =
    selection?.kind === "cell" || selection?.kind === "heading"
      ? selection.column
      : document.headings.length - 1;
  const titleNote = useTitleNote({ active, about: aboutOf(envelope), disabled: exportDisabled, onSave: (about) => commit(withAbout(envelope, about), TITLE_NOTE_STEP) });
  const worked = useWorkedNotes({ active, notes: workedOf(envelope), size: answerSize(answerSvg), disabled: exportDisabled, onSave: (notes) => commit(withWorkedNotes(envelope, notes), WORKED_STEP) });
  return (
    <div ref={editor} className="app-shell booklet-editor ratio-app">
      <main
        className="main-content"
        id={active ? "main-content" : undefined}
        tabIndex={-1}
      >
        <PageHeading
          title="Ratio tables"
          description="Choose values, add scaling arrows and copy a clean table into Word."
        >
          <ResourceSaveStatus
            text={
              recovery
                ? "Recovery needed"
                : saveState === "saving"
                    ? "Saving…"
                    : saveState === "error"
                      ? "Not saved on device"
                      : "Saved on this device"
            }
            state={
              recovery
                ? "error"
                : saveState === "saving"
                    ? "saving"
                    : saveState === "error"
                      ? "error"
                      : "saved"
            }
          />
        </PageHeading>
        {recovery !== null && (
          <section className="ratio-recovery" role="alert">
            <strong>Recover your saved table</strong>
            <p>
              Its original file is preserved. Save a recovery copy before
              starting fresh.
            </p>
            <button
              onClick={() => {
                downloadBlob(
                  new Blob([recovery], { type: "application/json" }),
                  downloadName("ratio-table", "json", { recovery: true }),
                );
                setRecoveryDownloaded(true);
              }}
            >
              Download recovery copy
            </button>
            <button
              disabled={!recoveryDownloaded}
              onClick={() =>
                attempt(() => {
                  startRatioAfterRecovery(recovery, envelope);
                  setRecovery(null);
                  setMessage("");
                })
              }
            >
              I've saved the copy — start fresh
            </button>
          </section>
        )}
        <section className="workspace">
          <Panel className="editor-card">
            <EditorToolbar
              examples={
                <ExampleGallery
                  examples={[...ratioTeachingGallery, ...ratioGallery]}
                  active={active}
                  disabled={exportDisabled || !!pending}
                  onUse={(resource, title) => accept(resource, exampleStep(title))}
                  onWorked={(resource) => commit(resource, "use worked version")}
                />
              }
              // The honest answer model (change 1): the switch is always there, and the screen and the copy buttons follow it.
              answers={<AnswerCopyToggle checked={showAnswers} onChange={setShowAnswers} />}
              canUndo={!recovery && !!history.past.length}
              undoLabel={undoStepName(history)}
              resetStep={history.resetStep}
              active={active}
              redoLabel={redoStepName(history)}
              canRedo={!recovery && !!history.future.length}
              onUndo={undo}
              onRedo={redo}
              onReset={() => accept(houseRatio(starterRatioTable()), stepName("Reset this table?"))}
              resetDisabled={structureDisabled}
              exportDisabled={exportDisabled}
              busy={busy}
              onCopyClipboard={() =>
                void runExport(
                  () => copyPngToClipboard(() => ratioPrintPng(envelope, ratioView)),
                  "Image copied. Paste with Ctrl+V.",
                )
              }
              onCopy={() =>
                void runExport(
                  () => copyRatioForWord(envelope, ratioView),
                  "Copied for Word at " +
                    formatResourceSize(metrics.widthCm, metrics.heightCm) +
                    ". Paste with Ctrl+V.",
                )
              }
              menuId="ratio-table-downloads"
              menuOpen={exportsOpen}
              onMenuChange={setExportsOpen}
            />
            <EditorDownloadMenu
              id="ratio-table-downloads"
              wordHelp
              open={exportsOpen}
              active={active}
              onClose={() => setExportsOpen(false)}
              onBusyChange={setBusy}
              onMessage={setMessage}
              actions={diagramFileMenu({
                about: titleNote.item,
                worked: worked.item,
                svg: {
                  action: () => downloadRatioImage(envelope, "svg"),
                  disabled: exportDisabled,
                  success: "SVG download started.",
                },
                png: {
                  action: () => downloadRatioImage(envelope, "png"),
                  disabled: exportDisabled,
                  success: "PNG download started.",
                },
                pdf: {
                  action: () => downloadRatioImage(envelope, "pdf"),
                  disabled: exportDisabled,
                  success: "PDF download started.",
                },
                answers: {
                  note: hasRatioAnswers(envelope) ? undefined : answersCopyNote(ratioTally),
                  svg: { action: () => downloadRatioImage(envelope, "svg", "answer"), disabled: exportDisabled || !!notesIssue, success: "Answers SVG download started." },
                  png: { action: () => downloadRatioImage(envelope, "png", "answer"), disabled: exportDisabled || !!notesIssue, success: "Answers PNG download started." },
                  pdf: { action: () => downloadRatioImage(envelope, "pdf", "answer"), disabled: exportDisabled || !!notesIssue, success: "Answers PDF download started." },
                },
                both: {
                  action: () => downloadRatioBoth(envelope),
                  disabled: exportDisabled || !!notesIssue,
                  success: "Pupil and answers ZIP download started.",
                },
                save: {
                  action: () =>
                    downloadBlob(
                      new Blob([JSON.stringify(envelope, null, 2)], {
                        type: "application/json",
                      }),
                      downloadName("ratio-table", "json", { resource: envelope }),
                    ),
                  disabled: exportDisabled,
                  success: "Editable file download started.",
                },
                open: {
                  action: () => file.current?.click(),
                  disabled: exportDisabled,
                  success: "",
                },
                link: {
                  action: () =>
                    navigator.clipboard.writeText(
                      pathLink(ratioEditorLink(envelope, location.href)),
                    ),
                  disabled: exportDisabled,
                  success: "Editable link copied.",
                },
              })}
            />
            {titleNote.dialog}
            {worked.dialog}
            <input
              ref={file}
              className="sr-only"
              hidden
              type="file"
              accept=".json,application/json"
              aria-label="Open editable ratio-table file"
              onChange={(e) => void openFile(e.target.files?.[0])}
            />
            <StartFromStrip
              tool="ratio-table"
              examples={[...ratioTeachingGallery, ...ratioGallery]}
              ids={START_FROM}
              current={startedFrom.id && JSON.stringify(startedFrom.envelope) === JSON.stringify(envelope) ? startedFrom.id : null}
              disabled={!!recovery}
              onUse={(resource, title, id) => {
                const next = houseRatio(resource);
                setSelection(null);
                setBoxAnchor(null);
                commit(next, exampleStep(title));
                setStartedFrom({ id, envelope: next });
              }}
            />
            <RatioCanvas
              envelope={envelope}
              zoom={zoom}
              onScale={setViewScale}
              guides={guides}
              view={ratioView}
              inputVersion={inputVersion}
              disabled={!!recovery}
              structureDisabled={structureDisabled}
              pendingInputs={pendingInputs}
              selection={selectionActive ? selection : null}
              tool={tool}
              arrowFrom={arrowFrom}
              onSelect={selectItem}
              onArrowRow={arrowRow}
              onPending={onInputPending}
              onOperations={operations}
              onAddRow={addRow}
              onAddColumn={addColumn}
              onRemoveRow={() => removeRow(removalRow)}
              onRemoveColumn={() => removeColumn(removalColumn)}
              removalRowIndex={document.rows.findIndex(
                (row) => row.id === removalRow,
              )}
              removalColumnIndex={removalColumn}
              onOpen={openBox}
              onToggleCell={toggleCell}
            />
            {boxAnchor && selection && (
              <OptionsBox
                anchor={boxAnchor}
                anchorKey={JSON.stringify(selection)}
                // Out of sight under a confirmation, so it never covers the dialog's buttons.
                hidden={!active || pending !== null}
                // A cell or heading is typed in on the table itself, so its box leaves the cursor there.
                takeFocus={selection.kind === "step"}
                bounds={globalThis.document.querySelector<HTMLElement>(".ratio-stage")}
                // Beside the whole table, so it never covers a neighbouring cell; focus still goes back to the cell.
                placeBy={globalThis.document.querySelector<HTMLElement>(".ratio-canvas-layout")}
                placeByOnly
                focusField={!coarse}
                title={(() => {
                  if (selection.kind === "cell") {
                    const i = document.rows.findIndex((r) => r.id === selection.rowId);
                    return `Row ${i + 1} · ${spokenHeading(document.headings[selection.column]?.text ?? "")}`;
                  }
                  if (selection.kind === "heading") return `Column ${selection.column + 1} heading`;
                  if (selection.kind === "headings") return "Edit headings";
                  return "Scaling arrow";
                })()}
                // A refused draft in the box keeps it open, so the draft stays visible until it is fixed or cancelled.
                onClose={() => !Array.from(pendingInputs).some((key) => !key.startsWith("inline-")) && setBoxAnchor(null)}
              >
                <RatioInspector
                  part="box"
                  document={document}
                  selection={selection}
                  inputVersion={inputVersion}
                  pendingInputs={false}
                  factorDisabled={false}
                  onSelect={selectItem}
                  onPending={onInputPending}
                  onOperations={operations}
                  onAction={(ops) => attempt(() => operations(ops))}
                  onFill={fill}
                  onMessage={setMessage}
                  onOpen={openBox}
                />
              </OptionsBox>
            )}
            <EditorFoot
              zoom={zoom}
              onZoom={setZoom}
              scale={viewScale}
              size={<CopyStatus teacher={ratioView === "answer"} count={ratioTally} width={metrics.widthCm} height={metrics.heightCm} />}
              status={message}
              hint={
                <EditorHint
                  tool="ratio-table"
                  prompt={
                    tool === "arrow"
                      ? arrowFrom
                        ? "Select the row immediately below."
                        : "Select a source row, then the row below, or use the arrow settings."
                      : undefined
                  }
                >
                  Click a cell or heading and type; its options open beside it. Double-click a cell for a pupil space. Click a
                  curved arrow for its settings.
                </EditorHint>
              }
            >
              <label>
                <input
                  type="checkbox"
                  checked={guides}
                  onChange={(e) => {
                    setGuides(e.target.checked);
                    saveGuidesPreference(e.target.checked);
                  }}
                />
                Editing guides
              </label>
            </EditorFoot>
            <div className="ratio-preview-footer">
              <span>Zoom and editing guides do not appear in exports.</span>
            </div>
          </Panel>
          <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Ratio-table settings">
            <ReturnToDiagram />
            {/* Switched off during recovery. One folding column: What pupils see, the tools, then the settings. */}
            <fieldset disabled={!!recovery} className="ratio-settings">
              <RatioInspector
                part="cards"
                onMessage={setMessage}
                onOpen={openBox}
                document={document}
                selection={selection}
                inputVersion={inputVersion}
                pendingInputs={false}
                factorDisabled={false}
                onSelect={selectItem}
                onPending={onInputPending}
                onOperations={operations}
                onAction={(ops) => attempt(() => operations(ops))}
                onFill={fill}
                tools={
                  <FoldCard tool="ratio-table" title="Table tools" icon={Wrench} defaultOpen summary={tool === "arrow" ? "Adding an arrow" : "Edit"}>
                    <div
                      className="tool-group"
                      role="group"
                      aria-label="Ratio editing tools"
                    >
                      <button
                        className="tool-button"
                        aria-pressed={tool === "edit"}
                        disabled={structureDisabled}
                        onClick={() => {
                          setTool("edit");
                          setArrowFrom(null);
                          setSelection(null);
                          setSelectionActive(false);
                          setMessage("");
                        }}
                      >
                        <MousePointer2 size={18} />
                        <span>Edit</span>
                      </button>
                      <button
                        className="tool-button"
                        aria-pressed={tool === "arrow"}
                        data-ratio-select
                        disabled={structureDisabled || document.rows.length < 2}
                        onClick={() => {
                          setTool("arrow");
                          setArrowFrom(null);
                          showSelection({
                            kind: "step",
                            from: document.rows[0].id,
                          });
                          // Rows are picked on the table: no box over it. Click the new arrow for its options.
                          setMessage("");
                        }}
                      >
                        <ArrowDown size={18} />
                        <span>Add arrow</span>
                      </button>
                      <button
                        className="tool-button"
                        disabled={structureDisabled}
                        data-ratio-select
                        data-options-anchor=""
                        onClick={(ev) => {
                          setTool("edit");
                          setArrowFrom(null);
                          showSelection({ kind: "headings" });
                          openBox(ev.currentTarget);
                        }}
                      >
                        <Type size={18} />
                        <span>Edit headings</span>
                      </button>
                    </div>

                    <p className="panel-note">
                      Edit values on the table. Add and remove rows or columns
                      beside its edges.
                    </p>
                  </FoldCard>
                }
                after={
                  <>
                  {notesIssue && (
                    <section className="panel-card ratio-warnings" role="alert">
                      <h2>Fix the worked notes</h2>
                      <p>{notesIssue}</p>
                      <p>The answers copy cannot be downloaded until they fit. Change them from File, Worked notes.</p>
                    </section>
                  )}
                  {warnings.length > 0 && (
                    <section className="panel-card ratio-warnings">
                      <h2>Check the maths</h2>
                      {warnings.map((w) => (
                        <p key={w}>{w}</p>
                      ))}
                      <p>These notes stay out of the printed diagram.</p>
                    </section>
                  )}
                  </>
                }
              />
            </fieldset>
            <p className="panel-note">
              Word exports are images. Save an editable table to change it later
              in this website.
            </p>
          </aside>
        </section>
      </main>
      {active && pending && (
        <RatioDialog
          title={pending.title}
          onCancel={cancelPending}
          disabled={!!recovery || pendingInputs.size > 0}
          confirmLabel={pending.confirmLabel}
          onConfirm={() => {
            attempt(() => {
              if (pending.envelope) {
                commit(pending.envelope, stepName(pending.title));
                setInputVersion((v) => v + 1);
                setSelection(null);
                setTool("edit");
                setArrowFrom(null);
              } else pending.action?.();
            });
            cancelPending();
            setExportsOpen(false);
          }}
        >
          <p>
            {pending.envelope
              ? "Your current table stays unchanged until you open this one. You can undo the replacement."
              : (pending.description ?? "You can undo this change.")}
          </p>
          {pending.envelope && (
            <div
              className="ratio-import-preview"
              aria-label={speakRatio(pending.envelope)}
              dangerouslySetInnerHTML={{
                __html: renderRatioSvg(pending.envelope.document),
              }}
            />
          )}
        </RatioDialog>
      )}
    </div>
  );
}
