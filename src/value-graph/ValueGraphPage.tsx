import { useTitleNote } from "../site/TitleNote";
import { TITLE_NOTE_STEP, withAbout } from "../site/titleNoteData";
import { aboutOf } from "../../packages/envelope-core/src/about";
import { pathLink } from "../site/routes";
import { useResourceFit } from "../site/useResourceFit";
import { ExampleGallery, ReturnToDiagram } from "../examples/ExampleGallery";
import { quadraticGallery } from "../examples/galleryCatalogue";
import { copyStorageKey } from "../site/copyDocument";
import { EditorFoot } from "../site/EditorFoot";
import { StructureStepper } from "../site/StructureStepper";
import { EditorHint } from "../site/EditorHint";
import { ResourceSaveStatus } from "../site/ResourceSaveStatus";
import {
  EditorDownloadMenu,
  type MenuKind,
} from "../site/EditorDownloadMenu";
import { diagramFileMenu } from "../site/fileMenu";
import { CopyStatus } from "../site/CopyStatus";
import { AnswerCopyToggle } from "../site/AnswerPreviewToggle";
import { formatResourceSize } from "../site/resourceSizeFormat";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import {
  apply,
  canonical,
  decode,
  editorLink,
  metrics,
  number,
  parseFile,
  rangeColumns,
  tableDomain,
  renderSvg,
  warnings,
  type ValueEnvelope,
  type ValueOperation,
  type PlotPoint,
  type ValueDocument,
} from "../../packages/value-graph-core/src/interchange";
import {
  parseNumber,
  rational,
  fractionString,
} from "../../packages/ratio-table-core/src/numbers";
import { EditorToolbar } from "../site/EditorToolbar";
import { PageHeading, Panel } from "../site/PageHeading";
import { RatioDialog } from "../ratio-table/RatioDialog";
import { downloadBlob, copyPngToClipboard } from "../export/clipboard";
import { download, downloadBoth, copyForWord, printPng, workedVersion } from "./export";
import { freshValueGraph, STORAGE_KEY } from "./persistence";
import { LINE_WEIGHTS, LINE_WEIGHT_NAMES, type LineWeight } from "../../packages/envelope-core/src/house-style";
import { Field } from "./Field";
import { fitGraph, graphTooSmall } from "../../packages/value-graph-core/src/fit";
import { evaluateExact } from "../../packages/value-graph-core/src/families";
import { StartFromStrip } from "../examples/StartFromStrip";
import { equationText } from "../../packages/value-graph-core/src/svg";
import { parseEquation } from "./equation";
import { OptionsBox } from "../site/OptionsBox";
import { VisibilitySwitch } from "../site/VisibilitySwitch";
import { PupilSpaceHint } from "../site/LabelTargets";
import { FoldCard } from "../site/CardHelp";
import { Eye, SlidersHorizontal, Table2 } from "lucide-react";
import { TARGET_TIP, TARGET_TIP_SPACE, commonVisibility, togglePupilSpace, visibilityStep, type Visibility } from "../editor-kit/visibility";
import { InspectorEditor } from "./InspectorEditor";
import "./value-graph.css";
import "./value-graph-quick.css";
import "../site/settings-kit.css";
import { handleUndoKeys, openDraft, useDocumentHistory, useDraftAutosave, redoLabel as redoStepName, undoLabel as undoStepName, operationLabel, stepName, exampleStep, useUndoNote } from "../editor-kit";
import { downloadName } from "../export/filenames";

type Selection =
  | { kind: "cell"; id: string; row: "x" | "y" }
  | { kind: "point"; seriesId: string; pointId: string }
  | {
      kind:
        | "equation"
        | "table"
        | "layout"
        | "examples"
        | "graph"
        | "plot"
        | "add"
        | "objects";
    }
  | { kind: "axis"; axis: "x" | "y" }
  | { kind: "bound"; key: keyof ValueDocument["graph"]["bounds"] }
  | { kind: "series"; id: string }
  | { kind: "curve"; id: string }
  | { kind: "reference"; id: string }
  | null;
