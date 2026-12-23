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
import { useLiveField } from "../editor-kit/liveField";
import { StartFromStrip } from "../examples/StartFromStrip";
import { TypeTheMathsCard } from "../solids/TypeTheMathsCard";
import { NET_FIELDS, readNet, readSize, SHAPE_NAMES, sizeProblem, typedNet } from "./typedNet";
import { useResourceFit } from "../site/useResourceFit";
import { ExampleGallery, ReturnToDiagram } from "../examples/ExampleGallery";
import { netsGallery } from "../examples/galleryCatalogue";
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
  addNet,
  addSquare,
  canonical,
  create,
  CUBE_NET_NAMES,
  DEFAULT_PRESETS,
  foldNet,
  forView,
  layout,
  makeNet,
  markOpposite,
  MAX_NETS,
  MAX_TEXT,
  moveNet,
  parseFile,
  PRESET_TYPES,
  removeFace,
  removeNet,
  renderSvg,
  setEdge,
  setFace,
  setNet,
  setVertex,
  SOLID_NAMES,
  SOLIDS,
  validate,
  warnings,
  type Envelope,
  type Mark,
  type Preset,
  type PresetType,
  type Pt,
  type Solid,
  outline,
} from "../../packages/net-core/src";
import { LINK_PREFIX, parseNetsLink, netsLink } from "./links";
import { copyWord, downloadEditable, downloadImage, printPng, downloadBoth } from "./export";
import { handleUndoKeys, useDocumentHistory, redoLabel as redoStepName, undoLabel as undoStepName, stepName, exampleStep } from "../editor-kit";
import "../site/settings-kit.css";
import { FoldCard } from "../site/CardHelp";
import { useMoreBelow } from "../site/useMoreBelow";
import { OptionsBox } from "../site/OptionsBox";
import { VisibilitySwitch } from "../site/VisibilitySwitch";
import { PupilSpaceHint } from "../site/LabelTargets";
import { useCoarsePointer } from "../site/labelTargetHooks";
import { commonVisibility, TARGET_TIP, TARGET_TIP_SPACE, togglePupilSpace, visibilityStep, visibilityWords, type Visibility } from "../editor-kit/visibility";
import { Eye, Shapes, SlidersHorizontal } from "lucide-react";
const STORAGE = copyStorageKey("maths-booklet-tools:nets:v1");
type Doc = Envelope["document"];
/** A face on the diagram: its net and its ID. */
type Address = { net: string; face: string };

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
        return { e: fresh(), recovery: raw, message: "Saved nets data needs recovery. Download the original before starting afresh." };
      }
    }
  } catch {
    return { e: fresh(), recovery: null, message: "Device storage is unavailable. Save an editable file to keep your work." };
  }
  return { e: fresh(), recovery: null, message: "" };
}

const PRESET_NAMES = SHAPE_NAMES;
/** The "Start from" strip (campaign change 3): plain nets first, one press each, Undo puts the teacher's back. */
const START_FROM = ["nets-plain-cube", "nets-plain-cuboid", "nets-plain-triangular-prism", "nets-plain-square-pyramid", "nets-plain-cylinder", "nets-which-are-nets"];
const MARK_NAMES: Record<Mark, string> = { none: "None", dot: "Dot", cross: "Cross", shade: "Shading" };
/** The groups in What pupils see: every face, and every letter, mark, corner label and caption that has text. */
type Kind = "faces" | "letters" | "marks" | "corners" | "captions";
const KINDS: readonly (readonly [Kind, string])[] = [
  ["faces", "Faces"],
  ["letters", "Letters on faces"],
  ["marks", "Marks"],
  ["corners", "Corner letters and lengths"],
  ["captions", "Captions"],
];
function partsOf(doc: Doc, k: Kind): { show: Visibility }[] {
  return doc.nets.flatMap((n): { show: Visibility }[] =>
    k === "faces"
      ? n.faces
      : k === "letters"
        ? n.faces.filter((f) => f.label.text).map((f) => f.label)
        : k === "marks"
          ? n.faces.filter((f) => f.mark.kind !== "none").map((f) => f.mark)
          : k === "corners"
            ? [...n.vertices, ...n.edges].filter((v) => v.label.text).map((v) => v.label)
            : n.caption.text
              ? [n.caption]
              : [],
  );
}
const everyPart = (doc: Doc) => KINDS.flatMap(([k]) => partsOf(doc, k));

