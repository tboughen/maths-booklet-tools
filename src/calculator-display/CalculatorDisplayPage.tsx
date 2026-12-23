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
import { calculatorGallery } from "../examples/galleryCatalogue";
import { housePreference } from "../site/houseStyle";
import { LINE_WEIGHTS, LINE_WEIGHT_NAMES, type LineWeight } from "../../packages/envelope-core/src/house-style";
import { copyStorageKey } from "../site/copyDocument";
import { EditorFoot } from "../site/EditorFoot";
import { ResourceSaveStatus } from "../site/ResourceSaveStatus";
import { EditorDownloadMenu, type MenuKind } from "../site/EditorDownloadMenu";
import { diagramFileMenu } from "../site/fileMenu";
import { CopyStatus } from "../site/CopyStatus";
import { answersCopyNote, countPupilSpaces, pupilSpaceGhost } from "../site/pupilSpaces";
import { AnswerCopyToggle } from "../site/AnswerPreviewToggle";
import { formatResourceSize } from "../site/resourceSizeFormat";
import { EditorToolbar } from "../site/EditorToolbar";
import { PageHeading, Panel } from "../site/PageHeading";
import { RatioDialog } from "../ratio-table/RatioDialog";
import { copyPngToClipboard, downloadBlob } from "../export/clipboard";
import {
  canonical,
  create,
  FORMATS,
  forView,
  KEY_NAMES,
  KEYS,
  MAX_PER_ROW,
  keysFromSequence,
  keyText,
  layout,
  newDisplay,
  parseFile,
  part,
  partsOf,
  renderSvg,
  setDocument,
  setLines as setCalculatorLines,
  validate,
  warnings,
  WIDTH_MM,
  withState,
  type CalculatorDocument,
  type Envelope,
  type Format,
  type KeyId,
  type Part,
  type State,
} from "../../packages/calculator-core/src";
import { LINK_PREFIX, calculatorLink, parseCalculatorLink } from "./links";
import { keysDisagree } from "./keys";
import { copyWord, downloadEditable, downloadImage, printPng, downloadBoth } from "./export";
import { handleUndoKeys, useDocumentHistory, redoLabel as redoStepName, undoLabel as undoStepName, stepName, exampleStep } from "../editor-kit";
import { liveEditSession, useLiveField } from "../editor-kit/liveField";
import "../site/settings-kit.css";
import "./calculator-display.css";
import { FoldCard } from "../site/CardHelp";
import { useMoreBelow } from "../site/useMoreBelow";
import { OptionsBox } from "../site/OptionsBox";
import { VisibilitySwitch } from "../site/VisibilitySwitch";
import { PupilSpaceHint } from "../site/LabelTargets";
import { useCoarsePointer } from "../site/labelTargetHooks";
import { StartFromStrip } from "../examples/StartFromStrip";
import { Calculator, Eye, Keyboard, SlidersHorizontal } from "lucide-react";
const STORAGE = copyStorageKey("maths-booklet-tools:calculator-display:v1");
// One wording for what pupils see in every tool (NUM-24): Show and Pupil space, saying whether an answer is saved.
const FORMAT_NAMES: Record<Format, string> = { standard: "Standard form (3.2 × 10⁵)", decimal: "Decimal (320000)", e: "E notation (3.2E5)" };
const WIDTHS = [40, 50, 60, 70, 80, 90, 100, 120];
const isMinus = (s: string) => s.replace(/−/g, "-");
/** Where a part lives, so an edit changes exactly one saved value. */
function editPart(d: CalculatorDocument, id: string, f: (p: Part) => Part) {
  if (id.startsWith("key")) {
    const j = Number(id.slice(3)),
      k = d.keys[j];
    const got = f({ text: k.key, state: k.state });
    d.keys[j] = { key: got.text as KeyId | "", state: got.state };
    return;
  }
  const disp = d.display;
  if (!disp) return;
  if (id === "input" && disp.input) disp.input = f(disp.input);
  const r = disp.result;
  if (!r) return;
  if (id === "value" && r.format === "decimal") r.value = f(r.value);
  if ((id === "mantissa" || id === "exponent") && r.format !== "decimal") r[id] = f(r[id]);
}

