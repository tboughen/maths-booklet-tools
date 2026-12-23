import { EditorHint } from "../site/EditorHint";
import { downloadName } from "../export/filenames";
import { useTitleNote } from "../site/TitleNote";
import { useWorkedNotes } from "../site/WorkedNotes";
import { WORKED_STEP, withWorkedNotes } from "../site/workedNotesData";
import { answerSize, previewArt, workedIssue } from "../export/worked";
import { workedOf } from "../../packages/envelope-core/src/worked";
import { TITLE_NOTE_STEP, withAbout } from "../site/titleNoteData";
import { aboutOf } from "../../packages/envelope-core/src/about";
import { createContext, useEffect, useRef, useState } from "react";
import { useResourceFit } from "../site/useResourceFit";
import { ExampleGallery, ReturnToDiagram } from "../examples/ExampleGallery";
import { functionMachineGallery } from "../examples/galleryCatalogue";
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
  addInverse,
  addMachine,
  addStep,
  canonical,
  complete,
  create,
  forView,
  layout,
  MAX_MACHINES,
  MAX_STEPS,
  MAX_TEXT,
  parseFile,
  removeMachine,
  removeStep,
  renderSvg,
  setDirection,
  setSlot,
  slotValue,
  validate,
  values,
  warnings,
  type Envelope,
  type Slot,
  hasSavedAnswer,
} from "../../packages/function-machine-core/src";
import { LINK_PREFIX, parseFunctionMachineLink, functionMachineLink } from "./links";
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
import { Eye, Ruler, Workflow } from "lucide-react";
import { StartFromStrip } from "../examples/StartFromStrip";
import { TypeMathsCard } from "./TypeMathsCard";
import { LiveBoxField } from "./LiveBoxField";
import { drawMachines, machinesText, readMachines } from "./typeMaths";
import "./algebra-strand.css";
const STORAGE = copyStorageKey("maths-booklet-tools:function-machine:v1");
type Doc = Envelope["document"];
/** An item on the diagram: its machine and its place on the machine. */
type Address = { machine: string; slot: Slot };

/** A new diagram starts from the house style's lines (U111). */
function fresh() {
  const e = create();
  if (housePreference().lines === "bold") e.document.lines = "bold";
  return e;
}
/** The plain example a first visit opens on, and the Start from strip's pictures (campaign change 3). */
const FIRST_EXAMPLE = "fm-plain-two-step";
const START_FROM = ["fm-plain-one-step", FIRST_EXAMPLE, "fm-plain-inverse", "fm-find-output", "fm-find-input", "fm-letters"];
function first() {
  const plain = functionMachineGallery.find((x) => x.id === FIRST_EXAMPLE);
  const e = plain ? plain.make(false) : fresh();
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
        return { e: fresh(), recovery: raw, message: "Saved function machine data needs recovery. Download the original before starting afresh." };
      }
    }
  } catch {
    return { e: fresh(), recovery: null, message: "Device storage is unavailable. Save an editable file to keep your work." };
  }
  return { e: first(), recovery: null, message: "", example: FIRST_EXAMPLE };
}

