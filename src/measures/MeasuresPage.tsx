import { EditorHint } from "../site/EditorHint";
import { downloadName } from "../export/filenames";
import { useTitleNote } from "../site/TitleNote";
import { useWorkedNotes } from "../site/WorkedNotes";
import { WORKED_STEP, withWorkedNotes } from "../site/workedNotesData";
import { answerSize, previewArt, workedIssue } from "../export/worked";
import { workedOf } from "../../packages/envelope-core/src/worked";
import { TITLE_NOTE_STEP, withAbout } from "../site/titleNoteData";
import { aboutOf } from "../../packages/envelope-core/src/about";
import { createContext, useContext, useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useResourceFit } from "../site/useResourceFit";
import { ExampleGallery, ReturnToDiagram } from "../examples/ExampleGallery";
import { measuresGallery } from "../examples/galleryCatalogue";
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
  canonical,
  create,
  CUBE_MM,
  DIAL_MM,
  drawnValue,
  FONT,
  forView,
  layout,
  LOADS,
  MAX_TEXT,
  MINORS,
  newPicture,
  nextRing,
  OBJECT_NAMES,
  OBJECTS,
  parseFile,
  PICTURE_NAMES,
  PICTURES,
  readingOf,
  renderSvg,
  ringState,
  RULER_CM,
  setPicture,
  setReading,
  setRing,
  unitOf,
  UNITS,
  updatePicture,
  validate,
  warnings,
  type Balance,
  type Compare,
  type Dial,
  type Envelope,
  type ObjectKind,
  type Picture,
  type PictureType,
  type Ruler as RulerPicture,
} from "../../packages/measure-core/src";
import { LINK_PREFIX, measuresLink, parseMeasuresLink } from "./links";
import { copyWord, downloadEditable, downloadImage, printPng, downloadBoth } from "./export";
import { handleUndoKeys, useDocumentHistory, redoLabel as redoStepName, undoLabel as undoStepName, stepName, exampleStep } from "../editor-kit";
import "../site/settings-kit.css";
import "./measures.css";
import { FoldCard } from "../site/CardHelp";
import { useMoreBelow } from "../site/useMoreBelow";
import { OptionsBox } from "../site/OptionsBox";
import { VisibilitySwitch } from "../site/VisibilitySwitch";
import { LabelHit, QuickTip } from "../site/LabelTargets";
import { useCoarsePointer, useQuickTip, useTargetReach } from "../site/labelTargetHooks";
import { visibilityStep, type Visibility } from "../editor-kit/visibility";
import { useLiveField } from "../editor-kit/liveField";
import { StartFromStrip } from "../examples/StartFromStrip";
import { Eye, Ruler, Scale, SlidersHorizontal } from "lucide-react";
const STORAGE = copyStorageKey("maths-booklet-tools:measures:v1");
const LETTERS = "ABC";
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
        return { e: fresh(), recovery: raw, message: "Saved measures data needs recovery. Download the original before starting afresh." };
      }
    }
  } catch {
    return { e: fresh(), recovery: null, message: "Device storage is unavailable. Save an editable file to keep your work." };
  }
  return { e: fresh(), recovery: null, message: "" };
}

/** The reason the last refused change gave, for a live field to show beside itself. */
const FieldErrors = createContext<{ lastError: () => string }>({ lastError: () => "" });
/**
 * A text setting that applies as it is typed (campaign change 2): one undo step per visit, Escape puts back exactly
 * what was there, and text that cannot be used stays with its reason beside it while the drawing keeps its last
 * good version. `onVisitStart` reads what the diagram held when the visit began.
 */
function DraftField({
  label,
  value,
  onCommit,
  disabled,
  maxLength,
  inputMode,
  onHistory,
  onVisitStart,
}: {
  label: string;
  value: string;
  onCommit: (value: string) => boolean;
  disabled?: boolean;
  maxLength: number;
  inputMode?: "decimal" | "text";
  onHistory?: (event: ReactKeyboardEvent<HTMLInputElement>) => boolean;
  onVisitStart?: () => void;
}) {
  const errors = useContext(FieldErrors);
  const field = useLiveField({
    id: useId(),
    value,
    onVisitStart,
    apply: (text) => {
      if (!onCommit(text)) throw Error(errors.lastError() || `${label} cannot take that text.`);
    },
  });
  const { onKeyDown, ...inputProps } = field.inputProps;
  return (
    <>
      <input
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
        <span id={field.errorId} className="measures-error" role="alert">
          {field.message}
        </span>
      )}
    </>
  );
}