/** The plain examples the Start from strip offers (campaign change 3); a first visit opens on the default display. */
const START_FROM = ["calculator-display-plain-display", "calculator-display-plain-display-and-keys", "calculator-display-standard-form-display", "calculator-display-e-notation", "calculator-display-key-sequence"];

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
        return { e: fresh(), recovery: raw, message: "Saved calculator display data needs recovery. Download the original before starting afresh." };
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
    id: id ?? `cd-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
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


export default function CalculatorDisplayPage({ active = true }: { active?: boolean }) {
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
  const coarse = useCoarsePointer();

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
    setView("pupil");
  }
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
        setMessage("Saved calculator display data changed in another tab. Download its data before replacing it.");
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
        const incoming = parseCalculatorLink(location.href);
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

  /** One undoable change to the document. */
  const change = (label: string, update: (x: CalculatorDocument) => void) => commit(() => setDocument(e, (x) => void update(x)), label);
  const parts = partsOf(e);
  // A blank part is a pupil space with no answer saved: it counts, and the status line flags it (honest answer model).
  const tally = countPupilSpaces(parts, (x) => x.part.state !== "shown", (x) => x.part.state === "hidden" && !!x.part.text.trim());
  const partName = (id: string) => parts.find((x) => x.id === id)?.name ?? id;
  const selectedPart = selected ? parts.find((x) => x.id === selected) : undefined;
  /** Click a line, number, power or key: its options box opens beside it (click = edit, NUM-20). */
  function choose(id: string, anchor: HTMLElement) {
    if (blocked) return;
    // A box already open for this part takes the cursor back into its field, ready to type.
    if (!coarse && selected === id && boxAnchor) {
      const field = document.querySelector<HTMLInputElement>(".md-options-box input:not([type=checkbox]):not([disabled])");
      field?.focus();
      field?.select();
    }
    setSelected(id);
    setBoxAnchor(anchor);
  }
  /** Double-click: a pupil space, and again back to shown (the answers copy prints it). A blank has nothing to show. */
  function togglePart(id: string) {
    if (blocked) return;
    const found = parts.find((x) => x.id === id);
    if (!found) return;
    if (found.part.state === "blank") {
      setMessage(`${found.name} is a pupil space with no answer: type it in its box first.`);
      return;
    }
    const next: State = found.part.state === "hidden" ? "shown" : "hidden";
    change(next === "hidden" ? `pupil space on ${found.name.toLowerCase()}` : `show ${found.name.toLowerCase()}`, (x) => editPart(x, id, (p) => withState(p, next)));
  }
  function setState(id: string, state: State) {
    const found = parts.find((x) => x.id === id);
    if (!found || found.part.state === state) return;
    // A blank saves nothing, so it cannot be shown until something is typed: never invent a value.
    if (state === "shown" && !found.part.text.trim()) return void setMessage(`${found.name} is empty. ${id.startsWith("key") ? "Choose a key" : "Type it"} first, then show it.`);
    change(state === "shown" ? `show ${found.name.toLowerCase()}` : `pupil space on ${found.name.toLowerCase()}`, (x) => editPart(x, id, (p) => withState(p, state)));
  }
  /**
   * What a part showed before this visit to its field typed anything, so a pupil space retyped stays a pupil space.
   * A visit (focus, or Enter) clears it; the first keystroke reads it, before typing has changed the part.
   */
  const visitState = useRef<State | null>(null);
  const startVisit = () => () => {
    visitState.current = null;
  };
  /**
   * Typing nothing leaves a pupil space with no answer; typed text keeps the state the part had when the visit began
   * (a blank typed into becomes a pupil space with its answer saved, never shown).
   */
  const setText = (id: string, text: string) =>
    change(`change ${partName(id).toLowerCase()}`, (x) =>
      editPart(x, id, (p) => {
        const was = (visitState.current ??= p.state);
        if (text.trim() === "") return { text: "", state: "blank" };
        return { text: id === "input" ? text : isMinus(text.trim()), state: was === "blank" ? "hidden" : was };
      }),
    );
  function clearSpaces() {
    change("clear pupil spaces", (x) => void partsOf({ ...e, document: x }).forEach((q) => q.part.state === "hidden" && editPart(x, q.id, (p) => withState(p, "shown"))));
  }
  // The box closes when its part goes (a removed key, another result format, a new diagram, or Start again).
  const selectedDrawn = !!selectedPart;
  useEffect(() => {
    if (boxAnchor && (!selectedDrawn || !boxAnchor.isConnected)) setBoxAnchor(null);
  }, [boxAnchor, selectedDrawn]);
  const titleNote = useTitleNote({ active, about: aboutOf(e), disabled: blocked, onSave: (about) => commit(withAbout(e, about), TITLE_NOTE_STEP) });
  const worked = useWorkedNotes({ active, notes: workedOf(e), size: answerSize(answerSvg), disabled: blocked, onSave: (notes) => commit(withWorkedNotes(e, notes), WORKED_STEP) });
  const px = (mm: number, of: number) => `${(mm / of) * 100}%`;
  const sequence = d.keys.every((k) => k.key !== "") ? d.keys.map((k) => k.key).join(" ") : "";
  const textField = (id: string, label: string, p: Part, maxLength: number, inputMode: "decimal" | "text" = "decimal", fieldId?: string) => (
    <DraftField
      key={fieldId ?? id}
      id={fieldId}
      label={label}
      value={id === "input" ? p.text : p.text.replace(/-/g, "−")}
      maxLength={maxLength}
      inputMode={inputMode}
      disabled={blocked}
      onFocus={startVisit()}
      onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
      onCommit={(v) => setText(id, v)}
    />
  );
  const disp = d.display;
  const r = disp?.result ?? null;
  const keysDiffer = keysDisagree(d);
  const displayCard = disp ? (
    <>
      <label className="pt-hide">
        <input type="checkbox" disabled={blocked} checked={!!disp.input} onChange={(ev) => change(ev.target.checked ? "add input line" : "remove input line", (x) => void (x.display!.input = ev.target.checked ? part("3.2×10^5") : null))} />
        Input line (what was typed)
      </label>
      {disp.input && (
        <div className="pt-fields">
          <label>
            Input line
            {textField("input", "Input line", disp.input, 60, "text")}
          </label>
        </div>
      )}
      <div className="pt-fields">
        <label>
          Result line
          <select
            aria-label="Result line"
            value={r?.format ?? "none"}
            disabled={blocked}
            onChange={(ev) =>
              change("change result format", (x) => {
                const f = ev.target.value as Format | "none";
                const old = x.display!.result;
                const m = old ? (old.format === "decimal" ? old.value : old.mantissa) : part("3.2");
                const p = old && old.format !== "decimal" ? old.exponent : part("5");
                x.display!.result = f === "none" ? null : f === "decimal" ? { format: "decimal", value: m } : f === "e" ? { format: "e", mantissa: m, exponent: p, pad: false } : { format: "standard", mantissa: m, exponent: p };
              })
            }
          >
            <option value="none">No result line</option>
            {FORMATS.map((f) => (
              <option key={f} value={f}>
                {FORMAT_NAMES[f]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {r && (
        <div className="pt-fields">
          {r.format === "decimal" ? (
            <label>
              Result
              {textField("value", "Result", r.value, 24)}
            </label>
          ) : (
            <>
              <label>
                Result's number
                {textField("mantissa", "Result's number", r.mantissa, 12)}
              </label>
              <label>
                Power of 10
                {textField("exponent", "Power of 10", r.exponent, 3)}
              </label>
            </>
          )}
        </div>
      )}
      <p className="pt-note">Type × or *, ÷ or /, ^5 or ^-3 for a power and {"{top/bottom}"} for a fraction. Type what the calculator shows: nothing is worked out or rounded.</p>
    </>
  ) : null;
  const keysCard = (
    <>
      <div className="pt-fields">
        <label>
          Key sequence
          <DraftField
            key="sequence"
            label="Key sequence"
            value={sequence}
            maxLength={120}
            inputMode="text"
            disabled={blocked}
            onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
            onCommit={(v) => {
              try {
                const typed = keysFromSequence(v);
                // A key left where it was keeps its state (hidden stays hidden); a new or changed key starts shown.
                const lostBlanks = d.keys.some((k, j) => k.state === "blank" && j < typed.length);
                const ok = change("type key sequence", (x) => void (x.keys = typed.map((k, j) => (x.keys[j] && x.keys[j].key === k.key ? { ...k, state: x.keys[j].state } : k))));
                if (ok && lostBlanks) setMessage("The typed keys fill the blank keys. Undo to keep the blanks.");
                return ok;
              } catch (err) {
                lastError.current = err instanceof Error ? err.message : String(err);
                return false;
              }
            }}
          />
        </label>
      </div>
      <p className="pt-note">Type keys with spaces between them, for example 6.3 ×10^x 8 ÷ 1.4 ×10^x (-) 3 =. Numbers split into digit keys. Click a key on the drawing to change it; double-click it for a pupil space.</p>
      {keysDiffer && (
        <p className="pt-note calculator-differ" role="status">
          The keys and the input line show different sums. Nothing has been changed: check which one you meant.
        </p>
      )}
      <div className="pt-row">
        <button type="button" disabled={blocked || d.keys.length >= 24} onClick={() => change("add key", (x) => void x.keys.push({ key: "=", state: "shown" }))}>
          Add a key
        </button>
        <button type="button" disabled={blocked || d.keys.length === 0 || !d.display} onClick={() => change("remove keys", (x) => void (x.keys = []))}>
          Remove every key
        </button>
      </div>
    </>
  );
  const keyIndex = selectedPart?.id.startsWith("key") ? Number(selectedPart.id.slice(3)) : -1;
  const optionsBox = boxAnchor && selectedPart && (
    <OptionsBox anchor={boxAnchor} anchorKey={selectedPart.id} focusField={!coarse} title={selectedPart.name} onClose={() => setBoxAnchor(null)}>
      <VisibilitySwitch
        name="What pupils see"
        caption="What pupils see"
        choices={["show", "hidden"]}
        value={selectedPart.part.state === "shown" ? "show" : "hidden"}
        disabled={blocked}
        onChange={(v) => setState(selectedPart.id, v === "show" ? "shown" : "hidden")}
      />
      {keyIndex >= 0 ? (
        <>
          <div className="pt-fields">
            <label>
              Key
              <select
                aria-label={`Key ${keyIndex + 1}`}
                value={d.keys[keyIndex]?.key ?? ""}
                disabled={blocked}
                onChange={(ev) => change("change key", (x) => void (x.keys[keyIndex] = { key: ev.target.value as KeyId, state: x.keys[keyIndex].state === "blank" ? "hidden" : x.keys[keyIndex].state }))}
              >
                {d.keys[keyIndex]?.key === "" && <option value="">(no key saved)</option>}
                {KEYS.map((id) => (
                  <option key={id} value={id}>
                    {keyText(id)} ({KEY_NAMES[id]})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="md-options-actions">
            <button
              type="button"
              disabled={blocked || d.keys[keyIndex]?.state === "blank"}
              title="Pupils see an empty key and the answers copy has nothing to show"
              onClick={() => change(`key ${keyIndex + 1}: pupil space with no answer`, (x) => void (x.keys[keyIndex] = { key: "", state: "blank" }))}
            >
              Empty key, no answer
            </button>
            <button type="button" disabled={blocked || (!d.display && d.keys.length === 1)} onClick={() => change("remove key", (x) => void x.keys.splice(keyIndex, 1))}>
              Remove this key
            </button>
          </div>
        </>
      ) : (
        <div className="pt-fields">
          <label>
            {selectedPart.id === "input" ? "What was typed" : "Value"}
            {textField(selectedPart.id, `Value of the ${selectedPart.name.toLowerCase()}`, selectedPart.part, selectedPart.id === "input" ? 60 : selectedPart.id === "exponent" ? 3 : 24, selectedPart.id === "input" ? "text" : "decimal", `calculator-box-${selectedPart.id}`)}
          </label>
        </div>
      )}
      {selectedPart.part.state === "blank" && <p className="pt-note">No answer saved: pupils see an empty box. {keyIndex >= 0 ? "Choose the key" : "Type the answer"} to save it.</p>}
    </OptionsBox>
  );

  return (
    <FieldErrors.Provider value={fieldErrorContext}>
      <div className="app-shell booklet-editor pt-editor calculator-editor">
        <main className="main-content" id={active ? "main-content" : undefined} tabIndex={-1}>
          <PageHeading title="Calculator display" description="Draw a scientific calculator's display and keys: what was typed, the answer in standard form, as a decimal or in E notation, and key sequences, with any part left for pupils.">
            <ResourceSaveStatus text={saveState} />
          </PageHeading>
          <section className="workspace">
            <Panel className="editor-card">
              <EditorToolbar
                examples={
                  <ExampleGallery
                    examples={calculatorGallery}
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
                menuId="calculator-downloads"
                menuOpen={menu}
                onMenuChange={setMenu}
              />
              <EditorDownloadMenu
                wordHelp
                id="calculator-downloads"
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
                  link: { action: () => navigator.clipboard.writeText(calculatorLink(e, location.href)), disabled: blocked, success: "Editable link copied." },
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
                tool="calculator-display"
                examples={calculatorGallery}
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
                  <div className="pt-resource" data-testid="calculator-resource" style={{ width: ((g.width * 96) / 25.4) * fitted.scale, height: ((g.height * 96) / 25.4) * fitted.scale }}>
                    <div className="pt-art" dangerouslySetInnerHTML={{ __html: previewArt(renderSvg(displayed), e, view === "answer") }} />
                    {g.hits.map((h) => {
                      const found = parts.find((x) => x.id === h.id);
                      if (!found) return null;
                      // A pupil space keeps its answer out of the name while the pupil copy shows (as in factor trees).
                      const readable = found.part.state === "shown" || view === "answer";
                      const shownText = !readable ? "" : found.id.startsWith("key") && found.part.text ? keyText(found.part.text as KeyId) : found.part.text;
                      const words = `${found.name}${shownText ? ` ${shownText}` : ""}: ${found.part.state === "shown" ? "shown" : found.part.state === "hidden" ? "pupil space" : "pupil space, no answer"}`;
                      return (
                        <button
                          key={h.id}
                          type="button"
                          {...(({ className, ...ghost }) => ({ ...ghost, className: `calculator-hit ${className}` }))(pupilSpaceGhost(found.part.state !== "shown", found.part.state === "hidden" && !!found.part.text.trim()))}
                          data-options-anchor=""
                          aria-label={words}
                          aria-haspopup="dialog"
                          aria-expanded={selected === h.id && boxAnchor !== null}
                          aria-pressed={selected === h.id && boxAnchor !== null}
                          title={found.part.state === "shown" ? "Click to change · double-click for a pupil space" : "Pupil space. Click to change · double-click to show it"}
                          disabled={blocked}
                          style={{ left: px(h.x, g.width), top: px(h.y, g.height), width: px(h.width, g.width), height: px(h.height, g.height) }}
                          onClick={(ev) => choose(h.id, ev.currentTarget)}
                          onDoubleClick={() => togglePart(h.id)}
                        />
                      );
                    })}
                  </div>
                  {optionsBox}
                </div>
              </div>
              <EditorFoot
                zoom={zoom}
                onZoom={setZoom}
                scale={fitted.scale}
                size={<CopyStatus teacher={view === "answer"} count={tally} width={g.width / 10} height={g.height / 10} />}
                status={shownMessage}
                hint={<EditorHint tool="calculator-display">Click a line, number, power or key to change it. Double-click it for a pupil space.</EditorHint>}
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
            <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Calculator display settings">
              <ReturnToDiagram />
              <FoldCard
                tool="calculator-display"
                title="What pupils see"
                icon={Eye}
                defaultOpen
                summary={tally.spaces === 0 ? "Everything shows" : `${tally.spaces} pupil space${tally.spaces === 1 ? "" : "s"}`}
                help={<p className="pt-note">A pupil space prints as a dashed box; the answers copy prints its answer in red. An empty part is a pupil space with no answer saved. A shown 0 is a value.</p>}
              >
                <PupilSpaceHint count={tally.spaces} disabled={blocked} onClear={clearSpaces}>
                  Double-click a line, number, power or key on the drawing for a pupil space.
                </PupilSpaceHint>
              </FoldCard>
              {disp && (
                <FoldCard tool="calculator-display" title="Display" icon={Calculator} defaultOpen summary={r ? FORMAT_NAMES[r.format].replace(/ \(.*\)$/, "") : "Input line only"}>
                  {displayCard}
                </FoldCard>
              )}
              <FoldCard tool="calculator-display" title="Keys" icon={Keyboard} defaultOpen summary={d.keys.length ? `${d.keys.length} keys` : "No keys"}>
                {keysCard}
              </FoldCard>
              <FoldCard
                tool="calculator-display"
                title="More options"
                icon={SlidersHorizontal}
                summary={`${disp ? `${disp.widthMm} mm display` : "No display"} · keys 9 × 6.5 mm`}
                help={<p className="pt-note">The display and keys print at true size; nothing is shrunk to fit. A display grows wider to hold a long line. Copy for Word carries the physical size shown under the diagram; preview zoom never changes it.</p>}
              >
                <label className="pt-hide">
                  <input type="checkbox" disabled={blocked || (!!disp && d.keys.length === 0)} checked={!!disp} onChange={(ev) => change(ev.target.checked ? "show display" : "remove display", (x) => void (x.display = ev.target.checked ? newDisplay() : null))} />
                  Display panel
                </label>
                {r?.format === "e" && (
                  <label className="pt-hide">
                    <input type="checkbox" disabled={blocked} checked={r.pad} onChange={(ev) => change("change power digits", (x) => void (x.display!.result!.format === "e" && ((x.display!.result as { pad: boolean }).pad = ev.target.checked)))} />
                    Two-digit power (3.2E−05)
                  </label>
                )}
                <div className="pt-fields">
                  {disp && (
                    <label>
                      Display width (mm)
                      <select aria-label="Display width (mm)" value={disp.widthMm} disabled={blocked} onChange={(ev) => change("change display width", (x) => void (x.display!.widthMm = Number(ev.target.value)))}>
                        {WIDTHS.filter((w) => w >= WIDTH_MM.min && w <= WIDTH_MM.max).map((w) => (
                          <option key={w} value={w}>
                            {w}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {d.keys.length > 0 && (
                    <label>
                      Keys in a row
                      <select aria-label="Keys in a row" value={d.keysPerRow ?? 0} disabled={blocked} onChange={(ev) => change("change keys in a row", (x) => void (Number(ev.target.value) ? (x.keysPerRow = Number(ev.target.value)) : delete x.keysPerRow))}>
                        <option value={0}>As many as fit ({MAX_PER_ROW})</option>
                        {Array.from({ length: MAX_PER_ROW }, (_, k) => k + 1).map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    Lines
                    <select aria-label="Lines" value={e.document.lines ?? "normal"} disabled={blocked} onChange={(ev) => commit(() => setCalculatorLines(e, ev.target.value as LineWeight), "change lines")}>
                      {LINE_WEIGHTS.map((v) => (
                        <option key={v} value={v}>
                          {LINE_WEIGHT_NAMES[v]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {disp && (
                  <label className="pt-hide">
                    <input type="checkbox" disabled={blocked} checked={disp.indicators} onChange={(ev) => change("change indicators", (x) => void (x.display!.indicators = ev.target.checked))} />
                    D and Math indicators
                  </label>
                )}
              </FoldCard>
            </aside>
          </section>
          {recovery !== null && (
            <section className="panel-card pt-recovery" role="alert">
              <h2>Protect saved data</h2>
              <p>{message}</p>
              <button
                onClick={() => {
                  downloadBlob(new Blob([recovery], { type: "application/json" }), downloadName("calculator-display", "json", { recovery: true }));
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
