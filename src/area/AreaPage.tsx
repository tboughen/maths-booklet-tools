import { useTitleNote } from "../site/TitleNote";
import { useWorkedNotes } from "../site/WorkedNotes";
import { WORKED_STEP, withWorkedNotes } from "../site/workedNotesData";
import { answerSize, previewArt, workedIssue } from "../export/worked";
import { workedOf } from "../../packages/envelope-core/src/worked";
import { TITLE_NOTE_STEP, withAbout } from "../site/titleNoteData";
import { aboutOf } from "../../packages/envelope-core/src/about";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useResourceFit } from "../site/useResourceFit";
import { ExampleGallery, ReturnToDiagram } from "../examples/ExampleGallery";
import { areaGallery } from "../examples/galleryCatalogue";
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
import { EditorHint } from "../site/EditorHint";
import { PageHeading, Panel } from "../site/PageHeading";
import { RatioDialog } from "../ratio-table/RatioDialog";
import { copyPngToClipboard, downloadBlob } from "../export/clipboard";
import { housePreference, setLines } from "../site/houseStyle";
import { LINE_WEIGHTS, LINE_WEIGHT_NAMES, MIN_TEXT_PT, startingTextPt, type LineWeight } from "../../packages/envelope-core/src/house-style";
import {
  ARCS,
  canonical,
  dropHeights,
  extent,
  heightFoot,
  hitAnchors,
  holeFor,
  label as makeLabel,
  layout,
  MAX_CORNERS,
  parseFile,
  PART_NAMES,
  PARTS,
  PRESET_NAMES,
  PRESETS,
  printed,
  prune,
  presetOf,
  withPreset,
  renderSvg,
  starter,
  stretch,
  validate,
  type AreaDocument,
  type ArcKind,
  type CirclePart,
  type Envelope,
  type Hole,
  type Label,
  type Polygon,
  type Preset,
  type Shape,
} from "../../packages/area-core/src";
import { areaLink, LINK_PREFIX, parseAreaLink } from "./links";
import { copyWord, downloadBoth, downloadEditable, downloadImage, printPng } from "./export";
import { handleUndoKeys, objectKeyCommand, openDraft, redoLabel as redoStepName, stepName, exampleStep, undoLabel as undoStepName, useDocumentHistory, useDraftAutosave } from "../editor-kit";
import { downloadName } from "../export/filenames";
import "../probability-tree/probability-tree.css";
import "./area.css";
import "../site/settings-kit.css";
import { FoldCard } from "../site/CardHelp";
import { useMoreBelow } from "../site/useMoreBelow";
import { OptionsBox } from "../site/OptionsBox";
import { VisibilitySwitch } from "../site/VisibilitySwitch";
import { PupilSpaceHint } from "../site/LabelTargets";
import { useCoarsePointer } from "../site/labelTargetHooks";
import { commonVisibility, TARGET_TIP, TARGET_TIP_SPACE, togglePupilSpace, visibilityStep, visibilityWords, type Visibility } from "../editor-kit/visibility";
import { houseVisibility, withHouseVisibility } from "../editor-kit/houseLabelVisibility";
import { LiveDraftField, type CommitResult } from "../figures/LiveDraftField";
import { typedLabel } from "../figures/typedLabel";
import { StartFromStrip } from "../examples/StartFromStrip";
import { Eye, Layers, Printer, Square, Tag } from "lucide-react";

const STORAGE = copyStorageKey("maths-booklet-tools:area:v1");
/** The Start from strip (campaign change 3): the plain shapes, one press each. */
const START_FROM = ["area-plain-rectangle", "area-plain-l-shape", "area-plain-triangle", "area-plain-trapezium", "area-plain-circle", "area-plain-semicircle"];
type View = "pupil" | "answer";
const ARC_NAMES: Record<ArcKind, string> = { none: "Straight", out: "Semicircle added", in: "Semicircle cut out" };
const pointName = (id: string) => (id === "o" ? "The centre" : id === "a" ? "End A of the line" : id === "b" ? "End B of the line" : /^v\d+$/.test(id) ? `Corner ${id.slice(1)}` : id);

/** A new diagram starts at the teacher's house style (U111); saved diagrams keep their own settings. */
function housed(e: Envelope): Envelope {
  const house = housePreference(),
    n = structuredClone(e);
  const pt = startingTextPt(house.style, 11, { max: 14 });
  n.document.fontPt = pt === 11 ? undefined : pt;
  n.document.lines = house.lines === "bold" ? "bold" : undefined;
  return validate(n);
}
const fresh = () => housed(starter("l-shape"));

function initial() {
  const start = openDraft({ key: STORAGE, parse: parseFile, fresh, recoveryMessage: "Saved area and perimeter data needs recovery. Download the original before starting afresh." });
  return { e: start.document, recovery: start.recovery, message: start.message };
}

/**
 * A settings field that applies as it is typed (campaign change 2, wave B): one undo step per visit, Escape puts back
 * what the diagram held, and text that cannot be drawn keeps the last good drawing with its reason beside the field.
 */
function DraftField({ label, value, onCommit, disabled, maxLength = 24, inputMode, onHistory, onVisitStart, onEnter }: {
  /** With nothing typed, Ctrl+Z / Ctrl+Y go to the diagram's undo; return true when handled. */
  onHistory?: (event: ReactKeyboardEvent<HTMLInputElement>) => boolean;
  label: string;
  value: string;
  onCommit: (value: string) => CommitResult;
  disabled?: boolean;
  maxLength?: number;
  inputMode?: "decimal" | "text";
  onVisitStart?: () => void;
  onEnter?: () => void;
}) {
  return <LiveDraftField label={label} value={value} onCommit={onCommit} disabled={disabled} maxLength={maxLength} inputMode={inputMode} onHistory={onHistory} onVisitStart={onVisitStart} onEnter={onEnter} />;
}