/** A select of numbers that commits one undo step. */
function NumberSelect({ label, value, options, disabled, onChange, format = String }: { label: string; value: number; options: number[]; disabled: boolean; onChange: (v: number) => void; format?: (v: number) => string }) {
  return (
    <label>
      {label}
      <select aria-label={label} value={value} disabled={disabled} onChange={(ev) => onChange(Number(ev.target.value))}>
        {options.map((v) => (
          <option key={v} value={v}>
            {format(v)}
          </option>
        ))}
      </select>
    </label>
  );
}
const halfSteps = (a: number, b: number) => range(a * 2, b * 2).map((v) => v / 2);
/** The "Start from" strip (campaign change 3): the plain pictures first, one press each, Undo puts the teacher's back. */
const START_FROM = ["measures-plain-plain-ruler", "measures-plain-plain-dial", "measures-plain-plain-compare", "measures-plain-plain-balance", "measures-ruler-not-at-zero", "measures-kitchen-scale-kg"];
/** The reading's own words in What pupils see (GEO-26). */
const READING_HELP = { show: "Prints the reading on both copies. With nothing typed it is a blank: a dotted line for pupils, and the answers copy matches.", hidden: "A dotted line for pupils. The answers copy prints the saved reading in red." };
const RING_WORDS = { none: "not ringed", ringed: "ringed", answer: "ringed on the answers copy only" } as const;

