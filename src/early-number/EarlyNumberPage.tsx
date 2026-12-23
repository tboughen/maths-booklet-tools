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
import { earlyNumberGallery } from "../examples/galleryCatalogue";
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
  cardWord,
  create,
  fillFrame,
  FONT,
  forView,
  hiddenCount,
  ITEM_NAMES,
  layout,
  MAX_CARD,
  MAX_CIRCLE_TEXT,
  MAX_ITEMS,
  MAX_OBJECTS,
  MAX_TEXT,
  MAX_TRACK,
  moveItem,
  newItem,
  nextCell,
  OBJECT_WORDS,
  OBJECTS,
  OBJECT_NAMES,
  parseFile,
  PLACE_POSITIONS,
  PLACES,
  POSITION_WORDS,
  POSITIONS,
  SCENE_OBJECTS,
  SECOND_POSITIONS,
  removeItem,
  renderSvg,
  resizeFrame,
  setCell,
  setDocument,
  setSquare,
  setTrackRange,
  setValue,
  slotValue,
  squareState,
  updateItem,
  validate,
  values,
  warnings,
  type CardPart,
  type CellCode,
  type Envelope,
  type Frame,
  type Item,
  type ItemType,
  type ObjectName,
  type Objects,
  type Scene,
  type Slot,
  type SquareState,
  type Value,
} from "../../packages/early-number-core/src";
import { LINK_PREFIX, earlyNumberLink, parseEarlyNumberLink } from "./links";
import { copyWord, downloadEditable, downloadImage, printPng, downloadBoth } from "./export";
import { handleUndoKeys, useDocumentHistory, redoLabel as redoStepName, undoLabel as undoStepName, stepName, exampleStep } from "../editor-kit";
import { liveEditSession, useLiveField } from "../editor-kit/liveField";
import "../site/settings-kit.css";
import { FoldCard } from "../site/CardHelp";
import { useMoreBelow } from "../site/useMoreBelow";
import { OptionsBox } from "../site/OptionsBox";
import { VisibilitySwitch } from "../site/VisibilitySwitch";
import { LabelHit, PupilSpaceHint, QuickTip } from "../site/LabelTargets";
import { useCoarsePointer, useQuickTip, useTargetReach } from "../site/labelTargetHooks";
import { commonVisibility, visibilityStep, type Visibility } from "../editor-kit/visibility";
import { StartFromStrip } from "../examples/StartFromStrip";
import "./early-number-editor.css";
import { ChevronDown, ChevronRight, Eye, LayoutGrid, SlidersHorizontal } from "lucide-react";