type Pending = { title: string; description: string; action: () => void };
const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "This action could not be completed.";
const uniqueId = (prefix: string) => prefix + crypto.randomUUID().slice(0, 12);
/** The plain example a first visit opens on, and the Start from strip's pictures (campaign change 3). */
const FIRST_EXAMPLE = "quadratic-plain-straight-line-table";
const START_FROM = [FIRST_EXAMPLE, "quadratic-plain-table", "quadratic-plain-y-equals-x-squared", "quadratic-plain-roots-turning-point", "quadratic-fractions"];
export default function ValueGraphPage({
  active = true,
}: {
  active?: boolean;
}) {
  const [storageKey] = useState(() => {
    const draft = new URL(location.href).searchParams.get("draft");
    return draft && /^[a-zA-Z0-9_-]{1,40}$/.test(draft)
      ? `${STORAGE_KEY}:${draft}`
      : copyStorageKey(STORAGE_KEY);
  });
  const [startup] = useState(() => {
    let example: string | null = null;
    // Nothing saved on this device: open on a finished plain example (campaign change 3).
    const first = () => {
      const plain = quadraticGallery.find((e) => e.id === FIRST_EXAMPLE);
      if (!plain) return freshValueGraph();
      example = FIRST_EXAMPLE;
      const e = plain.make(false);
      if (freshValueGraph().document.print.lines === "bold") e.document.print.lines = "bold";
      return e;
    };
    const start = openDraft({ key: storageKey, parse: parseFile, fresh: first, recoveryMessage: "The saved resource needs recovery. Its original data has been preserved." });
    let opened: string | null = null;
    try {
      opened = localStorage.getItem(storageKey);
    } catch {
      /* Saving reports the failure. */
    }
    return { envelope: start.document, raw: start.recovery, error: start.message, opened, example };
  });
  const [startedFrom, setStartedFrom] = useState(() => ({ id: startup.example as string | null, envelope: startup.envelope }));
  const documentHistory = useDocumentHistory<ValueEnvelope>(startup.envelope),
    { history, commit: record } = documentHistory,
    undoNote = useUndoNote(documentHistory.history);
  const [recoverRaw, setRecoverRaw] = useState(startup.raw),
    [message, setMessage] = useState(startup.error);
  const [pending, setPending] = useState<Pending | null>(null);
  const [pendingFields, setPendingFields] = useState<Set<string>>(new Set());
  const [selection, setSelection] = useState<Selection>(null),
    [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"select" | "point">("select"),
    [snap, setSnap] = useState(true),
    [linkedPolicy, setLinkedPolicy] = useState<"detach" | "update-table">(
      "detach",
    );
  const [zoom, setZoom] = useState(0),
    [exportOpen, setExportOpen] = useState<MenuKind | false>(false);
  const [pointDraft, setPointDraft] = useState({ x: "0", y: "0" });
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [referenceDraft, setReferenceDraft] = useState("0");
  const [range, setRange] = useState({ start: "-3", end: "3", step: "1" });
  const [drag, setDrag] = useState<{
    op: ValueOperation;
    initial: ValueEnvelope;
  } | null>(null);
  const file = useRef<HTMLInputElement>(null),
    drawing = useRef<HTMLDivElement>(null),
    handled = useRef<string>("");
  const current = useRef(history.present);
  current.current = history.present;
  const envelope = history.present,
    d = envelope.document,
    g = d.graph;
  // Fields apply as typed (campaign change 2): a field holding text that cannot be drawn locks nothing.
  const blocked = recoverRaw !== null || busy;
  // Mirrors the pending fields at once: a field's blur and the box's close come in the same press.
  const pendingNow = useRef(new Set<string>());
  const onPending = useCallback(
    (key: string, value: boolean) => {
      if (value) pendingNow.current.add(key);
      else pendingNow.current.delete(key);
      setPendingFields((previous) => {
        if (previous.has(key) === value) return previous;
        const next = new Set(previous);
        if (value) next.add(key);
        else next.delete(key);
        return next;
      });
    },
    [],
  );
  const commit = useCallback((next: ValueEnvelope, label?: string) => {
    renderSvg(next);
    record(next, label);
    setMessage("");
  }, [record]);
  function change(ops: ValueOperation[]) {
    commit(apply(current.current, ops), operationLabel(ops));
  }
  /**
   * A new equation or x range: the graph paper follows the table when the curve would leave it (ALG-08), in the
   * same undo step. A grid that already fits is kept as the teacher set it. Layout only: nothing is filled.
   */
  function changeTable(ops: ValueOperation[]) {
    let next = apply(current.current, ops);
    const fitted = graphTooSmall(next.document) ? fitGraph(next.document) : null;
    if (fitted) {
      next = apply(next, [{ op: "set_graph", settings: fitted }]);
      setFittedNote(true);
    }
    commit(next, operationLabel(ops));
  }
  const [fittedNote, setFittedNote] = useState(false);
  function act(action: () => void) {
    if (blocked) return;
    try {
      action();
    } catch (e) {
      setMessage(errorText(e));
    }
  }
  function field(
    label: string,
    value: string,
    onCommit: (v: string) => void,
    key = label,
    autoFocus = false,
  ) {
    return (
      <Field
        key={key}
        label={label}
        value={value}
        onCommit={onCommit}
        onPending={(p) => onPending(key, p)}
        autoFocus={autoFocus}
      />
    );
  }
  function undo() {
    if (blocked) return;
    setSelection(null);
    documentHistory.undo();
  }
  function redo() {
    if (blocked) return;
    setSelection(null);
    documentHistory.redo();
  }
  // Autosave with protection for another tab's draft, guarded from the draft this tab opened.
  const savedText = useMemo(() => canonical(envelope), [envelope]);
  const { saveState, keepStored } = useDraftAutosave({
    key: storageKey,
    text: savedText,
    paused: recoverRaw !== null,
    opened: startup.opened,
    onConflict: (raw, reason) => {
      setRecoverRaw(raw);
      setMessage(
        reason === "newer"
          ? "A newer resource was saved in another tab. Its saved data is protected."
          : "The saved resource changed in another tab. Download its data before replacing it.",
      );
    },
  });
  useEffect(() => {
    if (!active) return;
    const keys = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLElement &&
        e.target.closest("input,textarea,select,[contenteditable=true]")
      )
        return;
      if (handleUndoKeys(e, { undo, redo })) return;
      if (e.key === "Escape" && !pendingFields.size) {
        setSelection(null);
        setMode("select");
        setExportOpen(false);
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  useEffect(() => {
    if (!active) return;
    const load = () => {
      if (
        !location.hash.startsWith("#values=") ||
        handled.current === location.hash
      )
        return;
      handled.current = location.hash;
      try {
        const incoming = decode(location.hash.slice(8));
        renderSvg(incoming);
        setPending({
          title: "Open the linked resource?",
          description:
            "Your current valid resource is retained until you confirm. Opening is undoable.",
          action: () => {
            commit(incoming);
            setSelection(null);
          },
        });
      } catch (e) {
        setMessage(errorText(e));
      }
    };
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, [active, commit]);
  // The answers copy (ALG-03): the worked version made on the fly for Show answers and the answers downloads only.
  // It fills each pupil-space y value from the equation, plots the table and draws the curve; the saved table, its
  // blank cells and answer lines are never changed.
  const [showAnswers, setShowAnswers] = useState(false);
  const answerCopy = useMemo(() => workedVersion(envelope), [envelope]);
  /** The copy on screen: Copy image and Copy for Word copy it (COPY_MENU_NOTE). */
  const onScreen = showAnswers && answerCopy ? answerCopy : envelope;
  let shown = onScreen;
  if (drag)
    try {
      shown = apply(drag.initial, [drag.op]);
    } catch {
      /* Retain the last valid artwork. */
    }
  let svg = "",
    renderError = "";
  try {
    svg = renderSvg(shown);
  } catch (e) {
    renderError = errorText(e);
  }
  const m = metrics(shown);
  const fitted = useResourceFit(
    (m.width * 96) / 25.4,
    (m.height * 96) / 25.4,
    zoom,
    (width) => (width < 600 ? 144 : m.withTable ? 372 : 304),
    (width) => (width < 600 && m.withTable ? 224 : 136),
  );
  const pxPerMm = (96 / 25.4) * fitted.scale;
  const selectedColumn =
    selection?.kind === "cell"
      ? d.columns.find((c) => c.id === selection.id)
      : undefined;
  const selectedSeries =
    selection?.kind === "point"
      ? g.series.find((s) => s.id === selection.seriesId)
      : selection?.kind === "series"
        ? g.series.find((s) => s.id === selection.id)
        : undefined;
  const selectedPoint =
    selection?.kind === "point"
      ? selectedSeries?.points.find((p) => p.id === selection.pointId)
      : undefined;
  const sx = number(g.xUnitsPer10mm),
    sy = number(g.yUnitsPer10mm);
  const pointPosition = (p: PlotPoint) => ({
    x: m.plot.left + ((number(p.x) - number(g.bounds.xMin)) * 10) / sx,
    y: m.plot.top + ((number(g.bounds.yMax) - number(p.y)) * 10) / sy,
  });
  function pointerPosition(e: PointerEvent) {
    const rect = drawing.current!.getBoundingClientRect();
    let x =
        number(g.bounds.xMin) +
        (((e.clientX - rect.left) / pxPerMm - m.plot.left) * sx) / 10,
      y =
        number(g.bounds.yMax) -
        (((e.clientY - rect.top) / pxPerMm - m.plot.top) * sy) / 10;
    if (snap) {
      x =
        (Math.round(x / ((g.minorPitchMm * sx) / 10)) * g.minorPitchMm * sx) /
        10;
      y =
        (Math.round(y / ((g.minorPitchMm * sy) / 10)) * g.minorPitchMm * sy) /
        10;
    }
    return { x: String(Number(x.toFixed(6))), y: String(Number(y.toFixed(6))) };
  }
  function addPoint(x: string, y: string) {
    const series = g.series.find((s) => s.id === "custom-points") ?? {
      id: "custom-points",
      source: "custom" as const,
      connection: "none" as const,
      points: [],
    };
    const point = { id: uniqueId("p-"), x, y };
    change([
      {
        op: "put_series",
        series: { ...series, points: [...series.points, point] },
      },
    ]);
    setSelection({ kind: "point", seriesId: series.id, pointId: point.id });
  }
  function startDrag(
    e: PointerEvent<HTMLButtonElement>,
    seriesId: string,
    pointId: string,
  ) {
    if (blocked) return;
    e.stopPropagation();
    setSelection({ kind: "point", seriesId, pointId });
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = g.series
      .find((s) => s.id === seriesId)!
      .points.find((p) => p.id === pointId)!;
    setDrag({
      initial: envelope,
      op: {
        op: "move_point",
        seriesId,
        pointId,
        x: p.x,
        y: p.y,
        linked: linkedPolicy,
      },
    });
  }
  async function exportAction(
    action: () => Promise<void>,
    success = "Export ready.",
  ) {
    if (blocked || renderError) return;
    setBusy(true);
    try {
      await action();
      setMessage(success);
    } catch (e) {
      setMessage(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const compact = fitted.width < 600;
  const paperLeft = compact ? 72 : 144,
    paperTop = 64;
  const ids = d.columns.map((c) => c.id);
  function calculate(all = false) {
    const targets = all
      ? ids
      : selection?.kind === "cell"
        ? [selection.id]
        : d.columns.filter((c) => c.y.kind !== "value").map((c) => c.id);
    if (!targets.length) {
      setMessage("There are no blank cells to fill.");
      return;
    }
    const overwrite = targets.some(
      (id) => d.columns.find((c) => c.id === id)!.y.kind === "value",
    );
    const action = () =>
      change([{ op: "calculate_cells", columnIds: targets, overwrite }]);
    // Undoable, so it happens at once with the toolbar's step note, never "Are you sure?" (campaign change 1).
    act(action);
    if (overwrite) undoNote.say(`Calculated ${targets.length} ${targets.length === 1 ? "value" : "values"} from the equation, replacing what was typed`);
  }
  function plot(source: "table" | "equation") {
    act(() => {
      change([
        {
          op: "plot_series",
          id: "points",
          source,
          columnIds: ids,
          connection: "none",
        },
      ]);
      const count =
        source === "equation"
          ? ids.length
          : d.columns.filter((c) => c.y.kind === "value").length;
      setMessage(
        `${count} points plotted${source === "table" ? `; ${ids.length - count} unanswered cells skipped` : ""}.`,
      );
    });
  }
  function curve(equation = d.equation) {
    act(() => {
      change([
        {
          op: "set_curve",
          curve: {
            id: "quadratic",
            equation,
            ...tableDomain(d.columns),
          },
        },
      ]);
    });
  }
  /** The table's x range, read from its columns when they are evenly spaced. */
  const tableRange = useMemo(() => {
    const xs = d.columns.map((c) => c.x);
    if (xs.length < 2) return null;
    try {
      const step = fractionString(rational(
        parseNumber(xs[1]).n * parseNumber(xs[0]).d - parseNumber(xs[0]).n * parseNumber(xs[1]).d,
        parseNumber(xs[1]).d * parseNumber(xs[0]).d,
      ));
      const again = rangeColumns(xs[0], xs[xs.length - 1], step).map((c) => c.x);
      return again.length === xs.length && again.every((x, i) => parseNumber(x).n * parseNumber(xs[i]).d === parseNumber(xs[i]).n * parseNumber(x).d)
        ? { start: xs[0], end: xs[xs.length - 1], step }
        : null;
    } catch {
      return null;
    }
  }, [d.columns]);
  const shownRange = tableRange ?? range;
  /**
   * x from, to and step apply as typed (ALG-09): the table takes the new x values at once (blank y cells) and the
   * grid follows it. One undo step per field; no confirm.
   */
  function rangeFields(prefix: string) {
    return (["start", "end", "step"] as const).map((k) =>
      field(
        { start: "x from", end: "x to", step: "x step" }[k],
        shownRange[k],
        (v) => {
          const next = { ...shownRange, [k]: v.trim() };
          const columns = rangeColumns(next.start, next.end, next.step);
          setRange(next);
          const same = columns.length === d.columns.length && columns.every((c, i) => c.x === d.columns[i].x);
          if (!same) changeTable([{ op: "replace_columns", columns }]);
        },
        prefix + k,
        // In the table's box the cursor starts in "x from"; the card's fields wait for a click.
        prefix === "range-" && k === "start",
      ),
    );
  }
  /** Given y values that no longer match the equation (ALG-09), for a chip that clears them on request. */
  const disagreeing = d.columns.filter((c) => {
    if (c.y.kind !== "value") return false;
    try {
      const want = parseNumber(evaluateExact(d.equation, c.x)), have = parseNumber(c.y.value);
      return want.n * have.d !== have.n * want.d;
    } catch {
      return false;
    }
  });
  function fit() {
    act(() => {
      const pts = g.series.flatMap((s) => s.points),
        b = g.bounds;
      if (!pts.length)
        throw Error("Plot points first, then fit the grid to them.");
      const dx = (g.minorPitchMm * sx) / 10,
        dy = (g.minorPitchMm * sy) / 10;
      change([
        {
          op: "set_graph",
          settings: {
            bounds: {
              xMin: String(
                Math.floor(
                  Math.min(number(b.xMin), ...pts.map((p) => number(p.x))) / dx,
                ) * dx,
              ),
              xMax: String(
                Math.ceil(
                  Math.max(number(b.xMax), ...pts.map((p) => number(p.x))) / dx,
                ) * dx,
              ),
              yMin: String(
                Math.floor(
                  Math.min(number(b.yMin), ...pts.map((p) => number(p.y))) / dy,
                ) * dy,
              ),
              yMax: String(
                Math.ceil(
                  Math.max(number(b.yMax), ...pts.map((p) => number(p.y))) / dy,
                ) * dy,
              ),
            },
          },
        },
      ]);
    });
  }
  function stepBound(
    key: keyof ValueDocument["graph"]["bounds"],
    direction: 1 | -1,
  ) {
    act(() => {
      const value = parseNumber(g.bounds[key]),
        step = parseNumber(
          key.startsWith("x") ? g.xUnitsPer10mm : g.yUnitsPer10mm,
        );
      const next = fractionString(
        rational(
          value.n * step.d + BigInt(direction) * step.n * value.d,
          value.d * step.d,
        ),
      );
      change([
        { op: "set_graph", settings: { bounds: { ...g.bounds, [key]: next } } },
      ]);
    });
  }
  const toggle = (
    key: keyof Pick<
      ValueDocument["presentation"],
      | "showEquation"
      | "showMarkers"
      | "showJoins"
      | "showCurves"
      | "showReferenceLines"
    >,
    label: string,
  ) => (
    <label className="vg-check">
      <input
        type="checkbox"
        checked={d.presentation[key]}
        disabled={blocked}
        onChange={(e) =>
          act(() =>
            change([
              { op: "set_presentation", settings: { [key]: e.target.checked } },
            ]),
          )
        }
      />
      {label}
    </label>
  );

  /** The equation has one control: the field in "Equation and table". Clicking the equation
   * on the drawing opens that card and puts the cursor in it. */
  function focusEquationField() {
    if (blocked) return;
    setSelection(null);
    const card = document.querySelector<HTMLElement>('section.md-fold[aria-label="Equation and table"]');
    const toggle = card?.querySelector<HTMLButtonElement>(".md-fold-toggle");
    if (toggle?.getAttribute("aria-expanded") === "false") toggle.click();
    requestAnimationFrame(() => {
      const input = document.querySelector<HTMLInputElement>('section.md-fold[aria-label="Equation and table"] .vg-first input');
      input?.scrollIntoView({ block: "nearest" });
      input?.focus();
      input?.select();
    });
  }
  function choose(next: Selection, target?: HTMLElement) {
    if (blocked) return;
    setSelection(next);
    setAnchor(target ?? drawing.current);
    setMode("select");
  }
  const selectedCurve =
    selection?.kind === "curve"
      ? g.curves.find((c) => c.id === selection.id)
      : undefined;
  const selectedLine =
    selection?.kind === "reference"
      ? g.referenceLines.find((l) => l.id === selection.id)
      : undefined;
  const seriesName = (index: number) =>
    g.series[index]?.source === "table"
      ? "Table points"
      : g.series[index]?.source === "equation"
        ? "Equation points"
        : "Independent points " + (index + 1);
  function appendColumn() {
    const last = d.columns[d.columns.length - 1],
      previous = d.columns[d.columns.length - 2];
    const a = parseNumber(last.x),
      b = parseNumber(previous.x);
    let step = rational(a.n * b.d - b.n * a.d, a.d * b.d);
    if (!step.n) step = rational(1n);
    const x = fractionString(
      rational(a.n * step.d + step.n * a.d, a.d * step.d),
    );
    change([
      {
        op: "insert_column",
        afterId: last.id,
        column: { id: uniqueId("c-"), x, y: { kind: "blank" } },
      },
    ]);
  }
  function workedCopy() {
    act(() => {
      const next = apply(envelope, [
        { op: "calculate_cells", columnIds: ids, overwrite: true },
        {
          op: "plot_series",
          id: "points",
          source: "table",
          columnIds: ids,
          connection: "none",
        },
        {
          op: "set_curve",
          curve: {
            id: "quadratic",
            equation: d.equation,
            ...tableDomain(d.columns),
          },
        },
      ]);
      commit(next);
      setMessage("Worked version applied. Undo restores your pupil resource.");
    });
  }

  const option = (
    label: string,
    value: string,
    choices: [string, string][],
    update: (v: string) => void,
  ) => (
    <label className="vg-field">
      <span>{label}</span>
      <select
        aria-label={label}
        value={value}
        disabled={blocked}
        onChange={(e) => act(() => update(e.target.value))}
      >
        {choices.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </label>
  );
  const button = (label: string, action: () => void, disabled = false) => (
    <button disabled={blocked || disabled} onClick={() => act(action)}>
      {label}
    </button>
  );
  const close = (how?: "escape" | "away" | "button") => {
    if (recoverRaw === null && !busy && (how !== "away" || !pendingNow.current.size)) {
      setSelection(null);
      // The editor card sits above its opener (U21), so focus the opener after the card has gone. A press
      // elsewhere keeps the focus where it went.
      if (how !== "away") requestAnimationFrame(() => anchor?.focus());
    }
  };
  // What pupils see of a y value: the value, or a pupil space (an empty cell, or one on an answer line). A pupil
  // space keeps no value, so this session remembers it and Show puts it back; a cell never calculates by itself.
  // Kept by column and its x, and forgotten when the equation or the x values change (another file, an example).
  const keptY = useRef(new Map<string, string>());
  const xsKey = JSON.stringify([d.equation, d.columns.map((c) => [c.id, c.x])]);
  useEffect(() => keptY.current.clear(), [xsKey]);
  const ySees = (c: (typeof d.columns)[number]): Visibility => (c.y.kind === "value" ? "show" : "hidden");
  function setYSees(ids: string[], v: Visibility, what: string) {
    if (blocked) return;
    const ops: ValueOperation[] = [];
    for (const c of d.columns.filter((c) => ids.includes(c.id))) {
      if (ySees(c) === v) continue;
      if (v === "hidden" && c.y.kind === "value") {
        keptY.current.set(c.id, c.y.value);
        ops.push({ op: "set_cell", columnId: c.id, y: { kind: "blank" } });
      } else if (v === "show" && keptY.current.has(c.id))
        ops.push({ op: "set_cell", columnId: c.id, y: { kind: "value", value: keptY.current.get(c.id)! } });
    }
    if (ops.length) act(() => commit(apply(current.current, ops), visibilityStep(v, what)));
  }
  const ySpaces = d.columns.filter((c) => c.y.kind !== "value").map((c) => c.id);
  function toggleCell(id: string) {
    const c = d.columns.find((c) => c.id === id);
    if (c) setYSees([id], togglePupilSpace(ySees(c)), `y for column ${d.columns.indexOf(c) + 1}`);
  }
  const removeSelectedPoint = () => {
    if (!selectedPoint || !selectedSeries) return;
    const remaining = selectedSeries.points.filter(
      (p) => p.id !== selectedPoint.id,
    );
    change(
      remaining.length
        ? [
            {
              op: "put_series",
              series: { ...selectedSeries, points: remaining },
            },
          ]
        : [{ op: "remove_series", id: selectedSeries.id }],
    );
    setSelection(null);
  };
  function contextContent() {
    if (!selection) return null;
    switch (selection.kind) {
      case "equation":
        return (
          <>
            {field(
              "Equation",
              equationText(d.equation),
              (value) =>
                changeTable([
                  { op: "set_equation", equation: parseEquation(value) },
                ]),
              "question-equation",
              true,
            )}
            <p>
              Use expanded form, for example y = x² − x − 6, y = x³ − 4x, y = 3/x or y = 2ˣ. Existing values and
              plots are retained.
            </p>
          </>
        );
      case "cell":
        return (
          selectedColumn && (
            <>
              {field(
                "Edit " +
                  selection.row +
                  " for column " +
                  (d.columns.indexOf(selectedColumn) + 1),
                selection.row === "x"
                  ? selectedColumn.x
                  : selectedColumn.y.kind === "value"
                    ? selectedColumn.y.value
                    : "",
                (value) =>
                  change([
                    {
                      op: "set_cell",
                      columnId: selectedColumn.id,
                      ...(selection.row === "x"
                        ? { x: value }
                        : {
                            y: value.trim()
                              ? { kind: "value", value }
                              : { kind: "blank" },
                          }),
                    },
                  ]),
                "cell-" + selectedColumn.id + "-" + selection.row,
                true,
              )}
              {selection.row === "y" && (
                <>
                  <VisibilitySwitch
                    name="What pupils see"
                    caption="What pupils see"
                    choices={["show", "hidden"]}
                    value={ySees(selectedColumn)}
                    disabled={blocked}
                    help={{
                      show: keptY.current.has(selectedColumn.id) || selectedColumn.y.kind === "value" ? "Pupils see the value." : "Type the value above, or calculate it.",
                      hidden: "Pupils see an empty cell or an answer line. Use worked version for a copy with the values.",
                    }}
                    onChange={(v) => setYSees([selectedColumn.id], v, `y for column ${d.columns.indexOf(selectedColumn) + 1}`)}
                  />
                  {selectedColumn.y.kind !== "value" && (
                    <label className="vg-check">
                      <input
                        type="checkbox"
                        disabled={blocked}
                        checked={selectedColumn.y.kind === "answer-line"}
                        onChange={(ev) =>
                          act(() =>
                            change([
                              {
                                op: "set_cell",
                                columnId: selectedColumn.id,
                                y: { kind: ev.target.checked ? "answer-line" : "blank" },
                              },
                            ]),
                          )
                        }
                      />{" "}
                      On an answer line
                    </label>
                  )}
                <div className="vg-actions">
                  <button disabled={blocked} onClick={() => calculate()}>
                    Calculate y
                  </button>
                </div>
                </>
              )}
            </>
          )
        );
      case "bound":
        return field(
          "Axis " + selection.key,
          g.bounds[selection.key],
          (v) =>
            change([
              {
                op: "set_graph",
                settings: { bounds: { ...g.bounds, [selection.key]: v } },
              },
            ]),
          selection.key,
          true,
        );
      case "axis": {
        const axis = selection.axis;
        return (
          <>
            {field(
              axis + " units per cm",
              g[axis === "x" ? "xUnitsPer10mm" : "yUnitsPer10mm"],
              (v) =>
                change([
                  {
                    op: "set_graph",
                    settings: {
                      [axis === "x" ? "xUnitsPer10mm" : "yUnitsPer10mm"]: v,
                    },
                  },
                ]),
            )}
            {field(
              axis + " label interval",
              g[axis === "x" ? "xLabelEvery" : "yLabelEvery"],
              (v) =>
                change([
                  {
                    op: "set_graph",
                    settings: {
                      [axis === "x" ? "xLabelEvery" : "yLabelEvery"]: v,
                    },
                  },
                ]),
            )}
            <div className="vg-fields">
              {(axis === "x"
                ? (["xMin", "xMax"] as const)
                : (["yMin", "yMax"] as const)
              ).map((key) =>
                field(
                  {
                    xMin: "Left x endpoint",
                    xMax: "Right x endpoint",
                    yMin: "Bottom y endpoint",
                    yMax: "Top y endpoint",
                  }[key],
                  g.bounds[key],
                  (value) =>
                    change([
                      {
                        op: "set_graph",
                        settings: { bounds: { ...g.bounds, [key]: value } },
                      },
                    ]),
                  key,
                ),
              )}
            </div>
            <p>The printed axis values keep their exam size: 12 pt.</p>
          </>
        );
      }
      case "table":
        return (
          <>
            <div className="vg-fields">
              {rangeFields("range-")}
            </div>
            <button disabled={blocked} onClick={() => calculate(true)}>
              Calculate whole row
            </button>
            <button disabled={blocked} onClick={workedCopy}>
              Use worked version
            </button>
            {option(
              "Table number display",
              String(d.presentation.decimalPlaces ?? "exact"),
              [
                ["exact", "Exact values"],
                ...[0, 1, 2, 3, 4, 5, 6].map(
                  (n) => [String(n), n + " decimal places"] as [string, string],
                ),
              ],
              (v) =>
                change([
                  {
                    op: "set_presentation",
                    settings: {
                      decimalPlaces: v === "exact" ? null : Number(v),
                    },
                  },
                ]),
            )}
            {(["tableWidthMm", "tableRowHeightMm", "gapMm"] as const).map((k) =>
              field(
                k === "tableWidthMm"
                  ? "Table width (mm)"
                  : k === "gapMm"
                    ? "Table–graph gap (mm)"
                    : "Table row height (mm)",
                String(d.print[k]),
                (v) =>
                  change([{ op: "set_print", settings: { [k]: number(v) } }]),
              ),
            )}
            <p>
              Rounding changes displayed table text; coordinates keep their
              exact values.
            </p>
          </>
        );
      case "layout":
        return (
          <>
            {option(
              "Resource layout",
              d.presentation.composition,
              [
                ["combined", "Table and graph"],
                ["table", "Table only"],
                ["graph", "Graph only"],
              ],
              (v) =>
                change([
                  {
                    op: "set_presentation",
                    settings: {
                      composition:
                        v as ValueDocument["presentation"]["composition"],
                    },
                  },
                ]),
            )}
            {option(
              "Lines",
              d.print.lines ?? "normal",
              LINE_WEIGHTS.map((v) => [v, LINE_WEIGHT_NAMES[v]]),
              (v) => change([{ op: "set_print", settings: { lines: (v as LineWeight) === "bold" ? "bold" : undefined } }]),
            )}
            {toggle("showEquation", "Equation heading")}
          </>
        );
      case "graph":
        return (
          <>
            {option(
              "Fine grid spacing",
              String(g.minorPitchMm),
              [
                ["1", "1 mm"],
                ["2", "2 mm (exam)"],
                ["5", "5 mm"],
              ],
              (v) =>
                change([
                  {
                    op: "set_graph",
                    settings: { minorPitchMm: Number(v) as 1 | 2 | 5 },
                  },
                ]),
            )}
            {option(
              "Axis style",
              g.axisStyle,
              [
                ["exam", "Exam axes"],
                ["plain", "Plain axes"],
              ],
              (v) =>
                change([
                  {
                    op: "set_graph",
                    settings: { axisStyle: v as "exam" | "plain" },
                  },
                ]),
            )}
            {option(
              "Origin label",
              g.originLabel,
              [
                ["O", "O"],
                ["0", "0"],
              ],
              (v) =>
                change([
                  {
                    op: "set_graph",
                    settings: { originLabel: v as "O" | "0" },
                  },
                ]),
            )}
            <label className="vg-check">
              <input
                type="checkbox"
                checked={g.positiveEndArrows}
                disabled={blocked}
                onChange={(e) =>
                  act(() =>
                    change([
                      {
                        op: "set_graph",
                        settings: { positiveEndArrows: e.target.checked },
                      },
                    ]),
                  )
                }
              />
              Positive-end arrows
            </label>
            {toggle("showMarkers", "Point markers")}
            {toggle("showJoins", "Straight joins")}
            {toggle("showCurves", "Smooth curve")}
            {toggle("showReferenceLines", "Reference lines")}
            <button disabled={blocked} onClick={fit}>
              Fit grid to points
            </button>
            <p>Medium lines every 1 cm; heavy lines every 2 cm.</p>
          </>
        );
      case "plot":
        return (
          <div className="vg-actions">
            <button disabled={blocked} onClick={() => plot("table")}>
              Plot entered table pairs
            </button>
            <button disabled={blocked} onClick={() => plot("equation")}>
              Plot equation at table x values
            </button>
            <p>
              Plotting skips unanswered cells and retains them in the table.
            </p>
          </div>
        );
      case "add":
        return (
          <>
            <div className="vg-fields">
              {(["x", "y"] as const).map((k) =>
                field("New point " + k, pointDraft[k], (v) => {
                  parseNumber(v);
                  setPointDraft((prev) => ({ ...prev, [k]: v }));
                }),
              )}
            </div>
            {button("Add point", () => addPoint(pointDraft.x, pointDraft.y))}
            <button
              disabled={blocked}
              aria-pressed={mode === "point"}
              onClick={() => {
                setMode(mode === "point" ? "select" : "point");
                setSelection(null);
              }}
            >
              Place point on grid
            </button>
            <label className="vg-check">
              <input
                type="checkbox"
                checked={snap}
                onChange={(e) => setSnap(e.target.checked)}
              />
              Snap to fine grid
            </label>
            {field("New horizontal line y", referenceDraft, (v) => {
              parseNumber(v);
              setReferenceDraft(v);
            })}
            {button(
              "Add horizontal line",
              () => {
                const line = { id: uniqueId("line-"), y: referenceDraft };
                change([
                  {
                    op: "set_reference_lines",
                    lines: [...g.referenceLines, line],
                  },
                ]);
                setSelection({ kind: "reference", id: line.id });
              },
              g.referenceLines.length >= 4,
            )}
          </>
        );
      case "point":
        return (
          selectedPoint &&
          selectedSeries && (
            <>
              <div className="vg-fields">
                {(["x", "y"] as const).map((k) =>
                  field(
                    "Point " + k,
                    selectedPoint[k],
                    (v) =>
                      change([
                        {
                          op: "move_point",
                          seriesId: selectedSeries.id,
                          pointId: selectedPoint.id,
                          x: k === "x" ? v : selectedPoint.x,
                          y: k === "y" ? v : selectedPoint.y,
                          linked: linkedPolicy,
                        },
                      ]),
                    "point-" + selectedPoint.id + "-" + k,
                  ),
                )}
              </div>
              {selectedPoint.columnId &&
                option(
                  "When moving this linked point",
                  linkedPolicy,
                  [
                    ["detach", "Keep table as entered"],
                    ["update-table", "Update linked table cell"],
                  ],
                  (v) => setLinkedPolicy(v as "detach" | "update-table"),
                )}
              <label className="vg-check">
                <input
                  type="checkbox"
                  checked={snap}
                  onChange={(e) => setSnap(e.target.checked)}
                />
                Snap to fine grid
              </label>
              {button("Edit point set", () =>
                setSelection({ kind: "series", id: selectedSeries.id }),
              )}
              {button("Remove point", removeSelectedPoint)}
            </>
          )
        );
      case "series":
        return (
          selectedSeries && (
            <>
              {option(
                "Join points",
                selectedSeries.connection,
                [
                  ["none", "Points only"],
                  ["straight-joins", "Straight line joins"],
                ],
                (v) =>
                  change([
                    {
                      op: "set_connection",
                      id: selectedSeries.id,
                      connection: v as "none" | "straight-joins",
                    },
                  ]),
              )}
              {button("Remove point set", () => {
                change([{ op: "remove_series", id: selectedSeries.id }]);
                setSelection(null);
              })}
              <p>
                Straight joins are retained independently of the smooth curve.
              </p>
            </>
          )
        );
      case "curve":
        return (
          selectedCurve && (
            <>
              {field(
                "Drawn curve equation",
                equationText(selectedCurve.equation),
                (v) =>
                  change([
                    {
                      op: "set_curve",
                      curve: { ...selectedCurve, equation: parseEquation(v) },
                    },
                  ]),
                "curve-" + selectedCurve.id,
                true,
              )}
              <div className="vg-fields">
                {(["min", "max"] as const).map((k) =>
                  field(
                    "Curve " + (k === "min" ? "start" : "end") + " x",
                    selectedCurve[k],
                    (v) =>
                      change([
                        {
                          op: "set_curve",
                          curve: { ...selectedCurve, [k]: v },
                        },
                      ]),
                  ),
                )}
              </div>
              {button("Use question equation", () =>
                change([
                  {
                    op: "set_curve",
                    curve: { ...selectedCurve, equation: d.equation },
                  },
                ]),
              )}
              {button("Remove curve", () => {
                change([{ op: "set_curve", curve: null }]);
                setSelection(null);
              })}
              <p>
                This drawn curve may deliberately differ from the question
                equation.
              </p>
            </>
          )
        );
      case "reference":
        return (
          selectedLine && (
            <>
              {field("Horizontal line y", selectedLine.y, (v) =>
                change([
                  {
                    op: "set_reference_lines",
                    lines: g.referenceLines.map((l) =>
                      l.id === selectedLine.id ? { ...l, y: v } : l,
                    ),
                  },
                ]),
              )}
              {button("Remove horizontal line", () => {
                change([
                  {
                    op: "set_reference_lines",
                    lines: g.referenceLines.filter(
                      (l) => l.id !== selectedLine.id,
                    ),
                  },
                ]);
                setSelection(null);
              })}
            </>
          )
        );
      case "objects":
        return (
          <>
            {option(
              "Select an object",
              "",
              [
                ["", "Choose…"],
                ...g.series.flatMap((s, i) => [
                  ["series:" + s.id, seriesName(i)] as [string, string],
                  ...s.points.map(
                    (p) =>
                      [
                        "point:" + s.id + ":" + p.id,
                        "Point (" + p.x + ", " + p.y + ") — " + seriesName(i),
                      ] as [string, string],
                  ),
                ]),
                ...g.curves.map(
                  (c) =>
                    ["curve:" + c.id, "Curve: " + equationText(c.equation)] as [
                      string,
                      string,
                    ],
                ),
                ...g.referenceLines.map(
                  (l) =>
                    ["reference:" + l.id, "Horizontal line y = " + l.y] as [
                      string,
                      string,
                    ],
                ),
              ],
              (v) => {
                const [kind, id, pointId] = v.split(":");
                if (kind === "point")
                  setSelection({ kind, seriesId: id, pointId });
                else if (
                  kind === "series" ||
                  kind === "curve" ||
                  kind === "reference"
                )
                  setSelection({ kind, id });
              },
            )}
            <p>Includes hidden, overlapping and off-grid objects.</p>
          </>
        );
    }
  }
  const contextTitle =
    selection?.kind === "cell"
      ? "Table cell"
      : selection?.kind === "bound"
        ? "Axis endpoint"
        : selection?.kind === "axis"
          ? selection.axis + " axis scale"
          : selection?.kind === "series"
            ? seriesName(g.series.findIndex((s) => s.id === selection.id))
            : selection?.kind === "reference"
              ? "Horizontal line"
              : selection
                ? selection.kind[0].toUpperCase() + selection.kind.slice(1)
                : "";
  const zero = pointPosition({ id: "origin", x: "0", y: "0" });
  const axisX = Math.max(
    m.plot.left,
    Math.min(zero.x, m.plot.left + m.plot.width),
  );
  const axisY = Math.max(
    m.plot.top,
    Math.min(zero.y, m.plot.top + m.plot.height),
  );
  const localSelection =
    selection &&
    ["equation", "axis", "bound", "cell", "point"].includes(selection.kind);

  const titleNote = useTitleNote({ active, about: aboutOf(envelope), disabled: blocked, onSave: (about) => commit(withAbout(envelope, about), TITLE_NOTE_STEP) });
  return (
    <div className="app-shell booklet-editor vg-editor">
      <main
        className="main-content"
        id={active ? "main-content" : undefined}
        tabIndex={-1}
      >
        <PageHeading
          title="Plotting quadratics"
          description="Make tables of values and plot quadratic graphs on exam-style axes."
        >
          <ResourceSaveStatus
            text={saveState}
          />
        </PageHeading>
        <section className="workspace">
          <Panel className="editor-card">
            <EditorToolbar
              examples={
                <ExampleGallery
                  examples={quadraticGallery}
                  active={active}
                  disabled={blocked || !!pending}
                  onUse={(resource, title) => {
                    // Loads at once; the toolbar's notice offers Undo (USE-55).
                    commit(resource, exampleStep(title));
                    setSelection(null);
                  }}
                  onWorked={(resource) => commit(resource, "use worked version")}
                />
              }
              canUndo={!blocked && !!history.past.length}
              undoLabel={undoStepName(history)}
              resetStep={history.resetStep}
              stepNote={undoNote.stepNote}
              answers={<AnswerCopyToggle checked={showAnswers} disabled={blocked || !answerCopy} onChange={setShowAnswers} />}
              active={active}
              redoLabel={redoStepName(history)}
              canRedo={!blocked && !!history.future.length}
              onUndo={undo}
              onRedo={redo}
              onReset={() => {
                commit(freshValueGraph(), stepName("Reset this resource?"));
                setSelection(null);
              }}
              resetDisabled={blocked}
              exportDisabled={blocked || !!renderError}
              menuDisabled={blocked}
              busy={busy}
              onCopyClipboard={() =>
                void exportAction(
                  () => copyPngToClipboard(() => printPng(onScreen)),
                  "Image copied. Paste with Ctrl+V.",
                )
              }
              onCopy={() =>
                void exportAction(
                  () => copyForWord(onScreen),
                  "Copied for Word at " +
                    formatResourceSize(m.widthCm, m.heightCm) +
                    ". Paste with Ctrl+V.",
                )
              }
              menuId="quadratics-downloads"
              menuOpen={exportOpen}
              onMenuChange={setExportOpen}
            />
            <EditorDownloadMenu
              wordHelp
              id="quadratics-downloads"
              open={exportOpen}
              active={active}
              onClose={() => setExportOpen(false)}
              onBusyChange={setBusy}
              onMessage={setMessage}
              actions={diagramFileMenu({
                about: titleNote.item,
                svg: {
                  action: () => download(envelope, "svg"),
                  disabled: blocked || !!renderError,
                  success: "SVG download started.",
                },
                png: {
                  action: () => download(envelope, "png"),
                  disabled: blocked || !!renderError,
                  success: "PNG download started.",
                },
                pdf: {
                  action: () => download(envelope, "pdf"),
                  disabled: blocked || !!renderError,
                  success: "PDF download started.",
                },
                // The answers copy is the worked version (ALG-03), made for the download only: the saved table is unchanged.
                answers: {
                  note: "Each pupil-space y value worked out from the equation, with the table plotted and the curve drawn. Your table is not changed.",
                  svg: { action: () => download(answerCopy ?? envelope, "svg", true), disabled: blocked || !!renderError, success: "Answers SVG download started." },
                  png: { action: () => download(answerCopy ?? envelope, "png", true), disabled: blocked || !!renderError, success: "Answers PNG download started." },
                  pdf: { action: () => download(answerCopy ?? envelope, "pdf", true), disabled: blocked || !!renderError, success: "Answers PDF download started." },
                },
                both: { action: () => downloadBoth(envelope), disabled: blocked || !!renderError, success: "Pupil and answers download started." },
                save: {
                  action: () => download(envelope, "json"),
                  disabled: blocked,
                  success: "Editable file download started.",
                },
                open: {
                  action: () => file.current?.click(),
                  disabled: blocked,
                  success: "",
                },
                link: {
                  action: () =>
                    navigator.clipboard.writeText(
                      pathLink(editorLink(envelope, location.href)),
                    ),
                  disabled: blocked,
                  success: "Editable link copied.",
                },
              })}
            />
            {titleNote.dialog}
            <input
              type="file"
              accept=".json,application/json"
              ref={file}
              hidden
              onChange={async (e) => {
                const chosen = e.target.files?.[0];
                e.target.value = "";
                if (!chosen) return;
                try {
                  const incoming = parseFile(await chosen.text());
                  renderSvg(incoming);
                  // Opening a file asks first, as in every other editor (consistency.spec "real files").
                  if (blocked) return;
                  setPending({
                    title: "Open this resource?",
                    description: "Your current valid resource is retained until you confirm. Opening is undoable.",
                    action: () => {
                      commit(incoming);
                      setSelection(null);
                    },
                  });
                } catch (error) {
                  setMessage(errorText(error));
                }
              }}
            />
            {recoverRaw !== null && (
              <div className="vg-recovery" role="alert">
                <p>
                  Preserved recovery data must be downloaded before starting
                  afresh.
                </p>
                <button
                  onClick={() => {
                    downloadBlob(
                      new Blob([recoverRaw], { type: "application/json" }),
                      downloadName("value-table-graph", "json", { recovery: true }),
                    );
                    setMessage(
                      "Recovery download prepared. You can now start afresh.",
                    );
                  }}
                >
                  Download recovery data
                </button>
                <button
                  onClick={() => {
                    if (
                      message !==
                      "Recovery download prepared. You can now start afresh."
                    )
                      return;
                    let unchanged = true;
                    try {
                      unchanged = keepStored(recoverRaw);
                    } catch {
                      // Storage is unavailable: nothing on the device can be overwritten.
                    }
                    if (!unchanged) {
                      setRecoverRaw(localStorage.getItem(storageKey) ?? "");
                      setMessage("Saved data changed again. Download this latest copy first.");
                      return;
                    }
                    setRecoverRaw(null);
                    commit(freshValueGraph());
                  }}
                >
                  Start afresh after downloading
                </button>
              </div>
            )}
            {!!renderError && <p role="alert">{renderError}</p>}

            <StartFromStrip
              tool="value-table-graph"
              examples={quadraticGallery}
              ids={START_FROM}
              current={startedFrom.id && canonical(startedFrom.envelope) === canonical(envelope) ? startedFrom.id : null}
              disabled={blocked}
              onUse={(resource, title, id) => {
                setSelection(null);
                commit(resource, exampleStep(title));
                setStartedFrom({ id, envelope: resource });
              }}
            />
            <div className="vg-scroll editor-stage" ref={fitted.ref}>
              <div
                className={`vg-editor-frame${compact ? " is-compact" : ""}`}
                style={{
                  width:
                    m.width * pxPerMm +
                    (compact ? 144 : paperLeft + (m.withTable ? 228 : 160)),
                  height:
                    m.height * pxPerMm +
                    paperTop +
                    (compact && m.withTable ? 160 : 64),
                }}
              >
                <div
                  className="vg-paper"
                  ref={drawing}
                  // A press on the drawing chooses another thing for the box, so it does not close it.
                  data-options-anchor
                  style={{
                    width: m.width * pxPerMm,
                    height: m.height * pxPerMm,
                    left: paperLeft,
                    top: paperTop,
                  }}
                  onClick={(e) => {
                    if (!(e.target instanceof Element) || blocked) return;
                    const curveTarget = e.target.closest("[data-curve]");
                    const seriesTarget = e.target.closest(
                      "polyline[data-series]",
                    );
                    if (curveTarget)
                      choose(
                        {
                          kind: "curve",
                          id: curveTarget.getAttribute("data-curve")!,
                        },
                        drawing.current!,
                      );
                    else if (seriesTarget)
                      choose(
                        {
                          kind: "series",
                          id: seriesTarget.getAttribute("data-series")!,
                        },
                        drawing.current!,
                      );
                  }}
                  onPointerDown={(e) => {
                    if (
                      mode !== "point" ||
                      blocked ||
                      !m.withGraph ||
                      (e.target instanceof Element &&
                        e.target.closest("input,button"))
                    )
                      return;
                    const p = pointerPosition(e),
                      x = number(p.x),
                      y = number(p.y);
                    if (
                      x < number(g.bounds.xMin) ||
                      x > number(g.bounds.xMax) ||
                      y < number(g.bounds.yMin) ||
                      y > number(g.bounds.yMax)
                    )
                      return;
                    act(() => addPoint(p.x, p.y));
                    setMode("select");
                    setAnchor(drawing.current);
                  }}
                >
                  <div
                    className="vg-art"
                    dangerouslySetInnerHTML={{ __html: svg }}
                  />
                  <button
                    className={
                      "vg-equation-target " +
                      (!d.presentation.showEquation ? "vg-placeholder" : "")
                    }
                    aria-label="Edit equation"
                    title="Click to edit equation"
                    disabled={blocked}
                    style={{
                      left: d.presentation.showEquation
                        ? 0
                        : m.width * pxPerMm + 24,
                      top: d.presentation.showEquation ? 0 : -38,
                      width: d.presentation.showEquation
                        ? m.width * pxPerMm
                        : 120,
                      height: d.presentation.showEquation ? 9 * pxPerMm : 32,
                    }}
                    onClick={focusEquationField}
                  >
                    {!d.presentation.showEquation
                      ? "Add equation heading"
                      : null}
                  </button>
                  {m.withTable &&
                    d.columns.map((c, i) =>
                      (["x", "y"] as const).map((row) => {
                        const w = m.table.width / (d.columns.length + 1);
                        return (
                          <div
                            className="vg-cell-target"
                            key={c.id + "-" + row}
                            style={{
                              left: (m.table.left + (i + 1) * w) * pxPerMm,
                              top:
                                (m.table.top +
                                  (row === "y" ? m.table.rowHeight : 0)) *
                                pxPerMm,
                              width: w * pxPerMm,
                              height: m.table.rowHeight * pxPerMm,
                            }}
                          >
                            <button
                              disabled={blocked || mode !== "select"}
                              aria-label={
                                "Edit " + row + " for column " + (i + 1)
                              }
                              title={row === "y" ? (c.y.kind === "value" ? TARGET_TIP : TARGET_TIP_SPACE) : undefined}
                              onDoubleClick={() => row === "y" && toggleCell(c.id)}
                              onClick={(e) =>
                                choose(
                                  { kind: "cell", id: c.id, row },
                                  e.currentTarget,
                                )
                              }
                            />
                          </div>
                        );
                      }),
                    )}
                  {m.withGraph &&
                    d.presentation.showMarkers &&
                    g.series.flatMap((s) =>
                      s.points.map((p) => {
                        const pos = pointPosition(p);
                        if (
                          pos.x < m.plot.left ||
                          pos.x > m.plot.left + m.plot.width ||
                          pos.y < m.plot.top ||
                          pos.y > m.plot.top + m.plot.height
                        )
                          return null;
                        return (
                          <button
                            key={`${s.id}-${p.id}`}
                            className={`vg-point-target ${selectedPoint?.id === p.id && selectedSeries?.id === s.id ? "vg-point-selected" : ""}`}
                            style={{
                              left: pos.x * pxPerMm - 12,
                              top: pos.y * pxPerMm - 12,
                            }}
                            disabled={blocked}
                            aria-label={`Select point (${p.x}, ${p.y})`}
                            onPointerDown={(e) => {
                              setAnchor(e.currentTarget);
                              startDrag(e, s.id, p.id);
                            }}
                            onPointerMove={(e) => {
                              if (!drag || drag.op.op !== "move_point") return;
                              const value = pointerPosition(e);
                              setDrag({
                                ...drag,
                                op: { ...drag.op, ...value },
                              });
                            }}
                            onPointerUp={(e) => {
                              if (!drag) return;
                              e.currentTarget.releasePointerCapture(
                                e.pointerId,
                              );
                              try {
                                const next = apply(drag.initial, [drag.op]);
                                if (canonical(next) !== canonical(drag.initial))
                                  commit(next);
                              } catch (error) {
                                setMessage(errorText(error));
                              }
                              setDrag(null);
                            }}
                            onPointerCancel={() => setDrag(null)}
                            onClick={(e) => {
                              setAnchor(e.currentTarget);
                              setSelection({
                                kind: "point",
                                seriesId: s.id,
                                pointId: p.id,
                              });
                            }}
                          />
                        );
                      }),
                    )}
                  {m.withGraph && (
                    <>
                      <button
                        className="vg-axis-name"
                        aria-label="Edit x axis scale"
                        title="Click x to edit its scale"
                        disabled={blocked}
                        style={{
                          left:
                            (m.plot.left +
                              m.plot.width +
                              (g.positiveEndArrows ? 5 : 0) +
                              1.5) *
                              pxPerMm -
                            12,
                          top: axisY * pxPerMm - 8,
                        }}
                        onClick={(e) =>
                          choose({ kind: "axis", axis: "x" }, e.currentTarget)
                        }
                      >
                        x scale
                      </button>
                      <button
                        className="vg-axis-name"
                        aria-label="Edit y axis scale"
                        title="Click y to edit its scale"
                        disabled={blocked}
                        style={{
                          left: (axisX - 3) * pxPerMm - 12,
                          top:
                            (m.plot.top - (g.positiveEndArrows ? 5 : 0) - 1) *
                              pxPerMm -
                            18,
                        }}
                        onClick={(e) =>
                          choose({ kind: "axis", axis: "y" }, e.currentTarget)
                        }
                      >
                        y scale
                      </button>
                      {g.referenceLines.map((line) => {
                        const pos = pointPosition({
                          id: line.id,
                          x: g.bounds.xMin,
                          y: line.y,
                        });
                        return d.presentation.showReferenceLines &&
                          pos.y >= m.plot.top &&
                          pos.y <= m.plot.top + m.plot.height ? (
                          <button
                            key={line.id}
                            className="vg-reference-target"
                            aria-label={"Edit horizontal line y = " + line.y}
                            style={{
                              left: m.plot.left * pxPerMm,
                              top: pos.y * pxPerMm - 6,
                              width: m.plot.width * pxPerMm,
                            }}
                            onClick={(e) =>
                              choose(
                                { kind: "reference", id: line.id },
                                e.currentTarget,
                              )
                            }
                          />
                        ) : null;
                      })}
                    </>
                  )}
                </div>
                {m.withTable && (
                  <div
                    className="vg-table-tools"
                    style={{
                      left: compact
                        ? paperLeft
                        : paperLeft + m.width * pxPerMm + 128,
                      top: compact
                        ? paperTop + m.height * pxPerMm + 76
                        : paperTop + m.table.top * pxPerMm,
                    }}
                  >
                    <div className="vg-actions">
                      <strong><em>x</em> values</strong>
                      <StructureStepper
                        name="x values"
                        caption=""
                        add={{
                          label: "Add column",
                          disabled: blocked || d.columns.length >= 13,
                          onClick: () => act(appendColumn),
                        }}
                        remove={{
                          label: selectedColumn
                            ? "Remove selected column"
                            : "Remove last column",
                          title: "Remove column",
                          disabled: blocked || d.columns.length <= 2,
                          onClick: () =>
                            act(() => {
                              change([
                                {
                                  op: "remove_column",
                                  columnId:
                                    selectedColumn?.id ??
                                    d.columns[d.columns.length - 1].id,
                                },
                              ]);
                              setSelection(null);
                            }),
                        }}
                      />
                    </div>
                  </div>
                )}
                {m.withGraph && (
                  <>
                    {(["xMin", "xMax", "yMin", "yMax"] as const).map((key) => {
                      const side =
                          key === "xMin"
                            ? "x left"
                            : key === "xMax"
                              ? "x right"
                              : key === "yMin"
                                ? "y bottom"
                                : "y top",
                        dir = key.endsWith("Min") ? -1 : 1;
                      const vertical = key.startsWith("y");
                      const left = vertical
                        ? paperLeft + axisX * pxPerMm
                        : key === "xMin"
                          ? paperLeft - 16
                          : paperLeft + m.width * pxPerMm + 16;
                      const top = vertical
                        ? key === "yMax"
                          ? paperTop - 16
                          : paperTop + m.height * pxPerMm + 16
                        : paperTop + axisY * pxPerMm;
                      const transform = vertical
                        ? key === "yMax"
                          ? "translate(-50%, -100%)"
                          : "translateX(-50%)"
                        : key === "xMin"
                          ? "translate(-100%, -50%)"
                          : "translateY(-50%)";
                      return (
                        <div
                          key={key}
                          className="vg-axis-end"
                          data-axis={vertical ? "y" : "x"}
                          style={{ left, top, transform }}
                          aria-label={side + " endpoint"}
                        >
                          <button
                            aria-label={"Extend " + side + " range"}
                            title="Add one centimetre"
                            disabled={blocked}
                            onClick={() => stepBound(key, dir)}
                          >
                            +
                          </button>
                          <button
                            aria-label={"Shorten " + side + " range"}
                            title="Remove one centimetre"
                            disabled={blocked || number(g.bounds[key]) === 0}
                            onClick={() => stepBound(key, dir === 1 ? -1 : 1)}
                          >
                            −
                          </button>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            </div>
            <EditorFoot
              zoom={zoom}
              onZoom={setZoom}
              scale={fitted.scale}
              size={<CopyStatus teacher={showAnswers && !!answerCopy} count={{ spaces: ySpaces.length, answered: answerCopy ? ySpaces.length : 0 }} noAnswerModel="the equation gives no answers here" width={m.widthCm} height={m.heightCm} />}
              status={message}
              hint={
                <EditorHint tool="value-table-graph">
                  Click the equation, table or graph to edit it. Blank cells stay
                  blank until you choose to calculate.
                </EditorHint>
              }
            />
            <p className="vg-size">
              Axis numbers: 12 pt. Preview zoom does not change print size.
            </p>
            {warnings(envelope).map((w) => (
              <p className="vg-warning" key={w}>
                {w}
              </p>
            ))}
            {selection && localSelection && (
              <OptionsBox
                anchor={anchor}
                anchorKey={JSON.stringify(selection)}
                bounds={document.querySelector<HTMLElement>(".editor-card")}
                placeBy={drawing.current}
                hidden={!active || !!pending}
                title={contextTitle}
                onClose={close}
              >
                <div
                  key={JSON.stringify(selection)}
                  className="vg-context-content"
                >
                  {contextContent()}
                </div>
              </OptionsBox>
            )}
          </Panel>
          <aside
            className="inspector-stack md-kit md-kit--one"
            aria-label="Table and graph settings"
          >
            <ReturnToDiagram />
            {/* One column (the usability pilot): what pupils see, then the editor for a tool's settings (a value on the
                drawing opens its box beside the drawing), then the tools. */}
            <div className="md-kit-cards">
            <div>
            {m.withTable && (
              <FoldCard tool="value-graph" title="What pupils see" icon={Eye} defaultOpen summary={ySpaces.length ? `${ySpaces.length} pupil ${ySpaces.length === 1 ? "space" : "spaces"}` : "Every y value shows"} help="Each y value prints, or leaves a pupil space. Click a value on the table for its own choice.">
                <VisibilitySwitch
                  name="y values"
                  caption="y values"
                  choices={["show", "hidden"]}
                  disabled={blocked}
                  help={{ hidden: "Pupils see empty cells or answer lines. Use worked version for a copy with the values." }}
                  value={commonVisibility(d.columns.map(ySees)) ?? "show"}
                  onChange={(v) => setYSees(d.columns.map((c) => c.id), v, "y values")}
                />
                <PupilSpaceHint count={ySpaces.length} disabled={blocked || !ySpaces.some((id) => keptY.current.has(id))} onClear={() => setYSees(ySpaces, "show", "pupil spaces")}>
                  Double-click a y value on the table for a pupil space.
                </PupilSpaceHint>
              </FoldCard>
            )}
            {/* The first things a teacher sets, typed straight in (campaign changes 2, 3 and 5). */}
            <FoldCard tool="value-graph" title="Equation and table" icon={Table2} defaultOpen summary={`${equationText(d.equation)} · x from ${shownRange.start} to ${shownRange.end}`}>
              <div className="vg-first">
                {field(
                  "Equation",
                  equationText(d.equation),
                  (value) => changeTable([{ op: "set_equation", equation: parseEquation(value) }]),
                  "card-equation",
                )}
                <div className="vg-fields vg-fields--three">{rangeFields("card-range-")}</div>
                <p className="vg-first-hint">For example y = 2x + 1, y = x² − 3, y = 6/x. The grid follows the table.</p>
                {fittedNote && (
                  <p className="vg-chip" role="status">
                    Grid fitted to the table.{" "}
                    <button type="button" onClick={() => { setFittedNote(false); undo(); }}>Undo</button>{" "}
                    <button type="button" aria-label="Dismiss" onClick={() => setFittedNote(false)}>×</button>
                  </p>
                )}
                {!fittedNote && graphTooSmall(d) && (
                  <p className="vg-chip vg-chip--amber" role="status">
                    The curve leaves the grid over this table.{" "}
                    <button type="button" disabled={blocked} onClick={() => act(() => { const f = fitGraph(d); if (f) change([{ op: "set_graph", settings: f }]); })}>Fit grid to the table</button>
                  </p>
                )}
                {disagreeing.length > 0 && (
                  <p className="vg-chip vg-chip--amber" role="status">
                    {disagreeing.length === 1 ? "1 given y value doesn't" : `${disagreeing.length} given y values don't`} match {equationText(d.equation)} (x = {disagreeing.map((c) => c.x).join(", ")}).{" "}
                    <button
                      type="button"
                      disabled={blocked}
                      onClick={() => act(() => change(disagreeing.map((c) => ({ op: "set_cell" as const, columnId: c.id, y: { kind: "blank" as const } }))))}
                    >
                      Clear {disagreeing.length === 1 ? "it" : "them"}
                    </button>
                  </p>
                )}
              </div>
            </FoldCard>
            {selection && !localSelection ? (
              <InspectorEditor
                title={contextTitle}
                active={active && !pending}
                blocked={blocked}
                onClose={close}
              >
                <div key={JSON.stringify(selection)} className="vg-context-body">
                  {contextContent()}
                </div>
              </InspectorEditor>
            ) : (
              <section className="panel-card vg-selected-empty" aria-label="Selected item">
                <p className="inspector-hint">
                  Click a value or object to edit it, or choose a tool.
                </p>
              </section>
            )}
            </div>
            <div>
            <section className="panel-card vg-workflow">
              <h2>Table and graph</h2>
              <div className="specialist-actions">
                <button
                  disabled={blocked}
                  onClick={(e) => choose({ kind: "table" }, e.currentTarget)}
                >
                  Table settings
                </button>
              </div>
              <div
                className="vg-workflow-primary"
                role="group"
                aria-label="Complete and plot"
              >
                <button
                  disabled={blocked}
                  onClick={() =>
                    act(() => {
                      const blanks = d.columns
                        .filter((c) => c.y.kind !== "value")
                        .map((c) => c.id);
                      if (!blanks.length) {
                        setMessage("There are no blank cells to fill.");
                        return;
                      }
                      change([
                        {
                          op: "calculate_cells",
                          columnIds: blanks,
                          overwrite: false,
                        },
                      ]);
                    })
                  }
                >
                  Fill blank values
                </button>
                <button
                  disabled={blocked}
                  onClick={(e) => choose({ kind: "plot" }, e.currentTarget)}
                >
                  Plot table values
                </button>
                <button
                  disabled={blocked}
                  onClick={(e) => {
                    if (!g.curves.length) curve();
                    choose(
                      {
                        kind: "curve",
                        id: g.curves[0]?.id ?? "quadratic",
                      },
                      e.currentTarget,
                    );
                  }}
                >
                  Draw curve
                </button>
              </div>
            </section>
            <FoldCard tool="value-graph" title="More options" icon={SlidersHorizontal} summary="Points, segments, graph options, objects, layout">
              <div className="vg-secondary-tools">
                <div className="specialist-actions">
                  <button
                    disabled={blocked}
                    onClick={(e) => choose({ kind: "add" }, e.currentTarget)}
                  >
                    Add point or segment
                  </button>
                  <button
                    disabled={blocked}
                    onClick={(e) => choose({ kind: "graph" }, e.currentTarget)}
                  >
                    Graph options
                  </button>
                  <button
                    disabled={blocked}
                    onClick={(e) =>
                      choose({ kind: "objects" }, e.currentTarget)
                    }
                  >
                    Select object
                  </button>
                  <button
                    disabled={blocked}
                    onClick={(e) => choose({ kind: "layout" }, e.currentTarget)}
                  >
                    Layout
                  </button>
                </div>
              </div>
            </FoldCard>
            <section className="panel-card vg-workflow vg-workflow--placing" hidden={mode !== "point"}>
              {mode === "point" && (
                <div className="vg-placing">
                  <p>Click the grid to place a point.</p>
                  <button onClick={() => setMode("select")}>
                    Cancel placement
                  </button>
                </div>
              )}
            </section>
            </div>
            </div>
          </aside>
        </section>
        {active && pending && (
          <RatioDialog
            title={pending.title}
            onCancel={() => setPending(null)}
            onConfirm={() => {
              try {
                pending.action();
                setPending(null);
              } catch (e) {
                setMessage(errorText(e));
                setPending(null);
              }
            }}
            confirmLabel="Continue"
            disabled={blocked}
          >
            <p>{pending.description}</p>
          </RatioDialog>
        )}
      </main>
    </div>
  );
}
