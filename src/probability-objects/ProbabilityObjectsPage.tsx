import { EditorHint } from "../site/EditorHint";
import { downloadName } from "../export/filenames";
import { useTitleNote } from "../site/TitleNote";
import { useWorkedNotes } from "../site/WorkedNotes";
import { WORKED_STEP, withWorkedNotes } from "../site/workedNotesData";
import { answerSize, previewArt, workedIssue } from "../export/worked";
import { workedOf } from "../../packages/envelope-core/src/worked";
import { TITLE_NOTE_STEP, withAbout } from "../site/titleNoteData";
import { aboutOf } from "../../packages/envelope-core/src/about";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useResourceFit } from "../site/useResourceFit";
import { ExampleGallery, ReturnToDiagram } from "../examples/ExampleGallery";
import { probabilityObjectsGallery } from "../examples/galleryCatalogue";
import { StartFromStrip } from "../examples/StartFromStrip";
import { LiveText, LiveTypingField } from "../probability-tree/LiveText";
import { liveEditSession } from "../editor-kit/liveField";
import { listOf, setCounters, setFaces, setSectors } from "./typeLists";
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
  addObject,
  addSector,
  canonical,
  create,
  DICE_MM,
  FILL_NAMES,
  FILLS,
  forView,
  labels,
  layout,
  MAX_CAPTION,
  MAX_COUNTERS,
  MAX_FACES,
  MAX_GROUPS,
  MAX_OBJECTS,
  MAX_SECTORS,
  MIN_SECTORS,
  MAX_TEXT,
  moveObject,
  parseFile,
  removeObject,
  removeSector,
  renderSvg,
  sectorAngles,
  setLabel,
  slotValue,
  SPINNER_MM,
  updateObject,
  validate,
  value,
  warnings,
  type Envelope,
  type Fill,
  type ProbabilityObject,
  type Slot,
} from "../../packages/probability-objects-core/src";
import { LINK_PREFIX, parseProbabilityObjectsLink, probabilityObjectsLink } from "./links";
import { copyWord, downloadEditable, downloadImage, printPng, downloadBoth } from "./export";
import { handleUndoKeys, useDocumentHistory, redoLabel as redoStepName, undoLabel as undoStepName, stepName, exampleStep } from "../editor-kit";
import "../site/settings-kit.css";
import { FoldCard } from "../site/CardHelp";
import { useMoreBelow } from "../site/useMoreBelow";
import { OptionsBox } from "../site/OptionsBox";
import { VisibilitySwitch } from "../site/VisibilitySwitch";
import { LabelHit, PupilSpaceHint, QuickTip } from "../site/LabelTargets";
import { useCoarsePointer, useQuickTip, useTargetReach } from "../site/labelTargetHooks";
import { commonVisibility, visibilityStep, type Visibility } from "../editor-kit/visibility";
import { FONT } from "../../packages/function-machine-core/src/maths-text";
import { Eye, Shapes, SlidersHorizontal } from "lucide-react";
const STORAGE = copyStorageKey("maths-booklet-tools:probability-objects:v1");
/** A label on the diagram: its object and its place on the object. */
type Address = { object: string; slot: Slot };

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
        return { e: fresh(), recovery: raw, message: "Saved spinners, dice and bags data needs recovery. Download the original before starting afresh." };
      }
    }
  } catch {
    return { e: fresh(), recovery: null, message: "Device storage is unavailable. Save an editable file to keep your work." };
  }
  return { e: fresh(), recovery: null, message: "" };
}

/**
 * Every field here is live (campaign change 2): applied as typed, one undo step per visit, the reason under the
 * field when the text cannot be used. `onCommit` returns false after its commit refused the change; the commit
 * then throws while typing, so the reason shows under the field.
 */
