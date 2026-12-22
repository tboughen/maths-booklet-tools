import { EditorHint } from "../site/EditorHint";
import { downloadName } from "../export/filenames";
import { useTitleNote } from "../site/TitleNote";
import { useWorkedNotes } from "../site/WorkedNotes";
import { WORKED_STEP, withWorkedNotes } from "../site/workedNotesData";
import { answerSize, previewArt, workedIssue } from "../export/worked";
import { workedOf } from "../../packages/envelope-core/src/worked";
import { TITLE_NOTE_STEP, withAbout } from "../site/titleNoteData";
import { aboutOf } from "../../packages/envelope-core/src/about";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useResourceFit } from "../site/useResourceFit";
import { ExampleGallery, ReturnToDiagram } from "../examples/ExampleGallery";
import { twoWayTableGallery } from "../examples/galleryCatalogue";
import { copyStorageKey } from "../site/copyDocument";
import { EditorFoot } from "../site/EditorFoot";
import { ResourceSaveStatus } from "../site/ResourceSaveStatus";
import { EditorDownloadMenu, type MenuKind } from "../site/EditorDownloadMenu";
import { diagramFileMenu } from "../site/fileMenu";
import { CopyStatus } from "../site/CopyStatus";
import { answersCopyNote, countPupilSpaces } from "../site/pupilSpaces";
import { AnswerCopyToggle } from "../site/AnswerPreviewToggle";
import { formatResourceSize } from "../site/resourceSizeFormat";
import { EditorToolbar } from "../site/EditorToolbar";
import { PageHeading, Panel } from "../site/PageHeading";
import { RatioDialog } from "../ratio-table/RatioDialog";
import { copyPngToClipboard, downloadBlob } from "../export/clipboard";
import {
  addColumn,
  addRow,
  canonical,
  cellAt,
  completeTotals,
  create,
  FONT,
  forView,
  layout,
  MAX_CATEGORIES,
  MAX_HEADING,
  parseFile,
  removeColumn,
  removeRow,
  renderSvg,
  setCell,
  setHeading,
  setTotals,
  validate,
  warnings,
  type Envelope,
} from "../../packages/two-way-table-core/src";
import { LINK_PREFIX, parseTwoWayTableLink, twoWayTableLink } from "./links";
import { copyWord, downloadEditable, downloadImage, printPng, downloadBoth } from "./export";
import { openDraft, useDraftAutosave, handleUndoKeys, useDocumentHistory, redoLabel as redoStepName, undoLabel as undoStepName, stepName, exampleStep } from "../editor-kit";
import "../site/settings-kit.css";
import { FoldCard } from "../site/CardHelp";
import { useMoreBelow } from "../site/useMoreBelow";
import { OptionsBox } from "../site/OptionsBox";
import { VisibilitySwitch } from "../site/VisibilitySwitch";
import { LabelHit, PupilSpaceHint, QuickTip } from "../site/LabelTargets";
import { useCoarsePointer, useQuickTip, useTargetReach } from "../site/labelTargetHooks";
import { commonVisibility, visibilityStep, type Visibility } from "../editor-kit/visibility";
import { Eye, Ruler, Sigma } from "lucide-react";

const STORAGE = copyStorageKey("maths-booklet-tools:two-way-table:v1");
type Doc = Envelope["document"];
/** A cell address: a row ID (or "total") and a column ID (or "total"). */
type Address = { row: string; column: string };

function initial() {
  const start = openDraft({ key: STORAGE, parse: parseFile, fresh: create, recoveryMessage: "Saved table data needs recovery. Download the original before starting afresh." });
  return { e: start.document, recovery: start.recovery, message: start.message };
}

/** Lets each refused draft keep its reason on screen until that field is fixed or restored. */
const FieldErrors = createContext<{ lastError: () => string; report: (field: string, error: string | null) => void }>({
  lastError: () => "",
  report: () => undefined,
});
/**
 * Keeps its draft while typing; Enter or leaving applies, Escape restores. A draft the table
 * refuses stays in the box, marked invalid, with the reason beside the table.
 */
