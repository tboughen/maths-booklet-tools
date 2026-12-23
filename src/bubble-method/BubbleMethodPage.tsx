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
import { bubbleMethodGallery } from "../examples/galleryCatalogue";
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
  addStep,
  canonical,
  create,
  forView,
  FONT,
  isBubble,
  layout,
  lineIndexOf,
  MAX_OP,
  MAX_SIDE,
  MAX_STEPS,
  parseFile,
  RELATIONS,
  removeStep,
  renderSvg,
  setBubbles,
  setRelation,
  setSlot,
  setUnder,
  slotValue,
  typesetSide,
  validate,
  values,
  warnings,
  type Envelope,
  type Relation,
  type Slot,
  type Under,
} from "../../packages/bubble-method-core/src";
import { terms } from "../../packages/bubble-method-core/src/maths";
import { itemsOf, type Kind } from "./groups";
import { LINK_PREFIX, parseBubbleMethodLink, bubbleMethodLink } from "./links";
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
import { Eye, Footprints, Ruler } from "lucide-react";
import { StartFromStrip } from "../examples/StartFromStrip";
import { TypeMathsCard } from "../function-machine/TypeMathsCard";
import { LiveBoxField } from "../function-machine/LiveBoxField";
import { drawQuestion, emptySteps, questionText, readQuestion } from "./typeMaths";
import "../function-machine/algebra-strand.css";
const STORAGE = copyStorageKey("maths-booklet-tools:bubble-method:v1");
type Doc = Envelope["document"];

