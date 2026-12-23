import { useTitleNote } from "../site/TitleNote";
import { useWorkedNotes } from "../site/WorkedNotes";
import { WORKED_STEP, withWorkedNotes } from "../site/workedNotesData";
import { answerSize, previewArt, workedIssue } from "../export/worked";
import { workedOf } from "../../packages/envelope-core/src/worked";
import { TITLE_NOTE_STEP, withAbout } from "../site/titleNoteData";
import { aboutOf } from "../../packages/envelope-core/src/about";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { useResourceFit } from "../site/useResourceFit";
import { ExampleGallery, ReturnToDiagram } from "../examples/ExampleGallery";
import { mapGallery } from "../examples/galleryCatalogue";
import { StartFromStrip } from "../examples/StartFromStrip";
import { copyStorageKey } from "../site/copyDocument";
import { EditorFoot } from "../site/EditorFoot";
import { ResourceSaveStatus } from "../site/ResourceSaveStatus";
import { EditorDownloadMenu, type MenuKind } from "../site/EditorDownloadMenu";
import { diagramFileMenu } from "../site/fileMenu";
import { CopyStatus } from "../site/CopyStatus";
import { answersCopyNote, pupilSpaceGhost } from "../site/pupilSpaces";
import { AnswerCopyToggle } from "../site/AnswerPreviewToggle";
import { formatResourceSize } from "../site/resourceSizeFormat";
import { EditorToolbar } from "../site/EditorToolbar";
import { EditorHint } from "../site/EditorHint";
import { PageHeading, Panel } from "../site/PageHeading";
import { RatioDialog } from "../ratio-table/RatioDialog";
import { copyPngToClipboard, downloadBlob } from "../export/clipboard";
import {
  angleBisector,
  arc,
  formatBearing,
  bearingOf,
  freshId,
  HEIGHT,
  locusFromPoint,
  locusFromSegment,
  locusFromPolygon,
  MAX_EITHER,
  MAX_POINTS,
  measureAngle,
  measureBearing,
  measureSegment,
  newPoint,
  perpendicularAtPoint,
  perpendicularBisector,
  perpendicularFromPoint,
  pointByBearing,
  remove,
  removeGroup,
  segment,
  setRole,
  WIDTH,
  label as makeLabel,
  type Envelope as DrawingEnvelope,
  type Obj,
  type Point,
  type Role,
  type SimpleRule,
} from "../../packages/construction-core/src";
import {
  canonical,
  create,
  defaultLabelAt,
  drawingEnvelope,
  feature as newFeature,
  freshId as freshMapId,
  layout,
  parseFile,
  renderSvg,
  scale as newScale,
  scaleWords,
  startingPoints,
  validate,
  withDrawing,
  CLOSED,
  FEATURE_NAMES,
  FEATURE_TYPES,
  MAX_FEATURES,
  MAX_FEATURE_POINTS,
  NATURAL,
  ROUGHNESS,
  type Envelope,
  type Feature,
  type FeatureType,
  type MapDocument,
  type Scale,
} from "../../packages/map-core/src";
import { LINK_PREFIX, mapLink, parseMapLink } from "./links";
import { addBearing } from "../../packages/construction-core/src";
import { movePointWithConstructions } from "../../packages/construction-core/src/follow";
import { PointActions } from "../construction/PointActions";
import { constructionName } from "../construction/constructionNames";
import { copyWord, downloadEditable, downloadImage, printPng, downloadBoth } from "./export";
import { openDraft, useDraftAutosave, handleUndoKeys, useDocumentHistory, redoLabel as redoStepName, undoLabel as undoStepName, stepName, exampleStep } from "../editor-kit";
import { downloadName } from "../export/filenames";
import "../probability-tree/probability-tree.css";
import "../construction/construction.css";
import "./map.css";
import "../site/settings-kit.css";
import { FoldCard } from "../site/CardHelp";
import { useMoreBelow } from "../site/useMoreBelow";
import { OptionsBox } from "../site/OptionsBox";
import { VisibilitySwitch } from "../site/VisibilitySwitch";
import { PupilSpaceHint } from "../site/LabelTargets";
import { useCoarsePointer } from "../site/labelTargetHooks";
import { commonVisibility, TARGET_TIP, TARGET_TIP_SPACE, togglePupilSpace, visibilityStep, visibilityWords, type Visibility } from "../editor-kit/visibility";
import { Eye, Frame, MapPin, PenLine, Ruler, Waves } from "lucide-react";

const STORAGE = copyStorageKey("maths-booklet-tools:map:v1");
const scaleSummary = (s: Scale) => `${scaleWords(s).before}${s.value.show === "hidden" ? " …" : ` ${s.value.text}`}`.trim();
type Doc = DrawingEnvelope["document"];
type View = "pupil" | "answer";

function initial() {
  const start = openDraft({ key: STORAGE, parse: parseFile, fresh: create, recoveryMessage: "Saved map data needs recovery. Download the original before starting afresh." });
  return { e: start.document, recovery: start.recovery, message: start.message };
}

/** Keeps its draft while typing; Enter or leaving applies, Escape restores. */
function DraftField({ id, label, value, onCommit, disabled, maxLength = 40, inputMode, className, onHistory }: {
  /** Ctrl+Z and Ctrl+Y with nothing typed: the drawing's undo and redo. */
  onHistory?: (event: ReactKeyboardEvent<HTMLInputElement>) => boolean;
  id?: string;
  label: string;
  value: string;
  onCommit: (value: string) => void;
  disabled?: boolean;
  maxLength?: number;
  inputMode?: "decimal" | "text";
  className?: string;
}) {
  const [draft, setDraft] = useState(value);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);
  const commit = () => {
    setEditing(false);
    if (draft !== value) onCommit(draft);
  };
  return (
    <input
      id={id}
      className={className}
      aria-label={label}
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
        if (draft === value && onHistory?.(ev)) return;
        if (ev.key === "Enter") {
          ev.preventDefault();
          commit();
        }
        // Escape undoes typing; with nothing typed it passes on, so it closes the options box.
        if (ev.key === "Escape" && draft !== value) {
          ev.preventDefault();
          ev.stopPropagation();
          setDraft(value);
          setEditing(false);
        }
      }}
    />
  );
}

/** A number typed in centimetres or degrees; anything that is not a number is refused with a message. */
const parseNumber = (text: string) => {
  const v = Number(text.trim().replace(",", "."));
  return text.trim() && Number.isFinite(v) ? v : null;
};

const CONSTRUCTIONS = {
  "perpendicular-bisector": { name: "Perpendicular bisector of a line", needs: ["a", "b"], labels: ["From", "To"] },
  "angle-bisector": { name: "Bisector of an angle", needs: ["at", "from", "to"], labels: ["Vertex", "Arm through", "Arm through"] },
  "perpendicular-from-point": { name: "Perpendicular from a point to a line", needs: ["point", "a", "b"], labels: ["Point", "Line from", "Line to"] },
  "perpendicular-at-point": { name: "Perpendicular at a point on a line", needs: ["point", "a", "b"], labels: ["Point on the line", "Line from", "Line to"] },
  "locus-point": { name: "Locus: fixed distance from a point", needs: ["point"], labels: ["Point"], distance: true },
  "locus-segment": { name: "Locus: fixed distance from a line", needs: ["a", "b"], labels: ["Line from", "Line to"], distance: true },
  "locus-polygon": { name: "Locus: fixed distance from a shape's edge", needs: [], labels: [], distance: true, shape: true },
  "point-by-bearing": { name: "Point on a bearing", needs: ["from"], labels: ["From"], distance: true, bearing: true },
} as const;
type ConstructionType = keyof typeof CONSTRUCTIONS;

const OBJECTS = {
  segment: { name: "Line segment", needs: ["from", "to"], labels: ["From", "To"] },
  line: { name: "Straight line (runs past both points)", needs: ["from", "to"], labels: ["Through", "Through"] },
  circle: { name: "Circle", needs: ["center"], labels: ["Centre"], radius: true },
  angle: { name: "Angle mark", needs: ["at", "from", "to"], labels: ["Vertex", "Arm through", "Arm through"] },
  right: { name: "Right-angle mark", needs: ["at", "from", "to"], labels: ["Vertex", "Arm through", "Arm through"] },
  "north-angle": { name: "Angle from the north line", needs: ["at", "to"], labels: ["Vertex (with a north line)", "Arm through"] },
  north: { name: "North line", needs: ["at"], labels: ["At"] },
  polygon: { name: "Shape (joins corners in order)", needs: [], labels: [], corners: true },
  bearing: { name: "Bearing (arc from north)", needs: ["from", "to"], labels: ["From", "To"] },
} as const;
type ObjectType = keyof typeof OBJECTS;

/** How a saved object reads in the list. */
function describe(o: Obj, objects: Obj[] = []): string {
  switch (o.type) {
    case "segment":
      return o.extend[0] || o.extend[1] ? `Line through ${o.from} and ${o.to}` : `Segment ${o.from}${o.to}`;
    case "arc":
      return Math.abs(o.sweep) >= 360 ? `Circle, centre ${o.center}, radius ${o.radius} cm` : `Arc, centre ${o.center}`;
    case "angle": {
      const arm = (x: string) => (objects.some((n) => n.id === x && n.type === "north") ? "N" : x);
      return `${o.style === "right" ? "Right angle" : "Angle"} ${arm(o.from)}${o.at}${arm(o.to)}`;
    }
    case "north":
      return `North line at ${o.at}`;
    case "bearing":
      return `Bearing of ${o.to} from ${o.from}`;
    case "polygon":
      return `Shape ${o.points.join("")}`;
    case "text":
      return `Text "${o.label.text}"`;
    case "region":
      return "Shaded region";
  }
}
const ruleText = (r: SimpleRule) =>
  r.kind === "distance" ? `${r.side} ${r.distance} cm of ${r.from}` : r.kind === "closer" ? `closer to ${r.to} than ${r.than}` : `${r.side} ${r.shape}`;

