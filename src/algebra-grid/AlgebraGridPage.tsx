import { useTitleNote } from "../site/TitleNote";
import { useWorkedNotes } from "../site/WorkedNotes";
import { WORKED_STEP, withWorkedNotes } from "../site/workedNotesData";
import { answerSize, previewArt } from "../export/worked";
import { workedOf } from "../../packages/envelope-core/src/worked";
import { TITLE_NOTE_STEP, withAbout } from "../site/titleNoteData";
import { aboutOf } from "../../packages/envelope-core/src/about";
import { useResourceViewport, fitResource } from "../site/useResourceFit";
import { ExampleGallery, ReturnToDiagram } from "../examples/ExampleGallery";
import { algebraGallery } from "../examples/galleryCatalogue";
import { copyStorageKey } from "../site/copyDocument";
import { EditorFoot } from "../site/EditorFoot";
import { EditorHint } from "../site/EditorHint";
import { useEffect, useRef, useState } from "react";
import {
  answerBelow,
  canonical,
  collectAnswer,
  create,
  display,
  example,
  exportIssue,
  fillProducts,
  layout,
  MAX_TERMS,
  parseFile,
  renderSvg,
  resize,
  setCell,
  setSize,
  validate,
  warnings,
  workedCopy,
  type Envelope,
} from "../../packages/algebra-grid-core/src";
import { EditorToolbar } from "../site/EditorToolbar";
import { EditorDownloadMenu, type MenuKind } from "../site/EditorDownloadMenu";
import { diagramFileMenu } from "../site/fileMenu";
import { PageHeading, Panel } from "../site/PageHeading";
import { CopyStatus } from "../site/CopyStatus";
import { answersCopyNote, pupilSpaceGhost } from "../site/pupilSpaces";
import { AnswerCopyToggle } from "../site/AnswerPreviewToggle";
import { ResourceSaveStatus } from "../site/ResourceSaveStatus";
import { RatioDialog } from "../ratio-table/RatioDialog";
import { copyPngToClipboard, downloadBlob } from "../export/clipboard";
import { copyWord, downloadBoth, downloadEditable, downloadImage, printPng } from "./export";
import { editorLink, parseLink } from "./links";
import { OptionsBox } from "../site/OptionsBox";
import { FoldCard } from "../site/CardHelp";
import { useMoreBelow } from "../site/useMoreBelow";
import { useCoarsePointer } from "../site/labelTargetHooks";
import { VisibilitySwitch } from "../site/VisibilitySwitch";
import { PupilSpaceHint } from "../site/LabelTargets";
import { TARGET_TIP, TARGET_TIP_SPACE, commonVisibility, togglePupilSpace, visibilityStep, type Visibility } from "../editor-kit/visibility";
import { Eye, Grid3X3, Ruler } from "lucide-react";
import "./algebra-grid.css";
import { StartFromStrip } from "../examples/StartFromStrip";
import { TypeMathsCard } from "../function-machine/TypeMathsCard";
import { LiveBoxField } from "../function-machine/LiveBoxField";
import { formatQuestion, headingsMatch, readHeadings, setUpGrid, sizeForFactorising } from "./typeMaths";
import "../function-machine/algebra-strand.css";
import "../site/settings-kit.css";
import { createHistory, handleUndoKeys, pushHistory, useDocumentHistory, redoLabel as redoStepName, undoLabel as undoStepName, stepName, exampleStep } from "../editor-kit";
import { downloadName } from "../export/filenames";