/** Lets each refused draft keep its reason on screen until that field is fixed or restored. */
const FieldErrors = createContext<{ lastError: () => string; report: (field: string, error: string | null) => void }>({
  lastError: () => "",
  report: () => undefined,
});
export default function FunctionMachinePage({ active = true }: { active?: boolean }) {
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
    [hideFilled, setHideFilled] = useState(true),
    [between, setBetween] = useState(true),
    [pending, setPending] = useState<{ e: Envelope; title: string; explanation: string } | null>(null),
    [startedFrom, setStartedFrom] = useState<{ id: string | null; e: Envelope | null }>(() => ({ id: startup.example ?? null, e: startup.example ? startup.e : null }));
  // The diagram when a typing visit began: a pupil space retyped stays a pupil space (never read from the live diagram).
  const typedFrom = useRef<Envelope | null>(null);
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
  const selectedMachine = selected ? d.machines.find((m) => m.id === selected.machine) : undefined;
  let selectedValue: ReturnType<typeof slotValue> | undefined;
  try {
    selectedValue = selectedMachine && selected ? slotValue(selectedMachine, selected.slot) : undefined;
  } catch {
    selectedValue = undefined;
  }
  const selectedNumber = (slot: string) => Number(slot.split(":")[1]);
  const stackRef = useMoreBelow<HTMLElement>();
  const quick = useQuickTip(),
    tip = quick.tip;
  const coarse = useCoarsePointer();
  const reach = useTargetReach(g.hits, (96 / 25.4) * fitted.scale, coarse);
  const spaceCount = d.machines.reduce((n, m) => n + values(m).filter((v) => v.show === "hidden").length, 0);
  const tally = countPupilSpaces(d.machines.flatMap((m) => values(m).map((v) => ({ m, v }))), ({ v }) => v.show === "hidden", ({ m, v }) => hasSavedAnswer(m, v));
  const selectedIndex = selected && /^(op|out):/.test(selected.slot) ? selectedNumber(selected.slot) : -1;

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
  const machineName = (machineId: string) => (d.machines.length > 1 ? `machine ${d.machines.findIndex((m) => m.id === machineId) + 1}, ` : "");
  const slotName = (a: Address) => {
    const where = a.slot === "start" ? "start" : a.slot === "end" ? "end" : a.slot.startsWith("op:") ? `box ${selectedNumber(a.slot) + 1}` : `value after box ${selectedNumber(a.slot) + 1}`;
    return `${machineName(a.machine)}${where}`;
  };
  function choose(a: Address, anchor: HTMLElement) {
    setSelected(a);
    setBoxAnchor(anchor);
  }
  /** A change typed in a live field: validated here, so an unusable value throws its reason to the field. */
  function live(next: Envelope, label: string) {
    if (blocked) throw Error("Finish the step in progress first.");
    documentHistory.commit(validate(next), label);
    setMessage("");
    setStartedFrom({ id: null, e: null });
  }
  /** Enter in a box moves to the next item along the machine (then the next machine), like Tab. */
  function openNext(a: Address) {
    const drawn = g.hits.filter((h) => valueAt({ machine: h.machineId, slot: h.slot }));
    const at = drawn.findIndex((h) => h.machineId === a.machine && h.slot === a.slot);
    const next = drawn[at + 1];
    if (!next) return setBoxAnchor(null);
    requestAnimationFrame(() => {
      const el = document.querySelectorAll<HTMLElement>(".fm-editor .pt-resource .pt-hit")[at + 1];
      if (el) choose({ machine: next.machineId, slot: next.slot }, el);
      else setBoxAnchor(null);
    });
  }
  const valueAt = (a: Address) => {
    const m = d.machines.find((x) => x.id === a.machine);
    try {
      return m ? slotValue(m, a.slot) : undefined;
    } catch {
      return undefined;
    }
  };
  /** What pupils see of one item: one undo step. A blank is already a space for pupils. */
  function setVisibility(a: Address, v: Visibility) {
    const l = valueAt(a);
    if (blocked || !l || l.show === v) return;
    if (v === "hidden" && !l.text) return setMessage("This is a blank with no answer: pupils already see a space. Type the answer first.");
    commit(() => setSlot(e, a.machine, a.slot, { show: v }), visibilityStep(v, l.text || "blank"));
  }
  type Kind = "ends" | "boxes" | "arrows";
  const itemsOf = (m: Doc["machines"][number], kind: Kind) =>
    kind === "ends" ? [m.start, m.end] : kind === "boxes" ? m.steps.map((s) => s.op) : m.steps.flatMap((s) => (s.out ? [s.out] : []));
  /** Every item of one kind at once: one undo step. Blanks stay blank spaces. */
  function setKind(kind: Kind, v: Visibility) {
    patch((n) => {
      for (const m of n.machines) for (const x of itemsOf(m, kind)) x.show = v === "hidden" && !x.text ? "show" : v;
    });
  }
  function clearSpaces() {
    patch((n) => {
      for (const m of n.machines) for (const x of values(m)) if (x.show === "hidden") x.show = "show";
    });
  }
  // The box closes when its item goes (a removed box or machine, a new diagram, or Reset).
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
        setMessage("Saved function machine data changed in another tab. Download its data before replacing it.");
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
        const incoming = parseFunctionMachineLink(location.href);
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
    <div className="app-shell booklet-editor pt-editor fm-editor">
      <main className="main-content" id={active ? "main-content" : undefined} tabIndex={-1}>
        <PageHeading title="Function machines" description="Draw input and output machines with operations, values or boxes left blank or hidden for pupils, and their inverse machines.">
          <ResourceSaveStatus text={saveState} />
        </PageHeading>
        <section className="workspace">
          <Panel className="editor-card">
            <EditorToolbar
              examples={
                <ExampleGallery
                  examples={functionMachineGallery}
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
              menuId="fm-downloads"
              menuOpen={menu}
              onMenuChange={setMenu}
            />
            <EditorDownloadMenu
              wordHelp
              id="fm-downloads"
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
                  action: () => navigator.clipboard.writeText(functionMachineLink(e, location.href)),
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
              tool="function-machine"
              examples={functionMachineGallery}
              ids={START_FROM}
              current={startedFrom.id && startedFrom.e && canonical(startedFrom.e) === canonical(e) ? startedFrom.id : null}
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
                  data-testid="function-machine-resource"
                  style={{ width: ((g.width * 96) / 25.4) * fitted.scale, height: ((g.height * 96) / 25.4) * fitted.scale }}
                >
                  <div className="pt-art" dangerouslySetInnerHTML={{ __html: previewArt(renderSvg(displayed), e, view === "answer") }} />
                  {g.hits.map((h, k) => {
                    const a = { machine: h.machineId, slot: h.slot },
                      v = valueAt(a),
                      key = `${h.machineId}:${h.slot}`;
                    if (!v) return null;
                    return (
                      <LabelHit
                        key={key}
                        what={`the ${slotName(a)}`}
                        state={v.show}
                        text={v.text}
                        selected={selected?.machine === h.machineId && selected.slot === h.slot}
                        boxOpen={boxAnchor !== null}
                        pupilView={view === "pupil"}
                        tipId="fm-quick-tip"
                        tipShown={tip?.key === key}
                        tipHandlers={quick.bind(key, v.show)}
                        disabled={blocked}
                        coarse={coarse}
                        reach={reach[k]}
                        ghostFontPx={((FONT * 96) / 25.4) * fitted.scale}
                        style={{ left: px(h.x, g.width), top: px(h.y, g.height), width: px(h.width, g.width), height: px(h.height, g.height) }}
                        onOpen={(anchor) => choose(a, anchor)}
                        onVisibility={(nv) => setVisibility(a, nv)}
                        answered={(() => {
                          const m = d.machines.find((x) => x.id === h.machineId);
                          return !!m && hasSavedAnswer(m, v);
                        })()}
                      />
                    );
                  })}
                  <QuickTip id="fm-quick-tip" tip={tip && !(boxAnchor && selected && `${selected.machine}:${selected.slot}` === tip.key) ? tip : null} />
                </div>
                {boxAnchor && selected && selectedMachine && selectedValue && (
                  <OptionsBox
                    anchor={boxAnchor}
                    anchorKey={`${selected.machine}:${selected.slot}`}
                    focusField={!coarse}
                    // Beside the whole machine, so the box never covers the next box (ALG-16).
                    placeBy={boxAnchor.closest<HTMLElement>(".pt-resource")}
                    bounds={boxAnchor.closest<HTMLElement>(".editor-card")}
                    title={`The ${slotName(selected)}`}
                    onClose={() => setBoxAnchor(null)}
                  >
                    <VisibilitySwitch name="What pupils see" caption="What pupils see" value={selectedValue.show} disabled={blocked} onChange={(v) => setVisibility(selected, v)} />
                    <div className="pt-fields">
                      <label>
                        {selected.slot.startsWith("op:") ? "Operation" : "Text or number"}
                        <LiveBoxField
                          key={`${selected.machine}-${selected.slot}`}
                          id={`fm-box-${selected.machine}-${selected.slot}`}
                          label={`Text of the ${slotName(selected)}`}
                          value={selectedValue.text}
                          maxLength={MAX_TEXT}
                          disabled={blocked}
                          apply={(v) => live(setSlot(e, selected.machine, selected.slot, { text: v }), `edit the ${slotName(selected)}`)}
                          onEnter={() => openNext(selected)}
                        />
                      </label>
                    </div>
                  {selected.slot.startsWith("op:") && (
                    <div className="md-options-actions">
                      {selectedIndex < selectedMachine.steps.length - 1 && !selectedMachine.steps[selectedIndex].out && (
                        <button type="button" disabled={blocked} onClick={() => commit(() => setSlot(e, selected.machine, `out:${selectedIndex}`, {}), "add value on arrow")}>
                          Add a value after this box
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={blocked || selectedMachine.steps.length >= MAX_STEPS}
                        onClick={() => commit(() => addStep(e, selected.machine, selectedIndex), "add box")}
                      >
                        Add a box after it
                      </button>
                      <button
                        type="button"
                        disabled={blocked || selectedMachine.steps.length <= 1}
                        onClick={() => {
                          if (commit(() => removeStep(e, selected.machine, selectedIndex), "remove box")) setSelected(null);
                        }}
                      >
                        Remove this box
                      </button>
                    </div>
                  )}
                  {selected.slot.startsWith("out:") && (
                    <div className="md-options-actions">
                      <button
                        type="button"
                        disabled={blocked}
                        onClick={() => {
                          if (commit(() => setSlot(e, selected.machine, selected.slot, null), "remove value on arrow")) setSelected(null);
                        }}
                      >
                        Remove this value
                      </button>
                    </div>
                  )}
                    {!selectedValue.text && <p className="pt-note">This is a blank with no answer: pupils already see a space.</p>}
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
                <EditorHint tool="function-machine">Click a box, the start, the end or a value to type it. Double-click it for a pupil space.</EditorHint>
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
          <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Function machine settings">
            <ReturnToDiagram />
            {/* One column (the usability pilot, rolled out 22 Nov 2026): the main cards open, the rarer groups folded. */}
            <TypeMathsCard
              tool="function-machine"
              id="fm-type"
              label="Type the machine"
              value={machinesText(e)}
              placeholder="7 → ×4 → +3 → ?"
              examples={["5 → ×3 → ?", "x → ×3 → +2 → ?", "? → ×2 → −5 → 17", "12 → ÷4 → ? → +6 → ?"]}
              summary={`${d.machines.length} machine${d.machines.length === 1 ? "" : "s"} · ${d.machines.reduce((n, m) => n + m.steps.length, 0)} boxes`}
              help={
                <>
                  <p className="pt-note">Type the start, each box and the end with arrows between them (→ or -&gt;). ? or nothing is a blank for pupils. Type x3, /2 or -8: they print as × 3, ÷ 2 and − 8. A number between two boxes is the value on that arrow. One machine per line.</p>
                  <p className="pt-note">Nothing is worked out as you type. A pupil space you retype stays a pupil space.</p>
                </>
              }
              chipsOf={(text) => {
                const r = readMachines(text);
                return r.error ? [...r.chips, { key: "?", text: r.error, ok: false }] : r.chips;
              }}
              disabled={blocked}
              onVisitStart={() => (typedFrom.current = e)}
              onApply={(text) => {
                const r = readMachines(text);
                live(drawMachines(e, r, typedFrom.current ?? e), "type the machine");
                setSelected(null);
                setBoxAnchor(null);
              }}
            >
              <button
                type="button"
                className="qs-teacher"
                disabled={blocked}
                onClick={() => {
                  try {
                    const r = complete(e, undefined, hideFilled, between);
                    if (r.filled) commit(r.envelope, "work out machines");
                    else setMessage("There is nothing to work out. Put a number at the start (or at the end, with a blank start) and fill every box.");
                  } catch (err) {
                    setMessage(err instanceof Error ? err.message : String(err));
                  }
                }}
              >
                Work the machines out
              </button>
              <p className="qs-teacher-note">
                Teacher only. Fills the blanks {hideFilled ? "as pupil spaces (answers copy only)" : "for pupils to see"}; nothing is filled until you press it. One undo step.
              </p>
            </TypeMathsCard>
            <FoldCard
              tool="function-machine"
              title="What pupils see"
              icon={Eye}
              defaultOpen
              summary={spaceCount === 0 ? "Everything shows" : `${spaceCount} pupil space${spaceCount === 1 ? "" : "s"}`}
              help={
                <>
                  <p className="pt-note">Pupil space: a blank for pupils to fill in; the answers copy shows it. Leave out: nothing prints, not even a blank, in either copy.</p>
                  <p className="pt-note">An empty item is a blank with no answer, and is always a space. Type operations such as x3, -8, /2 or + 1/2: they print as × 3, − 8, ÷ 2 and a stacked fraction. Letters print in italic.</p>
                </>
              }
            >
              {(["ends", "boxes", "arrows"] as const).map((kind) => {
                const value = commonVisibility(d.machines.flatMap((m) => itemsOf(m, kind).map((x) => x.show)));
                const name = { ends: "Start and end", boxes: "Boxes", arrows: "Values on arrows" }[kind];
                return value ? <VisibilitySwitch key={kind} name={name} caption={name} value={value} disabled={blocked} onChange={(v) => setKind(kind, v)} /> : null;
              })}
              <PupilSpaceHint count={spaceCount} disabled={blocked} onClear={clearSpaces}>
                Double-click a box, the start, the end or a value for a pupil space.
              </PupilSpaceHint>
            </FoldCard>
            <FoldCard
              tool="function-machine"
              title="Machines"
              icon={Workflow}
              defaultOpen
              summary={`${d.machines.length} machine${d.machines.length === 1 ? "" : "s"}`}
            >
              {d.machines.map((m, i) => (
                <fieldset key={m.id} className="md-kit-group">
                  <legend>{d.machines.length > 1 ? `Machine ${i + 1}` : "The machine"}</legend>
                  <label className="pt-hide" title="A machine that runs backwards, for working out an input from an output.">
                    <input
                      type="checkbox"
                      disabled={blocked}
                      checked={m.direction === "left"}
                      onChange={(ev) => commit(() => setDirection(e, m.id, ev.target.checked ? "left" : "right"), "change direction")}
                    />
                    Arrows right to left
                  </label>
                  <div className="pt-row">
                    <button type="button" disabled={blocked || m.steps.length >= MAX_STEPS} onClick={() => commit(() => addStep(e, m.id), "add box")}>
                      Add a box
                    </button>
                    <button
                      type="button"
                      disabled={blocked || d.machines.length >= MAX_MACHINES}
                      title="The boxes in reverse order with inverse operations, arrows right to left."
                      onClick={() => commit(() => addInverse(e, m.id), "add inverse machine")}
                    >
                      Add the inverse machine
                    </button>
                    {d.machines.length > 1 && (
                      <button
                        type="button"
                        disabled={blocked}
                        onClick={() => {
                          if (commit(() => removeMachine(e, m.id), "remove machine")) setSelected(null);
                        }}
                      >
                        Remove {`machine ${i + 1}`}
                      </button>
                    )}
                  </div>
                </fieldset>
              ))}
              <div className="pt-row">
                <button type="button" disabled={blocked || d.machines.length >= MAX_MACHINES} onClick={() => commit(() => addMachine(e), "add machine")}>
                  Add a different machine
                </button>
              </div>
            </FoldCard>
            <FoldCard
              tool="function-machine"
              title="More options"
              icon={Ruler}
              summary={`${d.boxShape === "pentagon" ? "Arrow-shaped boxes" : "Rectangles"}${d.lines === "bold" ? " · bold lines" : ""} · Work out ${hideFilled ? "fills pupil spaces" : "fills shown values"}`}
              help={
                <>
                  <p className="pt-note">
                    Up to {MAX_MACHINES} machines with {MAX_STEPS} boxes each. Values that do not follow from the machine add a teacher
                    note; they are never corrected for you.
                  </p>
                  <p className="pt-note">
                    Copy for Word carries the physical size shown under the machine; preview zoom never changes it. Download PNG (600 ppi) if
                    your browser blocks copying.
                  </p>
                </>
              }
            >
              <label className="pt-hide">
                <input type="checkbox" disabled={blocked} checked={between} onChange={(ev) => setBetween(ev.target.checked)} />
                Work out writes the values between the boxes
              </label>
              <label className="pt-hide">
                <input type="checkbox" disabled={blocked} checked={hideFilled} onChange={(ev) => setHideFilled(ev.target.checked)} />
                Make what it fills pupil spaces
              </label>
              <div className="pt-fields">
                <label>
                  Boxes
                  <select aria-label="Box shape" value={d.boxShape} disabled={blocked} onChange={(ev) => patch((n) => void (n.boxShape = ev.target.value as Doc["boxShape"]))}>
                    <option value="pentagon">Arrow-shaped</option>
                    <option value="rectangle">Rectangles</option>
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
              <label className="pt-hide" title="For a spot-the-mistake task: values that do not follow raise no teacher note.">
                <input type="checkbox" disabled={blocked} checked={d.intentionalError} onChange={(ev) => patch((n) => void (n.intentionalError = ev.target.checked))} />
                This diagram has a deliberate error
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
                downloadBlob(new Blob([recovery], { type: "application/json" }), downloadName("function-machine", "json", { recovery: true }));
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
