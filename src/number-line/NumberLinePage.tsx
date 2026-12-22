import { housePreference } from "../site/houseStyle";
import { LINE_WEIGHTS, LINE_WEIGHT_NAMES, type LineWeight } from "../../packages/envelope-core/src/house-style";
import { useTitleNote } from "../site/TitleNote";
import { useWorkedNotes } from "../site/WorkedNotes";
import { WORKED_STEP, withWorkedNotes } from "../site/workedNotesData";
import { answerSize } from "../export/worked";
import { workedOf } from "../../packages/envelope-core/src/worked";
import { TITLE_NOTE_STEP, withAbout } from "../site/titleNoteData";
import { aboutOf } from "../../packages/envelope-core/src/about";
import { pathLink, readPage } from "../site/routes";
import { useResourceFit } from "../site/useResourceFit";
import { NotationPanel } from "./NotationPanel";
import { notationSummary } from "./notation";
import { OptionsBox } from "../site/OptionsBox";
import { VisibilitySwitch } from "../site/VisibilitySwitch";
import { PupilSpaceHint } from "../site/LabelTargets";
import { FoldCard } from "../site/CardHelp";
import { Eye, SlidersHorizontal } from "lucide-react";
import { StartFromStrip } from "../examples/StartFromStrip";
import { TARGET_TIP, TARGET_TIP_SPACE, commonVisibility, togglePupilSpace, visibilityStep, type Visibility } from "../editor-kit/visibility";
import { ExampleGallery, ReturnToDiagram } from "../examples/ExampleGallery";
import { numberLineGallery } from "../examples/galleryCatalogue";
import { copyStorageKey } from "../site/copyDocument";
import { EditorFoot } from "../site/EditorFoot";
import { EditorHint } from "../site/EditorHint";
import { ResourceSaveStatus } from "../site/ResourceSaveStatus";
import {
  EditorDownloadMenu,
  type MenuKind,
} from "../site/EditorDownloadMenu";
import { diagramFileMenu } from "../site/fileMenu";
import { CopyStatus } from "../site/CopyStatus";
import { AnswerCopyToggle } from "../site/AnswerPreviewToggle";
import { answersCopyNote, pupilSpaceGhost } from "../site/pupilSpaces";
import { formatResourceSize } from "../site/resourceSizeFormat";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useLiveField } from "../editor-kit/liveField";
import {
  create,
  validate,
  parseFile,
  canonical,
  decode,
  editorLink,
  apply,
  add,
  ticks,
  metrics,
  position,
  renderSvg,
  warnings,
  labelKey,
  valueOf,
  secondaryTicks,
  secondaryText,
  labelled,
  MARKER_LABEL,
  MARKER_LABEL_HELP,
  MAX_MARKERS,
  MAX_JUMPS,
  JUMP_LABEL,
  JUMP_LABEL_HELP,
  MAX_WORDS,
  WORD_TEXT,
  type Envelope,
  type Operation,
  type Secondary,
  type LineDocument,
  revealedAnswers,
} from "../../packages/number-line-core/src";
import { EditorToolbar } from "../site/EditorToolbar";
import { PageHeading, Panel } from "../site/PageHeading";
import { RatioDialog as ResourceDialog } from "../ratio-table/RatioDialog";
import { copyPngToClipboard, downloadBlob } from "../export/clipboard";
import { copyWord, downloadBoth, downloadImage, printPng } from "./export";
import "./number-line.css";
import "./number-line-quick.css";
import "../site/settings-kit.css";
import { nearestTick, TAP_REACH } from "./hitTest";
import { handleUndoKeys, objectKeyCommand, openDraft, useDocumentHistory, useUndoNote, useDraftAutosave, redoLabel as redoStepName, undoLabel as undoStepName, stepName, exampleStep, operationLabel } from "../editor-kit";
import { downloadName } from "../export/filenames";
const STORAGE = copyStorageKey("maths-booklet-tools:number-line:v1");
/** A new number line starts from the house style's lines (U111); its text is always 11 pt. */
function fresh() {
  const e = create();
  if (housePreference().lines === "bold") e.document.lines = "bold";
  return e;
}
/** The plain example a first visit opens on, and the Start from strip's pictures (campaign change 3). */
const FIRST_EXAMPLE = "number-line-plain-interval";
const START_FROM = [FIRST_EXAMPLE, "number-line-plain-inequality", "number-line-plain-zero-to-ten", "number-line-plain-negative-ten-to-ten", "number-line-plain-quarters", "number-line-plain-error-interval"];
function initial() {
  let example: string | null = null;
  // Nothing saved on this device: open on a finished plain example rather than a blank line.
  const first = () => {
    const plain = numberLineGallery.find((e) => e.id === FIRST_EXAMPLE);
    if (!plain) return fresh();
    example = FIRST_EXAMPLE;
    return plain.make(false);
  };
  const start = openDraft({ key: STORAGE, parse: parseFile, fresh: first, recoveryMessage: "The saved number line needs recovery. Download its original data before starting afresh." });
  return { envelope: start.document, recovery: start.recovery, error: start.message, example };
}
type Selection =
  | "axis-min"
  | "axis-max"
  | "variable"
  | "lower"
  | "upper"
  | "value"
  | `tick:${string}`
  | `point:${string}`
  | `connection:${string}`
  | "segment"
  | null;
type ScaleKey = "minimum" | "maximum" | "step";
function Field({
  label,
  value,
  onApply,
  pending,
  type = "text",
  onDraft,
  resetKey,
  quiet = false,
}: {
  label: string;
  value: string | number;
  onApply: (v: string) => void;
  pending: (label: string, value: boolean) => void;
  type?: string;
  /** Reports the field's unapplied text (null once it matches the saved value again). */
  onDraft?: (draft: string | null) => void;
  /** Changing it clears the draft, as a new saved value does: a group of fields applied together. */
  resetKey?: number;
  /** Hide the field's own message while a note for the whole group explains it (the scale offer). */
  quiet?: boolean;
}) {
  const field = useLiveField({ id: useId(), value: String(value), apply: onApply, resetKey });
  // Only text that cannot be drawn is reported: a field never locks the page (campaign change 2).
  const invalid = field.invalid,
    draftText = field.invalid ? (field.draft?.text ?? null) : null;
  const report = useRef({ pending, onDraft });
  report.current = { pending, onDraft };
  useEffect(() => {
    report.current.pending(label, invalid);
    report.current.onDraft?.(draftText);
  }, [label, invalid, draftText]);
  useEffect(() => () => report.current.pending(label, false), [label]);
  return (
    <label className="nl-field">
      {label}
      <input aria-label={label} type={type} data-pending={invalid} {...field.inputProps} {...(quiet && field.message ? { "aria-describedby": "nl-scale-offer" } : {})} />
      {field.message && !quiet && (
        <span id={field.errorId} className="nl-error" role="alert">
          {field.message} <small className="nl-error-keep">The line keeps its last good value; Escape puts it back.</small>
        </span>
      )}
    </label>
  );
}
/** The next hop: from the last jump's end (or the first tick) to the next tick along, or null at the end of the line. */
function nextJump(d: LineDocument): { from: string; to: string } | null {
  const values = ticks(d);
  const from = d.jumps?.at(-1)?.to ?? values[0];
  const at = values.findIndex((v) => labelKey(v) === labelKey(from));
  if (at < 0 || at + 1 >= values.length) return null;
  return { from, to: values[at + 1] };
}

