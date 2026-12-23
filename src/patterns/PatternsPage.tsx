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
import { patternsGallery } from "../examples/galleryCatalogue";
import { housePreference } from "../site/houseStyle";
import { LINE_WEIGHTS, LINE_WEIGHT_NAMES, type LineWeight } from "../../packages/envelope-core/src/house-style";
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
import { PageHeading, Panel } from "../site/PageHeading";
import { RatioDialog } from "../ratio-table/RatioDialog";
import { copyPngToClipboard, downloadBlob } from "../export/clipboard";
import {
  canonical,
  cellsOf,
  CELL_MM,
  countOf,
  create,
  FILLS,
  forView,
  layout,
  newGrowing,
  newRepeating,
  parseFile,
  renderSvg,
  setLines as setPatternLines,
  setPattern,
  SHAPE_MM,
  SHAPES,
  TILES,
  validate,
  warnings,
  type Arm,
  type Envelope,
  type Fill,
  type Growing,
  type Repeating,
  type ShapeKind,
  type Tile,
} from "../../packages/pattern-core/src";
import { LINK_PREFIX, patternsLink, parsePatternsLink } from "./links";
import { copyWord, downloadEditable, downloadImage, printPng, downloadBoth } from "./export";
import { handleUndoKeys, useDocumentHistory, redoLabel as redoStepName, undoLabel as undoStepName, stepName, exampleStep } from "../editor-kit";
import "../site/settings-kit.css";
import "./patterns.css";
import { FoldCard } from "../site/CardHelp";
import { useMoreBelow } from "../site/useMoreBelow";
import { Eye, Ruler, Shapes } from "lucide-react";
import { StartFromStrip } from "../examples/StartFromStrip";
import { OptionsBox } from "../site/OptionsBox";
import { TypeMathsCard } from "../function-machine/TypeMathsCard";
import { LiveBoxField } from "../function-machine/LiveBoxField";
import { PRESETS, drawSequence, overlaps, presetOf, presetRule, readSequence, type PresetId } from "./typeMaths";
import "../function-machine/algebra-strand.css";
const STORAGE = copyStorageKey("maths-booklet-tools:patterns:v1");
const range = (a: number, b: number, step = 1) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, k) => a + k * step);
const TILE_NAMES: Record<Tile, string> = { square: "Squares", dot: "Dots", counter: "Counters", hexagon: "Hexagons", matchstick: "Matchsticks" };
const DIRECTIONS: { name: string; dx: number; dy: number }[] = [
  { name: "right", dx: 1, dy: 0 },
  { name: "left", dx: -1, dy: 0 },
  { name: "up", dx: 0, dy: 1 },
  { name: "down", dx: 0, dy: -1 },
  { name: "up and right", dx: 1, dy: 1 },
  { name: "up and left", dx: -1, dy: 1 },
  { name: "down and right", dx: 1, dy: -1 },
  { name: "down and left", dx: -1, dy: -1 },
];
const directionOf = (a: Arm) => DIRECTIONS.find((x) => x.dx === a.dx && x.dy === a.dy)?.name ?? "right";
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** A new diagram starts from the house style's lines (U111). */
function fresh() {
  const e = create();
  if (housePreference().lines === "bold") e.document.lines = "bold";
  return e;
}
/** The plain example a first visit opens on, and the Start from strip's pictures (campaign change 3). */
const FIRST_EXAMPLE = "patterns-plain-plain-growing";
const START_FROM = [FIRST_EXAMPLE, "patterns-matchstick-squares", "patterns-tile-cross", "patterns-dot-pattern", "patterns-rectangle-quadratic", "patterns-plain-plain-repeating"];
function first() {
  const plain = patternsGallery.find((x) => x.id === FIRST_EXAMPLE);
  const e = plain ? plain.make(false) : fresh();
  if (housePreference().lines === "bold") e.document.lines = "bold";
  return e;
}
/** The pattern as the teacher would type it: the tiles in each pattern drawn, ? for one pupils draw. */
function sequenceText(e: Envelope) {
  const p = e.document.pattern;
  if (p.mode === "repeating") return p.unit.map((u) => u.shape).join(", ");
  if (!p.steps.every((s, i) => s.n === i + 1)) return "";
  return p.steps.map((s) => (s.state === "draw" ? "?" : String(countOf(p, s.n)))).join(", ");
}
/** A small picture of a preset: patterns 1 and 2 side by side. */
function PresetPicture({ id }: { id: PresetId }) {
  const rule = presetRule(id);
  const cells = [1, 2].map((n) => cellsOf(rule, n));
  const xs = cells.flat().map((c) => c.x),
    ys = cells.flat().map((c) => c.y);
  const w = Math.max(...xs) - Math.min(...xs) + 1,
    h = Math.max(...ys) - Math.min(...ys) + 1;
  const u = Math.min(36 / (h + 1), 28 / (w + 0.5));
  let x0 = 0;
  return (
    <svg viewBox="0 0 56 36" aria-hidden="true">
      {cells.map((set, k) => {
        const minX = Math.min(...set.map((c) => c.x)),
          maxY = Math.max(...set.map((c) => c.y)),
          width = (Math.max(...set.map((c) => c.x)) - minX + 1) * u;
        const left = x0;
        x0 += width + u * 0.8;
        return set.map((c) => (
          <rect key={`${k}:${c.x},${c.y}`} x={left + (c.x - minX) * u} y={2 + (maxY - c.y) * u} width={u} height={u} fill={c.shade === "grey" ? "#bdbdbd" : "#fff"} stroke="#1d3b6e" strokeWidth={0.6} />
        ));
      })}
    </svg>
  );
}
function initial() {
  try {
    const raw = localStorage.getItem(STORAGE);
    if (raw) {
      try {
        return { e: parseFile(raw), recovery: null, message: "" };
      } catch {
        return { e: fresh(), recovery: raw, message: "Saved patterns data needs recovery. Download the original before starting afresh." };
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


export default function PatternsPage({ active = true }: { active?: boolean }) {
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
    [pending, setPending] = useState<{ e: Envelope; title: string; explanation: string } | null>(null),
    [startedFrom, setStartedFrom] = useState<{ id: string | null; e: Envelope | null }>(() => ({ id: startup.example ?? null, e: startup.example ? startup.e : null })),
    // The pattern or place whose options box is open (ALG-15: a click selects, a double-click toggles).
    [picked, setPicked] = useState<{ index: number; anchor: HTMLElement } | null>(null);
  const file = useRef<HTMLInputElement>(null),
    expected = useRef<string | null>(null);
  const e = history.present,
    p = e.document.pattern,
    displayed = forView(e, view, true),
    g = layout(displayed),
    blocked = busy || recovery !== null || pending !== null;
  const fitted = useResourceFit((g.width * 96) / 25.4, (g.height * 96) / 25.4, zoom, (w) => (w < 500 ? 72 : 120));
  const answerSvg = renderSvg(forView(e, "answer"));
  const issue = [...g.issues, workedIssue(answerSvg, e)].filter(Boolean).join(" ");
  const notes = warnings(e);
  const stackRef = useMoreBelow<HTMLElement>();

  const lastError = useRef("");
  /** The pattern when a visit to Type the sequence began, so its picture is kept while the counts still fit it. */
  const typedFrom = useRef<Growing | null>(null);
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
    setPicked(null);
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
        setMessage("Saved patterns data changed in another tab. Download its data before replacing it.");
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
        const incoming = parsePatternsLink(location.href);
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

  /** A change typed in a live field: validated here, so an unusable value throws its reason to the field. */
  function live(next: Envelope, label: string) {
    if (blocked) throw Error("Finish the step in progress first.");
    documentHistory.commit(validate(next), label);
    setMessage("");
    setStartedFrom({ id: null, e: null });
  }
  /** Changes the growing pattern in place: one undo step. */
  const grow = (label: string, update: (x: Growing) => void) =>
    commit(
      () =>
        setPattern(e, (x) => {
          if (x.mode === "growing") update(x);
        }),
      label,
    );
  const repeat = (label: string, update: (x: Repeating) => void) =>
    commit(
      () =>
        setPattern(e, (x) => {
          if (x.mode === "repeating") update(x);
        }),
      label,
    );
  /** One click on a pattern: drawn, or left for pupils to draw (the answers copy draws it). */
  function toggleStep(k: number) {
    if (blocked || p.mode !== "growing") return;
    const s = p.steps[k];
    grow(s.state === "draw" ? `show pattern ${s.n}` : `leave pattern ${s.n} for pupils`, (x) => void (x.steps[k].state = s.state === "draw" ? "drawn" : "draw"));
  }
  /** One click on a place: a shape, or a gap (a dashed box; the shape is the hidden answer). */
  function togglePlace(k: number) {
    if (blocked || p.mode !== "repeating" || k >= p.length) return;
    const gap = p.gaps.includes(k);
    repeat(gap ? `fill place ${k + 1}` : `make place ${k + 1} a gap`, (x) => void (x.gaps = gap ? x.gaps.filter((v) => v !== k) : [...x.gaps, k]));
  }
  const hidden = p.mode === "growing" ? p.steps.filter((s) => s.state === "draw").length : p.gaps.length + p.next;
  const tally = { spaces: hidden, answered: hidden };
  const titleNote = useTitleNote({ active, about: aboutOf(e), disabled: blocked, onSave: (about) => commit(withAbout(e, about), TITLE_NOTE_STEP) });
  const worked = useWorkedNotes({ active, notes: workedOf(e), size: answerSize(answerSvg), disabled: blocked, onSave: (notes) => commit(withWorkedNotes(e, notes), WORKED_STEP) });
  const px = (mm: number, of: number) => `${(mm / of) * 100}%`;
  const num = (label: string, value: number, values: number[], onChange: (v: number) => void, names?: (v: number) => string) => (
    <label>
      {cap(label.replace(/^(Arm|Pattern) \d+: /, ""))}
      <select aria-label={label} value={value} disabled={blocked} onChange={(ev) => onChange(Number(ev.target.value))}>
        {values.map((v) => (
          <option key={v} value={v}>
            {names ? names(v) : v}
          </option>
        ))}
      </select>
    </label>
  );

  const shape = p.mode === "growing" ? presetOf(p.rule) : null;
  const overlap = p.mode === "growing" ? overlaps(p) : null;
  const growingCard =
    p.mode === "growing" ? (
      <>
        <div className="pt-fields">
          <label>
            Made of
            <select aria-label="Made of" value={p.tile} disabled={blocked} onChange={(ev) => grow("change tiles", (x) => void (x.tile = ev.target.value as Tile))}>
              {TILES.map((t) => (
                <option key={t} value={t}>
                  {TILE_NAMES[t]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="qs-heading">Shape</p>
        <ul className="md-presets" aria-label="Shape of the pattern">
          {PRESETS.map((x) => (
            <li key={x.id}>
              <button
                type="button"
                aria-pressed={shape?.id === x.id}
                disabled={blocked}
                onClick={() => grow(`${x.name.toLowerCase()}`, (y) => void (y.rule = presetRule(x.id, x.arms.length ? shape?.each ?? 1 : 1, y.rule)))}
              >
                <PresetPicture id={x.id} />
                {x.name}
              </button>
            </li>
          ))}
        </ul>
        {shape && PRESETS.find((x) => x.id === shape.id)!.arms.length > 0 && (
          <div className="pt-fields">
            <label>
              Grows by
              <select
                aria-label="Grows by"
                value={shape.each}
                disabled={blocked}
                onChange={(ev) => grow("change growth", (y) => void (y.rule = presetRule(shape.id, Number(ev.target.value), y.rule)))}
              >
                {range(1, 6).map((v) => {
                  const ends = PRESETS.find((x) => x.id === shape.id)!.arms.length;
                  return (
                    <option key={v} value={v}>
                      +{v * ends} each time{ends > 1 ? ` (${v} on each ${shape.id.startsWith("row") ? "end" : "arm"})` : ""}
                    </option>
                  );
                })}
              </select>
            </label>
          </div>
        )}
        {!shape && <p className="pt-note">Your own shape: change it under More options, Build your own.</p>}
        {overlap && (
          <p className="md-check-note" role="status">
            Two arms cover the same {overlap.cells === 1 ? "square" : `${overlap.cells} squares`} in pattern number {overlap.n}, so {overlap.cells === 1 ? "it is" : "they are"} drawn once. Move an arm under More options, Build your own.
          </p>
        )}
        <fieldset className="md-kit-group">
          <legend>Patterns shown</legend>
          {p.steps.map((s, k) => (
            <div key={k} className="pt-fields">
              {num(`Pattern ${k + 1}: number`, s.n, range(1, 12), (v) => grow("change pattern number", (x) => void (x.steps[k].n = v)))}
              <label>
                Shown as
                <select aria-label={`Pattern ${k + 1}: shown as`} value={s.state} disabled={blocked} onChange={() => toggleStep(k)}>
                  <option value="drawn">Drawn</option>
                  <option value="draw">Pupils draw it</option>
                </select>
              </label>
              <span className="pt-note">{countOf(p, s.n)} {p.tile === "matchstick" ? "sticks" : p.tile === "dot" ? "dots" : "tiles"}</span>
            </div>
          ))}
          <div className="pt-row">
            <button type="button" disabled={blocked || p.steps.length >= 6} onClick={() => grow("add pattern", (x) => void x.steps.push({ n: Math.min(12, Math.max(...x.steps.map((s) => s.n)) + 1), state: "drawn" }))}>
              Add the next pattern
            </button>
            <button type="button" disabled={blocked || p.steps.length <= 1} onClick={() => grow("remove last pattern", (x) => void x.steps.pop())}>
              Remove the last pattern
            </button>
          </div>
          <p className="pt-note">The counts are for you: they never print.</p>
        </fieldset>
      </>
    ) : null;

  const buildOwn =
    p.mode === "growing" ? (
      <fieldset className="md-kit-group">
        <legend>Build your own</legend>
        <div className="pt-fields">
          <label>
            Rule
            <select
              aria-label="Rule"
              value={p.rule.type}
              disabled={blocked}
              onChange={(ev) =>
                grow("change rule", (x) => {
                  x.rule = ev.target.value === "rectangle" ? { type: "rectangle", columns: { a: 1, b: 1 }, rows: { a: 0, b: 1 }, shade: "white" } : newGrowing().rule;
                })
              }
            >
              <option value="arms">Arms that grow (linear)</option>
              <option value="rectangle">Rectangle that grows (quadratic)</option>
            </select>
          </label>
        </div>
        {p.rule.type === "rectangle" ? (
          <div className="pt-fields">
            {num("Columns: start", p.rule.columns.a, range(-4, 12), (v) => grow("change columns", (x) => void (x.rule.type === "rectangle" && (x.rule.columns.a = v))))}
            {num("Columns: add each time", p.rule.columns.b, range(0, 4), (v) => grow("change columns", (x) => void (x.rule.type === "rectangle" && (x.rule.columns.b = v))))}
            {num("Rows: start", p.rule.rows.a, range(-4, 12), (v) => grow("change rows", (x) => void (x.rule.type === "rectangle" && (x.rule.rows.a = v))))}
            {num("Rows: add each time", p.rule.rows.b, range(0, 4), (v) => grow("change rows", (x) => void (x.rule.type === "rectangle" && (x.rule.rows.b = v))))}
            <p className="pt-note">Pattern number n has (start + add × n) columns and rows.</p>
          </div>
        ) : (
          <>
            <div className="pt-fields">
              {num("Middle tiles", p.rule.core.length, range(0, 4), (v) =>
                grow("change middle", (x) => {
                  if (x.rule.type === "arms") x.rule.core = range(0, v - 1).filter((k) => k < v).map((k) => ({ x: 0, y: k }));
                }),
              )}
              <label>
                Middle shade
                <select aria-label="Middle shade" value={p.rule.coreShade} disabled={blocked} onChange={(ev) => grow("change middle shade", (x) => void (x.rule.type === "arms" && (x.rule.coreShade = ev.target.value as "white" | "grey")))}>
                  <option value="grey">Grey</option>
                  <option value="white">White</option>
                </select>
              </label>
            </div>
            {p.rule.arms.map((a, k) => (
              <fieldset key={k} className="md-kit-group">
                <legend>Arm {k + 1}</legend>
                <div className="pt-fields">
                  <label>
                    Grows
                    <select
                      aria-label={`Arm ${k + 1}: direction`}
                      value={directionOf(a)}
                      disabled={blocked}
                      onChange={(ev) =>
                        grow("change arm direction", (x) => {
                          const dir = DIRECTIONS.find((d) => d.name === ev.target.value)!;
                          if (x.rule.type === "arms") x.rule.arms[k] = { ...x.rule.arms[k], dx: dir.dx, dy: dir.dy };
                        })
                      }
                    >
                      {DIRECTIONS.map((d) => (
                        <option key={d.name} value={d.name}>
                          {cap(d.name)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {num(`Arm ${k + 1}: starts at column`, a.from.x, range(-12, 12), (v) => grow("move arm", (x) => void (x.rule.type === "arms" && (x.rule.arms[k].from.x = v))))}
                  {num(`Arm ${k + 1}: starts at row`, a.from.y, range(-12, 12), (v) => grow("move arm", (x) => void (x.rule.type === "arms" && (x.rule.arms[k].from.y = v))))}
                  {num(`Arm ${k + 1}: tiles in pattern 1`, a.start, range(0, 12), (v) => grow("change arm", (x) => void (x.rule.type === "arms" && (x.rule.arms[k].start = v))))}
                  {num(`Arm ${k + 1}: add each time`, a.grow, range(0, 6), (v) => grow("change arm", (x) => void (x.rule.type === "arms" && (x.rule.arms[k].grow = v))))}
                  <label>
                    Shade
                    <select aria-label={`Arm ${k + 1}: shade`} value={a.shade} disabled={blocked} onChange={(ev) => grow("change arm shade", (x) => void (x.rule.type === "arms" && (x.rule.arms[k].shade = ev.target.value as "white" | "grey")))}>
                      <option value="white">White</option>
                      <option value="grey">Grey</option>
                    </select>
                  </label>
                </div>
                <div className="pt-row">
                  <button type="button" disabled={blocked} onClick={() => grow("remove arm", (x) => void (x.rule.type === "arms" && x.rule.arms.splice(k, 1)))}>
                    Remove arm {k + 1}
                  </button>
                </div>
              </fieldset>
            ))}
            <div className="pt-row">
              <button type="button" disabled={blocked || p.rule.arms.length >= 6} onClick={() => grow("add arm", (x) => void (x.rule.type === "arms" && x.rule.arms.push({ from: { x: 1, y: 0 }, dx: 1, dy: 0, start: 1, grow: 1, shade: "white" })))}>
                Add an arm
              </button>
            </div>
            <p className="pt-note">Columns count right and rows count up from the middle tile at column 0, row 0.</p>
          </>
        )}
      </fieldset>
    ) : null;

  const repeatingCard =
    p.mode === "repeating" ? (
      <>
        {p.unit.map((u, k) => (
          <div key={k} className="pt-fields">
            <label>
              Shape {k + 1}
              <select aria-label={`Shape ${k + 1}`} value={u.shape} disabled={blocked} onChange={(ev) => repeat("change shape", (x) => void (x.unit[k].shape = ev.target.value as ShapeKind))}>
                {SHAPES.map((s) => (
                  <option key={s} value={s}>
                    {cap(s)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Fill
              <select aria-label={`Shape ${k + 1}: fill`} value={u.fill} disabled={blocked} onChange={(ev) => repeat("change fill", (x) => void (x.unit[k].fill = ev.target.value as Fill))}>
                {FILLS.map((f) => (
                  <option key={f} value={f}>
                    {cap(f)}
                  </option>
                ))}
              </select>
            </label>
            {p.unit.length > 1 && (
              <button type="button" disabled={blocked} onClick={() => repeat("remove shape", (x) => void x.unit.splice(k, 1))}>
                Remove shape {k + 1}
              </button>
            )}
          </div>
        ))}
        <div className="pt-row">
          <button type="button" disabled={blocked || p.unit.length >= 6} onClick={() => repeat("add shape", (x) => void x.unit.push({ shape: "star", fill: "white" }))}>
            Add a shape to the repeat
          </button>
        </div>
        <div className="pt-fields">
          {num("Places shown", p.length, range(2, 16), (v) => repeat("change places", (x) => void ((x.length = v), (x.gaps = x.gaps.filter((k) => k < v)))))}
          {num("Boxes for what comes next", p.next, range(0, 4), (v) => repeat("change next boxes", (x) => void (x.next = v)))}
        </div>
        <p className="pt-note">Double-click a shape on the diagram to make it a gap for pupils; double-click again to fill it.</p>
      </>
    ) : null;

  return (
    <FieldErrors.Provider value={fieldErrorContext}>
      <div className="app-shell booklet-editor pt-editor patterns-editor">
        <main className="main-content" id={active ? "main-content" : undefined} tabIndex={-1}>
          <PageHeading title="Patterns" description="Draw growing patterns of squares, dots, counters, hexagons or matchsticks, and repeating patterns of shapes, with patterns and gaps left for pupils.">
            <ResourceSaveStatus text={saveState} />
          </PageHeading>
          <section className="workspace">
            <Panel className="editor-card">
              <EditorToolbar
                examples={
                  <ExampleGallery
                    examples={patternsGallery}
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
                menuId="patterns-downloads"
                menuOpen={menu}
                onMenuChange={setMenu}
              />
              <EditorDownloadMenu
                wordHelp
                id="patterns-downloads"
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
                  link: { action: () => navigator.clipboard.writeText(patternsLink(e, location.href)), disabled: blocked, success: "Editable link copied." },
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
                tool="patterns"
                examples={patternsGallery}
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
                  <div className="pt-resource" data-testid="patterns-resource" style={{ width: ((g.width * 96) / 25.4) * fitted.scale, height: ((g.height * 96) / 25.4) * fitted.scale }}>
                    <div className="pt-art" dangerouslySetInnerHTML={{ __html: previewArt(renderSvg(displayed), e, view === "answer") }} />
                    {g.hits.map((h) => {
                      if (p.mode === "repeating" && h.index >= p.length) return null;
                      const words =
                        p.mode === "growing"
                          ? `Pattern number ${p.steps[h.index].n}: ${p.steps[h.index].state === "draw" ? "pupils draw it" : "drawn"}`
                          : `Place ${h.index + 1}: ${p.gaps.includes(h.index) ? "a gap" : "a shape"}`;
                      return (
                        <button
                          key={`${h.slot}-${h.index}`}
                          type="button"
                          className={`patterns-hit ${pupilSpaceGhost(p.mode === "growing" ? p.steps[h.index].state === "draw" : p.gaps.includes(h.index)).className}`}
                          aria-label={`Edit ${words}`}
                          aria-haspopup="dialog"
                          aria-expanded={picked?.index === h.index}
                          data-options-anchor=""
                          disabled={blocked}
                          title="Click for its options · double-click to leave it for pupils"
                          style={{ left: px(h.x, g.width), top: px(h.y, g.height), width: px(h.width, g.width), height: px(h.height, g.height) }}
                          onClick={(ev) => setPicked({ index: h.index, anchor: ev.currentTarget })}
                          onDoubleClick={() => (p.mode === "growing" ? toggleStep(h.index) : togglePlace(h.index))}
                        />
                      );
                    })}
                  </div>
                  {picked && picked.anchor.isConnected && (p.mode === "growing" ? picked.index < p.steps.length : picked.index < p.length) && (
                    <OptionsBox
                      anchor={picked.anchor}
                      anchorKey={`${p.mode}:${picked.index}`}
                      placeBy={picked.anchor.closest<HTMLElement>(".pt-resource")}
                      bounds={picked.anchor.closest<HTMLElement>(".editor-card")}
                      title={p.mode === "growing" ? `Pattern number ${p.steps[picked.index].n}` : `Place ${picked.index + 1}`}
                      onClose={() => setPicked(null)}
                    >
                      {(() => {
                        const k = picked.index;
                        const left = p.mode === "growing" ? p.steps[k].state === "draw" : p.gaps.includes(k);
                        return (
                          <>
                            <div className="md-visibility" role="group" aria-label="What pupils see">
                              <span className="md-visibility-caption">What pupils see</span>
                              <span className="md-visibility-buttons">
                                <button type="button" aria-pressed={!left} disabled={blocked} onClick={() => left && (p.mode === "growing" ? toggleStep(k) : togglePlace(k))}>
                                  {p.mode === "growing" ? "Drawn" : "Shape"}
                                </button>
                                <button type="button" aria-pressed={left} disabled={blocked} onClick={() => !left && (p.mode === "growing" ? toggleStep(k) : togglePlace(k))}>
                                  {p.mode === "growing" ? "Pupils draw" : "Gap"}
                                </button>
                              </span>
                            </div>
                            {p.mode === "growing" && (
                              <div className="pt-fields">
                                {num(`Pattern ${k + 1}: number`, p.steps[k].n, range(1, 12), (v) => grow("change pattern number", (x) => void (x.steps[k].n = v)))}
                                <span className="pt-note">{countOf(p, p.steps[k].n)} {p.tile === "matchstick" ? "sticks" : p.tile === "dot" ? "dots" : "tiles"} (for you: never printed)</span>
                              </div>
                            )}
                            <p className="pt-note">Double-click a {p.mode === "growing" ? "pattern" : "shape"} on the drawing to switch it straight away.</p>
                          </>
                        );
                      })()}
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
                hint={<EditorHint tool="patterns">{p.mode === "growing" ? "Click a pattern for its options. Double-click it to leave it for pupils to draw." : "Click a shape for its options. Double-click it to make it a gap for pupils."}</EditorHint>}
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
            <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Patterns settings">
              <ReturnToDiagram />
              <TypeMathsCard
                tool="patterns"
                id="patterns-type"
                label="Type the sequence"
                value={sequenceText(e)}
                placeholder="4, 7, 10, ?"
                examples={["3, 5, 7, ?", "4, 7, 10, ?", "5, 9, 13", "2, 6, 12, ?", "circle, square, triangle"]}
                summary={p.mode === "growing" ? `${p.steps.length} patterns` : `${p.unit.length} shapes repeat`}
                help={
                  <>
                    <p className="pt-note">Type how many tiles each pattern has, in order: 4, 7, 10. Type ? for a pattern pupils draw. MathsDock picks a shape with those counts; change the shape below. Shape names, such as circle, square, triangle, make a repeating pattern.</p>
                    <p className="pt-note">The numbers are never printed. A pattern for pupils to draw prints as paper; the answers copy draws it.</p>
                  </>
                }
                chipsOf={(text) => {
                  const r = readSequence(text);
                  if (r.error) return [{ key: "?", text: r.error, ok: false }];
                  if (r.shapes) return r.shapes.map((x, i) => ({ key: `${i + 1}`, text: x, ok: true }));
                  return [
                    ...r.terms.map((t, i) => ({ key: `P${i + 1}`, text: t === null ? "pupils draw it" : `${t}`, ok: true })),
                    { key: "", text: r.read ?? "", ok: true },
                  ];
                }}
                disabled={blocked}
                onVisitStart={() => (typedFrom.current = p.mode === "growing" ? p : null)}
                onApply={(text) => {
                  const r = readSequence(text);
                  if (r.error) throw Error(r.error);
                  if (r.shapes) {
                    const shapes = r.shapes;
                    live(
                      setPattern(e, (x) => {
                        const base = x.mode === "repeating" ? x : newRepeating();
                        return { ...base, unit: shapes.map((shape, k) => ({ shape, fill: base.unit[k]?.fill ?? "white" })) };
                      }),
                      "type the repeat",
                    );
                  } else live(setPattern(e, (x) => drawSequence(x.mode === "growing" ? x : newGrowing(), r, typedFrom.current ?? undefined)), "type the sequence");
                  setPicked(null);
                }}
              />
              <FoldCard
                tool="patterns"
                title="What pupils see"
                icon={Eye}
                defaultOpen
                summary={hidden === 0 ? "Everything shows" : p.mode === "growing" ? `${hidden} pattern${hidden === 1 ? "" : "s"} to draw` : `${hidden} box${hidden === 1 ? "" : "es"} to fill`}
                help={<p className="pt-note">A pattern for pupils to draw prints as blank paper; the answers copy draws it in red. A gap or next box prints dashed; the answers copy shows its shape.</p>}
              >
                <div className="pt-fields">
                  <label>
                    Pattern
                    <select
                      aria-label="Kind of pattern"
                      value={p.mode}
                      disabled={blocked}
                      onChange={(ev) => commit(() => setPattern(e, () => (ev.target.value === "growing" ? newGrowing() : newRepeating())), ev.target.value === "growing" ? "growing pattern" : "repeating pattern")}
                    >
                      <option value="growing">Growing (Pattern number 1, 2, 3)</option>
                      <option value="repeating">Repeating shapes</option>
                    </select>
                  </label>
                </div>
                {p.mode === "growing" && (
                  <div className="pt-row">
                    <button type="button" disabled={blocked || p.steps.every((s) => s.state === "drawn")} onClick={() => grow("draw every pattern", (x) => x.steps.forEach((s) => (s.state = "drawn")))}>
                      Draw every pattern
                    </button>
                  </div>
                )}
                {p.mode === "repeating" && (
                  <div className="pt-row">
                    <button type="button" disabled={blocked || p.gaps.length === 0} onClick={() => repeat("fill every gap", (x) => void (x.gaps = []))}>
                      Fill every gap
                    </button>
                  </div>
                )}
              </FoldCard>
              <FoldCard tool="patterns" title={p.mode === "growing" ? "Growing pattern" : "Repeating pattern"} icon={Shapes} defaultOpen summary={p.mode === "growing" ? `${TILE_NAMES[p.tile]}, ${p.steps.length} patterns` : `${p.unit.length} shapes repeat`}>
                {growingCard}
                {repeatingCard}
              </FoldCard>
              <FoldCard
                tool="patterns"
                title="More options"
                icon={Ruler}
                summary={p.mode === "growing" ? `${p.cellMm} mm tiles · build your own shape` : `${p.sizeMm} mm shapes`}
                help={<p className="pt-note">Patterns print at the size you set; nothing is shrunk to fit. Copy for Word carries the physical size shown under the diagram; preview zoom never changes it.</p>}
              >
                <div className="pt-fields">
                  {p.mode === "growing" ? (
                    <>
                      {num("Tile size (mm)", p.cellMm, range(CELL_MM.min, CELL_MM.max), (v) => grow("change tile size", (x) => void (x.cellMm = v)))}
                      <label>
                        Paper for drawing
                        <select aria-label="Paper for drawing" value={p.paper} disabled={blocked} onChange={(ev) => grow("change paper", (x) => void (x.paper = ev.target.value as Growing["paper"]))}>
                          <option value="grid">Squared grid</option>
                          <option value="dots">Dotty paper</option>
                          <option value="none">Blank space</option>
                        </select>
                      </label>
                      <label>
                        Caption
                        <LiveBoxField
                          id="patterns-caption"
                          label="Caption"
                          value={p.caption}
                          maxLength={24}
                          disabled={blocked}
                          apply={(v) => live(setPattern(e, (x) => void (x.mode === "growing" && (x.caption = v))), "change caption")}
                        />
                      </label>
                    </>
                  ) : (
                    num("Shape size (mm)", p.sizeMm, range(SHAPE_MM.min, SHAPE_MM.max), (v) => repeat("change shape size", (x) => void (x.sizeMm = v)))
                  )}
                  <label>
                    Lines
                    <select aria-label="Lines" value={e.document.lines ?? "normal"} disabled={blocked} onChange={(ev) => commit(() => setPatternLines(e, ev.target.value as LineWeight), "change lines")}>
                      {LINE_WEIGHTS.map((v) => (
                        <option key={v} value={v}>
                          {LINE_WEIGHT_NAMES[v]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {buildOwn}
              </FoldCard>
            </aside>
          </section>
          {recovery !== null && (
            <section className="panel-card pt-recovery" role="alert">
              <h2>Protect saved data</h2>
              <p>{message}</p>
              <button
                onClick={() => {
                  downloadBlob(new Blob([recovery], { type: "application/json" }), downloadName("patterns", "json", { recovery: true }));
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