function DraftField({
  id,
  label,
  value,
  onCommit,
  disabled,
  maxLength,
  className,
  inputMode,
  onFocus,
  onHistory,
}: {
  id?: string;
  label: string;
  value: string;
  onCommit: (value: string) => boolean;
  disabled?: boolean;
  maxLength: number;
  className?: string;
  inputMode?: "decimal" | "text";
  onFocus?: () => void;
  /** With nothing typed, Ctrl+Z / Ctrl+Y go to the diagram's undo; return true when handled. */
  onHistory?: (event: ReactKeyboardEvent<HTMLInputElement>) => boolean;
}) {
  const [draft, setDraft] = useState(value);
  const [editing, setEditing] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const errors = useContext(FieldErrors);
  useEffect(() => {
    if (!editing && !invalid) setDraft(value);
  }, [value, editing, invalid]);
  const commit = () => {
    setEditing(false);
    if (draft === value) {
      errors.report(label, null);
      return setInvalid(false);
    }
    const ok = onCommit(draft);
    setInvalid(!ok);
    errors.report(label, ok ? null : `${label}: ${errors.lastError()}`);
  };
  return (
    <input
      id={id}
      className={className}
      aria-label={label}
      aria-invalid={invalid || undefined}
      value={draft}
      disabled={disabled}
      maxLength={maxLength}
      inputMode={inputMode}
      onFocus={onFocus}
      onChange={(ev) => {
        setEditing(true);
        setDraft(ev.target.value);
      }}
      onBlur={commit}
      onKeyDown={(ev: ReactKeyboardEvent<HTMLInputElement>) => {
        if (draft === value && !invalid && onHistory?.(ev)) return;
        if (ev.key === "Enter") {
          ev.preventDefault();
          commit();
        }
        // Escape undoes typing; with nothing typed it passes on, so it closes the options box.
        if (ev.key === "Escape" && (draft !== value || invalid)) {
          ev.preventDefault();
          ev.stopPropagation();
          setDraft(value);
          setEditing(false);
          setInvalid(false);
          errors.report(label, null);
        }
      }}
    />
  );
}