/** The reason the last refused change gave, for a live field to show beside itself. */
const FieldErrors = createContext<{ lastError: () => string }>({ lastError: () => "" });
/**
 * A text setting that applies as it is typed (campaign change 2): one undo step per visit to the field, Escape puts
 * back exactly what was there, and text that cannot be used stays with its reason beside it while the drawing keeps
 * its last good version.
 */
function DraftField({
  id,
  label,
  value,
  onCommit,
  disabled,
  onHistory,
}: {
  id?: string;
  label: string;
  value: string;
  onCommit: (value: string) => boolean;
  disabled?: boolean;
  /** Ctrl+Z and Ctrl+Y with nothing typed: the diagram's undo and redo. */
  onHistory?: (event: ReactKeyboardEvent<HTMLInputElement>) => boolean;
}) {
  const errors = useContext(FieldErrors);
  const own = useId();
  const field = useLiveField({
    id: id ?? own,
    value,
    apply: (text) => {
      if (!onCommit(text)) throw Error(errors.lastError() || `${label} cannot take that text.`);
    },
  });
  const { onKeyDown, ...inputProps } = field.inputProps;
  return (
    <>
      <input
        id={id}
        aria-label={label}
        disabled={disabled}
        maxLength={MAX_TEXT}
        {...inputProps}
        onKeyDown={(ev) => {
          if (!field.draft && onHistory?.(ev)) return;
          onKeyDown(ev);
        }}
      />
      {field.message && (
        <span id={field.errorId} className="nets-error" role="alert">
          {field.message}
        </span>
      )}
    </>
  );
}
/**
 * A size in the Shape card (GEO-14): it redraws the net as it is typed, one undo step per visit. "3 cm" is read as
 * 3 squares; a size out of range keeps its reason beside the field and the last good net stays drawn.
 */
function SizeField({ field: f, value, disabled, onSize, onRestore }: { field: (typeof NET_FIELDS)[PresetType][number]; value: number; disabled: boolean; onSize: (v: number) => boolean; onRestore: (v: number) => void }) {
  const errors = useContext(FieldErrors);
  // The size when the visit began: Escape puts the card back to it as the history drops the visit's step.
  const start = useRef(value);
  const live = useLiveField({
    id: useId(),
    value: String(value),
    onVisitStart: () => void (start.current = value),
    apply: (text) => {
      const v = readSize(text),
        problem = sizeProblem(f, v);
      if (problem) throw Error(problem);
      if (!onSize(v)) throw Error(errors.lastError() || "That size cannot be drawn.");
    },
  });
  const { onKeyDown, ...inputProps } = live.inputProps;
  return (
    <label>
      {f.label}
      <input
        aria-label={f.label}
        inputMode="decimal"
        disabled={disabled}
        {...inputProps}
        onKeyDown={(ev) => {
          if (ev.key === "Escape" && live.draft) onRestore(start.current);
          onKeyDown(ev);
        }}
      />
      {live.message && (
        <span id={live.errorId} className="nets-error" role="alert">
          {live.message}
        </span>
      )}
    </label>
  );
}
const ptName = (p: Pt) => `(${p[0]}, ${p[1]})`;

