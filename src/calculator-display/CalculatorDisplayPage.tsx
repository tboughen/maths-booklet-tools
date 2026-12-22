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
import { copyWord, downloadEditable, downloadImage, printPng, downloadBoth } from "./export";
import { handleUndoKeys, useDocumentHistory, redoLabel as redoStepName, undoLabel as undoStepName, stepName, exampleStep } from "../editor-kit";
import "../site/settings-kit.css";
import "./calculator-display.css";
import { FoldCard } from "../site/CardHelp";
import { useMoreBelow } from "../site/useMoreBelow";
import { Calculator, Eye, Keyboard, Ruler } from "lucide-react";
const STORAGE = copyStorageKey("maths-booklet-tools:calculator-display:v1");
// One wording for what pupils see in every tool (NUM-24): Show and Pupil space, saying whether an answer is saved.
const STATE_NAMES: Record<State, string> = { shown: "Show", hidden: "Pupil space (answer saved)", blank: "Pupil space (no answer)" };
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
/** Keeps its draft while typing; Enter or leaving applies, Escape restores. A refused draft stays, marked invalid. */
function DraftField({
  label,
  value,
  onCommit,
  disabled,
  maxLength,
  inputMode,
  onHistory,
}: {
  label: string;
  value: string;
  onCommit: (value: string) => boolean;
  disabled?: boolean;
  maxLength: number;
  inputMode?: "decimal" | "text";
  onHistory?: (event: ReactKeyboardEvent<HTMLInputElement>) => boolean;
}) {
  const [draft, setDraft] = useState(value);
  const [editing, setEditing] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const errors = useContext(FieldErrors);
  useEffect(() => {
    if (!editing && !invalid) setDraft(value);
  }, [value, editing, invalid]);
  useEffect(() => () => errors.report(label, null), [errors, label]);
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
      aria-label={label}
      aria-invalid={invalid || undefined}
      value={draft}
      disabled={disabled}
      maxLength={maxLength}
      inputMode={inputMode}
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
  const tally = countPupilSpaces(parts, (x) => x.part.state === "hidden", (x) => !!x.part.text.trim());
  const partName = (id: string) => parts.find((x) => x.id === id)?.name ?? id;
  /** One click on a part: shown, or left for pupils to fill (the answers copy prints it). A blank has nothing to show. */
  function togglePart(id: string) {
    if (blocked) return;
    const found = parts.find((x) => x.id === id);
    if (!found) return;
    if (found.part.state === "blank") {
      setMessage(`${found.name} is blank: type it in the settings first.`);
      return;
    }
    const next: State = found.part.state === "hidden" ? "shown" : "hidden";
    change(next === "hidden" ? `leave ${found.name.toLowerCase()} for pupils` : `show ${found.name.toLowerCase()}`, (x) => editPart(x, id, (p) => withState(p, next)));
  }
  function setState(id: string, state: State) {
    change(`${partName(id).toLowerCase()}: ${state}`, (x) => editPart(x, id, (p) => withState(p, state)));
  }
  /** Typing into a blank saves the text as a hidden answer; typing nothing into a shown part makes it blank. */
  const setText = (id: string, text: string) =>
    change(`change ${partName(id).toLowerCase()}`, (x) => editPart(x, id, (p) => (text.trim() === "" ? { text: "", state: "blank" } : { text: id === "input" ? text : isMinus(text.trim()), state: p.state === "blank" ? "hidden" : p.state })));
  const hidden = parts.filter((x) => x.part.state !== "shown").length;
  const titleNote = useTitleNote({ active, about: aboutOf(e), disabled: blocked, onSave: (about) => commit(withAbout(e, about), TITLE_NOTE_STEP) });
  const worked = useWorkedNotes({ active, notes: workedOf(e), size: answerSize(answerSvg), disabled: blocked, onSave: (notes) => commit(withWorkedNotes(e, notes), WORKED_STEP) });
  const px = (mm: number, of: number) => `${(mm / of) * 100}%`;
  const sequence = d.keys.every((k) => k.key !== "") ? d.keys.map((k) => k.key).join(" ") : "";
  const stateSelect = (id: string, state: State, allowBlank = true) => (
    <label>
      What pupils see
      <select aria-label={`${partName(id)}: pupils see`} value={state} disabled={blocked} onChange={(ev) => setState(id, ev.target.value as State)}>
        {(["shown", "hidden", ...(allowBlank ? ["blank"] : [])] as State[]).map((s) => (
          <option key={s} value={s}>
            {STATE_NAMES[s]}
          </option>
        ))}
      </select>
    </label>
  );
  const textField = (id: string, label: string, p: Part, maxLength: number, inputMode: "decimal" | "text" = "decimal") => (
    <div className="pt-fields">
      <label>
        {label}
        <DraftField
          key={id}
          label={label}
          value={id === "input" ? p.text : p.text.replace(/-/g, "−")}
          maxLength={maxLength}
          inputMode={inputMode}
          disabled={blocked}
          onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
          onCommit={(v) => setText(id, v)}
        />
      </label>
      {stateSelect(id, p.state)}
    </div>
  );
  const disp = d.display;
  const r = disp?.result ?? null;
  const displayCard = disp ? (
    <>
      <label className="pt-hide">
        <input type="checkbox" disabled={blocked} checked={!!disp.input} onChange={(ev) => change(ev.target.checked ? "add input line" : "remove input line", (x) => void (x.display!.input = ev.target.checked ? part("3.2×10^5") : null))} />
        Input line (what was typed)
      </label>
      {disp.input && textField("input", "Input line", disp.input, 60, "text")}
      {disp.input && <p className="pt-note">Type × or *, ÷ or /, ^5 or ^-3 for a power and {"{top/bottom}"} for a fraction.</p>}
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
      {r?.format === "decimal" && textField("value", "Result", r.value, 24)}
      {r && r.format !== "decimal" && textField("mantissa", "Result's number", r.mantissa, 12)}
      {r && r.format !== "decimal" && textField("exponent", "Power of 10", r.exponent, 3)}
      {r?.format === "e" && (
        <label className="pt-hide">
          <input type="checkbox" disabled={blocked} checked={r.pad} onChange={(ev) => change("change power digits", (x) => void (x.display!.result!.format === "e" && ((x.display!.result as { pad: boolean }).pad = ev.target.checked)))} />
          Two-digit power (3.2E−05)
        </label>
      )}
      <p className="pt-note">Type what the calculator shows: nothing is worked out or rounded.</p>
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
                setMessage(err instanceof Error ? err.message : String(err));
                return false;
              }
            }}
          />
        </label>
      </div>
      <p className="pt-note">Type keys with spaces between them, for example 6.3 ×10^x 8 ÷ 1.4 ×10^x (-) 3 =. Numbers split into digit keys.</p>
      {d.keys.map((k, j) => (
        <div key={j} className="pt-fields">
          <label>
            Key {j + 1}
            <select aria-label={`Key ${j + 1}`} value={k.key} disabled={blocked} onChange={(ev) => change("change key", (x) => void (x.keys[j] = { key: ev.target.value as KeyId, state: x.keys[j].state === "blank" ? "hidden" : x.keys[j].state }))}>
              {k.key === "" && <option value="">(blank)</option>}
              {KEYS.map((id) => (
                <option key={id} value={id}>
                  {keyText(id)} ({KEY_NAMES[id]})
                </option>
              ))}
            </select>
          </label>
          <label>
            What pupils see
            <select
              aria-label={`Key ${j + 1}: pupils see`}
              value={k.state}
              disabled={blocked}
              onChange={(ev) => {
                const next = ev.target.value as State;
                // A blank key saves no key, so it cannot be shown or hidden until a key is chosen: never invent one.
                if (next !== "blank" && k.key === "") return void setMessage(`Key ${j + 1} is blank. Choose a key first.`);
                change(`key ${j + 1}: ${next}`, (x) => void (x.keys[j] = next === "blank" ? { key: "", state: "blank" } : { key: x.keys[j].key, state: next }));
              }}
            >
              {(["shown", "hidden", "blank"] as State[]).map((s) => (
                <option key={s} value={s}>
                  {STATE_NAMES[s]}
                </option>
              ))}
            </select>
          </label>
          <button type="button" disabled={blocked || (!d.display && d.keys.length === 1)} onClick={() => change("remove key", (x) => void x.keys.splice(j, 1))}>
            Remove key {j + 1}
          </button>
        </div>
      ))}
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
              <div className="pt-scroll editor-stage" ref={fitted.ref}>
                <div className="pt-stage">
                  <div className="pt-resource" data-testid="calculator-resource" style={{ width: ((g.width * 96) / 25.4) * fitted.scale, height: ((g.height * 96) / 25.4) * fitted.scale }}>
                    <div className="pt-art" dangerouslySetInnerHTML={{ __html: previewArt(renderSvg(displayed), e, view === "answer") }} />
                    {g.hits.map((h) => {
                      const found = parts.find((x) => x.id === h.id);
                      if (!found) return null;
                      const shownText = found.id.startsWith("key") && found.part.text ? keyText(found.part.text as KeyId) : found.part.text;
                      const words = `${found.name}${shownText ? ` ${shownText}` : ""}: ${found.part.state === "shown" ? "shown" : found.part.state === "hidden" ? "pupil space" : "pupil space, no answer"}`;
                      return (
                        <button
                          key={h.id}
                          type="button"
                          {...(({ className, ...ghost }) => ({ ...ghost, className: `calculator-hit ${className}` }))(pupilSpaceGhost(found.part.state === "hidden", !!found.part.text.trim()))}
                          aria-label={words}
                          aria-pressed={found.part.state !== "shown"}
                          disabled={blocked}
                          style={{ left: px(h.x, g.width), top: px(h.y, g.height), width: px(h.width, g.width), height: px(h.height, g.height) }}
                          onClick={() => togglePart(h.id)}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
              <EditorFoot
                zoom={zoom}
                onZoom={setZoom}
                scale={fitted.scale}
                size={<CopyStatus teacher={view === "answer"} count={tally} width={g.width / 10} height={g.height / 10} />}
                status={shownMessage}
                hint={<EditorHint tool="calculator-display">Click a line, number, power or key to leave it for pupils to fill.</EditorHint>}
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
                summary={hidden === 0 ? "Everything shows" : `${hidden} part${hidden === 1 ? "" : "s"} for pupils`}
                help={<p className="pt-note">A part for pupils prints as a dashed box. "Pupil space (answer saved)" prints the answer in red only on the answers copy; "Pupil space (no answer)" saves nothing. A shown 0 is a value.</p>}
              >
                {parts.map((x) => (
                  <div key={x.id} className="pt-fields">
                    <span className="pt-note">
                      {x.name}
                      {x.part.text ? `: ${x.id.startsWith("key") ? keyText(x.part.text as KeyId) : x.part.text.replace(/-/g, "−")}` : ""}
                    </span>
                    {x.id.startsWith("key") ? null : stateSelect(x.id, x.part.state)}
                  </div>
                ))}
                <div className="pt-row">
                  <button type="button" disabled={blocked || parts.every((x) => x.part.state !== "hidden")} onClick={() => change("show every part", (x) => void partsOf({ ...e, document: x }).forEach((q) => q.part.state === "hidden" && editPart(x, q.id, (p) => withState(p, "shown"))))}>
                    Show every saved part
                  </button>
                </div>
              </FoldCard>
              <FoldCard tool="calculator-display" title="Display" icon={Calculator} defaultOpen summary={disp ? (r ? FORMAT_NAMES[r.format].replace(/ \(.*\)$/, "") : "Input line only") : "No display"}>
                <label className="pt-hide">
                  <input type="checkbox" disabled={blocked || (!!disp && d.keys.length === 0)} checked={!!disp} onChange={(ev) => change(ev.target.checked ? "show display" : "remove display", (x) => void (x.display = ev.target.checked ? newDisplay() : null))} />
                  Display panel
                </label>
                {displayCard}
              </FoldCard>
              <FoldCard tool="calculator-display" title="Keys" icon={Keyboard} defaultOpen summary={d.keys.length ? `${d.keys.length} keys` : "No keys"}>
                {keysCard}
              </FoldCard>
              <FoldCard
                tool="calculator-display"
                title="Layout"
                icon={Ruler}
                summary={disp ? `${disp.widthMm} mm display` : "Keys 9 × 6.5 mm"}
                help={<p className="pt-note">The display and keys print at true size; nothing is shrunk to fit. A display grows wider to hold a long line. Copy for Word carries the physical size shown under the diagram; preview zoom never changes it.</p>}
              >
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
