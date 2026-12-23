import { useTitleNote } from "../site/TitleNote";
import { useWorkedNotes } from "../site/WorkedNotes";
import { WORKED_STEP, withWorkedNotes } from "../site/workedNotesData";
import { answerSize } from "../export/worked";
import { workedOf } from "../../packages/envelope-core/src/worked";
import { TITLE_NOTE_STEP, withAbout } from "../site/titleNoteData";
import { aboutOf } from "../../packages/envelope-core/src/about";
import { pathLink } from "../site/routes";
import { useEffect, useMemo, useRef, useState } from "react";
import * as c from "../../packages/bar-model-core/src/versioned";
import * as v3 from "../../packages/bar-model-core/src/v3";
import * as api from "../../packages/bar-model-core/src/versioned-interchange";
import { EditorToolbar } from "../site/EditorToolbar";
import {
  EditorDownloadMenu,
  type MenuKind,
} from "../site/EditorDownloadMenu";
import { diagramFileMenu } from "../site/fileMenu";
import { PageHeading, Panel } from "../site/PageHeading";
import { CopyStatus } from "../site/CopyStatus";
import { answersCopyNote, countPupilSpaces, pupilSpaceGhost } from "../site/pupilSpaces";
import { ResourceSaveStatus } from "../site/ResourceSaveStatus";
import { EditorFoot } from "../site/EditorFoot";
import { EditorHint } from "../site/EditorHint";
import { useResourceFit } from "../site/useResourceFit";
import { copyPngToClipboard, downloadBlob } from "../export/clipboard";
import { copyWord, printPng, downloadImage, downloadEditable, downloadBoth } from "./export";
import { saveStorage, firstModel, type Startup } from "./storage";
import { TypeTheMaths } from "./TypeTheMaths";
import { StartFromStrip } from "../examples/StartFromStrip";
import { plainShapes as plainBars } from "../../packages/bar-model-core/src/plain";
import { workOut as workOutAnswers, type Reading } from "../../packages/bar-model-core/src/describe";
import { AnswerCopyToggle } from "../site/AnswerPreviewToggle";
import { Rows3, SlidersHorizontal } from "lucide-react";
import { RatioDialog } from "../ratio-table/RatioDialog";
import { ExampleGallery, ReturnToDiagram } from "../examples/ExampleGallery";
import { barLessonGallery } from "../examples/barLessonGallery";
import { LINE_WEIGHTS, LINE_WEIGHT_NAMES, type LineWeight } from "../../packages/envelope-core/src/house-style";
import { houseModel } from "./house";
import "./bar-model.css";
import "./bar-model-quick.css";
import { OptionsBox } from "../site/OptionsBox";
import { LiveText } from "../site/LiveText";
import { VisibilitySwitch } from "../site/VisibilitySwitch";
import { PupilSpaceHint } from "../site/LabelTargets";
import { FoldCard } from "../site/CardHelp";
import { Eye } from "lucide-react";
import { TARGET_TIP, TARGET_TIP_SPACE, commonVisibility, togglePupilSpace, visibilityStep, type Visibility } from "../editor-kit/visibility";
import "../site/settings-kit.css";
import { handleUndoKeys, useDocumentHistory, type History as DocumentHistory, redoLabel as redoStepName, undoLabel as undoStepName, operationLabel, stepName, exampleStep, isNoticeStep } from "../editor-kit";
import { downloadName } from "../export/filenames";
export type History = DocumentHistory<c.Envelope>;
type LabelTarget =
  | { kind: "section"; barId: string; partIds: string[]; slot: v3.Slot }
  | { kind: "name"; barId: string }
  | { kind: "title" };
type Draft =
  | { kind: "label"; target: LabelTarget; label: c.Label }
  | {
      kind: "caption";
      caption: v3.Envelope["document"]["captions"][number] & {
        format?: "maths" | "plain";
      };
      isNew: boolean;
    }
  | { kind: "structure"; barId: string; count: string; discard: boolean }
  | {
      kind: "part";
      barId: string;
      partId: string;
      weight: string;
      offset: string;
    }
  | {
      kind: "print";
      values: Record<
        "unitMm" | "barHeightMm" | "fontPt" | "titlePt" | "nameWidthMm",
        string
      >;
      autoName: boolean;
      lines: LineWeight;
    }
  | {
      kind: "move";
      from: { barId: string; partId: string; slot: v3.Slot };
      to: { barId: string; partId: string; slot: v3.Slot };
      mode: "copy" | "move";
      overwrite: boolean;
    };