const STORAGE = copyStorageKey("maths-booklet-tools:algebra-grid:v1");
/** The Start from strip's pictures (campaign change 3); a first visit opens on the finished (x + 2)(x + 3) grid. */
const START_FROM = ["algebra-plain-single", "algebra-plain-double", "algebra-plain-common-factor", "algebra-plain-quadratic", "algebra-signed", "algebra-numeric"];
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
function initial() {
  let key = STORAGE,
    raw: string | null = null;
  try {
    const id = new URL(location.href).searchParams.get("algebraCopy");
    if (id && /^[a-f0-9-]{36}$/.test(id)) key += ":copy:" + id;
    raw = localStorage.getItem(key);
    if (raw) {
      const old = parseFile(raw),
        source = JSON.parse(raw).document;
      const upgraded =
        !Object.hasOwn(source, "compactHeadings") ||
        !Object.hasOwn(source, "gridLineMm");
      const next = structuredClone(old);
      if (!Object.hasOwn(source, "compactHeadings"))
        next.document.compactHeadings = true;
      if (!Object.hasOwn(source, "gridLineMm")) next.document.gridLineMm = 0.5;
      return {
        key,
        raw,
        e: next,
        previous: upgraded ? old : null,
        recovery: null as string | null,
        message: upgraded
          ? "Updated this draft to compact headings and clearer grid lines. Undo restores its previous layout."
          : "",
      };
    }
    return {
      key,
      raw,
      e: example(),
      previous: null as Envelope | null,
      recovery: null as string | null,
      message: "",
    };
  } catch {
    return {
      key,
      raw,
      e: example(),
      previous: null as Envelope | null,
      recovery: raw,
      message: raw
        ? "Saved grid data needs recovery. Its original data is protected."
        : "Device storage is unavailable. Save an editable file to keep your work.",
    };
  }
}
/** What pupils see of a cell: an empty cell is a pupil space with no saved answer. */
type Cell = Envelope["document"]["rows"][number]["cells"][number];
const cellSees = (cell: Cell): Visibility => (cell.omit ? "omit" : cell.hidden || cell.value === null ? "hidden" : "show");
type Replacement = { e: Envelope; title: string; explanation: string };
export default function AlgebraGridPage({
  active = true,
}: {
  active?: boolean;
}) {
  const [startup] = useState(initial),
    documentHistory = useDocumentHistory<Envelope>(startup.e, {
      equals: (a, b) => canonical(a) === canonical(b),
      from: startup.previous
        ? pushHistory(createHistory(startup.previous), startup.e, {
            label: "open link",
          })
        : undefined,
    }),
    history = documentHistory.history;
  const e = history.present,
    d = e.document,
    g = layout(e);
  const [recovery, setRecovery] = useState(startup.recovery),
    [conflict, setConflict] = useState(false),
    [saveState, setSaveState] = useState("Saved on this device"),
    [message, setMessage] = useState(startup.message);
  const [cellBox, setCellBox] = useState<{ r: number; c: number } | null>(null),
    [boxAnchor, setBoxAnchor] = useState<HTMLElement | null>(null),
    [boxError, setBoxError] = useState("");
  // What pupils saw of the cell when typing began: a pupil space retyped stays one (never read from the live cell).
  const cellAtStart = useRef<{ hidden: boolean; omit: boolean } | null>(null);
  // A typed entry the box refused keeps it open until it is fixed or Escape puts the saved value back. A ref, because
  // a press elsewhere commits (on blur) and asks the box to close in the same moment.
  const refused = useRef(false),
    questionRefused = useRef(false);
  const stackRef = useMoreBelow<HTMLElement>(),
    coarse = useCoarsePointer();
  const [questionAnchor, setQuestionAnchor] = useState<HTMLElement | null>(null),
    [hideFilled, setHideFilled] = useState(true),
    [startedFrom, setStartedFrom] = useState<{ id: string | null; e: Envelope | null }>({ id: null, e: null }),
    [pending, setPending] = useState<Replacement | null>(null),
    [menu, setMenu] = useState<MenuKind | false>(false),
    [busy, setBusy] = useState(false),
    [showAnswers, setShowAnswers] = useState(false),
    [zoom, setZoom] = useState("fit");
  const file = useRef<HTMLInputElement>(null),
    scroll = useRef<HTMLDivElement>(null),
    expected = useRef(startup.raw),
    linkSeen = useRef(""),
    blockedRef = useRef(false),
    documentRef = useRef(e),
    activeRef = useRef(active);
  documentRef.current = e;
  activeRef.current = active;
  const available = useResourceViewport(scroll);
  const pendingInput = !!boxError,
    blocked =
      pendingInput || recovery !== null || conflict || busy || !!pending;
  blockedRef.current = blocked;
  // What pupils see: the cells with a value, headings apart from products, and the pupil spaces among them.
  const withValue = d.rows.flatMap((row, r) => row.cells.flatMap((cell, c) => ((r || c) && cell.value !== null ? [{ r, c }] : []))),
    headingCells = withValue.filter(({ r, c }) => !r || !c),
    productCells = withValue.filter(({ r, c }) => r && c),
    spaceCells = withValue.filter(({ r, c }) => d.rows[r].cells[c].hidden),
    // Every pupil space here keeps its value, which the answers copy prints.
    tally = { spaces: spaceCells.length, answered: spaceCells.length },
    spaceSummary = spaceCells.length === 0 ? "No pupil spaces" : `${spaceCells.length} pupil ${spaceCells.length === 1 ? "space" : "spaces"}`;
  const issue = exportIssue(e),
    notes = warnings(e),
    scale =
      zoom === "fit"
        ? fitResource(
            (g.width * 96) / 25.4,
            (g.height * 96) / 25.4,
            available.width,
            available.height,
            150,
            140,
          )
        : Number(zoom),
    px = (scale * 96) / 25.4;
  function commit(next: Envelope, force = false, label?: string) {
    if (!force && (recovery !== null || conflict)) return;
    const n = validate(next);
    documentHistory.commit(n, label);
  }
  function change(fn: (n: Envelope) => void, label?: string) {
    if (blocked) return;
    const n = structuredClone(e);
    fn(n);
    commit(n, false, label);
  }
  function undo() {
    if (blockedRef.current) return;
    documentHistory.undo();
  }
  function redo() {
    if (blockedRef.current) return;
    documentHistory.redo();
  }
  /** Loads a whole grid at once: an example or Start again. Undo brings the work back (USE-55). */
  function accept(next: Envelope, label: string) {
    if (blockedRef.current) return;
    commit(next, false, label);
    setShowAnswers(false);
  }
  function replace(
    next: Envelope,
    title: string,
    explanation = "This replaces the current grid. You can undo the replacement.",
  ) {
    if (blockedRef.current) return;
    setPending({ e: next, title, explanation });
  }
  useEffect(() => {
    if (recovery !== null || conflict) return;
    try {
      const now = localStorage.getItem(startup.key);
      if (now !== expected.current) {
        setConflict(true);
        setSaveState("Newer work on this device is protected");
        return;
      }
      const text = canonical(e);
      if (text !== now) localStorage.setItem(startup.key, text);
      expected.current = text;
      setSaveState("Saved on this device");
    } catch {
      setSaveState("Not saved on device");
    }
  }, [e, recovery, conflict, startup.key]);
  useEffect(() => {
    if (!active) return;
    const keys = (event: KeyboardEvent) => {
      if (
        (event.target as HTMLElement).closest(
          "input,textarea,select,[contenteditable=true]",
        )
      )
        return;
      if (handleUndoKeys(event, { undo, redo })) return;
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  useEffect(() => {
    if (!active) return;
    const read = () => {
      if (
        !location.hash.startsWith("#algebra-grid=") ||
        location.href === linkSeen.current
      )
        return;
      if (blockedRef.current) return;
      linkSeen.current = location.href;
      try {
        const linked = parseLink(location.href);
        window.history.replaceState(
          {},
          "",
          location.pathname + location.search,
        );
        window.dispatchEvent(new Event("maths-tools:route"));
        setPending({
          e: linked,
          title: "Open linked grid?",
          explanation:
            "Editable resources may include hidden answers. Opening is undoable; Cancel keeps your current work.",
        });
      } catch (err) {
        setMessage(errorText(err));
      }
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [active, blocked]);
  /** The live options box beside a cell: each change is one undo step, with no Apply. */
  function openCell(r: number, c: number, from?: HTMLElement) {
    if (blocked || refused.current) return;
    setQuestionAnchor(null);
    setCellBox({ r, c });
    setBoxAnchor(from ?? document.querySelector<HTMLElement>(`.ag-editor [data-ag-cell="${r}-${c}"]`));
    setBoxError("");
  }
  function closeBox() {
    refused.current = false;
    setCellBox(null);
    setBoxAnchor(null);
    setBoxError("");
  }
  const cellName = (r: number, c: number) => `row ${r + 1}, column ${c + 1}`;
  /** A cell typed in its box: live, one undo step per visit, Escape puts back exactly what the visit began with. */
  function typeCell(r: number, c: number, text: string) {
    const cell = d.rows[r].cells[c],
      was = cellAtStart.current ?? { hidden: cell.hidden, omit: !!cell.omit };
    live(setCell(e, r, c, text.trim() || null, was.hidden, was.omit), `edit ${cellName(r, c)}`);
  }
  function editCell(r: number, c: number, text: string) {
    const cell = d.rows[r].cells[c];
    try {
      commit(setCell(e, r, c, text.trim() || null, cell.hidden, !!cell.omit), false, `edit ${cellName(r, c)}`);
      setBoxError("");
      refused.current = false;
      return true;
    } catch (err) {
      setBoxError(errorText(err));
      refused.current = true;
      return false;
    }
  }
  /** Cells set to Show, a pupil space or Leave out, in one undo step. An empty cell is a pupil space already. */
  function setSees(at: readonly { r: number; c: number }[], v: Visibility, what: string) {
    if (blocked && !boxError) return;
    const withValue = at.filter(({ r, c }) => d.rows[r].cells[c].value !== null);
    if (!withValue.length) {
      setMessage("Type a value first: an empty cell is a pupil space already.");
      return;
    }
    let n = e;
    try {
      for (const { r, c } of withValue) n = setCell(n, r, c, d.rows[r].cells[c].value, v === "hidden", v === "omit");
      commit(n, false, visibilityStep(v, what));
    } catch (err) {
      setMessage(errorText(err));
    }
  }
  /** Double-click: a pupil space, and again back to the value. */
  function toggleCell(r: number, c: number) {
    if (blocked) return;
    const cell = d.rows[r].cells[c];
    if (cell.value === null) return;
    setSees([{ r, c }], togglePupilSpace(cellSees(cell)), cellName(r, c));
  }
  /** A change typed in a live field: validated here, so an unusable value throws its reason to the field. */
  function live(next: Envelope, label: string) {
    if (recovery !== null || conflict || busy || pending) throw Error("Finish the step in progress first.");
    documentHistory.commit(validate(next), label);
    setStartedFrom({ id: null, e: null });
  }
  /** The question as typed, printed as a paper prints it (ALG-21). */
  function typeQuestion(text: string) {
    if (text.length > 160) throw Error("Use at most 160 characters for the question.");
    const n = structuredClone(e);
    n.document.expression = formatQuestion(text, d.mode);
    n.document.sourceId = null;
    live(n, "type the question");
  }
  async function action(
    fn: () => void | Promise<void>,
    text: string,
    artwork = false,
  ) {
    if (blockedRef.current || (artwork && issue)) return;
    setBusy(true);
    try {
      await fn();
      if (activeRef.current) setMessage(text);
    } catch (err) {
      if (activeRef.current) setMessage(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  function fill() {
    if (blocked) return;
    try {
      const next = fillProducts(e);
      // What it fills is left for pupils by default (ALG-11); a product already left for pupils stays so.
      next.document.rows.forEach((row, r) =>
        row.cells.forEach((cell, c) => {
          if (r && c && cell.value !== null) cell.hidden = hideFilled || d.rows[r].cells[c].hidden;
        }),
      );
      commit(next, false, "fill products");
    } catch (err) {
      setMessage(errorText(err));
    }
  }
  function switchMode(mode: Envelope["document"]["mode"]) {
    if (blocked) return;
    const next = structuredClone(e);
    const algebra = (m: typeof mode) => m !== "multiply";
    next.document.mode = mode;
    // An algebra question still fits after Expanding ⇄ Factorising; numbers and algebra do not share one.
    if (algebra(mode) !== algebra(d.mode)) next.document.expression = "";
    next.document.sourceId = null;
    // The task decides what pupils fill in (ALG-10): factorising leaves the headings, expanding the products.
    if (mode !== "multiply")
      next.document.rows.forEach((row, r) =>
        row.cells.forEach((cell, c) => {
          if (!(r || c) || cell.value === null || cell.omit) return;
          const heading = !r || !c;
          cell.hidden = mode === "factorise" ? heading : !heading;
        }),
      );
    const label = mode === "factorise" ? "switch to factorising" : mode === "expand" ? "switch to expanding" : "switch to multiplying numbers";
    try {
      commit(next, false, label);
    } catch {
      // Algebra terms are not numbers (and the reverse), so the entries go: one undo step brings them back.
      next.document.rows.forEach((row, r) =>
        row.cells.forEach((cell, c) => {
          if (r || c) Object.assign(cell, { value: null, hidden: false });
        }),
      );
      commit(next, false, label);
      setMessage("The entries did not fit this task, so the grid was cleared. Undo brings them back.");
    }
  }
  function collect() {
    if (blocked) return;
    try {
      const next = collectAnswer(e);
      commit(next, false, d.mode === "factorise" ? "read factors" : "collect like terms");
    } catch (err) {
      setMessage(errorText(err));
    }
  }
  function toggleAnswer() {
    if (blocked) return;
    try {
      if (!d.answerVisible) commit(answerBelow(e));
      else
        change((n) => {
          n.document.answerVisible = false;
        });
    } catch (err) {
      setMessage(errorText(err));
    }
  }
  function openWorked() {
    if (blocked) return;
    try {
      commit(workedCopy(e), false, "use worked version");
      setMessage("Worked version applied. Undo restores your pupil resource.");
    } catch (err) {
      setMessage(errorText(err));
    }
  }
  function numeric(label: string, key: string, value: number) {
    return (
      <div>
        <label>
          {label}
          <LiveBoxField
            id={`ag-${key}`}
            label={label}
            inputMode="decimal"
            value={String(value)}
            maxLength={6}
            disabled={blocked}
            apply={(text) => {
              const v = Number(text.trim().replace(/\s*mm$/i, ""));
              const n = structuredClone(e);
              if (key === "size") {
                if (!text.trim() || !Number.isFinite(v) || v < 12 || v > 18) throw Error("Type a cell size from 12 to 18 mm.");
                return live(setSize(n, v), "change cell size");
              }
              if (!text.trim() || !Number.isFinite(v) || v < 12 || v > 45) throw Error("Type a column width from 12 to 45 mm.");
              const column = n.document.columns[Number(key.slice(7))];
              column.widthMm = v;
              column.fixed = true;
              live(n, "change column width");
            }}
          />
        </label>
      </div>
    );
  }

  const reading = readHeadings(d.expression, d.mode);
  const titleNote = useTitleNote({ active, about: aboutOf(e), disabled: blocked, onSave: (about) => commit(withAbout(e, about), false, TITLE_NOTE_STEP) });
  const worked = useWorkedNotes({ active, notes: workedOf(e), size: answerSize(renderSvg(e, true)), disabled: blocked, onSave: (notes) => commit(withWorkedNotes(e, notes), false, WORKED_STEP) });
  return (
    <div className="app-shell booklet-editor ag-editor">
      <main
        className="main-content"
        id={active ? "main-content" : undefined}
        tabIndex={-1}
      >
        <PageHeading
          title="Expanding and factorising"
          description="Make multiplication grids with space for pupils to write, try and improve."
        >
          <ResourceSaveStatus text={saveState} />
        </PageHeading>
        <section className="workspace">
          <Panel className="editor-card">
            <EditorToolbar
              examples={
                <ExampleGallery
                  examples={algebraGallery}
                  active={active}
                  disabled={blocked}
                  onUse={(resource, title) => accept(resource, exampleStep(title))}
                  onWorked={(resource) => commit(resource, false, "use worked version")}
                />
              }
              answers={
                <AnswerCopyToggle
                  checked={showAnswers}
                  onChange={setShowAnswers}
                />
              }
              canUndo={history.past.length > 0 && !blocked}
              undoLabel={undoStepName(history)}
              resetStep={history.resetStep}
              active={active}
              redoLabel={redoStepName(history)}
              canRedo={history.future.length > 0 && !blocked}
              onUndo={undo}
              onRedo={redo}
              onReset={() => accept(example(), stepName("Reset this grid?"))}
              resetDisabled={blocked}
              exportDisabled={blocked || !!issue}
              menuDisabled={blocked}
              busy={busy}
              onCopy={() =>
                void action(
                  () => copyWord(e, showAnswers),
                  "Copied for Word at the stated physical size.",
                  true,
                )
              }
              onCopyClipboard={() =>
                void action(
                  async () => {
                    await copyPngToClipboard(() => printPng(e, showAnswers));
                  },
                  "Image copied to clipboard.",
                  true,
                )
              }
              menuOpen={menu}
              onMenuChange={setMenu}
              menuId="algebra-download-menu"
            />
            <EditorDownloadMenu
              wordHelp
              id="algebra-download-menu"
              open={menu}
              active={active}
              onClose={() => setMenu(false)}
              onMessage={setMessage}
              onBusyChange={setBusy}
              actions={diagramFileMenu({
                about: titleNote.item,
                worked: worked.item,
                svg: {
                  disabled: pendingInput || !!issue,
                  action: () => downloadImage(e, "svg"),
                  success: "SVG download started.",
                },
                png: {
                  disabled: pendingInput || !!issue,
                  action: () => downloadImage(e, "png"),
                  success: "PNG download started.",
                },
                pdf: {
                  disabled: pendingInput || !!issue,
                  action: () => downloadImage(e, "pdf"),
                  success: "PDF download started.",
                },
                answers: {
                  note: answersCopyNote(tally),
                  svg: { disabled: pendingInput || !!issue, action: () => downloadImage(e, "svg", true), success: "Answers SVG download started." },
                  png: { disabled: pendingInput || !!issue, action: () => downloadImage(e, "png", true), success: "Answers PNG download started." },
                  pdf: { disabled: pendingInput || !!issue, action: () => downloadImage(e, "pdf", true), success: "Answers PDF download started." },
                },
                both: { disabled: pendingInput || !!issue, action: () => downloadBoth(e), success: "Pupil and answers ZIP download started." },
                save: {
                  disabled: pendingInput,
                  action: () => downloadEditable(e),
                  success: "Editable-file download started.",
                },
                open: {
                  disabled: pendingInput,
                  action: () => file.current?.click(),
                },
                link: {
                  disabled: pendingInput,
                  action: async () =>
                    navigator.clipboard.writeText(editorLink(e, location.href)),
                  success:
                    "Editable link copied, including any hidden answers.",
                },
              })}
            />
            {titleNote.dialog}
            {worked.dialog}
            <input
              type="file"
              hidden
              ref={file}
              accept=".json,application/json"
              aria-label="Open algebra grid file"
              onChange={async (ev) => {
                const selected = ev.target.files?.[0];
                ev.target.value = "";
                if (!selected || blockedRef.current) return;
                try {
                  if (selected.size > 64000)
                    throw Error("Use a file smaller than 64 KiB.");
                  replace(parseFile(await selected.text()), "Open this grid?");
                } catch (err) {
                  setMessage(errorText(err));
                }
              }}
            />
            <StartFromStrip
              tool="expanding-factorising"
              examples={algebraGallery}
              ids={START_FROM}
              current={startedFrom.id && startedFrom.e && canonical(startedFrom.e) === canonical(e) ? startedFrom.id : null}
              disabled={blocked}
              onUse={(resource, title, id) => {
                accept(resource, exampleStep(title));
                closeBox();
                setStartedFrom({ id, e: resource });
              }}
            />
            <div
              className="ag-scroll editor-stage"
              ref={scroll}
              role="region"
              aria-label="Algebra grid workspace"
              tabIndex={0}
              onClick={(ev) => {
                if (ev.target === ev.currentTarget && !pendingInput)
                  setMessage("");
              }}
            >
              <div
                className="ag-placement-controls"
                style={{ width: g.width * px + 110 }}
                role="group"
                aria-label="Question placement"
              >
                <button
                  data-ag-cell="question-toggle"
                  disabled={blocked}
                  aria-pressed={d.questionVisible}
                  onClick={() => {
                    const visible = !d.questionVisible;
                    change((n) => {
                      n.document.questionVisible = visible;
                    });
                    if (visible && !d.expression)
                      requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.ag-editor input[aria-label="Question expression"]')?.focus());
                  }}
                >
                  {d.questionVisible
                    ? "Hide question above"
                    : "+ Question above"}
                </button>
              </div>
              <div className="ag-stage" style={{ width: g.width * px + 110 }}>
                <div
                  className="ag-resource"
                  data-testid="algebra-resource"
                  style={{ width: g.width * px, height: g.height * px }}
                >
                  <div
                    className="ag-art"
                    dangerouslySetInnerHTML={{
                      __html: previewArt(renderSvg(e, showAnswers), e, showAnswers),
                    }}
                  />
                  {g.question && (
                    <button
                      className="ag-cell"
                      data-ag-cell="question"
                      aria-label="Edit printed question"
                      title="Edit printed question"
                      disabled={blocked}
                      style={{
                        left: 0,
                        top: 0,
                        width: g.width * px,
                        height: g.gridY * px,
                      }}
                      onClick={(ev) => {
                        if (blocked) return;
                        closeBox();
                        setQuestionAnchor(ev.currentTarget);
                      }}
                    />
                  )}
                  {d.gridVisible &&
                    g.cells.map((a) => (
                      <button
                        key={`${d.rows[a.r].id}:${d.columns[a.c].id}`}
                        className={`ag-cell ${pupilSpaceGhost(a.cell.hidden && a.cell.value !== null && !a.cell.omit).className}`}
                        data-ag-cell={`${a.r}-${a.c}`}
                        data-options-anchor=""
                        aria-label={`Row ${a.r + 1}, column ${a.c + 1}: ${a.cell.omit ? "left out" : a.cell.hidden ? "pupil space" : a.cell.value ? display(a.cell.value) : "blank"}`}
                        title={a.cell.value === null ? "Click to type a value" : cellSees(a.cell) === "hidden" ? TARGET_TIP_SPACE : TARGET_TIP}
                        disabled={blocked}
                        style={{
                          left: a.x * px,
                          top: a.y * px,
                          width: a.w * px,
                          height: a.h * px,
                        }}
                        onClick={(ev) => openCell(a.r, a.c, ev.currentTarget)}
                        onDoubleClick={() => toggleCell(a.r, a.c)}
                      />
                    ))}
                </div>
                <div
                  className="ag-column-controls"
                  role="group"
                  aria-label="Grid columns"
                >
                  <button
                    disabled={blocked || d.columns.length >= MAX_TERMS + 1}
                    onClick={() => commit(resize(e, "column", true))}
                  >
                    + Column
                  </button>
                  <button
                    disabled={blocked || d.columns.length <= 2}
                    onClick={() => commit(resize(e, "column", false))}
                  >
                    − Column
                  </button>
                </div>
                <div
                  className="ag-row-controls"
                  role="group"
                  aria-label="Grid rows"
                >
                  <button
                    disabled={blocked || d.rows.length >= MAX_TERMS + 1}
                    onClick={() => commit(resize(e, "row", true))}
                  >
                    + Row
                  </button>
                  <button
                    disabled={blocked || d.rows.length <= 2}
                    onClick={() => commit(resize(e, "row", false))}
                  >
                    − Row
                  </button>
                </div>
              </div>
              <div
                className="ag-placement-controls ag-placement-below"
                style={{ width: g.width * px + 110 }}
                role="group"
                aria-label="Answer placement"
              >
                <button
                  disabled={blocked}
                  aria-pressed={d.answerVisible}
                  onClick={toggleAnswer}
                >
                  {d.answerVisible ? "Hide answer below" : "+ Answer below"}
                </button>
              </div>
            </div>
            <EditorFoot
              zoom={zoom === "fit" ? 0 : Number(zoom)}
              onZoom={(value) => setZoom(value ? String(value) : "fit")}
              scale={scale}
              size={<CopyStatus teacher={showAnswers} count={tally} width={g.width / 10} height={g.height / 10} />}
              status={message}
              hint={
                <EditorHint tool="expanding-factorising">
                  Click a cell or the printed question to edit. Double-click a cell for a pupil space. Blank
                  cells stay blank until you choose to fill them.
                </EditorHint>
              }
            >
            </EditorFoot>
            <div className="ag-resource-footer">
              <span>
                Grid: {g.gridWidth.toFixed(1)} × {g.gridHeight.toFixed(1)} mm ·{" "}
                {d.rows.length} rows × {d.columns.length} columns
              </span>
            </div>
            {pendingInput && (
              <p className="ag-message">
                Apply or cancel the pending edit before changing or exporting
                the resource.
              </p>
            )}
            {issue && (
              <p className="ag-warning" role="status">
                {issue}
              </p>
            )}
            {notes.length > 0 && (
              <div className="ag-warning">
                <strong>Check the mathematics</strong>
                <ul>
                  {notes.map((v) => (
                    <li key={v}>{v}</li>
                  ))}
                </ul>
                <label>
                  <input
                    type="checkbox"
                    disabled={blocked}
                    checked={d.intentionalError}
                    onChange={(ev) =>
                      change((n) => {
                        n.document.intentionalError = ev.target.checked;
                      })
                    }
                  />
                  This is an intentional error-spotting task
                </label>
              </div>
            )}
            {(recovery !== null || conflict) && (
              <section className="ag-warning">
                <h2>Protect saved work</h2>
                <p>
                  {conflict
                    ? "Another tab has changed this saved grid. Save your current work before reloading."
                    : "The original saved data has been left untouched."}
                </p>
                <button
                  onClick={() =>
                    downloadBlob(
                      new Blob([recovery ?? canonical(e)], {
                        type: "application/json",
                      }),
                      downloadName("expanding-factorising", "json", { recovery: true }),
                    )
                  }
                >
                  Download recovery data
                </button>
                {recovery !== null && (
                  <button
                    onClick={() => {
                      if (
                        !window.confirm(
                          "Start a fresh grid? Download recovery data first if you need it.",
                        )
                      )
                        return;
                      try {
                        const now = localStorage.getItem(startup.key);
                        if (now !== expected.current) {
                          setConflict(true);
                          return;
                        }
                        localStorage.setItem(startup.key, canonical(example()));
                        expected.current = canonical(example());
                        setRecovery(null);
                        commit(example(), true);
                      } catch {
                        setMessage(
                          "Device storage is unavailable. Your recovery data is still protected.",
                        );
                      }
                    }}
                  >
                    Start fresh
                  </button>
                )}
              </section>
            )}
          </Panel>
          <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Algebra grid settings">
            <ReturnToDiagram />
            {/* One folding column (the usability rollout, 22 Nov 2026): What pupils see, the task, then the print size. */}
            <TypeMathsCard
              tool="algebra-grid"
              id="ag-type"
              label="Question expression"
              value={d.expression}
              placeholder={d.mode === "factorise" ? "x² + 7x + 12" : d.mode === "multiply" ? "23 × 47" : "(x + 5)(x − 2)"}
              examples={d.mode === "factorise" ? ["x² + 7x + 12", "x² + 3x − 10", "6x + 15"] : d.mode === "multiply" ? ["23 × 47", "3.4 × 2.6", "125 × 32"] : ["3(x + 4)", "(x + 5)(x − 2)", "(2x + 1)(x − 3)", "(x² + 2x + 3)(x + 4)"]}
              summary={`${d.mode === "expand" ? "Expanding" : d.mode === "factorise" ? "Factorising" : "Grid method"}${d.expression ? ` · ${d.expression}` : ""}`}
              help={
                <>
                  <p className="pt-note">Type the question as you would write it: 3(x+4), (x+5)(x-2), x^2+5x+6 or 23 × 47. It prints as a paper prints it, with spaces round + and − and a true minus sign.</p>
                  <p className="pt-note">Set up the grid puts the question&apos;s own terms in the headings and leaves every product blank: nothing is worked out until you press Fill products.</p>
                </>
              }
              chipsOf={(text) => {
                const r = readHeadings(text, d.mode);
                return r.error ? [{ key: "?", text: r.error, ok: false }] : r.chips;
              }}
              disabled={blocked}
              onApply={typeQuestion}
            >
              <label className="md-type-label">
                Task
                <select
                  aria-label="Task"
                  value={d.mode}
                  disabled={blocked}
                  onChange={(ev) => switchMode(ev.target.value as typeof d.mode)}
                >
                  <option value="expand">Expanding</option>
                  <option value="factorise">Factorising</option>
                  <option value="multiply">Multiplying numbers (grid method)</option>
                </select>
              </label>
              <div className="md-next" aria-label="Next steps">
                {d.expression && !reading.error && d.mode !== "factorise" && !headingsMatch(e, reading) && (
                  <button
                    type="button"
                    disabled={blocked}
                    onClick={() => {
                      try {
                        commit(setUpGrid(e, reading), false, `set up the grid from ${d.expression}`);
                        closeBox();
                      } catch (err) {
                        setMessage(errorText(err));
                      }
                    }}
                  >
                    Set up the grid from {d.expression}
                  </button>
                )}
                {d.expression && !reading.error && d.mode === "factorise" && (
                  <button
                    type="button"
                    disabled={blocked}
                    onClick={() => {
                      try {
                        commit(sizeForFactorising(e, d.expression), false, "empty grid for the question");
                        closeBox();
                      } catch (err) {
                        setMessage(errorText(err));
                      }
                    }}
                  >
                    Empty grid for it
                  </button>
                )}
                {d.expression && !d.questionVisible && (
                  <button type="button" disabled={blocked} onClick={() => change((n) => void (n.document.questionVisible = true), "print the question")}>
                    Print the question
                  </button>
                )}
                {d.answerLines === 0 && (
                  <button type="button" disabled={blocked} onClick={() => change((n) => void (n.document.answerLines = 1), "add an answer line")}>
                    + Answer line
                  </button>
                )}
              </div>
              {d.mode !== "factorise" && d.expression && !reading.error && !headingsMatch(e, reading) && (
                <p className="md-check-note" role="status">
                  The grid&apos;s headings don&apos;t match {d.expression} yet.
                </p>
              )}
            </TypeMathsCard>
            <FoldCard tool="algebra-grid" title="What pupils see" icon={Eye} defaultOpen summary={spaceSummary} help="Each cell prints its value, a pupil space or nothing. Click a cell on the grid for its own choice.">
              {(
                [
                  ["Headings", headingCells],
                  ["Products", productCells],
                ] as const
              ).map(
                ([group, at]) =>
                  at.length > 0 && (
                    <VisibilitySwitch
                      key={group}
                      name={group}
                      caption={group}
                      disabled={blocked}
                      value={commonVisibility(at.map(({ r, c }) => cellSees(d.rows[r].cells[c]))) ?? "show"}
                      onChange={(v) => setSees(at, v, `all ${group.toLowerCase()}`)}
                    />
                  ),
              )}
              {headingCells.length + productCells.length === 0 && <p className="md-kit-note">Type in a cell first.</p>}
              <PupilSpaceHint count={spaceCells.length} disabled={blocked} onClear={() => setSees(spaceCells, "show", "pupil spaces")}>
                Double-click a cell for a pupil space.
              </PupilSpaceHint>
            </FoldCard>
            <FoldCard tool="algebra-grid" title="Question and answer" icon={Grid3X3} defaultOpen summary={`${d.questionVisible ? "Question printed" : "No question printed"} · ${d.answerLines === 0 ? "no answer lines" : `${d.answerLines} answer line${d.answerLines === 1 ? "" : "s"}`}`}>
              <label>
                <input
                  type="checkbox"
                  disabled={blocked}
                  checked={d.questionVisible}
                  onChange={(ev) =>
                    change((n) => {
                      n.document.questionVisible = ev.target.checked;
                    })
                  }
                />
                Print question
              </label>
              <label>
                Answer lines
                <select
                  value={d.answerLines}
                  disabled={blocked}
                  onChange={(ev) =>
                    change((n) => {
                      n.document.answerLines = Number(ev.target.value);
                    })
                  }
                >
                  {[0, 1, 2, 3].map((v) => (
                    <option key={v} value={v}>
                      {v === 0 ? "None" : v === 1 ? "1 line" : `${v} lines`}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  disabled={blocked || !d.answer}
                  checked={d.answerVisible}
                  onChange={(ev) =>
                    change((n) => {
                      n.document.answerVisible = ev.target.checked;
                    })
                  }
                />
                Print the final answer below the grid
              </label>
              <label>
                <input type="checkbox" disabled={blocked} checked={hideFilled} onChange={(ev) => setHideFilled(ev.target.checked)} />
                Make what Fill products fills pupil spaces
              </label>
              <div className="ag-actions">
                <button disabled={blocked} onClick={fill}>
                  Fill products
                </button>
                <button disabled={blocked} onClick={collect}>
                  {d.mode === "factorise"
                    ? "Read factors"
                    : d.mode === "multiply"
                      ? "Add the products"
                      : "Collect like terms"}
                </button>
              </div>
              <p>
                Calculations use saved entries, including hidden answers.
              </p>
            </FoldCard>
            <FoldCard tool="algebra-grid" title="More options" icon={Ruler} summary={`${d.cellMm} mm cells · ${d.paper} ${d.orientation}${d.gridVisible ? "" : " · grid hidden"}`}>
              <label>
                <input
                  type="checkbox"
                  disabled={blocked}
                  checked={d.gridVisible}
                  onChange={(ev) =>
                    change((n) => {
                      n.document.gridVisible = ev.target.checked;
                    })
                  }
                />
                Show grid (turn off for working space only)
              </label>
              <div className="ag-actions">
                <button disabled={blocked} onClick={() => commit(create(d.rows.length, d.columns.length), false, "start a blank grid")}>
                  Blank grid
                </button>
                <button disabled={blocked} onClick={openWorked}>
                  Use worked version
                </button>
              </div>
              <div className="ag-presets">
                {[
                  [12, "Compact"],
                  [15, "Default"],
                  [18, "Larger"],
                ].map(([v, label]) => (
                  <button
                    key={v}
                    disabled={blocked}
                    aria-pressed={
                      d.cellMm === v && d.columns.every((c) => c.widthMm === v)
                    }
                    onClick={() => commit(setSize(e, Number(v)))}
                  >
                    {label}
                    <small>{v} mm</small>
                  </button>
                ))}
              </div>
              {numeric("Cell size (mm)", "size", d.cellMm)}
              <p>
                Product cells stay at the chosen size (12–18 mm). Applying a
                cell size resets individual column width overrides.
              </p>
              <label>
                <input
                  type="checkbox"
                  disabled={blocked}
                  checked={d.compactHeadings}
                  onChange={(ev) =>
                    change((n) => {
                      n.document.compactHeadings = ev.target.checked;
                    })
                  }
                />
                Automatically compact filled headings
              </label>
              <p>
                Blank or hidden headings keep full writing space. Product cells
                keep their chosen size. A custom first-column width is
                respected.
              </p>
              <p>
                Printed headings: {g.headingWidth} mm column width ·{" "}
                {g.headingHeight} mm row height.
              </p>
              <label>
                Grid lines
                <select
                  aria-label="Grid lines"
                  disabled={blocked}
                  value={d.gridLineMm}
                  onChange={(ev) =>
                    change((n) => {
                      n.document.gridLineMm = Number(
                        ev.target.value,
                      ) as typeof d.gridLineMm;
                    })
                  }
                >
                  {d.gridLineMm === 0.2 && (
                    <option value="0.2">Legacy · 0.2 mm</option>
                  )}
                  <option value="0.35">Light · 0.35 mm</option>
                  <option value="0.5">Standard · 0.5 mm</option>
                  <option value="0.79375">
                    Thick · 2.25 pt (ratio tables)
                  </option>
                </select>
              </label>
              <label>
                Paper
                <select
                  value={d.paper}
                  disabled={blocked}
                  onChange={(ev) =>
                    change((n) => {
                      n.document.paper = ev.target.value as typeof d.paper;
                    })
                  }
                >
                  <option>A4</option>
                  <option>A3</option>
                </select>
              </label>
              <label>
                Orientation
                <select
                  value={d.orientation}
                  disabled={blocked}
                  onChange={(ev) =>
                    change((n) => {
                      n.document.orientation = ev.target
                        .value as typeof d.orientation;
                    })
                  }
                >
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </label>
              <details>
                <summary>Individual column widths</summary>
                {d.columns.map((c, i) => (
                  <div key={c.id}>
                    {numeric(
                      `Column ${i + 1} width (mm)`,
                      `column-${i}`,
                      c.widthMm,
                    )}
                  </div>
                ))}
              </details>
              <p>
                Print at actual size. A3 reduced to A4 makes a 15 mm cell about
                10.6 mm. Paper choice and preview zoom never resize cells.
              </p>
              <details>
                <summary>Notation and help</summary>
                <p>
                  Enter integer terms in x, for example x^2, -12x and +24. Powers
                  0–6 are supported. There are up to six terms on each edge; extra
                  rows and columns begin blank.
                </p>
                <p>
                  Multiplying numbers uses the same grid for the grid method:
                  enter plain numbers such as 20, 3 or 0.4. The worked version
                  splits each number by place value, so 23 × 47 needs two columns
                  and two rows of products.
                </p>
                <p>
                  Factorising uses trial and improvement. Check that the whole
                  expression matches. Automatic worked copies support monic
                  integer quadratics in a 3 × 3 grid, and a common factor in one
                  product row.
                </p>
                <p>
                  Clear removes a value. Hide retains an answer in editable files
                  and links; it leaves a blank in pupil artwork. Leave out keeps it too, but prints it in
                  neither copy. Exports always use pupil visibility.
                </p>
              </details>
            </FoldCard>
          </aside>
        </section>
        {questionAnchor && questionAnchor.isConnected && (
          <OptionsBox
            anchor={questionAnchor}
            anchorKey="question"
            hidden={!active}
            focusField={!coarse}
            placeBy={questionAnchor.closest<HTMLElement>(".ag-resource")}
            bounds={questionAnchor.closest<HTMLElement>(".editor-card")}
            title="The printed question"
            // Unusable text keeps the box open, so its message stays in view until it is fixed or Escape puts it back.
            onClose={() => !questionRefused.current && setQuestionAnchor(null)}
          >
            <div className="ag-box">
              <label>
                {d.mode === "factorise" ? "Expression to factorise" : d.mode === "multiply" ? "Multiplication to work out" : "Expression to expand"}
                <LiveBoxField
                  id="ag-question-box"
                  label="Printed question expression"
                  value={d.expression}
                  maxLength={160}
                  disabled={blocked}
                  onInvalidChange={(bad) => (questionRefused.current = bad)}
                  apply={(text) => {
                    typeQuestion(text);
                    // An emptied question no longer prints: the box goes, and the settings field takes the cursor.
                    if (!text.trim()) {
                      setQuestionAnchor(null);
                      requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.ag-editor input[aria-label="Question expression"]')?.focus());
                    }
                  }}
                  onEnter={() => {
                    const back = questionAnchor;
                    setQuestionAnchor(null);
                    requestAnimationFrame(() => back?.focus());
                  }} />
              </label>
              <p>Prints as a paper does: spaces round + and −, a true minus sign.</p>
            </div>
          </OptionsBox>
        )}
        {cellBox && boxAnchor && (() => {
          const { r, c } = cellBox,
            cell = d.rows[r].cells[c];
          return (
            <OptionsBox
              anchor={boxAnchor}
              anchorKey={`${r}-${c}`}
              hidden={!active}
              focusField={!coarse}
              // Beside the whole grid, so it never covers a neighbouring cell, and never over the settings.
              placeBy={boxAnchor.closest<HTMLElement>(".ag-resource")}
              bounds={boxAnchor.closest<HTMLElement>(".editor-card")}
              title={`Row ${r + 1}, column ${c + 1}`}
              // A refused entry keeps the box open, so it stays visible until it is fixed.
              onClose={() => !refused.current && closeBox()}
            >
              <div className="ag-box">
                <label>
                  Cell entry
                  <LiveBoxField
                    key={`${r}-${c}`}
                    id={`ag-cell-${r}-${c}`}
                    label="Cell entry"
                    value={cell.value ?? ""}
                    maxLength={32}
                    onInvalidChange={(bad) => (refused.current = bad)}
                    onVisitStart={() => (cellAtStart.current = { hidden: cell.hidden, omit: !!cell.omit })}
                    apply={(text) => typeCell(r, c, text)}
                  />
                </label>
                <VisibilitySwitch
                  name="What pupils see"
                  caption="What pupils see"
                  value={cellSees(cell)}
                  disabled={(blocked && !boxError) || cell.value === null}
                  onChange={(v) => setSees([{ r, c }], v, cellName(r, c))}
                />
                {cell.value === null && <p>An empty cell is a pupil space. Type a value to keep an answer.</p>}
                {boxError && <p role="alert">{boxError}</p>}
                <div className="ag-actions">
                  <button
                    type="button"
                    disabled={cell.value === null}
                    onClick={() => {
                      if (editCell(r, c, "")) setBoxError("");
                    }}
                  >
                    Clear cell
                  </button>
                </div>
              </div>
            </OptionsBox>
          );
        })()}
        {pending && active && (
          <RatioDialog
            title={pending.title}
            confirmLabel="Apply replacement"
            onCancel={() => setPending(null)}
            onConfirm={() => {
              commit(pending.e, false, stepName(pending.title));
              setPending(null);
              setShowAnswers(false);
            }}
          >
            <p>{pending.explanation}</p>
          </RatioDialog>
        )}
      </main>
    </div>
  );
}