function DraftField({ onCommit, inputMode, ...rest }: {
  id?: string;
  label: string;
  value: string;
  onCommit: (value: string) => boolean;
  disabled?: boolean;
  maxLength: number;
  className?: string;
  inputMode?: "decimal" | "text";
  onHistory?: (event: ReactKeyboardEvent<HTMLInputElement>) => boolean;
}) {
  return (
    <LiveTypingField
      {...rest}
      inputMode={inputMode}
      onCommit={(v) => {
        if (!onCommit(v)) throw Error("That label cannot be used.");
      }}
    />
  );
}

/** The Start from strip's pictures (campaign change 3); a first visit opens on a fair spinner, already a finished example. */
const START_FROM = ["po-plain-spinner-4", "po-plain-spinner-5", "po-plain-spinner-unequal", "po-plain-dice", "po-plain-bag-two", "po-two-spinners"];

const TYPE_NAMES: Record<ProbabilityObject["type"], string> = { spinner: "spinner", dice: "dice", bag: "bag" };
const SLOT_NAMES = { sector: "sector", face: "face", group: "group of counters" } as const;
const CUBE_FACES = ["front face", "top face", "right face"];

/** A number typed in a field: refused unless it is a number within its limits. */
function readNumber(text: string, min: number, max: number, what: string): number {
  const v = Number(text.trim());
  if (!text.trim() || !Number.isFinite(v)) throw Error(`Enter a number for ${what}.`);
  if (v < min || v > max) throw Error(`${what[0].toUpperCase()}${what.slice(1)} is ${min} to ${max}.`);
  return v;
}