const error = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** A label clicked on the drawing: one section's label in one place, or a bar's quantity name. */
type BoxTarget = { kind: "section"; barId: string; partId: string; slot: v3.Slot } | { kind: "name"; barId: string };
const boxKey = (t: BoxTarget) => (t.kind === "name" ? `name:${t.barId}` : `section:${t.barId}:${t.partId}:${t.slot}`);
/** A bracket or total clicked on the drawing, or several parts of one bar dragged across (change 6). */
type ShapeBox = { kind: "annotation"; id: string } | { kind: "parts"; barId: string; partIds: string[] };
const shapeKey = (t: ShapeBox) => (t.kind === "annotation" ? `annotation:${t.id}` : `parts:${t.barId}:${t.partIds.join(",")}`);
/** A bar's name as teachers read it: its printed name, or "Bar 2". */
const barName = (d: v3.Envelope["document"], barId: string) => {
  const i = d.bars.findIndex((b) => b.id === barId),
    name = i >= 0 ? c.visible(d.bars[i].name) : "";
  return name || `Bar ${i + 1}`;
};
/** One end of a bracket in words: "the end of Mia", "the start of part 3 of Bar 1". */
function endWords(d: v3.Envelope["document"], a: c.Anchor) {
  const bar = barName(d, a.barId);
  if (!("partId" in a)) return `the ${a.edge === "bar-end" ? "end" : "start"} of ${bar}`;
  const j = d.bars.find((b) => b.id === a.barId)?.parts.findIndex((p) => p.id === a.partId) ?? -1;
  return `the ${a.edge} of part ${j + 1} of ${bar}`;
}
/** What a bracket spans, in words. */
function spanWords(d: v3.Envelope["document"], a: v3.Annotation) {
  if (a.scope.kind === "whole") return `The whole of ${barName(d, a.scope.barId)}`;
  const { from, to } = a.scope;
  if ("partId" in from && "partId" in to && from.barId === to.barId && from.edge === "start" && to.edge === "end") {
    const parts = d.bars.find((b) => b.id === from.barId)!.parts,
      i = parts.findIndex((p) => p.id === from.partId) + 1,
      j = parts.findIndex((p) => p.id === to.partId) + 1;
    return i === j ? `Part ${i} of ${barName(d, from.barId)}` : `Parts ${i} to ${j} of ${barName(d, from.barId)}`;
  }
  return `From ${endWords(d, from)} to ${endWords(d, to)}`;
}
/** An empty blank is no label at all (every section has one), not a pupil space. */
/** The Start from strip (campaign change 3): the plain shapes, with short titles that fit one card. */
const START_SHORT: Record<string, string> = {
  sharing: "Sharing in a ratio",
  "equal-parts": "Equal parts",
  compare: "Two bars compared",
  "part-whole": "Part–whole",
  percentage: "Percentage bar",
};
const START_FROM = plainBars.map((s) => ({ id: `plain-${s.id}`, title: START_SHORT[s.id] ?? s.title, make: s.make, picture: () => c.renderSvg(s.make()) }));
const isEmpty = (l: c.Label) => l.state === "blank" && !l.text;
/** What pupils see of a label: a value prints; blank, ? and an answer line are pupil spaces; hidden is left out. */
const seesOf = (l: c.Label): Visibility => (l.state === "hidden" ? "omit" : l.state === "value" || isEmpty(l) ? "show" : "hidden");
const stateNames = {
  value: "Print label",
  blank: "Leave blank",
  question: "Question mark",
  line: "Answer line",
  hidden: "Hide saved answer",
};
function LabelFields({
  value,
  onChange,
}: {
  value: c.Label;
  onChange: (l: c.Label) => void;
}) {
  return (
    <>
      <label>
        Saved label
        <input
          value={value.text}
          maxLength={80}
          onChange={(ev) =>
            onChange({
              text: ev.target.value,
              state:
                value.state === "blank" && !value.text ? "value" : value.state,
            })
          }
        />
      </label>
      <label>
        Pupil display
        <select
          aria-label="Pupil display"
          value={value.state}
          onChange={(ev) =>
            onChange({ ...value, state: ev.target.value as c.Label["state"] })
          }
        >
          {Object.entries(stateNames).map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <p>
        Blank, answer-line, question and hidden displays retain the saved text.
        This editor never calculates answers.
      </p>
    </>
  );
}
export default function LessonBarModelPage({
  active = true,
  startup,
  storageKey,
  initialHistory,
}: {
  active?: boolean;
  startup: Startup;
  storageKey: string;
  initialHistory?: History;
}) {
  const documentHistory = useDocumentHistory<c.Envelope>(startup.envelope, {
      ...{ equals: (a, b) => c.canonical(a) === c.canonical(b) },
      from: initialHistory,
    }),
    { history, setHistory } = documentHistory,
    e = history.present;
  // Show answers (USE-16): the screen and the image downloads show the answers copy; editable files keep the model.
  const [view, setView] = useState<"pupil" | "answer">("pupil");
  const shown = useMemo(() => (view === "answer" ? c.forView(e, "answer", true) : e), [e, view]);
  const d = e.document,
    g = useMemo(() => c.layout(shown), [shown]);
  const lessonGeometry = g;
  const artwork = useMemo(() => c.renderSvg(shown), [shown]);
  const answersSaved = useMemo(() => c.hasHiddenAnswers(e), [e]);
  const [draft, setDraft] = useState<Draft | null>(null),
    [draftError, setDraftError] = useState(""),
    [message, setMessage] = useState(startup.message),
    // Shared save vocabulary: green only when nothing is waiting on a recovery choice.
    [saveState, setSaveState] = useState(
      startup.recovery === undefined
        ? "Saved on this device"
        : "Not saved on this device yet",
    );
  const [pending, setPending] = useState<{
      envelope: c.Envelope;
      title: string;
    } | null>(null),
    [recovery, setRecovery] = useState(startup.recovery),
    [conflict, setConflict] = useState(false);
  const [selectedBar, setSelectedBar] = useState(e.document.bars[0].id),
    [selectedParts, setSelectedParts] = useState<string[]>([]),
    [slot, setSlot] = useState<v3.Slot>("inside"),
    [fill, setFill] = useState<(typeof v3.fills)[number]>("neutral");
  const [comparisonLengths, setComparisonLengths] = useState(["5", "3"]),
    [count, setCount] = useState("5"),
    [ratio, setRatio] = useState("3:5"),
    [partitioned, setPartitioned] = useState(true),
    [menu, setMenu] = useState<MenuKind | false>(false),
    [busy, setBusy] = useState(false),
    [zoom, setZoom] = useState(0);
  const [shapeBox, setShapeBox] = useState<ShapeBox | null>(null),
    [shapeError, setShapeError] = useState(""),
    // The last Type the maths reading drawn, for its summary and the explicit work-it-out button.
    [reading, setReading] = useState<{ reading: Reading; typed: string; drawn: string } | null>(null),
    // Parts of one bar dragged across: the bar and the first and current part.
    drag = useRef<{ barId: string; from: number; to: number; moved: boolean } | null>(null),
    [dragRange, setDragRange] = useState<{ barId: string; ids: string[] } | null>(null);
  const expected = useRef(startup.expected),
    dirty = useRef(false),
    file = useRef<HTMLInputElement>(null),
    editor = useRef<HTMLDivElement>(null);
  const [labelBox, setLabelBox] = useState<BoxTarget | null>(null),
    [boxError, setBoxError] = useState(""),
    refusedBox = useRef(false),
    // This session's last pupil space (blank, ? or line) and shown state of each label, and the labels made pupil
    // spaces on purpose (typing then never makes them print).
    lastState = useRef(new Map<string, c.Label["state"]>());
  const blocked =
      !!draft ||
      (!!labelBox && !!boxError) ||
      !!pending ||
      recovery !== undefined ||
      conflict ||
      busy ||
      !active,
    guard = useRef(blocked);
  guard.current = blocked;
  const currentBar = d.bars.find((b) => b.id === selectedBar) ?? d.bars[0],
    chosen =
      currentBar?.parts.filter((p) => selectedParts.includes(p.id)) ?? [],
    selection = chosen.length ? chosen : (currentBar?.parts ?? []);
  const fit = useResourceFit(
      (g.width * 96) / 25.4,
      (g.height * 96) / 25.4,
      zoom,
      132,
      100,
    ),
    px = (fit.scale * 96) / 25.4,
    issue = useMemo(() => c.exportIssue(e), [e]);
  function commit(n: c.Envelope, label?: string) {
    const valid = c.validate(n);
    dirty.current = true;
    documentHistory.commit(valid, label);
    setMessage("");
  }
  function operation(ops: api.Operation[], label?: string) {
    if (guard.current) return false;
    try {
      commit(api.apply(e, ops), label ?? operationLabel(ops));
      return true;
    } catch (err) {
      setMessage(error(err));
      return false;
    }
  }
  /** One undoable change from a box beside the drawing; false (reason shown in the box) when refused. */
  function shapeOperation(ops: api.Operation[], label: string) {
    try {
      commit(api.apply(e, ops), label);
      setShapeError("");
      return true;
    } catch (err) {
      setShapeError(error(err));
      return false;
    }
  }
  function undo() {
    if (guard.current) return;
    dirty.current = true;
    documentHistory.undo();
  }
  function redo() {
    if (guard.current) return;
    dirty.current = true;
    documentHistory.redo();
  }
  function labelAt(t: BoxTarget, doc = d): c.Label | null {
    const bar = doc.bars.find((b) => b.id === t.barId);
    if (!bar) return null;
    if (t.kind === "name") return bar.name;
    const part = bar.parts.find((p) => p.id === t.partId);
    return part ? (part.labels[t.slot] ?? c.label()) : null;
  }
  const labelOps = (t: BoxTarget, label: c.Label): api.Operation[] =>
    t.kind === "name"
      ? [{ op: "set_quantity_name", barId: t.barId, label }]
      : [{ op: "set_section_labels", barId: t.barId, partIds: [t.partId], slot: t.slot, label }];
  /** One undo step for the box's label; false (with the reason shown) when it was refused. */
  function setBoxLabel(t: BoxTarget, label: c.Label, step: string) {
    try {
      commit(api.apply(e, labelOps(t, label)), step);
      setBoxError("");
      refusedBox.current = false;
      return true;
    } catch (err) {
      setBoxError(error(err));
      refusedBox.current = true;
      return false;
    }
  }
  /** The memory of each label's pupil space belongs to one model: a new model, a file or a recovery starts it again. */
  function forgetLabelStates() {
    lastState.current.clear();
  }
  function stateFor(key: string, l: c.Label, v: Visibility): c.Label["state"] {
    const now = seesOf(l);
    if (now === v) return l.state;
    lastState.current.set(`${key}:${now}`, l.state);
    return v === "omit" ? "hidden" : (lastState.current.get(`${key}:${v}`) ?? (v === "show" ? "value" : "line"));
  }
  const allTargets = (): BoxTarget[] =>
    d.bars.flatMap((b) => [
      ...(isEmpty(b.name) ? [] : [{ kind: "name" as const, barId: b.id }]),
      ...b.parts.flatMap((p) => v3.slots.filter((slotName) => p.labels[slotName] && !isEmpty(p.labels[slotName]!)).map((slotName) => ({ kind: "section" as const, barId: b.id, partId: p.id, slot: slotName }))),
    ]);
  /** What pupils see of several labels, as one undo step. */
  function setSees(targets: BoxTarget[], v: Visibility, what: string) {
    if (guard.current) return;
    const ops = targets.flatMap((t) => {
      const l = labelAt(t);
      if (!l || seesOf(l) === v) return [];
      return labelOps(t, { ...l, state: stateFor(boxKey(t), l, v) });
    });
    if (!ops.length) return;
    try {
      commit(api.apply(e, ops), visibilityStep(v, what));
    } catch (err) {
      setMessage(error(err));
    }
  }
  function openBox(t: BoxTarget) {
    if (guard.current || refusedBox.current) return;
    setShapeBox(null);
    setLabelBox(t);
    setBoxError("");
  }
  function openShape(t: ShapeBox) {
    if (guard.current || refusedBox.current) return;
    setLabelBox(null);
    setShapeError("");
    setShapeBox(t);
  }
  /** A new bracket over parts of one bar, opened at once for its label (NUM-06). */
  function braceParts(barId: string, partIds: string[], placement: "above" | "below") {
    const bar = d.bars.find((b) => b.id === barId)!,
      ids = bar.parts.filter((p) => partIds.includes(p.id)).map((p) => p.id),
      id = freshId("bracket");
    const whole = ids.length === bar.parts.length;
    const annotation: v3.Annotation = {
      id,
      scope: whole
        ? { kind: "whole", barId }
        : { kind: "range", from: { barId, partId: ids[0], edge: "start" }, to: { barId, partId: ids.at(-1)!, edge: "end" } },
      label: c.label(),
      decoration: "brace",
      placement,
    };
    // The new bracket's click target is drawn by this change, so its box opens once it is there.
    if (shapeOperation([{ op: "set_annotation", annotation }], `add a bracket ${placement} ${barName(d, barId)}`)) {
      setShapeBox(null);
      setTimeout(() => setShapeBox({ kind: "annotation", id }), 0);
    }
  }
  function toggleLabel(t: BoxTarget, what: string) {
    const l = labelAt(t);
    if (l) setSees([t], togglePupilSpace(seesOf(l)), what);
  }
  const sectionTargets = allTargets().filter((t) => t.kind === "section"),
    nameTargets = allTargets().filter((t) => t.kind === "name"),
    spaceCount = allTargets().filter((t) => seesOf(labelAt(t)!) === "hidden").length;
  // The honest answer model (change 1): a pupil space is answered when its text is saved under the blank, ? or line.
  const isSpace = (l: c.Label | null | undefined) => !!l && seesOf(l) === "hidden",
    isAnswered = (l: c.Label | null | undefined) => !!l && l.text.trim() !== "",
    ghostOf = (l: c.Label | null | undefined) => pupilSpaceGhost(isSpace(l), isAnswered(l)),
    tally = countPupilSpaces([...allTargets().map((t) => labelAt(t)), ...d.annotations.map((a) => a.label)], isSpace, isAnswered);
  function start(n: Draft) {
    if (guard.current) return;
    setLabelBox(null);
    setDraftError("");
    setDraft(n);
  }
  function editSection(barId: string, partId: string, position: v3.Slot = slot) {
    if (!d) return;
    const p = d.bars
      .find((b) => b.id === barId)!
      .parts.find((p) => p.id === partId)!;
    setSelectedBar(barId);
    setSelectedParts([partId]);
    setSlot(position);
    start({
      kind: "label",
      target: { kind: "section", barId, partIds: [partId], slot: position },
      label: structuredClone(p.labels[position] ?? c.label()),
    });
  }
  function freshId(prefix: string) {
    const ids = new Set(
      d
        ? [
            ...d.bars.flatMap((b) => [b.id, ...b.parts.map((p) => p.id)]),
            ...d.annotations.map((a) => a.id),
            ...d.captions.map((c) => c.id),
          ]
        : [],
    );
    let i = 1;
    while (ids.has(`${prefix}${i}`)) i++;
    return `${prefix}${i}`;
  }
  function applyDraft() {
    if (!draft || recovery !== undefined || conflict || !active) return;
    try {
      let ops: api.Operation[] = [];
      switch (draft.kind) {
        case "label": {
          const t = draft.target;
          ops =
            t.kind === "section"
              ? [
                  {
                    op: "set_section_labels",
                    barId: t.barId,
                    partIds: t.partIds,
                    slot: t.slot,
                    label: draft.label,
                  },
                ]
              : t.kind === "name"
                ? [
                    {
                      op: "set_quantity_name",
                      barId: t.barId,
                      label: draft.label,
                    },
                  ]
                : [{ op: "set_title", label: draft.label }];
          break;
        }
        case "caption":
          ops = [
            {
              op: draft.isNew ? "add_caption" : "update_caption",
              caption: draft.caption,
            },
          ];
          break;
        case "structure":
          ops = [
            {
              op: "equal_sections",
              barId: draft.barId,
              count: Number(draft.count),
              discardContent: draft.discard,
            },
          ];
          break;
        case "part":
          ops = [
            {
              op: "set_relative_length",
              barId: draft.barId,
              partId: draft.partId,
              weight: draft.weight,
            },
            { op: "set_alignment", barId: draft.barId, offset: draft.offset },
          ];
          break;
        case "print": {
          if (
            Object.entries(draft.values).some(
              ([key, value]) =>
                !(draft.autoName && key === "nameWidthMm") && !value.trim(),
            )
          )
            throw Error(
              "Enter every print measurement, or Cancel. Empty measurements have not been saved.",
            );
          const presentation: Partial<v3.Envelope["document"]["presentation"]> =
            Object.fromEntries(
              Object.entries(draft.values).map(([key, value]) => [
                key,
                Number(value),
              ]),
            );
          if (draft.autoName) delete presentation.nameWidthMm;
          // Undefined clears a saved bold setting: normal lines are never written.
          presentation.lines = draft.lines === "bold" ? "bold" : undefined;
          ops = [
            { op: "set_presentation", presentation, autoName: draft.autoName },
          ];
          break;
        }
        case "move":
          ops = [
            {
              op: "move_or_copy_label",
              from: draft.from,
              to: draft.to,
              mode: draft.mode,
              overwrite: draft.overwrite,
            },
          ];
          break;
      }
      const next = api.apply(e, ops);
      commit(next);
      setDraft(null);
      setDraftError("");
      editor.current?.focus();
    } catch (err) {
      setDraftError(error(err));
    }
  }
  useEffect(() => {
    if (!dirty.current || recovery !== undefined || conflict)
      return;
    try {
      expected.current = saveStorage(
        localStorage,
        storageKey,
        expected.current,
        e,
      );
      dirty.current = false;
      setSaveState("Saved on this device");
    } catch (err) {
      setSaveState(error(err));
      if (error(err).startsWith("Another tab")) setConflict(true);
    }
  }, [e, storageKey, recovery, conflict]);
  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (event.key === storageKey && event.newValue !== expected.current) {
        setConflict(true);
        setSaveState(
          "Another tab changed saved work; original versions protected",
        );
      }
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, [storageKey]);
  useEffect(() => {
    if (!active) return;
    const keys = (event: KeyboardEvent) => {
      if (
        (event.target as HTMLElement).closest(
          "input,textarea,select,[contenteditable=true]",
        )
      )
        return;
      if (handleUndoKeys(event, { undo, redo })) return;
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  useEffect(() => {
    if (!active) return;
    const changed = () => {
      if (!location.hash.startsWith("#bar-model=")) return;
      if (guard.current) {
        setMessage(
          "Finish or cancel the current edit before opening this link. The current model is protected.",
        );
        return;
      }
      try {
        const envelope = api.parseLink(location.href);
        window.history.replaceState(
          {},
          "",
          location.pathname + location.search,
        );
        setPending({ envelope, title: "Open linked bar model?" });
      } catch (err) {
        setMessage(error(err));
      }
    };
    changed();
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, [active, blocked]);
  // Dragging across parts of one bar selects them; letting go opens their box (shade or brace these, NUM-06).
  useEffect(() => {
    const up = () => {
      const g0 = drag.current;
      if (!g0) return;
      setTimeout(() => {
        if (drag.current === g0) drag.current = null;
      }, 0);
      setDragRange(null);
      if (!g0.moved) return;
      const bar = d.bars.find((b) => b.id === g0.barId);
      if (!bar) return;
      const [a, b] = [Math.min(g0.from, g0.to), Math.max(g0.from, g0.to)];
      openShape({ kind: "parts", barId: bar.id, partIds: bar.parts.slice(a, b + 1).map((p) => p.id) });
    };
    window.addEventListener("pointerup", up);
    return () => window.removeEventListener("pointerup", up);
  });
  const drafting = draft !== null;
  useEffect(() => {
    if (drafting && active) {
      const panel = document.querySelector<HTMLElement>(".bm-draft");
      panel?.scrollIntoView({ block: "nearest" });
      panel?.querySelector<HTMLInputElement>("input,select")?.focus();
    }
  }, [drafting, active]);
  async function output(fn: () => Promise<unknown> | unknown, success = "") {
    if (guard.current || issue) return;
    setBusy(true);
    try {
      await fn();
      setMessage(success);
    } catch (err) {
      setMessage(error(err));
    } finally {
      setBusy(false);
    }
  }
  /**
   * An example, a worked version or Start again replaces the model as one undoable step, with no
   * confirm: the message says so and Undo puts the model back (NUM-11, campaign change 1).
   */
  function replace(envelope: c.Envelope, title: string, worked = false, label?: string) {
    if (guard.current) return;
    forgetLabelStates();
    setLabelBox(null);
    setShapeBox(null);
    // A typed reading belongs to the model it drew: a new model never takes its answers.
    setReading(null);
    // Start again is named as a reset step ("start a new model"), so it gets the toolbar's notice with Undo.
    const step = label ?? (worked ? "use worked version" : title ? exampleStep(title) : "start a new model");
    commit(envelope, step);
    setSelectedBar(envelope.document.bars[0].id);
    setSelectedParts([]);
    // An example or Start again already has the toolbar's notice with Undo: one notice, not two.
    if (!isNoticeStep(step)) setMessage(`${worked ? "Worked version" : title ? `“${title}”` : "A new model"} opened · Undo puts back your model`);
  }
  /** Type the maths: draw what was read, structure and labels only, as one undoable step. */
  function drawReading(r: Reading, typed: string) {
    if (guard.current) return;
    const drawn = houseModel(structuredClone(r.envelope));
    replace(drawn, "", false, "draw from typed maths");
    setReading({ reading: r, typed, drawn: JSON.stringify(c.validate(drawn).document) });
    setMessage(`Drew “${typed}” · bars and labels only · Undo puts back your model`);
  }
  // The work-out button is offered only while the model is still exactly the one the typed maths drew: any edit,
  // another model, a file or Start again takes it away, so old answers never go into a changed model.
  const readingCurrent = !!reading && reading.drawn === JSON.stringify(d);
  const workOutResult = useMemo(
    () => (readingCurrent && reading?.reading.workOut ? workOutAnswers(e, reading.reading.workOut) : null),
    [e, reading, readingCurrent],
  );
  const labelDraft =
    draft?.kind === "label"
      ? draft.label
      : draft?.kind === "caption"
        ? draft.caption.label
        : null;
  const updateLabel = (label: c.Label) =>
    setDraft((old) =>
      old?.kind === "label"
        ? { ...old, label }
        : old?.kind === "caption"
          ? { ...old, caption: { ...old.caption, label } }
          : old,
    );
  // The Bars card (campaign change 3): a name and equal parts per bar, add a bar, and the total.
  const totalAnnotation = d.annotations.find((a) => a.scope.kind === "whole"),
    totalCaption = totalAnnotation ? undefined : d.captions.find((x) => /^total\b/i.test(x.label.text)),
    totalText = totalAnnotation?.label.text ?? totalCaption?.label.text ?? "",
    [totalWhere, setTotalWhere] = useState(""),
    where =
      totalAnnotation && totalAnnotation.scope.kind === "whole"
        ? `${totalAnnotation.placement === "below" ? "below" : "above"}:${totalAnnotation.scope.barId}`
        : totalCaption
          ? "caption"
          : totalWhere && (totalWhere === "caption" || d.bars.some((b) => totalWhere.endsWith(`:${b.id}`)))
            ? totalWhere
            : d.bars.length === 1
              ? `below:${d.bars[0].id}`
              : "caption";
  /** Operations that put the total `text` at `place` ("above:b1", "below:b1" or "caption"), replacing the old one. */
  function totalOps(text: string, place: string, keep?: c.Label): api.Operation[] {
    const ops: api.Operation[] = [];
    if (totalAnnotation) ops.push({ op: "remove_annotation", annotationId: totalAnnotation.id });
    if (totalCaption) ops.push({ op: "remove_caption", captionId: totalCaption.id });
    if (!text.trim()) return ops;
    const label = keep ? { ...keep, text } : c.label(text);
    if (place === "caption")
      ops.push({ op: "add_caption", caption: { id: totalCaption?.id ?? freshId("caption"), label, alignment: "left", format: "plain" } });
    else {
      const [placement, barId] = place.split(":") as ["above" | "below", string];
      ops.push({ op: "set_annotation", annotation: { ...(totalAnnotation ?? {}), id: totalAnnotation?.id ?? freshId("total"), scope: { kind: "whole", barId }, label, decoration: totalAnnotation?.decoration ?? "brace", placement } });
    }
    return ops;
  }
  function removeLastPart(barId: string) {
    const bar = d.bars.find((b) => b.id === barId)!,
      p = bar.parts.at(-1)!;
    const ops: api.Operation[] = [{ op: "remove_part", barId, partId: p.id, discardSpans: true }];
    const holds =
      Object.values(p.labels).some((l) => l && !isEmpty(l)) ||
      d.annotations.some((a) => a.scope.kind === "range" && [a.scope.from, a.scope.to].some((x) => "partId" in x && x.partId === p.id));
    if (!holds) return void operation(ops, `remove a part from ${barName(d, barId)}`);
    try {
      setPending({ envelope: api.apply(e, ops), title: `Remove the last part of ${barName(d, barId)}? Its labels and any bracket ending on it go too. Undo puts them back.` });
    } catch (err) {
      setMessage(error(err));
    }
  }
  const partCount = d.bars.reduce((n, b) => n + b.parts.length, 0);
  const barsSummary = `${d.bars.length === 1 ? "1 bar" : `${d.bars.length} bars`} · ${d.bars.map((b) => `${barName(d, b.id)}: ${b.parts.length} ${b.parts.length === 1 ? "part" : "parts"}`).join(", ")}${totalText ? ` · total ${totalText.replace(/^total:?\s*/i, "")}` : ""}`;
  const moreSummary = [
    d.presentation.output === "colour" ? "Colour" : "Grey",
    `${d.annotations.length} ${d.annotations.length === 1 ? "bracket" : "brackets"}`,
    d.captions.length ? `${d.captions.length} working ${d.captions.length === 1 ? "line" : "lines"}` : "",
    `${d.presentation.unitMm} mm a part`,
    "lengths, title, print sizes",
  ]
    .filter(Boolean)
    .join(" · ");
  const barsCard = (
    <div className="bm-bars">
      <div className="bm-bars-head" aria-hidden="true">
        <span>Bar name</span>
        <span>Equal parts</span>
      </div>
      {d.bars.map((b, i) => (
        <div className="bm-bars-row" key={b.id}>
          <LiveText
            key={`${b.id}:${b.name.state}`}
            label={`Name of bar ${i + 1}`}
            value={b.name.text}
            onCommit={(text) => operation([{ op: "set_quantity_name", barId: b.id, label: { text, state: isEmpty(b.name) || !text ? (text ? "value" : "blank") : b.name.state } }], `name bar ${i + 1}`)}
          />
          <span className="bm-stepper" role="group" aria-label={`Parts in ${barName(d, b.id)}`}>
            <button type="button" aria-label={`One part fewer in ${barName(d, b.id)}`} disabled={blocked || b.parts.length <= 1} onClick={() => removeLastPart(b.id)}>
              −
            </button>
            <output aria-live="polite">{b.parts.length}</output>
            <button
              type="button"
              aria-label={`One more part in ${barName(d, b.id)}`}
              disabled={blocked || b.parts.length >= 24 || partCount >= 96}
              onClick={() =>
                operation(
                  [{ op: "append_section", barId: b.id, part: { id: freshId("section"), weight: b.parts.at(-1)!.weight, labels: { inside: c.label() }, fill: "none" } }],
                  `add a part to ${barName(d, b.id)}`,
                )
              }
            >
              +
            </button>
          </span>
        </div>
      ))}
      <button
        type="button"
        className="bm-bars-add"
        disabled={blocked || d.bars.length >= 6 || partCount > 94}
        onClick={() => {
          const id = freshId("bar");
          operation(
            [{ op: "append_bar", bar: { id, name: c.label(), offset: "0", parts: [1, 2].map((n) => ({ id: `${id}p${n}`, weight: "1", labels: { inside: c.label() }, fill: "none" as const })) } }],
            "add a bar",
          );
        }}
      >
        + Add a bar
      </button>
      <div className="bm-bars-total">
        <label>
          Total
          <LiveText
            key={`total:${totalAnnotation?.id ?? totalCaption?.id ?? "none"}`}
            label="Total"
            value={totalText}
            onCommit={(text) => (text === totalText ? true : operation(totalOps(text, where, totalAnnotation?.label ?? totalCaption?.label), text ? "set the total" : "remove the total"))}
          />
        </label>
        <label>
          Where
          <select
            aria-label="Where the total goes"
            value={where}
            disabled={blocked}
            onChange={(ev) => {
              setTotalWhere(ev.target.value);
              if (totalText) operation(totalOps(totalText, ev.target.value, totalAnnotation?.label ?? totalCaption?.label), "move the total");
            }}
          >
            {d.bars.flatMap((b) => [
              <option key={`above:${b.id}`} value={`above:${b.id}`}>
                Bracket above {barName(d, b.id)}
              </option>,
              <option key={`below:${b.id}`} value={`below:${b.id}`}>
                Bracket below {barName(d, b.id)}
              </option>,
            ])}
            <option value="caption">A line under the model</option>
          </select>
        </label>
      </div>
      <p className="bm-bars-hint">Click a part on the drawing to type in it. Double-click it for a pupil space. Drag across parts to shade or bracket them.</p>
    </div>
  );
  const titleNote = useTitleNote({ active, about: aboutOf(e), disabled: blocked, onSave: (about) => commit(withAbout(e, about), TITLE_NOTE_STEP) });
  const worked = useWorkedNotes({ active, notes: workedOf(e), size: answerSize(c.renderSvg(c.forView(e, "answer"))), disabled: blocked, onSave: (notes) => commit(withWorkedNotes(e, notes), WORKED_STEP) });
  return (
    <div className="app-shell booklet-editor bm-editor bm-v2">
      <main
        className="main-content"
        id={active ? "main-content" : undefined}
        tabIndex={-1}
      >
        <PageHeading
          title="Bar modelling"
          description="Build simple part-whole, comparison, fraction and ratio models."
        >
          <ResourceSaveStatus
            text={saveState}
            state={
              saveState === "Not saved on this device yet"
                ? "pending"
                : undefined
            }
          />
        </PageHeading>
        <section className="workspace">
          <Panel className="editor-card">
            <EditorToolbar
              examples={
                <ExampleGallery
                  examples={barLessonGallery}
                  active={active}
                  disabled={blocked}
                  onUse={(resource, title) => replace(resource, title)}
                  onWorked={(resource) => replace(resource, "", true)}
                />
              }
              canUndo={!blocked && !!history.past.length}
              undoLabel={undoStepName(history)}
              resetStep={history.resetStep}
              active={active}
              redoLabel={redoStepName(history)}
              canRedo={!blocked && !!history.future.length}
              onUndo={undo}
              onRedo={redo}
              onReset={() => replace(firstModel(), "")}
              resetDisabled={blocked}
              exportDisabled={blocked || !!issue}
              answers={
                // The status line says which copy is showing; Download offers either copy whatever the screen shows.
                <AnswerCopyToggle
                  checked={view === "answer"}
                  disabled={blocked}
                  noAnswers={answersSaved ? undefined : "No answers saved yet: make a pupil space that keeps its answer."}
                  onChange={(checked) => setView(checked ? "answer" : "pupil")}
                />
              }
              menuDisabled={blocked}
              busy={busy}
              onCopy={() => void output(() => copyWord(shown), "Copied for Word")}
              onCopyClipboard={() =>
                void output(
                  () => copyPngToClipboard(() => printPng(shown)),
                  "Image copied",
                )
              }
              menuOpen={menu}
              onMenuChange={setMenu}
              menuId="bar-model-v2-files"
            />
            <EditorDownloadMenu
              wordHelp
              id="bar-model-v2-files"
              open={menu}
              active={active}
              onClose={() => setMenu(false)}
              onMessage={setMessage}
              onBusyChange={setBusy}
              actions={diagramFileMenu({
                about: titleNote.item,
                worked: worked.item,
                // The plain items are the pupil copy and the answers group the answers copy, whatever the screen shows.
                svg: { action: () => downloadImage(e, "svg"), disabled: blocked || !!issue, success: "SVG download started." },
                png: { action: () => downloadImage(e, "png"), disabled: blocked || !!issue, success: "PNG download started." },
                pdf: { action: () => downloadImage(e, "pdf"), disabled: blocked || !!issue, success: "PDF download started." },
                answers: {
                  note: answersCopyNote(tally),
                  svg: { action: () => downloadImage(c.forView(e, "answer", true), "svg", true), disabled: blocked || !!issue, success: "Answers SVG download started." },
                  png: { action: () => downloadImage(c.forView(e, "answer", true), "png", true), disabled: blocked || !!issue, success: "Answers PNG download started." },
                  pdf: { action: () => downloadImage(c.forView(e, "answer", true), "pdf", true), disabled: blocked || !!issue, success: "Answers PDF download started." },
                },
                both: { action: () => downloadBoth(e), disabled: blocked || !!issue, success: "Pupil and answers ZIP download started." },
                save: {
                  action: () => downloadEditable(e),
                  disabled: blocked,
                },
                open: {
                  action: () => file.current?.click(),
                  disabled: blocked,
                },
                link: {
                  action: () =>
                    navigator.clipboard.writeText(
                      pathLink(api.editorLink(e, location.origin)),
                    ),
                  disabled: blocked || !!issue,
                },
              })}
            />
            {titleNote.dialog}
            {worked.dialog}
            <input
              ref={file}
              hidden
              type="file"
              accept=".json,application/json"
              aria-label="Open bar model file"
              onChange={async (ev) => {
                const f = ev.target.files?.[0];
                ev.target.value = "";
                if (!f || guard.current) return;
                try {
                  if (f.size > 32768)
                    throw Error("Editable file exceeds 32 KiB.");
                  const parsed = c.parseFile(await f.text());
                  if (!guard.current)
                    setPending({
                      envelope: parsed,
                      title: "Open editable model?",
                    });
                } catch (err) {
                  setMessage(error(err));
                }
              }}
            />
            <StartFromStrip
              tool="bar-model"
              examples={[]}
              ids={[]}
              lead={START_FROM}
              current={d.sourceId}
              disabled={blocked}
              onUse={(envelope, title) => replace(houseModel(envelope), title)}
            />
            <div ref={fit.ref} className="bm-scroll editor-stage">
              <div
                className="bm-stage"
                style={{ width: g.width * px, minHeight: g.height * px }}
              >
                <div
                  className="bm-resource"
                  ref={editor}
                  tabIndex={-1}
                  style={{ width: g.width * px, height: g.height * px }}
                >
                  <div
                    className="bm-art"
                    dangerouslySetInnerHTML={{ __html: artwork }}
                  />
                  {lessonGeometry.rows.map((r, i) => (
                      <div key={r.bar.id}>
                        <button
                          className={`bm-hit ${ghostOf(labelAt({ kind: "name", barId: r.bar.id })).className}`}
                          data-missing-answer={ghostOf(labelAt({ kind: "name", barId: r.bar.id }))["data-missing-answer"]}
                          disabled={blocked}
                          aria-label={`Edit quantity name for bar ${i + 1}`}
                          data-options-anchor
                          data-bm-target={`name:${r.bar.id}`}
                          title={seesOf(r.bar.name) === "hidden" ? TARGET_TIP_SPACE : TARGET_TIP}
                          onDoubleClick={() => toggleLabel({ kind: "name", barId: r.bar.id }, `name of bar ${i + 1}`)}
                          style={{
                            left: 0,
                            top: r.y * px,
                            width: Math.max(4, lessonGeometry.gutter) * px,
                            height: r.height * px,
                          }}
                          onClick={() => openBox({ kind: "name", barId: r.bar.id })}
                        />
                        {r.parts.flatMap((p, j) =>
                          v3.slots
                            .filter((s) => s === "inside" || p.part.labels[s])
                            .map((s) => (
                              <button
                                key={`${p.part.id}-${s}`}
                                data-missing-answer={ghostOf(labelAt({ kind: "section", barId: r.bar.id, partId: p.part.id, slot: s }))["data-missing-answer"]}
                                className={`bm-hit ${ghostOf(labelAt({ kind: "section", barId: r.bar.id, partId: p.part.id, slot: s })).className}${s === "inside" && ((dragRange?.barId === r.bar.id && dragRange.ids.includes(p.part.id)) || (shapeBox?.kind === "parts" && shapeBox.barId === r.bar.id && shapeBox.partIds.includes(p.part.id))) ? " bm-hit--range" : ""}`}
                                onPointerDown={(ev) => {
                                  if (s !== "inside" || blocked || ev.button !== 0) return;
                                  drag.current = { barId: r.bar.id, from: j, to: j, moved: false };
                                }}
                                onPointerEnter={() => {
                                  const g0 = drag.current;
                                  if (s !== "inside" || !g0 || g0.barId !== r.bar.id || g0.to === j) return;
                                  g0.to = j;
                                  g0.moved = true;
                                  const [a, b] = [Math.min(g0.from, j), Math.max(g0.from, j)];
                                  setDragRange({ barId: r.bar.id, ids: r.parts.slice(a, b + 1).map((x) => x.part.id) });
                                }}
                                disabled={blocked}
                                aria-label={`Edit bar ${i + 1} section ${j + 1} ${s} label`}
                                data-options-anchor
                                data-bm-target={`section:${r.bar.id}:${p.part.id}:${s}`}
                                title={seesOf(p.part.labels[s] ?? c.label()) === "hidden" ? TARGET_TIP_SPACE : TARGET_TIP}
                                onDoubleClick={() => toggleLabel({ kind: "section", barId: r.bar.id, partId: p.part.id, slot: s }, `bar ${i + 1} section ${j + 1} label`)}
                                style={{
                                  left: p.x * px,
                                  top:
                                    (s === "inside"
                                      ? r.y
                                      : s === "above"
                                        ? r.y - r.aboveSection - 1
                                        : r.y + r.height + 1) * px,
                                  width: p.width * px,
                                  height:
                                    (s === "inside"
                                      ? v3.effectiveBarHeight(e)
                                      : Math.max(
                                          g.font * 1.2,
                                          s === "above"
                                            ? r.aboveSection
                                            : r.belowSection,
                                        )) * px,
                                }}
                                onClick={() => {
                                  if (drag.current?.moved) return;
                                  drag.current = null;
                                  setSelectedBar(r.bar.id);
                                  setSelectedParts([p.part.id]);
                                  setSlot(s);
                                  openBox({ kind: "section", barId: r.bar.id, partId: p.part.id, slot: s });
                                }}
                              />
                            )),
                        )}
                      </div>
                    ))}
                  {lessonGeometry.annotations.map((a) => (
                      <button
                        key={a.annotation.id}
                        className={`bm-hit ${ghostOf(d.annotations.find((x) => x.id === a.annotation.id)?.label).className}`}
                        data-missing-answer={ghostOf(d.annotations.find((x) => x.id === a.annotation.id)?.label)["data-missing-answer"]}
                        disabled={blocked}
                        data-options-anchor
                        data-bm-target={`annotation:${a.annotation.id}`}
                        title={TARGET_TIP}
                        aria-label={`Edit ${a.annotation.decoration === "none" ? "label" : "bracket"} ${c.visible(a.annotation.label) ? `“${c.visible(a.annotation.label)}”` : `over ${spanWords(d, a.annotation).toLowerCase()}`}`}
                        onDoubleClick={() => {
                          // The saved bracket, never the answers-copy one on screen.
                          const saved = d.annotations.find((x) => x.id === a.annotation.id);
                          if (!saved || blocked) return;
                          const l = saved.label;
                          const v = togglePupilSpace(seesOf(l));
                          shapeOperation([{ op: "set_annotation", annotation: { ...saved, label: { ...l, state: stateFor(`annotation:${saved.id}`, l, v) } } }], visibilityStep(v, "bracket label"));
                        }}
                        style={{
                          left: Math.min(a.x1, a.textLeft) * px,
                          top: (a.textY - a.labelHeight / 2 - 1) * px,
                          width:
                            Math.max(a.x2 - a.x1, a.textRight - a.textLeft) *
                            px,
                          height: Math.max(4, a.labelHeight + 2) * px,
                        }}
                        onClick={() => openShape({ kind: "annotation", id: a.annotation.id })}
                      />
                    ))}
                </div>
                {currentBar && (
                  <div
                    className="bm-side-controls"
                    style={{
                      top: Math.max(
                        4,
                        24 +
                          (g.rows.find((r) => r.bar.id === currentBar.id)?.y ??
                            0) *
                            px,
                      ),
                    }}
                  >
                    <button
                      disabled={blocked || currentBar.parts.length >= 24}
                      onClick={() =>
                        operation([
                          {
                            op: "append_section",
                            barId: currentBar.id,
                            part: {
                              id: freshId("section"),
                              weight: "1",
                              labels: { inside: c.label() },
                              fill: "none",
                            },
                          },
                        ])
                      }
                    >
                      + Section
                    </button>
                    <button
                      disabled={blocked || currentBar.parts.length <= 1}
                      onClick={() => {
                        const p = currentBar.parts.at(-1)!;
                        try {
                          setPending({
                            envelope: api.apply(e, [
                              {
                                op: "remove_part",
                                barId: currentBar.id,
                                partId: p.id,
                                discardSpans: true,
                              },
                            ]),
                            title:
                              "Remove last section and its fixed annotations? Saved labels on this section will be discarded. Undo restores them.",
                          });
                        } catch (err) {
                          setMessage(error(err));
                        }
                      }}
                    >
                      − Section
                    </button>
                  </div>
                )}
              </div>
            </div>
            <EditorFoot
              zoom={zoom}
              onZoom={setZoom}
              scale={fit.scale}
              size={<CopyStatus teacher={view === "answer"} count={tally} width={g.width / 10} height={g.height / 10} />}
              status={message}
              hint={
                <EditorHint tool="bar-model">
                  Click a bar name, section label or note on the model to edit it.
                </EditorHint>
              }
            />
            {issue && <p role="alert">{issue}</p>}
            {c.warnings(e).map((w) => (
              <p key={w}>{w}</p>
            ))}
          </Panel>
          <div className="inspector-stack md-kit md-kit--one">
            <ReturnToDiagram />
            {/* One column (the usability pilot): what pupils see first; a clicked label opens its box beside the
                drawing. */}
            <div className="md-kit-cards">
            <div>
            <TypeTheMaths
              disabled={blocked}
              drawn={readingCurrent ? (reading?.reading.summary ?? "") : ""}
              workOut={reading?.reading.workOut && workOutResult ? reading.reading.workOut : null}
              onDraw={drawReading}
              onWorkOut={() => {
                if (!workOutResult || guard.current) return;
                commit(workOutResult, reading!.reading.workOut!.button.toLowerCase());
                setMessage("Saved as answers in pupil spaces · Show answers to check them · Undo puts it back");
              }}
            />
            <FoldCard tool="bar-model" title="What pupils see" icon={Eye} defaultOpen summary={spaceCount ? `${spaceCount} pupil ${spaceCount === 1 ? "space" : "spaces"}` : "Every label shows"} help="Each label prints, leaves a pupil space (empty, ? or an answer line) or is left out. Click a label on the drawing for its own choice.">
              {(
                [
                  ["Section labels", sectionTargets],
                  ["Quantity names", nameTargets],
                ] as const
              ).map(([group, ts]) => (
                <VisibilitySwitch
                  key={group}
                  name={group}
                  caption={group}
                  disabled={blocked}
                  value={commonVisibility(ts.map((t) => seesOf(labelAt(t)!))) ?? "show"}
                  help={{ hidden: "Pupils see a space, a ? or an answer line. The text stays saved." }}
                  onChange={(v) => setSees(ts, v, group.toLowerCase())}
                />
              ))}
              <PupilSpaceHint count={spaceCount} disabled={blocked} onClear={() => setSees(allTargets().filter((t) => seesOf(labelAt(t)!) === "hidden"), "show", "pupil spaces")}>
                Double-click a label on the drawing for a pupil space.
              </PupilSpaceHint>
            </FoldCard>
            {(recovery !== undefined || conflict) && (
              <Panel>
                <div
                  className="bm-settings"
                  role="region"
                  aria-label="Recovery"
                >
                  <h2>Choose saved work</h2>
                  <p>
                    {recovery !== undefined
                      ? "The original bytes are protected. Download them before choosing a new model."
                      : "Another tab changed the saved model. Download both versions before choosing."}
                  </p>
                  <button
                    onClick={() =>
                      downloadBlob(
                        new Blob([recovery ?? expected.current ?? ""], {
                          type: "application/json",
                        }),
                        downloadName("bar-model", "json", { content: "saved", recovery: true }),
                      )
                    }
                  >
                    Download protected saved data
                  </button>
                  <button onClick={() => downloadEditable(e)}>
                    Download current editable model
                  </button>
                  {(recovery !== undefined || conflict) && (
                    <button
                      onClick={() => {
                        downloadBlob(
                          new Blob(
                            [
                              localStorage.getItem(storageKey) ??
                                recovery ??
                                "",
                            ],
                            { type: "application/json" },
                          ),
                          downloadName("bar-model", "json", { content: "original", recovery: true }),
                        );
                        expected.current = localStorage.getItem(storageKey);
                        setRecovery(undefined);
                        setConflict(false);
                        dirty.current = true;
                        setHistory((h) => ({ ...h }));
                      }}
                    >
                      Download original and use current model
                    </button>
                  )}
                </div>
              </Panel>
            )}
            {pending && active && (
              <RatioDialog
                title={pending.title}
                onCancel={() => setPending(null)}
                confirmLabel={
                  pending.title.startsWith("Open")
                    ? "Open bar model"
                    : "Use this model"
                }
                onConfirm={() => {
                  forgetLabelStates();
                  commit(pending.envelope, stepName(pending.title));
                  setSelectedBar(pending.envelope.document.bars[0].id);
                  setSelectedParts([]);
                  setPending(null);
                }}
              >
                <div
                  className="bm-choice-preview"
                  dangerouslySetInnerHTML={{
                    __html: c.renderSvg(pending.envelope),
                  }}
                />
              </RatioDialog>
            )}
            {labelBox && labelAt(labelBox) && (() => {
              const t = labelBox,
                l = labelAt(t)!,
                key = boxKey(t),
                sees = seesOf(l),
                bi = d.bars.findIndex((b) => b.id === t.barId),
                title =
                  t.kind === "name"
                    ? `Bar ${bi + 1} name`
                    : `Bar ${bi + 1}, section ${d.bars[bi].parts.findIndex((p) => p.id === t.partId) + 1} (${t.slot})`;
              return (
                <OptionsBox
                  anchor={document.querySelector<HTMLElement>(`[data-bm-target="${key}"]`)}
                  anchorKey={key}
                  bounds={document.querySelector<HTMLElement>(".editor-card")}
                  placeBy={document.querySelector<HTMLElement>(".bm-art")}
                  hidden={!active || !!pending}
                  title={title}
                  onClose={(how) => {
                    // Escape and Close leave a refused value unsaved; a press elsewhere keeps it, and the box, open.
                    if (how !== "away") {
                      setBoxError("");
                      refusedBox.current = false;
                    } else if (refusedBox.current) return;
                    setLabelBox(null);
                  }}
                >
                  <div className="bm-box">
                    <LiveText
                      key={key}
                      label="Label text"
                      value={l.text}
                      invalid={!!boxError}
                      onCommit={(text) =>
                        setBoxLabel(
                          t,
                          // A label with nothing in it yet prints what is typed; a pupil space made on purpose stays one.
                          { text, state: isEmpty(l) ? "value" : l.state },
                          `edit ${title.toLowerCase()}`,
                        )
                      }
                      onRevert={() => {
                        setBoxError("");
                        refusedBox.current = false;
                      }}
                    />
                    <VisibilitySwitch
                      name="What pupils see"
                      caption="What pupils see"
                      value={sees}
                      disabled={!!boxError}
                      help={{ hidden: "Pupils see a space, a ? or an answer line. The text stays saved." }}
                      onChange={(v) => setBoxLabel(t, { ...l, state: stateFor(key, l, v) }, visibilityStep(v, title.toLowerCase()))}
                    />
                    {sees === "hidden" && (
                      <label>
                        Pupils see
                        <select
                          aria-label="Pupils see"
                          value={l.state}
                          disabled={!!boxError}
                          onChange={(ev) => setBoxLabel(t, { ...l, state: ev.target.value as c.Label["state"] }, `pupil space on ${title.toLowerCase()}`)}
                        >
                          <option value="line">An answer line</option>
                          <option value="question">A question mark</option>
                          <option value="blank">An empty space</option>
                        </select>
                      </label>
                    )}
                    {boxError && <p role="alert">{boxError}</p>}
                    {t.kind === "section" && t.slot === "inside" && (() => {
                      const part = d.bars[bi].parts.find((p) => p.id === t.partId)!;
                      return (
                        <div className="bm-box-more">
                          <label>
                            <input
                              type="checkbox"
                              checked={part.fill !== "none"}
                              disabled={!!boxError}
                              onChange={(ev) => operation([{ op: "set_fill", barId: t.barId, partIds: [t.partId], fill: ev.target.checked ? "neutral" : "none" }], ev.target.checked ? "shade a part" : "unshade a part")}
                            />
                            Shade this part
                          </label>
                          <span className="bm-box-row">
                            Bracket this part:
                            <button type="button" disabled={!!boxError} onClick={() => braceParts(t.barId, [t.partId], "above")}>Above</button>
                            <button type="button" disabled={!!boxError} onClick={() => braceParts(t.barId, [t.partId], "below")}>Below</button>
                          </span>
                          <p>Drag across parts to shade or bracket several at once.</p>
                        </div>
                      );
                    })()}
                  </div>
                </OptionsBox>
              );
            })()}
            {shapeBox && (() => {
              const t = shapeBox,
                key = shapeKey(t);
              const close = () => {
                setShapeBox(null);
                setShapeError("");
              };
              if (t.kind === "parts") {
                const bar = d.bars.find((b) => b.id === t.barId);
                const parts = bar?.parts.filter((p) => t.partIds.includes(p.id)) ?? [];
                if (!bar || !parts.length) return null;
                const i = bar.parts.indexOf(parts[0]) + 1,
                  j = bar.parts.indexOf(parts.at(-1)!) + 1,
                  title = `${barName(d, bar.id)}, parts ${i} to ${j}`,
                  shaded = parts.every((p) => p.fill !== "none");
                return (
                  <OptionsBox
                    anchor={document.querySelector<HTMLElement>(`[data-bm-target="section:${bar.id}:${parts[0].id}:inside"]`)}
                    anchorKey={key}
                    focusField={false}
                    bounds={document.querySelector<HTMLElement>(".editor-card")}
                    placeBy={document.querySelector<HTMLElement>(".bm-art")}
                    hidden={!active || !!pending}
                    title={title}
                    onClose={close}
                  >
                    <div className="bm-box">
                      <label>
                        <input
                          type="checkbox"
                          checked={shaded}
                          onChange={(ev) => shapeOperation([{ op: "set_fill", barId: bar.id, partIds: parts.map((p) => p.id), fill: ev.target.checked ? "neutral" : "none" }], `${ev.target.checked ? "shade" : "unshade"} parts ${i} to ${j}`)}
                        />
                        Shade these parts
                      </label>
                      <span className="bm-box-row">
                        Bracket these parts:
                        <button type="button" onClick={() => braceParts(bar.id, parts.map((p) => p.id), "above")}>Above</button>
                        <button type="button" onClick={() => braceParts(bar.id, parts.map((p) => p.id), "below")}>Below</button>
                      </span>
                      {shapeError && <p role="alert">{shapeError}</p>}
                    </div>
                  </OptionsBox>
                );
              }
              const a = d.annotations.find((x) => x.id === t.id);
              if (!a) return null;
              const l = a.label,
                sees = seesOf(l),
                isBracket = a.decoration !== "none",
                title = isBracket ? "Bracket" : "Label",
                set = (next: v3.Annotation, step: string) => shapeOperation([{ op: "set_annotation", annotation: next }], step);
              const ends = v3.endpoints(e, a),
                twoBars = ends.from.barId !== ends.to.barId;
              return (
                <OptionsBox
                  anchor={document.querySelector<HTMLElement>(`[data-bm-target="${key}"]`)}
                  anchorKey={key}
                  bounds={document.querySelector<HTMLElement>(".editor-card")}
                  placeBy={document.querySelector<HTMLElement>(".bm-art")}
                  hidden={!active || !!pending}
                  title={`${title}: ${spanWords(d, a).replace(/^./, (x) => x.toLowerCase())}`}
                  onClose={(how) => {
                    if (how === "away" && shapeError) return;
                    close();
                  }}
                >
                  <div className="bm-box">
                    <LiveText
                      key={key}
                      label="Label text"
                      value={l.text}
                      invalid={!!shapeError}
                      onCommit={(text) => set({ ...a, label: { text, state: isEmpty(l) ? "value" : l.state } }, `edit the ${title.toLowerCase()} label`)}
                      onRevert={() => setShapeError("")}
                    />
                    <VisibilitySwitch
                      name="What pupils see"
                      caption="What pupils see"
                      value={sees}
                      help={{ hidden: "Pupils see a space, a ? or an answer line. The text stays saved." }}
                      onChange={(v) => set({ ...a, label: { ...l, state: stateFor(key, l, v) } }, visibilityStep(v, `${title.toLowerCase()} label`))}
                    />
                    {sees === "hidden" && (
                      <label>
                        Pupils see
                        <select aria-label="Pupils see" value={l.state} onChange={(ev) => set({ ...a, label: { ...l, state: ev.target.value as c.Label["state"] } }, "change the pupil space")}>
                          <option value="line">An answer line</option>
                          <option value="question">A question mark</option>
                          <option value="blank">An empty space</option>
                        </select>
                      </label>
                    )}
                    <details className="bm-box-fold">
                      <summary>Bracket and position</summary>
                      <label>
                        Line
                        <select aria-label="Line" value={a.decoration} onChange={(ev) => set({ ...a, decoration: ev.target.value as v3.Annotation["decoration"] }, "change the bracket line")}>
                          <option value="brace">Curly bracket</option>
                          <option value="dimension">Measuring line</option>
                          <option value="none">No line (label only)</option>
                        </select>
                      </label>
                      <label>
                        Where
                        <select aria-label="Where" value={a.placement} onChange={(ev) => set({ ...a, placement: ev.target.value as v3.Annotation["placement"] }, "move the bracket")}>
                          <option value="above">Above the bar</option>
                          <option value="below">Below the bar</option>
                          {!twoBars && <option value="inside">Inside the bar (no line)</option>}
                          {(twoBars || a.placement === "between") && <option value="between">Between the bars</option>}
                        </select>
                      </label>
                      <label>
                        Spans
                        <select
                          aria-label="Spans"
                          value={a.scope.kind === "whole" ? `whole:${a.scope.barId}` : "current"}
                          onChange={(ev) => {
                            if (ev.target.value === "current") return;
                            set({ ...a, scope: { kind: "whole", barId: ev.target.value.slice(6) } }, "change what the bracket spans");
                          }}
                        >
                          {a.scope.kind === "range" && <option value="current">{spanWords(d, a)}</option>}
                          {d.bars.map((b) => (
                            <option key={b.id} value={`whole:${b.id}`}>
                              The whole of {barName(d, b.id)} (follows added parts)
                            </option>
                          ))}
                        </select>
                      </label>
                      <p>To bracket other parts, drag across them on the drawing.</p>
                    </details>
                    {shapeError && <p role="alert">{shapeError}</p>}
                    <button
                      type="button"
                      className="bm-box-remove"
                      onClick={() => {
                        if (shapeOperation([{ op: "remove_annotation", annotationId: a.id }], `remove the ${title.toLowerCase()}`)) close();
                      }}
                    >
                      Remove this {title.toLowerCase()}
                    </button>
                  </div>
                </OptionsBox>
              );
            })()}
            {draft && (
              <Panel>
                <form
                  className="bm-draft"
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    applyDraft();
                  }}
                  onKeyDown={(ev) => {
                    if (ev.key === "Escape") {
                      ev.preventDefault();
                      setDraft(null);
                      setDraftError("");
                    }
                  }}
                >
                  <h2>
                    Edit{" "}
                    {draft.kind === "label"
                      ? "label"
                      : draft.kind === "part"
                        ? "relative lengths"
                        : draft.kind === "print"
                          ? "print settings"
                          : draft.kind}
                  </h2>
                  {draft.kind === "label" &&
                    draft.target.kind === "section" && (
                      <p>
                        {draft.target.partIds.length} selected section(s),{" "}
                        {draft.target.slot} slot. This applies the literal label
                        once; it creates no continuing link.
                      </p>
                    )}
                  {labelDraft && (
                    <LabelFields value={labelDraft} onChange={updateLabel} />
                  )}
                  {draft.kind === "caption" && (
                    <>
                      {
                        <label>
                          Line format
                          <select
                            aria-label="Line format"
                            value={draft.caption.format ?? "maths"}
                            onChange={(ev) =>
                              setDraft({
                                ...draft,
                                caption: {
                                  ...draft.caption,
                                  format: ev.target.value as "maths" | "plain",
                                },
                              })
                            }
                          >
                            <option value="maths">
                              Maths — horizontal fractions
                            </option>
                            <option value="plain">
                              Plain text — literal slashes
                            </option>
                          </select>
                        </label>
                      }
                      <label>
                        Alignment
                        <select
                          aria-label="Alignment"
                          value={draft.caption.alignment}
                          onChange={(ev) =>
                            setDraft({
                              ...draft,
                              caption: {
                                ...draft.caption,
                                alignment: ev.target.value as
                                  | "left"
                                  | "centre"
                                  | "right",
                              },
                            })
                          }
                        >
                          {["left", "centre", "right"].map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}
                  {draft.kind === "structure" && (
                    <>
                      <label>
                        Number of equal sections
                        <input
                          type="number"
                          min={1}
                          max={24}
                          value={draft.count}
                          onChange={(ev) =>
                            setDraft({
                              ...draft,
                              count: ev.target.value,
                              discard: false,
                            })
                          }
                        />
                      </label>
                      <p>
                        Total relative length is preserved exactly. The shared
                        unit width and other bars stay as entered.
                      </p>
                      <ul>
                        {(() => {
                          try {
                            return api
                              .affectedContent(
                                e,
                                draft.barId,
                                Number(draft.count),
                              )
                              .map((s) => <li key={s}>{s}</li>);
                          } catch {
                            return <li>Choose a valid count.</li>;
                          }
                        })()}
                      </ul>
                      <label>
                        <input
                          type="checkbox"
                          checked={draft.discard}
                          onChange={(ev) =>
                            setDraft({ ...draft, discard: ev.target.checked })
                          }
                        />
                        Discard listed labels, fills and fixed annotations when
                        replacing sections
                      </label>
                    </>
                  )}
                  {draft.kind === "part" && (
                    <>
                      <label>
                        Relative length
                        <input
                          value={draft.weight}
                          onChange={(ev) =>
                            setDraft({ ...draft, weight: ev.target.value })
                          }
                        />
                      </label>
                      <label>
                        Bar offset in shared units
                        <input
                          value={draft.offset}
                          onChange={(ev) =>
                            setDraft({ ...draft, offset: ev.target.value })
                          }
                        />
                      </label>
                      <p>
                        Use exact integers, decimals or fractions. Printed
                        labels never determine lengths.
                      </p>
                    </>
                  )}
                  {draft.kind === "print" && (
                    <>
                      {(
                        ["unitMm", "barHeightMm", "fontPt", "titlePt"] as const
                      ).map((key) => (
                        <label key={key}>
                          {
                            {
                              unitMm: "Shared unit width (mm)",
                              barHeightMm: "Minimum bar height (mm)",
                              fontPt: "Label size (pt)",
                              titlePt: "Title size (pt)",
                            }[key]
                          }
                          <input
                            type="number"
                            value={draft.values[key]}
                            onChange={(ev) =>
                              setDraft({
                                ...draft,
                                values: {
                                  ...draft.values,
                                  [key]: ev.target.value,
                                },
                              })
                            }
                          />
                        </label>
                      ))}
                      <label>
                        <input
                          type="checkbox"
                          checked={draft.autoName}
                          onChange={(ev) =>
                            setDraft({ ...draft, autoName: ev.target.checked })
                          }
                        />
                        Automatic name gutter
                      </label>
                      <label>
                        Lines
                        <select
                          value={draft.lines}
                          onChange={(ev) =>
                            setDraft({
                              ...draft,
                              lines: ev.target.value as LineWeight,
                            })
                          }
                        >
                          {LINE_WEIGHTS.map((w) => (
                            <option key={w} value={w}>
                              {LINE_WEIGHT_NAMES[w]}
                            </option>
                          ))}
                        </select>
                      </label>
                      {!draft.autoName && (
                        <label>
                          Name width (mm)
                          <input
                            type="number"
                            min={8}
                            max={60}
                            value={draft.values.nameWidthMm ?? 28}
                            onChange={(ev) =>
                              setDraft({
                                ...draft,
                                values: {
                                  ...draft.values,
                                  nameWidthMm: ev.target.value,
                                },
                              })
                            }
                          />
                        </label>
                      )}
                    </>
                  )}
                  {draft.kind === "move" && (
                    <>
                      <p>
                        Source saved text:{" "}
                        {d.bars
                          .find((b) => b.id === draft.from.barId)
                          ?.parts.find((p) => p.id === draft.from.partId)
                          ?.labels[draft.from.slot]?.text || "(empty)"}
                      </p>
                      <label>
                        Action
                        <select
                          aria-label="Action"
                          value={draft.mode}
                          onChange={(ev) =>
                            setDraft({
                              ...draft,
                              mode: ev.target.value as "move" | "copy",
                            })
                          }
                        >
                          <option value="copy">Copy</option>
                          <option value="move">Move</option>
                        </select>
                      </label>
                      <label>
                        Destination section
                        <select
                          aria-label="Destination section"
                          value={JSON.stringify({
                            barId: draft.to.barId,
                            partId: draft.to.partId,
                          })}
                          onChange={(ev) =>
                            setDraft({
                              ...draft,
                              to: {
                                ...draft.to,
                                ...JSON.parse(ev.target.value),
                              },
                              overwrite: false,
                            })
                          }
                        >
                          {d.bars.flatMap((b, i) =>
                            b.parts.map((p, j) => (
                              <option
                                key={p.id}
                                value={JSON.stringify({
                                  barId: b.id,
                                  partId: p.id,
                                })}
                              >
                                Bar {i + 1}, section {j + 1}
                              </option>
                            )),
                          )}
                        </select>
                      </label>
                      <label>
                        Destination slot
                        <select
                          aria-label="Destination slot"
                          value={draft.to.slot}
                          onChange={(ev) =>
                            setDraft({
                              ...draft,
                              to: {
                                ...draft.to,
                                slot: ev.target.value as v3.Slot,
                              },
                              overwrite: false,
                            })
                          }
                        >
                          {v3.slots.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                      <p>
                        Destination saved text:{" "}
                        {d.bars
                          .find((b) => b.id === draft.to.barId)
                          ?.parts.find((p) => p.id === draft.to.partId)?.labels[
                          draft.to.slot
                        ]?.text || "(empty)"}
                      </p>
                      <label>
                        <input
                          type="checkbox"
                          checked={draft.overwrite}
                          onChange={(ev) =>
                            setDraft({ ...draft, overwrite: ev.target.checked })
                          }
                        />
                        Overwrite destination, including retained hidden content
                      </label>
                    </>
                  )}
                  {draftError && <p role="alert">{draftError}</p>}
                  <div className="bm-actions">
                    <button type="submit">Apply</button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraft(null);
                        setDraftError("");
                        editor.current?.focus();
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </Panel>
            )}
            {d && currentBar && (
              <FoldCard tool="bar-model" title="Bars" icon={Rows3} defaultOpen summary={barsSummary} help="Name each bar and set its equal parts. Click a part on the drawing to type in it; drag across parts to shade or bracket them.">
                {barsCard}
              </FoldCard>
            )}
            {d && currentBar && (
              <FoldCard tool="bar-model" title="More options" icon={SlidersHorizontal} summary={moreSummary} help="Everything else: brackets and totals, part lengths, labels above or below parts, title and working lines, print sizes and blank models.">
                <div className="bm-more">
                <div className="bm-settings">
                  <h3>Brackets and totals</h3>
                  {d.annotations.map((a) => (
                    <div className="bm-actions" key={a.id}>
                      <button disabled={blocked} onClick={() => openShape({ kind: "annotation", id: a.id })}>
                        {c.visible(a.label) ? `“${c.visible(a.label)}”` : a.label.state === "line" ? "Answer line" : "No label"}: {spanWords(d, a).replace(/^./, (x) => x.toLowerCase())}
                      </button>
                    </div>
                  ))}
                  <button disabled={blocked || d.annotations.length >= 18} onClick={() => braceParts(currentBar.id, currentBar.parts.map((p) => p.id), "above")}>
                    Add a bracket over {barName(d, currentBar.id)}
                  </button>
                  <p>Click a bracket on the drawing to change it. Drag across parts to bracket some of them.</p>
                </div>
                <div className="bm-settings">
                  <h3>Parts and labels</h3>
                  <label>
                    Bar
                    <select
                      aria-label="Bar"
                      value={currentBar.id}
                      disabled={blocked}
                      onChange={(ev) => {
                        setSelectedBar(ev.target.value);
                        setSelectedParts([]);
                      }}
                    >
                      {d.bars.map((b, i) => (
                        <option key={b.id} value={b.id}>
                          Bar {i + 1}
                          {c.visible(b.name) ? `: ${c.visible(b.name)}` : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Labels to edit
                    <select
                      aria-label="Labels to edit"
                      value={slot}
                      disabled={blocked}
                      onChange={(ev) => setSlot(ev.target.value as v3.Slot)}
                    >
                      <option value="inside">Inside the parts</option>
                      <option value="above">Above the parts</option>
                      <option value="below">Below the parts</option>
                    </select>
                  </label>
                  <p>A part can have a label inside, above and below; each is its own label.</p>
                  <div className="bm-section-list">
                    {currentBar.parts.map((p, i) => (
                      <div key={p.id}>
                        <label>
                          <input
                            type="checkbox"
                            checked={selectedParts.includes(p.id)}
                            disabled={blocked}
                            onChange={(ev) =>
                              setSelectedParts((ids) =>
                                ev.target.checked
                                  ? [...ids, p.id]
                                  : ids.filter((id) => id !== p.id),
                              )
                            }
                          />
                          Part {i + 1}
                        </label>
                        <button
                          disabled={blocked}
                          onClick={() => editSection(currentBar.id, p.id)}
                        >
                          Label {slot}
                        </button>
                        <button
                          disabled={blocked}
                          onClick={() =>
                            start({
                              kind: "part",
                              barId: currentBar.id,
                              partId: p.id,
                              weight: p.weight,
                              offset: currentBar.offset,
                            })
                          }
                        >
                          Length
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    disabled={blocked}
                    onClick={() => {
                      setSelectedParts(currentBar.parts.map((p) => p.id));
                    }}
                  >
                    Tick every part
                  </button>
                  <button
                    disabled={blocked}
                    onClick={() =>
                      start({
                        kind: "label",
                        target: {
                          kind: "section",
                          barId: currentBar.id,
                          partIds: selection.map((p) => p.id),
                          slot,
                        },
                        label: c.label(),
                      })
                    }
                  >
                    Same {slot} label for{" "}
                    {chosen.length ? "ticked parts" : "every part"}
                  </button>
                  <button
                    disabled={blocked || chosen.length !== 1}
                    onClick={() => {
                      const from = {
                        barId: currentBar.id,
                        partId: chosen[0].id,
                        slot,
                      };
                      start({
                        kind: "move",
                        from,
                        to: {
                          ...from,
                          slot: slot === "inside" ? "above" : "inside",
                        },
                        mode: "copy",
                        overwrite: false,
                      });
                    }}
                  >
                    Move or copy the ticked part's label
                  </button>
                  <label>
                    Shading
                    <select
                      aria-label="Fill"
                      value={fill}
                      disabled={blocked}
                      onChange={(ev) => setFill(ev.target.value as typeof fill)}
                    >
                      {v3.fills.map((s) => (
                        <option key={s} value={s}>
                          {{ none: "None (white)", neutral: "Grey", blue: "Blue", green: "Green", amber: "Amber" }[s]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    disabled={blocked}
                    onClick={() =>
                      operation([
                        {
                          op: "set_fill",
                          barId: currentBar.id,
                          partIds: selection.map((p) => p.id),
                          fill,
                        },
                      ])
                    }
                  >
                    Shade {chosen.length ? "ticked parts" : "every part"}
                  </button>
                  <button
                    disabled={blocked}
                    onClick={() =>
                      start({
                        kind: "structure",
                        barId: currentBar.id,
                        count: String(currentBar.parts.length),
                        discard: false,
                      })
                    }
                  >
                    Make the parts equal
                  </button>
                  <button
                    disabled={blocked || d.bars.length >= 6}
                    onClick={() => {
                      const id = freshId("bar"),
                        partId = freshId("section");
                      operation([
                        {
                          op: "append_bar",
                          bar: {
                            id,
                            name: c.label(),
                            offset: "0",
                            parts: [
                              {
                                id: partId,
                                weight: "1",
                                labels: { inside: c.label() },
                                fill: "none",
                              },
                            ],
                          },
                        },
                      ]);
                    }}
                  >
                    Add a bar
                  </button>
                  <button
                    disabled={blocked || d.bars.length <= 1}
                    onClick={() => {
                      try {
                        setPending({
                          envelope: api.apply(e, [
                            {
                              op: "remove_bar",
                              barId: currentBar.id,
                              discardSpans: true,
                            },
                          ]),
                          title:
                            "Remove this bar and its brackets? Its saved labels go too. Undo puts them back.",
                        });
                      } catch (err) {
                        setMessage(error(err));
                      }
                    }}
                  >
                    Remove this bar
                  </button>
                  <button
                    disabled={blocked || d.bars.length < 2}
                    onClick={() => {
                      const ids = d.bars.map((b) => b.id),
                        index = ids.indexOf(currentBar.id);
                      if (index > 0)
                        [ids[index - 1], ids[index]] = [
                          ids[index],
                          ids[index - 1],
                        ];
                      operation([{ op: "reorder_bars", barIds: ids }]);
                    }}
                  >
                    Move this bar up
                  </button>
                </div>
                <div className="bm-settings">
                  <h3>Title and working lines</h3>
                  <button
                    disabled={blocked}
                    onClick={() =>
                      start({
                        kind: "label",
                        target: { kind: "title" },
                        label: structuredClone(d.title ?? c.label()),
                      })
                    }
                  >
                    Edit title
                  </button>
                  {d.captions.map((caption, i) => (
                    <div key={caption.id} className="bm-actions">
                      <button
                        disabled={blocked}
                        onClick={() =>
                          start({
                            kind: "caption",
                            caption: structuredClone(caption),
                            isNew: false,
                          })
                        }
                      >
                        Edit calculation line {i + 1}
                      </button>
                      <button
                        disabled={blocked}
                        onClick={() =>
                          operation([
                            { op: "remove_caption", captionId: caption.id },
                          ])
                        }
                      >
                        Remove line {i + 1}
                      </button>
                    </div>
                  ))}
                  <button
                    disabled={blocked || d.captions.length >= 3}
                    onClick={() =>
                      start({
                        kind: "caption",
                        caption: {
                          id: freshId("caption"),
                          label: c.label(),
                          alignment: "centre",
                          format: "maths" as const,
                        },
                        isNew: true,
                      })
                    }
                  >
                    Add calculation line
                  </button>
                  <p>
                    Type / in Maths lines for a horizontal fraction, for example
                    4/5 × 45 = 36. Choose Plain text explicitly for dates or
                    literal slashes.{" "}
                    No answers are calculated.
                  </p>
                  <label>
                    Output
                    <select
                      aria-label="Output"
                      value={d.presentation.output}
                      disabled={blocked}
                      onChange={(ev) =>
                        operation([
                          {
                            op: "set_presentation",
                            presentation: {
                              output: ev.target.value as "grey" | "colour",
                            },
                          },
                        ])
                      }
                    >
                      <option value="grey">Greyscale</option>
                      <option value="colour">Colour</option>
                    </select>
                  </label>
                  {(
                    <p>
                      Minimum bar height {d.presentation.barHeightMm} mm; actual
                      bars {v3.effectiveBarHeight(e)} mm. Answer lines have 12
                      mm clear above and 3 mm below.
                    </p>
                  )}
                  <button
                    disabled={blocked}
                    onClick={() =>
                      start({
                        kind: "print",
                        values: {
                          unitMm: String(d.presentation.unitMm),
                          barHeightMm: String(d.presentation.barHeightMm),
                          fontPt: String(d.presentation.fontPt),
                          titlePt: String(d.presentation.titlePt),
                          nameWidthMm: String(d.presentation.nameWidthMm ?? 28),
                        },
                        autoName: d.presentation.nameWidthMm === undefined,
                        lines: d.presentation.lines ?? "normal",
                      })
                    }
                  >
                    Print settings
                  </button>
                </div>
                <details className="bm-settings bm-start-model">
                <summary>
                  <h3>Blank models</h3>
                </summary>
                <p>
                  These settings only shape a new model. Starting one replaces
                  the current model; Undo brings it back.
                </p>
                <label>
                  Equal sections
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={count}
                    disabled={blocked}
                    onChange={(ev) => setCount(ev.target.value)}
                  />
                </label>
                {comparisonLengths.map((length, i) => (
                  <label key={i}>
                    {i === 0
                      ? "Longer bar length (shared units)"
                      : "Shorter bar length (shared units)"}
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={length}
                      disabled={blocked}
                      onChange={(ev) =>
                        setComparisonLengths((values) =>
                          values.map((value, j) =>
                            j === i ? ev.target.value : value,
                          ),
                        )
                      }
                    />
                  </label>
                ))}
                <label>
                  Ratio groups
                  <input
                    value={ratio}
                    disabled={blocked}
                    onChange={(ev) => setRatio(ev.target.value)}
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={partitioned}
                    disabled={blocked}
                    onChange={(ev) => setPartitioned(ev.target.checked)}
                  />
                  Show equal units in comparison
                </label>
                <div className="bm-actions">
                  {v3.starters.map((starter) => (
                    <button
                      key={starter}
                      disabled={blocked}
                      onClick={() => {
                        try {
                          replace(
                            houseModel(
                              v3.fresh(
                                starter,
                                Number(count),
                                ratio.split(":").map(Number),
                                partitioned,
                                comparisonLengths.map(Number),
                              ),
                            ),
                            `Start ${starter.replaceAll("-", " ")}?`,
                          );
                        } catch (err) {
                          setMessage(error(err));
                        }
                      }}
                    >
                      {
                        {
                          "part-whole": "Part-whole",
                          comparison: "Comparison",
                          "equal-sections": "Equal sections",
                          "inline-ratio": "Inline ratio",
                        }[starter]
                      }
                    </button>
                  ))}
                </div>
              </details>
                </div>
              </FoldCard>
            )}
            </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
