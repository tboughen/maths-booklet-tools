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
import { moneyGallery } from "../examples/galleryCatalogue";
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
  COIN_NAMES,
  create,
  FONT,
  forView,
  itemName,
  layout,
  MAX_ITEMS,
  MAX_TEXT,
  MAX_TOTAL_WORD,
  moveItem,
  newCoin,
  newNote,
  newSpace,
  NOTE_NAMES,
  parseFile,
  removeItem,
  renderSvg,
  replaceItem,
  setDocument,
  setFaces,
  setValue,
  SPACE_MM,
  updateItem,
  validate,
  value,
  values,
  warnings,
  type CoinName,
  type Envelope,
  type Item,
  type NoteName,
  type Value,
} from "../../packages/money-core/src";
import { LINK_PREFIX, moneyLink, parseMoneyLink } from "./links";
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
import { parseCoins, priorItems } from "./typedCoins";
import "./money-editor.css";
import { Coins, Eye, SlidersHorizontal } from "lucide-react";
const STORAGE = copyStorageKey("maths-booklet-tools:money:v1");
/** A label on the diagram: an item's label (a space's answer), or the total line's value. */
type Address = { itemId: string } | "total";
const LETTERS = "ABCDEFGHIJKL";
/** The Start from strip's pictures (campaign change 3); a first visit opens on the default four coins. */
const START_FROM = ["money-plain-all-coins", "money-how-much", "money-make-an-amount", "money-name-the-coins", "money-plain-one-note"];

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
        return { e: fresh(), recovery: raw, message: "Saved coins and notes data needs recovery. Download the original before starting afresh." };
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
    id: id ?? `money-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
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

/** The printed slot of an item: a coin's or note's label, or a space's answer. */
const slotOf = (i: Item): Value => (i.type === "space" ? i.answer : i.label);
/** What an item is, in words: "10p coin", "£5 note", "space". */
const kindWords = (i: Item) => (i.type === "coin" ? `${i.coin} coin${i.face === "heads" ? " (heads)" : ""}` : i.type === "note" ? `${i.note} note` : "space to draw a coin");
/** "Swap to" choices: every coin, every note and a space. */
const CHOICES = [...COIN_NAMES.map((c) => `coin:${c}`), ...NOTE_NAMES.map((n) => `note:${n}`), "space"];
const choiceOf = (i: Item) => (i.type === "coin" ? `coin:${i.coin}` : i.type === "note" ? `note:${i.note}` : "space");
const choiceName = (c: string) => (c === "space" ? "Space to draw a coin" : c.startsWith("coin:") ? `${c.slice(5)} coin` : `${c.slice(5)} note`);

export default function MoneyPage({ active = true }: { active?: boolean }) {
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
    [typed, setTyped] = useState(""),
    [typedError, setTypedError] = useState(""),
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
  const labelHits = g.hits.filter((h) => h.slot !== "item");
  const reach = useTargetReach(labelHits, (96 / 25.4) * fitted.scale, coarse);
  const spaceCount = values(d).filter((v) => v.show === "hidden").length;
  const tally = countPupilSpaces(values(d), (v) => v.show === "hidden", (v) => !!v.text.trim());
  const selectedItem = selected && selected !== "total" ? d.items.find((i) => i.id === selected.itemId) : undefined;
  const valueAt = (a: Address): Value | undefined => {
    if (a === "total") return d.total?.value;
    const i = d.items.find((x) => x.id === a.itemId);
    return i ? slotOf(i) : undefined;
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
    setView("pupil");
  }
  /** "item B (10p coin)": letters follow the order on the page. */
  const itemTitle = (itemId: string) => {
    const k = d.items.findIndex((i) => i.id === itemId);
    return k < 0 ? "" : `item ${LETTERS[k]} (${kindWords(d.items[k])})`;
  };
  const slotName = (a: Address) => {
    if (a === "total") return "total";
    const i = d.items.find((x) => x.id === a.itemId);
    return i?.type === "space" ? `answer in ${itemTitle(a.itemId)}` : `label of ${itemTitle(a.itemId)}`;
  };
  function choose(a: Address, anchor: HTMLElement) {
    setSelected(a);
    setBoxAnchor(anchor);
  }
  /** What pupils see of one label: one undo step. A blank label is already a space for pupils. */
  function setVisibility(a: Address, v: Visibility) {
    const l = valueAt(a);
    if (blocked || !l || l.show === v) return;
    if (v === "hidden" && !l.text) return setMessage("This label is a blank with no answer: pupils already see a space. Type the answer first.");
    commit(() => setValue(e, a === "total" ? "total" : { itemId: a.itemId }, { show: v }), visibilityStep(v, l.text || "blank label"));
  }
  /** Every label of one group at once: one undo step. Blank labels stay blank spaces. */
  function setGroup(spaces: boolean, v: Visibility) {
    commit(() => {
      const n = structuredClone(e);
      for (const i of n.document.items) {
        if ((i.type === "space") !== spaces) continue;
        const l = slotOf(i);
        // A blank has no answer to hide: it keeps its state (a printed blank, or left out).
        l.show = v === "hidden" && !l.text ? l.show : v;
      }
      return n;
    }, `${visibilityStep(v, spaces ? "all spaces" : "all labels")}`);
  }
  function clearSpaces() {
    commit(() => {
      const n = structuredClone(e);
      for (const v of values(n.document)) if (v.show === "hidden") v.show = "show";
      return n;
    }, "clear pupil spaces");
  }
  /** Swaps an item for another coin, note or a space, keeping its label. */
  function swap(item: Item, choice: string) {
    const keep = slotOf(item);
    const next: Item =
      choice === "space"
        ? { ...newSpace(item.id), answer: { ...keep } }
        : choice.startsWith("coin:")
          ? { ...newCoin(item.id, choice.slice(5) as CoinName, item.type === "coin" ? item.face : "value"), label: { ...keep } }
          : { ...newNote(item.id, choice.slice(5) as NoteName), label: { ...keep } };
    commit(() => replaceItem(e, item.id, next), `change ${LETTERS[d.items.indexOf(item)]} to ${choiceName(choice)}`);
  }
  /**
   * Draw the coins and notes typed in the box, in order, as one undo step (change 4). An item that stays the same
   * coin or note keeps its label; a changed or new one gets a blank label line for pupils. Nothing is added up.
   */
  function drawTyped(text: string) {
    const read = parseCoins(text, MAX_ITEMS);
    if (typeof read === "string") return setTypedError(read);
    setTypedError("");
    const ok = commit(() => {
      const n = structuredClone(e);
      const priors = priorItems(d.items, read);
      n.document.items = read.map((t, k) => {
        const id = `m${k + 1}`,
          old = priors[k];
        if (t.type === "space") return old?.type === "space" ? { ...old, id } : newSpace(id);
        const same = old && old.type === t.type && (t.type === "coin" ? old.type === "coin" && old.coin === t.coin : old.type === "note" && old.note === t.note);
        const label = same ? slotOf(old) : value();
        return t.type === "coin" ? { ...newCoin(id, t.coin, old?.type === "coin" ? old.face : "value"), label } : { ...newNote(id, t.note), label };
      });
      return n;
    }, `draw ${read.length} item${read.length === 1 ? "" : "s"}`);
    if (ok) {
      setSelected(null);
      setBoxAnchor(null);
    }
  }
  /** What a label showed before this visit to its field typed anything, so a pupil space retyped stays one. */
  const visitShow = useRef<Visibility | null>(null);
  // The box closes when its label goes (a removed item, a removed total, a new diagram, or Reset).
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
        setMessage("Saved coins and notes data changed in another tab. Download its data before replacing it.");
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
        const incoming = parseMoneyLink(location.href);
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
  const coinCount = d.items.filter((i) => i.type === "coin").length;
  const headsCount = d.items.filter((i) => i.type === "coin" && i.face === "heads").length;
  const labelGroups = [
    { spaces: false, name: "Coin and note labels", shows: d.items.filter((i) => i.type !== "space").map((i) => slotOf(i).show) },
    { spaces: true, name: "Answers in spaces", shows: d.items.filter((i) => i.type === "space").map((i) => slotOf(i).show) },
  ];
  const itemBox = selectedItem && (
    <>
      <div className="pt-fields">
        <label>
          {selectedItem.type === "space" ? "Answer" : "Label"}
          <DraftField
            key={`${selectedItem.id}-label`}
            onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
            label={`Text of the ${slotName({ itemId: selectedItem.id })}`}
            value={slotOf(selectedItem).text}
            maxLength={MAX_TEXT}
            disabled={blocked}
            onFocus={() => (visitShow.current = null)}
            onCommit={(v) => {
              const was = (visitShow.current ??= slotOf(selectedItem).show);
              return commit(() => setValue(e, { itemId: selectedItem.id }, { text: v, show: v.trim() && was === "hidden" ? "hidden" : undefined }), "change label");
            }}
          />
        </label>
        <label>
          Item
          <select aria-label={`What ${itemTitle(selectedItem.id)} is`} value={choiceOf(selectedItem)} disabled={blocked} onChange={(ev) => swap(selectedItem, ev.target.value)}>
            {CHOICES.map((c) => (
              <option key={c} value={c}>
                {choiceName(c)}
              </option>
            ))}
          </select>
        </label>
        {selectedItem.type === "coin" && (
          <label>
            Side
            <select
              aria-label={`Side of ${itemTitle(selectedItem.id)}`}
              value={selectedItem.face}
              disabled={blocked}
              onChange={(ev) => commit(() => updateItem(e, selectedItem.id, (i) => void ((i as typeof selectedItem).face = ev.target.value as typeof selectedItem.face)), "turn coin over")}
            >
              <option value="value">Value side</option>
              <option value="heads">Heads</option>
            </select>
          </label>
        )}
        {selectedItem.type === "space" && (
          <label>
            Size (mm)
            <select
              aria-label={`Size of ${itemTitle(selectedItem.id)}`}
              value={selectedItem.sizeMm}
              disabled={blocked}
              onChange={(ev) => commit(() => updateItem(e, selectedItem.id, (i) => void ((i as typeof selectedItem).sizeMm = Number(ev.target.value))), "change space size")}
            >
              {Array.from({ length: (SPACE_MM.max - SPACE_MM.min) / 2 + 1 }, (_, k) => SPACE_MM.min + k * 2).map((mm) => (
                <option key={mm} value={mm}>
                  {mm}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {selectedItem.type !== "space" && slotOf(selectedItem).text !== itemName(selectedItem) && (
        <div className="md-options-actions">
          <button
            type="button"
            disabled={blocked}
            onClick={() => commit(() => setValue(e, { itemId: selectedItem.id }, { text: itemName(selectedItem), show: slotOf(selectedItem).show === "omit" ? "show" : undefined }), "label with its value")}
          >
            Label it {itemName(selectedItem)}
          </button>
        </div>
      )}
      <div className="md-options-actions">
        <button type="button" disabled={blocked || d.items[0]?.id === selectedItem.id} onClick={() => commit(() => moveItem(e, selectedItem.id, -1), "move left")}>
          Move left
        </button>
        <button type="button" disabled={blocked || d.items.at(-1)?.id === selectedItem.id} onClick={() => commit(() => moveItem(e, selectedItem.id, 1), "move right")}>
          Move right
        </button>
        {d.items.length > 1 && (
          <button
            type="button"
            disabled={blocked}
            onClick={() => {
              if (commit(() => removeItem(e, selectedItem.id), `remove ${kindWords(selectedItem)}`)) setSelected(null);
            }}
          >
            Remove
          </button>
        )}
      </div>
      {!slotOf(selectedItem).text && slotOf(selectedItem).show === "show" && (
        <p className="pt-note">{selectedItem.type === "space" ? "An empty space for pupils to draw in." : "This label is a blank with no answer: pupils already see a space."}</p>
      )}
    </>
  );
  return (
    <FieldErrors.Provider value={fieldErrorContext}>
      <div className="app-shell booklet-editor pt-editor money-editor">
        <main className="main-content" id={active ? "main-content" : undefined} tabIndex={-1}>
          <PageHeading title="Coins and notes" description="Draw UK coins at actual size and notes, value side or heads, with labels and totals left blank or hidden for pupils.">
            <ResourceSaveStatus text={saveState} />
          </PageHeading>
          <section className="workspace">
            <Panel className="editor-card">
              <EditorToolbar
                examples={
                  <ExampleGallery
                    examples={moneyGallery}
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
                menuId="money-downloads"
                menuOpen={menu}
                onMenuChange={setMenu}
              />
              <EditorDownloadMenu
                wordHelp
                id="money-downloads"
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
                  link: { action: () => navigator.clipboard.writeText(moneyLink(e, location.href)), disabled: blocked, success: "Editable link copied." },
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
                tool="money"
                examples={moneyGallery}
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
                  <div className="pt-resource" data-testid="money-resource" style={{ width: ((g.width * 96) / 25.4) * fitted.scale, height: ((g.height * 96) / 25.4) * fitted.scale }}>
                    <div className="pt-art" dangerouslySetInnerHTML={{ __html: previewArt(renderSvg(displayed), e, view === "answer") }} />
                    {g.hits
                      .filter((h) => h.slot === "item" && h.itemId)
                      .map((h) => {
                        const item = d.items.find((i) => i.id === h.itemId);
                        if (!item || item.type === "space") return null;
                        return (
                          <button
                            key={`item-${h.itemId}`}
                            type="button"
                            className={`money-item-hit${item.type === "note" ? " money-note-hit" : ""}`}
                            aria-label={`Edit ${itemTitle(item.id)}`}
                            aria-pressed={selected !== null && selected !== "total" && selected.itemId === item.id && boxAnchor !== null}
                            disabled={blocked}
                            style={{ left: px(h.x, g.width), top: px(h.y, g.height), width: px(h.width, g.width), height: px(h.height, g.height) }}
                            onClick={(ev) => choose({ itemId: item.id }, ev.currentTarget)}
                          />
                        );
                      })}
                    {labelHits.map((h, k) => {
                      const a: Address = h.slot === "total" || !h.itemId ? "total" : { itemId: h.itemId },
                        v = valueAt(a),
                        key = `${h.itemId ?? "total"}:${h.slot}`;
                      if (!v) return null;
                      return (
                        <LabelHit
                          key={key}
                          what={`the ${slotName(a)}`}
                          state={v.show}
                          text={v.text}
                          selected={a === "total" ? selected === "total" : selected !== null && selected !== "total" && selected.itemId === a.itemId}
                          boxOpen={boxAnchor !== null}
                          pupilView={view === "pupil"}
                          tipId="money-quick-tip"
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
                    <QuickTip id="money-quick-tip" tip={tip && !boxAnchor ? tip : null} />
                  </div>
                  {boxAnchor && selected && selectedValue && (
                    <OptionsBox
                      anchor={boxAnchor}
                      anchorKey={selected === "total" ? "total" : selected.itemId}
                      focusField={!coarse}
                      title={selected === "total" ? "The total line" : `${itemTitle(selected.itemId).replace(/^./, (c) => c.toUpperCase())}`}
                      onClose={() => setBoxAnchor(null)}
                    >
                      <VisibilitySwitch name="What pupils see" caption="What pupils see" value={selectedValue.show} disabled={blocked} onChange={(v) => setVisibility(selected, v)} />
                      {selected === "total" && d.total ? (
                        <>
                          <div className="pt-fields">
                            <label>
                              Answer
                              <DraftField
                                key="total-value"
                                onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
                                label="Text of the total"
                                value={d.total.value.text}
                                maxLength={MAX_TEXT}
                                disabled={blocked}
                                onFocus={() => (visitShow.current = null)}
                                onCommit={(v) => {
                                  const was = (visitShow.current ??= d.total!.value.show);
                                  return commit(() => setValue(e, "total", { text: v, show: v.trim() && was === "hidden" ? "hidden" : undefined }), "change total");
                                }}
                              />
                            </label>
                          </div>
                          <p className="pt-note">Type the answer yourself: the total is never added up for you.</p>
                        </>
                      ) : (
                        itemBox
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
                hint={<EditorHint tool="money">Click a coin, note or label to change it. Double-click a label for a pupil space.</EditorHint>}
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
            <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Coins and notes settings">
              <ReturnToDiagram />
              <FoldCard
                tool="money"
                title="What pupils see"
                icon={Eye}
                defaultOpen
                summary={spaceCount === 0 ? "Every label shows" : `${spaceCount} pupil space${spaceCount === 1 ? "" : "s"}`}
                help={
                  <p className="pt-note">
                    Pupil space: a blank for pupils to fill in; the answers copy shows the label. Leave out: nothing prints, not even a blank, in either copy. An empty label is a blank
                    with no answer, and is always a space.
                  </p>
                }
              >
                {labelGroups.map((group) => {
                  const common = commonVisibility(group.shows);
                  return common ? <VisibilitySwitch key={group.name} name={group.name} caption={group.name} value={common} disabled={blocked} onChange={(v) => setGroup(group.spaces, v)} /> : null;
                })}
                {d.total && <VisibilitySwitch name="Total" caption="Total" value={d.total.value.show} disabled={blocked} onChange={(v) => setVisibility("total", v)} />}
                <PupilSpaceHint count={spaceCount} disabled={blocked} onClear={clearSpaces}>
                  Double-click a label for a pupil space.
                </PupilSpaceHint>
              </FoldCard>
              <FoldCard tool="money" title="Coins and notes" icon={Coins} defaultOpen summary={`${d.items.length} item${d.items.length === 1 ? "" : "s"}${headsCount ? `, ${headsCount} heads` : ""}${d.total ? " · total line" : ""}`}>
                <form
                  className="money-type"
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    drawTyped(typed);
                  }}
                >
                  <label>
                    Type the coins
                    <input
                      aria-label="Type the coins"
                      value={typed}
                      maxLength={120}
                      placeholder={d.items.map((i) => (i.type === "space" ? "?" : itemName(i))).join(" ")}
                      disabled={blocked}
                      aria-invalid={typedError ? true : undefined}
                      aria-describedby={typedError ? "money-typed-error" : undefined}
                      onChange={(ev) => {
                        setTyped(ev.target.value);
                        setTypedError("");
                      }}
                    />
                  </label>
                  <button type="submit" disabled={blocked || !typed.trim()}>
                    Draw
                  </button>
                </form>
                {typedError ? (
                  <p id="money-typed-error" className="pt-error" role="alert">
                    {typedError}
                  </p>
                ) : (
                  <p className="pt-note">In order, such as 20p 10p 5p or £5 £1 ?, where ? is a space to draw a coin.</p>
                )}
                <label className="pt-hide">
                  <input
                    type="checkbox"
                    disabled={blocked}
                    checked={!!d.total}
                    onChange={(ev) => commit(() => setDocument(e, { total: ev.target.checked ? { word: "Total", value: value() } : undefined }), ev.target.checked ? "add total line" : "remove total line")}
                  />
                  Total line
                </label>
                {d.total && (
                  <div className="pt-fields">
                    <label>
                      Word
                      <DraftField
                        key="total-word"
                        label="Total line word"
                        value={d.total.word}
                        maxLength={MAX_TOTAL_WORD}
                        disabled={blocked}
                        onCommit={(v) =>
                          commit(() => {
                            if (!v.trim()) throw Error("Type a word for the total line, such as Total.");
                            return setDocument(e, { total: { ...d.total!, word: v.trim() } });
                          }, "change total word")
                        }
                      />
                    </label>
                    <label>
                      Answer
                      <DraftField
                        key="total-answer"
                        label="Total answer"
                        value={d.total.value.text}
                        maxLength={MAX_TEXT}
                        disabled={blocked}
                        onFocus={() => (visitShow.current = null)}
                        onCommit={(v) => {
                          const was = (visitShow.current ??= d.total!.value.show);
                          return commit(() => setValue(e, "total", { text: v, show: v.trim() && was === "hidden" ? "hidden" : undefined }), "change total");
                        }}
                      />
                    </label>
                  </div>
                )}
                <ul className="money-rows" aria-label="Coins and notes in order">
                  {d.items.map((item, k) => (
                    <li key={item.id}>
                      <span className="money-row-letter">{LETTERS[k]}</span>
                      <span className="money-row-kind">{kindWords(item)}</span>
                      {d.items.length > 1 && (
                        <button
                          type="button"
                          className="money-row-remove"
                          aria-label={`Remove ${LETTERS[k]}`}
                          title={`Remove ${LETTERS[k]} (${kindWords(item)})`}
                          disabled={blocked}
                          onClick={() => {
                            if (commit(() => removeItem(e, item.id), `remove ${kindWords(item)}`)) setSelected(null);
                          }}
                        >
                          ×
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                <div className="pt-row">
                  <button type="button" disabled={blocked || d.items.length >= MAX_ITEMS} onClick={() => commit(() => addItem(e, newCoin("m1")), "add coin")}>
                    Add a coin
                  </button>
                  <button type="button" disabled={blocked || d.items.length >= MAX_ITEMS} onClick={() => commit(() => addItem(e, newNote("m1")), "add note")}>
                    Add a note
                  </button>
                  <button type="button" disabled={blocked || d.items.length >= MAX_ITEMS} onClick={() => commit(() => addItem(e, newSpace("m1")), "add space")}>
                    Add a space
                  </button>
                </div>
                <p className="pt-note">Click a coin or note on the drawing to swap, turn over, move or label it. Coins print at actual size. Nothing is ever added up for you.</p>
              </FoldCard>
              <FoldCard
                tool="money"
                title="More options"
                icon={SlidersHorizontal}
                summary={`${d.print === "colour" ? "Colour" : "Black and white"}, notes ${d.notes === "actual" ? "actual size" : "smaller"}`}
                help={
                  <>
                    <p className="pt-note">
                      Up to {MAX_ITEMS} coins, notes and spaces. Coins are always actual size; notes are actual size or smaller, marked "Not actual size". Nothing is ever worked out
                      for you: type a total's answer yourself.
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
                      <option value="colour">Colour (for the board)</option>
                    </select>
                  </label>
                  <label>
                    Notes
                    <select aria-label="Notes" value={d.notes} disabled={blocked} onChange={(ev) => commit(() => setDocument(e, { notes: ev.target.value as typeof d.notes }), "change note size")}>
                      <option value="actual">Actual size</option>
                      <option value="small">Smaller (not actual size)</option>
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
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((v) => (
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
                  Letters A, B, C under each item
                </label>
                {coinCount > 0 && (
                  <div className="pt-row" role="group" aria-label="Coin sides">
                    <button type="button" disabled={blocked || headsCount === 0} onClick={() => commit(() => setFaces(e, "value"), "all value side")}>
                      All value side
                    </button>
                    <button type="button" disabled={blocked || headsCount === coinCount} onClick={() => commit(() => setFaces(e, "heads"), "all heads")}>
                      All heads
                    </button>
                    <button type="button" disabled={blocked || coinCount < 2} onClick={() => commit(() => setFaces(e, ["value", "heads"]), "mix heads and tails")}>
                      Mix heads and tails
                    </button>
                  </div>
                )}
                <p className="pt-note">Heads shows a plain profile and the year, with no value.</p>
              </FoldCard>
            </aside>
          </section>
          {recovery !== null && (
            <section className="panel-card pt-recovery" role="alert">
              <h2>Protect saved data</h2>
              <p>{message}</p>
              <button
                onClick={() => {
                  downloadBlob(new Blob([recovery], { type: "application/json" }), downloadName("money", "json", { recovery: true }));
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