const num = (s: string) => (/^-?\d+(\.\d+)?$/.test(s.trim()) ? Number(s) : NaN);
const round = (v: number) => Math.round(v * 10) / 10;

export default function AreaPage({ active = true }: { active?: boolean }) {
  const [startup] = useState(initial),
    documentHistory = useDocumentHistory<Envelope>(startup.e, { equals: (a, b) => canonical(a) === canonical(b) }),
    history = documentHistory.history;
  const [recovery, setRecovery] = useState<string | null>(startup.recovery),
    [protectedCopy, setProtectedCopy] = useState(false),
    [message, setMessage] = useState(startup.message),
    [zoom, setZoom] = useState(0),
    [view, setView] = useState<View>("pupil"),
    [menu, setMenu] = useState<MenuKind | false>(false),
    [busy, setBusy] = useState(false),
    [selected, setSelected] = useState<string | null>(null),
    // A message for the open options box, beside its cause (GEO-11).
    [boxNote, setBoxNote] = useState(""),
    // The Start from example now showing, until the teacher changes it.
    [startedFrom, setStartedFrom] = useState<{ id: string; text: string } | null>(null),
    [boxAnchor, setBoxAnchor] = useState<HTMLElement | null>(null),
    [pending, setPending] = useState<{ e: Envelope; title: string; explanation: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const e = history.present,
    d = e.document,
    s = d.shape,
    g = useMemo(() => layout(e), [e]),
    blocked = busy || recovery !== null || pending !== null;
  const fitted = useResourceFit((g.width * 96) / 25.4, (g.height * 96) / 25.4, zoom, (w) => (w < 500 ? 72 : 120));
  const answerSvg = useMemo(() => renderSvg(e, "answer"), [e]);
  const viewSvg = useMemo(() => (view === "answer" ? answerSvg : renderSvg(e, "pupil")), [e, view, answerSvg]);
  const issue = [...g.issues, workedIssue(answerSvg, e)].filter(Boolean).join(" ");
  const slots = g.geometry.slots;
  // Place ids name sides, heights and circle parts by position, so the selection lets go, for good, whenever the
  // places or the outline's form change (by any edit, undo or redo). Width and height stretches keep it.
  const placesKey = useMemo(() => {
    let form: string = s.type === "circle" ? s.part : "";
    if (s.type === "polygon") {
      const { width, height } = extent(s),
        x0 = Math.min(...s.corners.map((c) => c.x)),
        y0 = Math.min(...s.corners.map((c) => c.y));
      form = s.corners.map((c) => `${Math.round(((c.x - x0) / width) * 100)},${Math.round(((c.y - y0) / height) * 100)}`).join(" ");
    }
    return `${form}|${slots.map((x) => `${x.id}:${x.name}`).join(",")}`;
  }, [s, slots]);
  const [seenPlaces, setSeenPlaces] = useState(placesKey);
  if (seenPlaces !== placesKey) {
    setSeenPlaces(placesKey);
    setSelected(null);
  }
  const current = selected && slots.some((x) => x.id === selected) ? selected : null;
  const chosen = current ? d.labels.find((l) => l.id === current) : undefined;
  const labelAtVisit = useRef<ReturnType<typeof makeLabel> | null>(null);
  useEffect(() => setBoxNote(""), [selected]);
  const pxPerMm = (96 / 25.4) * fitted.scale;
  const stackRef = useMoreBelow<HTMLElement>(),
    coarse = useCoarsePointer();
  const spaceCount = d.labels.filter((l) => houseVisibility(l) === "hidden").length;
  const tally = countPupilSpaces(d.labels, (l) => houseVisibility(l) === "hidden", (l) => !!l.answer.trim());
  // Never promise answers the answers copy would not hold.
  // The box closes when its place goes (a new shape, an undo).
  useEffect(() => {
    if (boxAnchor && (!current || !boxAnchor.isConnected)) setBoxAnchor(null);
  }, [boxAnchor, current]);

  function commit(next: Envelope | null | (() => Envelope), label?: string) {
    if (recovery !== null || !next) return false;
    try {
      const valid = validate(typeof next === "function" ? next() : next);
      documentHistory.commit(valid, label);
      setMessage("");
      return true;
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
      return false;
    }
  }
  function patch(update: (n: AreaDocument) => void, label?: string) {
    if (blocked) return false;
    const n = structuredClone(e);
    update(n.document);
    return commit(n, label);
  }
  /** Changes the selected label, adding it first if the place has none yet. */
  function setLabel(id: string, update: (l: Label) => void, label?: string) {
    return patch((n) => {
      let l = n.labels.find((x) => x.id === id);
      if (!l) {
        l = makeLabel(id);
        n.labels.push(l);
      }
      update(l);
    }, label);
  }
  /** What pupils see of one label: one undo step. Nothing typed yet gives a message instead. */
  function setVisibility(id: string, v: Visibility) {
    const label = d.labels.find((l) => l.id === id) ?? makeLabel(id);
    let next = withHouseVisibility(label, v, "the length");
    // A place with nothing typed becomes a pupil space at once, with no answer saved yet: the status line flags it
    // and the box asks for the answer (GEO-11). A letter still needs its answer first, and the box says so.
    if (typeof next === "string" && v === "hidden" && !label.text.trim() && !label.answer.trim()) next = { ...label, state: "hidden", text: "", answer: "" };
    if (typeof next === "string") {
      if (boxAnchor) {
        setBoxNote(next);
        requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.md-options-box input[aria-label^="Saved answer"]')?.focus());
      } else setMessage(next);
      return false;
    }
    setBoxNote("");
    return setLabel(id, (l) => void Object.assign(l, next), visibilityStep(v, `the label on ${slotName(id)}`));
  }
  /** Every label at once; one undo step. Labels with nothing typed stay as they are. */
  function setAll(v: Visibility, only?: Visibility) {
    let skipped = 0;
    const ok = patch((n) => {
      n.labels = n.labels.map((l) => {
        if (only && houseVisibility(l) !== only) return l;
        const next = withHouseVisibility(l, v, "the length");
        if (typeof next === "string") {
          skipped++;
          return l;
        }
        return next;
      });
    }, visibilityStep(v, "all labels"));
    if (ok && skipped) setMessage(`${skipped === 1 ? "One label has" : `${skipped} labels have`} nothing typed, so ${skipped === 1 ? "it stays" : "they stay"} as before.`);
  }
  function removeLabel(id: string) {
    if (!d.labels.some((l) => l.id === id)) return;
    patch((n) => void (n.labels = n.labels.filter((l) => l.id !== id)), "remove label");
  }
  /** A new shape keeps every label it still has a place for; Undo brings back any it lost. */
  function setShape(update: (n: AreaDocument) => void, label: string, base: Envelope = e) {
    if (blocked) return false;
    const n = structuredClone(base);
    update(n.document);
    if (!n.document.hole && n.document.shaded === "hole") n.document.shaded = "none";
    const kept = prune(n);
    const lostLabels = d.labels.length - kept.document.labels.length,
      lostNames = d.names.length - kept.document.names.length;
    const ok = commit(kept, label);
    const parts = [...(lostLabels ? [lostLabels === 1 ? "One label" : `${lostLabels} labels`] : []), ...(lostNames ? [lostNames === 1 ? "one point name" : `${lostNames} point names`] : [])];
    if (ok && parts.length) {
      const one = lostLabels + lostNames === 1;
      const list = parts.join(" and ");
      setMessage(`${list[0].toUpperCase()}${list.slice(1)} ${one ? "has" : "have"} no place on the new shape and ${one ? "was" : "were"} removed. Undo brings ${one ? "it" : "them"} back.`);
    }
    return ok;
  }
  function setPolygon(update: (p: Polygon) => void, label: string) {
    if (s.type !== "polygon") return false;
    return setShape((n) => update(n.shape as Polygon), label);
  }
  function setCircle(update: (c: Extract<Shape, { type: "circle" }>) => void, label: string) {
    if (s.type !== "circle") return false;
    return setShape((n) => update(n.shape as Extract<Shape, { type: "circle" }>), label);
  }
  const undo = () => !blocked && documentHistory.undo();
  const redo = () => !blocked && documentHistory.redo();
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
    setView("pupil");
  }

  // Autosave with protection for another tab's newer draft (the shared device-draft adapter).
  const savedText = useMemo(() => canonical(history.present), [history.present]);
  const { saveState, keepStored } = useDraftAutosave({
    key: STORAGE,
    text: savedText,
    paused: recovery !== null,
    onConflict: (raw, reason) => {
      setRecovery(raw);
      setProtectedCopy(false);
      setMessage(reason === "newer" ? "A newer draft exists in another tab. Its saved data is protected." : "Saved data changed in another tab. Download its data before replacing it.");
    },
  });
  useEffect(() => {
    if (!active) return;
    const key = (event: KeyboardEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return;
      if (handleUndoKeys(event, { undo, redo })) return;
      // U9: Escape deselects; Delete removes the selected label, as one undo step.
      const command = objectKeyCommand(event);
      if (!command || !current || blocked) return;
      if (command.kind === "deselect") {
        setSelected(null);
        setBoxAnchor(null);
      }
      else if (command.kind === "delete" && chosen) {
        event.preventDefault();
        removeLabel(current);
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
        const incoming = parseAreaLink(location.href);
        linkPending.current = true;
        replace(incoming, "Open the linked area and perimeter diagram?");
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
      if (upload.size > 200000) throw Error("This editable file is too large.");
      replace(parseFile(await upload.text()), "Open this area and perimeter diagram?");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    }
  }

  /* ---------- Shape editing ---------- */

  const size = s.type === "polygon" ? extent(s) : null;
  // The shape when the teacher came into the width or height field: a typed size stretches that shape, so typing
  // "1", "12", "120" never compounds rounding through the sizes on the way (change 2).
  const resizeBase = useRef<Envelope | null>(null);
  function resize(axis: "width" | "height", text: string) {
    const base = resizeBase.current ?? e;
    const size = base.document.shape.type === "polygon" ? extent(base.document.shape) : null;
    if (!size) return false;
    const v = num(text);
    if (!(v >= 10 && v <= 150)) {
      return "Give a size from 10 to 150 mm.";
    }
    const k = v / size[axis];
    return setShape((n) => Object.assign(n, stretch(n, axis === "width" ? k : 1, axis === "height" ? k : 1)), axis === "width" ? "change width" : "change height", base);
  }
  /**
   * A new shape comes with its own example labels, so no old length is left on the wrong side (GEO-09). The old shape
   * and labels are one Undo away, and the message says so.
   */
  function applyPreset(p: Preset) {
    if (blocked) return;
    let next: Envelope;
    try {
      next = prune(withPreset(e, p));
    } catch (err) {
      return setMessage(err instanceof Error ? err.message : String(err));
    }
    if (commit(next, `change shape to ${PRESET_NAMES[p].toLowerCase()}`)) {
      setSelected(null);
      const words = next.document.labels.filter((l) => l.state === "value").map((l) => l.text);
      setMessage(`${PRESET_NAMES[p]}${words.length ? ` with its example lengths (${words.join(", ")})` : ""}. Click a label to change it. Undo brings back the old shape and labels.`);
    }
  }
  function setHole(next: Hole | null) {
    setShape((n) => {
      n.hole = next;
      if (next && n.shaded === "none") n.shaded = "shape";
    }, next ? "add hole" : "remove hole");
  }
  const titleNote = useTitleNote({ active, about: aboutOf(e), disabled: blocked, onSave: (about) => commit(withAbout(e, about), TITLE_NOTE_STEP) });
  const worked = useWorkedNotes({ active, notes: workedOf(e), size: answerSize(answerSvg), disabled: blocked, onSave: (notes) => commit(withWorkedNotes(e, notes), WORKED_STEP) });
  const anchors = hitAnchors(e, g);
  const currentPreset = presetOf(d);
  const slotName = (id: string) => slots.find((x) => x.id === id)?.name ?? id;
  const mmField = (labelText: string, value: number, apply: (v: number) => CommitResult, min: number, max: number, onVisitStart?: () => void) => (
    <DraftField
      onVisitStart={onVisitStart}
      label={labelText}
      value={String(round(value))}
      inputMode="decimal"
      maxLength={7}
      disabled={blocked}
      onCommit={(v) => {
        const x = num(v);
        if (!(x >= min && x <= max)) return `Type a number from ${min} to ${max}.`;
        return apply(x);
      }}
    />
  );
  return (
    <div className="app-shell booklet-editor pt-editor area-editor">
      <main className="main-content" id={active ? "main-content" : undefined} tabIndex={-1}>
        <PageHeading title="Area and perimeter" description="Draw compound shapes, triangles, trapeziums, circles, semicircles and sectors, with lengths given or left for pupils.">
          <ResourceSaveStatus text={saveState} />
        </PageHeading>
        <section className="workspace">
          <Panel className="editor-card">
            <EditorToolbar
              examples={
                <ExampleGallery
                  examples={areaGallery}
                  active={active}
                  disabled={blocked}
                  onUse={(resource, title) => accept({ e: resource, title, explanation: "" }, exampleStep(title))}
                  onWorked={(resource) => commit(resource, "use worked version")}
                />
              }
              answers={<AnswerCopyToggle checked={view === "answer"} disabled={blocked} onChange={(checked) => setView(checked ? "answer" : "pupil")} />}
              canUndo={!blocked && history.past.length > 0}
              undoLabel={undoStepName(history)}
              resetStep={history.resetStep}
              active={active}
              redoLabel={redoStepName(history)}
              canRedo={!blocked && history.future.length > 0}
              onUndo={undo}
              onRedo={redo}
              onReset={() => accept({ e: fresh(), title: "Reset the area and perimeter diagram?", explanation: "" })}
              resetDisabled={blocked}
              exportDisabled={blocked || !!issue}
              menuDisabled={blocked}
              busy={busy}
              onCopy={() => void run(() => copyWord(e, view), "Copied for Word at " + formatResourceSize(g.width / 10, g.height / 10) + ". Paste with Ctrl+V.")}
              onCopyClipboard={() => void run(() => copyPngToClipboard(() => printPng(e, view)))}
              menuId="area-downloads"
              menuOpen={menu}
              onMenuChange={setMenu}
            />
            <EditorDownloadMenu
              wordHelp
              id="area-downloads"
              open={menu}
              active={active}
              onClose={() => setMenu(false)}
              onBusyChange={setBusy}
              onMessage={setMessage}
              actions={diagramFileMenu({
                about: titleNote.item,
                worked: worked.item,
                both: { action: () => downloadBoth(e), disabled: blocked || !!issue, success: "Pupil and answers ZIP download started." },
                svg: { action: () => downloadImage(e, "svg", "pupil"), disabled: blocked || !!issue, success: "SVG download started." },
                png: { action: () => downloadImage(e, "png", "pupil"), disabled: blocked || !!issue, success: "PNG download started." },
                pdf: { action: () => downloadImage(e, "pdf", "pupil"), disabled: blocked || !!issue, success: "PDF download started." },
                answers: {
                  note: answersCopyNote(tally),
                  svg: { action: () => downloadImage(e, "svg", "answer"), disabled: blocked || !!issue, success: "Answers SVG download started." },
                  png: { action: () => downloadImage(e, "png", "answer"), disabled: blocked || !!issue, success: "Answers PNG download started." },
                  pdf: { action: () => downloadImage(e, "pdf", "answer"), disabled: blocked || !!issue, success: "Answers PDF download started." },
                },
                save: { action: () => downloadEditable(e), disabled: blocked, success: "Editable file download started." },
                open: { action: () => file.current?.click(), disabled: blocked, success: "" },
                link: { action: () => navigator.clipboard.writeText(areaLink(e, location.href)), disabled: blocked, success: "Editable link copied." },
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
              tool="area"
              examples={areaGallery}
              ids={START_FROM}
              current={startedFrom && startedFrom.text === canonical(e) ? startedFrom.id : null}
              disabled={blocked}
              onUse={(resource, title, id) => {
                // One press, one undo step, no confirm (campaign change 3): Undo puts the teacher's shape back.
                if (busy || recovery !== null) return;
                accept({ e: resource, title, explanation: "" }, exampleStep(title));
                setBoxAnchor(null);
                setStartedFrom({ id, text: canonical(validate(resource)) });
              }}
            />
            <div className="pt-scroll editor-stage" ref={fitted.ref}>
              <div className="pt-stage">
                <div
                  className="pt-resource"
                  data-testid="area-resource"
                  style={{ width: ((g.width * 96) / 25.4) * fitted.scale, height: ((g.height * 96) / 25.4) * fitted.scale }}
                  onClick={(ev) => {
                    if (ev.target === ev.currentTarget) setSelected(null);
                  }}
                >
                  <div className="pt-art" dangerouslySetInnerHTML={{ __html: previewArt(viewSvg, e, view === "answer") }} />
                  {anchors.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      {...(() => {
                        const m = d.labels.find((x) => x.id === a.id);
                        const ghost = pupilSpaceGhost(!!m && houseVisibility(m) === "hidden", !!m?.answer.trim());
                        return { ...ghost, className: `area-hit${a.id === current ? " area-current" : ""}${m ? "" : " area-unmarked"} ${ghost.className}` };
                      })()}
                      style={{ left: a.at.x * pxPerMm, top: a.at.y * pxPerMm }}
                      data-options-anchor
                      data-slot={a.id}
                      aria-label={`Select the label on ${a.name}${(() => {
                        const m = d.labels.find((x) => x.id === a.id);
                        const words = m ? visibilityWords(houseVisibility(m)) : "";
                        return words ? `, ${words}` : "";
                      })()}`}
                      aria-pressed={a.id === current}
                      aria-haspopup="dialog"
                      title={d.labels.some((x) => x.id === a.id && houseVisibility(x) === "hidden") ? TARGET_TIP_SPACE : TARGET_TIP}
                      disabled={blocked}
                      onClick={(ev) => {
                        setSelected(a.id);
                        setBoxAnchor(ev.currentTarget);
                      }}
                      onDoubleClick={() => {
                        const m = d.labels.find((x) => x.id === a.id);
                        setVisibility(a.id, togglePupilSpace(m ? houseVisibility(m) : "omit"));
                      }}
                    />
                  ))}
                </div>
                {boxAnchor && current && (
                  <OptionsBox anchor={boxAnchor} anchorKey={current} focusField={!coarse} title={`The label on ${slotName(current)}`} onClose={() => setBoxAnchor(null)}>
                    {boxNote && (
                      <p className="pt-note area-box-note" role="status">
                        {boxNote}
                      </p>
                    )}
                    <div className="pt-fields">
                      <label>
                        {chosen && houseVisibility(chosen) === "hidden" && chosen.state !== "symbol" ? "Saved answer (answers copy only)" : "Length or letter"}
                        <DraftField
                          key={`${current}-text`}
                          onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
                          label={`Text of the label on ${slotName(current)}`}
                          value={chosen ? (houseVisibility(chosen) === "hidden" && chosen.state !== "symbol" ? chosen.answer : chosen.text) : ""}
                          disabled={blocked}
                          // The label as it was when the teacher came into the field: typing is read from there, so a
                          // pupil space stays a pupil space whatever is typed on the way (wave B).
                          onVisitStart={() => void (labelAtVisit.current = chosen ?? makeLabel(current))}
                          onEnter={() => setBoxAnchor(null)}
                          onCommit={(v) => setLabel(current, (l) => void Object.assign(l, typedLabel(labelAtVisit.current ?? l, v)), "edit label")}
                        />
                      </label>
                      {chosen?.state === "symbol" && (
                        <label>
                          Saved answer
                          <DraftField
                            key={`${current}-answer`}
                            onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })}
                            label="Saved answer (answers copy only)"
                            value={chosen.answer}
                            disabled={blocked}
                            onEnter={() => setBoxAnchor(null)}
                            onCommit={(v) => setLabel(current, (l) => void (l.answer = v.trim()), "edit answer")}
                          />
                        </label>
                      )}
                    </div>
                    <VisibilitySwitch name="What pupils see" caption="What pupils see" value={chosen ? houseVisibility(chosen) : "omit"} disabled={blocked} onChange={(v) => setVisibility(current, v)} />
                    {chosen && houseVisibility(chosen) === "hidden" && chosen.state !== "symbol" && (
                      <label className="pt-hide">
                        <input
                          type="checkbox"
                          disabled={blocked}
                          checked={chosen.state === "answer-line"}
                          onChange={(ev) => setLabel(current, (l) => void (l.state = ev.target.checked ? "answer-line" : "hidden"), "change pupil space")}
                        />
                        An answer line on the pupil copy
                      </label>
                    )}
                    {chosen && houseVisibility(chosen) === "hidden" && chosen.answer && (
                      <p className="pt-note">The answers copy prints {printed(chosen, "answer").text} here in red; the pupil copy never shows it.</p>
                    )}
                    {chosen && houseVisibility(chosen) === "hidden" && !chosen.answer.trim() && (
                      <p className="pt-note area-box-note">Pupil space with no answer saved yet: type the answer above for the answers copy.</p>
                    )}
                    <p className="pt-note">Type lengths with their units (8 cm). 1/2 prints as a stacked fraction, ^2 as ² and pi as π, so “25π cm²” stays exact.</p>
                    <div className="md-options-actions">
                      <button
                        type="button"
                        disabled={blocked || !chosen}
                        onClick={() => {
                          removeLabel(current);
                          setBoxAnchor(null);
                        }}
                      >
                        Remove label
                      </button>
                    </div>
                  </OptionsBox>
                )}
              </div>
            </div>
            <EditorFoot
              zoom={zoom}
              onZoom={setZoom}
              scale={fitted.scale}
              size={<CopyStatus teacher={view === "answer"} count={tally} width={g.width / 10} height={g.height / 10} />}
              status={message}
              hint={
                <EditorHint tool="area">Click a side, line or the middle of the shape to label it. Double-click it for a pupil space.</EditorHint>
              }
            >
            </EditorFoot>
            {(issue || g.notes.length > 0) && (
              <div className="pt-status" aria-live="polite">
                {g.issues.map((x) => (
                  <p key={x} className="pt-error" role="alert">
                    {x}
                  </p>
                ))}
                {g.notes.map((x) => (
                  <p key={x}>Teacher note: {x}</p>
                ))}
              </div>
            )}
          </Panel>
          <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Area and perimeter settings">
            <ReturnToDiagram />
            {/* One column (the usability rollout, 22 Nov 2026): the main cards open, the rarer groups folded. */}
            <FoldCard
              tool="area"
              title="What pupils see"
              icon={Eye}
              defaultOpen
              summary={spaceCount === 0 ? "No pupil spaces" : `${spaceCount} pupil space${spaceCount === 1 ? "" : "s"}`}
              help={
                <>
                  <p className="pt-note">Show: the length or letter prints on both copies. Pupil space: the pupil copy has nothing there, or an answer line; the answers copy prints the answer in pink. Leave out: nothing prints there on either copy.</p>
                  <p className="pt-note">Click a side, line or the middle of the shape to label it.</p>
                </>
              }
            >
              {(() => {
                const all = commonVisibility(d.labels.map((l) => houseVisibility(l)));
                return all && <VisibilitySwitch name="Labels" caption="Labels" value={all} disabled={blocked} onChange={(v) => setAll(v)} />;
              })()}
              <PupilSpaceHint count={spaceCount} disabled={blocked} onClear={() => setAll("show", "hidden")}>
                Double-click a label for a pupil space.
              </PupilSpaceHint>
            </FoldCard>
            <FoldCard tool="area" title="Shape" icon={Square} defaultOpen summary={currentPreset ? PRESET_NAMES[currentPreset] : s.type === "circle" ? "Circle" : `Your own shape, ${s.arcs.length} corners`}>
              <div className="pt-fields">
                <label>
                  Shape
                  <select
                    aria-label="Start from a shape"
                    value={currentPreset ?? ""}
                    disabled={blocked}
                    onChange={(ev) => {
                      if (ev.target.value) applyPreset(ev.target.value as Preset);
                    }}
                  >
                    <option value="">{currentPreset ? "Choose a shape…" : "Your own shape"}</option>
                    {PRESETS.map((p) => (
                      <option key={p} value={p}>
                        {PRESET_NAMES[p]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="pt-note">A new shape brings its own example lengths. The drawing does not have to match the lengths you print.</p>
              {size && (
                // GEO-07: the drawing's size shapes the picture only, never the printed lengths, so it folds away.
                <details className="area-shape-size">
                  <summary>Shape of the drawing</summary>
                  <div className="pt-fields">
                    <label>
                      Drawing width (mm)
                      {mmField("Shape width", size.width, (v) => resize("width", String(v)), 10, 150, () => void (resizeBase.current = e))}
                    </label>
                    <label>
                      Drawing height (mm)
                      {mmField("Shape height", size.height, (v) => resize("height", String(v)), 10, 150, () => void (resizeBase.current = e))}
                    </label>
                  </div>
                  <p className="pt-note">Changing the drawing&apos;s width or height keeps your labels.</p>
                </details>
              )}
              {s.type === "circle" && (
                <>
                  <div className="pt-fields">
                    <label>
                      Part
                      <select aria-label="Part of a circle" value={s.part} disabled={blocked} onChange={(ev) => setCircle((c) => {
                        c.part = ev.target.value as CirclePart;
                        if (c.part !== "full") c.line = "none";
                        c.centre = c.part === "full";
                      }, "change part")}>
                        {PARTS.map((p) => (
                          <option key={p} value={p}>
                            {PART_NAMES[p]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Radius (mm)
                      {mmField("Radius", s.radiusMm, (v) => setCircle((c) => void (c.radiusMm = v), "change radius"), 10, 80)}
                    </label>
                    {s.part === "sector" && (
                      <label>
                        Angle (°)
                        {mmField("Sector angle", s.angleDeg, (v) => setCircle((c) => void (c.angleDeg = v), "change angle"), 5, 355)}
                      </label>
                    )}
                    {s.part === "full" && (
                      <label>
                        Line
                        <select aria-label="Line across the circle" value={s.line} disabled={blocked} onChange={(ev) => setCircle((c) => void (c.line = ev.target.value as typeof c.line), "change line")}>
                          <option value="radius">Radius</option>
                          <option value="diameter">Diameter</option>
                          <option value="none">None</option>
                        </select>
                      </label>
                    )}
                  </div>
                  <label className="pt-hide">
                    <input type="checkbox" disabled={blocked} checked={s.centre} onChange={(ev) => setCircle((c) => void (c.centre = ev.target.checked), "centre dot")} />
                    Dot at the centre
                  </label>
                </>
              )}
              {s.type === "polygon" && (
                <details>
                  <summary>Corners, sides and heights</summary>
                  <p className="pt-note">Corners go anticlockwise. Positions are in mm (up is positive). A side can be a semicircle added to the shape or cut out of it.</p>
                  <table className="area-corner-table">
                    <thead>
                      <tr>
                        <th scope="col">Corner</th>
                        <th scope="col">Across</th>
                        <th scope="col">Up</th>
                        <th scope="col">Next side</th>
                        <th scope="col">Right angle</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.corners.map((c, k) => (
                        <tr key={k}>
                          <th scope="row">{k + 1}</th>
                          {(["x", "y"] as const).map((axis) => (
                            <td key={axis}>
                              {mmField(`Corner ${k + 1} ${axis === "x" ? "across" : "up"}`, c[axis], (v) => setPolygon((p) => void (p.corners[k] = { ...p.corners[k], [axis]: v }), "move corner"), -150, 150)}
                            </td>
                          ))}
                          <td>
                            <select aria-label={`Side ${k + 1}`} title={ARC_NAMES[s.arcs[k]]} value={s.arcs[k]} disabled={blocked} onChange={(ev) => setPolygon((p) => void (p.arcs[k] = ev.target.value as ArcKind), "change side")}>
                              {ARCS.map((a) => (
                                <option key={a} value={a}>
                                  {ARC_NAMES[a]}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <input
                              type="checkbox"
                              aria-label={`Right-angle mark at corner ${k + 1}`}
                              disabled={blocked}
                              checked={s.rightAngles.includes(k + 1)}
                              onChange={(ev) =>
                                setPolygon((p) => void (p.rightAngles = ev.target.checked ? [...p.rightAngles, k + 1].sort((a, b) => a - b) : p.rightAngles.filter((x) => x !== k + 1)), "right angle")
                              }
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="pt-row">
                    <button
                      type="button"
                      disabled={blocked || s.corners.length >= MAX_CORNERS}
                      onClick={() =>
                        setShape((doc) => {
                          const p = doc.shape as Polygon,
                            n = p.corners.length;
                          // Split the last side in two, so nothing else moves.
                          const a = p.corners[n - 1],
                            b = p.corners[0];
                          p.corners.push({ x: round((a.x + b.x) / 2), y: round((a.y + b.y) / 2) });
                          // Both halves of the split side are straight; a semicircle on it would change size.
                          p.arcs[n - 1] = "none";
                          p.arcs.push("none");
                          // The split side's label and any height to it no longer fit half of it.
                          dropHeights(doc, (h) => h.side === n, [`e${n}`]);
                        }, "add corner")
                      }
                    >
                      Add a corner
                    </button>
                    <button
                      type="button"
                      disabled={blocked || s.corners.length <= 3}
                      onClick={() =>
                        setShape((doc) => {
                          const p = doc.shape as Polygon,
                            n = p.corners.length;
                          // Heights from the last corner or to the two sides that become one go, with their labels.
                          dropHeights(doc, (h) => h.corner === n || h.side >= n - 1, [`e${n - 1}`]);
                          p.corners.pop();
                          p.arcs.pop();
                          // The new closing side is straight, and the corners at its ends have new angles.
                          p.arcs[p.arcs.length - 1] = "none";
                          p.rightAngles = p.rightAngles.filter((k) => k < n - 1 && k !== 1);
                        }, "remove corner")
                      }
                    >
                      Remove the last corner
                    </button>
                  </div>
                  <h3 className="area-sub">Dashed heights</h3>
                  {s.heights.map((h, i) => (
                    <div key={i} className="pt-row area-row">
                      <label>
                        From corner
                        <select aria-label={`Height ${i + 1} from corner`} value={h.corner} disabled={blocked} onChange={(ev) => setPolygon((p) => void (p.heights[i] = { ...p.heights[i], corner: Number(ev.target.value) }), "move height")}>
                          {s.corners.map((_, k) => (
                            <option key={k} value={k + 1}>
                              {k + 1}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        To side
                        <select aria-label={`Height ${i + 1} to side`} value={h.side} disabled={blocked} onChange={(ev) => setPolygon((p) => void (p.heights[i] = { ...p.heights[i], side: Number(ev.target.value) }), "move height")}>
                          {s.corners.map((_, k) => (
                            <option key={k} value={k + 1}>
                              {k + 1}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button type="button" aria-label={`Remove height ${i + 1}`} disabled={blocked} onClick={() => setShape((doc) => dropHeights(doc, (_, j) => j === i), "remove height")}>
                        Remove
                      </button>
                    </div>
                  ))}
                  <div className="pt-row">
                    <button
                      type="button"
                      disabled={blocked || s.heights.length >= 4 || s.corners.length < 3}
                      onClick={() => {
                        // From the highest corner to the lowest straight side across from it, as exam diagrams draw it.
                        const c = s.corners,
                          n = c.length,
                          top = c.reduce((best, q, k) => (q.y > c[best].y ? k : best), 0);
                        const sides = c
                          .map((a, k) => {
                            const foot = heightFoot(c, top + 1, k + 1),
                              b = c[(k + 1) % n];
                            // A foot on a corner would draw the height along a side.
                            const clear = Math.min(Math.hypot(foot.x - a.x, foot.y - a.y), Math.hypot(foot.x - b.x, foot.y - b.y)) > 1;
                            return { side: k + 1, y: (a.y + b.y) / 2, clear };
                          })
                          .filter((x) => x.clear && x.side !== top + 1 && x.side % n !== top && s.arcs[x.side - 1] === "none")
                          .sort((a, b) => a.y - b.y);
                        // The lowest side not already holding a height from that corner.
                        const free = sides.find((x) => !s.heights.some((h) => h.corner === top + 1 && h.side === x.side));
                        if (!sides.length) setMessage("This shape has no side across from its top corner for a height to meet.");
                        else if (!free) setMessage("Every height from the top corner is already drawn. Change a corner or side below.");
                        else setPolygon((p) => void p.heights.push({ corner: top + 1, side: free.side }), "add height");
                      }}
                    >
                      Add a dashed height
                    </button>
                  </div>
                </details>
              )}
            </FoldCard>
            <FoldCard tool="area" title="Hole and shading" icon={Layers} summary={`${d.hole ? (d.hole.type === "circle" ? "Circular hole" : "Rectangular hole") : "No hole"}${d.shaded === "none" ? "" : " · shaded"}`}>
              <div className="pt-fields">
                <label>
                  Hole
                  <select aria-label="Hole" value={d.hole?.type ?? "none"} disabled={blocked} onChange={(ev) => setHole(ev.target.value === "none" ? null : holeFor(d, ev.target.value as Hole["type"]))}>
                    <option value="none">None</option>
                    <option value="rectangle">Rectangle</option>
                    <option value="circle">Circle</option>
                  </select>
                </label>
                <label>
                  Shading
                  <select aria-label="Shading" value={d.shaded} disabled={blocked} onChange={(ev) => patch((n) => void (n.shaded = ev.target.value as AreaDocument["shaded"]), "change shading")}>
                    <option value="none">None</option>
                    <option value="shape">{d.hole ? "The shape around the hole" : "The shape"}</option>
                    {d.hole && <option value="hole">The hole</option>}
                  </select>
                </label>
                {d.hole &&
                  (["x", "y", ...(d.hole.type === "rectangle" ? ["w", "h"] : ["r"])] as const).map((k) => (
                    <label key={k}>
                      {({ x: d.hole!.type === "circle" ? "Centre across" : "Left", y: d.hole!.type === "circle" ? "Centre up" : "Bottom", w: "Width", h: "Height", r: "Radius" } as Record<string, string>)[k]} (mm)
                      {mmField(`Hole ${k}`, (d.hole as Record<string, number | string>)[k] as number, (v) => setShape((n) => void ((n.hole as Record<string, number | string>)[k] = v), "change hole"), k === "x" || k === "y" ? -150 : 2, k === "x" || k === "y" ? 150 : 250)}
                    </label>
                  ))}
              </div>
            </FoldCard>
            <FoldCard
              tool="area"
              title="Point names"
              icon={Tag}
              summary={d.names.length ? d.names.map((x) => x.text).join(", ") : "None"}
              help={<p className="pt-note">Letters print upright beside their corners, for questions such as “ABCD is a trapezium”.</p>}
            >
                <div className="pt-fields">
                  {Object.keys(g.geometry.points).map((id) => (
                    <label key={id}>
                      {pointName(id)}
                      <DraftField
                        label={`Name of ${pointName(id).toLowerCase()}`}
                        value={d.names.find((x) => x.id === id)?.text ?? ""}
                        maxLength={3}
                        disabled={blocked}
                        onCommit={(v) =>
                          patch((n) => {
                            n.names = n.names.filter((x) => x.id !== id);
                            if (v.trim()) n.names.push({ id, text: v.trim() });
                          }, "name point")
                        }
                      />
                    </label>
                  ))}
                </div>
            </FoldCard>
            {/* Focused first screen (campaign change 3): printing and the rarer settings are under More options. */}
            <FoldCard
              tool="area"
              title="More options"
              icon={Printer}
              summary={`${d.fontPt ?? 11} pt${d.grid ? " · cm squares" : ""}${d.notToScale ? " · not accurately drawn" : ""}`}
              help={
                <>
                  <p className="pt-note">
                    The drawing never has to match the lengths: exam diagrams are not accurately drawn. When the sides of a rectilinear shape cannot
                    fit together, or the two radii of a sector differ, a teacher note says so. Leave it if the error is deliberate.
                  </p>
                  <p className="pt-note">
                    Copy for Word carries the physical size shown above the diagram; preview zoom never changes it. Download PNG (600 ppi) or PDF if
                    your browser blocks copying, and print at 100% (actual size) so grid squares measure 1 cm.
                  </p>
                </>
              }
            >
              <div className="pt-fields">
                <label>
                  Text size
                  <select aria-label="Text size" value={d.fontPt ?? 11} disabled={blocked} onChange={(ev) => patch((n) => void (n.fontPt = Number(ev.target.value)), "change text size")}>
                    {[10, 11, 12, 13, 14].filter((v) => v >= MIN_TEXT_PT).map((v) => (
                      <option key={v} value={v}>
                        {v} pt
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Lines
                  <select aria-label="Lines" value={d.lines ?? "normal"} disabled={blocked} onChange={(ev) => patch((n) => setLines(n, ev.target.value as LineWeight), "change lines")}>
                    {LINE_WEIGHTS.map((v) => (
                      <option key={v} value={v}>
                        {LINE_WEIGHT_NAMES[v]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="pt-hide">
                <input type="checkbox" disabled={blocked} checked={d.grid} onChange={(ev) => patch((n) => void (n.grid = ev.target.checked), "grid")} />
                Centimetre squares behind the shape (true size, for counting squares)
              </label>
              <label className="pt-hide">
                <input type="checkbox" disabled={blocked} checked={d.notToScale} onChange={(ev) => patch((n) => void (n.notToScale = ev.target.checked), "not accurately drawn")} />
                Print “Diagram NOT accurately drawn”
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
                downloadBlob(new Blob([recovery], { type: "application/json" }), downloadName("area", "json", { recovery: true }));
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
                  if (!keepStored(recovery)) {
                    setRecovery(localStorage.getItem(STORAGE) ?? "");
                    setProtectedCopy(false);
                    setMessage("Saved data changed again. Download this latest copy first.");
                    return;
                  }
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
