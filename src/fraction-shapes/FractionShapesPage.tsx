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
import { fractionShapesGallery } from "../examples/galleryCatalogue";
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
  addItem,
  canonical,
  CELL_MM,
  create,
  FONT,
  forView,
  ITEM_NAMES,
  layout,
  MAX_ITEMS,
  MAX_TEXT,
  moveItem,
  newCircle,
  newObjects,
  newPolygon,
  newRectangle,
  nextState,
  OBJECT_MM,
  OBJECTS,
  parseFile,
  partCount,
  partShapes,
  partState,
  polygonName,
  removeItem,
  renderSvg,
  replaceItem,
  ROUND_MM,
  setDocument,
  setLabel,
  setParts,
  updateItem,
  validate,
  warnings,
  type Envelope,
  type Item,
  type ObjectKind,
} from "../../packages/fraction-core/src";
import { LINK_PREFIX, fractionShapesLink, parseFractionShapesLink } from "./links";
import { copyWord, downloadEditable, downloadImage, printPng, downloadBoth } from "./export";
import { handleUndoKeys, useDocumentHistory, redoLabel as redoStepName, undoLabel as undoStepName, stepName, exampleStep } from "../editor-kit";
import { liveEditSession, useLiveField } from "../editor-kit/liveField";
import "../site/settings-kit.css";
import "./fraction-shapes.css";
import { FoldCard } from "../site/CardHelp";
import { useMoreBelow } from "../site/useMoreBelow";
import { OptionsBox } from "../site/OptionsBox";
import { VisibilitySwitch } from "../site/VisibilitySwitch";
import { LabelHit, PupilSpaceHint, QuickTip } from "../site/LabelTargets";
import { useCoarsePointer, useQuickTip, useTargetReach } from "../site/labelTargetHooks";
import { commonVisibility, visibilityStep, type Visibility } from "../editor-kit/visibility";
import { StartFromStrip } from "../examples/StartFromStrip";
import { ChevronDown, ChevronRight, Eye, PieChart, SlidersHorizontal } from "lucide-react";
const STORAGE = copyStorageKey("maths-booklet-tools:fraction-shapes:v1");
const LETTERS = "ABCDEFGH";
/** The Start from strip's pictures (campaign change 3); a first visit opens on the default shaded circle. */
const START_FROM = ["fraction-shapes-plain-plain-circle", "fraction-shapes-plain-plain-grid", "fraction-shapes-plain-plain-polygon", "fraction-shapes-plain-plain-objects", "fraction-shapes-decagon-shaded"];
/** A label typed as a fraction, such as 3/8, for the explicit "Shade 3 of 8" chip (change 5). */
const FRACTION_LABEL = /^\s*(\d+)\s*\/\s*(\d+)\s*$/;
const range = (a: number, b: number, step = 1) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, k) => a + k * step);