const STORAGE = copyStorageKey("maths-booklet-tools:early-number:v1");
/** A printed text slot on the diagram: an item's label or a part-whole circle. */
type Address = { itemId: string; slot: Slot };
const LETTERS = "ABCDEFGH";
const CELL_WORDS: Record<CellCode, string> = { ".": "empty", a: "first colour counter", b: "second colour counter", "?": "pupil space counter" };
/** The Start from strip's pictures (campaign change 3); a first visit opens on the default ten frame. */
const START_FROM = ["early-number-how-many", "early-number-part-whole", "early-number-bond-to-ten", "early-number-plain-number-track", "early-number-missing-numbers"];
const SQUARE_NEXT: Record<SquareState, SquareState> = { show: "blank", blank: "hidden", hidden: "show" };
const SQUARE_WORDS: Record<SquareState, string> = { show: "shown", blank: "blank", hidden: "hidden answer" };
const PART_NEXT: Record<CardPart, CardPart> = { show: "blank", blank: "hidden", hidden: "show", omit: "show" };
// One wording for what pupils see in every tool (NUM-24): Show, Pupil space, Leave out. A blank is a pupil space with no answer.
const PART_WORDS: Record<CardPart, string> = { show: "Show", blank: "Pupil space, no answer", hidden: "Pupil space", omit: "Leave out" };
const ADD: { type: ItemType; name: string }[] = [
  { type: "frame", name: "Ten frame" },
  { type: "objects", name: "Counters or objects" },
  { type: "part-whole", name: "Part-whole model" },
  { type: "track", name: "Number track" },
  { type: "card", name: "Number card" },
  { type: "scene", name: "Position scene" },
];
const PLACE_NAMES: Record<Scene["place"], string> = { box: "Box", table: "Table", chair: "Chair", shelf: "Shelf" };
const cap = (t: string) => t.replace(/^./, (c) => c.toUpperCase());
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, k) => a + k);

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
        return { e: fresh(), recovery: raw, message: "Saved early number data needs recovery. Download the original before starting afresh." };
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
    id: id ?? `en-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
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

/** What an item is, in words: "ten frame", "8 stars", "number card 12". */
function kindWords(i: Item) {
  if (i.type === "frame") return i.size === 20 ? "double ten frame" : i.size === 10 ? "ten frame" : "five frame";
  if (i.type === "objects") return `${i.count} ${OBJECT_WORDS[i.object][i.count === 1 ? 0 : 1]}`;
  if (i.type === "card") return `number card ${i.number}`;
  if (i.type === "track") return `number track ${i.start} to ${i.end}`;
  if (i.type === "scene") return `${OBJECT_NAMES[i.object]} and ${i.place}`;
  return ITEM_NAMES[i.type];
}
const count = (cells: string, c: CellCode) => [...cells].filter((x) => x === c).length;

export default function EarlyNumberPage({ active = true }: { active?: boolean }) {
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
    [selected, setSelected] = useState<Address | null>(null),
    [boxAnchor, setBoxAnchor] = useState<HTMLElement | null>(null),
    // The Items card shows one item's settings at a time: null is the last item, "" none (R7).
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
  const answerSvg = renderSvg(forView(e, "answer", true));
  const issue = [...g.issues, workedIssue(answerSvg, e)].filter(Boolean).join(" ");
  const notes = warnings(e);
  const stackRef = useMoreBelow<HTMLElement>();
  const quick = useQuickTip(),
    tip = quick.tip;
  const coarse = useCoarsePointer();
  const labelHits = g.hits.filter((h) => h.part === "label" || h.part === "whole" || h.part.startsWith("part"));
  const reach = useTargetReach(labelHits, (96 / 25.4) * fitted.scale, coarse);
  const spaceCount = values(d).filter((v) => v.show === "hidden").length;
  const tally = countPupilSpaces(values(d), (v) => v.show === "hidden", (v) => !!v.text.trim());
  const answerCount = d.items.reduce((a, i) => a + hiddenCount(i), 0);
  const valueAt = (a: Address): Value | undefined => {
    const i = d.items.find((x) => x.id === a.itemId);
    try {
      return i ? slotValue(i, a.slot) : undefined;
    } catch {
      return undefined;
    }
  };
  const selectedValue = selected ? valueAt(selected) : undefined;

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
  /** "item B (ten frame)": letters follow the order on the page. */
  const itemTitle = (itemId: string) => {
    const k = d.items.findIndex((i) => i.id === itemId);
    return k < 0 ? "" : `item ${LETTERS[k]} (${kindWords(d.items[k])})`;
  };
  const slotName = (a: Address) => {
    if (a.slot === "label") return `label of ${itemTitle(a.itemId)}`;
    if (a.slot === "whole") return `whole of ${itemTitle(a.itemId)}`;
    return `part ${Number(a.slot.slice(4)) + 1} of ${itemTitle(a.itemId)}`;
  };
  function choose(a: Address, anchor: HTMLElement) {
    setSelected(a);
    setBoxAnchor(anchor);
    setExpanded(a.itemId);
  }
  /** What a value showed before this visit to its field typed anything, so a pupil space retyped stays one. */
  const visitShow = useRef<Visibility | null>(null);
  /** What pupils see of one label or circle: one undo step. A blank is already a space for pupils. */
  function setVisibility(a: Address, v: Visibility) {
    const l = valueAt(a);
    if (blocked || !l || l.show === v) return;
    if (v === "hidden" && !l.text) return setMessage("This is a blank with no answer: pupils already see a space. Type the answer first.");
    if (v === "omit" && a.slot !== "label") return setMessage("A part-whole circle is always drawn. Leave it empty for a blank.");
    commit(() => setValue(e, a.itemId, a.slot, { show: v }), visibilityStep(v, l.text || "blank"));
  }
  /** Every label, or every circle, at once: one undo step. Blanks stay blank. */
  function setGroup(circles: boolean, v: Visibility) {
    commit(() => {
      const n = structuredClone(e);
      for (const i of n.document.items) {
        const group = circles ? (i.type === "part-whole" ? [i.whole, ...i.parts] : []) : [i.label];
        for (const l of group) l.show = v === "hidden" && !l.text ? l.show : v;
      }
      return n;
    }, `${visibilityStep(v, circles ? "all circles" : "all labels")}`);
  }
  function clearSpaces() {
    commit(() => {
      const n = structuredClone(e);
      for (const v of values(n.document)) if (v.show === "hidden") v.show = "show";
      return n;
    }, "clear pupil spaces");
  }
  const change = (itemId: string, update: (i: Item) => void, label: string) => commit(() => updateItem(e, itemId, update), label);
  // The box closes when its value goes (a removed item, a new diagram, or Reset).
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
        setMessage("Saved early number data changed in another tab. Download its data before replacing it.");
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
        const incoming = parseEarlyNumberLink(location.href);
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
  const labelGroups = [
    { circles: false, name: "Labels", shows: d.items.map((i) => i.label.show) },
    { circles: true, name: "Part-whole circles", shows: d.items.flatMap((i) => (i.type === "part-whole" ? [i.whole, ...i.parts].map((v) => v.show) : [])) },
  ].filter((x) => x.shows.length);

  /** Settings for one item, in the inspector and in an object's options box. */
  function itemSettings(item: Item, k: number) {
    const L = LETTERS[k];
    if (item.type === "frame") {
      const a = count(item.cells, "a"),
        b = count(item.cells, "b"),
        h = count(item.cells, "?");
      const fill = (na: number, nb: number, nh: number, step: string) => commit(() => fillFrame(e, item.id, na, nb, nh), step);
      return (
        <>
          <div className="pt-fields">
            <label>
              Frame
              <select aria-label={`Item ${L}: frame`} value={item.size} disabled={blocked} onChange={(ev) => commit(() => resizeFrame(e, item.id, Number(ev.target.value) as Frame["size"]), "change frame")}>
                <option value={5}>Five frame</option>
                <option value={10}>Ten frame</option>
                <option value={20}>Double ten frame</option>
              </select>
            </label>
            <label>
              First colour
              <select aria-label={`Item ${L}: first colour counters`} value={a} disabled={blocked} onChange={(ev) => fill(Number(ev.target.value), b, h, "change counters")}>
                {range(0, item.size - b - h).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Second colour
              <select aria-label={`Item ${L}: second colour counters`} value={b} disabled={blocked} onChange={(ev) => fill(a, Number(ev.target.value), h, "change counters")}>
                {range(0, item.size - a - h).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Pupil spaces
              <select aria-label={`Item ${L}: pupil space counters`} value={h} disabled={blocked} onChange={(ev) => fill(a, b, Number(ev.target.value), "change hidden counters")}>
                {range(0, item.size - a - b).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="pt-note">Counts fill in reading order. Click a cell on the frame to change just that cell: empty, first colour, second colour, pupil space (a counter on the answers copy).</p>
        </>
      );
    }
    if (item.type === "objects") {
      const set = (update: (i: Objects) => void, step: string) => change(item.id, (i) => update(i as Objects), step);
      return (
        <>
          <div className="pt-fields">
            <label>
              Object
              <select aria-label={`Item ${L}: object`} value={item.object} disabled={blocked} onChange={(ev) => set((i) => void (i.object = ev.target.value as ObjectName), "change object")}>
                {OBJECTS.map((o) => (
                  <option key={o} value={o}>
                    {OBJECT_WORDS[o][1].replace(/^./, (c) => c.toUpperCase())}
                  </option>
                ))}
              </select>
            </label>
            <label>
              How many
              <select
                aria-label={`Item ${L}: how many`}
                value={item.count}
                disabled={blocked}
                onChange={(ev) =>
                  set((i) => {
                    i.count = Number(ev.target.value);
                    i.second = Math.min(i.second, i.count);
                    i.ring = Math.min(i.ring, i.count);
                  }, "change how many")
                }
              >
                {range(item.answer ? 0 : 1, MAX_OBJECTS - item.answer).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Second colour
              <select aria-label={`Item ${L}: second colour`} value={item.second} disabled={blocked} onChange={(ev) => set((i) => void (i.second = Number(ev.target.value)), "change colours")}>
                {range(0, item.count).map((n) => (
                  <option key={n} value={n}>
                    {n === 0 ? "None" : `Last ${n}`}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Pupil spaces
              <select aria-label={`Item ${L}: pupil space objects`} value={item.answer} disabled={blocked} onChange={(ev) => set((i) => void (i.answer = Number(ev.target.value)), "change hidden objects")}>
                {range(item.count ? 0 : 1, MAX_OBJECTS - item.count).map((n) => (
                  <option key={n} value={n}>
                    {n === 0 ? "None" : `${n} to draw`}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Arrange
              <select
                aria-label={`Item ${L}: arrange`}
                value={item.arrange}
                disabled={blocked}
                onChange={(ev) =>
                  set((i) => {
                    i.arrange = ev.target.value as Objects["arrange"];
                    if (i.arrange === "scatter") {
                      i.ring = 0;
                      i.box = true;
                    }
                    if (i.arrange === "fives" && i.ring > 10 && i.ring % 10) i.ring = 0;
                  }, "change arrangement")
                }
              >
                <option value="row">In a row</option>
                <option value="fives">Rows of ten, in fives</option>
                <option value="scatter">Scattered</option>
              </select>
            </label>
            {item.arrange !== "scatter" && (
              <label>
                Ring round
                <select aria-label={`Item ${L}: ring round`} value={item.ring} disabled={blocked} onChange={(ev) => set((i) => void (i.ring = Number(ev.target.value)), "change ring")}>
                  {range(0, item.count)
                    .filter((n) => item.arrange === "row" || n <= 10 || n % 10 === 0)
                    .map((n) => (
                      <option key={n} value={n}>
                        {n === 0 ? "No ring" : `First ${n}`}
                      </option>
                    ))}
                </select>
              </label>
            )}
          </div>
          <div className="pt-row">
            {item.arrange !== "scatter" && (
              <label className="pt-hide">
                <input type="checkbox" disabled={blocked} checked={item.box} onChange={(ev) => set((i) => void (i.box = ev.target.checked), ev.target.checked ? "add box" : "remove box")} />
                Box round them
              </label>
            )}
            {item.arrange === "scatter" && (
              <button type="button" disabled={blocked} onClick={() => set((i) => void (i.seed = (i.seed % 9999) + 1), "scatter again")}>
                Scatter again
              </button>
            )}
          </div>
        </>
      );
    }
    if (item.type === "part-whole") {
      const circle = (slot: Slot, name: string) => {
        const v = slotValue(item, slot);
        return (
          <label key={slot}>
            {name}
            <DraftField
              key={`${item.id}-${slot}`}
              onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
              label={`Item ${L}: ${name.toLowerCase()}`}
              value={v.text}
              maxLength={MAX_CIRCLE_TEXT}
              disabled={blocked}
              onFocus={() => (visitShow.current = null)}
              onCommit={(t) => {
                const was = (visitShow.current ??= v.show);
                return commit(() => setValue(e, item.id, slot, { text: t, show: t.trim() && was === "hidden" ? "hidden" : undefined }), `change ${name.toLowerCase()}`);
              }}
            />
          </label>
        );
      };
      return (
        <>
          <div className="pt-fields">
            {circle("whole", "Whole")}
            {item.parts.map((_, p) => circle(`part${p}` as Slot, `Part ${p + 1}`))}
            <label>
              Parts
              <select
                aria-label={`Item ${L}: parts`}
                value={item.parts.length}
                disabled={blocked}
                onChange={(ev) =>
                  change(
                    item.id,
                    (i) => {
                      if (i.type !== "part-whole") return;
                      i.parts = Number(ev.target.value) === 3 ? [...i.parts, { text: "", show: "show" }] : i.parts.slice(0, 2);
                    },
                    "change parts",
                  )
                }
              >
                <option value={2}>Two</option>
                <option value={3}>Three</option>
              </select>
            </label>
          </div>
          <p className="pt-note">Click a circle to type its number; double-click it for a pupil space. An empty circle is a pupil space with no answer.</p>
        </>
      );
    }
    if (item.type === "track") {
      const shown = item.blank.length + item.hidden.length;
      return (
        <>
          <div className="pt-fields">
            <label>
              From
              <select aria-label={`Item ${L}: from`} value={item.start} disabled={blocked} onChange={(ev) => commit(() => setTrackRange(e, item.id, Number(ev.target.value), item.end), "change track")}>
                {range(0, item.end - 1).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              To
              <select aria-label={`Item ${L}: to`} value={item.end} disabled={blocked} onChange={(ev) => commit(() => setTrackRange(e, item.id, item.start, Number(ev.target.value)), "change track")}>
                {range(item.start + 1, MAX_TRACK).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Squares on a line
              <select aria-label={`Item ${L}: squares on a line`} value={item.perLine} disabled={blocked} onChange={(ev) => change(item.id, (i) => void ((i as typeof item).perLine = Number(ev.target.value)), "change line length")}>
                {range(5, 15).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="pt-fields">
            <label>
              Ring numbers
              <DraftField
                key={`${item.id}-ringed`}
                label={`Item ${L}: ringed numbers`}
                value={(item.ringed ?? []).join(", ")}
                maxLength={60}
                disabled={blocked}
                onCommit={(text) => {
                  const parts = text.split(/[\s,]+/).filter(Boolean);
                  if (parts.some((p) => !/^\d+$/.test(p)))
                    return commit(() => {
                      throw Error("Type the numbers to ring as whole numbers, such as 6 or 6, 7.");
                    });
                  return change(item.id, (i) => void ((i as typeof item).ringed = parts.map(Number)), "ring numbers");
                }}
              />
            </label>
          </div>
          <p className="pt-note">Click a square to change it: Show, Pupil space (no answer), Pupil space (answer saved).</p>
          {shown > 0 && (
            <div className="pt-row">
              <button
                type="button"
                disabled={blocked}
                onClick={() =>
                  change(
                    item.id,
                    (i) => {
                      if (i.type !== "track") return;
                      i.blank = [];
                      i.hidden = [];
                    },
                    "show every number",
                  )
                }
              >
                Show every number
              </button>
            </div>
          )}
        </>
      );
    }
    if (item.type === "scene") {
      const set = (update: (i: Scene) => void, step: string) => change(item.id, (i) => update(i as Scene), step);
      const word = POSITION_WORDS[item.position];
      const isAnswer = item.label.text === word && item.label.show === "hidden";
      return (
        <>
          <div className="pt-fields">
            <label>
              Object
              <select aria-label={`Item ${L}: scene object`} value={item.object} disabled={blocked} onChange={(ev) => set((i) => void (i.object = ev.target.value as Scene["object"]), "change object")}>
                {SCENE_OBJECTS.map((o) => (
                  <option key={o} value={o}>
                    {cap(OBJECT_NAMES[o])}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Place
              <select aria-label={`Item ${L}: place`} value={item.place} disabled={blocked} onChange={(ev) => set((i) => void (i.place = ev.target.value as Scene["place"]), "change place")}>
                {PLACES.map((p) => (
                  <option key={p} value={p} disabled={!PLACE_POSITIONS[p].includes(item.position)}>
                    {PLACE_NAMES[p]}
                    {PLACE_POSITIONS[p].includes(item.position) ? "" : ` (not for ${POSITION_WORDS[item.position]})`}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Position
              <select
                aria-label={`Item ${L}: position`}
                value={item.position}
                disabled={blocked}
                onChange={(ev) =>
                  set((i) => {
                    i.position = ev.target.value as Scene["position"];
                    // A second object belongs to between and next to only; it goes with the position that used it.
                    if (!SECOND_POSITIONS.includes(i.position)) delete i.second;
                  }, "change position")
                }
              >
                {POSITIONS.filter((p) => PLACE_POSITIONS[item.place].includes(p)).map((p) => (
                  <option key={p} value={p}>
                    {cap(POSITION_WORDS[p])}
                  </option>
                ))}
              </select>
            </label>
            {SECOND_POSITIONS.includes(item.position) && (
              <label>
                {item.position === "between" ? "Other side" : "Next to"}
                <select
                  aria-label={`Item ${L}: second object`}
                  value={item.second ?? ""}
                  disabled={blocked}
                  onChange={(ev) =>
                    set((i) => {
                      if (ev.target.value) i.second = ev.target.value as Scene["object"];
                      else delete i.second;
                    }, "change second object")
                  }
                >
                  <option value="">{item.position === "between" ? `Another ${item.place}` : `The ${item.place}`}</option>
                  {SCENE_OBJECTS.map((o) => (
                    <option key={o} value={o}>
                      {cap(OBJECT_NAMES[o])}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <p className="pt-note">The label is the position word. Changing the picture never changes it.</p>
          {!isAnswer && (
            <div className="pt-row">
              <button type="button" disabled={blocked} onClick={() => commit(() => setValue(e, item.id, "label", { text: word, show: "hidden" }), `hide ${word} as the answer`)}>
                Hide “{word}” as the answer
              </button>
            </div>
          )}
        </>
      );
    }
    const part = (p: "digit" | "word") => (
      <label key={p}>
        {p === "digit" ? "Digits" : "Word"}
        <select
          aria-label={`Item ${L}: ${p === "digit" ? "digits" : "word"}`}
          value={item[p]}
          disabled={blocked}
          onChange={(ev) => change(item.id, (i) => void ((i as typeof item)[p] = ev.target.value as CardPart), `change ${p}`)}
        >
          {(Object.keys(PART_WORDS) as CardPart[]).map((s) => (
            <option key={s} value={s}>
              {PART_WORDS[s]}
            </option>
          ))}
        </select>
      </label>
    );
    return (
      <div className="pt-fields">
        <label>
          Number
          <select aria-label={`Item ${L}: number`} value={item.number} disabled={blocked} onChange={(ev) => change(item.id, (i) => void ((i as typeof item).number = Number(ev.target.value)), "change number")}>
            {range(0, MAX_CARD).map((n) => (
              <option key={n} value={n}>
                {n} ({cardWord(n)})
              </option>
            ))}
          </select>
        </label>
        {part("digit")}
        {part("word")}
      </div>
    );
  }
  const optionsItem = selected ? d.items.find((i) => i.id === selected.itemId) : undefined;

  return (
    <FieldErrors.Provider value={fieldErrorContext}>
      <div className="app-shell booklet-editor pt-editor early-number-editor">
        <main className="main-content" id={active ? "main-content" : undefined} tabIndex={-1}>
          <PageHeading title="Early number" description="Draw ten frames, counters and objects to 20, part-whole models, number tracks, number cards and position scenes, with counters, numbers and words left blank or hidden for pupils.">
            <ResourceSaveStatus text={saveState} />
          </PageHeading>
          <section className="workspace">
            <Panel className="editor-card">
              <EditorToolbar
                examples={
                  <ExampleGallery
                    examples={earlyNumberGallery}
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
                menuId="early-number-downloads"
                menuOpen={menu}
                onMenuChange={setMenu}
              />
              <EditorDownloadMenu
                wordHelp
                id="early-number-downloads"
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
                  link: { action: () => navigator.clipboard.writeText(earlyNumberLink(e, location.href)), disabled: blocked, success: "Editable link copied." },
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
                tool="early-number"
                examples={earlyNumberGallery}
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
                  <div className="pt-resource" data-testid="early-number-resource" style={{ width: ((g.width * 96) / 25.4) * fitted.scale, height: ((g.height * 96) / 25.4) * fitted.scale }}>
                    <div className="pt-art" dangerouslySetInnerHTML={{ __html: previewArt(renderSvg(displayed), e, view === "answer") }} />
                    {g.hits.map((h) => {
                      const item = d.items.find((i) => i.id === h.itemId);
                      if (!item) return null;
                      const style = { left: px(h.x, g.width), top: px(h.y, g.height), width: px(h.width, g.width), height: px(h.height, g.height) };
                      const L = LETTERS[d.items.indexOf(item)];
                      if (h.part === "cell" && item.type === "frame") {
                        const c = item.cells[h.index!] as CellCode;
                        return (
                          <button
                            key={`${item.id}-cell-${h.index}`}
                            type="button"
                            className="en-hit en-cell-hit"
                            aria-label={`${L} cell ${h.index! + 1}: ${CELL_WORDS[c]}. Change to ${CELL_WORDS[nextCell(c)]}`}
                            disabled={blocked}
                            style={style}
                            onClick={() => commit(() => setCell(e, item.id, h.index!, nextCell(c)), `cell ${h.index! + 1} ${CELL_WORDS[nextCell(c)]}`)}
                          />
                        );
                      }
                      if (h.part === "square" && item.type === "track") {
                        const s = squareState(item, h.index!);
                        return (
                          <button
                            key={`${item.id}-square-${h.index}`}
                            type="button"
                            className="en-hit"
                            aria-label={`${L} square ${h.index}: ${SQUARE_WORDS[s]}. Change to ${SQUARE_WORDS[SQUARE_NEXT[s]]}`}
                            disabled={blocked}
                            style={style}
                            onClick={() => commit(() => setSquare(e, item.id, h.index!, SQUARE_NEXT[s]), `${h.index} ${SQUARE_WORDS[SQUARE_NEXT[s]]}`)}
                          />
                        );
                      }
                      if ((h.part === "digit" || h.part === "word") && item.type === "card") {
                        const p = h.part,
                          s = item[p],
                          next = PART_NEXT[s];
                        return (
                          <button
                            key={`${item.id}-${p}`}
                            type="button"
                            className="en-hit"
                            aria-label={`${L} ${p === "digit" ? "digits" : "word"}: ${PART_WORDS[s].toLowerCase()}. Change to ${PART_WORDS[next].toLowerCase()}`}
                            disabled={blocked}
                            style={style}
                            onClick={() => change(item.id, (i) => void ((i as typeof item)[p] = next), `${p} ${PART_WORDS[next].toLowerCase()}`)}
                          />
                        );
                      }
                      if (h.part === "item" && (item.type === "objects" || item.type === "scene"))
                        return (
                          <button
                            key={`${item.id}-item`}
                            type="button"
                            className="en-hit en-item-hit"
                            aria-label={`Edit ${itemTitle(item.id)}`}
                            aria-pressed={selected?.itemId === item.id && boxAnchor !== null}
                            disabled={blocked}
                            style={style}
                            onClick={(ev) => choose({ itemId: item.id, slot: "label" }, ev.currentTarget)}
                          />
                        );
                      return null;
                    })}
                    {labelHits.map((h, k) => {
                      const a: Address = { itemId: h.itemId, slot: h.part as Slot },
                        v = valueAt(a),
                        key = `${h.itemId}:${h.part}`;
                      if (!v) return null;
                      return (
                        <LabelHit
                          key={key}
                          what={`the ${slotName(a)}`}
                          state={v.show}
                          text={v.text}
                          selected={selected !== null && selected.itemId === a.itemId && selected.slot === a.slot}
                          boxOpen={boxAnchor !== null}
                          pupilView={view === "pupil"}
                          tipId="early-number-quick-tip"
                          tipShown={tip?.key === key}
                          tipHandlers={quick.bind(key, v.show)}
                          disabled={blocked}
                          coarse={coarse}
                          reach={reach[k]}
                          ghostFontPx={((FONT * 96) / 25.4) * fitted.scale}
                          style={{ left: px(h.x, g.width), top: px(h.y, g.height), width: px(h.width, g.width), height: px(h.height, g.height) }}
                          onOpen={(anchor) => choose(a, anchor)}
                          onVisibility={(nv) => setVisibility(a, nv)}
                        />
                      );
                    })}
                    <QuickTip id="early-number-quick-tip" tip={tip && !boxAnchor ? tip : null} />
                  </div>
                  {boxAnchor && selected && selectedValue && optionsItem && (
                    <OptionsBox
                      anchor={boxAnchor}
                      anchorKey={`${selected.itemId}:${selected.slot}`}
                      focusField={!coarse}
                      title={`${slotName(selected).replace(/^./, (c) => c.toUpperCase())}`}
                      onClose={() => setBoxAnchor(null)}
                    >
                      <VisibilitySwitch name="What pupils see" caption="What pupils see" value={selectedValue.show} disabled={blocked} onChange={(v) => setVisibility(selected, v)} />
                      <div className="pt-fields">
                        <label>
                          {selected.slot === "label" ? "Label" : "Number"}
                          <DraftField
                            key={`${selected.itemId}-${selected.slot}-box`}
                            onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
                            label={`Text of the ${slotName(selected)}`}
                            value={selectedValue.text}
                            maxLength={selected.slot === "label" ? MAX_TEXT : MAX_CIRCLE_TEXT}
                            disabled={blocked}
                            onFocus={() => (visitShow.current = null)}
                            onCommit={(t) => {
                              const was = (visitShow.current ??= selectedValue.show);
                              return commit(() => setValue(e, selected.itemId, selected.slot, { text: t, show: t.trim() && was === "hidden" ? "hidden" : undefined }), "change text");
                            }}
                          />
                        </label>
                      </div>
                      {!selectedValue.text && selectedValue.show === "show" && <p className="pt-note">A blank with no answer: pupils already see a space.</p>}
                      {(optionsItem.type === "objects" || optionsItem.type === "scene") && selected.slot === "label" && itemSettings(optionsItem, d.items.indexOf(optionsItem))}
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
                hint={<EditorHint tool="early-number">Click a cell, square or card to change it. Click a circle or label to type in it; double-click for a pupil space.</EditorHint>}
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
            <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Early number settings">
              <ReturnToDiagram />
              <FoldCard
                tool="early-number"
                title="What pupils see"
                icon={Eye}
                defaultOpen
                summary={answerCount === 0 ? "Everything shows" : `${answerCount} pupil space${answerCount === 1 ? "" : "s"}`}
                help={
                  <p className="pt-note">
                    Show: pupils see it. Pupil space: a space for pupils; the answers copy shows it in red. An empty label or circle is a pupil space with no answer, on both copies. Leave
                    out: nothing prints, not even a space. Nothing is ever counted or filled in for you.
                  </p>
                }
              >
                {labelGroups.map((group) => {
                  const common = commonVisibility(group.shows);
                  return common ? <VisibilitySwitch key={group.name} name={group.name} caption={group.name} value={common} disabled={blocked} onChange={(v) => setGroup(group.circles, v)} /> : null;
                })}
                <PupilSpaceHint count={spaceCount} disabled={blocked} onClear={clearSpaces}>
                  Double-click a label or circle for a pupil space.
                </PupilSpaceHint>
              </FoldCard>
              <FoldCard tool="early-number" title="Items" icon={LayoutGrid} defaultOpen summary={`${d.items.length} item${d.items.length === 1 ? "" : "s"}`}>
                {d.items.map((item, k) => {
                  const open = expanded === null ? k === d.items.length - 1 : expanded === item.id;
                  const Chevron = open ? ChevronDown : ChevronRight;
                  return (
                  <fieldset key={item.id} className="md-kit-group en-item" data-testid={`early-number-item-${k}`}>
                    <legend>
                      <button type="button" className="en-item-toggle" aria-expanded={open} onClick={() => setExpanded(open ? "" : item.id)}>
                        <Chevron size={14} aria-hidden="true" />
                        {LETTERS[k]}: {kindWords(item)}
                      </button>
                    </legend>
                    {open && (
                    <>
                    {itemSettings(item, k)}
                    <div className="pt-fields">
                      <label>
                        Label
                        <DraftField
                          key={`${item.id}-label`}
                          onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
                          label={`Item ${LETTERS[k]}: label`}
                          value={item.label.text}
                          maxLength={MAX_TEXT}
                          disabled={blocked}
                          onFocus={() => (visitShow.current = null)}
                          onCommit={(t) => {
                            const was = (visitShow.current ??= item.label.show);
                            return commit(() => setValue(e, item.id, "label", { text: t, show: !t.trim() ? undefined : was === "hidden" ? "hidden" : was === "omit" ? "show" : undefined }), "change label");
                          }}
                        />
                      </label>
                    </div>
                    <VisibilitySwitch
                      name={`Item ${LETTERS[k]}: what pupils see of the label`}
                      caption="What pupils see"
                      value={item.label.show}
                      disabled={blocked}
                      onChange={(v) => setVisibility({ itemId: item.id, slot: "label" }, v)}
                    />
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
                <div className="pt-row" role="group" aria-label="Add an item">
                  {ADD.map((x) => (
                    <button key={x.type} type="button" disabled={blocked || d.items.length >= MAX_ITEMS} onClick={() => commit(() => addItem(e, newItem(x.type, "n1")), `add ${x.name.toLowerCase()}`) && setExpanded(null)}>
                      Add {x.name.toLowerCase()}
                    </button>
                  ))}
                </div>
              </FoldCard>
              <FoldCard
                tool="early-number"
                title="More options"
                icon={SlidersHorizontal}
                summary={d.print === "colour" ? "Colour" : "Black and white"}
                help={
                  <>
                    <p className="pt-note">
                      Up to {MAX_ITEMS} items. Every piece prints at a fixed size: ten frame cells are 15 mm, objects 7.6 mm, track squares 12 mm and cards 36 by 46 mm. Nothing is
                      shrunk to fit.
                    </p>
                    <p className="pt-note">Copy for Word carries the physical size shown under the diagram; preview zoom never changes it. Download PNG (600 ppi) if your browser blocks copying.</p>
                  </>
                }
              >
                <div className="pt-fields">
                  <label>
                    Print
                    <select aria-label="Print" value={d.print} disabled={blocked} onChange={(ev) => commit(() => setDocument(e, { print: ev.target.value as typeof d.print }), "change print")}>
                      <option value="grey">Black and white</option>
                      <option value="colour">Colour (colour booklets and the board)</option>
                    </select>
                  </label>
                  <label>
                    Items per row
                    <select
                      aria-label="Items per row"
                      value={d.perRow ?? 0}
                      disabled={blocked}
                      onChange={(ev) => commit(() => setDocument(e, { perRow: Number(ev.target.value) || undefined }), "change items per row")}
                    >
                      <option value={0}>Fill the page width</option>
                      {[1, 2, 3, 4, 5, 6].map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Rows
                    <select
                      aria-label="Rows"
                      value={d.align ?? "centre"}
                      disabled={blocked}
                      onChange={(ev) => commit(() => setDocument(e, { align: ev.target.value === "left" ? "left" : undefined }), "change rows")}
                    >
                      <option value="centre">Centred</option>
                      <option value="left">Start together (to compare)</option>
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
                  Letters A, B, C under each item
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
                  downloadBlob(new Blob([recovery], { type: "application/json" }), downloadName("early-number", "json", { recovery: true }));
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