export default function ProbabilityObjectsPage({ active = true }: { active?: boolean }) {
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
  const selectedObject = selected ? d.objects.find((o) => o.id === selected.object) : undefined;
  let selectedValue: ReturnType<typeof slotValue> | undefined;
  try {
    selectedValue = selectedObject && selected ? slotValue(selectedObject, selected.slot) : undefined;
  } catch {
    selectedValue = undefined;
  }
  const slotIndex = (slot: string) => Number(slot.split(":")[1]);
  const stackRef = useMoreBelow<HTMLElement>();
  const quick = useQuickTip(),
    tip = quick.tip;
  const coarse = useCoarsePointer();
  const reach = useTargetReach(g.hits, (96 / 25.4) * fitted.scale, coarse);
  const spaceCount = d.objects.reduce((n, o) => n + labels(o).filter((v) => v.show === "hidden").length, 0);
  const tally = countPupilSpaces(d.objects.flatMap((o) => labels(o)), (v) => v.show === "hidden", (v) => !!v.text.trim());

  const shownMessage = message;
  const [startedFrom, setStartedFrom] = useState<{ id: string; e: Envelope } | null>(null);
  /** What pupils saw of the label when the teacher came into its field: a pupil space retyped stays a pupil space. */
  const visitShow = useRef<Visibility | null>(null);
  /** The diagram when a list field's visit began: the list is applied to it, so typing never loses labels on the way. */
  const visitBase = useRef<Envelope | null>(null);
  function commit(next: Envelope | (() => Envelope), label?: string): boolean {
    if (recovery !== null) return false;
    try {
      const valid = validate(typeof next === "function" ? next() : next);
      documentHistory.commit(valid, label);
      setMessage("");
      return true;
    } catch (err) {
      // A live field's change shows its reason under the field instead (campaign change 2).
      if (liveEditSession() !== null) throw err;
      setMessage(err instanceof Error ? err.message : String(err));
      return false;
    }
  }
  /** One undoable change to an object's settings. */
  function change(objectId: string, label: string, update: (o: ProbabilityObject) => void) {
    if (blocked) return false;
    return commit(() => updateObject(e, objectId, update), label);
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
  const objectName = (objectId: string) => {
    const o = d.objects.find((x) => x.id === objectId);
    if (!o) return "";
    const same = d.objects.filter((x) => x.type === o.type);
    return same.length > 1 ? `${TYPE_NAMES[o.type]} ${same.indexOf(o) + 1}` : TYPE_NAMES[o.type];
  };
  const slotName = (a: Address) => {
    const o = d.objects.find((x) => x.id === a.object),
      [kind] = a.slot.split(":") as [keyof typeof SLOT_NAMES],
      i = slotIndex(a.slot);
    const where = o?.type === "dice" && o.view === "cube" ? CUBE_FACES[i] : `${SLOT_NAMES[kind]} ${i + 1}`;
    return `${objectName(a.object)}, ${where}`;
  };
  function choose(a: Address, anchor: HTMLElement) {
    setSelected(a);
    setBoxAnchor(anchor);
  }
  const valueAt = (a: Address) => {
    const o = d.objects.find((x) => x.id === a.object);
    try {
      return o ? slotValue(o, a.slot) : undefined;
    } catch {
      return undefined;
    }
  };
  /** What pupils see of one label: one undo step. A blank label is already a space for pupils. */
  function setVisibility(a: Address, v: Visibility) {
    const l = valueAt(a);
    if (blocked || !l || l.show === v) return;
    if (v === "hidden" && !l.text) return setMessage("This label is a blank with no answer: pupils already see a space. Type the answer first.");
    commit(() => setLabel(e, a.object, a.slot, { show: v }), visibilityStep(v, l.text || "blank label"));
  }
  /** Every label on one kind of object at once: one undo step. Blank labels stay blank spaces. */
  function setKind(type: ProbabilityObject["type"], v: Visibility) {
    commit(() => {
      const n = structuredClone(e);
      for (const o of n.document.objects) if (o.type === type) for (const l of labels(o)) l.show = v === "hidden" && !l.text ? "show" : v;
      return n;
    });
  }
  function clearSpaces() {
    commit(() => {
      const n = structuredClone(e);
      for (const o of n.document.objects) for (const l of labels(o)) if (l.show === "hidden") l.show = "show";
      return n;
    }, "clear pupil spaces");
  }
  // The box closes when its label goes (a removed sector or object, a new diagram, or Reset).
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
        setMessage("Saved spinners, dice and bags data changed in another tab. Download its data before replacing it.");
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
        const incoming = parseProbabilityObjectsLink(location.href);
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
  /** A number field that applies on Enter or leaving, refusing values outside its limits. */
  const numberField = (o: ProbabilityObject, label: string, current: number, min: number, max: number, set: (o: ProbabilityObject, v: number) => void, where = "") => (
    <label>
      {label}
      <DraftField
        key={`${o.id}-${label}-${where}`}
        label={`${objectName(o.id)}: ${label}`}
        value={String(Math.round(current * 100) / 100)}
        maxLength={6}
        inputMode="decimal"
        disabled={blocked}
        onCommit={(text) => {
          const v = readNumber(text, min, max, label.toLowerCase().replace(/ \(.*\)$/, ""));
          return change(o.id, `change ${label.toLowerCase()}`, (x) => set(x, v));
        }}
      />
    </label>
  );
  const captionField = (o: ProbabilityObject) => (
    <label>
      Caption
      <DraftField
        key={`${o.id}-caption`}
        label={`${objectName(o.id)}: caption`}
        value={o.caption}
        maxLength={MAX_CAPTION}
        disabled={blocked}
        onCommit={(text) => change(o.id, "change caption", (x) => void (x.caption = text.trim()))}
      />
    </label>
  );
  const fillSelect = (label: string, current: Fill, set: (f: Fill) => void) => (
    <label>
      {label}
      <select aria-label={label} value={current} disabled={blocked} onChange={(ev) => set(ev.target.value as Fill)}>
        {FILLS.map((f) => (
          <option key={f} value={f}>
            {FILL_NAMES[f]}
          </option>
        ))}
      </select>
    </label>
  );
  const emptySelect = (o: Extract<ProbabilityObject, { emptyLabels: unknown }>) => (
    <label>
      Empty labels
      <select
        aria-label={`${objectName(o.id)}: empty labels`}
        value={o.emptyLabels}
        disabled={blocked}
        onChange={(ev) => change(o.id, "change empty labels", (x) => void ((x as typeof o).emptyLabels = ev.target.value as typeof o.emptyLabels))}
      >
        <option value="blank">Dotted line</option>
        <option value="none">Nothing</option>
      </select>
    </label>
  );

  /** Type the labels as one list (campaign change 4): "A, B, B, C" for a spinner, "3 R, 2 B" for a bag. */
  const listField = (o: ProbabilityObject) => {
    const [name, hint, set] =
      o.type === "spinner"
        ? (["Sectors", "A, B, B, C", setSectors] as const)
        : o.type === "dice"
          ? (["Faces", o.view === "cube" ? "front, top, right: 3, 1, 2" : "1, 2, 3, 4, 5, 6", setFaces] as const)
          : (["Counters", "3 R, 2 B", setCounters] as const);
    return (
      <label className="type-list">
        {name}, in order
        <LiveText
          id={`po-list-${o.id}`}
          label={`${objectName(o.id)}: ${name.toLowerCase()}`}
          placeholder={hint}
          value={listOf(o)}
          maxLength={240}
          disabled={blocked}
          onVisitStart={() => (visitBase.current = history.present)}
          apply={(text) => {
            const base = visitBase.current ?? e;
            commit(() => set(base, o.id, text), `change ${name.toLowerCase()}`);
          }}
        />
      </label>
    );
  };
  const titleNote = useTitleNote({ active, about: aboutOf(e), disabled: blocked, onSave: (about) => commit(withAbout(e, about), TITLE_NOTE_STEP) });
  const worked = useWorkedNotes({ active, notes: workedOf(e), size: answerSize(answerSvg), disabled: blocked, onSave: (notes) => commit(withWorkedNotes(e, notes), WORKED_STEP) });
  const selectedSector = selectedObject?.type === "spinner" && selected ? selectedObject.sectors[slotIndex(selected.slot)] : undefined;
  const selectedGroup = selectedObject?.type === "bag" && selected ? selectedObject.groups[slotIndex(selected.slot)] : undefined;
  return (
    <div className="app-shell booklet-editor pt-editor po-editor">
      <main className="main-content" id={active ? "main-content" : undefined} tabIndex={-1}>
        <PageHeading title="Spinners, dice and bags" description="Draw spinners with equal or unequal sectors, dice and bags of counters, with labels left blank or hidden for pupils.">
          <ResourceSaveStatus text={saveState} />
        </PageHeading>
        <section className="workspace">
          <Panel className="editor-card">
            <EditorToolbar
              examples={
                <ExampleGallery
                  examples={probabilityObjectsGallery}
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
              menuId="po-downloads"
              menuOpen={menu}
              onMenuChange={setMenu}
            />
            <EditorDownloadMenu
              wordHelp
              id="po-downloads"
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
                  action: () => navigator.clipboard.writeText(probabilityObjectsLink(e, location.href)),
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
              tool="probability-objects"
              examples={probabilityObjectsGallery}
              ids={START_FROM}
              current={startedFrom && canonical(startedFrom.e) === canonical(e) ? startedFrom.id : null}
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
                  data-testid="probability-objects-resource"
                  style={{ width: ((g.width * 96) / 25.4) * fitted.scale, height: ((g.height * 96) / 25.4) * fitted.scale }}
                >
                  <div className="pt-art" dangerouslySetInnerHTML={{ __html: previewArt(renderSvg(displayed), e, view === "answer") }} />
                  {g.hits.map((h, k) => {
                    const a = { object: h.objectId, slot: h.slot },
                      v = valueAt(a),
                      key = `${h.objectId}:${h.slot}:${k}`;
                    if (!v) return null;
                    return (
                      <LabelHit
                        key={key}
                        what={`the ${slotName(a)}`}
                        state={v.show}
                        text={v.text}
                        selected={selected?.object === h.objectId && selected.slot === h.slot}
                        boxOpen={boxAnchor !== null}
                        pupilView={view === "pupil"}
                        tipId="po-quick-tip"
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
                  <QuickTip id="po-quick-tip" tip={tip && !(boxAnchor && selected && tip.key.startsWith(`${selected.object}:${selected.slot}:`)) ? tip : null} />
                </div>
                {boxAnchor && selected && selectedObject && selectedValue && (
                  <OptionsBox
                    anchor={boxAnchor}
                    anchorKey={`${selected.object}:${selected.slot}`}
                    focusField={!coarse}
                    title={`The ${slotName(selected)}`}
                    onClose={() => setBoxAnchor(null)}
                  >
                    <VisibilitySwitch name="What pupils see" caption="What pupils see" value={selectedValue.show} disabled={blocked} onChange={(v) => setVisibility(selected, v)} />
                    <div className="pt-fields">
                      <label>
                        Label
                        <LiveText
                          key={`${selected.object}-${selected.slot}`}
                          id={`po-box-${selected.object}-${selected.slot.replace(":", "-")}`}
                          onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
                          label={`Text of the ${slotName(selected)}`}
                          value={selectedValue.text}
                          maxLength={MAX_TEXT}
                          disabled={blocked}
                          onVisitStart={() => (visitShow.current = selectedValue.show)}
                          apply={(v) => {
                            // Blank, zero and pupil-space states stay as they were when the field was entered.
                            const start = visitShow.current ?? selectedValue.show;
                            const show = v.trim() ? start : start === "hidden" ? "show" : start;
                            commit(() => setLabel(e, selected.object, selected.slot, { text: v, show }), "change label");
                          }}
                        />
                      </label>
                    </div>
                  {selectedSector && selectedObject.type === "spinner" && (
                    <>
                      <div className="pt-fields">
                        {fillSelect("Sector fill", selectedSector.fill, (f) =>
                          change(selectedObject.id, "change sector fill", (x) => void ((x as typeof selectedObject).sectors[slotIndex(selected.slot)].fill = f)),
                        )}
                        <label>
                          Angle (°)
                          <DraftField
                            key={`${selected.object}-${selected.slot}-angle-${selectedSector.angle}`}
                            label="Sector angle"
                            value={selectedSector.angle === null ? "" : String(selectedSector.angle)}
                            maxLength={6}
                            inputMode="decimal"
                            disabled={blocked || selectedObject.shape === "polygon"}
                            onCommit={(text) => {
                              const angle = text.trim() ? readNumber(text, 1, 359, "a sector angle") : null;
                              return change(selectedObject.id, "change sector angle", (x) => void ((x as typeof selectedObject).sectors[slotIndex(selected.slot)].angle = angle));
                            }}
                          />
                        </label>
                      </div>
                      <p className="pt-note">
                        Leave the angle empty to share what is left equally (now {Math.round(sectorAngles(selectedObject)[slotIndex(selected.slot)] * 100) / 100}°).
                      </p>
                      <div className="md-options-actions">
                        <button type="button" disabled={blocked || selectedObject.sectors.length >= MAX_SECTORS} onClick={() => commit(() => addSector(e, selectedObject.id, slotIndex(selected.slot)), "add sector")}>
                          Add a sector after it
                        </button>
                        <button
                          type="button"
                          disabled={blocked || selectedObject.sectors.length <= MIN_SECTORS}
                          onClick={() => {
                            if (commit(() => removeSector(e, selectedObject.id, slotIndex(selected.slot)), "remove sector")) setSelected(null);
                          }}
                        >
                          Remove this sector
                        </button>
                      </div>
                    </>
                  )}
                  {selectedGroup && selectedObject.type === "bag" && (
                    <>
                      <div className="pt-fields">
                        {fillSelect("Counter fill", selectedGroup.fill, (f) =>
                          change(selectedObject.id, "change counter fill", (x) => void ((x as typeof selectedObject).groups[slotIndex(selected.slot)].fill = f)),
                        )}
                        {numberField(selectedObject, "Counters", selectedGroup.count, 1, MAX_COUNTERS, (x, v) => void ((x as typeof selectedObject).groups[slotIndex(selected.slot)].count = Math.round(v)), selected.slot)}
                      </div>
                      <div className="md-options-actions">
                        <button
                          type="button"
                          disabled={blocked || selectedObject.groups.length <= 1}
                          onClick={() => {
                            if (change(selectedObject.id, "remove group", (x) => void (x as typeof selectedObject).groups.splice(slotIndex(selected.slot), 1))) setSelected(null);
                          }}
                        >
                          Remove this group
                        </button>
                      </div>
                    </>
                  )}
                    {!selectedValue.text && <p className="pt-note">This label is a blank with no answer: pupils already see a space.</p>}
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
              hint={<EditorHint tool="probability-objects">Click a sector, face or counter to type its label. Double-click it for a pupil space.</EditorHint>}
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
          <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Spinners, dice and bags settings">
            <ReturnToDiagram />
            {/* One column (the usability pilot, rolled out 22 Nov 2026): the main cards open, the rarer groups folded. */}
            <FoldCard
              tool="probability-objects"
              title="What pupils see"
              icon={Eye}
              defaultOpen
              summary={spaceCount === 0 ? "Every label shows" : `${spaceCount} pupil space${spaceCount === 1 ? "" : "s"}`}
              help={
                <>
                  <p className="pt-note">Pupil space: a blank for pupils to fill in; the answers copy shows the label. Leave out: nothing prints, not even a blank, in either copy.</p>
                  <p className="pt-note">An empty label is a blank with no answer, and is always a space. Write colours as words or letters (Red, R) and give them different fills, so they read in black and white.</p>
                </>
              }
            >
              {(["spinner", "dice", "bag"] as const).map((type) => {
                const shows = d.objects.filter((o) => o.type === type).flatMap((o) => labels(o).map((v) => v.show));
                const value = commonVisibility(shows);
                const name = { spinner: "Spinner sectors", dice: "Dice faces", bag: "Counters" }[type];
                return value ? <VisibilitySwitch key={type} name={name} caption={name} value={value} disabled={blocked} onChange={(v) => setKind(type, v)} /> : null;
              })}
              <PupilSpaceHint count={spaceCount} disabled={blocked} onClear={clearSpaces}>
                Double-click a sector, face or counter for a pupil space.
              </PupilSpaceHint>
            </FoldCard>
            <FoldCard
              tool="probability-objects"
              title="Objects"
              icon={Shapes}
              defaultOpen
              summary={d.objects.map((o) => objectName(o.id)).join(", ")}
            >
              {d.objects.map((o, i) => (
                <fieldset key={o.id} className="md-kit-group">
                  <legend>{objectName(o.id).replace(/^./, (c) => c.toUpperCase())}</legend>
                  {o.type === "spinner" && (
                    <div className="pt-fields">
                      <label>
                        Shape
                        <select
                          aria-label={`${objectName(o.id)}: shape`}
                          value={o.shape}
                          disabled={blocked}
                          onChange={(ev) =>
                            change(o.id, "change spinner shape", (x) => {
                              const s = x as typeof o;
                              s.shape = ev.target.value as typeof o.shape;
                              if (s.shape === "polygon") {
                                for (const sec of s.sectors) sec.angle = null;
                                s.rightAngles = false;
                                if (s.pointer === "arrow") s.pointer = "stick";
                              }
                            })
                          }
                        >
                          <option value="circle">Circle</option>
                          <option value="polygon">Polygon ({o.sectors.length} sides)</option>
                        </select>
                      </label>
                      {listField(o)}
                    </div>
                  )}
                  {o.type === "spinner" && (
                    <details className="po-more">
                      <summary>Pointer, size and caption</summary>
                    <div className="pt-fields">
                      <label>
                        Pointer
                        <select
                          aria-label={`${objectName(o.id)}: pointer`}
                          value={o.pointer}
                          disabled={blocked}
                          onChange={(ev) => change(o.id, "change pointer", (x) => void ((x as typeof o).pointer = ev.target.value as typeof o.pointer))}
                        >
                          <option value="arrow">Arrow</option>
                          <option value="stick">Stick</option>
                          <option value="none">None</option>
                        </select>
                      </label>
                      {numberField(o, "Pointer points to (degrees clockwise from the top)", o.pointerAngle, 0, 359, (x, v) => void ((x as typeof o).pointerAngle = v))}
                      {numberField(o, "Turn the spinner (degrees)", o.rotation, 0, 359, (x, v) => void ((x as typeof o).rotation = v))}
                      {numberField(o, "Size (mm)", o.sizeMm, SPINNER_MM.min, SPINNER_MM.max, (x, v) => void ((x as typeof o).sizeMm = v))}
                      {emptySelect(o)}
                      {captionField(o)}
                    </div>
                      {o.shape === "circle" && (
                        <label className="pt-hide">
                          <input type="checkbox" disabled={blocked} checked={o.rightAngles} onChange={(ev) => change(o.id, "change right angles", (x) => void ((x as typeof o).rightAngles = ev.target.checked))} />
                          Mark right angles
                        </label>
                      )}
                    </details>
                  )}
                  {o.type === "spinner" && (
                    <>
                      <div className="pt-row">
                        <button type="button" disabled={blocked || o.sectors.length >= MAX_SECTORS} onClick={() => commit(() => addSector(e, o.id), "add sector")}>
                          Add a sector
                        </button>
                        <button type="button" disabled={blocked || o.sectors.length <= MIN_SECTORS} onClick={() => {
                            if (commit(() => removeSector(e, o.id, o.sectors.length - 1), "remove sector") && selected?.object === o.id && selected.slot === `sector:${o.sectors.length - 1}`) setSelected(null);
                          }}>
                          Remove the last sector
                        </button>
                      </div>
                    </>
                  )}
                  {o.type === "dice" && (
                    <>
                      <div className="pt-fields">
                        <label>
                          View
                          <select
                            aria-label={`${objectName(o.id)}: view`}
                            value={o.view}
                            disabled={blocked}
                            onChange={(ev) => {
                              const toCube = ev.target.value === "cube",
                                had = o.faces.length;
                              const ok = change(o.id, "change dice view", (x) => {
                                const dice = x as typeof o;
                                dice.view = ev.target.value as typeof o.view;
                                if (dice.view === "cube") dice.faces = [...dice.faces, value(), value()].slice(0, 3);
                              });
                              if (ok && toCube && had > 3) setMessage(`A cube shows three faces, so faces 4 to ${had} were removed. Undo brings them back.`);
                            }}
                          >
                            <option value="cube">Cube (three faces)</option>
                            <option value="faces">Faces in a row</option>
                          </select>
                        </label>
                        <label>
                          Marks
                          <select aria-label={`${objectName(o.id)}: marks`} value={o.marks} disabled={blocked} onChange={(ev) => change(o.id, "change dice marks", (x) => void ((x as typeof o).marks = ev.target.value as typeof o.marks))}>
                            <option value="pips">Pips (1 to 6)</option>
                            <option value="numbers">Numbers</option>
                          </select>
                        </label>
                        {listField(o)}
                      </div>
                      <details className="po-more">
                        <summary>Size and caption</summary>
                        <div className="pt-fields">
                          {numberField(o, "Size (mm)", o.sizeMm, DICE_MM.min, DICE_MM.max, (x, v) => void ((x as typeof o).sizeMm = v))}
                          {emptySelect(o)}
                          {captionField(o)}
                        </div>
                      </details>
                      {o.view === "faces" && (
                        <div className="pt-row">
                          <button type="button" disabled={blocked || o.faces.length >= MAX_FACES} onClick={() => change(o.id, "add face", (x) => void (x as typeof o).faces.push(value()))}>
                            Add a face
                          </button>
                          <button type="button" disabled={blocked || o.faces.length <= 1} onClick={() => {
                              if (change(o.id, "remove face", (x) => void (x as typeof o).faces.pop()) && selected?.object === o.id && selected.slot === `face:${o.faces.length - 1}`) setSelected(null);
                            }}>
                            Remove the last face
                          </button>
                        </div>
                      )}
                    </>
                  )}
                  {o.type === "bag" && (
                    <>
                      <div className="pt-fields">{listField(o)}</div>
                      <details className="po-more">
                        <summary>Caption and rows</summary>
                      <div className="pt-fields">
                        {captionField(o)}
                        <label>
                          Counters per row
                          <select
                            aria-label={`${objectName(o.id)}: Counters per row`}
                            value={o.perRow ?? 0}
                            disabled={blocked}
                            onChange={(ev) =>
                              change(o.id, "change counters per row", (x) => {
                                const v = Number(ev.target.value);
                                if (v) (x as typeof o).perRow = v;
                                else delete (x as typeof o).perRow;
                              })
                            }
                          >
                            <option value={0}>Automatic</option>
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      </details>
                      <p className="pt-note">
                        {o.groups.map((gr) => `${gr.count} ${gr.label.text || "plain"}`).join(", ")}. Click a counter to change its group.
                      </p>
                      <div className="pt-row">
                        <button
                          type="button"
                          disabled={blocked || o.groups.length >= MAX_GROUPS}
                          onClick={() => change(o.id, "add group", (x) => void (x as typeof o).groups.push({ label: value(), fill: FILLS[(x as typeof o).groups.length % FILLS.length], count: 1 }))}
                        >
                          Add a group of counters
                        </button>
                      </div>
                    </>
                  )}
                  <div className="pt-row">
                    <button type="button" disabled={blocked || i === 0} onClick={() => commit(() => moveObject(e, o.id, -1), "move left")}>
                      Move left
                    </button>
                    <button type="button" disabled={blocked || i === d.objects.length - 1} onClick={() => commit(() => moveObject(e, o.id, 1), "move right")}>
                      Move right
                    </button>
                    {d.objects.length > 1 && (
                      <button
                        type="button"
                        disabled={blocked}
                        onClick={() => {
                          if (commit(() => removeObject(e, o.id), `remove ${TYPE_NAMES[o.type]}`)) setSelected(null);
                        }}
                      >
                        Remove {objectName(o.id)}
                      </button>
                    )}
                  </div>
                </fieldset>
              ))}
              <div className="pt-row">
                {(["spinner", "dice", "bag"] as const).map((t) => (
                  <button key={t} type="button" disabled={blocked || d.objects.length >= MAX_OBJECTS} onClick={() => commit(() => addObject(e, t), `add ${t}`)}>
                    Add a {t}
                  </button>
                ))}
              </div>
            </FoldCard>
            <FoldCard
              tool="probability-objects"
              title="More options"
              icon={SlidersHorizontal}
              summary={d.lines === "bold" ? "Bold lines" : "Normal lines"}
              help={
                <>
                  <p className="pt-note">
                    Up to {MAX_OBJECTS} objects side by side: spinners with {MIN_SECTORS} to {MAX_SECTORS} sectors, dice and bags of up to {MAX_COUNTERS} counters. An
                    empty label is a blank for pupils; a pupil space is a saved answer that only the answers copy prints. Nothing is ever worked out for you.
                  </p>
                  <p className="pt-note">Copy for Word carries the physical size shown under the diagram; preview zoom never changes it. Download PNG (600 ppi) if your browser blocks copying.</p>
                </>
              }
            >
              <div className="pt-fields">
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
            </FoldCard>
          </aside>
        </section>
        {recovery !== null && (
          <section className="panel-card pt-recovery" role="alert">
            <h2>Protect saved data</h2>
            <p>{message}</p>
            <button
              onClick={() => {
                downloadBlob(new Blob([recovery], { type: "application/json" }), downloadName("probability-objects", "json", { recovery: true }));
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
  );
}