export default function NetsPage({ active = true }: { active?: boolean }) {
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
    [selected, setSelected] = useState<Address | null>(null),
    [adding, setAdding] = useState(false),
    [preset, setPreset] = useState<Preset>(DEFAULT_PRESETS.cube),
    [target, setTarget] = useState("n1"),
    [pending, setPending] = useState<{ e: Envelope; title: string; explanation: string } | null>(null),
    [boxAnchor, setBoxAnchor] = useState<HTMLElement | SVGElement | null>(null);
  const stackRef = useMoreBelow<HTMLElement>(),
    coarse = useCoarsePointer();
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
  const selectedNet = selected ? d.nets.find((n) => n.id === selected.net) : undefined;
  const selectedFace = selectedNet && selected ? selectedNet.faces.find((f) => f.id === selected.face) : undefined;
  const targetNet = d.nets.find((n) => n.id === target) ?? d.nets[0];
  const spaceCount = everyPart(d).filter((o) => o.show === "hidden").length;
  const tally = countPupilSpaces(everyPart(d), (o) => o.show === "hidden", () => true);
  useEffect(() => {
    if (boxAnchor && (!selectedFace || !boxAnchor.isConnected)) setBoxAnchor(null);
  }, [boxAnchor, selectedFace]);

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
  /** The Shape card redraws the chosen net at once (GEO-14): no "Replace" step; Undo puts the old net back. */
  function applyPreset(next: Preset, label: string, quiet = false) {
    if (blocked) return false;
    setPreset(next);
    const ok = commit(() => makeNet(e, targetNet.id, next), label, quiet);
    if (ok) setSelected(null);
    return ok;
  }
  function patch(update: (n: Doc) => void, label?: string) {
    if (blocked) return false;
    const n = structuredClone(e);
    update(n.document);
    return commit(n, label);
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
    setAdding(false);
    setTarget(p.e.document.nets[0].id);
    setView("pupil");
  }
  const netName = (netId: string) => {
    const i = d.nets.findIndex((n) => n.id === netId),
      n = d.nets[i];
    return n?.caption.text ? `net ${n.caption.text}` : d.nets.length > 1 ? `net ${i + 1}` : "the net";
  };
  const faceName = (a: Address) => {
    const n = d.nets.find((x) => x.id === a.net),
      i = n ? n.faces.findIndex((f) => f.id === a.face) : -1,
      f = n?.faces[i];
    return `face ${i + 1}${f?.label.text ? ` (${f.label.text})` : ""}${d.nets.length > 1 ? ` of ${netName(a.net)}` : ""}`;
  };
  function choose(a: Address, anchor: HTMLElement | SVGElement) {
    setSelected(a);
    setTarget(a.net);
    setBoxAnchor(anchor);
  }
  /** What pupils see of a face, its letter or its mark: one undo step. */
  function setPart(a: Address, part: "face" | "label" | "mark", v: Visibility) {
    const what = part === "face" ? faceName(a) : part === "label" ? `the letter on ${faceName(a)}` : `the mark on ${faceName(a)}`;
    return commit(() => setFace(e, a.net, a.face, part === "face" ? { show: v } : part === "label" ? { label: { show: v } } : { mark: { show: v } }), visibilityStep(v, what));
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
        setMessage("Saved nets data changed in another tab. Download its data before replacing it.");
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
      const typing = (event.target as HTMLElement | null)?.closest("input, select, textarea");
      if (typing) return;
      if (event.key === "Escape" && (selected || adding)) {
        setSelected(null);
        setBoxAnchor(null);
        setAdding(false);
        return;
      }
      if (event.key === "Delete" && selected && !blocked) {
        event.preventDefault();
        if (commit(() => removeFace(e, selected.net, selected.face), "remove face")) {
          setSelected(null);
          setBoxAnchor(null);
        }
      }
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
        const incoming = parseNetsLink(location.href);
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
      if (upload.size > 60000) throw Error("This editable file is too large.");
      replace(parseFile(await upload.text()), "Open this diagram?");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    }
  }

  const titleNote = useTitleNote({ active, about: aboutOf(e), disabled: blocked, onSave: (about) => commit(withAbout(e, about), TITLE_NOTE_STEP) });
  const worked = useWorkedNotes({ active, notes: workedOf(e), size: answerSize(answerSvg), disabled: blocked, onSave: (notes) => commit(withWorkedNotes(e, notes), WORKED_STEP) });
  const folded = selectedNet ? foldNet(selectedNet) : null;
  const vertexText = (p: Pt) => selectedNet?.vertices.find((v) => v.at[0] === p[0] && v.at[1] === p[1])?.label;
  const edgeText = (a: Pt, b: Pt) =>
    selectedNet?.edges.find((v) => (v.from[0] === a[0] && v.from[1] === a[1] && v.to[0] === b[0] && v.to[1] === b[1]) || (v.from[0] === b[0] && v.from[1] === b[1] && v.to[0] === a[0] && v.to[1] === a[1]))?.label;

  return (
    <FieldErrors.Provider value={fieldErrorContext}>
      <div className="app-shell booklet-editor pt-editor nets-editor">
        <main className="main-content" id={active ? "main-content" : undefined} tabIndex={-1}>
          <PageHeading title="Nets of 3D shapes" description="Draw nets of cubes, cuboids, prisms and pyramids on centimetre squares, with letters, dots and shading, and faces hidden for pupils.">
            <ResourceSaveStatus text={saveState} />
          </PageHeading>
          <section className="workspace">
            <Panel className="editor-card">
              <EditorToolbar
                examples={
                  <ExampleGallery
                    examples={netsGallery}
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
                menuId="nets-downloads"
                menuOpen={menu}
                onMenuChange={setMenu}
              />
              <EditorDownloadMenu
                wordHelp
                id="nets-downloads"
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
                  link: { action: () => navigator.clipboard.writeText(netsLink(e, location.href)), disabled: blocked, success: "Editable link copied." },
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
                tool="nets"
                examples={netsGallery}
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
                  <div className="pt-resource" data-testid="nets-resource" style={{ width: ((g.width * 96) / 25.4) * fitted.scale, height: ((g.height * 96) / 25.4) * fitted.scale }}>
                    <div className="pt-art" dangerouslySetInnerHTML={{ __html: previewArt(renderSvg(displayed), e, view === "answer") }} />
                    <svg className="nets-overlay" viewBox={`0 0 ${g.width} ${g.height}`} preserveAspectRatio="none" aria-label="Faces of the nets">
                      {g.panels.map((p) => {
                        const net = d.nets.find((n) => n.id === p.net.id)!;
                        const X = (x: number) => p.x + x * g.unit,
                          Y = (y: number) => p.y + y * g.unit;
                        const cells: Pt[] = [];
                        if (adding && net.id === targetNet.id)
                          for (let i = 0; i < p.across; i++) for (let j = 0; j < p.down; j++) if (!net.faces.some((f) => inside([i + 0.5, j + 0.5], outline(f)))) cells.push([i, j]);
                        return (
                          <g key={net.id}>
                            {cells.map(([i, j]) => (
                              <rect
                                key={`${i}-${j}`}
                                className="nets-cell"
                                role="button"
                                tabIndex={blocked ? -1 : 0}
                                aria-label={`Add a square at column ${i + 1}, row ${j + 1}`}
                                x={X(i)}
                                y={Y(j)}
                                width={g.unit}
                                height={g.unit}
                                onClick={() => !blocked && commit(() => addSquare(e, net.id, i, j), "add square")}
                                onKeyDown={(ev) => {
                                  if ((ev.key === "Enter" || ev.key === " ") && !blocked) {
                                    ev.preventDefault();
                                    commit(() => addSquare(e, net.id, i, j), "add square");
                                  }
                                }}
                              />
                            ))}
                            {net.faces.map((f, k) => {
                              const a = { net: net.id, face: f.id },
                                hiddenHere = view === "pupil" && f.show !== "show",
                                words = visibilityWords(f.show);
                              const isSelected = selected?.net === net.id && selected.face === f.id;
                              return (
                                <polygon
                                  key={f.id}
                                  className={`nets-face${isSelected ? " nets-selected" : ""}${hiddenHere ? " nets-hidden-face" : ""}`}
                                  points={outline(f).map((q) => `${X(q[0])},${Y(q[1])}`).join(" ")}
                                  role="button"
                                  tabIndex={blocked ? -1 : 0}
                                  aria-label={`Edit face ${k + 1}${d.nets.length > 1 ? ` of ${netName(net.id)}` : ""}${words ? `, ${words}` : ""}`}
                                  aria-pressed={isSelected}
                                  aria-haspopup="dialog"
                                  data-options-anchor=""
                                  onClick={(ev) => !blocked && choose(a, ev.currentTarget)}
                                  onDoubleClick={() => !blocked && setPart(a, "face", togglePupilSpace(f.show))}
                                  onKeyDown={(ev) => {
                                    if ((ev.key === "Enter" || ev.key === " ") && !blocked) {
                                      ev.preventDefault();
                                      choose(a, ev.currentTarget);
                                    }
                                  }}
                                >
                                  <title>{f.show === "hidden" ? TARGET_TIP_SPACE : f.show === "omit" ? "Left out: prints on neither copy. Click to edit" : TARGET_TIP}</title>
                                </polygon>
                              );
                            })}
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>
              </div>
              {boxAnchor && selected && selectedNet && selectedFace && (
                <OptionsBox anchor={boxAnchor} anchorKey={`${selected.net}-${selected.face}`} focusField={!coarse} title={faceName(selected).replace(/^./, (c) => c.toUpperCase())} onClose={() => setBoxAnchor(null)}>
                  <VisibilitySwitch name="The face" caption="The face" value={selectedFace.show} disabled={blocked} onChange={(v) => setPart(selected, "face", v)} />
                  <div className="pt-fields">
                    <label>
                      Letter or word
                      <DraftField
                        key={`${selected.net}-${selected.face}`}
                        id="nets-face-label"
                        label="Face label"
                        value={selectedFace.label.text}
                        disabled={blocked}
                        onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
                        onCommit={(v) => commit(() => setFace(e, selected.net, selected.face, { label: { text: v, ...(v.trim() ? {} : { show: "show" }) } }), "label face", true)}
                      />
                    </label>
                    <label>
                      Mark
                      <select
                        aria-label="Face mark"
                        value={selectedFace.mark.kind}
                        disabled={blocked}
                        onChange={(ev) => commit(() => setFace(e, selected.net, selected.face, { mark: { kind: ev.target.value as Mark } }), "mark face")}
                      >
                        {(Object.keys(MARK_NAMES) as Mark[]).map((m) => (
                          <option key={m} value={m}>
                            {MARK_NAMES[m]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <VisibilitySwitch name="Its letter" caption="Its letter" value={selectedFace.label.show} disabled={blocked || !selectedFace.label.text} onChange={(v) => setPart(selected, "label", v)} />
                  <VisibilitySwitch name="Its mark" caption="Its mark" value={selectedFace.mark.show} disabled={blocked || selectedFace.mark.kind === "none"} onChange={(v) => setPart(selected, "mark", v)} />
                  <details>
                    <summary>Corner letters and lengths</summary>
                    <div className="nets-corners">
                      {selectedFace.points.map((p, k) => {
                        const v = vertexText(p);
                        const q = selectedFace.points[(k + 1) % selectedFace.points.length];
                        const len = edgeText(p, q);
                        return (
                          <div key={`${p[0]},${p[1]}`} className="nets-corner-row">
                            <label>
                              Corner {ptName(p)}
                              <DraftField
                                label={`Corner ${ptName(p)} letter`}
                                value={v?.text ?? ""}
                                disabled={blocked}
                                onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
                                onCommit={(t) => commit(() => setVertex(e, selected.net, p, { text: t, ...(t.trim() ? {} : { show: "show" }) }), "corner letter", true)}
                              />
                            </label>
                            <label className="pt-hide">
                              <input
                                type="checkbox"
                                disabled={blocked || !v?.text}
                                checked={v?.show === "hidden"}
                                onChange={(ev) => commit(() => setVertex(e, selected.net, p, { show: ev.target.checked ? "hidden" : "show" }), "pupil space on corner letter")}
                              />
                              Pupil space{v?.show === "omit" ? " (left out now)" : ""}
                            </label>
                            <label>
                              Edge to {ptName(q)}
                              <DraftField
                                label={`Edge ${ptName(p)} to ${ptName(q)} label`}
                                value={len?.text ?? ""}
                                disabled={blocked}
                                onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
                                onCommit={(t) => commit(() => setEdge(e, selected.net, p, q, { text: t, ...(t.trim() ? {} : { show: "show" }) }), "edge label", true)}
                              />
                            </label>
                            <label className="pt-hide">
                              <input
                                type="checkbox"
                                disabled={blocked || !len?.text}
                                checked={len?.show === "hidden"}
                                onChange={(ev) => commit(() => setEdge(e, selected.net, p, q, { show: ev.target.checked ? "hidden" : "show" }), "pupil space on edge label")}
                              />
                              Pupil space{len?.show === "omit" ? " (left out now)" : ""}
                            </label>
                          </div>
                        );
                      })}
                    </div>
                    <p className="pt-note">Corners are in grid squares from the panel&apos;s top-left corner. Letters and lengths print outside the net.</p>
                  </details>
                  <div className="md-options-actions">
                    <button
                      type="button"
                      disabled={blocked || !folded?.ok}
                      title={
                        !folded
                          ? "Only nets of cubes and cuboids can be folded."
                          : !folded.ok
                            ? `This net does not fold: ${folded.reason}.`
                            : "Marks the face that ends up opposite, as a pupil space."
                      }
                      onClick={() => commit(() => markOpposite(e, selected.net, selected.face, selectedFace.mark.kind === "none" ? undefined : (selectedFace.mark.kind as Exclude<Mark, "none">)), "mark opposite face")}
                    >
                      Mark the opposite face
                    </button>
                    <button
                      type="button"
                      disabled={blocked}
                      onClick={() => {
                        if (commit(() => removeFace(e, selected.net, selected.face), "remove face")) {
                          setSelected(null);
                          setBoxAnchor(null);
                        }
                      }}
                    >
                      Remove this face
                    </button>
                  </div>
                </OptionsBox>
              )}
              <EditorFoot
                zoom={zoom}
                onZoom={setZoom}
                scale={fitted.scale}
                size={<CopyStatus teacher={view === "answer"} count={tally} width={g.width / 10} height={g.height / 10} />}
                status={shownMessage}
                hint={<EditorHint tool="nets">Click a face for its options. Double-click it for a pupil space. Turn on Add squares, then click empty squares to build a net.</EditorHint>}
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
            <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Nets settings">
              <ReturnToDiagram />
              {/* One column (the usability rollout, 22 Nov 2026): the main cards open, the rarer groups folded. */}
              <FoldCard
                tool="nets"
                title="What pupils see"
                icon={Eye}
                defaultOpen
                summary={spaceCount === 0 ? "No pupil spaces" : `${spaceCount} pupil space${spaceCount === 1 ? "" : "s"}`}
                help={
                  <p className="pt-note">
                    Show: printed on both copies. Pupil space: nothing for pupils (they draw the face or write the letter), printed in the answer colour on the answers copy. Leave out: printed on neither copy, but kept.
                  </p>
                }
              >
                {KINDS.map(([k, name]) => {
                  const all = commonVisibility(partsOf(d, k).map((o) => o.show));
                  return (
                    all && (
                      <VisibilitySwitch
                        key={k}
                        name={name}
                        caption={name}
                        value={all}
                        disabled={blocked}
                        onChange={(v) => patch((n) => partsOf(n, k).forEach((o) => (o.show = v)), visibilityStep(v, `all ${name.toLowerCase()}`))}
                      />
                    )
                  );
                })}
                <PupilSpaceHint count={spaceCount} disabled={blocked} onClear={() => patch((n) => everyPart(n).forEach((o) => o.show === "hidden" && (o.show = "show")), "show all")}>
                  Double-click a face for a pupil space.
                </PupilSpaceHint>
              </FoldCard>
              <TypeTheMathsCard
                document={e}
                tool="nets"
                disabled={blocked}
                placeholder="cuboid 3 by 2 by 1"
                examples={["cube net 5", "cylinder radius 1 height 4"]}
                read={readNet}
                help="Type a shape and its sizes in grid squares. MathsDock draws that net in place of the one chosen; it never folds, measures or fills anything in for pupils. Undo puts your net back."
                onDraw={(text) => applyPreset(typedNet(text), `draw a ${SHAPE_NAMES[typedNet(text).type].toLowerCase()} net`)}
              />
              <FoldCard tool="nets" title="Shape" icon={Shapes} defaultOpen summary={PRESET_NAMES[preset.type]}>
                <div className="pt-fields">
                  <label>
                    Net of a
                    <select
                      aria-label="Shape"
                      value={preset.type}
                      disabled={blocked}
                      onChange={(ev) => {
                        const t = ev.target.value as PresetType;
                        applyPreset(DEFAULT_PRESETS[t], `change to a ${PRESET_NAMES[t].toLowerCase()} net`);
                      }}
                    >
                      {PRESET_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {PRESET_NAMES[t]}
                        </option>
                      ))}
                    </select>
                  </label>
                  {NET_FIELDS[preset.type].map((f) => (
                    <SizeField
                      key={`${preset.type}-${f.key}`}
                      field={f}
                      disabled={blocked}
                      value={(preset as unknown as Record<string, number>)[f.key]}
                      onSize={(v) => applyPreset({ ...preset, [f.key]: v } as Preset, `change ${f.label.replace(/ \(.*\)$/, "").toLowerCase()}`, true)}
                      onRestore={(v) => setPreset((p) => ({ ...p, [f.key]: v }) as Preset)}
                    />
                  ))}
                </div>
                {preset.type === "cube" && <p className="pt-note">Net {preset.net}: {CUBE_NET_NAMES[preset.net - 1]}.</p>}
                <p className="pt-note">Changes here redraw {netName(targetNet.id)} at once. Undo puts it back.</p>
                {/* Next steps (campaign change 5): each chip offers one step and does nothing until pressed. */}
                <div className="nets-next" role="group" aria-label="Next steps">
                  <span>Next:</span>
                  <button
                    type="button"
                    className="nets-chip"
                    disabled={blocked || !targetNet.faces.length || targetNet.faces.every((f) => f.show === "hidden")}
                    onClick={() => patch((n) => n.nets.find((x) => x.id === targetNet.id)!.faces.forEach((f) => (f.show = "hidden")), "pupil space on the net")}
                  >
                    Pupils draw it (every face a pupil space)
                  </button>
                  <button
                    type="button"
                    className="nets-chip"
                    disabled={blocked || targetNet.faces.length > 26 || targetNet.faces.every((f) => f.label.text)}
                    onClick={() => patch((n) => n.nets.find((x) => x.id === targetNet.id)!.faces.forEach((f, k) => !f.label.text && (f.label.text = String.fromCharCode(65 + k))), "letter the faces")}
                  >
                    Letter the faces A, B, C…
                  </button>
                  <button
                    type="button"
                    className="nets-chip"
                    disabled={blocked || d.nets.length >= MAX_NETS}
                    onClick={() => {
                      const caption = d.nets.length === 1 && !d.nets[0].caption.text ? "B" : "";
                      if (commit(() => addNet(caption ? setNet(e, d.nets[0].id, { caption: { text: "A" } }) : e, preset, caption), "add net")) setTarget(`n${d.nets.length + 1}`);
                    }}
                  >
                    Add as another net
                  </button>
                </div>
                <label className="pt-hide" title="Click empty squares to add square faces, for building a net or one that is not a net.">
                  <input type="checkbox" disabled={blocked} checked={adding} onChange={(ev) => setAdding(ev.target.checked)} />
                  Add squares to {netName(targetNet.id)} by clicking the grid
                </label>
              </FoldCard>
              {/* Focused first screen (campaign change 3): each net's settings and the paper are folded here. */}
              <FoldCard
                tool="nets"
                title="More options"
                icon={SlidersHorizontal}
                summary={`${d.nets.length === 1 ? "1 net" : `${d.nets.length} nets`} · ${d.grid === "squares" ? `${d.unitCm} cm squares` : d.grid === "dots" ? `${d.unitCm} cm dots` : "plain paper"}`}
                help={
                  <>
                    <p className="pt-note">
                      Cube and cuboid nets are checked: a teacher note says when one does not fold, and which lettered faces end up opposite. Nothing is
                      marked for you unless you press Mark the opposite face.
                    </p>
                    <p className="pt-note">Copy for Word carries the physical size shown under the nets; preview zoom never changes it.</p>
                  </>
                }
              >
                <section className="nets-more" aria-label="Nets">
                <h3>{d.nets.length === 1 ? "The net" : "Nets"}</h3>
                {d.nets.map((net, i) => (
                  <fieldset key={net.id} className="md-kit-group">
                    <legend>{d.nets.length > 1 ? `Net ${i + 1}` : "The net"}</legend>
                    <div className="pt-fields">
                      <label>
                        Caption
                        <DraftField
                          label={`Net ${i + 1} caption`}
                          value={net.caption.text}
                          disabled={blocked}
                          onCommit={(t) => commit(() => setNet(e, net.id, { caption: { text: t, ...(t.trim() ? {} : { show: "show" }) } }), "caption", true)}
                        />
                      </label>
                      <label>
                        Folds into a
                        <select aria-label={`Net ${i + 1} solid`} value={net.solid} disabled={blocked} onChange={(ev) => commit(() => setNet(e, net.id, { solid: ev.target.value as Solid }), "solid")}>
                          {SOLIDS.map((s) => (
                            <option key={s} value={s}>
                              {SOLID_NAMES[s]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Grid width in squares (0 = fit the net)
                        <input
                          type="number"
                          min={0}
                          max={40}
                          aria-label={`Net ${i + 1} squares across`}
                          disabled={blocked}
                          value={net.size.across}
                          onChange={(ev) => commit(() => setNet(e, net.id, { size: { ...net.size, across: Math.max(0, Math.min(40, Math.round(Number(ev.target.value) || 0))) } }), "panel size")}
                        />
                      </label>
                      <label>
                        Grid height in squares (0 = fit the net)
                        <input
                          type="number"
                          min={0}
                          max={40}
                          aria-label={`Net ${i + 1} squares down`}
                          disabled={blocked}
                          value={net.size.down}
                          onChange={(ev) => commit(() => setNet(e, net.id, { size: { ...net.size, down: Math.max(0, Math.min(40, Math.round(Number(ev.target.value) || 0))) } }), "panel size")}
                        />
                      </label>
                    </div>
                    <VisibilitySwitch
                      name={`Net ${i + 1} caption`}
                      caption="Caption"
                      value={net.caption.show}
                      disabled={blocked || !net.caption.text}
                      onChange={(v) => commit(() => setNet(e, net.id, { caption: { show: v } }), visibilityStep(v, "the caption"))}
                    />
                    <label className="pt-hide">
                      <input
                        type="checkbox"
                        disabled={blocked || !net.faces.length}
                        checked={net.faces.length > 0 && net.faces.every((f) => f.show === "hidden")}
                        onChange={(ev) => patch((n) => n.nets[i].faces.forEach((f) => (f.show = ev.target.checked ? "hidden" : "show")), ev.target.checked ? "pupil space on the net" : "show the net")}
                      />
                      Every face a pupil space (pupils draw the net)
                    </label>
                    <div className="pt-row" role="group" aria-label={`Move net ${i + 1}`}>
                      {(
                        [
                          ["Left", -1, 0],
                          ["Right", 1, 0],
                          ["Up", 0, -1],
                          ["Down", 0, 1],
                        ] as const
                      ).map(([name, dx, dy]) => (
                        <button key={name} type="button" disabled={blocked} onClick={() => commit(() => moveNet(e, net.id, dx, dy), "move net")}>
                          {name}
                        </button>
                      ))}
                      {d.nets.length > 1 && (
                        <button
                          type="button"
                          disabled={blocked}
                          onClick={() => {
                            if (commit(() => removeNet(e, net.id), "remove net")) {
                              setSelected(null);
                              setTarget(d.nets[0].id === net.id ? d.nets[1].id : d.nets[0].id);
                            }
                          }}
                        >
                          Remove net {i + 1}
                        </button>
                      )}
                    </div>
                  </fieldset>
                ))}
                </section>
                <section className="nets-more" aria-label="Paper">
                <h3>Paper</h3>
                <div className="pt-fields">
                  <label className="pt-wide">
                    Grid
                    <select aria-label="Grid" value={d.grid} disabled={blocked} onChange={(ev) => patch((n) => void (n.grid = ev.target.value as Doc["grid"]), "grid")}>
                      <option value="squares">Centimetre squares</option>
                      <option value="dots">Dots</option>
                      <option value="none">Plain paper</option>
                    </select>
                  </label>
                  <label>
                    Square size
                    <select aria-label="Square size" value={d.unitCm} disabled={blocked} onChange={(ev) => patch((n) => void (n.unitCm = Number(ev.target.value) as Doc["unitCm"]), "square size")}>
                      <option value={1}>1 cm</option>
                      <option value={0.5}>0.5 cm</option>
                    </select>
                  </label>
                  <label>
                    Lines
                    <select aria-label="Lines" value={d.lines ?? "normal"} disabled={blocked} onChange={(ev) => patch((n) => setLines(n, ev.target.value as LineWeight), "lines")}>
                      {LINE_WEIGHTS.map((v) => (
                        <option key={v} value={v}>
                          {LINE_WEIGHT_NAMES[v]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                </section>
              </FoldCard>
            </aside>
          </section>
          {recovery !== null && (
            <section className="panel-card pt-recovery" role="alert">
              <h2>Protect saved data</h2>
              <p>{message}</p>
              <button
                onClick={() => {
                  downloadBlob(new Blob([recovery], { type: "application/json" }), downloadName("nets", "json", { recovery: true }));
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
function inside(p: Pt, poly: readonly Pt[]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i],
      [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