/** A new diagram starts from the house style's lines (U111). */
function fresh() {
  const e = create();
  if (housePreference().lines === "bold") e.document.lines = "bold";
  return e;
}
/** The plain example a first visit opens on, and the Start from strip's pictures (campaign change 3). */
const FIRST_EXAMPLE = "bm-plain-two-step";
const START_FROM = ["bm-plain-one-step", FIRST_EXAMPLE, "bm-plain-both-sides", "bm-plain-inequality", "bm-plain-subject", "bm-solve-equation"];
function first() {
  const plain = bubbleMethodGallery.find((x) => x.id === FIRST_EXAMPLE);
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
        return { e: fresh(), recovery: raw, message: "Saved bubble method data needs recovery. Download the original before starting afresh." };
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

/** Plain words for a slot, as screen readers and the inspector say it. */
function slotName(slot: Slot): string {
  if (slot === "first:lhs") return "left side of the first line";
  if (slot === "first:rhs") return "right side of the first line";
  const [, at, part] = slot.split(":"),
    n = Number(at) + 1;
  if (part === "left" || part === "right") return `${part} bubble of step ${n}`;
  return `${part === "lhs" ? "left" : "right"} side of line ${n + 1}`;
}
/** The text of the line above a step's bubbles, on one side. */
function sideAbove(d: Doc, step: number, side: "left" | "right") {
  const l = step === 0 ? d.first : d.steps[step - 1].line;
  return side === "left" ? l.lhs.text : l.rhs.text;
}

export default function BubbleMethodPage({ active = true }: { active?: boolean }) {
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
    [selected, setSelected] = useState<Slot | null>(null),
    [boxAnchor, setBoxAnchor] = useState<HTMLElement | null>(null),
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
  let selectedValue: ReturnType<typeof slotValue> | undefined;
  try {
    selectedValue = selected ? slotValue(d, selected) : undefined;
  } catch {
    selectedValue = undefined;
  }
  const selectedLine = selected ? lineIndexOf(selected) : null;
  const selectedStep = selected && selected.startsWith("step:") ? Number(selected.split(":")[1]) : -1;
  const selectedSide = selected?.endsWith(":left") ? "left" : selected?.endsWith(":right") ? "right" : null;
  const stackRef = useMoreBelow<HTMLElement>();
  const quick = useQuickTip(),
    tip = quick.tip;
  const coarse = useCoarsePointer();
  const reach = useTargetReach(g.hits, (96 / 25.4) * fitted.scale, coarse);
  const spaceCount = values(d).filter((v) => v.show === "hidden").length;
  const tally = countPupilSpaces(values(d), (v) => v.show === "hidden", (v) => !!v.text.trim());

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
  /** A change typed in a live field: validated here, so an unusable value throws its reason to the field. */
  function live(next: Envelope, label: string) {
    if (blocked) throw Error("Finish the step in progress first.");
    documentHistory.commit(validate(next), label);
    setMessage("");
    setStartedFrom({ id: null, e: null });
  }
  /** Enter in a box moves to the next item of the working, like Tab. */
  function openNext(slot: Slot) {
    const at = g.hits.findIndex((h) => h.slot === slot);
    const next = g.hits[at + 1];
    if (!next) return setBoxAnchor(null);
    requestAnimationFrame(() => {
      const el = document.querySelectorAll<HTMLElement>(".bub-editor .pt-resource .pt-hit")[at + 1];
      if (el) choose(next.slot, el);
      else setBoxAnchor(null);
    });
  }
  function choose(slot: Slot, anchor: HTMLElement) {
    setSelected(slot);
    setBoxAnchor(anchor);
  }
  /** What pupils see of one item: one undo step. A blank is already a space for pupils. */
  function setVisibility(slot: Slot, v: Visibility) {
    const l = slotValue(d, slot);
    if (blocked || l.show === v) return;
    if (v === "hidden" && !l.text) return setMessage("This is a blank with no answer: pupils already see a space. Type the answer first.");
    commit(() => setSlot(e, slot, { show: v }), visibilityStep(v, l.text || "blank"));
  }
  /** Every item of one kind at once: one undo step. Blanks stay blank spaces. */
  function setKind(kind: Kind, v: Visibility) {
    patch((n) => {
      for (const x of itemsOf(n, kind)) x.show = v === "hidden" && !x.text ? "show" : v;
    });
  }
  function clearSpaces() {
    patch((n) => {
      for (const x of values(n)) if (x.show === "hidden") x.show = "show";
    });
  }
  // The box closes when its item goes (a removed step, a new diagram, or Reset).
  const selectedDrawn = !!selectedValue;
  useEffect(() => {
    if (boxAnchor && (!selectedDrawn || !boxAnchor.isConnected)) setBoxAnchor(null);
  }, [boxAnchor, selectedDrawn]);
  const lineName = (at: "first" | number) => (at === "first" ? "the first line" : `line ${at + 2}`);
  const relationOf = (at: "first" | number) => (at === "first" ? d.first.rel : d.steps[at].line.rel);
  const underOf = (step: number, side: "left" | "right") => d.steps[step][side].under;
  const termChoices = (step: number, side: "left" | "right") => terms(typesetSide(sideAbove(d, step, side)));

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
        setMessage("Saved bubble method data changed in another tab. Download its data before replacing it.");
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
        const incoming = parseBubbleMethodLink(location.href);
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
    <div className="app-shell booklet-editor pt-editor bub-editor">
      <main className="main-content" id={active ? "main-content" : undefined} tabIndex={-1}>
        <PageHeading title="Bubble method" description="Set out solving equations and inequalities and changing the subject with the bubble method, with lines and bubbles left blank or hidden for pupils.">
          <ResourceSaveStatus text={saveState} />
        </PageHeading>
        <section className="workspace">
          <Panel className="editor-card">
            <EditorToolbar
              examples={
                <ExampleGallery
                  examples={bubbleMethodGallery}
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
              menuId="bm-downloads"
              menuOpen={menu}
              onMenuChange={setMenu}
            />
            <EditorDownloadMenu
              wordHelp
              id="bm-downloads"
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
                  action: () => navigator.clipboard.writeText(bubbleMethodLink(e, location.href)),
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
              tool="bubble-method"
              examples={bubbleMethodGallery}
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
                  data-testid="bubble-method-resource"
                  style={{ width: ((g.width * 96) / 25.4) * fitted.scale, height: ((g.height * 96) / 25.4) * fitted.scale }}
                >
                  <div className="pt-art" dangerouslySetInnerHTML={{ __html: previewArt(renderSvg(displayed), e, view === "answer") }} />
                  {g.hits.map((h, k) => {
                    const v = slotValue(d, h.slot);
                    return (
                      <LabelHit
                        key={h.slot}
                        className={isBubble(h.slot) ? undefined : "bub-line-hit"}
                        what={`the ${slotName(h.slot)}`}
                        state={v.show}
                        text={v.text}
                        selected={selected === h.slot}
                        boxOpen={boxAnchor !== null}
                        pupilView={view === "pupil"}
                        tipId="bm-quick-tip"
                        tipShown={tip?.key === h.slot}
                        tipHandlers={quick.bind(h.slot, v.show)}
                        disabled={blocked}
                        coarse={coarse}
                        reach={reach[k]}
                        ghostFontPx={((FONT * 96) / 25.4) * fitted.scale}
                        style={{ left: px(h.x, g.width), top: px(h.y, g.height), width: px(h.width, g.width), height: px(h.height, g.height) }}
                        onOpen={(anchor) => choose(h.slot, anchor)}
                        onVisibility={(nv) => setVisibility(h.slot, nv)}
                      />
                    );
                  })}
                  <QuickTip id="bm-quick-tip" tip={tip && !(boxAnchor && selected === tip.key) ? tip : null} />
                </div>
                {boxAnchor && selected && selectedValue && (
                  <OptionsBox
                    anchor={boxAnchor}
                    anchorKey={selected}
                    focusField={!coarse}
                    // Beside the working, so the box never covers the next item (ALG-16).
                    placeBy={boxAnchor.closest<HTMLElement>(".pt-resource")}
                    bounds={boxAnchor.closest<HTMLElement>(".editor-card")}
                    title={`The ${slotName(selected)}`}
                    onClose={() => setBoxAnchor(null)}
                  >
                    <VisibilitySwitch name="What pupils see" caption="What pupils see" value={selectedValue.show} disabled={blocked} onChange={(v) => setVisibility(selected, v)} />
                  <div className="pt-fields">
                    <label>
                      {selectedSide ? "Operation" : "Expression"}
                      <LiveBoxField
                        key={selected}
                        id={`bm-box-${selected}`}
                        label={`Text of the ${slotName(selected)}`}
                        value={selectedValue.text}
                        maxLength={selectedSide ? MAX_OP : MAX_SIDE}
                        disabled={blocked}
                        apply={(v) => live(setSlot(e, selected, { text: v }), `edit the ${slotName(selected)}`)}
                        onEnter={() => openNext(selected)}
                      />
                    </label>
                    {selectedSide && selectedStep >= 0 && (
                      <label>
                        Sits under
                        <select
                          aria-label="Bubble sits under"
                          value={String(underOf(selectedStep, selectedSide))}
                          disabled={blocked}
                          onChange={(ev) => {
                            const raw = ev.target.value,
                              under: Under = raw === "auto" || raw === "whole" ? raw : Number(raw);
                            commit(() => setUnder(e, selectedStep, selectedSide, under), "move bubble");
                          }}
                        >
                          <option value="auto">Its term (+ and − under the last term)</option>
                          <option value="whole">The whole side</option>
                          {termChoices(selectedStep, selectedSide).map((t, i) => (
                            <option key={i} value={i}>
                              {t.text}
                            </option>
                          ))}
                          {(() => {
                            const u = underOf(selectedStep, selectedSide);
                            return typeof u === "number" && u >= termChoices(selectedStep, selectedSide).length ? (
                              <option value={u}>Term {u + 1} (not on the line above: shown under its last term)</option>
                            ) : null;
                          })()}
                        </select>
                      </label>
                    )}
                    {!selectedSide && selectedLine !== null && (
                      <label>
                        Sign of {lineName(selectedLine)}
                        <select
                          aria-label="Sign"
                          value={relationOf(selectedLine)}
                          disabled={blocked}
                          onChange={(ev) => commit(() => setRelation(e, selectedLine, ev.target.value as Relation), "change sign")}
                        >
                          {RELATIONS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                  {selectedSide && selectedStep >= 0 && selectedValue.text && (
                    <div className="md-options-actions">
                      <button type="button" disabled={blocked} onClick={() => commit(() => setBubbles(e, selectedStep, selectedValue.text), "write both bubbles")}>
                        Write it in both bubbles
                      </button>
                    </div>
                  )}
                    {!selectedValue.text && (
                      <p className="pt-note">This is a blank with no answer: {selectedSide ? "an empty bubble" : "a dotted line"} for pupils.</p>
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
              hint={<EditorHint tool="bubble-method">Click a side or a bubble to type it. Double-click it for a pupil space.</EditorHint>}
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
          <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Bubble method settings">
            <ReturnToDiagram />
            {/* One column (the usability pilot, rolled out 22 Nov 2026): the main cards open, the rarer groups folded. */}
            <TypeMathsCard
              tool="bubble-method"
              id="bm-type"
              label="Type the question"
              value={questionText(e)}
              placeholder="5x − 4 = 21"
              examples={["x + 5 = 12", "5x − 4 = 21", "3(x + 2) = 18", "2x + 1 ≥ 9", "y = 3x + 2"]}
              summary={`${questionText(e) || "No question"} · ${d.steps.length} step${d.steps.length === 1 ? "" : "s"}`}
              help={
                <>
                  <p className="pt-note">Type the question line with its sign: =, &lt;, &gt;, &lt;= (≤) or &gt;= (≥). It prints as on a paper: minus signs, italic letters, stacked fractions such as (y − 2)/3.</p>
                  <p className="pt-note">Nothing is solved for you: the bubbles and lines below stay as they are. Click a bubble or a line on the drawing to type the working.</p>
                </>
              }
              chipsOf={(text) => {
                const r = readQuestion(text);
                if (r.error) return [{ key: "?", text: r.error, ok: false }];
                return [
                  { key: "Left", text: r.lhs, ok: true },
                  { key: "Sign", text: r.rel, ok: true },
                  { key: "Right", text: r.rhs, ok: true },
                ];
              }}
              disabled={blocked}
              onVisitStart={() => (typedFrom.current = e)}
              onApply={(text) => {
                live(drawQuestion(e, readQuestion(text), typedFrom.current ?? e), "type the question");
                setSelected(null);
                setBoxAnchor(null);
              }}
            >
              <div className="md-next" aria-label="Next steps">
                <span>Next:</span>
                <button type="button" disabled={blocked || d.steps.length >= MAX_STEPS} onClick={() => commit(() => addStep(e), "add step")}>
                  + An empty step for pupils
                </button>
                {emptySteps(e) > 0 && d.steps.length > 1 && (
                  <button type="button" disabled={blocked} onClick={() => commit(() => removeStep(e, d.steps.length - 1), "remove step")}>
                    − Remove the last step
                  </button>
                )}
              </div>
            </TypeMathsCard>
            <FoldCard
              tool="bubble-method"
              title="What pupils see"
              icon={Eye}
              defaultOpen
              summary={spaceCount === 0 ? "Everything shows" : `${spaceCount} pupil space${spaceCount === 1 ? "" : "s"}`}
              help={
                <>
                  <p className="pt-note">Pupil space: a blank for pupils to fill in; the answers copy shows it. Leave out: nothing prints, not even a dotted line, in either copy.</p>
                  <p className="pt-note">Type 3x+2, y-2 or (y-2)/3 on a line, and -2, /3, x3 or +5 in a bubble: signs print as on a paper, letters in italic and fractions stacked. For a half of x type x/2 or (1/2)x.</p>
                </>
              }
            >
              {(["sides", "bubbles"] as const).map((kind) => {
                const value = commonVisibility(itemsOf(d, kind).map((x) => x.show));
                const name = { sides: "Sides of the lines", bubbles: "Bubbles" }[kind];
                return value ? <VisibilitySwitch key={kind} name={name} caption={name} value={value} disabled={blocked} onChange={(v) => setKind(kind, v)} /> : null;
              })}
              <PupilSpaceHint count={spaceCount} disabled={blocked} onClear={clearSpaces}>
                Double-click a side of a line or a bubble for a pupil space.
              </PupilSpaceHint>
            </FoldCard>
            <FoldCard
              tool="bubble-method"
              title="Steps"
              icon={Footprints}
              defaultOpen
              summary={`${d.steps.length} step${d.steps.length === 1 ? "" : "s"}`}
              help={<p className="pt-note">Each step is a pair of bubbles and the line they lead to. A bubble has its own options: click it. Nothing is worked out for you.</p>}
            >
              {d.steps.map((s, i) => (
                <fieldset key={i} className="md-kit-group">
                  <legend>Step {i + 1}</legend>
                  <div className="pt-row">
                    <button type="button" disabled={blocked || d.steps.length >= MAX_STEPS} onClick={() => commit(() => addStep(e, i), "add step")}>
                      Add a step after it
                    </button>
                    <button
                      type="button"
                      disabled={blocked}
                      onClick={() => {
                        if (commit(() => removeStep(e, i), "remove step")) setSelected(null);
                      }}
                    >
                      Remove step {i + 1}
                    </button>
                  </div>
                  {s.left.op.text === "" && s.right.op.text === "" && <p className="pt-note">Both bubbles are empty for pupils.</p>}
                </fieldset>
              ))}
              <div className="pt-row">
                <button type="button" disabled={blocked || d.steps.length >= MAX_STEPS} onClick={() => commit(() => addStep(e), "add step")}>
                  Add a step
                </button>
              </div>
            </FoldCard>
            <FoldCard
              tool="bubble-method"
              title="More options"
              icon={Ruler}
              summary={`${d.lines === "bold" ? "Bold" : "Normal"} lines${d.bubbles === "house" ? " · navy bubbles" : ""}${d.intentionalError ? " · deliberate error" : ""}`}
              help={
                <>
                  <p className="pt-note">
                    Up to {MAX_STEPS} steps. A + or − bubble sits under the last term of the line above and any other bubble under the whole
                    side; choose a term to move it. Bubbles that differ add a teacher note; nothing is corrected for you.
                  </p>
                  <p className="pt-note">
                    Copy for Word carries the physical size shown under the working; preview zoom never changes it. Download PNG (600 ppi) if
                    your browser blocks copying.
                  </p>
                </>
              }
            >
              <div className="pt-fields">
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
                <label>
                  Bubbles
                  <select
                    aria-label="Bubbles"
                    value={d.bubbles ?? "plain"}
                    disabled={blocked}
                    onChange={(ev) =>
                      patch((n) => {
                        if (ev.target.value === "house") n.bubbles = "house";
                        else delete n.bubbles;
                      })
                    }
                  >
                    <option value="plain">Black ovals</option>
                    <option value="house">Navy, house style</option>
                  </select>
                </label>
              </div>
              <label className="pt-hide" title="For a spot-the-mistake task: bubbles that differ raise no teacher note.">
                <input type="checkbox" disabled={blocked} checked={d.intentionalError} onChange={(ev) => patch((n) => void (n.intentionalError = ev.target.checked))} />
                This working has a deliberate error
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
                downloadBlob(new Blob([recovery], { type: "application/json" }), downloadName("bubble-method", "json", { recovery: true }));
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
