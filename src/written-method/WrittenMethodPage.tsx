import { EditorHint } from "../site/EditorHint";
import { downloadName } from "../export/filenames";
import { useTitleNote } from "../site/TitleNote";
import { useWorkedNotes } from "../site/WorkedNotes";
import { WORKED_STEP, withWorkedNotes } from "../site/workedNotesData";
import { answerSize, previewArt, workedIssue } from "../export/worked";
import { workedOf } from "../../packages/envelope-core/src/worked";
import { TITLE_NOTE_STEP, withAbout } from "../site/titleNoteData";
import { aboutOf } from "../../packages/envelope-core/src/about";
import { createContext, useContext, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useResourceFit } from "../site/useResourceFit";
import { ExampleGallery, ReturnToDiagram } from "../examples/ExampleGallery";
import { writtenMethodGallery } from "../examples/galleryCatalogue";
import { housePreference, setLines } from "../site/houseStyle";
import { LINE_WEIGHTS, LINE_WEIGHT_NAMES, type LineWeight } from "../../packages/envelope-core/src/house-style";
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
  addNumber,
  addRow,
  canonical,
  complete,
  forView,
  isDivision,
  layout,
  MAX_DIGITS,
  MAX_ROWS,
  METHODS,
  METHOD_NAMES,
  parseFile,
  removeNumber,
  removeRow,
  renderSvg,
  rowValue,
  rowValues,
  setMark,
  setMethod,
  setRemainder,
  setRow,
  shiftRow,
  validate,
  value,
  warnings,
  type Envelope,
  type Method,
} from "../../packages/written-method-core/src";
import { examples } from "../../packages/written-method-core/src/examples";
import { LINK_PREFIX, parseWrittenMethodLink, writtenMethodLink } from "./links";
import { copyWord, downloadEditable, downloadImage, printPng, downloadBoth } from "./export";
import { handleUndoKeys, useDocumentHistory, redoLabel as redoStepName, undoLabel as undoStepName, stepName, exampleStep } from "../editor-kit";
import { liveEditSession, useLiveField } from "../editor-kit/liveField";
import { matchPrior } from "../editor-kit/matchPrior";
import "../site/settings-kit.css";
import { FoldCard } from "../site/CardHelp";
import { useMoreBelow } from "../site/useMoreBelow";
import { OptionsBox } from "../site/OptionsBox";
import { VisibilitySwitch } from "../site/VisibilitySwitch";
import { LabelHit, PupilSpaceHint, QuickTip } from "../site/LabelTargets";
import { useCoarsePointer, useQuickTip, useTargetReach } from "../site/labelTargetHooks";
import { commonVisibility, visibilityStep, type Visibility } from "../editor-kit/visibility";
import { FONT } from "../../packages/function-machine-core/src/maths-text";
import { StartFromStrip } from "../examples/StartFromStrip";
import { parseSum } from "./typedSum";
import "./written-method-editor.css";
import { Calculator, Eye, SlidersHorizontal } from "lucide-react";
const STORAGE = copyStorageKey("maths-booklet-tools:written-method:v1");
/** The Start from strip's pictures (campaign change 3); a first visit opens on the finished column addition. */
/** The sign Type the maths writes between the numbers of each method. */
const SUM_SIGN: Record<Method, string> = { add: "+", subtract: "−", multiply: "×", "short-division": "÷", "long-division": "÷" };
const START_FROM = ["wm-plain-column-add", "wm-plain-column-subtract", "wm-plain-long-multiplication", "wm-plain-short-division", "wm-plain-long-division"];
type Doc = Envelope["document"];
/** Place-value column names for the small-digit inputs. */
const PLACE_NAMES: Record<number, string> = {
  [-3]: "thousandths",
  [-2]: "hundredths",
  [-1]: "tenths",
  0: "ones",
  1: "tens",
  2: "hundreds",
  3: "thousands",
  4: "ten thousands",
  5: "hundred thousands",
  6: "millions",
};
const placeName = (p: number) => PLACE_NAMES[p] ?? `10^${p}`;