export default function MeasuresPage({ active = true }: { active?: boolean }) {
  const [startup] = useState(initial),
    documentHistory = useDocumentHistory<Envelope>(startup.e, { equals: (a, b) => canonical(a) === canonical(b) }),
    history = documentHistory.history;
  const [startedFrom, setStartedFrom] = useState<{ id: string; text: string } | null>(null);
  const [recovery, setRecovery] = useState<string | null>(startup.recovery),
    [protectedCopy, setProtectedCopy] = useState(false),
    [message, setMessage] = useState(startup.message),
    [saveState, setSaveState] = useState("Saved on this device"),
    [zoom, setZoom] = useState(0),
    [view, setView] = useState<"pupil" | "answer">("pupil"),
    [menu, setMenu] = useState<MenuKind | false>(false),
    [busy, setBusy] = useState(false),
    [boxAnchor, setBoxAnchor] = useState<HTMLElement | null>(null),
    [brush, setBrush] = useState<"ringed" | "answer">("answer"),
    [pending, setPending] = useState<{ e: Envelope; title: string; explanation: string } | null>(null);
  const file = useRef<HTMLInputElement>(null),
    expected = useRef<string | null>(null);
  const e = history.present,
    p = e.document.picture,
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
  const readingHits = g.hits.filter((h) => h.slot === "reading");
  const letterHits = g.hits.filter((h) => h.slot === "letter");
  const reach = useTargetReach(readingHits, (96 / 25.4) * fitted.scale, coarse);
  const reading = readingOf(p);
  /**
   * What pupils see of the reading. An empty reading that shows is the tool's default blank: a dotted line for
   * pupils with nothing saved. Like every tool's default blanks it is not counted as a pupil space (APP-HOUSE-STYLE,
   * "Count"); its words say what it prints instead (GEO-26).
   */
  const readingState: Visibility | null = reading ? reading.show : null;
  const blankReading = !!reading && reading.show === "show" && !reading.text.trim();
  const tally = countPupilSpaces(reading ? [reading] : [], (r) => r.show === "hidden", (r) => !!r.text.trim());
  // What the reading showed when its field visit began, so typing never re-reads it from the live drawing.
  const visitShow = useRef<Visibility>("show");
  const lettered = p.type === "compare" || p.type === "balance";
  const hiddenRings = lettered ? p.answer.length : 0;

  const lastError = useRef("");
  const fieldErrorContext = useRef({ lastError: () => lastError.current }).current;
  const shownMessage = message;
  /** Records a change as one undo step. A refused change says why in the foot strip, or only beside its field (`quiet`). */
  function commit(next: Envelope | (() => Envelope), label?: string, quiet = false): boolean {
    if (recovery !== null) return false;
    try {
      const valid = validate(typeof next === "function" ? next() : next);
      documentHistory.commit(valid, label);
      setMessage("");
      return true;
    } catch (err) {
      lastError.current = err instanceof Error ? err.message : String(err);
      if (!quiet) setMessage(lastError.current);
      return false;
    }
  }
  /** Changes one setting of the picture as one undo step. */
  function change<T extends Picture>(label: string, update: (q: T) => void) {
    return commit(() => updatePicture(e, (q) => update(q as T)), label);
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
    setBoxAnchor(null);
    setView("pupil");
  }
  function setVisibility(v: Visibility) {
    if (blocked || !reading || readingState === v) return;
    if (v === "hidden" && !reading.text.trim())
      return setMessage("Nothing is typed, so pupils already see a dotted line and the answers copy matches. Type the reading, or press Use the drawn value as a hidden answer.");
    commit(() => setReading(e, { show: v }), visibilityStep(v, reading.text || "blank reading"));
  }
  /** One click on a letter: no ring, then ringed (or ringed on the answers copy only), then no ring. One undo step. */
  function clickLetter(k: number) {
    if (blocked) return;
    const next = nextRing(ringState(p, k), brush === "answer");
    commit(() => setRing(e, k, next), next === "none" ? `clear the ring on ${LETTERS[k]}` : next === "answer" ? `ring ${LETTERS[k]} on the answers copy` : `ring ${LETTERS[k]}`);
  }
  useEffect(() => {
    if (boxAnchor && (!reading || !boxAnchor.isConnected)) setBoxAnchor(null);
  }, [boxAnchor, reading]);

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
        setMessage("Saved measures data changed in another tab. Download its data before replacing it.");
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
        const incoming = parseMeasuresLink(location.href);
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
  /** The +/− steps beside the reading: half a centimetre on a ruler, one division on a dial. One undo step each. */
  const stepper =
    p.type === "ruler"
      ? {
          name: "The object's length",
          steps: [["Shorter by 0.5 cm", "−", -0.5], ["Longer by 0.5 cm", "+", 0.5]] as const,
          move: (by: number) => change<RulerPicture>(by < 0 ? "shorten the object" : "lengthen the object", (q) => void (q.objectCm = Math.round((q.objectCm + by) * 2) / 2)),
        }
      : p.type === "dial"
        ? {
            name: "The pointer",
            steps: [[`Pointer down one division`, "−", -1], [`Pointer up one division`, "+", 1]] as const,
            move: (by: number) => change<Dial>("move the pointer", (q) => void (q.value = Math.round((q.value + by * (q.major / q.minor)) * 1000) / 1000)),
          }
        : null;

  const titleNote = useTitleNote({ active, about: aboutOf(e), disabled: blocked, onSave: (about) => commit(withAbout(e, about), TITLE_NOTE_STEP) });
  const worked = useWorkedNotes({ active, notes: workedOf(e), size: answerSize(answerSvg), disabled: blocked, onSave: (notes) => commit(withWorkedNotes(e, notes), WORKED_STEP) });

  /** The reading: its text, and the explicit action that writes the drawn value into it. */
  const readingFields = () =>
    reading && (
      <>
        <div className="pt-fields">
          <label>
            Reading ({unitOf(p)})
            <DraftField
              key="reading"
              onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
              label="Reading"
              value={reading.text}
              maxLength={MAX_TEXT}
              disabled={blocked}
              onVisitStart={() => void (visitShow.current = reading.show)}
              onCommit={(v) => commit(() => setReading(e, { text: v, show: visitShow.current === "omit" ? "show" : visitShow.current }), "change reading", true)}
            />
          </label>
        </div>
        <p className="pt-note">Empty is a dotted line for pupils with no answer saved. The tool never measures for them: type the answer, or press the button below.</p>
        <div className="pt-row">
          <button
            type="button"
            disabled={blocked || reading.text === drawnValue(p)}
            onClick={() => commit(() => setReading(e, { text: drawnValue(p) ?? "", show: "hidden" }), "use the drawn value as a hidden answer")}
          >
            Use the drawn value as a hidden answer
          </button>
        </div>
      </>
    );

  const pictureFields = () => {
    if (p.type === "ruler")
      return (
        <div className="pt-fields">
          <label>
            Object
            <select aria-label="Object" value={p.object} disabled={blocked} onChange={(ev) => change<RulerPicture>("change object", (q) => void (q.object = ev.target.value as ObjectKind))}>
              {OBJECTS.map((o) => (
                <option key={o} value={o}>
                  {OBJECT_NAMES[o]}
                </option>
              ))}
            </select>
          </label>
          <NumberSelect label="Object length (cm)" value={p.objectCm} options={halfSteps(0.5, RULER_CM.max)} disabled={blocked} onChange={(v) => change<RulerPicture>("change object length", (q) => void (q.objectCm = v))} />
          {p.ruler && (
            <>
              <NumberSelect label="Starts at (cm)" value={p.startCm} options={halfSteps(0, p.lengthCm - 0.5)} disabled={blocked} onChange={(v) => change<RulerPicture>("change start", (q) => void (q.startCm = v))} />
              <NumberSelect label="Ruler length (cm)" value={p.lengthCm} options={range(RULER_CM.min, RULER_CM.max)} disabled={blocked} onChange={(v) => change<RulerPicture>("change ruler length", (q) => void (q.lengthCm = v))} />
            </>
          )}
          <label className="pt-hide">
            <input type="checkbox" checked={p.ruler} disabled={blocked} onChange={(ev) => change<RulerPicture>(ev.target.checked ? "show the ruler" : "leave the ruler out", (q) => void (q.ruler = ev.target.checked))} />
            Draw the ruler (off: pupils use their own)
          </label>
          {p.ruler && (
            <label className="pt-hide">
              <input type="checkbox" checked={p.mm} disabled={blocked} onChange={(ev) => change<RulerPicture>("change millimetre ticks", (q) => void (q.mm = ev.target.checked))} />
              Millimetre ticks
            </label>
          )}
        </div>
      );
    if (p.type === "compare")
      return (
        <>
          <div className="pt-fields">
            <label>
              Compare
              <select
                aria-label="Compare"
                value={p.style}
                disabled={blocked}
                onChange={(ev) =>
                  change<Compare>("change what is compared", (q) => {
                    q.style = ev.target.value as Compare["style"];
                    if (q.style === "towers") q.items = q.items.map((i) => ({ size: Math.min(10, Math.max(1, Math.round(i.size))), offsetCm: 0 }));
                  })
                }
              >
                <option value="objects">Lengths of objects</option>
                <option value="towers">Towers of cubes</option>
              </select>
            </label>
            {p.style === "objects" ? (
              <label>
                Object
                <select aria-label="Object" value={p.object} disabled={blocked} onChange={(ev) => change<Compare>("change object", (q) => void (q.object = ev.target.value as ObjectKind))}>
                  {OBJECTS.map((o) => (
                    <option key={o} value={o}>
                      {OBJECT_NAMES[o]}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <NumberSelect label="Cube size (mm)" value={p.cubeMm} options={range(CUBE_MM.min, CUBE_MM.max)} disabled={blocked} onChange={(v) => change<Compare>("change cube size", (q) => void (q.cubeMm = v))} />
            )}
          </div>
          {p.items.map((i, k) => (
            <div className="pt-fields" key={k}>
              <NumberSelect
                label={p.style === "objects" ? `${LETTERS[k]}: length (cm)` : `${LETTERS[k]}: cubes`}
                value={i.size}
                options={p.style === "objects" ? halfSteps(0.5, 15) : range(1, 10)}
                disabled={blocked}
                onChange={(v) => change<Compare>(`change ${LETTERS[k]}`, (q) => void (q.items[k].size = v))}
              />
              {p.style === "objects" && (
                <NumberSelect label={`${LETTERS[k]}: starts after (cm)`} value={i.offsetCm} options={halfSteps(0, 5)} disabled={blocked} onChange={(v) => change<Compare>(`move ${LETTERS[k]}`, (q) => void (q.items[k].offsetCm = v))} />
              )}
            </div>
          ))}
          <div className="pt-row">
            {p.items.length < 3 ? (
              <button type="button" disabled={blocked} onClick={() => change<Compare>("add C", (q) => void q.items.push({ size: p.style === "objects" ? 5 : 4, offsetCm: 0 }))}>
                Add C
              </button>
            ) : (
              <button
                type="button"
                disabled={blocked}
                onClick={() =>
                  change<Compare>("remove C", (q) => {
                    q.items.pop();
                    q.ringed = q.ringed.filter((x) => x < 2);
                    q.answer = q.answer.filter((x) => x < 2);
                  })
                }
              >
                Remove C
              </button>
            )}
          </div>
        </>
      );
    if (p.type === "dial") {
      const steps = p.max / p.major;
      return (
        <div className="pt-fields">
          <label>
            Unit
            <select aria-label="Unit" value={p.unit} disabled={blocked} onChange={(ev) => change<Dial>("change unit", (q) => void (q.unit = ev.target.value as Dial["unit"]))}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </label>
          <NumberSelect
            label="Numbered every"
            value={p.major}
            options={[1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500]}
            disabled={blocked}
            onChange={(v) =>
              change<Dial>("change numbered step", (q) => {
                q.major = v;
                q.max = v * steps;
                q.value = Math.min(q.max, Math.round(q.value / v) * v);
              })
            }
          />
          <NumberSelect
            label="Numbers after 0"
            value={steps}
            options={range(2, 12)}
            disabled={blocked}
            onChange={(v) =>
              change<Dial>("change how many numbers", (q) => {
                q.max = q.major * v;
                q.value = Math.min(q.value, q.max);
              })
            }
          />
          <NumberSelect label="Divisions between numbers" value={p.minor} options={[...MINORS]} disabled={blocked} onChange={(v) => change<Dial>("change divisions", (q) => void (q.minor = v as Dial["minor"]))} />
          <NumberSelect
            label={`Pointer at (${p.unit})`}
            value={p.value}
            options={range(0, steps * p.minor).map((k) => Math.round(((k * p.major) / p.minor) * 1000) / 1000)}
            disabled={blocked}
            onChange={(v) => change<Dial>("move the pointer", (q) => void (q.value = v))}
          />
          <NumberSelect label="Dial width (mm)" value={p.sizeMm} options={range(DIAL_MM.min, DIAL_MM.max, 5)} disabled={blocked} onChange={(v) => change<Dial>("change dial size", (q) => void (q.sizeMm = v))} />
        </div>
      );
    }
    return (
      <div className="pt-fields">
        {([0, 1] as const).map((k) => (
          <label key={k}>
            {LETTERS[k]} ({k === 0 ? "left" : "right"} pan)
            <select aria-label={`Object ${LETTERS[k]}`} value={p.loads[k]} disabled={blocked} onChange={(ev) => change<Balance>(`change ${LETTERS[k]}`, (q) => void (q.loads[k] = ev.target.value as Balance["loads"][number]))}>
              {LOADS.map((o) => (
                <option key={o} value={o}>
                  {o[0].toUpperCase() + o.slice(1)}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label>
          Lower pan
          <select aria-label="Lower pan" value={p.heavier} disabled={blocked} onChange={(ev) => change<Balance>("change the lower pan", (q) => void (q.heavier = ev.target.value as Balance["heavier"]))}>
            <option value="left">A (left) heavier</option>
            <option value="right">B (right) heavier</option>
            <option value="level">Level</option>
          </select>
        </label>
      </div>
    );
  };

  return (
    <FieldErrors.Provider value={fieldErrorContext}>
      <div className="app-shell booklet-editor pt-editor measures-editor">
        <main className="main-content" id={active ? "main-content" : undefined} tabIndex={-1}>
          <PageHeading title="Measures" description="Draw a true-size centimetre ruler under a line or object, lengths and cube towers to compare, scale dials and balances, with readings left blank or hidden for pupils.">
            <ResourceSaveStatus text={saveState} />
          </PageHeading>
          <section className="workspace">
            <Panel className="editor-card">
              <EditorToolbar
                examples={
                  <ExampleGallery
                    examples={measuresGallery}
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
                menuId="measures-downloads"
                menuOpen={menu}
                onMenuChange={setMenu}
              />
              <EditorDownloadMenu
                wordHelp
                id="measures-downloads"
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
                  link: { action: () => navigator.clipboard.writeText(measuresLink(e, location.href)), disabled: blocked, success: "Editable link copied." },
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
                tool="measures"
                examples={measuresGallery}
                ids={START_FROM}
                current={startedFrom && startedFrom.text === canonical(e) ? startedFrom.id : null}
                disabled={blocked}
                onUse={(resource, title, id) => {
                  accept({ e: resource, title, explanation: "" }, exampleStep(title));
                  setStartedFrom({ id, text: canonical(validate(resource)) });
                }}
              />
              <div className="pt-scroll editor-stage" ref={fitted.ref}>
                <div className="pt-stage">
                  <div className="pt-resource" data-testid="measures-resource" style={{ width: ((g.width * 96) / 25.4) * fitted.scale, height: ((g.height * 96) / 25.4) * fitted.scale }}>
                    <div className="pt-art" dangerouslySetInnerHTML={{ __html: previewArt(renderSvg(displayed), e, view === "answer") }} />
                    {letterHits.map((h) => (
                      <button
                        key={`letter-${h.index}`}
                        type="button"
                        className="measures-letter"
                        disabled={blocked}
                        aria-label={`Letter ${LETTERS[h.index]}: ${RING_WORDS[ringState(p, h.index)]}`}
                        style={{ left: px(h.x, g.width), top: px(h.y, g.height), width: px(h.width, g.width), height: px(h.height, g.height) }}
                        onClick={() => clickLetter(h.index)}
                      />
                    ))}
                    {reading &&
                      readingHits.map((h, k) => (
                        <LabelHit
                          key="reading"
                          what="the reading"
                          state={readingState!}
                          text={reading.text}
                          selected={boxAnchor !== null}
                          boxOpen={boxAnchor !== null}
                          pupilView={view === "pupil"}
                          tipId="measures-quick-tip"
                          tipShown={tip?.key === "reading"}
                          tipHandlers={quick.bind("reading", readingState!)}
                          disabled={blocked}
                          coarse={coarse}
                          reach={reach[k]}
                          ghostFontPx={((FONT * 96) / 25.4) * fitted.scale}
                          style={{ left: px(h.x, g.width), top: px(h.y, g.height), width: px(h.width, g.width), height: px(h.height, g.height) }}
                          onOpen={(anchor) => setBoxAnchor(anchor)}
                          onVisibility={(nv) => setVisibility(nv)}
                        />
                      ))}
                    {/* Edit what you see (R4): step the object's length or the pointer on the drawing. Editor only, never exported. */}
                    {stepper && readingHits[0] && (
                      <span
                        className="measures-steps"
                        role="group"
                        aria-label={stepper.name}
                        style={{ left: px(readingHits[0].x + readingHits[0].width, g.width), top: px(readingHits[0].y + readingHits[0].height, g.height) }}
                      >
                        {stepper.steps.map(([word, glyph, by]) => (
                          <button key={word} type="button" aria-label={word} title={word} disabled={blocked} onClick={() => stepper.move(by)}>
                            {glyph}
                          </button>
                        ))}
                      </span>
                    )}
                    <QuickTip id="measures-quick-tip" tip={tip && !boxAnchor ? tip : null} />
                  </div>
                  {boxAnchor && reading && (
                    <OptionsBox anchor={boxAnchor} anchorKey="reading" focusField={!coarse} title="The reading" onClose={() => setBoxAnchor(null)}>
                      <VisibilitySwitch name="What pupils see" caption="What pupils see" help={READING_HELP} value={readingState!} disabled={blocked} onChange={(v) => setVisibility(v)} />
                      {readingFields()}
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
                  <EditorHint tool="measures">
                    {lettered ? "Click a letter to ring it; click again to clear it." : "Click the reading to change it."} Rulers print true size: 1 cm prints 1 cm.
                  </EditorHint>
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
            <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Measures settings">
              <ReturnToDiagram />
              <FoldCard
                tool="measures"
                title="What pupils see"
                icon={Eye}
                defaultOpen
                summary={
                  reading
                    ? readingState === "hidden"
                      ? "The reading is a pupil space"
                      : readingState === "omit"
                        ? "No reading printed"
                        : blankReading
                          ? "A blank: dotted line, no answer saved"
                          : "The reading shows"
                    : hiddenRings
                      ? `${hiddenRings} letter${hiddenRings === 1 ? "" : "s"} ringed on the answers copy`
                      : "Everything shows"
                }
                help={
                  <p className="pt-note">
                    A pupil space reading prints as a dotted line and its unit; the answers copy shows it in red. A blank is a dotted line with nothing saved. Leave out prints nothing. Letters ringed on the answers copy only stay plain for pupils.
                  </p>
                }
              >
                {reading && (
                  <>
                    <VisibilitySwitch name="Reading" caption="Reading" help={READING_HELP} value={readingState!} disabled={blocked} onChange={(v) => setVisibility(v)} />
                    {blankReading && <p className="measures-blank">Nothing typed: pupils see a dotted line, and the answers copy matches the pupil copy.</p>}
                    {readingFields()}
                  </>
                )}
                {lettered && (
                  <fieldset className="md-kit-group">
                    <legend>Clicking a letter</legend>
                    <label className="pt-hide">
                      <input type="radio" name="measures-brush" checked={brush === "answer"} disabled={blocked} onChange={() => setBrush("answer")} />
                      Rings it on the answers copy only
                    </label>
                    <label className="pt-hide">
                      <input type="radio" name="measures-brush" checked={brush === "ringed"} disabled={blocked} onChange={() => setBrush("ringed")} />
                      Rings it on both copies
                    </label>
                  </fieldset>
                )}
              </FoldCard>
              <FoldCard tool="measures" title="Picture" icon={p.type === "dial" || p.type === "balance" ? Scale : Ruler} defaultOpen summary={PICTURE_NAMES[p.type]}>
                <div className="pt-fields">
                  <label>
                    Picture
                    <select
                      aria-label="Picture"
                      value={p.type}
                      disabled={blocked}
                      onChange={(ev) => {
                        const had = reading?.text.trim();
                        // A new picture starts with its own blank reading: say so, so the answer never goes silently (GEO-26).
                        if (commit(() => setPicture(e, newPicture(ev.target.value as PictureType)), `change to ${PICTURE_NAMES[ev.target.value as PictureType].toLowerCase()}`) && had)
                          setMessage(`The saved reading ${had} ${unitOf(p)} went with the old picture. Undo brings it back.`);
                      }}
                    >
                      {PICTURES.map((t) => (
                        <option key={t} value={t}>
                          {PICTURE_NAMES[t]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {pictureFields()}
              </FoldCard>
              <FoldCard
                tool="measures"
                title="More options"
                icon={SlidersHorizontal}
                summary={e.document.lines === "bold" ? "Bold lines" : "Normal lines"}
                help={<p className="pt-note">Everything prints true size; nothing is shrunk to fit. Copy for Word carries the physical size shown under the diagram; preview zoom never changes it.</p>}
              >
                <div className="pt-fields">
                  <label>
                    Lines
                    <select
                      aria-label="Lines"
                      value={e.document.lines ?? "normal"}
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
              </FoldCard>
            </aside>
          </section>
          {recovery !== null && (
            <section className="panel-card pt-recovery" role="alert">
              <h2>Protect saved data</h2>
              <p>{message}</p>
              <button
                onClick={() => {
                  downloadBlob(new Blob([recovery], { type: "application/json" }), downloadName("measures", "json", { recovery: true }));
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