/** The "Start from" strip (campaign change 3): plain examples first, one press each, Undo puts the teacher"s back. */
const START_FROM = ["map-plain-island", "map-plain-coastline", "map-plain-box", "map-field-bearing", "map-treasure-island"];

export default function MapPage({ active = true }: { active?: boolean }) {
  const [startedFrom, setStartedFrom] = useState<{ id: string; text: string } | null>(null);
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
    [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null),
    [pending, setPending] = useState<{ e: Envelope; title: string; explanation: string } | null>(null),
    [boxAnchor, setBoxAnchor] = useState<HTMLElement | null>(null);
  const stackRef = useMoreBelow<HTMLElement>(),
    coarse = useCoarsePointer(),
    dragMoved = useRef(false);
  const [cType, setCType] = useState<ConstructionType>("perpendicular-bisector"),
    [cPoints, setCPoints] = useState<string[]>([]),
    [cDistance, setCDistance] = useState("3"),
    [cBearing, setCBearing] = useState("070"),
    [cNewId, setCNewId] = useState(""),
    [cShown, setCShown] = useState(false);
  const [oType, setOType] = useState<ObjectType>("segment"),
    [oPoints, setOPoints] = useState<string[]>([]),
    [oRadius, setORadius] = useState("3"),
    [oAnswer, setOAnswer] = useState(false),
    [oCorners, setOCorners] = useState("");
  const [cShape, setCShape] = useState(""),
    [cSide, setCSide] = useState<"outside" | "inside" | "both">("outside");
  const [scale, setScale] = useState({ cm: "1", per: "1", unit: "cm" });
  const [fSel, setFSel] = useState<string | null>(null),
    [fDrag, setFDrag] = useState<{ fid: string; i: number; x: number; y: number } | null>(null),
    [fPoint, setFPoint] = useState<number | null>(null),
    [fType, setFType] = useState<FeatureType>("coast");
  const [rule, setRule] = useState({ kind: "distance" as "distance" | "closer", from: "", distance: "2", side: "within" as "within" | "beyond", to: "", than: "", answer: true });
  const file = useRef<HTMLInputElement>(null),
    stage = useRef<HTMLDivElement>(null);
  const m = history.present,
    md = m.document,
    e = drawingEnvelope(m),
    d = e.document,
    g = layout(m, view),
    blocked = busy || recovery !== null || pending !== null;
  const fitted = useResourceFit((g.width * 96) / 25.4, (g.height * 96) / 25.4, zoom, (w) => (w < 500 ? 72 : 120));
  const answerSvg = renderSvg(m, "answer");
  const issue = [...g.issues, workedIssue(answerSvg, m)].filter(Boolean).join(" ");
  const selectedPoint = d.points.find((p) => p.id === selected) ?? null;
  const groups = [...new Set([...d.points, ...d.objects].map((x) => x.group).filter((x): x is string => !!x))];
  const ownPoints = d.points.filter((p) => !p.group);
  const segments = d.objects.filter((o): o is Extract<Obj, { type: "segment" }> => o.type === "segment" && !o.group);
  const polygons = d.objects.filter((o): o is Extract<Obj, { type: "polygon" }> => o.type === "polygon" && !o.group);
  // Teacher text names a point by its printed label, never an internal id (GEO-24).
  const pointName = (p: Point) => p.label.text.trim() || `unlabelled point ${ownPoints.indexOf(p) + 1}`;
  const onDrawingCount = d.objects.filter((o) => !o.group).length + groups.length;
  const onDrawingSummary = onDrawingCount === 0 ? "Nothing yet" : onDrawingCount === 1 ? "1 line, mark or construction" : `${onDrawingCount} lines, marks and constructions`;
  /** The builders start from the selected point and the next points, never from "Choose" (GEO-22). */
  const withDefaults = (chosen: string[], count: number, pool: Point[]) => {
    const order = [...(selectedPoint && pool.includes(selectedPoint) ? [selectedPoint.id] : []), ...pool.map((p) => p.id)];
    const out: string[] = [];
    for (let i = 0; i < count; i++) out.push(chosen[i] || order.find((id) => !out.includes(id) && !chosen.includes(id)) || "");
    return out;
  };
  const objectPool = d.points.filter((p) => !p.group || p.mark !== "none");
  useEffect(() => {
    if (boxAnchor && (!selectedPoint || !boxAnchor.isConnected)) setBoxAnchor(null);
  }, [boxAnchor, selectedPoint]);
  /** The labels What pupils see sets: the points' own, and the labels of lines, arcs, angles and bearings. */
  const pointLabels = (doc: Pick<Doc, "points">) => doc.points.filter((p) => !p.group && p.label.text.trim()).map((p) => p.label);
  const lineLabels = (doc: Pick<Doc, "objects">) =>
    doc.objects.flatMap((o) => (!o.group && o.type !== "text" && "label" in o && o.label.text.trim() ? [o.label as { text: string; show: Visibility }] : []));
  const allLabels = (doc: Pick<Doc, "points" | "objects">) => [...pointLabels(doc), ...lineLabels(doc)];
  /** The map's own labels: feature names and the scale's value. */
  const mapLabels = (doc: MapDocument) => [...doc.features.filter((f) => f.label.text.trim()).map((f) => f.label), ...(doc.scale && doc.scale.value.text.trim() ? [doc.scale.value] : [])];
  const spaceCount = [...allLabels(d), ...mapLabels(md)].filter((l) => l.show === "hidden").length;
  const selectedFeature = md.features.find((f) => f.id === fSel) ?? null;
  const answerCount = md.features.filter((f) => f.role === "answer").length + [...ownPoints, ...d.objects.filter((o) => !o.group)].filter((x) => x.role === "answer").length + groups.filter((grp) => [...d.points, ...d.objects].some((x) => x.group === grp && x.role === "answer")).length;
  // The honest answer model (change 1): a label left for pupils is a pupil space whose text is its answer, and a line,
  // point or mark set as an answer is drawn on the answers copy only, so it is its own answer.
  const tally = { spaces: spaceCount + answerCount, answered: spaceCount + answerCount };
  function setLabelVisibility(id: string, v: Visibility) {
    const p = d.points.find((q) => q.id === id);
    if (!p) return;
    if (v !== "show" && !p.label.text.trim()) return setMessage("Type a label first, then make it a pupil space.");
    commit(() => {
      const n = structuredClone(e);
      n.document.points.find((q) => q.id === id)!.label.show = v;
      return n;
    }, visibilityStep(v, `the label of ${pointName(p)}`));
  }

  /** Takes a whole map, or the map's drawing as a construction envelope (from a construction-core helper). */
  function commit(next: Envelope | DrawingEnvelope | null | (() => Envelope | DrawingEnvelope), label?: string) {
    if (recovery !== null || !next) return false;
    try {
      const made = typeof next === "function" ? next() : next;
      const valid = made.tool === "construction" ? withDrawing(m, made) : validate(made);
      documentHistory.commit(valid, label);
      setMessage("");
      return true;
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
      return false;
    }
  }
  /** Changes the map's own parts (features, scale, accuracy note) as one undoable edit. */
  function patchMap(update: (n: MapDocument) => void, label?: string) {
    if (blocked) return;
    const n = structuredClone(m);
    update(n.document);
    commit(n, label);
  }
  function patch(update: (n: Doc) => void, label?: string) {
    if (blocked) return;
    const n = structuredClone(e);
    update(n.document);
    commit(n, label);
  }
  /** Index -1 is the feature's name. */
  function moveFeaturePoint(fid: string, i: number, x: number, y: number) {
    // The saved range: a coast may start well past the edge of the map.
    const clamp = (v: number) => Math.round(Math.min(35, Math.max(-5, v)) * 10) / 10;
    const at: [number, number] = [clamp(x), clamp(y)];
    patchMap((n) => {
      const f = n.features.find((q) => q.id === fid);
      if (!f) return;
      if (i < 0) f.labelAt = at;
      else f.points[i] = at;
    }, i < 0 ? "move a feature name" : "move a feature point");
  }
  function setFeature(fid: string, update: (f: Feature) => void, label?: string) {
    patchMap((n) => {
      const f = n.features.find((q) => q.id === fid);
      if (f) update(f);
    }, label);
  }
  function addFeature() {
    if (md.features.length >= MAX_FEATURES) return setMessage(`A map holds up to ${MAX_FEATURES} features.`);
    const fid = freshMapId(md, fType === "main-road" ? "main" : fType);
    if (patchOk((n) => void n.features.push(newFeature(fid, fType, startingPoints(fType, d.width, d.height))), `add ${FEATURE_NAMES[fType].toLowerCase()}`)) {
      setFSel(fid);
      setFPoint(null);
    }
  }
  /** patchMap that reports whether the edit was kept. */
  function patchOk(update: (n: MapDocument) => void, label?: string) {
    if (blocked) return false;
    const n = structuredClone(m);
    update(n.document);
    return commit(n, label);
  }
  /** A new point halfway along the segment after the chosen one (or after the last). */
  function addFeaturePoint(f: Feature) {
    const closed = CLOSED.includes(f.type);
    const i = fPoint !== null && fPoint >= 0 ? fPoint : f.points.length - (closed ? 1 : 2);
    const a = f.points[i],
      b = f.points[(i + 1) % f.points.length];
    const mid: [number, number] = [Math.round(((a[0] + b[0]) / 2) * 10) / 10, Math.round(((a[1] + b[1]) / 2) * 10) / 10];
    if (patchOk((n) => void n.features.find((q) => q.id === f.id)!.points.splice(i + 1, 0, mid), "add a feature point")) setFPoint(i + 1);
  }
  function setPointField(id: string, update: (p: Point) => void) {
    patch((n) => {
      const p = n.points.find((x) => x.id === id);
      if (p) update(p);
    });
  }
  /** Moving a point redraws the saved constructions built from it (GEO-20), as one undo step. */
  function movePoint(id: string, x: number, y: number) {
    const p = d.points.find((q) => q.id === id);
    if (!p || (p.x === x && p.y === y) || blocked) return;
    const r = movePointWithConstructions(e, id, Math.round(x * 10) / 10, Math.round(y * 10) / 10, (grp) => constructionName(e, grp, false));
    if ("refused" in r) return setMessage(r.refused);
    const name = p.label.text.trim() || "point";
    if (commit(r.envelope, `move ${name}`)) setMessage(r.redrawn.length ? `Moved ${name}; ${r.redrawn.map((grp) => constructionName(r.envelope, grp, false)).join(" and ")} redrawn. Undo puts it back.` : "");
  }
  /** While a point is dragged, the map shows it moved with its constructions following. */
  const dragged = useMemo(() => {
    if (!drag || !dragMoved.current) return null;
    const r = movePointWithConstructions(e, drag.id, drag.x, drag.y);
    if ("refused" in r) return null;
    try {
      return withDrawing(m, r.envelope);
    } catch {
      return null;
    }
  }, [drag, e, m]);
  const undo = () => !blocked && documentHistory.undo();
  const redo = () => !blocked && documentHistory.redo();
  function replace(next: Envelope, title: string, explanation = "This replaces the current map. You can undo the replacement.") {
    if (!blocked) setPending({ e: next, title, explanation });
  }  /** An example or Start again: it happens at once and the toolbar's notice offers Undo (campaign change 1). */
  function loadNow(next: Envelope, label: string) {
    if (blocked) return;
    if (commit(next, label)) {
      setSelected(null);
      setView("pupil");
      setStartedFrom(null);
    }
  }


  // Autosave with protection for another tab's newer draft.
  const savedText = useMemo(() => canonical(history.present), [history.present]);
  const { saveState, keepStored } = useDraftAutosave({
    key: STORAGE,
    text: savedText,
    paused: recovery !== null,
    onConflict: (raw, reason) => {
      setRecovery(raw);
      setProtectedCopy(false);
      setMessage(reason === "newer" ? "A newer draft exists in another tab. Its saved data is protected." : "Saved drawing data changed in another tab. Download its data before replacing it.");
    },
  });
  useEffect(() => {
    if (!active) return;
    const key = (event: KeyboardEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return;
      if (handleUndoKeys(event, { undo, redo })) return;
      if ((event.target as HTMLElement | null)?.closest("input, select, textarea")) return;
      if (event.key === "Escape" && selected && !boxAnchor) setSelected(null);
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
        const incoming = parseMapLink(location.href);
        linkPending.current = true;
        replace(incoming, "Open the linked map?");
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
      replace(parseFile(await upload.text()), "Open this map?");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    }
  }

  // Page millimetres of a saved point, and back from a pointer position.
  const pageX = (x: number) => g.frame.x + x * 10,
    pageY = (y: number) => g.frame.y + g.frame.height - y * 10;
  /** Feature points may sit up to 0.5 cm past the edge, so a coast or road can run off the map. */
  function pointerToDoc(ev: ReactPointerEvent, past = false) {
    const box = stage.current!.getBoundingClientRect();
    const mmX = ((ev.clientX - box.left) / box.width) * g.width,
      mmY = ((ev.clientY - box.top) / box.height) * g.height;
    const lo = past ? -0.5 : 0,
      x = Math.min(d.width - lo, Math.max(lo, (mmX - g.frame.x) / 10)),
      y = Math.min(d.height - lo, Math.max(lo, (g.frame.y + g.frame.height - mmY) / 10));
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  }
  const px = (mm: number, of: number) => `${(mm / of) * 100}%`;

  /** The first spot near the middle at least 1.5 cm from every point, so new points never sit on top of each other. */
  function freeSpot(): [number, number] {
    const cx = Math.round(d.width * 5) / 10,
      cy = Math.round(d.height * 5) / 10;
    for (let ring = 0; ring < 12; ring++)
      for (let k = 0; k < Math.max(1, ring * 6); k++) {
        const t = (2 * Math.PI * k) / Math.max(1, ring * 6),
          x = Math.round((cx + 2 * ring * Math.cos(t)) * 10) / 10,
          y = Math.round((cy + 2 * ring * Math.sin(t)) * 10) / 10;
        if (x >= 0.5 && y >= 0.5 && x <= d.width - 0.5 && y <= d.height - 0.5 && d.points.every((p) => Math.hypot(p.x - x, p.y - y) >= 1.5)) return [x, y];
      }
    return [cx, cy];
  }
  function addPoint(at?: [number, number]) {
    if (d.points.length >= MAX_POINTS) return setMessage(`A drawing holds at most ${MAX_POINTS} points.`);
    const used = new Set(d.points.map((p) => p.id));
    const id = "ABCDEFGHJKLMNPQRSTUVWXYZ".split("").find((l) => !used.has(l)) ?? freshId(d, "P");
    if (commit(() => {
      const n = structuredClone(e);
      n.document.points.push(newPoint(id, ...(at ?? freeSpot())));
      return n;
    }, `add point ${id}`))
      setSelected(id);
  }
  function addObject() {
    const spec = OBJECTS[oType];
    const pts: string[] = withDefaults(oPoints, spec.needs.length, objectPool);
    if (pts.some((p) => !p)) return setMessage(`Choose ${spec.needs.length === 1 ? "a point" : "every point"} for the ${spec.name.toLowerCase()}.`);
    const corners = oCorners.split(/[\s,]+/).filter(Boolean);
    if (oType === "polygon" && (corners.length < 3 || corners.length > 12)) return setMessage("Type 3 to 12 corners in order, for example A B C D.");
    const missing = corners.find((c) => !d.points.some((p) => p.id === c));
    if (oType === "polygon" && missing) return setMessage(`There is no point ${missing}. Use point names from the list, for example A B C D.`);
    const north = d.objects.find((o) => o.type === "north" && o.at === pts[0]);
    if (oType === "north-angle" && !north) return setMessage(`Add a north line at ${pts[0]} first.`);
    const role: Role = oAnswer ? "answer" : "given";
    const n = structuredClone(e),
      doc = n.document;
    let made: Obj;
    if (oType === "segment" || oType === "line") made = segment(freshId(doc, "s"), pts[0], pts[1], { role, extend: oType === "line" ? [2, 2] : [0, 0] });
    else if (oType === "circle") {
      const r = parseNumber(oRadius);
      if (r === null || r <= 0) return setMessage("Type the circle's radius in centimetres, for example 3.");
      made = arc(freshId(doc, "c"), pts[0], r, 0, 360, { role });
    } else if (oType === "angle" || oType === "right")
      made = { id: freshId(doc, "angle"), type: "angle", at: pts[0], from: pts[1], to: pts[2], style: oType === "right" ? "right" : "arc", reflex: false, label: makeLabel(""), role };
    else if (oType === "north-angle") made = { id: freshId(doc, "angle"), type: "angle", at: pts[0], from: north!.id, to: pts[1], style: "arc", reflex: false, label: makeLabel(""), role };
    else if (oType === "polygon") made = { id: freshId(doc, "shape"), type: "polygon", points: corners, dash: false, role };
    else if (oType === "north") made = { id: freshId(doc, "north"), type: "north", at: pts[0], length: 2, role };
    else {
      // A bearing reuses a north line already at the point and joins the two points (GEO-23).
      if (commit(() => addBearing(e, { from: pts[0], to: pts[1], role }), "add bearing")) {
        setOPoints([]);
        setOCorners("");
      }
      return;
    }
    doc.objects.push(made);
    if (commit(n, `add ${spec.name.toLowerCase()}`)) {
      setOPoints([]);
      setOCorners("");
    }
  }
  function addConstruction() {
    const spec = CONSTRUCTIONS[cType];
    const pts: string[] = withDefaults(cPoints, spec.needs.length, ownPoints);
    if (pts.some((p) => !p)) return setMessage(`Choose every point for the ${spec.name.toLowerCase()}.`);
    if ("shape" in spec && !cShape) return setMessage("Choose the shape whose edge the locus follows.");
    const role: Role = cShown ? "given" : "answer";
    const distance = parseNumber(cDistance);
    if ("distance" in spec && (distance === null || distance <= 0)) return setMessage("Type the distance in centimetres on the drawing, for example 3.");
    const done = commit(() => {
      switch (cType) {
        case "perpendicular-bisector":
          return perpendicularBisector(e, { a: pts[0], b: pts[1], role });
        case "angle-bisector":
          return angleBisector(e, { at: pts[0], from: pts[1], to: pts[2], role });
        case "perpendicular-from-point":
          return perpendicularFromPoint(e, { point: pts[0], a: pts[1], b: pts[2], role });
        case "perpendicular-at-point":
          return perpendicularAtPoint(e, { point: pts[0], a: pts[1], b: pts[2], role });
        case "locus-point":
          return locusFromPoint(e, { point: pts[0], distance: distance!, role });
        case "locus-segment":
          return locusFromSegment(e, { a: pts[0], b: pts[1], distance: distance!, role });
        case "locus-polygon":
          return locusFromPolygon(e, { shape: cShape, distance: distance!, side: cSide, role });
        case "point-by-bearing": {
          const b = parseNumber(cBearing);
          if (b === null || b < 0 || b >= 360) throw Error("Type a bearing from 000 to 359.");
          const used = new Set(d.points.map((p) => p.id));
          const id = cNewId.trim() || ("ABCDEFGHJKLMNPQRSTUVWXYZ".split("").find((l) => !used.has(l)) ?? freshId(d, "P"));
          return pointByBearing(e, { id, from: pts[0], bearing: b, distance: distance!, role });
        }
      }
    }, `add ${spec.name.toLowerCase()}`);
    if (done) setCPoints([]);
  }
  function addRegion() {
    const ok =
      rule.kind === "distance"
        ? rule.from && parseNumber(rule.distance) !== null
        : rule.to && rule.than && rule.to !== rule.than;
    if (!ok) return setMessage(rule.kind === "distance" ? "Choose a point or line and a distance." : "Choose two different points or two different lines.");
    const n = structuredClone(e);
    n.document.objects.push({
      id: freshId(n.document, "r"),
      type: "region",
      rules: [rule.kind === "distance" ? { kind: "distance", from: rule.from, distance: parseNumber(rule.distance)!, side: rule.side } : { kind: "closer", to: rule.to, than: rule.than }],
      pattern: "solid",
      role: rule.answer ? "answer" : "given",
    });
    commit(n, "add shaded region");
  }
  /** Lets the region's last condition be met OR the condition below (up to four choices). */
  function widenRegion(id: string) {
    const ok = rule.kind === "distance" ? rule.from && parseNumber(rule.distance) !== null : rule.to && rule.than && rule.to !== rule.than;
    if (!ok) return setMessage("Set the other condition first.");
    const extra: SimpleRule = rule.kind === "distance" ? { kind: "distance", from: rule.from, distance: parseNumber(rule.distance)!, side: rule.side } : { kind: "closer", to: rule.to, than: rule.than };
    patch((n) => {
      const r = n.objects.find((o) => o.id === id);
      if (r?.type !== "region") return;
      const last = r.rules[r.rules.length - 1];
      if (last.kind === "either") last.rules.push(extra);
      else r.rules[r.rules.length - 1] = { kind: "either", rules: [last, extra] };
    }, "widen region");
  }
  /** Adds a second rule to the latest region, so it shades only where both hold. */
  function narrowRegion(id: string) {
    const ok = rule.kind === "distance" ? rule.from && parseNumber(rule.distance) !== null : rule.to && rule.than && rule.to !== rule.than;
    if (!ok) return setMessage("Set the extra condition first.");
    patch((n) => {
      const r = n.objects.find((o) => o.id === id);
      if (r?.type === "region")
        r.rules.push(rule.kind === "distance" ? { kind: "distance", from: rule.from, distance: parseNumber(rule.distance)!, side: rule.side } : { kind: "closer", to: rule.to, than: rule.than });
    }, "narrow region");
  }
  function measure(o: Obj) {
    if (o.type === "segment") {
      const cm = parseNumber(scale.cm),
        per = parseNumber(scale.per);
      if (!cm || !per) return setMessage("Set the scale first, for example 1 cm represents 4 km.");
      commit(() => measureSegment(e, o.id, { cm, per, unit: scale.unit.trim() || "cm" }), "measure");
    } else if (o.type === "angle") commit(() => measureAngle(e, o.id), "measure");
    else if (o.type === "bearing") commit(() => measureBearing(e, o.id), "measure");
  }

  const pointOptions = (list: Point[]) => [<option key="" value="">Choose</option>, ...list.map((p) => <option key={p.id} value={p.id}>{pointName(p)}</option>)];
  const refOptions = [
    <option key="" value="">Choose</option>,
    ...ownPoints.map((p) => <option key={p.id} value={p.id}>Point {pointName(p)}</option>),
    ...segments.map((s) => <option key={s.id} value={s.id}>Line {s.from}{s.to}</option>),
  ];

  const titleNote = useTitleNote({ active, about: aboutOf(m), disabled: blocked, onSave: (about) => commit(withAbout(m, about), TITLE_NOTE_STEP) });
  const worked = useWorkedNotes({ active, notes: workedOf(m), size: answerSize(answerSvg), disabled: blocked, onSave: (notes) => commit(withWorkedNotes(m, notes), WORKED_STEP) });
  return (
    <div className="app-shell booklet-editor pt-editor cn-editor">
      <main className="main-content" id={active ? "main-content" : undefined} tabIndex={-1}>
        <PageHeading title="Maps" description="Draw true-size exam maps with coastlines, islands, lakes, rivers and roads for map scales, bearings and loci.">
          <ResourceSaveStatus text={saveState} />
        </PageHeading>
        <section className="workspace">
          <Panel className="editor-card">
            <EditorToolbar
              examples={
                <ExampleGallery
                  examples={mapGallery}
                  active={active}
                  disabled={blocked}
                  onUse={(resource, title) => loadNow(resource, exampleStep(title))}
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
              onReset={() => loadNow(create(), stepName("Reset the map?"))}
              resetDisabled={blocked}
              exportDisabled={blocked || !!issue}
              menuDisabled={blocked}
              busy={busy}
              onCopy={() => void run(() => copyWord(m, view), "Copied for Word at " + formatResourceSize(g.width / 10, g.height / 10) + ". Paste with Ctrl+V.")}
              onCopyClipboard={() => void run(() => copyPngToClipboard(() => printPng(m, view)))}
              menuId="map-downloads"
              menuOpen={menu}
              onMenuChange={setMenu}
            />
            <EditorDownloadMenu
              wordHelp
              id="map-downloads"
              open={menu}
              active={active}
              onClose={() => setMenu(false)}
              onBusyChange={setBusy}
              onMessage={setMessage}
              actions={diagramFileMenu({
                about: titleNote.item,
                worked: worked.item,
                both: { action: () => downloadBoth(m), disabled: blocked || !!issue, success: "Pupil and answers ZIP download started." },
                // The plain items are the pupil copy and the answers group the answers copy, whatever the screen shows.
                svg: { action: () => downloadImage(m, "svg", "pupil"), disabled: blocked || !!issue, success: "SVG download started." },
                png: { action: () => downloadImage(m, "png", "pupil"), disabled: blocked || !!issue, success: "PNG download started." },
                pdf: { action: () => downloadImage(m, "pdf", "pupil"), disabled: blocked || !!issue, success: "PDF download started." },
                answers: {
                  note: answersCopyNote(tally),
                  svg: { action: () => downloadImage(m, "svg", "answer"), disabled: blocked || !!issue, success: "Answers SVG download started." },
                  png: { action: () => downloadImage(m, "png", "answer"), disabled: blocked || !!issue, success: "Answers PNG download started." },
                  pdf: { action: () => downloadImage(m, "pdf", "answer"), disabled: blocked || !!issue, success: "Answers PDF download started." },
                },
                save: { action: () => downloadEditable(m), disabled: blocked, success: "Editable file download started." },
                open: { action: () => file.current?.click(), disabled: blocked, success: "" },
                link: { action: () => navigator.clipboard.writeText(mapLink(m, location.href)), disabled: blocked, success: "Editable link copied." },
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
              tool="map"
              examples={mapGallery}
              ids={START_FROM}
              current={startedFrom && startedFrom.text === canonical(m) ? startedFrom.id : null}
              disabled={blocked}
              onUse={(resource, title, id) => {
                // One press, one undo step, no confirm (campaign change 3): Undo puts the teacher's diagram back.
                if (commit(resource, exampleStep(title))) {
                  setStartedFrom({ id, text: canonical(validate(resource)) });
                  setSelected(null);
                  setView("pupil");
                }
              }}
            />
            <div className="pt-scroll editor-stage" ref={fitted.ref}>
              <div className="pt-stage">
                <div
                  ref={stage}
                  className="pt-resource"
                  data-testid="map-resource"
                  style={{ width: ((g.width * 96) / 25.4) * fitted.scale, height: ((g.height * 96) / 25.4) * fitted.scale }}
                  onPointerMove={(ev) => {
                    if (fDrag) {
                      const at = pointerToDoc(ev, true),
                        f = md.features.find((q) => q.id === fDrag.fid),
                        was = f ? (fDrag.i < 0 ? (f.labelAt ?? [at.x, at.y]) : f.points[fDrag.i]) : null;
                      if (was && (Math.abs(at.x - was[0]) >= 0.1 || Math.abs(at.y - was[1]) >= 0.1)) dragMoved.current = true;
                      setFDrag({ ...fDrag, ...at });
                      return;
                    }
                    if (!drag) return;
                    const at = pointerToDoc(ev),
                      p = d.points.find((q) => q.id === drag.id);
                    // A wobble smaller than the 0.1 cm step is still a click.
                    if (p && (Math.abs(at.x - p.x) >= 0.1 || Math.abs(at.y - p.y) >= 0.1)) dragMoved.current = true;
                    setDrag({ id: drag.id, ...at });
                  }}
                  onPointerUp={() => {
                    if (fDrag && dragMoved.current) moveFeaturePoint(fDrag.fid, fDrag.i, fDrag.x, fDrag.y);
                    if (drag && dragMoved.current) movePoint(drag.id, drag.x, drag.y);
                    setDrag(null);
                    setFDrag(null);
                  }}
                  onPointerCancel={() => {
                    setDrag(null);
                    setFDrag(null);
                  }}
                  onDoubleClick={(ev) => {
                    // Double-click on empty map puts a new place there (GEO-22); on a point it is still a pupil space.
                    if (blocked || fSel || (ev.target as HTMLElement).closest("button")) return;
                    const at = pointerToDoc(ev as unknown as ReactPointerEvent);
                    addPoint([at.x, at.y]);
                  }}
                >
                  <div className="pt-art" dangerouslySetInnerHTML={{ __html: previewArt(renderSvg(dragged ?? m, view), dragged ?? m, view === "answer") }} />
                  {d.points
                    // An answer point keeps its target in the pupil view (marked as an answer), so its box stays open when it is ticked.
                    .filter((p) => !p.group)
                    .map((p) => {
                      const at = drag?.id === p.id ? drag : p;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          className={`pt-hit cn-point ${selected === p.id ? "pt-selected" : ""} ${p.role === "answer" ? "pt-hidden-answer" : ""} ${pupilSpaceGhost(p.label.show === "hidden").className}`}
                          aria-label={`Select point ${pointName(p)} at (${p.x}, ${p.y}); drag to move it${visibilityWords(p.label.show) ? `, label ${visibilityWords(p.label.show)}` : ""}`}
                          aria-haspopup="dialog"
                          data-options-anchor=""
                          title={p.label.show === "hidden" ? TARGET_TIP_SPACE : TARGET_TIP}
                          disabled={blocked}
                          onClick={(ev) => {
                            setSelected(p.id);
                            // A keyboard press (detail 0) always opens the box; a pointer click only when it did not drag.
                            if (ev.detail === 0 || !dragMoved.current) setBoxAnchor(ev.currentTarget);
                            dragMoved.current = false;
                          }}
                          onDoubleClick={() => setLabelVisibility(p.id, togglePupilSpace(p.label.show))}
                          style={{ left: px(pageX(at.x) - 2.5, g.width), top: px(pageY(at.y) - 2.5, g.height), width: px(5, g.width), height: px(5, g.height) }}
                          onPointerDown={(ev) => {
                            if (blocked) return;
                            // Commit any typing in the open box to the point it belongs to, before another point is chosen.
                            const typing = document.activeElement as HTMLElement | null;
                            if (typing?.closest(".md-options-box")) typing.blur();
                            ev.preventDefault();
                            setSelected(p.id);
                            if (boxAnchor && boxAnchor !== ev.currentTarget) setBoxAnchor(ev.currentTarget);
                            dragMoved.current = false;
                            // Captured by the point itself, so a click without a drag still reaches it and opens its options.
                            ev.currentTarget.setPointerCapture?.(ev.pointerId);
                            setDrag({ id: p.id, x: p.x, y: p.y });
                          }}
                          onKeyDown={(ev) => {
                            const step = ev.shiftKey ? 1 : 0.1;
                            const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[ev.key];
                            if (!move) return;
                            ev.preventDefault();
                            movePoint(p.id, Math.round((p.x + move[0]) * 10) / 10, Math.round((p.y + move[1]) * 10) / 10);
                          }}
                        />
                      );
                    })}
                  {selectedFeature &&
                    [...selectedFeature.points.map((pt, i) => ({ i, pt })), ...(selectedFeature.label.text.trim() ? [{ i: -1, pt: selectedFeature.labelAt ?? defaultLabelAt(selectedFeature, d.width, d.height) }] : [])].map(({ i, pt }) => {
                      const at = fDrag && fDrag.fid === selectedFeature.id && fDrag.i === i ? [fDrag.x, fDrag.y] : pt;
                      const what = i < 0 ? `the name ${selectedFeature.label.text}` : `point ${i + 1}`;
                      return (
                        <button
                          key={`${selectedFeature.id}-${i}`}
                          type="button"
                          className={`pt-hit mp-handle ${i < 0 ? "mp-name" : ""} ${fPoint === i ? "pt-selected" : ""} ${pupilSpaceGhost(i < 0 && selectedFeature.label.show === "hidden").className}`}
                          aria-label={`${FEATURE_NAMES[selectedFeature.type]} ${what} at (${pt[0]}, ${pt[1]}); drag or use the arrow keys to move it`}
                          disabled={blocked}
                          style={{ left: px(pageX(at[0]) - 2, g.width), top: px(pageY(at[1]) - 2, g.height), width: px(4, g.width), height: px(4, g.height) }}
                          onClick={() => setFPoint(i)}
                          onPointerDown={(ev) => {
                            if (blocked) return;
                            ev.preventDefault();
                            setFPoint(i);
                            dragMoved.current = false;
                            ev.currentTarget.setPointerCapture?.(ev.pointerId);
                            setFDrag({ fid: selectedFeature.id, i, x: pt[0], y: pt[1] });
                          }}
                          onKeyDown={(ev) => {
                            const step = ev.shiftKey ? 1 : 0.1;
                            const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[ev.key];
                            if (!move) return;
                            ev.preventDefault();
                            moveFeaturePoint(selectedFeature.id, i, pt[0] + move[0], pt[1] + move[1]);
                          }}
                        />
                      );
                    })}
                </div>
              </div>
                {boxAnchor && selectedPoint && (
                  <OptionsBox anchor={boxAnchor} anchorKey={selectedPoint.id} focusField={!coarse} title={`Point ${pointName(selectedPoint)}`} onClose={() => setBoxAnchor(null)}>
                    <VisibilitySwitch name="Its label" caption="Its label" value={selectedPoint.label.show} disabled={blocked || !selectedPoint.label.text.trim()} onChange={(v) => setLabelVisibility(selectedPoint.id, v)} />
                    <div className="pt-fields" key={selectedPoint.id}>
                      <label>
                        Label
                        <DraftField label="Point label" onHistory={(ev) => handleUndoKeys(ev.nativeEvent, { undo, redo }, { inField: true })} value={selectedPoint.label.text} disabled={blocked} maxLength={40} onCommit={(v) => setPointField(selectedPoint.id, (p) => void (p.label.text = v))} />
                      </label>
                    </div>
                    <PointActions e={e} point={selectedPoint} disabled={blocked} onCommit={(next, step) => commit(next, step)} scaleNote="on the map" />
                    <details className="cn-place">
                      <summary>Position and mark</summary>
                    <div className="pt-fields">
                      <label>
                        Across from the left (cm)
                        <DraftField
                          label="Distance across in centimetres"
                          inputMode="decimal"
                          value={String(selectedPoint.x)}
                          disabled={blocked}
                          onCommit={(v) => {
                            const x = parseNumber(v);
                            if (x === null) setMessage("Type a number of centimetres.");
                            else movePoint(selectedPoint.id, x, selectedPoint.y);
                          }}
                        />
                      </label>
                      <label>
                        Up from the bottom (cm)
                        <DraftField
                          label="Distance up in centimetres"
                          inputMode="decimal"
                          value={String(selectedPoint.y)}
                          disabled={blocked}
                          onCommit={(v) => {
                            const y = parseNumber(v);
                            if (y === null) setMessage("Type a number of centimetres.");
                            else movePoint(selectedPoint.id, selectedPoint.x, y);
                          }}
                        />
                      </label>
                      <label>
                        Label position
                        <select aria-label="Label position" value={selectedPoint.labelAt} disabled={blocked} onChange={(ev) => setPointField(selectedPoint.id, (p) => void (p.labelAt = ev.target.value as Point["labelAt"]))}>
                          {["auto", "n", "ne", "e", "se", "s", "sw", "w", "nw"].map((x) => (
                            <option key={x} value={x}>
                              {x === "auto" ? "Away from lines" : x.toUpperCase()}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Mark
                        <select aria-label="Point mark" value={selectedPoint.mark} disabled={blocked} onChange={(ev) => setPointField(selectedPoint.id, (p) => void (p.mark = ev.target.value as Point["mark"]))}>
                          <option value="cross">Cross</option>
                          <option value="dot">Dot</option>
                          <option value="none">None</option>
                        </select>
                      </label>
                    </div>
                    </details>
                    <label className="pt-hide">
                      <input type="checkbox" disabled={blocked} checked={selectedPoint.role === "answer"} onChange={(ev) => commit(() => setRole(e, [selectedPoint.id], ev.target.checked ? "answer" : "given"))} />
                      This point is an answer (answers copy only, with anything drawn from it)
                    </label>
                    <div className="md-options-actions">
                      <button
                        type="button"
                        disabled={blocked}
                        onClick={() => {
                          if (commit(() => remove(e, [selectedPoint.id]), `remove point ${pointName(selectedPoint)}`)) {
                            setSelected(null);
                            setBoxAnchor(null);
                          }
                        }}
                      >
                        Remove point and what is drawn from it
                      </button>
                    </div>
                  </OptionsBox>
                )}
            </div>
            <EditorFoot
              zoom={zoom}
              onZoom={setZoom}
              scale={fitted.scale}
              size={<CopyStatus teacher={view === "answer"} count={tally} width={g.width / 10} height={g.height / 10} />}
              status={message}
              hint={
                <EditorHint tool="map">Click a place to join, bisect, or add a bearing or circle; drag it and its constructions follow. Double-click empty map for a new place.</EditorHint>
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
          <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Map settings">
            <ReturnToDiagram />
            {/* One column (the usability rollout, 22 Nov 2026): the main cards open, the rarer groups folded. */}
            <FoldCard
              tool="map"
              title="What pupils see"
              icon={Eye}
              defaultOpen
              summary={spaceCount === 0 ? "No pupil spaces" : `${spaceCount} pupil space${spaceCount === 1 ? "" : "s"}`}
              help={
                <p className="pt-note">
                  Show: printed on both copies. Pupil space: left for pupils to write, printed on the answers copy. Leave out: printed on neither copy, but kept. Points,
                  lines and constructions ticked Answer print only on the answers copy.
                </p>
              }
            >
              {(
                [
                  ["Point labels", pointLabels],
                  ["Line labels", lineLabels],
                ] as const
              ).map(([name, of]) => {
                const all = commonVisibility(of(d).map((l) => l.show));
                return (
                  all && (
                    <VisibilitySwitch key={name} name={name} caption={name} value={all} disabled={blocked} onChange={(v) => patch((n) => of(n).forEach((l) => (l.show = v)), visibilityStep(v, `all ${name.toLowerCase()}`))} />
                  )
                );
              })}
              <p className="pt-note">{answerCount === 0 ? "No answers yet." : `${answerCount} answer${answerCount === 1 ? "" : "s"} (answers copy only).`}</p>
              <PupilSpaceHint count={spaceCount} disabled={blocked} onClear={() =>
                  patchMap((n) => {
                    [...allLabels(n.drawing), ...mapLabels(n)].forEach((l) => l.show === "hidden" && (l.show = "show"));
                  }, "show all")
                }>
                Double-click a point for a pupil space on its label.
              </PupilSpaceHint>
            </FoldCard>
            <FoldCard tool="map" title="Points" icon={MapPin} defaultOpen summary={ownPoints.length === 1 ? "1 point" : `${ownPoints.length} points`}>
              <div className="cn-list">
                {ownPoints.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="cn-chip"
                    aria-pressed={selected === p.id}
                    aria-haspopup="dialog"
                    data-options-anchor=""
                    disabled={blocked}
                    onClick={(ev) => {
                      setSelected(p.id);
                      setBoxAnchor(ev.currentTarget);
                    }}
                  >
                    {pointName(p)} ({p.x}, {p.y}){p.role === "answer" ? " · answer" : ""}
                  </button>
                ))}
              </div>
              <div className="pt-row">
                <button type="button" disabled={blocked} onClick={() => addPoint()}>
                  Add point
                </button>
              </div>
              <p className="pt-note">Double-click empty map to put a place there. Drag a place to move it: its constructions follow. Click a place to join, add a bearing, a circle or a bisector.</p>
            </FoldCard>
            <FoldCard
              tool="map"
              title="Map features"
              icon={Waves}
              defaultOpen
              summary={md.features.length === 0 ? "None yet" : md.features.length === 1 ? "1 feature" : `${md.features.length} features`}
              help={
                <p className="pt-note">
                  Coastlines, islands, lakes and rivers wobble like the coastlines on exam maps. The wobble is saved with the file, so it prints
                  the same every time; New wobble draws another one. Choose a feature to drag its points on the map.
                </p>
              }
            >
              <div className="pt-fields">
                <label>
                  New feature
                  <select aria-label="New feature type" value={fType} disabled={blocked} onChange={(ev) => setFType(ev.target.value as FeatureType)}>
                    {FEATURE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {FEATURE_NAMES[t]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="pt-row">
                <button type="button" disabled={blocked || md.features.length >= MAX_FEATURES} onClick={addFeature}>
                  Add
                </button>
              </div>
              {md.features.length > 0 && (
                <ul className="mp-features" aria-label="Map features">
                  {md.features.map((f) => (
                    <li key={f.id}>
                      <button
                        type="button"
                        className={`mp-feature ${fSel === f.id ? "pt-selected" : ""}`}
                        aria-pressed={fSel === f.id}
                        disabled={blocked}
                        onClick={() => {
                          setFSel(fSel === f.id ? null : f.id);
                          setFPoint(null);
                        }}
                      >
                        {FEATURE_NAMES[f.type]}
                        {f.label.text.trim() ? `: ${f.label.text}` : ""}
                        {f.role === "answer" ? " (answer)" : ""}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {selectedFeature && (
                <div className="mp-feature-options" key={selectedFeature.id}>
                  <div className="pt-fields">
                    <label>
                      Name
                      <DraftField
                        label="Feature name"
                        value={selectedFeature.label.text}
                        disabled={blocked}
                        maxLength={40}
                        onCommit={(v) =>
                          setFeature(selectedFeature.id, (f) => {
                            f.label.text = v;
                            if (v.trim() && f.label.show === "omit") f.label.show = "show";
                          }, "name a feature")
                        }
                      />
                    </label>
                    {NATURAL.includes(selectedFeature.type) ? (
                      <label>
                        Roughness
                        <select aria-label="Roughness" value={selectedFeature.rough} disabled={blocked} onChange={(ev) => setFeature(selectedFeature.id, (f) => void (f.rough = Number(ev.target.value)), "change the roughness")}>
                          {ROUGHNESS.map((r, i) => (
                            <option key={r} value={i}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : null}
                  </div>
                  <VisibilitySwitch
                    name="Feature name: what pupils see"
                    caption="Its name"
                    value={selectedFeature.label.show}
                    disabled={blocked || !selectedFeature.label.text.trim()}
                    onChange={(v) => setFeature(selectedFeature.id, (f) => void (f.label.show = v), visibilityStep(v, "a feature name"))}
                  />
                  {selectedFeature.type !== "building" && !NATURAL.includes(selectedFeature.type) && (
                    <label className="pt-hide">
                      <input type="checkbox" disabled={blocked} checked={selectedFeature.smooth} onChange={(ev) => setFeature(selectedFeature.id, (f) => void (f.smooth = ev.target.checked), ev.target.checked ? "smooth a road" : "straighten a road")} />
                      Smooth curve through the points
                    </label>
                  )}
                  <label className="pt-hide">
                    <input type="checkbox" disabled={blocked} checked={selectedFeature.role === "answer"} onChange={(ev) => setFeature(selectedFeature.id, (f) => void (f.role = ev.target.checked ? "answer" : "given"), ev.target.checked ? "make a feature an answer" : "make a feature given")} />
                    Answer: drawn in red on the answers copy only
                  </label>
                  <div className="pt-row">
                    {NATURAL.includes(selectedFeature.type) && (
                      <button type="button" disabled={blocked} onClick={() => setFeature(selectedFeature.id, (f) => void (f.seed = ((f.seed + 1 + Math.floor(Math.random() * 5000)) % 99999) + 1), "new wobble")}>
                        New wobble
                      </button>
                    )}
                    <button type="button" disabled={blocked || selectedFeature.points.length >= MAX_FEATURE_POINTS} onClick={() => addFeaturePoint(selectedFeature)}>
                      Add point
                    </button>
                    <button
                      type="button"
                      disabled={blocked || fPoint === null || fPoint < 0 || selectedFeature.points.length <= (CLOSED.includes(selectedFeature.type) ? 3 : 2)}
                      onClick={() => {
                        const i = fPoint!;
                        if (patchOk((n) => void n.features.find((q) => q.id === selectedFeature.id)!.points.splice(i, 1), "remove a feature point")) setFPoint(null);
                      }}
                    >
                      Remove point {fPoint !== null && fPoint >= 0 ? fPoint + 1 : ""}
                    </button>
                    {selectedFeature.labelAt && (
                      <button type="button" disabled={blocked} onClick={() => setFeature(selectedFeature.id, (f) => void (f.labelAt = null), "centre a feature name")}>
                        Centre the name
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={blocked}
                      onClick={() => {
                        if (patchOk((n) => void (n.features = n.features.filter((q) => q.id !== selectedFeature.id)), `delete ${FEATURE_NAMES[selectedFeature.type].toLowerCase()}`)) setFSel(null);
                      }}
                    >
                      Delete feature
                    </button>
                  </div>
                </div>
              )}
            </FoldCard>
            <FoldCard
              tool="map"
              title="Scale"
              icon={Ruler}
              summary={md.scale ? scaleSummary(md.scale) : "No scale"}
              help={
                <p className="pt-note">
                  The wordings Edexcel prints: “Scale: 1 cm represents 2 km”, “Scale 1:30” and “1 to 25 000”. Pupil space leaves a dotted gap
                  for pupils to write the scale; the answers copy fills it in red.
                </p>
              }
            >
              <label className="pt-hide">
                <input type="checkbox" disabled={blocked} checked={!!md.scale} onChange={(ev) => patchMap((n) => void (n.scale = ev.target.checked ? newScale("1 km") : null), ev.target.checked ? "add a scale" : "remove the scale")} />
                Print a scale
              </label>
              {md.scale && (
                <>
                  <div className="pt-fields">
                    <label>
                      Wording
                      <select aria-label="Scale wording" value={md.scale.style} disabled={blocked} onChange={(ev) => patchMap((n) => void (n.scale!.style = ev.target.value as NonNullable<MapDocument["scale"]>["style"]), "change the scale wording")}>
                        <option value="represents">1 cm represents …</option>
                        <option value="ratio">1 : …</option>
                        <option value="to">1 to …</option>
                      </select>
                    </label>
                    <label>
                      {md.scale.style === "represents" ? "1 cm represents" : "Number after 1"}
                      <DraftField label="Scale value" value={md.scale.value.text} disabled={blocked} maxLength={24} onCommit={(v) => patchMap((n) => void (n.scale!.value.text = v), "change the scale")} />
                    </label>
                    <label>
                      Where
                      <select aria-label="Scale position" value={md.scale.place} disabled={blocked} onChange={(ev) => patchMap((n) => void (n.scale!.place = ev.target.value as "below" | "inside"), "move the scale")}>
                        <option value="below">Under the map</option>
                        <option value="inside">Inside the map</option>
                      </select>
                    </label>
                    {md.scale.place === "inside" && (
                      <>
                        <label>
                          x (cm)
                          <DraftField label="Scale x" inputMode="decimal" value={String(md.scale.at[0])} disabled={blocked} maxLength={5} onCommit={(v) => Number.isFinite(Number(v)) && v.trim() && patchMap((n) => void (n.scale!.at[0] = Number(v)), "move the scale")} />
                        </label>
                        <label>
                          y (cm)
                          <DraftField label="Scale y" inputMode="decimal" value={String(md.scale.at[1])} disabled={blocked} maxLength={5} onCommit={(v) => Number.isFinite(Number(v)) && v.trim() && patchMap((n) => void (n.scale!.at[1] = Number(v)), "move the scale")} />
                        </label>
                      </>
                    )}
                  </div>
                  <VisibilitySwitch name="Scale value: what pupils see" caption="The scale's value" value={md.scale.value.show} disabled={blocked || !md.scale.value.text.trim()} onChange={(v) => patchMap((n) => void (n.scale!.value.show = v), visibilityStep(v, "the scale"))} />
                  <label className="pt-hide">
                    <input type="checkbox" disabled={blocked} checked={md.scale.prefix} onChange={(ev) => patchMap((n) => void (n.scale!.prefix = ev.target.checked), "change the scale wording")} />
                    Start with “Scale”
                  </label>
                  <label className="pt-hide">
                    <input type="checkbox" disabled={blocked} checked={md.scale.box} onChange={(ev) => patchMap((n) => void (n.scale!.box = ev.target.checked), ev.target.checked ? "box the scale" : "unbox the scale")} />
                    In a box
                  </label>
                  <label className="pt-hide">
                    <input type="checkbox" disabled={blocked} checked={!!md.scale.bar} onChange={(ev) => patchMap((n) => void (n.scale!.bar = ev.target.checked ? { per: 1, unit: "km", count: 4 } : null), ev.target.checked ? "add a scale bar" : "remove the scale bar")} />
                    Scale bar
                  </label>
                  {md.scale.bar && (
                    <div className="pt-fields">
                      <label>
                        Each cm
                        <DraftField label="Scale bar step" inputMode="decimal" value={String(md.scale.bar.per)} disabled={blocked} maxLength={7} onCommit={(v) => Number(v) > 0 && patchMap((n) => void (n.scale!.bar!.per = Number(v)), "change the scale bar")} />
                      </label>
                      <label>
                        Unit
                        <DraftField label="Scale bar unit" value={md.scale.bar.unit} disabled={blocked} maxLength={6} onCommit={(v) => patchMap((n) => void (n.scale!.bar!.unit = v), "change the scale bar")} />
                      </label>
                      <label>
                        Length (cm)
                        <select aria-label="Scale bar length" value={md.scale.bar.count} disabled={blocked} onChange={(ev) => patchMap((n) => void (n.scale!.bar!.count = Number(ev.target.value)), "change the scale bar")}>
                          {Array.from({ length: 10 }, (_, i) => i + 1).map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                </>
              )}
            </FoldCard>
            <FoldCard tool="map" title="On the map" icon={PenLine} defaultOpen summary={onDrawingSummary}>
              {onDrawingCount === 0 && <p className="pt-note">Nothing yet. Click a place on the map to join it, add a bearing, a circle or a perpendicular bisector.</p>}
              {d.objects.filter((o) => !o.group && o.type !== "region").map((o) => (
                <div key={o.id} className="cn-item">
                  <span>{describe(o, d.objects)}</span>
                  {"label" in o && o.type !== "text" && (
                    <span className="cn-inline">
                      Label
                      <DraftField label={`Label for ${describe(o, d.objects)}`} value={o.label.text} disabled={blocked} maxLength={40} onCommit={(v) => patch((n) => void ((n.objects.find((x) => x.id === o.id) as { label: { text: string } }).label.text = v))} />
                      <label className="pt-hide">
                        <input type="checkbox" disabled={blocked} checked={o.label.show === "hidden"} onChange={(ev) => patch((n) => void ((n.objects.find((x) => x.id === o.id) as { label: { show: string } }).label.show = ev.target.checked ? "hidden" : "show"))} />
                        {o.label.show === "omit" ? "Pupil space (left out now)" : "Pupil space"}
                      </label>
                    </span>
                  )}
                  <span className="pt-row">
                    <label className="pt-hide">
                      <input type="checkbox" disabled={blocked} checked={o.role === "answer"} onChange={(ev) => commit(() => setRole(e, [o.id], ev.target.checked ? "answer" : "given"))} />
                      Answer
                    </label>
                    {(o.type === "segment" || o.type === "angle" || o.type === "bearing") && (
                      <button type="button" disabled={blocked} onClick={() => measure(o)} title={o.type === "bearing" ? `Writes ${formatBearing(bearingOf(d.points.find((p) => p.id === o.from)!, d.points.find((p) => p.id === o.to)!))}` : undefined}>
                        Measure
                      </button>
                    )}
                    <button type="button" disabled={blocked} onClick={() => commit(() => remove(e, [o.id]), "remove")}>
                      Remove
                    </button>
                  </span>
                </div>
              ))}
              {groups.map((grp) => {
                const parts = [...d.points, ...d.objects].filter((x) => x.group === grp);
                const answer = parts.every((x) => x.role === "answer");
                return (
                  <div key={grp} className="cn-item">
                    <span>{constructionName(e, grp)}</span>
                    <span className="pt-row">
                      <label className="pt-hide">
                        <input type="checkbox" disabled={blocked} checked={answer} onChange={(ev) => commit(() => setRole(e, [grp], ev.target.checked ? "answer" : "given"))} />
                        Answer
                      </label>
                      <button type="button" disabled={blocked} onClick={() => commit(() => removeGroup(e, grp), "remove construction")}>
                        Remove
                      </button>
                    </span>
                  </div>
                );
              })}
              {d.objects.filter((o): o is Extract<Obj, { type: "region" }> => o.type === "region").map((o) => (
                <div key={o.id} className="cn-item">
                  <span>
                    Shaded where{" "}
                    {o.rules.map((r) => (r.kind === "either" ? `(${r.rules.map(ruleText).join(" or ")})` : ruleText(r))).join(" and ")}
                  </span>
                  <span className="pt-row">
                    <label className="pt-hide">
                      <input type="checkbox" disabled={blocked} checked={o.role === "answer"} onChange={(ev) => commit(() => setRole(e, [o.id], ev.target.checked ? "answer" : "given"))} />
                      Answer
                    </label>
                    <button type="button" disabled={blocked || o.rules.length >= 6} onClick={() => narrowRegion(o.id)}>
                      Also require the condition below
                    </button>
                    <button type="button" disabled={blocked || (o.rules[o.rules.length - 1].kind === "either" && (o.rules[o.rules.length - 1] as { rules: unknown[] }).rules.length >= MAX_EITHER)} onClick={() => widenRegion(o.id)}>
                      Or the condition below
                    </button>
                    <button type="button" disabled={blocked} onClick={() => commit(() => remove(e, [o.id]), "remove region")}>
                      Remove
                    </button>
                  </span>
                </div>
              ))}
            </FoldCard>
            <FoldCard tool="map" title="More options" icon={Frame} summary={`${d.width} × ${d.height} cm · ${d.grid === "cm" ? "cm grid" : "plain paper"} · add any line, construction or shading`}>
              <section className="cn-more" aria-label="Lines and marks">
                <h3>Add a line or mark</h3>
              <div className="pt-fields">
                <label>
                  Add
                  <select aria-label="Line or mark to add" value={oType} disabled={blocked} onChange={(ev) => (setOType(ev.target.value as ObjectType), setOPoints([]))}>
                    {Object.entries(OBJECTS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </label>
                {OBJECTS[oType].labels.map((l, i) => (
                  <label key={i}>
                    {l}
                    <select aria-label={`${OBJECTS[oType].name}: ${l}`} value={withDefaults(oPoints, OBJECTS[oType].needs.length, objectPool)[i] ?? ""} disabled={blocked} onChange={(ev) => setOPoints((s) => Object.assign([...s], { [i]: ev.target.value }))}>
                      {pointOptions(d.points.filter((p) => !p.group || p.mark !== "none"))}
                    </select>
                  </label>
                ))}
                {"corners" in OBJECTS[oType] && (
                  <label className="pt-wide">
                    Corners in order
                    <input aria-label="Corners of the shape in order" value={oCorners} placeholder="A B C D" disabled={blocked} onChange={(ev) => setOCorners(ev.target.value)} />
                  </label>
                )}
                {"radius" in OBJECTS[oType] && (
                  <label>
                    Radius (cm)
                    <input aria-label="Circle radius in centimetres" inputMode="decimal" value={oRadius} disabled={blocked} onChange={(ev) => setORadius(ev.target.value)} />
                  </label>
                )}
              </div>
              <label className="pt-hide">
                <input type="checkbox" disabled={blocked} checked={oAnswer} onChange={(ev) => setOAnswer(ev.target.checked)} />
                Answer (answers copy only)
              </label>
              <div className="pt-row">
                <button type="button" disabled={blocked} onClick={addObject}>
                  Add {OBJECTS[oType].name.toLowerCase()}
                </button>
              </div>
              </section>
              <section className="cn-more" aria-label="Ruler and compass constructions">
                <h3>Add a construction</h3>
              <p className="pt-note">Each construction draws its compass arcs and is saved as an answer, so pupils see only the starting lines. Tick “Show on the pupil copy” for a worked example.</p>
              <div className="pt-fields">
                <label className="pt-wide">
                  Construction
                  <select aria-label="Construction to add" value={cType} disabled={blocked} onChange={(ev) => (setCType(ev.target.value as ConstructionType), setCPoints([]))}>
                    {Object.entries(CONSTRUCTIONS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </label>
                {CONSTRUCTIONS[cType].labels.map((l, i) => (
                  <label key={i}>
                    {l}
                    <select aria-label={`${CONSTRUCTIONS[cType].name}: ${l}`} value={withDefaults(cPoints, CONSTRUCTIONS[cType].needs.length, ownPoints)[i] ?? ""} disabled={blocked} onChange={(ev) => setCPoints((s) => Object.assign([...s], { [i]: ev.target.value }))}>
                      {pointOptions(ownPoints)}
                    </select>
                  </label>
                ))}
                {"shape" in CONSTRUCTIONS[cType] && (
                  <>
                    <label>
                      Shape
                      <select aria-label="Shape whose edge the locus follows" value={cShape} disabled={blocked} onChange={(ev) => setCShape(ev.target.value)}>
                        <option value="">Choose</option>
                        {polygons.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.points.join("")}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Side
                      <select aria-label="Inside or outside the shape" value={cSide} disabled={blocked} onChange={(ev) => setCSide(ev.target.value as typeof cSide)}>
                        <option value="outside">Outside</option>
                        <option value="inside">Inside</option>
                        <option value="both">Both</option>
                      </select>
                    </label>
                  </>
                )}
                {"distance" in CONSTRUCTIONS[cType] && (
                  <label>
                    Distance on the drawing (cm)
                    <input aria-label="Distance in centimetres on the drawing" inputMode="decimal" value={cDistance} disabled={blocked} onChange={(ev) => setCDistance(ev.target.value)} />
                  </label>
                )}
                {"bearing" in CONSTRUCTIONS[cType] && (
                  <>
                    <label>
                      Bearing (degrees)
                      <input aria-label="Bearing in degrees" inputMode="decimal" value={cBearing} disabled={blocked} onChange={(ev) => setCBearing(ev.target.value)} />
                    </label>
                    <label>
                      New point name
                      <input aria-label="Name of the new point" maxLength={16} value={cNewId} placeholder="next letter" disabled={blocked} onChange={(ev) => setCNewId(ev.target.value)} />
                    </label>
                  </>
                )}
              </div>
              <label className="pt-hide">
                <input type="checkbox" disabled={blocked} checked={cShown} onChange={(ev) => setCShown(ev.target.checked)} />
                Show on the pupil copy (worked example)
              </label>
              <div className="pt-row">
                <button type="button" disabled={blocked} onClick={addConstruction}>
                  Add construction
                </button>
              </div>
              </section>
              <section className="cn-more" aria-label="Shaded regions">
                <h3>Shade a region</h3>
              <div className="pt-fields">
                <label className="pt-wide">
                  Condition
                  <select aria-label="Shading condition" value={rule.kind} disabled={blocked} onChange={(ev) => setRule({ ...rule, kind: ev.target.value as "distance" | "closer" })}>
                    <option value="distance">Distance from a point, line or shape's edge</option>
                    <option value="closer">Closer to one than another</option>
                  </select>
                </label>
                {rule.kind === "distance" ? (
                  <>
                    <label>
                      Side
                      <select aria-label="Within or beyond" value={rule.side} disabled={blocked} onChange={(ev) => setRule({ ...rule, side: ev.target.value as "within" | "beyond" })}>
                        <option value="within">Within</option>
                        <option value="beyond">More than</option>
                      </select>
                    </label>
                    <label>
                      Distance (cm)
                      <input aria-label="Shading distance in centimetres" inputMode="decimal" value={rule.distance} disabled={blocked} onChange={(ev) => setRule({ ...rule, distance: ev.target.value })} />
                    </label>
                    <label>
                      Of
                      <select aria-label="Point or line to measure from" value={rule.from} disabled={blocked} onChange={(ev) => setRule({ ...rule, from: ev.target.value })}>
                        {refOptions}
                        {polygons.map((s) => (
                          <option key={s.id} value={s.id}>
                            Edge of shape {s.points.join("")}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                ) : (
                  <>
                    <label>
                      Closer to
                      <select aria-label="Closer to" value={rule.to} disabled={blocked} onChange={(ev) => setRule({ ...rule, to: ev.target.value })}>
                        {refOptions}
                      </select>
                    </label>
                    <label>
                      Than
                      <select aria-label="Than" value={rule.than} disabled={blocked} onChange={(ev) => setRule({ ...rule, than: ev.target.value })}>
                        {refOptions}
                      </select>
                    </label>
                  </>
                )}
              </div>
              <label className="pt-hide">
                <input type="checkbox" disabled={blocked} checked={rule.answer} onChange={(ev) => setRule({ ...rule, answer: ev.target.checked })} />
                Answer (answers copy only)
              </label>
              <div className="pt-row">
                <button type="button" disabled={blocked} onClick={addRegion}>
                  Add shaded region
                </button>
              </div>
              </section>
              <section className="cn-more" aria-label="Drawing">
                <h3>Drawing and paper</h3>
                <p className="pt-note">The map prints at true size: 1 cm on the sheet is 1 cm. Nothing is measured or written for you; Measure writes a length, angle or bearing only when you press it.</p>
              <div className="pt-fields">
                <label>
                  Width (cm)
                  <select aria-label="Drawing width" value={d.width} disabled={blocked} onChange={(ev) => patch((n) => void (n.width = Number(ev.target.value)))}>
                    {Array.from({ length: WIDTH.maximum - WIDTH.minimum + 1 }, (_, i) => i + WIDTH.minimum)
                      .concat(d.width)
                      .filter((v, i, a) => a.indexOf(v) === i)
                      .sort((a, b) => a - b)
                      .map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Height (cm)
                  <select aria-label="Drawing height" value={d.height} disabled={blocked} onChange={(ev) => patch((n) => void (n.height = Number(ev.target.value)))}>
                    {Array.from({ length: HEIGHT.maximum - HEIGHT.minimum + 1 }, (_, i) => i + HEIGHT.minimum)
                      .concat(d.height)
                      .filter((v, i, a) => a.indexOf(v) === i)
                      .sort((a, b) => a - b)
                      .map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Background
                  <select aria-label="Background" value={d.grid} disabled={blocked} onChange={(ev) => patch((n) => void (n.grid = ev.target.value as Doc["grid"]))}>
                    <option value="none">Plain</option>
                    <option value="cm">Centimetre grid</option>
                  </select>
                </label>
                <label>
                  Note under the map
                  <select aria-label="Accuracy note" value={md.accuracy} disabled={blocked} onChange={(ev) => patchMap((n) => void (n.accuracy = ev.target.value as MapDocument["accuracy"]), "change the accuracy note")}>
                    <option value="none">None</option>
                    <option value="accurate">Diagram accurately drawn</option>
                    <option value="not-accurate">Diagram NOT accurately drawn</option>
                  </select>
                </label>
                <label>
                  Place crosses
                  <select aria-label="Place crosses" value={md.crosses} disabled={blocked} onChange={(ev) => patchMap((n) => void (n.crosses = ev.target.value as MapDocument["crosses"]), "change the crosses")}>
                    <option value="bold">Bold (places)</option>
                    <option value="plain">Plain</option>
                  </select>
                </label>
              </div>
              <label className="pt-hide">
                <input type="checkbox" disabled={blocked} checked={d.border} onChange={(ev) => patch((n) => void (n.border = ev.target.checked))} />
                Frame round the map
              </label>
              <h3>Ruler scale for Measure</h3>
              <div className="pt-fields cn-scale">
                <label>
                  cm
                  <input aria-label="Centimetres on the drawing" inputMode="decimal" value={scale.cm} disabled={blocked} onChange={(ev) => setScale({ ...scale, cm: ev.target.value })} />
                </label>
                <label>
                  represents
                  <input aria-label="Real distance" inputMode="decimal" value={scale.per} disabled={blocked} onChange={(ev) => setScale({ ...scale, per: ev.target.value })} />
                </label>
                <label>
                  unit
                  <input aria-label="Real unit" maxLength={12} value={scale.unit} disabled={blocked} onChange={(ev) => setScale({ ...scale, unit: ev.target.value })} />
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
                downloadBlob(new Blob([recovery], { type: "application/json" }), downloadName("map", "json", { recovery: true }));
                setProtectedCopy(true);
              }}
            >
              Download protected data
            </button>
            <button onClick={() => downloadEditable(m)}>Save current map</button>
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
              Keep this map and start saving
            </button>
          </section>
        )}
        {active && pending && (
          <RatioDialog
            title={pending.title}
            confirmLabel="Use this map"
            onCancel={() => {
              consumeLink();
              setPending(null);
            }}
            onConfirm={() => {
              if (busy || recovery !== null) return;
              consumeLink();
              commit(pending.e, stepName(pending.title));
              setPending(null);
              setSelected(null);
              setView("pupil");
            }}
          >
            <p>{pending.explanation}</p>
            <div className="ratio-import-preview" dangerouslySetInnerHTML={{ __html: renderSvg(pending.e) }} />
          </RatioDialog>
        )}
      </main>
    </div>
  );
}