export default function NumberLinePage({
  active = true,
}: {
  active?: boolean;
}) {
  const [startup] = useState(initial);
  const [startedFrom, setStartedFrom] = useState(() => ({ id: startup.example as string | null, envelope: startup.envelope }));
  const documentHistory = useDocumentHistory<Envelope>(startup.envelope, { equals: (a, b) => canonical(a) === canonical(b) }),
    history = documentHistory.history;
  const undoNote = useUndoNote(history);
  const [message, setMessage] = useState(startup.error),
    [recovery, setRecovery] = useState<string | null>(startup.recovery),
    [recoverySaved, setRecoverySaved] = useState(false);
  const [selection, setSelection] = useState<Selection>(null),
    [mode, setMode] = useState<
      "select" | "interval" | "left" | "right" | "point"
    >("select"),
    [first, setFirst] = useState<string | null>(null),
    [pending, setPending] = useState<{
      title: string;
      envelope: Envelope;
    } | null>(null),
    [menu, setMenu] = useState<MenuKind | false>(false),
    [showAnswers, setShowAnswers] = useState(false),
    [busy, setBusy] = useState(false),
    [zoom, setZoom] = useState(0),
    [dirty, setDirty] = useState<Set<string>>(new Set()),
    [dragValue, setDragValue] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null),
    white = useRef<HTMLDivElement>(null),
    current = useRef(history.present);
  const [rayDirection, setRayDirection] = useState<"left" | "right">("right");
  const pointer = useRef<{
    key: string;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef<string | null>(null);
  const scaleDrafts = useRef<Partial<Record<ScaleKey, string>>>({}),
    [scaleVersion, setScaleVersion] = useState(0);
  // A new scale that works once the drawing comes off the line (NUM-02): offered beside the Scale fields.
  const [offLine, setOffLine] = useState<{ axis: Partial<Record<ScaleKey, string>>; drawing: string } | null>(null);
  current.current = history.present;
  // Mirrors the pending fields at once: a field's blur and the box's close come in the same press.
  const dirtyNow = useRef(new Set<string>()),
    boxAnchor = useRef<HTMLElement | null>(null),
    byPointer = useRef(true);
  const inputPending = useCallback(
    (label: string, value: boolean) => {
      if (value) dirtyNow.current.add(label);
      else dirtyNow.current.delete(label);
      setDirty((old) => {
        const n = new Set(old);
        if (value) n.add(label);
        else n.delete(label);
        return old.has(label) === value ? old : n;
      });
    },
    [],
  );
  const d = history.present.document,
    m = metrics(d),
    // Fields apply as typed (campaign change 2): an unfinished field never locks the page.
    blocked = busy || !!recovery;
  const fitted = useResourceFit(
    (m.width * 96) / 25.4,
    (m.height * 96) / 25.4,
    zoom,
    144,
    32,
  );
  const unit = (96 / 25.4) * fitted.scale;
  /** Where each tick's button sits on screen; the touch hit test (U43) uses the same positions. */
  const tickHits = ticks(d).map((v) => ({ v, x: position(d, v) * unit })),
    tickHitTop = (m.axisY + 5) * unit;
  function commit(e: Envelope, label?: string) {
    if (recovery)
      throw Error("Download recovery data and choose a fresh start first.");
    const v = validate(e);
    documentHistory.commit(v, label);
    setMessage("");
  }
  function change(ops: Operation[]) {
    const document = current.current.document;
    // Keep unrelated settings explicit: partial-schema defaults must not reset saved blanks or labels.
    commit(
      apply(
        current.current,
        ops.map((op) =>
          op.op === "set_axis"
            ? { ...op, axis: { ...document.axis, ...op.axis } }
            : op.op === "set_presentation"
              ? { ...op, teaching: { ...document.teaching, ...op.teaching } }
              : op,
        ),
      ),
      operationLabel(ops),
    );
  }
  /** Changes the second scale, keeping its other settings and label states. */
  function secondary(patch: Partial<Secondary>) {
    const current = d.secondary;
    if (!current) return;
    // New first or last values move every label's value, so each tick keeps its label state by position.
    const next = { ...current, ...patch, labels: {} as Secondary["labels"] };
    const before = secondaryTicks(d),
      after = secondaryTicks({ ...d, secondary: next });
    before.forEach((v, i) => {
      const state = current.labels[v];
      if (state) next.labels[labelKey(after[i])] = state;
    });
    change([{ op: "set_secondary", secondary: next }]);
  }
  function safeSecondary(patch: Partial<Secondary>) {
    try {
      secondary(patch);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    }
  }
  function safe(ops: Operation[]) {
    try {
      change(ops);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    }
  }
  function undo() {
    if (blocked) return;
    documentHistory.undo();
    setSelection(null);
  }
  function redo() {
    if (blocked) return;
    documentHistory.redo();
    setSelection(null);
  }
  function replacement(envelope: Envelope, title: string) {
    if (blocked) {
      setMessage(
        "Wait for the copy to finish, or deal with the protected data, before replacing this number line.",
      );
      return;
    }
    setPending({ envelope, title });
  }
  // Autosave with protection for another tab's newer draft.
  const savedText = useMemo(() => canonical(history.present), [history.present]);
  const { saveState, keepStored } = useDraftAutosave({
    key: STORAGE,
    text: savedText,
    paused: recovery !== null,
    onConflict: (raw, reason) => {
      setRecovery(raw);
      setRecoverySaved(false);
      setMessage(reason === "newer" ? "A newer draft exists in another tab. Download its data before replacing it." : "The saved line changed in another tab. Its data is protected.");
    },
  });
  useEffect(() => {
    if (!active) return;
    const handle = () => {
      if (readPage() !== "number-line") return;
      const value = new URLSearchParams(location.hash.slice(1)).get(
        "number-line",
      );
      if (!value) return;
      try {
        const envelope = decode(value);
        setPending({ envelope, title: "Open the linked number line?" });
      } catch (e) {
        setMessage(e instanceof Error ? e.message : String(e));
      }
    };
    handle();
    window.addEventListener("hashchange", handle);
    return () => window.removeEventListener("hashchange", handle);
  }, [active]);
  useEffect(() => {
    if (!active) return;
    const key = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !(
          e.target instanceof HTMLElement &&
          e.target.closest("input,textarea,select,[role=dialog]")
        )
      ) {
        setMode("select");
        setFirst(null);
        if (!dirty.size) setSelection(null);
      }
      if (handleUndoKeys(e, { undo, redo })) return;
      // U9: Delete removes the selected point or line, never the axis.
      if (objectKeyCommand(e)?.kind === "delete" && !blocked) {
        if (selectedPoint) {
          e.preventDefault();
          try {
            change([{ op: "remove_point", id: selectedPoint.id }]);
            setSelection(null);
          } catch (err) {
            setMessage(err instanceof Error ? err.message : String(err));
          }
        } else if (
          connection ||
          (selection === "segment" && s?.kind === "interval")
        ) {
          e.preventDefault();
          removeSelectedLine();
        }
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  useEffect(() => {
    if (selection !== "variable" && !selection?.startsWith("tick:")) return;
    const label = selection === "variable" ? "Variable" : "Tick label state";
    document
      .querySelector<HTMLElement>(`.nl-inspector [aria-label="${label}"]`)
      ?.focus();
  }, [selection]);
  function keepDraftVisible(event: React.SyntheticEvent<HTMLDetailsElement>) {
    const details = event.currentTarget;
    if (!details.open && details.querySelector('[data-pending="true"]')) {
      details.open = true;
      setMessage("A value here can't be drawn yet: change it, or press Escape in it to put it back.");
      details.querySelector<HTMLElement>('[data-pending="true"]')?.focus();
    }
  }
  async function run(
    action: () => Promise<void>,
    success = "Image copied. Paste with Ctrl+V.",
  ) {
    if (blocked) return;
    setBusy(true);
    try {
      await action();
      setMessage(success);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  /**
   * First tick, Last tick and Tick step are one scale (NUM-02): applying one also applies the others' unapplied
   * drafts, so typing a new scale field by field is checked as a whole, not against the old saved line.
   */
  function scale(key: ScaleKey, v: string) {
    const next = { ...scaleDrafts.current, [key]: v };
    try {
      change([{ op: "set_axis", axis: next }]);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const document = current.current.document;
      // The scale itself is fine but the drawing is off it: offer to take the drawing off, never do it unasked.
      if (/within the visible range/.test(message) && document.solution) {
        try {
          apply(current.current, [{ op: "set_solution", solution: null }, { op: "set_axis", axis: { ...document.axis, ...next } }]);
          const drawing = notationSummary(document.solution, document.axis.variable);
          setOffLine({ axis: next, drawing });
          throw Error(`${drawing} is off this line. Type a range that includes it, or use the button under Scale.`);
        } catch (inner) {
          if (inner instanceof Error && inner.message.includes("is off this line")) throw inner;
        }
      }
      setOffLine(null);
      throw error;
    }
    setOffLine(null);
    scaleDrafts.current = {};
    setScaleVersion((n) => n + 1);
  }
  /** Takes the drawing off the line and uses the typed scale, as one undo step. */
  function useOffLineScale() {
    if (!offLine || blocked) return;
    const document = current.current.document;
    try {
      commit(
        apply(current.current, [
          { op: "set_solution", solution: null },
          { op: "set_axis", axis: { ...document.axis, ...offLine.axis } },
        ]),
        "new scale",
      );
      setOffLine(null);
      scaleDrafts.current = {};
      setScaleVersion((n) => n + 1);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }
  function axis(
    key: "minimum" | "maximum" | "step" | "labelEvery" | "variable",
    v: string,
  ) {
    change([
      { op: "set_axis", axis: { [key]: key === "labelEvery" ? Number(v) : v } },
    ]);
  }
  function endpoint(
    key: "lower" | "upper" | "value",
    value?: string,
    included?: boolean,
  ) {
    if (!d.solution) return;
    change([
      {
        op: "set_endpoint",
        id: d.solution.id,
        endpoint: key,
        ...(value !== undefined ? { value } : {}),
        ...(included !== undefined ? { included } : {}),
      },
    ]);
  }
  // What pupils see of a tick's number: shown, an answer line (the pupil space), or left out.
  const NL_STATE = { show: "value", hidden: "answer-line", omit: "hidden" } as const;
  const tickSees = (v: string): Visibility => {
    const st = d.teaching.labels[labelKey(v)] ?? "value";
    return st === "answer-line" ? "hidden" : st === "hidden" ? "omit" : "show";
  };
  const secondarySees = (v: string): Visibility => {
    const st = d.secondary?.labels[v] ?? "value";
    return st === "answer-line" ? "hidden" : st === "hidden" ? "omit" : "show";
  };
  function setTickSees(vs: string[], v: Visibility, what: string) {
    const ops = vs.filter((x) => tickSees(x) !== v).map((x) => ({ op: "set_tick_label" as const, value: x, state: NL_STATE[v] }));
    if (!ops.length || blocked) return;
    try {
      commit(apply(current.current, ops), visibilityStep(v, what));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    }
  }
  function setSecondarySees(vs: string[], v: Visibility, what: string) {
    const ops = vs.filter((x) => secondarySees(x) !== v).map((x) => ({ op: "set_secondary_label" as const, value: x, state: NL_STATE[v] }));
    if (!ops.length || blocked) return;
    try {
      commit(apply(current.current, ops), visibilityStep(v, what));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    }
  }
  const numbered = ticks(d).filter((v) => labelled(d, v)),
    secondNumbered = d.secondary ? secondaryTicks(d).filter((_, i) => labelled(d, ticks(d)[i])) : [],
    nlSpaces = numbered.filter((v) => tickSees(v) === "hidden").length + secondNumbered.filter((v) => secondarySees(v) === "hidden").length;
  // The status line also counts a hidden solution and a hidden saved answer: the answers copy shows both.
  const nlHidden = (() => {
    try {
      const r = revealedAnswers(history.present);
      return (r.solution ? 1 : 0) + (r.answer ? 1 : 0);
    } catch {
      return 0;
    }
  })();
  const nlTally = { spaces: nlSpaces + nlHidden, answered: nlSpaces + nlHidden };
  // Show answers (campaign change 1): the screen and the copy buttons show the answers copy; Download offers both.
  const showing = showAnswers;
  function toggleTick(v: string) {
    setTickSees([v], togglePupilSpace(tickSees(v)), `tick ${v}`);
  }
  function tick(v: string) {
    if (blocked) return;
    if (mode === "select") {
      setSelection(`tick:${v}`);
      return;
    }
    if (mode === "point") {
      safe([
        {
          op: "add_point",
          point: { id: `p-${crypto.randomUUID().slice(0, 8)}`, value: v },
        },
      ]);
      return;
    }
    if (mode === "left" || mode === "right") {
      safe([
        {
          op: "set_solution",
          solution: {
            kind: "ray",
            id: "set",
            value: v,
            included: false,
            direction: mode,
            intentional: false,
            stop: null,
          },
        },
      ]);
      setMode("select");
      return;
    }
    if (!first) {
      setFirst(v);
      return;
    }
    if (d.solution?.kind === "points") {
      const ops: Operation[] = [];
      const endpoints = [first, v].map((value) => {
        const existing =
          d.solution?.kind === "points"
            ? d.solution.points.find(
                (p) => labelKey(p.value) === labelKey(value),
              )
            : undefined;
        if (existing) return existing.id;
        const id = `p-${crypto.randomUUID().slice(0, 8)}`;
        ops.push({ op: "add_point", point: { id, value } });
        return id;
      });
      if (labelKey(first) === labelKey(v)) {
        setMessage(
          "Choose a different point for the other end of the interval.",
        );
        return;
      }
      ops.push({
        op: "connect_points",
        interval: {
          id: `i-${crypto.randomUUID().slice(0, 8)}`,
          from: endpoints[0],
          to: endpoints[1],
        },
      });
      safe(ops);
    } else
      safe([
        {
          op: "set_solution",
          solution: {
            kind: "interval",
            id: "set",
            lower: valueOf(first) < valueOf(v) ? first : v,
            upper: valueOf(first) < valueOf(v) ? v : first,
            lowerIncluded: true,
            upperIncluded: false,
          },
        },
      ]);
    setFirst(null);
    setMode("select");
  }
  function pointerValue(x: number) {
    const r = white.current!.getBoundingClientRect(),
      mm = ((x - r.left) / r.width) * m.width,
      v =
        valueOf(d.axis.minimum) +
        ((mm - m.left) / (m.right - m.left)) *
          (valueOf(d.axis.maximum) - valueOf(d.axis.minimum)),
      t = ticks(d);
    return t.reduce((a, b) =>
      Math.abs(valueOf(a) - v) < Math.abs(valueOf(b) - v) ? a : b,
    );
  }
  function endpointIncluded(key: string) {
    const solution = current.current.document.solution;
    if (key.startsWith("point:") && solution?.kind === "points")
      return (
        solution.points.find((p) => p.id === key.slice(6))?.included !== false
      );
    if (solution?.kind === "interval")
      return key === "lower" ? solution.lowerIncluded : solution.upperIncluded;
    return solution?.kind === "ray" ? solution.included : true;
  }
  function editEndpoint(key: string, value?: string, included?: boolean) {
    if (key.startsWith("point:"))
      change([
        {
          op: "set_point",
          id: key.slice(6),
          ...(value !== undefined ? { value } : {}),
          ...(included !== undefined ? { included } : {}),
        },
      ]);
    else endpoint(key as "lower" | "upper" | "value", value, included);
  }
  function endpointButton(
    v: string,
    key: "lower" | "upper" | "value" | `point:${string}`,
  ) {
    const included = endpointIncluded(key);
    const values =
      d.solution?.kind === "points"
        ? d.solution.points.map((p) => p.value)
        : d.solution?.kind === "interval"
          ? [d.solution.lower, d.solution.upper]
          : [v];
    const spacing = Math.min(
      Infinity,
      ...values
        .filter((value) => valueOf(value) !== valueOf(v))
        .map((value) => Math.abs(position(d, value) - position(d, v)) * unit),
    );
    return (
      <button
        key={key}
        className="nl-hit nl-endpoint"
        style={{
          left: position(d, v) * unit,
          top: m.solutionY * unit,
          width: Math.min(26, spacing),
        }}
        aria-label={`Endpoint ${v}, ${included ? "filled, included" : "hollow, excluded"}. Click to make ${included ? "hollow" : "filled"}.`}
        title="Click to switch filled / hollow; drag to move"
        onFocus={() => {
          if (!blocked && (mode === "select" || mode === "point"))
            setSelection(key);
        }}
        onClick={(e) => {
          const afterDrag = suppressClick.current === key && e.detail !== 0;
          suppressClick.current = null;
          if (afterDrag) return;
          if (blocked) return;
          if (mode === "interval" || mode === "left" || mode === "right") {
            tick(v);
            return;
          }
          try {
            editEndpoint(key, undefined, !endpointIncluded(key));
            setSelection(key);
          } catch (e) {
            setMessage(String(e));
          }
        }}
        onPointerDown={(e) => {
          suppressClick.current = null;
          if (blocked || (mode !== "select" && mode !== "point")) return;
          pointer.current = { key, x: e.clientX, y: e.clientY, moved: false };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const start = pointer.current;
          if (
            !start ||
            start.key !== key ||
            !e.currentTarget.hasPointerCapture(e.pointerId)
          )
            return;
          if (Math.hypot(e.clientX - start.x, e.clientY - start.y) >= 5)
            start.moved = true;
          if (start.moved) setDragValue(pointerValue(e.clientX));
        }}
        onPointerUp={(e) => {
          const start = pointer.current;
          if (
            !start ||
            start.key !== key ||
            !e.currentTarget.hasPointerCapture(e.pointerId)
          )
            return;
          const moved =
            start.moved ||
            Math.hypot(e.clientX - start.x, e.clientY - start.y) >= 5;
          pointer.current = null;
          e.currentTarget.releasePointerCapture(e.pointerId);
          if (moved) {
            suppressClick.current = key;
            const value = pointerValue(e.clientX);
            if (value !== v) {
              try {
                editEndpoint(key, value);
              } catch (error) {
                setMessage(String(error));
              }
            }
          }
          setDragValue(null);
        }}
        onPointerCancel={() => {
          pointer.current = null;
          suppressClick.current = key;
          setDragValue(null);
        }}
        onKeyDown={(e) => {
          if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !blocked) {
            e.preventDefault();
            try {
              editEndpoint(
                key,
                add(v, d.axis.step, e.key === "ArrowLeft" ? -1 : 1),
              );
            } catch (error) {
              setMessage(String(error));
            }
          }
        }}
      />
    );
  }
  function lineButton(from: string, to: string, id: string) {
    const left = position(d, from),
      right = position(d, to);
    return (
      <button
        key={id}
        className="nl-line-hit"
        style={{
          left: (Math.min(left, right) + 2) * unit,
          top: m.solutionY * unit - 10,
          width: Math.max(4, (Math.abs(right - left) - 4) * unit),
        }}
        aria-label={`Select interval from ${from} to ${to}`}
        onClick={() => {
          if (!blocked)
            setSelection(id === "segment" ? "segment" : `connection:${id}`);
        }}
      />
    );
  }
  const field = (
    label: string,
    value: string | number,
    onApply: (v: string) => void,
  ) => (
    <Field
      key={label}
      label={label}
      value={value}
      onApply={onApply}
      pending={inputPending}
    />
  );
  const scaleField = (label: string, key: ScaleKey) => (
    <Field
      key={label}
      label={label}
      value={d.axis[key]}
      onApply={(v) => scale(key, v)}
      pending={inputPending}
      resetKey={scaleVersion}
      quiet={!!offLine}
      onDraft={(v) => {
        if (v === null) delete scaleDrafts.current[key];
        else scaleDrafts.current[key] = v;
      }}
    />
  );
  const s = d.solution;
  const selectedPoint =
    selection?.startsWith("point:") && s?.kind === "points"
      ? s.points.find((p) => p.id === selection.slice(6))
      : undefined;
  const selectedEndpoint = selectedPoint
    ? {
        key: selection!,
        label: "Point value",
        value: selectedPoint.value,
        included: selectedPoint.included !== false,
      }
    : s?.kind === "interval" && (selection === "lower" || selection === "upper")
      ? {
          key: selection,
          label: selection === "lower" ? "Lower endpoint" : "Upper endpoint",
          value: selection === "lower" ? s.lower : s.upper,
          included: selection === "lower" ? s.lowerIncluded : s.upperIncluded,
        }
      : s?.kind === "ray" && selection === "value"
        ? {
            key: "value",
            label: "Ray endpoint",
            value: s.value,
            included: s.included,
          }
        : null;
  const connection =
    selection?.startsWith("connection:") && s?.kind === "points"
      ? s.intervals?.find((line) => line.id === selection.slice(11))
      : undefined;
  function removeSelectedLine() {
    if (connection) safe([{ op: "remove_interval", id: connection.id }]);
    else if (s?.kind === "interval")
      safe([
        {
          op: "set_solution",
          solution: {
            kind: "points",
            id: "points",
            points: [
              { id: "lower", value: s.lower, included: s.lowerIncluded },
              { id: "upper", value: s.upper, included: s.upperIncluded },
            ],
          },
        },
      ]);
    setSelection(null);
  }
  const titleNote = useTitleNote({ active, about: aboutOf(history.present), disabled: blocked, onSave: (about) => commit(withAbout(history.present, about), TITLE_NOTE_STEP) });
  const worked = useWorkedNotes({ active, notes: workedOf(history.present), size: answerSize(renderSvg(history.present, true)), disabled: blocked, onSave: (notes) => commit(withWorkedNotes(history.present, notes), WORKED_STEP) });
  return (
    <div className="app-shell booklet-editor nl-editor">
      <main
        className="main-content"
        id={active ? "main-content" : undefined}
        tabIndex={-1}
      >
        <PageHeading
          title="Number lines"
          description="Create exam-style lines, intervals and inequality scaffolds."
        >
          <ResourceSaveStatus text={saveState} />
        </PageHeading>
        <section className="workspace">
          <Panel className="editor-card">
            <EditorToolbar
              examples={
                <ExampleGallery
                  examples={numberLineGallery}
                  active={active}
                  disabled={blocked || !!pending}
                  onUse={(resource, title) => {
                    // Loads at once; the toolbar's notice offers Undo (USE-55).
                    if (blocked) return;
                    commit(resource, exampleStep(title));
                    setSelection(null);
                  }}
                  onWorked={(resource) => commit(resource, "use worked version")}
                />
              }
              canUndo={!blocked && history.past.length > 0}
              undoLabel={undoStepName(history)}
              resetStep={history.resetStep}
              active={active}
              redoLabel={redoStepName(history)}
              canRedo={!blocked && history.future.length > 0}
              onUndo={undo}
              onRedo={redo}
              stepNote={undoNote.stepNote}
              answers={<AnswerCopyToggle checked={showAnswers} disabled={blocked} onChange={setShowAnswers} />}
              onReset={() => {
                if (blocked) return;
                commit(fresh(), stepName("Reset this number line?"));
                setSelection(null);
              }}
              resetDisabled={blocked}
              exportDisabled={blocked}
              busy={busy}
              onCopy={() =>
                void run(
                  () => copyWord(history.present, showing),
                  "Copied for Word at " +
                    formatResourceSize(m.widthCm, m.heightCm) +
                    ". Paste with Ctrl+V.",
                )
              }
              onCopyClipboard={() =>
                void run(() =>
                  copyPngToClipboard(() => printPng(history.present, showing)),
                )
              }
              menuId="number-line-downloads"
              menuOpen={menu}
              onMenuChange={setMenu}
            />
            <EditorDownloadMenu
              wordHelp
              id="number-line-downloads"
              open={menu}
              active={active}
              onClose={() => setMenu(false)}
              onBusyChange={setBusy}
              onMessage={setMessage}
              actions={diagramFileMenu({
                about: titleNote.item,
                worked: worked.item,
                svg: {
                  action: () => downloadImage(history.present, "svg"),
                  disabled: blocked,
                  success: "SVG download started.",
                },
                png: {
                  action: () => downloadImage(history.present, "png"),
                  disabled: blocked,
                  success: "PNG download started.",
                },
                pdf: {
                  action: () => downloadImage(history.present, "pdf"),
                  disabled: blocked,
                  success: "PDF download started.",
                },
                // Answer-line ticks print their values in red; a hidden solution and saved answer show too.
                answers: {
                  note: answersCopyNote(nlTally),
                  svg: { action: () => downloadImage(history.present, "svg", true), disabled: blocked, success: "Answers SVG download started." },
                  png: { action: () => downloadImage(history.present, "png", true), disabled: blocked, success: "Answers PNG download started." },
                  pdf: { action: () => downloadImage(history.present, "pdf", true), disabled: blocked, success: "Answers PDF download started." },
                },
                both: { action: () => downloadBoth(history.present), disabled: blocked, success: "Pupil and answers ZIP download started." },
                save: {
                  action: () =>
                    downloadBlob(
                      new Blob([canonical(history.present)], {
                        type: "application/json",
                      }),
                      downloadName("number-line", "json", { resource: history.present }),
                    ),
                  disabled: blocked,
                  success: "Editable file download started.",
                },
                open: {
                  action: () => file.current?.click(),
                  disabled: blocked,
                  success: "",
                },
                link: {
                  action: () => {
                    const raw = editorLink(
                      history.present,
                      location.origin + location.pathname,
                    );
                    const link = raw && pathLink(raw);
                    if (!link)
                      throw Error(
                        "This line is too large for a link. Save an editable file instead.",
                      );
                    return navigator.clipboard.writeText(link);
                  },
                  disabled: blocked,
                  success: "Editable link copied.",
                },
              })}
            />
            {titleNote.dialog}
            {worked.dialog}
            <StartFromStrip
              tool="number-line"
              examples={numberLineGallery}
              ids={START_FROM}
              current={startedFrom.id && canonical(startedFrom.envelope) === canonical(history.present) ? startedFrom.id : null}
              disabled={blocked}
              onUse={(resource, title, id) => {
                setSelection(null);
                setMode("select");
                setFirst(null);
                commit(resource, exampleStep(title));
                setStartedFrom({ id, envelope: resource });
              }}
            />
            <div
              className="nl-scroll editor-stage"
              ref={fitted.ref}
              onClick={(e) => {
                if (e.target === e.currentTarget && !blocked)
                  setSelection(null);
              }}
            >
              <div
                className="nl-stage"
                style={{
                  width: m.width * unit + 144,
                  height: m.height * unit + 32,
                }}
              >
                <div
                  ref={white}
                  className="nl-resource"
                  data-testid="number-line-resource"
                  // A press on the drawing chooses another thing for the box, so it does not close it; the thing
                  // pressed or focused is the box's anchor. A box opened by a press takes the focus, one opened by
                  // Tab leaves it where it is.
                  data-options-anchor
                  onPointerDownCapture={(e) => {
                    boxAnchor.current = (e.target as Element).closest<HTMLElement>("button") ?? white.current;
                    byPointer.current = true;
                  }}
                  onFocusCapture={(e) => {
                    if (e.target instanceof HTMLButtonElement && boxAnchor.current !== e.target) {
                      boxAnchor.current = e.target;
                      byPointer.current = false;
                    }
                  }}
                  style={{
                    left: 72,
                    top: 16,
                    width: m.width * unit,
                    height: m.height * unit,
                  }}
                  onClick={(e) => {
                    if (!(e.target instanceof SVGElement) || blocked) return;
                    // U43: a finger tap on bare paper near the axis or its tick labels picks the nearest tick
                    // within 22 px, so touch gets a 44 px target without bigger, overlapping tick buttons.
                    // A mouse click there still deselects. Endpoint, line and tick buttons sit above the paper.
                    const pointer = (e.nativeEvent as PointerEvent).pointerType;
                    const box = e.currentTarget.getBoundingClientRect();
                    const y = e.clientY - box.top;
                    const near =
                      (pointer === "touch" || pointer === "pen") &&
                      y >= m.axisY * unit - TAP_REACH &&
                      y <= tickHitTop + TAP_REACH
                        ? nearestTick(tickHits, e.clientX - box.left)
                        : null;
                    if (near !== null) tick(near);
                    else setSelection(null);
                  }}
                >
                  <div
                    className="nl-art"
                    dangerouslySetInnerHTML={{
                      __html: renderSvg(history.present, showing),
                    }}
                  />
                  {tickHits.map(({ v, x }) => (
                    <button
                      key={v}
                      aria-label={`Tick ${v}`}
                      className={`nl-hit nl-tick ${pupilSpaceGhost(labelled(d, v) && tickSees(v) === "hidden").className}`}
                      style={{ left: x, top: tickHitTop }}
                      title={labelled(d, v) ? (tickSees(v) === "hidden" ? TARGET_TIP_SPACE : TARGET_TIP) : undefined}
                      onClick={() => tick(v)}
                      onDoubleClick={() => mode === "select" && labelled(d, v) && toggleTick(v)}
                    />
                  ))}
                  {d.axis.variable && (
                    <button
                      className="nl-hit"
                      aria-label="Edit variable"
                      style={{
                        left: (m.right + 6) * unit,
                        top: (m.axisY + 2) * unit,
                      }}
                      onClick={() => {
                        if (!blocked) setSelection("variable");
                      }}
                    />
                  )}
                  {d.teaching.solutionVisible && s?.kind === "interval" && (
                    <>
                      {lineButton(s.lower, s.upper, "segment")}
                      {endpointButton(s.lower, "lower")}
                      {endpointButton(s.upper, "upper")}
                    </>
                  )}
                  {d.teaching.solutionVisible &&
                    s?.kind === "ray" &&
                    endpointButton(s.value, "value")}
                  {d.teaching.solutionVisible &&
                    s?.kind === "points" &&
                    s.intervals?.map((line) =>
                      lineButton(
                        s.points.find((p) => p.id === line.from)!.value,
                        s.points.find((p) => p.id === line.to)!.value,
                        line.id,
                      ),
                    )}
                  {d.teaching.solutionVisible &&
                    s?.kind === "points" &&
                    s.points.map((p) =>
                      endpointButton(p.value, `point:${p.id}`),
                    )}
                  {dragValue && (
                    <span
                      className="nl-drag"
                      style={{
                        left: position(d, dragValue) * unit,
                        top: m.solutionY * unit,
                      }}
                    >
                      {dragValue}
                    </span>
                  )}
                </div>
                {(["left", "right"] as const).map((side) => (
                  <div
                    key={side}
                    className={`nl-range nl-${side}`}
                    style={{ top: Math.max(8, 16 + m.axisY * unit - 50) }}
                  >
                    <button
                      className="axis-button"
                      aria-label={`Extend ${side} range by one tick`}
                      disabled={blocked}
                      onClick={() =>
                        safe([
                          {
                            op: "set_axis",
                            axis:
                              side === "left"
                                ? {
                                    minimum: add(
                                      d.axis.minimum,
                                      d.axis.step,
                                      -1,
                                    ),
                                  }
                                : { maximum: add(d.axis.maximum, d.axis.step) },
                          },
                        ])
                      }
                    >
                      +
                    </button>
                    <button
                      className="axis-button"
                      aria-label={`Shorten ${side} range by one tick`}
                      disabled={blocked}
                      onClick={() =>
                        safe([
                          {
                            op: "set_axis",
                            axis:
                              side === "left"
                                ? { minimum: add(d.axis.minimum, d.axis.step) }
                                : {
                                    maximum: add(
                                      d.axis.maximum,
                                      d.axis.step,
                                      -1,
                                    ),
                                  },
                          },
                        ])
                      }
                    >
                      −
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <EditorFoot
              zoom={zoom}
              onZoom={setZoom}
              scale={fitted.scale}
              size={<CopyStatus teacher={showing} count={nlTally} width={m.widthCm} height={m.heightCm} />}
              status={message}
              hint={
                <EditorHint
                  tool="number-line"
                  prompt={
                    mode === "select"
                      ? undefined
                      : mode === "interval"
                        ? first
                          ? "Choose the other endpoint."
                          : "Choose the first endpoint."
                        : `Choose a tick for ${mode === "point" ? "a point" : `a ${mode} ray`}.`
                  }
                >
                  Click a circle to change its type; drag to move it.
                </EditorHint>
              }
            >
              {mode !== "select" && (
                <button
                  onClick={() => {
                    setMode("select");
                    setFirst(null);
                  }}
                >
                  Finish drawing
                </button>
              )}
            </EditorFoot>
            {warnings(history.present).map((w) => (
              <p key={w} className="nl-message">
                {w}
              </p>
            ))}
            {recovery !== null && (
              <div className="nl-recovery">
                <button
                  onClick={() => {
                    downloadBlob(
                      new Blob([recovery], { type: "application/json" }),
                      downloadName("number-line", "json", { recovery: true }),
                    );
                    setRecoverySaved(true);
                  }}
                >
                  Download recovery data
                </button>
                <button
                  disabled={!recoverySaved}
                  onClick={() => {
                    try {
                      if (!keepStored(recovery)) {
                        setMessage("The saved data changed again. Reload before a fresh start.");
                        return;
                      }
                      setRecovery(null);
                      setRecoverySaved(false);
                      setMessage(
                        "Fresh start. Recovery data remains in your download.",
                      );
                    } catch (e) {
                      setMessage(String(e));
                    }
                  }}
                >
                  Start afresh after downloading
                </button>
              </div>
            )}
          </Panel>
          <aside
            className="inspector-stack nl-inspector md-kit md-kit--one"
            aria-label="Number line settings"
          >
            <ReturnToDiagram />
            {/* One column (the usability pilot): what pupils see first; a clicked tick, point or line opens its box
                beside the drawing. */}
            <div className="md-kit-cards">
            <div>
            <FoldCard tool="number-line" title="What pupils see" icon={Eye} defaultOpen summary={nlSpaces ? `${nlSpaces} pupil ${nlSpaces === 1 ? "space" : "spaces"}` : "Every number shows"} help="Each number prints, leaves an answer line for pupils, or is left out. Click a tick on the drawing for its own choice.">
              <VisibilitySwitch
                name="Tick numbers"
                caption="Tick numbers"
                disabled={blocked}
                help={{ hidden: "Pupils see answer lines. The answers copy shows the values." }}
                value={commonVisibility(numbered.map(tickSees)) ?? "show"}
                onChange={(v) => setTickSees(numbered, v, "tick numbers")}
              />
              {d.secondary && (
                <VisibilitySwitch
                  name="Second-scale numbers"
                  caption="Second-scale numbers"
                  disabled={blocked}
                  help={{ hidden: "Pupils see answer lines. The answers copy shows the values." }}
                  value={commonVisibility(secondNumbered.map(secondarySees)) ?? "show"}
                  onChange={(v) => setSecondarySees(secondNumbered, v, "second-scale numbers")}
                />
              )}
              <PupilSpaceHint
                count={nlSpaces}
                disabled={blocked}
                onClear={() => {
                  // One undo step for both scales.
                  const ops = [
                    ...numbered.filter((v) => tickSees(v) === "hidden").map((v) => ({ op: "set_tick_label" as const, value: v, state: "value" as const })),
                    ...secondNumbered.filter((v) => secondarySees(v) === "hidden").map((v) => ({ op: "set_secondary_label" as const, value: v, state: "value" as const })),
                  ];
                  if (ops.length && !blocked) commit(apply(current.current, ops), visibilityStep("show", "pupil spaces"));
                }}
              >
                Double-click a tick's number for an answer line.
              </PupilSpaceHint>
            </FoldCard>
              {selection && (
                <OptionsBox
                  anchor={boxAnchor.current?.isConnected ? boxAnchor.current : null}
                  anchorKey={selection}
                  takeFocus={byPointer.current}
                  bounds={document.querySelector<HTMLElement>(".editor-card")}
                  placeBy={white.current}
                  hidden={!active}
                  title={
                    selectedEndpoint
                      ? "Endpoint"
                      : selection === "segment" || connection
                        ? "Interval"
                        : selection.startsWith("tick:")
                          ? `Tick ${selection.slice(5)}`
                          : selection === "variable"
                            ? "Variable"
                            : "Selected value"
                  }
                  onClose={() => {
                    if (!dirtyNow.current.size) setSelection(null);
                  }}
                >
                <div className="nl-box">
                  {selectedEndpoint && (
                    <>
                      <div className="nl-endpoint-fields">
                        {field(
                          selectedEndpoint.label,
                          selectedEndpoint.value,
                          (v) => editEndpoint(selectedEndpoint.key, v),
                        )}
                        <label>
                          Type{" "}
                          <select
                            aria-label="Endpoint type"
                            value={
                              selectedEndpoint.included ? "included" : "excluded"
                            }
                            disabled={blocked}
                            onChange={(e) =>
                              editEndpoint(
                                selectedEndpoint.key,
                                undefined,
                                e.target.value === "included",
                              )
                            }
                          >
                            <option value="included">● Filled</option>
                            <option value="excluded">○ Hollow</option>
                          </select>
                        </label>
                      </div>
                      {s?.kind === "ray" && (
                        <label>
                          Direction{" "}
                          <select
                            aria-label="Ray direction"
                            disabled={blocked}
                            value={s.direction}
                            onChange={(e) =>
                              safe([
                                {
                                  op: "set_solution",
                                  solution: {
                                    ...s,
                                    direction: e.target.value as "left" | "right",
                                  },
                                },
                              ])
                            }
                          >
                            <option value="left">← Left</option>
                            <option value="right">Right →</option>
                          </select>
                        </label>
                      )}
                      {selectedPoint && s?.kind === "points" && (
                        <label>
                          Ray from this point{" "}
                          <select
                            aria-label="Ray from this point"
                            disabled={blocked}
                            value={
                              s.rays?.find((ray) => ray.from === selectedPoint.id)
                                ?.direction ?? "none"
                            }
                            onChange={(e) => {
                              const existing = s.rays?.find(
                                (ray) => ray.from === selectedPoint.id,
                              );
                              const direction = e.target.value as
                                | "left"
                                | "right"
                                | "none";
                              // One undoable step: remove the old ray, then draw the new one.
                              safe([
                                ...(existing
                                  ? [{ op: "remove_point_ray" as const, id: existing.id }]
                                  : []),
                                ...(direction === "left" || direction === "right"
                                  ? [
                                      {
                                        op: "add_point_ray" as const,
                                        ray: {
                                          id: `ray-${direction}`,
                                          from: selectedPoint.id,
                                          direction,
                                        },
                                      },
                                    ]
                                  : []),
                              ]);
                            }}
                          >
                            <option value="none">None</option>
                            <option value="left">← Left, to the end</option>
                            <option value="right">Right →, to the end</option>
                          </select>
                        </label>
                      )}
                      {selectedPoint && (
                        <button
                          disabled={blocked}
                          onClick={() => {
                            safe([{ op: "remove_point", id: selectedPoint.id }]);
                            setSelection(null);
                          }}
                        >
                          {s?.kind === "points" &&
                          s.intervals?.some(
                            (line) =>
                              line.from === selectedPoint.id ||
                              line.to === selectedPoint.id,
                          )
                            ? "Remove point and attached intervals"
                            : "Remove point"}
                        </button>
                      )}
                    </>
                  )}
                  {selection === "variable" &&
                    field("Variable", d.axis.variable, (v) =>
                      axis("variable", v),
                    )}
                  {selection.startsWith("tick:") &&
                    (labelled(d, selection.slice(5)) ? (
                      <VisibilitySwitch
                        name="What pupils see"
                        caption="What pupils see"
                        value={tickSees(selection.slice(5))}
                        disabled={blocked}
                        help={{ hidden: "Pupils see an answer line. The answers copy shows the value." }}
                        onChange={(v) => setTickSees([selection.slice(5)], v, `tick ${selection.slice(5)}`)}
                      />
                    ) : (
                      <p>This tick has no number. Every {d.axis.labelEvery === 1 ? "" : `${d.axis.labelEvery}th `}tick is numbered.</p>
                    ))}
                  {((selection === "segment" && s?.kind === "interval") ||
                    connection) && (
                    <>
                      <p>
                        {connection && s?.kind === "points"
                          ? `${s.points.find((p) => p.id === connection.from)?.value} to ${s.points.find((p) => p.id === connection.to)?.value}`
                          : s?.kind === "interval"
                            ? `${s.lower} to ${s.upper}`
                            : ""}
                      </p>
                      <button disabled={blocked} onClick={removeSelectedLine}>
                        Remove interval
                      </button>
                    </>
                  )}
                </div>
                </OptionsBox>
              )}
            <section className="panel-card">
              <h2>Draw</h2>
              <div className="nl-draw-actions">
                <button
                  aria-pressed={mode === "point"}
                  disabled={blocked}
                  onClick={() => {
                    setMode(mode === "point" ? "select" : "point");
                    setFirst(null);
                    setSelection(null);
                  }}
                >
                  Point
                </button>
                <button
                  aria-pressed={mode === "interval"}
                  disabled={blocked}
                  onClick={() => {
                    setMode(mode === "interval" ? "select" : "interval");
                    setFirst(null);
                    setSelection(null);
                  }}
                >
                  Interval
                </button>
                <button
                  aria-pressed={mode === "left" || mode === "right"}
                  disabled={blocked}
                  onClick={() => {
                    setMode(
                      mode === "left" || mode === "right"
                        ? "select"
                        : rayDirection,
                    );
                    setFirst(null);
                    setSelection(null);
                  }}
                >
                  Ray
                </button>
              </div>
              {(mode === "left" || mode === "right") && (
                <label>
                  Direction{" "}
                  <select
                    aria-label="New ray direction"
                    value={rayDirection}
                    disabled={blocked}
                    onChange={(e) => {
                      const direction = e.target.value as "left" | "right";
                      setRayDirection(direction);
                      setMode(direction);
                    }}
                  >
                    <option value="left">← Left</option>
                    <option value="right">Right →</option>
                  </select>
                </label>
              )}
              <NotationPanel
                envelope={history.present}
                disabled={
                  busy ||
                  !!recovery ||
                  [...dirty].some((key) => key !== "Inequality or value")
                }
                onPending={(value) =>
                  inputPending("Inequality or value", value)
                }
                onApply={(next, note) => {
                  commit(next);
                  undoNote.say(note);
                  setSelection(null);
                  setMode("select");
                  setFirst(null);
                }}
              />
            </section>
            <section className="panel-card">
              <h2>Scale</h2>
              <div className="nl-scale-fields">
                {scaleField("First tick", "minimum")}
                {scaleField("Last tick", "maximum")}
                {scaleField("Tick step", "step")}
              </div>
              {offLine && (
                <p id="nl-scale-offer" className="nl-scale-offer" role="status">
                  {offLine.drawing} is off a {offLine.axis.minimum ?? d.axis.minimum} to {offLine.axis.maximum ?? d.axis.maximum} line.{" "}
                  <button type="button" disabled={blocked} onClick={useOffLineScale}>
                    Take the drawing off and use this scale
                  </button>
                </p>
              )}
            </section>
            </div>
            <div>
            {/* A double number line is a rarer task: folded under one line until it is used (campaign change 3). */}
            <FoldCard tool="number-line" title="Second scale" icon={SlidersHorizontal} defaultOpen={!!d.secondary} summary={d.secondary ? `${d.secondary.minimum} to ${d.secondary.maximum}${d.secondary.unit ? ` ${d.secondary.unit}` : ""} above the line` : "None · for a double number line or percentage bar"}>
              {d.secondary ? (
                <div className="nl-settings-body">
                  <div className="nl-scale-fields">
                    {field("First value", d.secondary.minimum, (v) => secondary({ minimum: v }))}
                    {field("Last value", d.secondary.maximum, (v) => secondary({ maximum: v }))}
                    {field("Unit", d.secondary.unit, (v) => secondary({ unit: v.trim() }))}
                  </div>
                  <label>
                    Unit goes{" "}
                    <select
                      aria-label="Unit position"
                      value={d.secondary.unitPlace}
                      disabled={blocked}
                      onChange={(e) => safeSecondary({ unitPlace: e.target.value as Secondary["unitPlace"] })}
                    >
                      <option value="after">After the number (25%)</option>
                      <option value="before">Before the number (£25)</option>
                    </select>
                  </label>
                  <label>
                    Draw as{" "}
                    <select
                      aria-label="Second scale style"
                      value={d.secondary.style}
                      disabled={blocked}
                      onChange={(e) => safeSecondary({ style: e.target.value as Secondary["style"] })}
                    >
                      <option value="line">Double number line</option>
                      <option value="bar">Percentage bar</option>
                    </select>
                  </label>
                  <div className="nl-secondary-labels" role="group" aria-label="Second-scale labels">
                    {secondaryTicks(d).map((v, i) =>
                      labelled(d, ticks(d)[i]) ? (
                        <label key={v}>
                          {secondaryText(d, v)}{" "}
                          <select
                            aria-label={`Second-scale label ${secondaryText(d, v)}`}
                            value={d.secondary!.labels[v] ?? "value"}
                            disabled={blocked}
                            onChange={(e) =>
                              safe([{ op: "set_secondary_label", value: v, state: e.target.value as "value" | "hidden" | "answer-line" }])
                            }
                          >
                            <option value="value">Show</option>
                            <option value="answer-line">Answer line</option>
                            <option value="hidden">Hide</option>
                          </select>
                        </label>
                      ) : null,
                    )}
                  </div>
                  <p>
                    Labels print above the line, one per tick. An answer line is left for pupils and its value shows only on the
                    teacher copy.
                  </p>
                  <button disabled={blocked} onClick={() => safe([{ op: "set_secondary", secondary: null }])}>
                    Remove second scale
                  </button>
                </div>
              ) : (
                <div className="nl-settings-body">
                  <p>
                    Pair every tick with a second scale above the line, such as percentages or money, as a double number line
                    or a percentage bar.
                  </p>
                  <button
                    disabled={blocked || !!s}
                    onClick={() =>
                      safe([
                        {
                          op: "set_secondary",
                          secondary: { minimum: "0", maximum: "100", unit: "%", unitPlace: "after", style: "bar", labels: {} },
                        },
                      ])
                    }
                  >
                    Add a second scale
                  </button>
                  {s && <p>Remove the drawn inequality or points first: a second scale uses the space above the line.</p>}
                </div>
              )}
            </FoldCard>
            </div>
            {/* Last in the settings, and under the first column where there are two: the second scale can be long. */}
            <div>
            <section className="panel-card">
              <details onToggle={keepDraftVisible}>
                <summary>More settings</summary>
                <div className="nl-settings-body">
                  <details onToggle={keepDraftVisible}>
                    <summary>Labels</summary>
                    <div className="nl-settings-body">
                      {field("Label every", d.axis.labelEvery, (v) =>
                        axis("labelEvery", v),
                      )}
                      {selection !== "variable" &&
                        field("Variable", d.axis.variable, (v) =>
                          axis("variable", v),
                        )}
                      <label>
                        Number labels{" "}
                        <select
                          aria-label="Number label format"
                          value={d.axis.numberFormat}
                          disabled={blocked}
                          onChange={(e) =>
                            safe([
                              {
                                op: "set_axis",
                                axis: {
                                  numberFormat: e.target.value as
                                    | "decimal"
                                    | "fraction"
                                    | "mixed",
                                },
                              },
                            ])
                          }
                        >
                          <option value="decimal">Decimals where exact</option>
                          <option value="fraction">Fractions</option>
                          <option value="mixed">Mixed numbers</option>
                        </select>
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          disabled={blocked}
                          checked={d.axis.variableBelow}
                          onChange={(e) =>
                            safe([
                              {
                                op: "set_axis",
                                axis: { variableBelow: e.target.checked },
                              },
                            ])
                          }
                        />{" "}
                        Variable below arrow
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          disabled={blocked}
                          checked={!!d.axis.minorTicks}
                          onChange={(e) =>
                            safe([
                              {
                                op: "set_axis",
                                axis: { minorTicks: e.target.checked },
                              },
                            ])
                          }
                        />{" "}
                        Short ticks between labels
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          disabled={blocked}
                          checked={d.axis.ends === "plain"}
                          onChange={(e) =>
                            safe([
                              {
                                op: "set_axis",
                                axis: { ends: e.target.checked ? "plain" : "arrow" },
                              },
                            ])
                          }
                        />{" "}
                        Plain ends, no arrow (probability scale)
                      </label>
                      {field(
                        "Words under the line (value = word; …)",
                        (d.words ?? []).map((w) => `${w.value} = ${w.text}`).join("; "),
                        (v) => {
                          const words = v
                            .split(";")
                            .map((part) => part.trim())
                            .filter(Boolean)
                            .map((part) => {
                              const [value, ...rest] = part.split("=");
                              const text = rest.join("=").trim();
                              if (!value?.trim() || !text)
                                throw Error("Write each word as value = word, such as 1/2 = Even chance.");
                              if (!WORD_TEXT.test(text))
                                throw Error(`Use up to 16 letters for "${text}", with single spaces, such as Even chance.`);
                              return { value: value.trim(), text };
                            });
                          if (words.length > MAX_WORDS)
                            throw Error(`Use up to ${MAX_WORDS} words under the line.`);
                          change([{ op: "set_words", words: words.length ? words : null }]);
                        },
                      )}
                      <button
                        type="button"
                        disabled={blocked}
                        onClick={() =>
                          safe([
                            {
                              op: "set_axis",
                              axis: { minimum: "0", maximum: "1", step: "0.1", labelEvery: 5, variable: "", numberFormat: "fraction", minorTicks: true, ends: "plain" },
                            },
                            {
                              op: "set_words",
                              words: [
                                { value: "0", text: "Impossible" },
                                { value: "1/2", text: "Even chance" },
                                { value: "1", text: "Certain" },
                              ],
                            },
                          ])
                        }
                      >
                        Make a probability scale
                      </button>
                    </div>
                  </details>
                  <details onToggle={keepDraftVisible}>
                    <summary>Arrow markers</summary>
                    <div className="nl-settings-body">
                      <p>
                        Arrows point down at values for &ldquo;What number is
                        the arrow pointing to?&rdquo; Put the values in the
                        answer text, not on the line.
                      </p>
                      {(d.markers ?? []).map((k, i) => (
                        <div
                          key={k.id}
                          className="nl-marker-row"
                          data-testid={`marker-${k.id}`}
                        >
                          {field(`Arrow ${i + 1} value`, k.value, (v) =>
                            change([{ op: "set_marker", id: k.id, value: v }]),
                          )}
                          {field(`Arrow ${i + 1} label`, k.label ?? "", (v) => {
                            if (v.trim() && !MARKER_LABEL.test(v.trim()))
                              throw Error(MARKER_LABEL_HELP);
                            change([
                              { op: "set_marker", id: k.id, label: v.trim() },
                            ]);
                          })}
                          <button
                            type="button"
                            disabled={blocked}
                            onClick={() =>
                              safe([{ op: "remove_marker", id: k.id }])
                            }
                          >
                            Remove arrow {i + 1}
                          </button>
                        </div>
                      ))}
                      {(d.markers?.length ?? 0) < MAX_MARKERS && (
                        <button
                          type="button"
                          disabled={blocked}
                          onClick={() => {
                            const used = new Set(
                              (d.markers ?? []).map((k) => k.id),
                            );
                            let n = 1;
                            while (used.has(`m${n}`)) n++;
                            const letters = new Set(
                              (d.markers ?? []).map((k) => k.label),
                            );
                            const label = [..."ABCDEFGHIJ"].find(
                              (c) => !letters.has(c),
                            );
                            const add = (value: string): Operation => ({
                              op: "add_marker",
                              marker: {
                                id: `m${n}`,
                                value,
                                ...(label ? { label } : {}),
                              },
                            });
                            // Start the new arrow at the first tick where it fits beside the others.
                            const value =
                              ticks(d).find((v) => {
                                try {
                                  apply(current.current, [add(v)]);
                                  return true;
                                } catch {
                                  return false;
                                }
                              }) ?? d.axis.minimum;
                            safe([add(value)]);
                          }}
                        >
                          Add arrow
                        </button>
                      )}
                    </div>
                  </details>
                  <details onToggle={keepDraftVisible}>
                    <summary>Jumps</summary>
                    <div className="nl-settings-body">
                      <p>
                        Hops above the line for counting on and back, such as
                        +3 or −1. A pupil line leaves the label for pupils;
                        the answers copy prints it in red.
                      </p>
                      {(d.jumps ?? []).map((j, i) => (
                        <div
                          key={j.id}
                          className="nl-marker-row"
                          data-testid={`jump-${j.id}`}
                        >
                          {field(`Jump ${i + 1} from`, j.from, (v) =>
                            change([{ op: "set_jump", id: j.id, from: v }]),
                          )}
                          {field(`Jump ${i + 1} to`, j.to, (v) =>
                            change([{ op: "set_jump", id: j.id, to: v }]),
                          )}
                          {field(`Jump ${i + 1} label`, j.label ?? "", (v) => {
                            if (v.trim() && !JUMP_LABEL.test(v.trim()))
                              throw Error(JUMP_LABEL_HELP);
                            change([
                              { op: "set_jump", id: j.id, label: v.trim() },
                            ]);
                          })}
                          <label>
                            Jump {i + 1} label prints
                            <select
                              aria-label={`Jump ${i + 1} label prints`}
                              value={j.state ?? "show"}
                              disabled={blocked}
                              onChange={(ev) =>
                                safe([
                                  {
                                    op: "set_jump",
                                    id: j.id,
                                    state: ev.target.value as
                                      | "show"
                                      | "answer-line"
                                      | "hidden",
                                  },
                                ])
                              }
                            >
                              <option value="show">Shown</option>
                              <option value="answer-line">
                                Pupil line (answer hidden)
                              </option>
                              <option value="hidden">Not at all</option>
                            </select>
                          </label>
                          <button
                            type="button"
                            disabled={blocked}
                            onClick={() =>
                              safe([{ op: "remove_jump", id: j.id }])
                            }
                          >
                            Remove jump {i + 1}
                          </button>
                        </div>
                      ))}
                      {(d.jumps?.length ?? 0) < MAX_JUMPS && (
                        <button
                          type="button"
                          disabled={blocked || nextJump(d) === null}
                          onClick={() => {
                            const hop = nextJump(d);
                            if (!hop) return;
                            const used = new Set((d.jumps ?? []).map((j) => j.id));
                            let n = 1;
                            while (used.has(`j${n}`)) n++;
                            // No label: the teacher types the step, so a hop never claims a step it isn't.
                            safe([{ op: "add_jump", jump: { id: `j${n}`, ...hop } }]);
                          }}
                        >
                          Add jump
                        </button>
                      )}
                    </div>
                  </details>
                  <details onToggle={keepDraftVisible}>
                    <summary>Question and answer</summary>
                    <div className="nl-settings-body">
                      {field("Prompt (optional)", d.teaching.prompt, (v) =>
                        change([
                          { op: "set_presentation", teaching: { prompt: v } },
                        ]),
                      )}
                      {field("Answer text", d.teaching.answer, (v) =>
                        change([
                          { op: "set_presentation", teaching: { answer: v } },
                        ]),
                      )}
                      <label>
                        <input
                          type="checkbox"
                          disabled={blocked}
                          checked={d.teaching.answerVisible}
                          onChange={(e) =>
                            safe([
                              {
                                op: "set_presentation",
                                teaching: { answerVisible: e.target.checked },
                              },
                            ])
                          }
                        />{" "}
                        Show answer text
                      </label>
                      {field("Response lines", d.teaching.responseLines, (v) =>
                        change([
                          {
                            op: "set_presentation",
                            teaching: { responseLines: Number(v) },
                          },
                        ]),
                      )}
                    </div>
                  </details>
                  <details onToggle={keepDraftVisible}>
                    <summary>Print size</summary>
                    <div className="nl-settings-body">
                      {field("Width (cm)", d.widthCm, (v) =>
                        change([{ op: "set_print", widthCm: Number(v) }]),
                      )}
                      <label>
                        Lines
                        <select
                          aria-label="Lines"
                          value={d.lines ?? "normal"}
                          onChange={(ev) =>
                            change([
                              {
                                op: "set_print",
                                lines: ev.target.value as LineWeight,
                              },
                            ])
                          }
                        >
                          {LINE_WEIGHTS.map((v) => (
                            <option key={v} value={v}>
                              {LINE_WEIGHT_NAMES[v]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <p>
                        {m.widthCm} × {Number(m.heightCm.toFixed(2))} cm · 600
                        ppi PNG
                      </p>
                    </div>
                  </details>
                  <details onToggle={keepDraftVisible}>
                    <summary>Manage drawing</summary>
                    <div className="nl-settings-body">
                      {s ? (
                        <>
                          <label>
                            <input
                              type="checkbox"
                              disabled={blocked}
                              checked={d.teaching.solutionVisible}
                              onChange={(e) =>
                                safe([
                                  {
                                    op: "set_presentation",
                                    teaching: {
                                      solutionVisible: e.target.checked,
                                    },
                                  },
                                ])
                              }
                            />{" "}
                            Show solution drawing
                          </label>
                          <button
                            disabled={blocked}
                            onClick={() => {
                              safe([{ op: "set_solution", solution: null }]);
                              setSelection(null);
                            }}
                          >
                            Remove solution
                          </button>
                          {s.kind === "points" &&
                            s.intervals?.map((line) => (
                              <button
                                key={line.id}
                                disabled={blocked}
                                onClick={() => {
                                  setSelection(`connection:${line.id}`);
                                }}
                              >
                                Edit interval{" "}
                                {
                                  s.points.find((p) => p.id === line.from)
                                    ?.value
                                }{" "}
                                to{" "}
                                {s.points.find((p) => p.id === line.to)?.value}
                              </button>
                            ))}
                          {s.kind === "ray" && (
                            <>
                              <label>
                                <input
                                  type="checkbox"
                                  disabled={blocked}
                                  checked={s.intentional}
                                  onChange={(e) =>
                                    safe([
                                      {
                                        op: "set_solution",
                                        solution: {
                                          ...s,
                                          intentional: e.target.checked,
                                          stop: e.target.checked
                                            ? s.stop
                                            : null,
                                        },
                                      },
                                    ])
                                  }
                                />{" "}
                                Deliberately incomplete ray
                              </label>
                              {s.intentional &&
                                field(
                                  "Drawn stop (blank for arrow)",
                                  s.stop ?? "",
                                  (v) =>
                                    change([
                                      {
                                        op: "set_solution",
                                        solution: { ...s, stop: v || null },
                                      },
                                    ]),
                                )}
                            </>
                          )}
                        </>
                      ) : (
                        <p>The axis is blank.</p>
                      )}
                    </div>
                  </details>
                  <details>
                    <summary>Help</summary>
                    <div className="nl-settings-body">
                      <p>
                        Click circles to switch filled/hollow. Drag to move, or
                        use arrow keys. In Interval mode, click two points or
                        ticks to join them. Escape leaves drawing mode.
                      </p>
                      <p>
                        Click a value or variable for its settings. Exact
                        fractions are supported. Undo restores changes. Zoom
                        changes the view only; print size is independent.
                      </p>
                    </div>
                  </details>
                </div>
              </details>
            </section>
            </div>
            </div>
          </aside>
        </section>
        <input
          ref={file}
          hidden
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              replacement(
                parseFile(await f.text()),
                "Open this editable number line?",
              );
            } catch (err) {
              setMessage(String(err));
            }
            e.target.value = "";
          }}
        />
        {active && pending && (
          <ResourceDialog
            title={pending.title}
            confirmLabel="Open resource"
            disabled={blocked}
            onCancel={() => {
              setPending(null);
              window.history.replaceState(
                null,
                "",
                location.pathname + location.search,
              );
            }}
            onConfirm={() => {
              commit(pending.envelope, stepName(pending.title));
              setPending(null);
              setSelection(null);
              window.history.replaceState(
                null,
                "",
                location.pathname + location.search,
              );
            }}
          >
            <p>
              This replaces your current resource. You can Undo the replacement.
            </p>
          </ResourceDialog>
        )}
      </main>
    </div>
  );
}