export default function TwoWayTablePage({ active = true }: { active?: boolean }) {
  const [startup] = useState(initial),
    documentHistory = useDocumentHistory<Envelope>(startup.e, { equals: (a, b) => canonical(a) === canonical(b) }),
    history = documentHistory.history;
  const [recovery, setRecovery] = useState<string | null>(startup.recovery),
    [protectedCopy, setProtectedCopy] = useState(false),
    [message, setMessage] = useState(startup.message),
    [zoom, setZoom] = useState(0),
    [view, setView] = useState<"pupil" | "answer">("pupil"),
    [menu, setMenu] = useState<MenuKind | false>(false),
    [busy, setBusy] = useState(false),
    [selected, setSelected] = useState<Address | null>(null),
    [boxAnchor, setBoxAnchor] = useState<HTMLElement | null>(null),
    [hideFilled, setHideFilled] = useState(true),
    [pending, setPending] = useState<{ e: Envelope; title: string; explanation: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const e = history.present,
    d = e.document,
    displayed = forView(e, view, true),
    g = layout(displayed),
    blocked = busy || recovery !== null || pending !== null;
  const fitted = useResourceFit((g.width * 96) / 25.4, (g.height * 96) / 25.4, zoom, (w) => (w < 500 ? 72 : 120));
  const answerSvg = renderSvg(forView(e, "answer"));
  const issue = [...g.issues, workedIssue(answerSvg, e)].filter(Boolean).join(" ");
  const notes = warnings(e);
  const columnIds = [...d.columns.map((c) => c.id), ...(d.totalColumn ? ["total"] : [])];
  const rowIds = [...d.rows.map((r) => r.id), ...(d.totalRow ? ["total"] : [])];
  const selectedCell = selected && rowIds.includes(selected.row) && columnIds.includes(selected.column) ? cellAt(d, selected.row, selected.column) : null;
  const stackRef = useMoreBelow<HTMLElement>();
  const quick = useQuickTip(),
    tip = quick.tip;
  const coarse = useCoarsePointer();
  const cellBoxes = rowIds.flatMap((_, i) => columnIds.map((__, j) => ({ x: g.x[j + 1], y: g.y[i + 1], width: g.x[j + 2] - g.x[j + 1], height: g.y[i + 2] - g.y[i + 1] })));
  const reach = useTargetReach(cellBoxes, (96 / 25.4) * fitted.scale, coarse);
  const everyCell = [...d.rows.flatMap((r) => r.cells), ...(d.totalRow ?? [])];
  const tally = countPupilSpaces(everyCell, (c) => c.show === "hidden", (c) => !!c.text.trim());
  const spaceCount = everyCell.filter((c) => c.show === "hidden").length;

  const lastError = useRef("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const fieldErrorContext = useRef({
    lastError: () => lastError.current,
    report: (field: string, error: string | null) =>
      setFieldErrors((all) => {
        if ((all[field] ?? null) === error) return all;
        const next = { ...all };
        if (error) next[field] = error;
        else delete next[field];
        return next;
      }),
  }).current;
  const shownMessage = message || Object.values(fieldErrors)[0] || "";
  function commit(next: Envelope | (() => Envelope), label?: string): boolean {
    if (recovery !== null) return false;
    try {
      const valid = validate(typeof next === "function" ? next() : next);
      documentHistory.commit(valid, label);
      setMessage("");
      return true;
    } catch (err) {
      lastError.current = err instanceof Error ? err.message : String(err);
      setMessage(lastError.current);
      return false;
    }
  }
  function patch(update: (n: Doc) => void) {
    if (blocked) return false;
    const n = structuredClone(e);
    update(n.document);
    return commit(n);
  }
  function undo() {
    if (blocked) return;
    documentHistory.undo();
  }
  function redo() {
    if (blocked) return;
    documentHistory.redo();
  }
  function replace(next: Envelope, title: string, explanation = "This replaces the current table. You can undo the replacement.") {
    if (!blocked) setPending({ e: next, title, explanation });
  }
  /** Loads a whole resource at once: an example, Start again, or a confirmed file or link. Undo brings the work back (USE-55). */
  function accept(p: NonNullable<typeof pending>, label = stepName(p.title)) {
    if (busy || recovery !== null) return;
    consumeLink();
    commit(p.e, label);
    setPending(null);
    setSelected(null);
    setBoxAnchor(null);
    setView("pupil");
  }
  const rowName = (id: string) => (id === "total" ? "Total" : d.rows.find((r) => r.id === id)?.heading || `row ${d.rows.findIndex((r) => r.id === id) + 1}`);
  const columnName = (id: string) =>
    id === "total" ? "Total" : d.columns.find((c) => c.id === id)?.heading || `column ${d.columns.findIndex((c) => c.id === id) + 1}`;
  const cellId = (a: Address) => `twt-cell-${a.row}-${a.column}`;
  function choose(a: Address, anchor: HTMLElement) {
    setSelected(a);
    setBoxAnchor(anchor);
  }
  /** What pupils see of one cell: one undo step. A blank cell is already a space for pupils. */
  function setVisibility(a: Address, v: Visibility) {
    const c = cellAt(d, a.row, a.column);
    if (blocked || c.show === v) return;
    if (v === "hidden" && !c.text) return setMessage("This cell is a blank with no answer: pupils already see a space. Type the answer first.");
    commit(() => setCell(e, a.row, a.column, c.text, v), visibilityStep(v, c.text || "blank cell"));
  }
  /** Every cell at once: one undo step. Blank cells stay blank spaces. */
  function setAll(v: Visibility) {
    patch((n) => {
      for (const c of [...n.rows.flatMap((r) => r.cells), ...(n.totalRow ?? [])]) c.show = v === "hidden" && !c.text ? "show" : v;
    });
  }
  function clearSpaces() {
    patch((n) => {
      for (const c of [...n.rows.flatMap((r) => r.cells), ...(n.totalRow ?? [])]) if (c.show === "hidden") c.show = "show";
    });
  }
  // The box closes when its cell goes (a smaller table, a new table, or Reset).
  const selectedDrawn = !!selectedCell;
  useEffect(() => {
    if (boxAnchor && (!selectedDrawn || !boxAnchor.isConnected)) setBoxAnchor(null);
  }, [boxAnchor, selectedDrawn]);

  // Autosave with protection for another tab's newer draft.
  const savedText = useMemo(() => canonical(history.present), [history.present]);
  const { saveState, keepStored } = useDraftAutosave({
    key: STORAGE,
    text: savedText,
    paused: recovery !== null,
    onConflict: (raw, reason) => {
      setRecovery(raw);
      setProtectedCopy(false);
      setMessage(reason === "newer" ? "A newer draft exists in another tab. Its saved data is protected." : "Saved table data changed in another tab. Download its data before replacing it.");
    },
  });
  useEffect(() => {
    if (!active) return;
    const key = (event: KeyboardEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return;
      if (handleUndoKeys(event, { undo, redo })) return;
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  async function run(action: () => Promise<void>, success = "Image copied. Paste with Ctrl+V.") {
    if (blocked || issue) return;
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage(success);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }
  const linkPending = useRef(false),
    linkSeen = useRef("");
  useEffect(() => {
    if (!active) return;
    const inspect = () => {
      if (!location.hash.startsWith(LINK_PREFIX) || linkSeen.current === location.href || blocked) return;
      linkSeen.current = location.href;
      try {
        const incoming = parseTwoWayTableLink(location.href);
        linkPending.current = true;
        replace(incoming, "Open the linked table?");
      } catch (error) {
        setMessage(error instanceof Error ? error.message : String(error));
      }
    };
    inspect();
    window.addEventListener("hashchange", inspect);
    return () => window.removeEventListener("hashchange", inspect);
  });
  function consumeLink() {
    if (linkPending.current && location.hash.startsWith(LINK_PREFIX)) window.history.replaceState(null, "", location.pathname + location.search);
    linkPending.current = false;
    linkSeen.current = "";
  }
  async function importFile(upload: File) {
    try {
      if (upload.size > 30000) throw Error("This editable file is too large.");
      replace(parseFile(await upload.text()), "Open this table?");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    }
  }
  const px = (mm: number, of: number) => `${(mm / of) * 100}%`;

  const titleNote = useTitleNote({ active, about: aboutOf(e), disabled: blocked, onSave: (about) => commit(withAbout(e, about), TITLE_NOTE_STEP) });
  const worked = useWorkedNotes({ active, notes: workedOf(e), size: answerSize(answerSvg), disabled: blocked, onSave: (notes) => commit(withWorkedNotes(e, notes), WORKED_STEP) });
  return (
    <FieldErrors.Provider value={fieldErrorContext}>
    <div className="app-shell booklet-editor pt-editor twt-editor">
      <main className="main-content" id={active ? "main-content" : undefined} tabIndex={-1}>
        <PageHeading title="Two-way tables" description="Draw exam-style two-way tables with totals, and cells left blank or hidden for pupils.">
          <ResourceSaveStatus text={saveState} />
        </PageHeading>
        <section className="workspace">
          <Panel className="editor-card">
            <EditorToolbar
              examples={
                <ExampleGallery
                  examples={twoWayTableGallery}
                  active={active}
                  disabled={blocked}
                  onUse={(resource, title) => accept({ e: resource, title, explanation: "" }, exampleStep(title))}
                  onWorked={(resource) => commit(resource, "use worked version")}
                />
              }
              answers={<AnswerCopyToggle checked={view === "answer"} disabled={blocked} onChange={(checked) => setView(checked ? "answer" : "pupil")} />}
              canUndo={!blocked && history.past.length > 0}
              canRedo={!blocked && history.future.length > 0}
              onUndo={undo}
              onRedo={redo}
              undoLabel={undoStepName(history)}
              redoLabel={redoStepName(history)}
              resetStep={history.resetStep}
              active={active}
              onReset={() => accept({ e: create(), title: "Reset the table?", explanation: "" })}
              resetDisabled={blocked}
              exportDisabled={blocked || !!issue}
              menuDisabled={blocked}
              busy={busy}
              onCopy={() => void run(() => copyWord(displayed, view === "answer"), "Copied for Word at " + formatResourceSize(g.width / 10, g.height / 10) + ". Paste with Ctrl+V.")}
              onCopyClipboard={() => void run(() => copyPngToClipboard(() => printPng(displayed, view === "answer")))}
              menuId="twt-downloads"
              menuOpen={menu}
              onMenuChange={setMenu}
            />
            <EditorDownloadMenu
              wordHelp
              id="twt-downloads"
              open={menu}
              active={active}
              onClose={() => setMenu(false)}
              onBusyChange={setBusy}
              onMessage={setMessage}
              actions={diagramFileMenu({
                about: titleNote.item,
                worked: worked.item,
                both: { action: () => downloadBoth(e), disabled: blocked || !!issue, success: "Pupil and answers ZIP download started." },
                svg: { action: () => downloadImage(e, "svg"), disabled: blocked || !!issue, success: "SVG download started." },
                png: { action: () => downloadImage(e, "png"), disabled: blocked || !!issue, success: "PNG download started." },
                pdf: { action: () => downloadImage(e, "pdf"), disabled: blocked || !!issue, success: "PDF download started." },
                answers: {
                  note: answersCopyNote(tally),
                  svg: { action: () => downloadImage(forView(e, "answer", true), "svg", true), disabled: blocked || !!issue, success: "Answers SVG download started." },
                  png: { action: () => downloadImage(forView(e, "answer", true), "png", true), disabled: blocked || !!issue, success: "Answers PNG download started." },
                  pdf: { action: () => downloadImage(forView(e, "answer", true), "pdf", true), disabled: blocked || !!issue, success: "Answers PDF download started." },
                },
                save: { action: () => downloadEditable(e), disabled: blocked, success: "Editable file download started." },
                open: { action: () => file.current?.click(), disabled: blocked, success: "" },
                link: {
                  action: () => navigator.clipboard.writeText(twoWayTableLink(e, location.href)),
                  disabled: blocked,
                  success: "Editable link copied.",
                },
              })}
            />
            {titleNote.dialog}
            {worked.dialog}
            <input
              ref={file}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(ev) => {
                const upload = ev.target.files?.[0];
                ev.target.value = "";
                if (upload) void importFile(upload);
              }}
            />
            <div className="pt-scroll editor-stage" ref={fitted.ref}>
              <div className="pt-stage">
                <div
                  className="pt-resource"
                  data-testid="two-way-table-resource"
                  style={{ width: ((g.width * 96) / 25.4) * fitted.scale, height: ((g.height * 96) / 25.4) * fitted.scale }}
                >
                  <div className="pt-art" dangerouslySetInnerHTML={{ __html: previewArt(renderSvg(displayed), e, view === "answer") }} />
                  {rowIds.map((row, i) =>
                    columnIds.map((column, j) => {
                      const c = cellAt(d, row, column),
                        key = `${row}:${column}`;
                      return (
                        <LabelHit
                          key={key}
                          what={`the cell for ${rowName(row)}, ${columnName(column)}`}
                          state={c.show}
                          text={c.text}
                          selected={selected?.row === row && selected.column === column}
                          boxOpen={boxAnchor !== null}
                          pupilView={view === "pupil"}
                          tipId="twt-quick-tip"
                          tipShown={tip?.key === key}
                          tipHandlers={quick.bind(key, c.show)}
                          disabled={blocked}
                          coarse={coarse}
                          reach={reach[i * columnIds.length + j]}
                          ghostFontPx={((FONT * 96) / 25.4) * fitted.scale}
                          style={{ left: px(g.x[j + 1], g.width), top: px(g.y[i + 1], g.height), width: px(g.x[j + 2] - g.x[j + 1], g.width), height: px(g.y[i + 2] - g.y[i + 1], g.height) }}
                          onOpen={(anchor) => choose({ row, column }, anchor)}
                          onVisibility={(v) => setVisibility({ row, column }, v)}
                        />
                      );
                    }),
                  )}
                  <QuickTip id="twt-quick-tip" tip={tip && !(boxAnchor && selected && `${selected.row}:${selected.column}` === tip.key) ? tip : null} />
                </div>
                {boxAnchor && selected && selectedCell && (
                  <OptionsBox
                    anchor={boxAnchor}
                    anchorKey={`${selected.row}:${selected.column}`}
                    focusField={!coarse}
                    title={`The cell for ${rowName(selected.row)}, ${columnName(selected.column)}`}
                    onClose={() => setBoxAnchor(null)}
                  >
                    <VisibilitySwitch name="What pupils see" caption="What pupils see" value={selectedCell.show} disabled={blocked} onChange={(v) => setVisibility(selected, v)} />
                    <div className="pt-fields">
                      <label>
                        Number
                        <DraftField
                          key={`${selected.row}-${selected.column}`}
                          onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
                          label={`Text of the cell for ${rowName(selected.row)}, ${columnName(selected.column)}`}
                          value={selectedCell.text}
                          maxLength={16}
                          inputMode="decimal"
                          disabled={blocked}
                          onCommit={(v) => commit(() => setCell(e, selected.row, selected.column, v))}
                        />
                      </label>
                    </div>
                    {!selectedCell.text && <p className="pt-note">This cell is a blank with no answer: pupils already see a space.</p>}
                  </OptionsBox>
                )}
              </div>
            </div>
            <EditorFoot
              zoom={zoom}
              onZoom={setZoom}
              scale={fitted.scale}
              size={<CopyStatus teacher={view === "answer"} count={tally} width={g.width / 10} height={g.height / 10} />}
              status={shownMessage}
              hint={
                <EditorHint tool="two-way-table">Click a cell to type a new value. Double-click it for a pupil space.</EditorHint>
              }
            >
            </EditorFoot>
            {(issue || notes.length > 0) && (
              <div className="pt-status" aria-live="polite">
                {g.issues.map((x) => (
                  <p key={x} className="pt-error" role="alert">
                    {x}
                  </p>
                ))}
                {notes.map((x) => (
                  <p key={x}>Teacher note: {x}</p>
                ))}
              </div>
            )}
            <div className="twt-grid-wrap">
              <table className="twt-grid" aria-label="Table entries">
                <thead>
                  <tr>
                    <th scope="col">
                      <DraftField
                        label="Corner heading"
                        value={d.corner}
                        maxLength={MAX_HEADING}
                        disabled={blocked}
                        onCommit={(v) => commit(() => setHeading(e, "corner", v))}
                      />
                    </th>
                    {d.columns.map((c, j) => (
                      <th key={c.id} scope="col">
                        <DraftField
                          label={`Heading for column ${j + 1}`}
                          value={c.heading}
                          maxLength={MAX_HEADING}
                          disabled={blocked}
                          onCommit={(v) => commit(() => setHeading(e, c.id, v))}
                        />
                        <button
                          type="button"
                          className="twt-remove"
                          aria-label={`Remove column ${c.heading || j + 1}`}
                          title="Remove column"
                          disabled={blocked || d.columns.length <= 1}
                          onClick={() => commit(() => removeColumn(e, c.id))}
                        >
                          ×
                        </button>
                      </th>
                    ))}
                    {d.totalColumn && (
                      <th scope="col" className="twt-total-heading">
                        Total
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {rowIds.map((row, i) => (
                    <tr key={row}>
                      <th scope="row">
                        {row === "total" ? (
                          <span className="twt-total-heading">Total</span>
                        ) : (
                          <>
                            <DraftField
                              label={`Heading for row ${i + 1}`}
                              value={d.rows[i].heading}
                              maxLength={MAX_HEADING}
                              disabled={blocked}
                              onCommit={(v) => commit(() => setHeading(e, row, v))}
                            />
                            <button
                              type="button"
                              className="twt-remove"
                              aria-label={`Remove row ${d.rows[i].heading || i + 1}`}
                              title="Remove row"
                              disabled={blocked || d.rows.length <= 1}
                              onClick={() => commit(() => removeRow(e, row))}
                            >
                              ×
                            </button>
                          </>
                        )}
                      </th>
                      {columnIds.map((column) => {
                        const c = cellAt(d, row, column),
                          here = selected?.row === row && selected.column === column;
                        return (
                          <td key={column} className={`${c.show === "hidden" ? "twt-hidden" : ""} ${c.show === "omit" ? "twt-omit" : ""} ${here ? "twt-current" : ""}`}>
                            <DraftField
                              id={cellId({ row, column })}
                              label={`Cell for ${rowName(row)}, ${columnName(column)}`}
                              value={c.text}
                              maxLength={16}
                              inputMode="decimal"
                              disabled={blocked}
                              onFocus={() => setSelected({ row, column })}
                              onCommit={(v) => commit(() => setCell(e, row, column, v))}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pt-row">
              <button type="button" disabled={blocked || d.rows.length >= MAX_CATEGORIES} onClick={() => commit(() => addRow(e))}>
                Add row
              </button>
              <button type="button" disabled={blocked || d.columns.length >= MAX_CATEGORIES} onClick={() => commit(() => addColumn(e))}>
                Add column
              </button>
            </div>
          </Panel>
          <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Two-way table settings">
            <ReturnToDiagram />
            {/* One column (the usability pilot, rolled out 22 Nov 2026): the main card open, the rarer groups folded. */}
            <FoldCard
              tool="two-way-table"
              title="What pupils see"
              icon={Eye}
              defaultOpen
              summary={spaceCount === 0 ? "Every cell shows" : `${spaceCount} pupil space${spaceCount === 1 ? "" : "s"}`}
              help={
                <>
                  <p className="pt-note">Pupil space: an empty box for pupils to fill in; the answers copy shows the number. Leave out: nothing prints, in either copy.</p>
                  <p className="pt-note">An empty cell is a blank with no answer, and is always a space. Cells take whole numbers, decimals, fractions such as 3/20 and mixed numbers such as 2 1/2; fractions print stacked.</p>
                </>
              }
            >
              {(() => {
                const cells = commonVisibility(everyCell.map((c) => c.show));
                return cells && <VisibilitySwitch name="Cells" caption="Cells" value={cells} disabled={blocked} onChange={setAll} />;
              })()}
              <PupilSpaceHint count={spaceCount} disabled={blocked} onClear={clearSpaces}>
                Double-click a cell on the table for a pupil space.
              </PupilSpaceHint>
            </FoldCard>
            <FoldCard
              tool="two-way-table"
              title="Totals"
              icon={Sigma}
              summary={[d.totalColumn && "Total column", d.totalRow && "Total row"].filter(Boolean).join(" · ") || "No totals"}
              help={
                <p className="pt-note">
                  Complete totals fills each empty total whose parts are all entered, exactly: fractions stay fractions and decimals stay
                  decimals. Nothing is filled until you press the button, and it can be undone.
                </p>
              }
            >
              <label className="pt-hide">
                <input type="checkbox" disabled={blocked} checked={d.totalColumn} onChange={(ev) => commit(() => setTotals(e, { column: ev.target.checked }))} />
                Total column
              </label>
              <label className="pt-hide">
                <input type="checkbox" disabled={blocked} checked={!!d.totalRow} onChange={(ev) => commit(() => setTotals(e, { row: ev.target.checked }))} />
                Total row
              </label>
              <label className="pt-hide">
                <input type="checkbox" disabled={blocked} checked={hideFilled} onChange={(ev) => setHideFilled(ev.target.checked)} />
                Make the totals it fills pupil spaces
              </label>
              <div className="pt-row">
                <button
                  type="button"
                  disabled={blocked || (!d.totalColumn && !d.totalRow)}
                  onClick={() => {
                    const r = completeTotals(e, hideFilled);
                    if (r.filled) commit(r.envelope);
                    else setMessage("No empty total has all of its parts yet. Enter more numbers first.");
                  }}
                >
                  Complete totals
                </button>
              </div>
            </FoldCard>
            <FoldCard
              tool="two-way-table"
              title="Layout"
              icon={Ruler}
              summary={`${d.cellMm} mm columns`}
              help={
                <>
                  <p className="pt-note">
                    A number the table cannot read stays in its box with the reason above. Up to {MAX_CATEGORIES} rows and {MAX_CATEGORIES}{" "}
                    columns; headings widen their column when needed. Nothing is calculated or filled in for you.
                  </p>
                  <p className="pt-note">
                    Copy for Word carries the physical size shown above the table; preview zoom never changes it. Download PNG (600 ppi)
                    if your browser blocks copying.
                  </p>
                </>
              }
            >
              <div className="pt-fields">
                <label>
                  Column width (mm)
                  <select aria-label="Column width" value={d.cellMm} disabled={blocked} onChange={(ev) => patch((n) => void (n.cellMm = Number(ev.target.value)))}>
                    {[...new Set([16, 18, 20, 22, 24, 26, 28, 30, 33, 36, d.cellMm])].sort((a, b) => a - b).map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="pt-hide" title="For a spot-the-mistake task: totals that disagree raise no teacher note.">
                <input type="checkbox" disabled={blocked} checked={d.intentionalError} onChange={(ev) => patch((n) => void (n.intentionalError = ev.target.checked))} />
                This table has a deliberate error
              </label>
            </FoldCard>
          </aside>
        </section>
        {recovery !== null && (
          <section className="panel-card pt-recovery" role="alert">
            <h2>Protect saved data</h2>
            <p>{message}</p>
            <button
              onClick={() => {
                downloadBlob(new Blob([recovery], { type: "application/json" }), downloadName("two-way-table", "json", { recovery: true }));
                setProtectedCopy(true);
              }}
            >
              Download protected data
            </button>
            <button onClick={() => downloadEditable(e)}>Save current table</button>
            <button
              disabled={!protectedCopy}
              onClick={() => {
                try {
                  if (!keepStored(recovery)) {
                    setRecovery(localStorage.getItem(STORAGE) ?? "");
                    setProtectedCopy(false);
                    setMessage("Saved data changed again. Download this latest copy first.");
                    return;
                  }
                  setRecovery(null);
                  setMessage("");
                } catch {
                  setMessage("Storage is unavailable. Keep your downloaded files.");
                }
              }}
            >
              Keep this table and start saving
            </button>
          </section>
        )}
        {active && pending && (
          <RatioDialog
            title={pending.title}
            confirmLabel="Use this table"
            onCancel={() => {
              consumeLink();
              setPending(null);
            }}
            onConfirm={() => accept(pending)}
          >
            <p>{pending.explanation}</p>
            <div className="ratio-import-preview" dangerouslySetInnerHTML={{ __html: renderSvg(pending.e) }} />
          </RatioDialog>
        )}
      </main>
    </div>
    </FieldErrors.Provider>
  );
}