/** A new diagram starts from the house style's lines (U111). */
function fresh() {
  // A column addition with its numbers given and the answer left for pupils: a blank method shows only lines.
  const e = examples.find((x) => x.id === "column-add")!.make(false);
  if (housePreference().lines === "bold") e.document.lines = "bold";
  return e;
}
function initial() {
  try {
    const raw = localStorage.getItem(STORAGE);
    if (raw) {
      try {
        return { e: parseFile(raw), recovery: null, message: "" };
      } catch {
        return { e: fresh(), recovery: raw, message: "Saved written method data needs recovery. Download the original before starting afresh." };
      }
    }
  } catch {
    return { e: fresh(), recovery: null, message: "Device storage is unavailable. Save an editable file to keep your work." };
  }
  return { e: fresh(), recovery: null, message: "" };
}

/** Lets each refused draft keep its reason on screen until that field is fixed or restored. */
const FieldErrors = createContext<{ lastError: () => string; report: (field: string, error: string | null) => void }>({
  lastError: () => "",
  report: () => undefined,
});
/**
 * A live field (campaign change 2): what is typed applies as it is typed, one undo step per visit. Text that cannot
 * be drawn stays in the field with its reason beside it, and the diagram keeps its last good version. Escape puts back
 * exactly what the visit began with; with nothing typed it passes on, so it closes an options box.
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
  /** Use the typed text; false when it cannot be drawn (the page's last error says why). */
  onCommit: (value: string) => boolean;
  disabled?: boolean;
  maxLength: number;
  className?: string;
  inputMode?: "decimal" | "text";
  /** A visit begins: read what the value showed before typing, so a pupil space retyped stays a pupil space. */
  onFocus?: () => void;
  /** With nothing typed, Ctrl+Z / Ctrl+Y go to the diagram's undo; return true when handled. */
  onHistory?: (event: ReactKeyboardEvent<HTMLInputElement>) => boolean;
}) {
  const errors = useContext(FieldErrors);
  const field = useLiveField({
    id: id ?? `wm-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    value,
    onVisitStart: onFocus,
    apply: (text) => {
      if (!onCommit(text)) throw Error(errors.lastError() || "This can't be drawn yet.");
    },
  });
  const { onKeyDown, ...inputProps } = field.inputProps;
  return (
    <>
      <input
        id={id}
        className={className}
        aria-label={label}
        disabled={disabled}
        maxLength={maxLength}
        inputMode={inputMode}
        {...inputProps}
        onKeyDown={(ev) => {
          if (!field.draft && onHistory?.(ev)) return;
          onKeyDown(ev);
        }}
      />
      {field.message && (
        <span id={field.errorId} className="pt-error md-live-error" role="alert">
          {field.message}
        </span>
      )}
    </>
  );
}

export default function WrittenMethodPage({ active = true }: { active?: boolean }) {
  const [startup] = useState(initial),
    documentHistory = useDocumentHistory<Envelope>(startup.e, { equals: (a, b) => canonical(a) === canonical(b) }),
    history = documentHistory.history;
  const [recovery, setRecovery] = useState<string | null>(startup.recovery),
    [protectedCopy, setProtectedCopy] = useState(false),
    [message, setMessage] = useState(startup.message),
    [saveState, setSaveState] = useState("Saved on this device"),
    [zoom, setZoom] = useState(0),
    [view, setView] = useState<"pupil" | "answer">("pupil"),
    [menu, setMenu] = useState<MenuKind | false>(false),
    [busy, setBusy] = useState(false),
    [selected, setSelected] = useState<string | null>(null),
    [boxAnchor, setBoxAnchor] = useState<HTMLElement | null>(null),
    [hideFilled, setHideFilled] = useState(true),
    [decimals, setDecimals] = useState(false),
    [startedFrom, setStartedFrom] = useState<{ id: string | null; e: Envelope }>(() => ({ id: null, e: startup.e })),
    [pending, setPending] = useState<{ e: Envelope; title: string; explanation: string } | null>(null);
  const file = useRef<HTMLInputElement>(null),
    expected = useRef<string | null>(null);
  const e = history.present,
    d = e.document,
    displayed = forView(e, view, true),
    g = layout(displayed),
    blocked = busy || recovery !== null || pending !== null;
  const fitted = useResourceFit((g.width * 96) / 25.4, (g.height * 96) / 25.4, zoom, (w) => (w < 500 ? 72 : 120));
  const answerSvg = renderSvg(forView(e, "answer"));
  const issue = [...g.issues, workedIssue(answerSvg, e)].filter(Boolean).join(" ");
  const notes = warnings(e);
  const selectedValue = selected ? rowValue(d, selected) : null;
  const selectedWork = selected ? d.working.find((w) => w.id === selected) : undefined;
  const division = isDivision(d.method);
  const marksOf = (row: string) => d.marks.filter((m) => m.row === row);
  const stackRef = useMoreBelow<HTMLElement>();
  const quick = useQuickTip(),
    tip = quick.tip;
  const coarse = useCoarsePointer();
  const reach = useTargetReach(g.hits, (96 / 25.4) * fitted.scale, coarse);
  const spaceCount = [...rowValues(d), ...d.marks].filter((v) => v.show === "hidden").length;
  const tally = countPupilSpaces([...rowValues(d), ...d.marks], (v) => v.show === "hidden", (v) => !!v.text.trim());
  /** The columns a row's small digits can go in: every column of the method. */
  const columns = (row: string) => {
    const places = Array.from({ length: g.maxPlace - g.minPlace + 1 }, (_, i) => g.maxPlace - i);
    // A small digit outside the columns (from a file or the connector) is listed too, so it can be removed.
    for (const m of marksOf(row)) if (!places.includes(m.place)) places.push(m.place);
    return places.sort((x, y) => y - x);
  };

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
      if (!liveEditSession()) setMessage(lastError.current);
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
  function replace(next: Envelope, title: string, explanation = "This replaces the current diagram. You can undo the replacement.") {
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
  /** What a row showed before this visit to its field typed anything, so a pupil space retyped stays one. */
  const visitShow = useRef<Visibility | null>(null);
  /**
   * Type the maths (changes 2 and 4): the box shows the sum the drawing sets out, and typing a new one sets it out as
   * it is typed, as one undo step per visit. It picks the method and the numbers only; nothing is worked out. The same
   * method with the same count of numbers changes just the numbers; another method starts its layout afresh, with one
   * empty working row for each digit of a long multiplication's second number. Escape puts back the sum it began with.
   */
  const sumText = d.numbers.every((x) => x.value.text) ? d.numbers.map((x) => x.value.text).join(` ${SUM_SIGN[d.method]} `) : "";
  function applySum(text: string) {
    const read = parseSum(text);
    if (typeof read === "string") throw Error(read);
    // A division keeps the kind already drawn unless the text says long or short.
    const method = isDivision(read.method) && isDivision(d.method) && !/\b(long|short)\b/i.test(text) ? d.method : read.method;
    const old = d.numbers;
    // What pupils see follows the number typed first (a hidden 27 stays hidden wherever it lands), then its place,
    // from the sum when this visit began.
    const was = matchPrior((sumFrom.current ?? e).document.numbers, read.numbers, (x) => x.value.text);
    const showOf = (i: number, text: string) => {
      const s = was[i]?.value.show ?? "show";
      return !text && s === "hidden" ? "show" : s;
    };
    let next: Envelope;
    const rows = method === "multiply" ? read.numbers[1].replace(/\D/g, "").length : 0;
    if (method === d.method && read.numbers.length === old.length) {
      next = structuredClone(e);
      next.document.numbers = old.map((x, i) => ({ ...x, value: { ...x.value, text: read.numbers[i], show: showOf(i, read.numbers[i]) } }));
      // Empty working rows follow the second number's digits; rows with anything typed in them are kept.
      if (method === "multiply" && d.working.every((r) => !r.value.text) && d.marks.length === 0) {
        next.document.working = [];
        if (rows > 1) for (let i = 0; i < rows; i++) next = addRow(next);
      }
    } else {
      next = setMethod(e, method);
      next.document.numbers = read.numbers.map((t, i) => ({ id: `n${i + 1}`, value: value(t, showOf(i, t)) }));
      if (rows > 1) for (let i = 0; i < rows; i++) next = addRow(next);
    }
    documentHistory.commit(validate(next), `set out ${read.numbers.join(` ${SUM_SIGN[method]} `)}`);
    setMessage("");
  }
  /** The diagram when this visit to Type the maths began. */
  const sumFrom = useRef<Envelope | null>(null);
  const sumField = useLiveField({ id: "wm-type", value: sumText, apply: applySum, onVisitStart: () => (sumFrom.current = e) });
  const sumReading = sumField.draft && !sumField.draft.error ? parseSum(sumField.draft.text) : null;
  const rowName = (row: string) => {
    if (row === "answer") return division ? "the answer (above the bus stop)" : "the answer";
    if (row === "remainder") return "the remainder";
    if (row === "extend") return "the zeros after the point";
    if (row === "n1" && division) return "the number to divide";
    if (row === "n2" && division) return "the number to divide by";
    const n = d.numbers.findIndex((x) => x.id === row);
    if (n >= 0) return `number ${n + 1}`;
    return `working row ${d.working.findIndex((w) => w.id === row) + 1}`;
  };
  function choose(row: string, anchor: HTMLElement) {
    setSelected(row);
    setBoxAnchor(anchor);
  }
  /** What pupils see of one row: one undo step. A blank row is already a space for pupils. */
  function setVisibility(row: string, v: Visibility) {
    const l = rowValue(d, row);
    if (blocked || !l || l.show === v) return;
    if (v === "hidden" && !l.text) return setMessage("This row is a blank with no answer: pupils already see empty squares. Type its digits first.");
    commit(() => setRow(e, row, { show: v }), visibilityStep(v, l.text || "blank row"));
  }
  type Kind = "numbers" | "working" | "answer" | "marks";
  const itemsOf = (n: Doc, kind: Kind) =>
    kind === "numbers"
      ? n.numbers.map((x) => x.value)
      : kind === "working"
        ? n.working.map((w) => w.value)
        : kind === "answer"
          ? [n.answer, ...(n.remainder ? [n.remainder] : []), ...(n.extend.text ? [n.extend] : [])]
          : n.marks;
  /** Every item of one kind at once: one undo step. Blank rows stay blank spaces. */
  function setKind(kind: Kind, v: Visibility) {
    patch((n) => {
      for (const x of itemsOf(n, kind)) x.show = v === "hidden" && !x.text ? "show" : v;
    });
  }
  function clearSpaces() {
    patch((n) => {
      for (const x of [...rowValues(n), ...n.marks]) if (x.show === "hidden") x.show = "show";
    });
  }
  // The box closes when its row goes (a removed row, a new method or diagram, or Reset).
  const selectedDrawn = !!selectedValue;
  useEffect(() => {
    if (boxAnchor && (!selectedDrawn || !boxAnchor.isConnected)) setBoxAnchor(null);
  }, [boxAnchor, selectedDrawn]);

  // Autosave with protection for another tab's newer draft.
  useEffect(() => {
    if (recovery !== null) return;
    try {
      const raw = localStorage.getItem(STORAGE),
        text = canonical(history.present);
      if (expected.current !== null && raw !== expected.current && raw !== text) {
        setRecovery(raw ?? "");
        setProtectedCopy(false);
        setMessage("A newer draft exists in another tab. Its saved data is protected.");
        return;
      }
      localStorage.setItem(STORAGE, text);
      expected.current = text;
      setSaveState("Saved on this device");
    } catch {
      setSaveState("Save unavailable — download editable file");
    }
  }, [history.present, recovery]);
  useEffect(() => {
    const listener = (event: StorageEvent) => {
      if (event.key === STORAGE && event.newValue !== expected.current) {
        setRecovery(event.newValue ?? "");
        setProtectedCopy(false);
        setMessage("Saved written method data changed in another tab. Download its data before replacing it.");
      }
    };
    window.addEventListener("storage", listener);
    return () => window.removeEventListener("storage", listener);
  }, []);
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
        const incoming = parseWrittenMethodLink(location.href);
        linkPending.current = true;
        replace(incoming, "Open the linked diagram?");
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
      if (upload.size > 40000) throw Error("This editable file is too large.");
      replace(parseFile(await upload.text()), "Open this diagram?");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    }
  }
  const px = (mm: number, of: number) => `${(mm / of) * 100}%`;

  const titleNote = useTitleNote({ active, about: aboutOf(e), disabled: blocked, onSave: (about) => commit(withAbout(e, about), TITLE_NOTE_STEP) });
  const worked = useWorkedNotes({ active, notes: workedOf(e), size: answerSize(answerSvg), disabled: blocked, onSave: (notes) => commit(withWorkedNotes(e, notes), WORKED_STEP) });
  return (
    <FieldErrors.Provider value={fieldErrorContext}>
    <div className="app-shell booklet-editor pt-editor wm-editor">
      <main className="main-content" id={active ? "main-content" : undefined} tabIndex={-1}>
        <PageHeading title="Written methods" description="Set out column addition and subtraction, long multiplication and short or long division, with digits, carries and rows left blank or hidden for pupils.">
          <ResourceSaveStatus text={saveState} />
        </PageHeading>
        <section className="workspace">
          <Panel className="editor-card">
            <EditorToolbar
              examples={
                <ExampleGallery
                  examples={writtenMethodGallery}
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
              onReset={() => accept({ e: fresh(), title: "Reset the diagram?", explanation: "" })}
              resetDisabled={blocked}
              exportDisabled={blocked || !!issue}
              menuDisabled={blocked}
              busy={busy}
              onCopy={() => void run(() => copyWord(displayed, view === "answer"), "Copied for Word at " + formatResourceSize(g.width / 10, g.height / 10) + ". Paste with Ctrl+V.")}
              onCopyClipboard={() => void run(() => copyPngToClipboard(() => printPng(displayed, view === "answer")))}
              menuId="wm-downloads"
              menuOpen={menu}
              onMenuChange={setMenu}
            />
            <EditorDownloadMenu
              wordHelp
              id="wm-downloads"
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
                  action: () => navigator.clipboard.writeText(writtenMethodLink(e, location.href)),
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
            <StartFromStrip
              tool="written-method"
              examples={writtenMethodGallery}
              ids={START_FROM}
              current={startedFrom.id && canonical(startedFrom.e) === canonical(e) ? startedFrom.id : null}
              disabled={blocked}
              onUse={(resource, title, id) => {
                accept({ e: resource, title, explanation: "" }, exampleStep(title));
                setStartedFrom({ id, e: resource });
              }}
            />
            <div className="pt-scroll editor-stage" ref={fitted.ref}>
              <div className="pt-stage">
                <div
                  className="pt-resource"
                  data-testid="written-method-resource"
                  style={{ width: ((g.width * 96) / 25.4) * fitted.scale, height: ((g.height * 96) / 25.4) * fitted.scale }}
                >
                  <div className="pt-art" dangerouslySetInnerHTML={{ __html: previewArt(renderSvg(displayed), e, view === "answer") }} />
                  {g.hits.map((h, k) => {
                    const v = rowValue(d, h.row);
                    if (!v) return null;
                    return (
                      <LabelHit
                        key={h.row}
                        what={rowName(h.row)}
                        state={v.show}
                        text={v.text}
                        selected={selected === h.row}
                        boxOpen={boxAnchor !== null}
                        pupilView={view === "pupil"}
                        tipId="wm-quick-tip"
                        tipShown={tip?.key === h.row}
                        tipHandlers={quick.bind(h.row, v.show)}
                        disabled={blocked}
                        coarse={coarse}
                        reach={reach[k]}
                        ghostFontPx={((FONT * 96) / 25.4) * fitted.scale}
                        style={{ left: px(h.x, g.width), top: px(h.y, g.height), width: px(h.width, g.width), height: px(h.height, g.height) }}
                        onOpen={(anchor) => choose(h.row, anchor)}
                        onVisibility={(nv) => setVisibility(h.row, nv)}
                      />
                    );
                  })}
                  <QuickTip id="wm-quick-tip" tip={tip && !(boxAnchor && selected === tip.key) ? tip : null} />
                </div>
                {boxAnchor && selected && selectedValue && (
                  <OptionsBox anchor={boxAnchor} anchorKey={selected} focusField={!coarse} title={rowName(selected).replace(/^the /, "The ").replace(/^(number|working)/, (w) => w[0].toUpperCase() + w.slice(1))} onClose={() => setBoxAnchor(null)}>
                    <VisibilitySwitch name="What pupils see" caption="What pupils see" value={selectedValue.show} disabled={blocked} onChange={(v) => setVisibility(selected, v)} />
                    <div className="pt-fields">
                      <label>
                        Digits
                        <DraftField
                          key={selected}
                          onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
                          label={`Digits of ${rowName(selected)}`}
                          value={selectedValue.text}
                          maxLength={MAX_DIGITS + 2}
                          inputMode="decimal"
                          disabled={blocked}
                          onFocus={() => (visitShow.current = null)}
                          onCommit={(v) => {
                            const was = (visitShow.current ??= selectedValue.show);
                            return commit(() => setRow(e, selected, { text: v, show: v.trim() && was === "hidden" ? "hidden" : undefined }), "change digits");
                          }}
                        />
                      </label>
                    </div>
                    {!selectedValue.text && <p className="pt-note">This row is a blank with no answer: pupils already see empty squares.</p>}
                  {selectedWork && (
                    <div className="md-options-actions">
                      <button type="button" disabled={blocked} onClick={() => commit(() => shiftRow(e, selected, 1), "move row left")}>
                        Move one column left
                      </button>
                      <button type="button" disabled={blocked} onClick={() => commit(() => shiftRow(e, selected, -1), "move row right")}>
                        Move one column right
                      </button>
                      <button
                        type="button"
                        disabled={blocked}
                        onClick={() => {
                          if (commit(() => removeRow(e, selected), "remove working row")) setSelected(null);
                        }}
                      >
                        Remove this row
                      </button>
                    </div>
                  )}
                  {d.method === "add" && d.numbers.length > 2 && d.numbers.some((n) => n.id === selected) && (
                    <div className="md-options-actions">
                      <button
                        type="button"
                        disabled={blocked}
                        onClick={() => {
                          if (commit(() => removeNumber(e, selected), "remove number")) setSelected(null);
                        }}
                      >
                        Remove this number
                      </button>
                    </div>
                  )}
                  {selected !== "remainder" && !(division && selected === "n2") && (
                    <fieldset className="md-kit-group">
                      <legend>Small digits (carries and exchanges)</legend>
                      <div className="wm-mark-grid">
                        {columns(selected).map((p) => {
                          const m = marksOf(selected).find((x) => x.place === p);
                          return (
                            <label key={p} className="wm-mark">
                              <span>{placeName(p)}</span>
                              <DraftField
                                key={`${selected}-${p}-${m?.text ?? ""}`}
                                onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
                                label={`Small digit in the ${placeName(p)} column`}
                                value={m?.text ?? ""}
                                maxLength={2}
                                inputMode="decimal"
                                disabled={blocked}
                                onCommit={(v) => commit(() => setMark(e, selected, p, v.trim() ? { text: v } : null), v.trim() ? "set small digit" : "remove small digit")}
                              />
                              {d.numbers.some((n) => n.id === selected) && (
                                <span className="wm-cross">
                                  <input
                                    type="checkbox"
                                    aria-label={`Cross out the ${placeName(p)} digit`}
                                    disabled={blocked || !m}
                                    checked={!!m?.cross}
                                    onChange={(ev) => commit(() => setMark(e, selected, p, { cross: ev.target.checked }), "cross out digit")}
                                  />
                                  cross out
                                </span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                      {marksOf(selected).length > 0 && (
                        <VisibilitySwitch
                          name="What pupils see of this row's small digits"
                          caption="Its small digits"
                          value={commonVisibility(marksOf(selected).map((m) => m.show)) ?? "mixed"}
                          disabled={blocked}
                          onChange={(v) =>
                            patch((n) => {
                              for (const m of n.marks) if (m.row === selected) m.show = v;
                            })
                          }
                        />
                      )}
                      <p className="pt-note">
                        {d.numbers.some((n) => n.id === selected)
                          ? "On a number, a small digit sits before its digit, as a carried remainder or an exchanged ten. Cross out marks an exchange: the digit is struck through and the small digit is its new value."
                          : "On a result row, small digits sit above it, as carries."}
                      </p>
                    </fieldset>
                  )}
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
                <EditorHint tool="written-method">Click a row of digits to type it and its small digits. Double-click it for a pupil space.</EditorHint>
              }
            ></EditorFoot>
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
          </Panel>
          <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Written method settings">
            <ReturnToDiagram />
            {/* One column (the usability pilot, rolled out 22 Nov 2026): the main cards open, the rarer groups folded. */}
            <FoldCard
              tool="written-method"
              title="What pupils see"
              icon={Eye}
              defaultOpen
              summary={spaceCount === 0 ? "Everything shows" : `${spaceCount} pupil space${spaceCount === 1 ? "" : "s"}`}
              help={
                <>
                  <p className="pt-note">Pupil space: empty squares for pupils to fill in; the answers copy shows the digits. Leave out: nothing prints, in either copy.</p>
                  <p className="pt-note">A blank row has no answer, and is always a space. A row&apos;s own options, its small digits among them, open when you click it.</p>
                </>
              }
            >
              {(["numbers", "working", "answer", "marks"] as const).map((kind) => {
                const value = commonVisibility(itemsOf(d, kind).map((x) => x.show));
                const name = { numbers: "Numbers", working: "Working rows", answer: "Answer", marks: "Small digits" }[kind];
                return value ? <VisibilitySwitch key={kind} name={name} caption={name} value={value} disabled={blocked} onChange={(v) => setKind(kind, v)} /> : null;
              })}
              <PupilSpaceHint count={spaceCount} disabled={blocked} onClear={clearSpaces}>
                Double-click a row of digits for a pupil space.
              </PupilSpaceHint>
            </FoldCard>
            <FoldCard
              tool="written-method"
              title="Method"
              icon={Calculator}
              defaultOpen
              summary={METHOD_NAMES[d.method]}
              help={<p className="pt-note">Type the sum to set it out, or pick a method: changing the method keeps the numbers and clears the working, answer and small digits. Both can be undone.</p>}
            >
              <div className="pt-fields wm-type">
                <label>
                  Type the maths
                  <input aria-label="Type the maths" maxLength={60} placeholder="346 x 27" disabled={blocked} {...sumField.inputProps} />
                </label>
              </div>
              {sumField.message ? (
                <p id={sumField.errorId} className="pt-error md-live-error" role="alert">
                  {sumField.message} The drawing keeps the last sum; Escape puts it back.
                </p>
              ) : (
                <p className="pt-note" aria-live="polite">
                  {sumReading && typeof sumReading !== "string"
                    ? `Set out as ${sumReading.reading}. Nothing is worked out.`
                    : "Type a sum, such as 346 x 27, 4758 + 2696, 6003 − 2478 or 936 ÷ 4. It sets out the numbers only: nothing is worked out."}
                </p>
              )}
              <div className="pt-fields">
                <label>
                  Method
                  <select
                    aria-label="Method"
                    value={d.method}
                    disabled={blocked}
                    onChange={(ev) => {
                      if (commit(() => setMethod(e, ev.target.value as Method), "change method")) setSelected(null);
                    }}
                  >
                    {METHODS.map((m) => (
                      <option key={m} value={m}>
                        {METHOD_NAMES[m]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="pt-row">
                {d.method === "add" && (
                  <button type="button" disabled={blocked || d.numbers.length >= 4} onClick={() => commit(() => addNumber(e), "add number")}>
                    Add a number
                  </button>
                )}
                {(d.method === "multiply" || d.method === "long-division") && (
                  <button type="button" disabled={blocked || d.working.length >= MAX_ROWS} onClick={() => commit(() => addRow(e), "add working row")}>
                    Add a working row
                  </button>
                )}
              </div>
              {division && (
                <label className="pt-hide">
                  <input type="checkbox" disabled={blocked} checked={!!d.remainder} onChange={(ev) => commit(() => setRemainder(e, ev.target.checked), "change remainder")} />
                  Space for a remainder (r …) after the answer
                </label>
              )}
              <fieldset className="md-kit-group wm-workout">
                <legend>Work it out (teacher only)</legend>
                {division && (
                  <label className="pt-hide">
                    <input type="checkbox" disabled={blocked} checked={decimals} onChange={(ev) => setDecimals(ev.target.checked)} />
                    Keep dividing past the point with zeros, instead of a remainder
                  </label>
                )}
                <label className="pt-hide">
                  <input type="checkbox" disabled={blocked} checked={hideFilled} onChange={(ev) => setHideFilled(ev.target.checked)} />
                  Make what it fills pupil spaces
                </label>
                <div className="pt-row">
                  <button
                    type="button"
                    className="wm-workout-button"
                    disabled={blocked}
                    onClick={() => {
                      try {
                        const r = complete(e, hideFilled, division && decimals);
                        if (r.filled) commit(r.envelope, "work out method");
                        else setMessage("There is nothing to work out. Enter the numbers first; filled rows are kept as they are.");
                      } catch (err) {
                        setMessage(err instanceof Error ? err.message : String(err));
                      }
                    }}
                  >
                    Work out
                  </button>
                </div>
                <p className="pt-note">Fills the answer, the working rows and the small digits from the numbers. What you entered is kept; nothing happens until you press it, and Undo takes it back.</p>
              </fieldset>
            </FoldCard>
            <FoldCard
              tool="written-method"
              title="More options"
              icon={SlidersHorizontal}
              summary={`${d.cellMm} mm squares${d.lines === "bold" ? " · bold lines" : ""}`}
              help={
                <>
                  <p className="pt-note">
                    Digits line up by place value, and decimals line up on the point. An answer that does not follow adds a teacher note;
                    it is never corrected for you.
                  </p>
                  <p className="pt-note">
                    Copy for Word carries the physical size shown under the method; preview zoom never changes it. Download PNG (600 ppi) if
                    your browser blocks copying.
                  </p>
                </>
              }
            >
              <div className="pt-fields">
                <label>
                  Squares
                  <select aria-label="Square size" value={d.cellMm} disabled={blocked} onChange={(ev) => patch((n) => void (n.cellMm = Number(ev.target.value)))}>
                    {[5, 6, 7, 8, 9, 10].map((v) => (
                      <option key={v} value={v}>
                        {v} mm
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Lines
                  <select aria-label="Lines" value={d.lines ?? "normal"} disabled={blocked} onChange={(ev) => patch((n) => setLines(n, ev.target.value as LineWeight))}>
                    {LINE_WEIGHTS.map((v) => (
                      <option key={v} value={v}>
                        {LINE_WEIGHT_NAMES[v]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="pt-hide" title="For a spot-the-mistake task: rows that do not follow raise no teacher note.">
                <input type="checkbox" disabled={blocked} checked={d.intentionalError} onChange={(ev) => patch((n) => void (n.intentionalError = ev.target.checked))} />
                This method has a deliberate error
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
                downloadBlob(new Blob([recovery], { type: "application/json" }), downloadName("written-method", "json", { recovery: true }));
                setProtectedCopy(true);
              }}
            >
              Download protected data
            </button>
            <button onClick={() => downloadEditable(e)}>Save current diagram</button>
            <button
              disabled={!protectedCopy}
              onClick={() => {
                try {
                  const raw = localStorage.getItem(STORAGE);
                  if (raw !== recovery) {
                    setRecovery(raw ?? "");
                    setProtectedCopy(false);
                    setMessage("Saved data changed again. Download this latest copy first.");
                    return;
                  }
                  expected.current = raw;
                  setRecovery(null);
                  setMessage("");
                } catch {
                  setMessage("Storage is unavailable. Keep your downloaded files.");
                }
              }}
            >
              Keep this diagram and start saving
            </button>
          </section>
        )}
        {active && pending && (
          <RatioDialog
            title={pending.title}
            confirmLabel="Use this diagram"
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