/** A new diagram starts from the house style's lines (U111). */
function fresh() {
  const e = create();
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
        return { e: fresh(), recovery: raw, message: "Saved fraction shapes data needs recovery. Download the original before starting afresh." };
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
    id: id ?? `fs-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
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


/** What an item is, in words: "circle in 4 parts", "decagon", "5 by 2 grid", "6 stars". */
const kindWords = (i: Item) =>
  i.type === "circle" ? `circle in ${i.parts} parts` : i.type === "polygon" ? polygonName(i.sides) : i.type === "rectangle" ? (i.rows === 1 ? `bar of ${i.columns}` : `${i.columns} by ${i.rows} grid`) : `${i.count} ${i.object}${i.count === 1 ? "" : "s"}`;
const STATE_WORDS = { white: "white", shaded: "shaded", answer: "shaded on the answers copy only" } as const;
/** A fresh item of a type, keeping the old item's label. */
function swapType(i: Item, type: Item["type"]): Item {
  const made = type === "circle" ? newCircle(i.id) : type === "polygon" ? newPolygon(i.id) : type === "rectangle" ? newRectangle(i.id, 4, 1) : newObjects(i.id);
  return { ...made, label: { ...i.label } } as Item;
}

export default function FractionShapesPage({ active = true }: { active?: boolean }) {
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
    [brush, setBrush] = useState<"shaded" | "answer">("shaded"),
    // The Shapes card shows one shape's settings at a time: null is the last shape, "" none (R7).
    [expanded, setExpanded] = useState<string | null>(null),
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
  const stackRef = useMoreBelow<HTMLElement>();
  const quick = useQuickTip(),
    tip = quick.tip;
  const coarse = useCoarsePointer();
  const labelHits = g.hits.filter((h) => h.slot === "label");
  const reach = useTargetReach(labelHits, (96 / 25.4) * fitted.scale, coarse);
  const hiddenLabels = d.items.filter((i) => i.label.show === "hidden").length;
  const hiddenParts = d.items.reduce((a, i) => a + i.answer.length, 0);
  const tally = ((c) => ({ spaces: c.spaces + hiddenParts, answered: c.answered + hiddenParts }))(countPupilSpaces(d.items.map((i) => i.label), (l) => l.show === "hidden", (l) => !!l.text.trim()));
  const selectedItem = selected ? d.items.find((i) => i.id === selected) : undefined;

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
    setExpanded(null);
    setView("pupil");
  }
  const itemTitle = (itemId: string) => {
    const k = d.items.findIndex((i) => i.id === itemId);
    return k < 0 ? "" : `shape ${LETTERS[k]} (${kindWords(d.items[k])})`;
  };
  function choose(itemId: string, anchor: HTMLElement) {
    setSelected(itemId);
    setBoxAnchor(anchor);
    setExpanded(itemId);
  }
  /** What a label showed before this visit to its field typed anything, so a pupil space retyped stays one. */
  const visitShow = useRef<Visibility | null>(null);
  /**
   * A label typed as a fraction whose shape has that many parts, shaded differently: the chip offers to shade the
   * first parts to match. It is only ever offered; the teacher presses it (change 5). Hidden labels are not read,
   * so nothing the pupils must find is acted on.
   */
  function shadeOffer(item: Item): { n: number; of: number } | null {
    const m = FRACTION_LABEL.exec(item.label.text);
    if (!m) return null;
    const n = Number(m[1]),
      of = Number(m[2]);
    if (of !== partCount(item) || n > of || (item.shaded.length === n && item.answer.length === 0)) return null;
    return { n, of };
  }
  function shadeFirst(item: Item, n: number) {
    commit(() => setParts(setParts(e, item.id, range(0, partCount(item) - 1), "white"), item.id, n ? range(0, n - 1) : [], "shaded"), `shade ${n} of ${partCount(item)}`);
  }
  function setVisibility(itemId: string, v: Visibility) {
    const i = d.items.find((x) => x.id === itemId);
    if (blocked || !i || i.label.show === v) return;
    if (v === "hidden" && !i.label.text) return setMessage("This label is a blank with no answer: pupils already see a space. Type the answer first.");
    commit(() => setLabel(e, itemId, { show: v }), visibilityStep(v, i.label.text || "blank label"));
  }
  function setAllLabels(v: Visibility) {
    commit(() => {
      const n = structuredClone(e);
      for (const i of n.document.items) i.label.show = v === "hidden" && !i.label.text ? i.label.show : v;
      return n;
    }, visibilityStep(v, "all labels"));
  }
  function clearSpaces() {
    commit(() => {
      const n = structuredClone(e);
      for (const i of n.document.items) if (i.label.show === "hidden") i.label.show = "show";
      return n;
    }, "clear pupil spaces");
  }
  /** One click on a part: white, then shaded (or shaded only on the answers copy), then white. One undo step. */
  function clickPart(item: Item, part: number) {
    if (blocked) return;
    const next = nextState(partState(item, part), brush === "answer");
    commit(() => setParts(e, item.id, [part], next), next === "white" ? "clear a part" : next === "answer" ? "shade a part for the answers copy" : "shade a part");
  }
  const selectedDrawn = !!selectedItem;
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
        setMessage("Saved fraction shapes data changed in another tab. Download its data before replacing it.");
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
        const incoming = parseFractionShapesLink(location.href);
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
  const labelCommon = commonVisibility(d.items.map((i) => i.label.show));

  /** The settings of one shape: its type, how it is cut, its size and its label. */
  const itemFields = (item: Item, k: number) => (
    <>
      <div className="pt-fields">
        <label>
          Shape
          <select aria-label={`Shape ${LETTERS[k]}: type`} value={item.type} disabled={blocked} onChange={(ev) => commit(() => replaceItem(e, item.id, swapType(item, ev.target.value as Item["type"])), `change ${LETTERS[k]} to ${ITEM_NAMES[ev.target.value as Item["type"]].toLowerCase()}`)}>
            {(Object.keys(ITEM_NAMES) as Item["type"][]).map((t) => (
              <option key={t} value={t}>
                {ITEM_NAMES[t]}
              </option>
            ))}
          </select>
        </label>
        {item.type === "circle" && (
          <label>
            Equal parts
            <select aria-label={`Shape ${LETTERS[k]}: equal parts`} value={item.parts} disabled={blocked} onChange={(ev) => commit(() => updateItem(e, item.id, (i) => void ((i as typeof item).parts = Number(ev.target.value))), "change parts")}>
              {range(2, 24).map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        )}
        {item.type === "polygon" && (
          <label>
            Sides
            <select aria-label={`Shape ${LETTERS[k]}: sides`} value={item.sides} disabled={blocked} onChange={(ev) => commit(() => updateItem(e, item.id, (i) => void ((i as typeof item).sides = Number(ev.target.value))), "change sides")}>
              {range(3, 12).map((v) => (
                <option key={v} value={v}>
                  {v} ({polygonName(v)})
                </option>
              ))}
            </select>
          </label>
        )}
        {(item.type === "circle" || item.type === "polygon") && (
          <label>
            Width (mm)
            <select aria-label={`Shape ${LETTERS[k]}: width`} value={item.sizeMm} disabled={blocked} onChange={(ev) => commit(() => updateItem(e, item.id, (i) => void ((i as typeof item).sizeMm = Number(ev.target.value))), "change size")}>
              {range(ROUND_MM.min, ROUND_MM.max, 5).map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        )}
        {item.type === "rectangle" && (
          <>
            <label>
              Columns
              <select aria-label={`Shape ${LETTERS[k]}: columns`} value={item.columns} disabled={blocked} onChange={(ev) => commit(() => updateItem(e, item.id, (i) => void ((i as typeof item).columns = Number(ev.target.value))), "change columns")}>
                {range(1, 12).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Rows
              <select aria-label={`Shape ${LETTERS[k]}: rows`} value={item.rows} disabled={blocked} onChange={(ev) => commit(() => updateItem(e, item.id, (i) => void ((i as typeof item).rows = Number(ev.target.value))), "change rows")}>
                {range(1, 12).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Cell width (mm)
              <select aria-label={`Shape ${LETTERS[k]}: cell width`} value={item.cellMm.w} disabled={blocked} onChange={(ev) => commit(() => updateItem(e, item.id, (i) => void ((i as typeof item).cellMm = { ...item.cellMm, w: Number(ev.target.value) })), "change cell width")}>
                {range(CELL_MM.min, CELL_MM.max, 2).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Cell height (mm)
              <select aria-label={`Shape ${LETTERS[k]}: cell height`} value={item.cellMm.h} disabled={blocked} onChange={(ev) => commit(() => updateItem(e, item.id, (i) => void ((i as typeof item).cellMm = { ...item.cellMm, h: Number(ev.target.value) })), "change cell height")}>
                {range(CELL_MM.min, CELL_MM.max, 2).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {item.type === "objects" && (
          <>
            <label>
              Object
              <select aria-label={`Shape ${LETTERS[k]}: object`} value={item.object} disabled={blocked} onChange={(ev) => commit(() => updateItem(e, item.id, (i) => void ((i as typeof item).object = ev.target.value as ObjectKind)), "change object")}>
                {OBJECTS.map((o) => (
                  <option key={o} value={o}>
                    {o[0].toUpperCase() + o.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              How many
              <select aria-label={`Shape ${LETTERS[k]}: how many`} value={item.count} disabled={blocked} onChange={(ev) => commit(() => updateItem(e, item.id, (i) => void ((i as typeof item).count = Number(ev.target.value))), "change count")}>
                {range(1, 30).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              In each row
              <select aria-label={`Shape ${LETTERS[k]}: in each row`} value={item.perRow} disabled={blocked} onChange={(ev) => commit(() => updateItem(e, item.id, (i) => void ((i as typeof item).perRow = Number(ev.target.value))), "change objects in each row")}>
                {range(1, 10).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Size (mm)
              <select aria-label={`Shape ${LETTERS[k]}: size`} value={item.sizeMm} disabled={blocked} onChange={(ev) => commit(() => updateItem(e, item.id, (i) => void ((i as typeof item).sizeMm = Number(ev.target.value))), "change size")}>
                {range(OBJECT_MM.min, OBJECT_MM.max, 2).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <label>
          Label
          <DraftField
            key={`${item.id}-label`}
            onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
            label={`Shape ${LETTERS[k]}: label`}
            value={item.label.text}
            maxLength={MAX_TEXT}
            disabled={blocked}
            onFocus={() => (visitShow.current = null)}
            onCommit={(v) => {
              const was = (visitShow.current ??= item.label.show);
              return commit(() => setLabel(e, item.id, { text: v, show: !v.trim() ? undefined : was === "hidden" ? "hidden" : was === "omit" ? "show" : undefined }), "change label");
            }}
          />
        </label>
      </div>
      <p className="pt-note">
        {item.shaded.length} of {partCount(item)} shaded{item.answer.length ? `, ${item.answer.length} for pupils to shade` : ""}. Type a fraction such as 3/10 to print it stacked.
      </p>
      <div className="pt-row">
        <button type="button" disabled={blocked || (item.shaded.length === 0 && item.answer.length === 0)} onClick={() => commit(() => setParts(e, item.id, range(0, partCount(item) - 1), "white"), "clear shading")}>
          Clear shading
        </button>
        {item.answer.length > 0 && (
          <button type="button" disabled={blocked} onClick={() => commit(() => setParts(e, item.id, [...item.answer], "shaded"), "show hidden shading")}>
            Show hidden shading
          </button>
        )}
        {item.shaded.length > 0 && (
          <button type="button" disabled={blocked} onClick={() => commit(() => setParts(e, item.id, [...item.shaded], "answer"), "hide shading for pupils")}>
            Pupils shade these
          </button>
        )}
      </div>
    </>
  );

  return (
    <FieldErrors.Provider value={fieldErrorContext}>
      <div className="app-shell booklet-editor pt-editor fraction-editor">
        <main className="main-content" id={active ? "main-content" : undefined} tabIndex={-1}>
          <PageHeading title="Fraction shapes" description="Draw circles, polygons, grids and groups of objects cut into equal parts, with shading and fractions left blank or hidden for pupils.">
            <ResourceSaveStatus text={saveState} />
          </PageHeading>
          <section className="workspace">
            <Panel className="editor-card">
              <EditorToolbar
                examples={
                  <ExampleGallery
                    examples={fractionShapesGallery}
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
                menuId="fraction-shapes-downloads"
                menuOpen={menu}
                onMenuChange={setMenu}
              />
              <EditorDownloadMenu
                wordHelp
                id="fraction-shapes-downloads"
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
                  link: { action: () => navigator.clipboard.writeText(fractionShapesLink(e, location.href)), disabled: blocked, success: "Editable link copied." },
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
                tool="fraction-shapes"
                examples={fractionShapesGallery}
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
                  <div className="pt-resource" data-testid="fraction-shapes-resource" style={{ width: ((g.width * 96) / 25.4) * fitted.scale, height: ((g.height * 96) / 25.4) * fitted.scale }}>
                    <div className="pt-art" dangerouslySetInnerHTML={{ __html: previewArt(renderSvg(displayed), e, view === "answer") }} />
                    <svg className="fraction-parts" viewBox={`0 0 ${g.width} ${g.height}`} aria-label="Parts to shade" role="group">
                      {/* Teacher only: parts pupils shade wear a pink hatch on screen (NUM-17); this layer is never exported. */}
                      <defs>
                        <pattern id="fs-pupils-hatch" patternUnits="userSpaceOnUse" width="1.6" height="1.6" patternTransform="rotate(45)">
                          <rect width="1.6" height="1.6" fill="rgba(176, 18, 91, 0.06)" />
                          <line x1="0" y1="0" x2="0" y2="1.6" stroke="#b0125b" strokeWidth="0.35" strokeOpacity="0.55" />
                        </pattern>
                      </defs>
                      {g.placed.map((p) => {
                        const item = d.items.find((i) => i.id === p.item.id);
                        if (!item) return null;
                        return (
                          <g key={item.id} transform={`translate(${p.x} ${p.y})`}>
                            {partShapes(item).map((s) => {
                              const state = partState(item, s.part);
                              return (
                                <path
                                  key={s.part}
                                  d={s.d}
                                  className={`fraction-part${state === "answer" ? " fraction-part--pupils" : ""}`}
                                  role="button"
                                  tabIndex={blocked ? -1 : 0}
                                  aria-disabled={blocked || undefined}
                                  aria-label={`Part ${s.part + 1} of ${itemTitle(item.id)}: ${STATE_WORDS[state]}`}
                                  onClick={() => clickPart(item, s.part)}
                                  onKeyDown={(ev) => {
                                    if (ev.key === "Enter" || ev.key === " ") {
                                      ev.preventDefault();
                                      clickPart(item, s.part);
                                    }
                                  }}
                                />
                              );
                            })}
                          </g>
                        );
                      })}
                    </svg>
                    {labelHits.map((h, k) => {
                      const item = d.items.find((i) => i.id === h.itemId);
                      if (!item) return null;
                      const key = `${item.id}:label`;
                      return (
                        <LabelHit
                          key={key}
                          what={`the label of ${itemTitle(item.id)}`}
                          state={item.label.show}
                          text={item.label.text}
                          selected={selected === item.id}
                          boxOpen={boxAnchor !== null}
                          pupilView={view === "pupil"}
                          tipId="fraction-shapes-quick-tip"
                          tipShown={tip?.key === key}
                          tipHandlers={quick.bind(key, item.label.show)}
                          disabled={blocked}
                          coarse={coarse}
                          reach={reach[k]}
                          ghostFontPx={((FONT * 96) / 25.4) * fitted.scale}
                          style={{ left: px(h.x, g.width), top: px(h.y, g.height), width: px(h.width, g.width), height: px(h.height, g.height) }}
                          onOpen={(anchor) => choose(item.id, anchor)}
                          onVisibility={(nv) => setVisibility(item.id, nv)}
                        />
                      );
                    })}
                    <QuickTip id="fraction-shapes-quick-tip" tip={tip && !boxAnchor ? tip : null} />
                  </div>
                  {boxAnchor && selectedItem && (
                    <OptionsBox anchor={boxAnchor} anchorKey={selectedItem.id} focusField={!coarse} title={itemTitle(selectedItem.id).replace(/^./, (c) => c.toUpperCase())} onClose={() => setBoxAnchor(null)}>
                      <VisibilitySwitch name="What pupils see" caption="What pupils see" value={selectedItem.label.show} disabled={blocked} onChange={(v) => setVisibility(selectedItem.id, v)} />
                      {itemFields(selectedItem, d.items.indexOf(selectedItem))}
                      {(() => {
                        const offer = selectedItem.label.show === "show" ? shadeOffer(selectedItem) : null;
                        return offer ? (
                          <div className="fs-chips" role="group" aria-label="Next step">
                            <button type="button" className="fs-chip" disabled={blocked} onClick={() => shadeFirst(selectedItem, offer.n)}>
                              Shade {offer.n} of {offer.of}
                            </button>
                          </div>
                        ) : null;
                      })()}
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
                hint={<EditorHint tool="fraction-shapes">Click a part to shade it; click again to clear it. Click a label to change it; double-click it for a pupil space.</EditorHint>}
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
            <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Fraction shapes settings">
              <ReturnToDiagram />
              <FoldCard
                tool="fraction-shapes"
                title="What pupils see"
                icon={Eye}
                defaultOpen
                summary={hiddenLabels + hiddenParts === 0 ? "Everything shows" : [hiddenLabels && `${hiddenLabels} hidden label${hiddenLabels === 1 ? "" : "s"}`, hiddenParts && `${hiddenParts} part${hiddenParts === 1 ? "" : "s"} for pupils to shade`].filter(Boolean).join(", ")}
                help={
                  <p className="pt-note">
                    Clicking a part shades it. Tick "Pupils shade it" to shade parts only on the answers copy: pupils see them white. A pupil space label prints as a blank; the answers copy shows it. Leave out prints nothing.
                  </p>
                }
              >
                {/* One checkbox, not a radio pair: Tab reaches every control (release keyboard-paths check). */}
                <fieldset className="md-kit-group">
                  <legend>Clicking a part</legend>
                  <label className="pt-hide">
                    <input type="checkbox" checked={brush === "answer"} disabled={blocked} onChange={(e) => setBrush(e.target.checked ? "answer" : "shaded")} />
                    Pupils shade it (answers copy only)
                  </label>
                </fieldset>
                {labelCommon && <VisibilitySwitch name="Labels" caption="Labels" value={labelCommon} disabled={blocked} onChange={(v) => setAllLabels(v)} />}
                <PupilSpaceHint count={hiddenLabels} disabled={blocked} onClear={clearSpaces}>
                  Double-click a label for a pupil space.
                </PupilSpaceHint>
              </FoldCard>
              <FoldCard tool="fraction-shapes" title="Shapes" icon={PieChart} defaultOpen summary={`${d.items.length} shape${d.items.length === 1 ? "" : "s"}`}>
                {d.items.map((item, k) => {
                  const open = expanded === null ? k === d.items.length - 1 : expanded === item.id;
                  const Chevron = open ? ChevronDown : ChevronRight;
                  return (
                  <fieldset key={item.id} className="md-kit-group fs-item">
                    <legend>
                      <button type="button" className="fs-item-toggle" aria-expanded={open} onClick={() => setExpanded(open ? "" : item.id)}>
                        <Chevron size={14} aria-hidden="true" />
                        {LETTERS[k]}: {kindWords(item)}
                      </button>
                    </legend>
                    {open && (
                    <>
                    {itemFields(item, k)}
                    <div className="pt-row">
                      <button type="button" disabled={blocked || k === 0} onClick={() => commit(() => moveItem(e, item.id, -1), "move left")}>
                        Move {LETTERS[k]} left
                      </button>
                      <button type="button" disabled={blocked || k === d.items.length - 1} onClick={() => commit(() => moveItem(e, item.id, 1), "move right")}>
                        Move {LETTERS[k]} right
                      </button>
                      {d.items.length > 1 && (
                        <button
                          type="button"
                          disabled={blocked}
                          onClick={() => {
                            if (commit(() => removeItem(e, item.id), `remove ${kindWords(item)}`)) setSelected(null);
                          }}
                        >
                          Remove {LETTERS[k]}
                        </button>
                      )}
                    </div>
                    </>
                    )}
                  </fieldset>
                  );
                })}
                <div className="pt-row">
                  <button type="button" disabled={blocked || d.items.length >= MAX_ITEMS} onClick={() => commit(() => addItem(e, newCircle("f1")), "add circle") && setExpanded(null)}>
                    Add a circle
                  </button>
                  <button type="button" disabled={blocked || d.items.length >= MAX_ITEMS} onClick={() => commit(() => addItem(e, newPolygon("f1")), "add polygon") && setExpanded(null)}>
                    Add a polygon
                  </button>
                  <button type="button" disabled={blocked || d.items.length >= MAX_ITEMS} onClick={() => commit(() => addItem(e, newRectangle("f1", 5, 2)), "add grid") && setExpanded(null)}>
                    Add a grid
                  </button>
                  <button type="button" disabled={blocked || d.items.length >= MAX_ITEMS} onClick={() => commit(() => addItem(e, newObjects("f1")), "add objects") && setExpanded(null)}>
                    Add objects
                  </button>
                </div>
              </FoldCard>
              <FoldCard
                tool="fraction-shapes"
                title="More options"
                icon={SlidersHorizontal}
                summary={d.perRow ? `${d.perRow} in each row` : "Rows fill the page width"}
                help={<p className="pt-note">Shapes print at the size you set; nothing is shrunk to fit. Copy for Word carries the physical size shown under the diagram; preview zoom never changes it.</p>}
              >
                <div className="pt-fields">
                  <label>
                    Shapes per row
                    <select aria-label="Shapes per row" value={d.perRow ?? 0} disabled={blocked} onChange={(ev) => commit(() => setDocument(e, { perRow: Number(ev.target.value) || undefined }), "change shapes per row")}>
                      <option value={0}>Fill the page width</option>
                      {range(1, 8).map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Lines
                    <select
                      aria-label="Lines"
                      value={d.lines ?? "normal"}
                      disabled={blocked}
                      onChange={(ev) =>
                        commit(() => {
                          const n = structuredClone(e);
                          setLines(n.document, ev.target.value as LineWeight);
                          return n;
                        }, "change lines")
                      }
                    >
                      {LINE_WEIGHTS.map((v) => (
                        <option key={v} value={v}>
                          {LINE_WEIGHT_NAMES[v]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="pt-hide">
                  <input type="checkbox" disabled={blocked} checked={d.letters} onChange={(ev) => commit(() => setDocument(e, { letters: ev.target.checked }), "change letters")} />
                  Letters A, B, C under each shape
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
                  downloadBlob(new Blob([recovery], { type: "application/json" }), downloadName("fraction-shapes", "json", { recovery: true }));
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
