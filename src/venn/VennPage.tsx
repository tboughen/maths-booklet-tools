import { useTitleNote } from "../site/TitleNote";
import { TITLE_NOTE_STEP, withAbout } from "../site/titleNoteData";
import { useWorkedNotes } from "../site/WorkedNotes";
import { WORKED_STEP, withWorkedNotes } from "../site/workedNotesData";
import { answerSize, previewArt, workedIssue } from "../export/worked";
import { workedOf } from "../../packages/envelope-core/src/worked";
import { aboutOf } from "../../packages/envelope-core/src/about";
import { useResourceFit } from "../site/useResourceFit";
import { ExampleGallery, ReturnToDiagram } from "../examples/ExampleGallery";
import { vennGallery } from "../examples/galleryCatalogue";
import { copyStorageKey } from "../site/copyDocument";
import { EditorFoot } from "../site/EditorFoot";
import { EditorHint } from "../site/EditorHint";
import { ResourceSaveStatus } from "../site/ResourceSaveStatus";
import { vennEditorLink, parseVennLink } from "./links";
import {
  EditorDownloadMenu,
  type MenuKind,
} from "../site/EditorDownloadMenu";
import { diagramFileMenu } from "../site/fileMenu";
import { ResourceSize } from "../site/ResourceSize";
import { AnswerCopyToggle } from "../site/AnswerPreviewToggle";
import { formatResourceSize } from "../site/resourceSizeFormat";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  validate,
  canonical,
  parseFile,
  regionName,
  changeSets,
  hasThirdData,
  activeMasks,
  arrangement,
  changeArrangement,
  hasRegionData,
  lostPictures,
  forView,
  relationship,
  type Arrangement,
  expressionMasks,
  warnings,
  layout,
  membership,
  renderSvg,
  textWidth,
  definitionLine,
  kinds,
  type Envelope,
  type Region,
} from "../../packages/venn-core/src";
import { EditorToolbar } from "../site/EditorToolbar";
import { handleUndoKeys, objectKeyCommand, openDraft, useDocumentHistory, useDraftAutosave, redoLabel as redoStepName, undoLabel as undoStepName, stepName, exampleStep, isNoticeStep } from "../editor-kit";
import { PageHeading, Panel } from "../site/PageHeading";
import { RatioDialog } from "../ratio-table/RatioDialog";
import { copyPngToClipboard, downloadBlob } from "../export/clipboard";
import { houseStyled, setLines } from "../site/houseStyle";
import { LINE_WEIGHTS, LINE_WEIGHT_NAMES, MIN_TEXT_PT, type LineWeight } from "../../packages/envelope-core/src/house-style";
import { printPng, downloadImage, copyWord, downloadEditable, downloadBoth } from "./export";
import { VennFloatingEditor } from "./VennFloatingEditor";
import { VennPictures } from "./VennPictures";
import { OptionsBox } from "../site/OptionsBox";
import { FoldCard } from "../site/CardHelp";
import { useMoreBelow } from "../site/useMoreBelow";
import { useCoarsePointer } from "../site/labelTargetHooks";
import { VisibilitySwitch } from "../site/VisibilitySwitch";
import { LabelHit, PupilSpaceHint, QuickTip } from "../site/LabelTargets";
import { useQuickTip, useTargetReach } from "../site/labelTargetHooks";
import { STARTER_STATEMENT, drawStatement, sortIntoRegions, starterVenn } from "../../packages/venn-core/src/typeTheMaths";
import { StartFrom, UndoNote } from "../charts/QuickStart";
import { answersCopyNote } from "../site/pupilSpaces";
import { useLiveTyping, useUndoNote } from "../charts/quickStartHooks";
import { LiveField } from "../charts/LiveField";
import { VennTypeCard } from "./VennTypeCard";
import { plainShapes } from "../../packages/venn-core/src/examples";
import "../probability-tree/probability-tree.css";
import { commonVisibility, togglePupilSpace, visibilityStep, type Visibility } from "../editor-kit/visibility";
import { Eye, Paintbrush, Ruler, Shapes, Type, Wrench } from "lucide-react";
import "./venn.css";
import "./venn-quick.css";
import "../site/settings-kit.css";
import { downloadName } from "../export/filenames";


/**
 * A new Venn diagram opens on a finished exam-style example (STA-02): ξ = {1, ..., 12}, A = multiples of 3,
 * B = even numbers, the numbers placed and the intersection a pupil space; at the teacher's house style text size
 * (U111). "Start from" offers the plain shapes.
 */
function freshVenn() {
  const e = starterVenn();
  houseStyled(e.document, { max: 14 });
  return e;
}

const STORAGE = copyStorageKey("maths-booklet-tools:venn:v1");
const arrangementNames: Record<Arrangement, string> = {
  overlap: "Overlap",
  separate: "Separate",
  "b-inside-a": "Nested",
  "a-inside-b": "Nested",
};
const layoutChoices = ["overlap", "separate", "b-inside-a"] as const;
function ArrangementIcon({ value }: { value: Arrangement }) {
  const nested = value.endsWith("inside-a") || value.endsWith("inside-b");
  return (
    <svg viewBox="0 0 64 40" aria-hidden="true" focusable="false">
      {nested ? (
        <>
          <circle cx="32" cy="20" r="17" />
          <circle cx="39" cy="20" r="8" />
          <text x="23" y="23">
            {value === "b-inside-a" ? "A" : "B"}
          </text>
          <text x="39" y="23">
            {value === "b-inside-a" ? "B" : "A"}
          </text>
        </>
      ) : (
        <>
          <circle
            cx={value === "separate" ? 17 : 25}
            cy="20"
            r={value === "separate" ? 13 : 16}
          />
          <circle
            cx={value === "separate" ? 47 : 39}
            cy="20"
            r={value === "separate" ? 13 : 16}
          />
        </>
      )}
    </svg>
  );
}
function initial() {
  const start = openDraft({ key: STORAGE, parse: parseFile, fresh: freshVenn, recoveryMessage: "Saved Venn data needs recovery. Download the original before starting afresh." });
  return { e: start.document, recovery: start.recovery, message: start.message };
}
/** The one vocabulary: an answer line is a pupil space drawn as a dotted line. */
const pupilSees = (v: Region["visibility"]): Visibility => (v === "line" ? "hidden" : v);
/** Setting a pupil space keeps a dotted line where there was one. */
const savedVisibility = (v: Visibility, was: Region["visibility"]): Region["visibility"] =>
  v === "hidden" && was === "line" ? "line" : v;
type OptionsTarget = { type: "region" | "label" | "definition"; index: number; anchor: string };
/** The Apply editor is kept only for shading a set expression, which replaces all the shading at once. */
type Draft = {
  type: "expression";
  index: number;
  text: string;
  kind: Region["kind"];
  visibility: Region["visibility"];
  anchor: string;
  title: string;
};
export default function VennPage({ active = true }: { active?: boolean }) {
  const [startup] = useState(initial),
    documentHistory = useDocumentHistory<Envelope>(startup.e, { equals: (a, b) => canonical(a) === canonical(b) }),
    history = documentHistory.history;
  const [recovery, setRecovery] = useState<string | null>(startup.recovery),
    [protectedCopy, setProtectedCopy] = useState(false),
    [helpOpen, setHelpOpen] = useState(false),
    [message, setMessage] = useState(startup.message);
  const [box, setBox] = useState<OptionsTarget | null>(null),
    [boxAnchor, setBoxAnchor] = useState<HTMLElement | null>(null),
    [boxError, setBoxError] = useState("");
  // A typed value the box refused: it keeps the box open until it is fixed or Escape puts the saved value back. A ref,
  // because a press elsewhere commits (on blur) and asks the box to close in the same moment.
  const refused = useRef(false);
  const stackRef = useMoreBelow<HTMLElement>(),
    coarse = useCoarsePointer();
  const [draft, setDraft] = useState<Draft | null>(null),
    [draftError, setDraftError] = useState(""),
    [selected, setSelected] = useState<number | null>(null),
    [mode, setMode] = useState("edit"),
    [shade, setShade] = useState<Region["shade"]>("grey"),
    [zoom, setZoom] = useState(0),
    [view, setView] = useState<"pupil" | "answer">("pupil"),
    [menu, setMenu] = useState<MenuKind | false>(false),
    [busy, setBusy] = useState(false),
    [pending, setPending] = useState<{
      e: Envelope;
      title: string;
      explanation: string;
    } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const typing = useLiveTyping(documentHistory),
    undoNote = useUndoNote(documentHistory.history),
    quick = useQuickTip(),
    tip = quick.tip;
  // The Type the maths text is the editor's, not the file's: a new diagram shows the statement it was drawn from.
  const [statement, setStatement] = useState(() => (canonical(startup.e) === canonical(freshVenn()) ? STARTER_STATEMENT : ""));
  const [startId, setStartId] = useState<string | null>(() => (canonical(startup.e) === canonical(freshVenn()) ? "starter" : null));
  const e = history.present,
    d = e.document,
    displayed = forView(e, view),
    answers = view === "answer",
    answerSvg = renderSvg(forView(e, "answer")),
    g = layout(displayed),
    blocked = busy || recovery !== null || draft !== null || pending !== null;
  // The Start from strip marks a start only while the diagram is still that start (an edit or Undo moves the mark).
  const startedAs = useRef<string | null>(null);
  if (startId && startedAs.current === null) startedAs.current = canonical(e);
  const startNow = startId && startedAs.current === canonical(e) ? startId : null;
  const fitted = useResourceFit(
    (g.width * 96) / 25.4,
    (g.height * 96) / 25.4,
    zoom,
  );
  // The click targets on the drawing (STA-04): every region and label, in mm. A region's target sits on its anchor;
  // a pupil-space region shows there as the shared pink ghost box, in the editor only.
  const unit = d.widthCm / 12,
    regionTargets = activeMasks(e).map((mask) => {
      const a = g.anchors[mask],
        w = 18 * unit,
        h = 9 * unit;
      return { key: `region-${mask}`, mask, x: a.x - w / 2, y: a.y - h / 2, width: w, height: h };
    }),
    labelTargets = g.labelPoints.map((p, i) => {
      const f = g.font * 1.1,
        w = Math.max(7, textWidth(d.labels[i].text, f) + 2);
      return { key: `label-${i}`, index: i, x: p.x - w / 2, y: p.y - f * 0.7, width: w, height: f * 1.3 };
    }),
    reach = useTargetReach([...regionTargets, ...labelTargets], (96 / 25.4) * fitted.scale, coarse),
    pct = (mm: number, of: number) => `${(mm / of) * 100}%`;
  // The shared targets carry no id of their own: each is named here so the options box can find its anchor.
  const resourceRef = useRef<HTMLDivElement>(null);
  const targetKeys = [...regionTargets, ...labelTargets].map((t) => t.key).join(" ");
  useLayoutEffect(() => {
    const keys = targetKeys.split(" ");
    resourceRef.current?.querySelectorAll<HTMLElement>(".vn-target").forEach((el, i) => {
      if (keys[i]) el.dataset.vnAnchor = keys[i];
      if (keys[i]?.startsWith("region-")) el.dataset.regionHit = keys[i].slice(7);
      else delete el.dataset.regionHit;
    });
  });
  const issue = [...g.issues, workedIssue(answerSvg, e)].filter(Boolean).join(" "),
    note = warnings(e);
  // Change 2: a diagram that does not fit keeps its message, and Copy and Download use the last diagram that did.
  // Each copy keeps its own last good diagram: a label that only overflows in the answers copy never stops the pupil copy.
  const other = view === "answer" ? "pupil" : "answer",
    otherIssue = [...layout(forView(e, other)).issues, workedIssue(answerSvg, e)].filter(Boolean).join(" ");
  const lastGood = useRef<{ pupil: Envelope | null; answer: Envelope | null; both: Envelope | null }>({ pupil: null, answer: null, both: null });
  if (!issue) lastGood.current[view] = e;
  if (!otherIssue) lastGood.current[other] = e;
  if (!issue && !otherIssue) lastGood.current.both = e;
  const out = lastGood.current[view],
    bothOut = lastGood.current.both,
    outShown = out ? forView(out, view) : displayed,
    exportOff = blocked || !out,
    // Each copy from its own last good diagram (change 2), for the Download menu's Pupil and Answers copies.
    pupilOut = lastGood.current.pupil ? forView(lastGood.current.pupil, "pupil") : null,
    answerOut = lastGood.current.answer ? forView(lastGood.current.answer, "answer") : null;
  const nested = d.sets === 2 && arrangement(e).includes("inside");
  function labelName(index: number) {
    if (index === 0) return "universe";
    if (nested)
      return index === (arrangement(e) === "a-inside-b" ? 2 : 1)
        ? "outer set"
        : "inner set";
    return "set " + "ABC"[index - 1];
  }
  const panelName = (index: number) => {
    const name = labelName(index);
    return name[0].toUpperCase() + name.slice(1);
  };
  // What pupils see: the regions and labels that have something to print.
  const shownRegions = activeMasks(e).filter((m) => d.regions[m].kind !== "empty" && d.regions[m].text.trim() !== ""),
    shownLabels = d.labels.slice(0, d.sets + 1).flatMap((l, i) => (l.text.trim() ? [i] : [])),
    spaceCount =
      activeMasks(e).filter((m) => pupilSees(d.regions[m].visibility) === "hidden").length +
      d.labels.slice(0, d.sets + 1).filter((l) => pupilSees(l.visibility) === "hidden").length,
    seenSummary = spaceCount === 0 ? "No pupil spaces" : `${spaceCount} pupil ${spaceCount === 1 ? "space" : "spaces"}`;
  // Pupil spaces with a saved answer (text kept under a hidden region or label), for the answers copy's note.
  const tally = {
    spaces: spaceCount,
    answered:
      activeMasks(e).filter((m) => pupilSees(d.regions[m].visibility) === "hidden" && d.regions[m].text.trim() !== "").length +
      d.labels.slice(0, d.sets + 1).filter((l) => pupilSees(l.visibility) === "hidden" && l.text.trim() !== "").length,
  };
  function commit(next: Envelope, label?: string) {
    if (recovery !== null) return;
    const valid = validate(next);
    typing.end();
    documentHistory.commit(valid, label);
    setMessage("");
  }
  /** A change typed in a field: the field's whole typing is one undo step. Returns an error in teacher words, or null. */
  function liveEdit(key: string, update: (n: Envelope["document"]) => void, label: string): string | null {
    if (blocked) return "Finish the open step first.";
    try {
      const n = structuredClone(e);
      update(n.document);
      typing.live(key, validate(n), label);
      setMessage("");
      refused.current = false;
      return null;
    } catch (err) {
      // A refused value keeps its options box open until it is fixed or Escape puts the saved text back.
      if (box) refused.current = true;
      return err instanceof Error ? err.message : String(err);
    }
  }
  /** An undoable step that used to ask "Are you sure?": it happens at once, with Undo beside it (change 1). */
  function applyNow(next: Envelope, label: string, said: string) {
    if (blocked) return;
    closeBox();
    // A different diagram never borrows the last one's good copy.
    lastGood.current = { pupil: null, answer: null, both: null };
    commit(next, label);
    setSelected(null);
    setView("pupil");
    // An example or Start again gets the toolbar's own notice with Undo (one notice, not two).
    if (!isNoticeStep(label)) undoNote.say(said);
  }
  function patch(update: (n: Envelope["document"]) => void, label?: string) {
    if (blocked) return;
    const n = structuredClone(e);
    update(n.document);
    commit(n, label);
  }
  function undo() {
    if (blocked) return;
    documentHistory.undo();
    setSelected(null);
  }
  function redo() {
    if (blocked) return;
    documentHistory.redo();
    setSelected(null);
  }
  /** A file or link from outside still shows its preview first: it is not the teacher's own step. */
  function replacement(
    next: Envelope,
    title: string,
    explanation = "This replaces the current diagram. You can undo the replacement.",
  ) {
    if (blocked) return;
    closeBox();
    setPending({ e: next, title, explanation });
  }
  function selectCount(sets: 1 | 2 | 3) {
    if (blocked || sets === d.sets) return;
    const n = changeSets(e, sets);
    if ((sets === 1 || d.sets === 1) && (d.regions.some(hasRegionData) || lostPictures(e, n) > 0))
      applyNow(n, `${sets} ${sets === 1 ? "set" : "sets"}`, `${sets} ${sets === 1 ? "set" : "sets"} · region contents cleared (one set and two sets number regions differently)`);
    else if (lostPictures(e, n) > 0) applyNow(n, "2 sets", "2 sets · the third set's regions and pictures removed");
    else if (d.sets === 3 && sets === 2 && hasThirdData(e)) applyNow(n, "2 sets", "2 sets · the regions inside C removed");
    else {
      commit(n);
      setSelected(null);
    }
  }
  function selectArrangement(value: Arrangement) {
    if (blocked || value === arrangement(e)) return;
    const n = changeArrangement(e, value);
    const removed = activeMasks(e).filter(
      (i) => !activeMasks(n).includes(i) && hasRegionData(d.regions[i]),
    );
    if (removed.length || lostPictures(e, n) > 0)
      applyNow(
        n,
        `${arrangementNames[value].toLowerCase()} layout`,
        `${arrangementNames[value]} · cleared ${[...new Set([...removed, ...(d.pictures ?? []).filter((p) => !activeMasks(n).includes(p.mask)).map((p) => p.mask)])].map((i) => regionName(i, e)).join("; ")}${removed.some((i) => d.regions[i].visibility === "hidden") ? " (including hidden answers)" : ""}`,
      );
    else {
      commit(n);
      setSelected(null);
    }
  }
  function closeDraft() {
    const anchor = draft?.anchor;
    setDraft(null);
    setSelected(null);
    setDraftError("");
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>(`[data-vn-anchor="${anchor}"]`)
        ?.focus({ preventScroll: true }),
    );
  }
  function open(type: Draft["type"], index: number, anchor: string) {
    if (blocked) return;
    closeBox();
    setDraftError("");
    setDraft({ type, index, anchor, title: "Shade a set expression", text: d.sets === 1 ? "A'" : "A ∩ B", kind: "text", visibility: "show" });
  }
  function applyDraft() {
    if (!draft) return;
    try {
      const n = structuredClone(e);
      const masks = expressionMasks(draft.text, d.sets, activeMasks(e));
      n.document.regions.forEach((r, i) => {
        r.shade = masks.includes(i) ? shade : "none";
      });
      commit(n);
      closeDraft();
      if (masks.length === 0) setMessage("This expression has no region in this layout. All shading has been cleared.");
    } catch (err) {
      setDraftError(err instanceof Error ? err.message : String(err));
    }
  }
  /** The live options box beside a region, label or definition: every change is one undo step, with no Apply. */
  function openBox(type: OptionsTarget["type"], index: number, anchor: string) {
    if (blocked || refused.current) return;
    const el = document.querySelector<HTMLElement>(`[data-vn-anchor="${anchor}"]`);
    setBox({ type, index, anchor });
    setBoxAnchor(el);
    setBoxError("");
    setSelected(type === "region" ? index : null);
  }
  function closeBox() {
    refused.current = false;
    setBox(null);
    setBoxAnchor(null);
    setBoxError("");
  }
  /** One undo step from the box; a refused value is reported in the box and nothing changes. */
  function boxEdit(update: (n: Envelope["document"]) => void, label?: string) {
    if (blocked) return false;
    try {
      const n = structuredClone(e);
      update(n.document);
      commit(n, label);
      setBoxError("");
      return true;
    } catch (err) {
      setBoxError(err instanceof Error ? err.message : String(err));
      return false;
    }
  }
  const regionWords = (mask: number) => regionName(mask, e);
  function setRegionVisibility(mask: number, v: Visibility) {
    boxEdit((n) => {
      n.regions[mask].visibility = savedVisibility(v, n.regions[mask].visibility);
    }, visibilityStep(v, regionWords(mask)));
  }
  function setLabelVisibility(index: number, v: Visibility) {
    boxEdit((n) => {
      n.labels[index].visibility = savedVisibility(v, n.labels[index].visibility);
    }, visibilityStep(v, `${labelName(index)} label`));
  }
  /** Double-click: a pupil space, and again back to the content. */
  function toggleRegion(mask: number) {
    if (blocked || mode === "shade") return;
    setRegionVisibility(mask, togglePupilSpace(pupilSees(d.regions[mask].visibility)));
  }
  function chooseRegion(mask: number, anchor: string) {
    if (blocked) return;
    setSelected(mask);
    if (mode === "shade")
      patch((n) => {
        n.regions[mask].shade =
          n.regions[mask].shade === shade ? "none" : shade;
      });
    else openBox("region", mask, anchor);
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
      setMessage(reason === "newer" ? "A newer draft exists in another tab. Its saved data is protected." : "Saved Venn data changed in another tab. Download its data before replacing it.");
    },
  });
  // A box whose region or label has gone (fewer sets, a new layout, undo, shade mode) closes.
  useEffect(() => {
    if (!box) return;
    const gone =
      mode === "shade" ||
      !boxAnchor?.isConnected ||
      (box.type === "region" ? !activeMasks(e).includes(box.index) : box.index > d.sets);
    if (gone) closeBox();
  });
  useEffect(() => {
    if (!active) return;
    const key = (event: KeyboardEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return;
      if (event.key === "Escape" && draft) {
        event.preventDefault();
        closeDraft();
        return;
      }
      if (box && event.key === "Escape") return;
      if (handleUndoKeys(event, { undo, redo })) return;
      // U9: Escape deselects; Delete clears the selected region's shading (never a set or region).
      const command = objectKeyCommand(event);
      if (!command || draft || selected === null || blocked) return;
      if (command.kind === "deselect") setSelected(null);
      else if (
        command.kind === "delete" &&
        d.regions[selected] &&
        d.regions[selected].shade !== "none"
      ) {
        event.preventDefault();
        const mask = selected;
        patch((n) => {
          n.regions[mask].shade = "none";
        }, "clear shading");
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  async function run(
    action: () => Promise<void>,
    allowOverflow = false,
    success = "Image copied. Paste with Ctrl+V.",
  ) {
    if (blocked || (!allowOverflow && !out)) return;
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
  const linkPending = useRef(false);
  const linkSeen = useRef("");
  useEffect(() => {
    if (!active) return;
    const inspect = () => {
      if (
        !location.hash.startsWith("#venn=") ||
        linkSeen.current === location.href ||
        blocked
      )
        return;
      linkSeen.current = location.href;
      try {
        const incoming = parseVennLink(location.href);
        linkPending.current = true;
        replacement(incoming, "Open the linked Venn diagram?");
      } catch (error) {
        setMessage(error instanceof Error ? error.message : String(error));
      }
    };
    inspect();
    window.addEventListener("hashchange", inspect);
    return () => window.removeEventListener("hashchange", inspect);
  });
  function consumeVennLink() {
    if (linkPending.current && location.hash.startsWith("#venn="))
      window.history.replaceState(
        null,
        "",
        location.pathname + location.search,
      );
    linkPending.current = false;
    linkSeen.current = "";
  }
  async function importFile(upload: File) {
    try {
      if (upload.size > 40000) throw Error("This editable file is too large.");
      replacement(parseFile(await upload.text()), "Open this Venn diagram?");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    }
  }
  const titleNote = useTitleNote({ active, about: aboutOf(e), disabled: blocked, onSave: (about) => commit(withAbout(e, about), TITLE_NOTE_STEP) });
  const worked = useWorkedNotes({ active, notes: workedOf(e), size: answerSize(answerSvg), disabled: blocked, onSave: (notes) => commit(withWorkedNotes(e, notes), WORKED_STEP) });
  // The help closes the last card, Region contents or Region shading. It is one of two elements as
  // the mode changes, so the page remembers whether it is open.
  const help = (
    <details open={helpOpen} onToggle={(ev) => setHelpOpen(ev.currentTarget.open)}>
      <summary>Editing and printing help</summary>
      <p>
        Use commas, semicolons or new lines between members. Use 1/2 for a
        stacked fraction. Blank, hidden content, an answer line and zero are
        different states. No automatic solving.
      </p>
      <p>
        Changes apply as you type, each one undo step; Escape closes the box. Save an editable file to keep a
        portable copy. Copy for Word carries the physical size shown above the
        diagram. Download PNG (600 ppi) if your browser blocks copying.
      </p>
    </details>
  );
  return (
    <div className="app-shell booklet-editor vn-editor">
      <main
        className="main-content"
        id={active ? "main-content" : undefined}
        tabIndex={-1}
      >
        <PageHeading
          title="Venn diagrams"
          description="Build blank, populated and shaded diagrams for your teaching resources."
        >
          <ResourceSaveStatus text={saveState} />
        </PageHeading>
        <section className="workspace">
          <Panel className="editor-card">
            <EditorToolbar
              examples={
                <ExampleGallery
                  examples={vennGallery}
                  active={active}
                  disabled={blocked}
                  onUse={(resource, title) => {
                    applyNow(resource, exampleStep(title), `${title} loaded`);
                    setStatement("");
                    setStartId(null);
                    startedAs.current = null;
                  }}
                  onWorked={(resource) => commit(resource, "use worked version")}
                />
              }
              answers={
                <AnswerCopyToggle
                  // Download offers the Pupil and Answers copies whatever the screen shows; Copy copies the screen.
                  note="Copy shows the answers too. Download offers either copy."
                  checked={view === "answer"}
                  disabled={blocked}
                  onChange={(checked) => setView(checked ? "answer" : "pupil")}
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
              onReset={() => {
                applyNow(freshVenn(), "reset diagram", "Started again from the example");
                setStatement(STARTER_STATEMENT);
                setStartId("starter");
                startedAs.current = null;
              }}
              resetDisabled={blocked}
              exportDisabled={exportOff}
              menuDisabled={blocked}
              busy={busy}
              onCopy={() =>
                void run(
                  () => copyWord(outShown, answers),
                  false,
                  "Copied for Word at " +
                    formatResourceSize(g.width / 10, g.height / 10) +
                    ". Paste with Ctrl+V.",
                )
              }
              onCopyClipboard={() =>
                void run(() => copyPngToClipboard(() => printPng(outShown, answers)))
              }
              menuId="venn-downloads"
              menuOpen={menu}
              onMenuChange={setMenu}
            />
            <EditorDownloadMenu
              wordHelp
              id="venn-downloads"
              open={menu}
              active={active}
              onClose={() => setMenu(false)}
              onBusyChange={setBusy}
              onMessage={setMessage}
              actions={diagramFileMenu({
                about: titleNote.item,
                worked: worked.item,
                both: { action: () => downloadBoth(bothOut ?? e), disabled: blocked || !bothOut, success: "Pupil and answers ZIP download started." },
                // The plain items are the pupil copy and the answers group the answers copy, whatever the screen shows.
                svg: { action: () => downloadImage(pupilOut!, "svg"), disabled: blocked || !pupilOut, success: "SVG download started." },
                png: { action: () => downloadImage(pupilOut!, "png"), disabled: blocked || !pupilOut, success: "PNG download started." },
                pdf: { action: () => downloadImage(pupilOut!, "pdf"), disabled: blocked || !pupilOut, success: "PDF download started." },
                answers: {
                  note: answersCopyNote(tally),
                  svg: { action: () => downloadImage(answerOut!, "svg", true), disabled: blocked || !answerOut, success: "Answers SVG download started." },
                  png: { action: () => downloadImage(answerOut!, "png", true), disabled: blocked || !answerOut, success: "Answers PNG download started." },
                  pdf: { action: () => downloadImage(answerOut!, "pdf", true), disabled: blocked || !answerOut, success: "Answers PDF download started." },
                },
                save: {
                  action: () => downloadEditable(e),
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
                      vennEditorLink(e, location.href),
                    ),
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
            <StartFrom
              current={startNow}
              disabled={blocked}
              items={[
                { id: "starter", title: "Numbers sorted", make: freshVenn, statement: STARTER_STATEMENT },
                ...plainShapes.map((x) => ({ id: x.id, title: x.title, make: x.make, statement: "" })),
              ].map((x) => ({
                id: x.id,
                title: x.title,
                svg: () => renderSvg(x.make()),
                use: () => {
                  applyNow(x.make(), exampleStep(x.title), `${x.title} loaded`);
                  setStatement(x.statement);
                  setStartId(x.id);
                  startedAs.current = null;
                },
              }))}
            />
            {undoNote.note && <UndoNote text={undoNote.note} onUndo={undo} onClose={undoNote.close} />}
            <div
              className="vn-scroll editor-stage"
              ref={fitted.ref}
              onClick={(ev) => {
                if (ev.target === ev.currentTarget && !draft) {
                  setSelected(null);
                  closeBox();
                }
              }}
            >
              <div
                ref={resourceRef}
                className="vn-resource"
                data-testid="venn-resource"
                style={{
                  width: ((g.width * 96) / 25.4) * fitted.scale,
                  height: ((g.height * 96) / 25.4) * fitted.scale,
                }}
                onClick={(ev) => {
                  if (blocked || (ev.target as HTMLElement).closest("button"))
                    return;
                  const r = ev.currentTarget.getBoundingClientRect(),
                    x = ((ev.clientX - r.left) * g.width) / r.width,
                    y = ((ev.clientY - r.top) * g.height) / r.height;
                  if (
                    x > g.box.x &&
                    x < g.box.x + g.box.width &&
                    y > g.box.y &&
                    y < g.box.y + g.box.height
                  ) {
                    const mask = membership(g, x, y);
                    chooseRegion(mask, `region-${mask}`);
                  } else {
                    setSelected(null);
                    closeBox();
                  }
                }}
                onDoubleClick={(ev) => {
                  if (blocked || (ev.target as HTMLElement).closest("button")) return;
                  const r = ev.currentTarget.getBoundingClientRect(),
                    x = ((ev.clientX - r.left) * g.width) / r.width,
                    y = ((ev.clientY - r.top) * g.height) / r.height;
                  if (x > g.box.x && x < g.box.x + g.box.width && y > g.box.y && y < g.box.y + g.box.height) toggleRegion(membership(g, x, y));
                }}
              >
                <div
                  className="vn-art"
                  dangerouslySetInnerHTML={{ __html: previewArt(renderSvg(displayed), e, answers) }}
                />
                {regionTargets.map((t, i) => {
                  const r = d.regions[t.mask],
                    state = pupilSees(r.visibility);
                  return (
                    <LabelHit
                      key={t.key}
                      what={`region: ${regionName(t.mask, e)}`}
                      state={state}
                      text={r.text}
                      selected={selected === t.mask || box?.anchor === t.key}
                      boxOpen={box !== null}
                      pupilView={view === "pupil"}
                      tipId="vn-quick-tip"
                      tipShown={tip?.key === t.key}
                      tipHandlers={quick.bind(t.key, state)}
                      disabled={busy || recovery !== null}
                      coarse={coarse}
                      reach={reach[i]}
                      ghostFontPx={((g.font * 96) / 25.4) * fitted.scale}
                      className="vn-target"
                      style={{ left: pct(t.x, g.width), top: pct(t.y, g.height), width: pct(t.width, g.width), height: pct(t.height, g.height) }}
                      onOpen={() => chooseRegion(t.mask, t.key)}
                      onVisibility={(v) => {
                        if (mode === "shade") return;
                        setRegionVisibility(t.mask, v);
                        // STA-19: a double-click closes the box, so the next region can be double-clicked at once.
                        if (!refused.current) closeBox();
                      }}
                    />
                  );
                })}
                {labelTargets.map((t, i) => {
                  const l = d.labels[t.index],
                    state = pupilSees(l.visibility);
                  return (
                    <LabelHit
                      key={t.key}
                      what={`${labelName(t.index)} label`}
                      state={state}
                      text={l.text}
                      selected={box?.anchor === t.key}
                      boxOpen={box !== null}
                      pupilView={view === "pupil"}
                      tipId="vn-quick-tip"
                      tipShown={tip?.key === t.key}
                      tipHandlers={quick.bind(t.key, state)}
                      disabled={busy || recovery !== null}
                      coarse={coarse}
                      reach={reach[regionTargets.length + i]}
                      ghostFontPx={((g.font * 1.1 * 96) / 25.4) * fitted.scale}
                      className="vn-target"
                      style={{ left: pct(t.x, g.width), top: pct(t.y, g.height), width: pct(t.width, g.width), height: pct(t.height, g.height) }}
                      onOpen={() => openBox("label", t.index, t.key)}
                      onVisibility={(v) => {
                        setLabelVisibility(t.index, v);
                        if (!refused.current) closeBox();
                      }}
                    />
                  );
                })}
                <QuickTip id="vn-quick-tip" tip={tip && !(box && box.anchor === tip.key) ? tip : null} />
                {d.showDefinitions &&
                  d.definitions
                    .slice(0, d.sets + 1)
                    .map((text, index) => ({ text, index }))
                    .filter((x) => x.text)
                    .map(({ index }, row) => (
                      <button
                        key={`d${index}`}
                        className="vn-hit vn-definition-hit"
                        data-vn-anchor={`direct-definition-${index}`}
                        data-options-anchor=""
                        aria-label={`Edit printed ${labelName(index)} definition`}
                        style={{
                          left: "50%",
                          top: `${((4 + g.font * 0.65 + row * (g.font + 2)) / g.height) * 100}%`,
                          width: "94%",
                        }}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          openBox("definition", index, `direct-definition-${index}`);
                        }}
                      />
                    ))}
              </div>
            </div>
            <EditorFoot
              zoom={zoom}
              onZoom={setZoom}
              scale={fitted.scale}
              size={<ResourceSize width={g.width / 10} height={g.height / 10} />}
              status={message}
              hint={
                <EditorHint
                  tool="venn"
                  prompt={
                    mode === "shade"
                      ? "Shade mode: click a region to shade or clear it."
                      : undefined
                  }
                >
                  Click a region or label to edit it. Double-click one for a pupil space.
                </EditorHint>
              }
            >
            </EditorFoot>
            {(draft || issue || note.length > 0) && (
              <div className="vn-status" aria-live="polite">
                {draft && <p>Apply or cancel the set expression before another edit or export.</p>}
                {issue && (
                  <p className="vn-error" role="alert">
                    {issue}
                    {out && " Copy and Download use the last diagram that fitted until this is fixed."}
                  </p>
                )}
                {note.map((w) => (
                  <p key={w}>Teacher note: {w}</p>
                ))}
              </div>
            )}
          </Panel>
          <aside ref={stackRef} className="inspector-stack md-kit md-kit--one" aria-label="Venn diagram settings">
            <ReturnToDiagram />
            {/* One folding column: Type the maths, What pupils see, the tools, then the settings. Shade mode swaps the contents for the shading. */}
            {mode === "edit" && (
              <VennTypeCard
                e={e}
                text={statement}
                disabled={blocked}
                onText={(text, reading) => {
                  setStatement(text);
                  setStartId(null);
                  startedAs.current = null;
                  if (!reading.universe && !reading.sets.length) return null;
                  try {
                    typing.live("type-the-maths", drawStatement(e, reading), "type the maths");
                    return null;
                  } catch (err) {
                    return err instanceof Error ? err.message : String(err);
                  }
                }}
                onDone={typing.end}
                onSort={(reading) => {
                  try {
                    const n = sortIntoRegions(e, reading);
                    const placed = activeMasks(n).filter((m) => n.document.regions[m].text.trim()).length;
                    commit(n, "sort the numbers into regions");
                    undoNote.say(`${reading.universe?.numbers?.length ?? 0} numbers sorted into ${placed} regions`);
                  } catch (err) {
                    setMessage(err instanceof Error ? err.message : String(err));
                  }
                }}
                onAllSpaces={() => {
                  boxEdit((n) => {
                    for (const m of activeMasks(e)) if (n.regions[m].text.trim() && n.regions[m].visibility === "show") n.regions[m].visibility = "hidden";
                  }, "make every region a pupil space");
                  undoNote.say("Every region is a pupil space · the numbers are kept as hidden answers");
                }}
              />
            )}
            <FoldCard tool="venn" title="What pupils see" icon={Eye} defaultOpen summary={seenSummary} help="Each region and label prints its content, a pupil space or nothing. Click one on the diagram for its own choice.">
              {shownRegions.length > 0 && (
                <VisibilitySwitch
                  name="Regions"
                  caption="Regions"
                  disabled={blocked}
                  value={commonVisibility(shownRegions.map((m) => pupilSees(d.regions[m].visibility))) ?? "show"}
                  onChange={(v) =>
                    boxEdit((n) => {
                      for (const m of shownRegions) n.regions[m].visibility = savedVisibility(v, n.regions[m].visibility);
                    }, visibilityStep(v, "all regions"))
                  }
                />
              )}
              {shownLabels.length > 0 && (
                <VisibilitySwitch
                  name="Labels"
                  caption="Labels"
                  disabled={blocked}
                  value={commonVisibility(shownLabels.map((i) => pupilSees(d.labels[i].visibility))) ?? "show"}
                  onChange={(v) =>
                    boxEdit((n) => {
                      for (const i of shownLabels) n.labels[i].visibility = savedVisibility(v, n.labels[i].visibility);
                    }, visibilityStep(v, "all labels"))
                  }
                />
              )}
              {shownRegions.length + shownLabels.length === 0 && <p className="md-kit-note">Type in a region or label first.</p>}
              <PupilSpaceHint
                count={spaceCount}
                disabled={blocked}
                onClear={() =>
                  boxEdit((n) => {
                    for (const r of n.regions) if (r.visibility === "hidden" || r.visibility === "line") r.visibility = "show";
                    for (const l of n.labels) if (l.visibility === "hidden" || l.visibility === "line") l.visibility = "show";
                  }, "clear pupil spaces")
                }
              >
                Double-click a region or label for a pupil space.
              </PupilSpaceHint>
            </FoldCard>
            <FoldCard tool="venn" title="Diagram tools" icon={Wrench} defaultOpen summary={`${mode === "shade" ? "Shade" : "Edit"} · ${d.sets} ${d.sets === 1 ? "set" : "sets"}`}>
              <div className="vn-structure">
                <div
                  className="vn-mode-switch"
                  role="group"
                  aria-label="Diagram mode"
                >
                  <button
                    disabled={blocked}
                    aria-pressed={mode === "edit"}
                    onClick={() => {
                      setMode("edit");
                      setSelected(null);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    disabled={blocked}
                    aria-pressed={mode === "shade"}
                    onClick={() => {
                      setMode("shade");
                      setSelected(null);
                    }}
                  >
                    Shade
                  </button>
                </div>
                <label>
                  Number of sets
                  <select
                    aria-label="Number of sets"
                    disabled={blocked}
                    value={d.sets}
                    onChange={(ev) =>
                      selectCount(Number(ev.target.value) as 1 | 2 | 3)
                    }
                  >
                    {[1, 2, 3].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {d.sets === 2 && (
                <div
                  className="vn-arrangements"
                  role="group"
                  aria-label="Set arrangement"
                >
                  {layoutChoices.map((value) => (
                    <button
                      key={value}
                      aria-pressed={
                        value === "b-inside-a"
                          ? nested
                          : arrangement(e) === value
                      }
                      disabled={blocked}
                      onClick={() =>
                        selectArrangement(
                          value === "b-inside-a" &&
                            arrangement(e) === "a-inside-b"
                            ? "a-inside-b"
                            : value,
                        )
                      }
                    >
                      <ArrangementIcon
                        value={
                          value === "b-inside-a" && nested
                            ? arrangement(e)
                            : value
                        }
                      />
                      <span>{arrangementNames[value]}</span>
                    </button>
                  ))}
                </div>
              )}
              <p className="vn-view-note">
                {view === "pupil"
                  ? "Pupil view · exports keep your pupil blanks and hidden answers."
                  : "Answer view · exports reveal saved answers only. Editable files keep the pupil settings."}
              </p>
            </FoldCard>
            {mode === "edit" && (
              <FoldCard tool="venn" title="Diagram" icon={Shapes} summary={`${d.shape === "ovals" ? "Wider ovals" : "Circles"} · labels and definitions`}>
                <label>
                  Outline
                  <select
                    aria-label="Outline"
                    disabled={blocked || d.sets === 3}
                    value={d.shape}
                    onChange={(ev) =>
                      patch((n) => {
                        n.shape = ev.target.value as "circles" | "ovals";
                      })
                    }
                  >
                    <option value="circles">Circles</option>
                    <option value="ovals">Wider ovals</option>
                  </select>
                </label>
                {relationship(e) && (
                  <label>
                    Relationship caption
                    <select
                      aria-label="Relationship caption"
                      disabled={blocked}
                      value={e.document.caption}
                      onChange={(ev) => {
                        const n = structuredClone(e);
                        n.document.caption = ev.target.value as
                          | "off"
                          | "relationship"
                          | "line";
                        commit(n);
                      }}
                    >
                      <option value="off">No caption</option>
                      <option value="relationship">
                        {relationship(e)}
                      </option>
                      <option value="line">Pupil answer line</option>
                    </select>
                  </label>
                )}
                <details>
                  <summary>Labels and definitions</summary>
                  <p>
                    Click a label on the diagram or choose it here.
                  </p>
                  {d.labels.slice(0, d.sets + 1).map((l, i) => (
                    <div className="vn-label-row" key={i}>
                      <button
                        data-vn-anchor={"panel-label-" + i}
                        data-options-anchor=""
                        disabled={blocked}
                        onClick={() => openBox("label", i, "panel-label-" + i)}
                      >
                        {panelName(i)}: {l.text || "(empty)"}
                        <small>
                          {l.visibility === "hidden"
                            ? "Pupil space"
                            : l.visibility === "line"
                              ? "Pupil space on a dotted line"
                              : l.visibility === "omit"
                                ? "Left out"
                                : "Edit label"}
                        </small>
                      </button>
                    </div>
                  ))}
                  <label>
                    <input
                      type="checkbox"
                      checked={d.showDefinitions}
                      disabled={blocked}
                      onChange={(ev) =>
                        patch((n) => {
                          n.showDefinitions = ev.target.checked;
                        })
                      }
                    />
                    Show definitions above diagram
                  </label>
                  {d.definitions.slice(0, d.sets + 1).map((text, i) => (
                    <button
                      className="vn-definition"
                      key={i}
                      data-vn-anchor={"definition-" + i}
                        data-options-anchor=""
                      disabled={blocked}
                      onClick={() => openBox("definition", i, "definition-" + i)}
                    >
                      {panelName(i)} definition: {text || "Add text"}
                    </button>
                  ))}
                  <p>
                    Definitions describe your sets; they do not fill or
                    calculate regions. Geometry is schematic.
                  </p>
                </details>
              </FoldCard>
            )}
            {mode === "edit" && (
              <FoldCard tool="venn" title="Print size" icon={Ruler} summary={`${d.widthCm} cm wide · ${d.fontPt} pt`}>
                <div className="vn-pair">
                  <label>
                    Print width
                    <select
                      aria-label="Print width"
                      disabled={blocked}
                      value={d.widthCm}
                      onChange={(ev) =>
                        patch((n) => {
                          n.widthCm = Number(ev.target.value);
                        })
                      }
                    >
                      {[8, 9, 10, 11, 12, 13, 14, 15, 16].map((v) => (
                        <option key={v} value={v}>
                          {v} cm
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Text size
                    <select
                      aria-label="Text size"
                      value={d.fontPt}
                      disabled={blocked}
                      onChange={(ev) =>
                        patch((n) => {
                          n.fontPt = Number(ev.target.value);
                        })
                      }
                    >
                      {[10, 11, 12, 13, 14].filter((v) => v >= MIN_TEXT_PT).map((v) => (
                        <option key={v} value={v}>
                          {v} pt
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                  <label>
                    Lines
                    <select
                      aria-label="Lines"
                      value={d.lines ?? "normal"}
                      disabled={blocked}
                      onChange={(ev) =>
                        patch((n) => {
                          setLines(n, ev.target.value as LineWeight);
                        })
                      }
                    >
                      {LINE_WEIGHTS.map((v) => (
                        <option key={v} value={v}>
                          {LINE_WEIGHT_NAMES[v]}
                        </option>
                      ))}
                    </select>
                  </label>
              </FoldCard>
            )}
            {mode === "edit" && (
              <FoldCard tool="venn" title="Region contents" icon={Type} summary={`${activeMasks(e).length} regions`}>
                <p>
                  Click the diagram or choose a region. Lists, frequencies,
                  fractions, algebra and pupil blanks stay editable.
                </p>
                <div className="vn-regions">
                  {activeMasks(e).map((mask) => (
                    <button
                      key={mask}
                      data-vn-anchor={`panel-region-${mask}`}
                        data-options-anchor=""
                      disabled={blocked}
                      onClick={() => {
                        openBox("region", mask, `panel-region-${mask}`);
                      }}
                    >
                      <span>{regionName(mask, e)}</span>
                      <small>
                        {d.regions[mask].visibility === "hidden"
                          ? "Pupil space"
                          : d.regions[mask].visibility === "line"
                            ? "Pupil space on a dotted line"
                            : d.regions[mask].visibility === "omit"
                              ? "Left out"
                              : d.regions[mask].text ||
                              ((d.pictures ?? []).some((p) => p.mask === mask)
                                ? `${(d.pictures ?? []).filter((p) => p.mask === mask).length} sorting pictures`
                                : "") ||
                              (d.regions[mask].kind === "members"
                                ? "Empty member list"
                                : "Empty space")}
                      </small>
                    </button>
                  ))}
                </div>
                {help}
              </FoldCard>
            )}
            {mode === "edit" && (
              <VennPictures
                e={e}
                disabled={blocked}
                onEdit={(update, label) => {
                  if (blocked) return "Finish the open edit first.";
                  try {
                    const n = structuredClone(e);
                    update(n.document);
                    commit(n, label);
                    return null;
                  } catch (err) {
                    return err instanceof Error ? err.message : String(err);
                  }
                }}
              />
            )}
            {mode === "shade" && (
              <FoldCard tool="venn" title="Region shading" icon={Paintbrush} defaultOpen summary={shade === "hatch" ? "Monochrome hatching" : "Neutral grey"}>
                <label>
                  Shading style
                  <select
                    aria-label="Shading style"
                    disabled={blocked}
                    value={shade}
                    onChange={(ev) =>
                      setShade(ev.target.value as Region["shade"])
                    }
                  >
                    <option value="grey">Neutral grey</option>
                    <option value="hatch">Monochrome hatching</option>
                  </select>
                </label>
                <button
                  disabled={blocked}
                  data-vn-anchor="expression"
                  onClick={() => open("expression", 0, "expression")}
                >
                  Shade a set expression
                </button>
                <p>
                  Use stable set IDs:{" "}
                  {d.labels
                    .slice(1, d.sets + 1)
                    .map((l, i) => `${"ABC"[i]} = ${l.text || "unnamed"}`)
                    .join("; ")}
                  . ∩ means both; ∪ means either; ' means complement.
                </p>
                <button
                  disabled={blocked}
                  onClick={() =>
                    patch((n) =>
                      n.regions.forEach((r) => {
                        r.shade = "none";
                      }),
                    )
                  }
                >
                  Clear all shading
                </button>
                <div className="vn-regions">
                  {activeMasks(e).map((mask) => (
                    <button
                      key={mask}
                      disabled={blocked}
                      aria-pressed={d.regions[mask].shade !== "none"}
                      onClick={() =>
                        patch((n) => {
                          n.regions[mask].shade =
                            n.regions[mask].shade === shade
                              ? "none"
                              : shade;
                        })
                      }
                    >
                      {regionName(mask, e)}
                      <small>{d.regions[mask].shade}</small>
                    </button>
                  ))}
                </div>
                {help}
              </FoldCard>
            )}
          </aside>
        </section>
        {recovery !== null && (
          <section className="panel-card vn-recovery" role="alert">
            <h2>Protect saved data</h2>
            <p>{message}</p>
            <button
              onClick={() => {
                downloadBlob(
                  new Blob([recovery], { type: "application/json" }),
                  downloadName("venn", "json", { recovery: true }),
                );
                setProtectedCopy(true);
              }}
            >
              Download protected data
            </button>
            <button onClick={() => downloadEditable(e)}>
              Save current diagram
            </button>
            <button
              disabled={!protectedCopy}
              onClick={() => {
                try {
                  if (!keepStored(recovery)) {
                    setRecovery(localStorage.getItem(STORAGE) ?? "");
                    setProtectedCopy(false);
                    setMessage(
                      "Saved data changed again. Download this latest copy first.",
                    );
                    return;
                  }
                  setRecovery(null);
                  setMessage("");
                } catch {
                  setMessage(
                    "Storage is unavailable. Keep your downloaded files.",
                  );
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
              consumeVennLink();
              setPending(null);
            }}
            onConfirm={() => {
              if (busy || recovery !== null || draft !== null) return;
              consumeVennLink();
              lastGood.current = { pupil: null, answer: null, both: null };
              commit(pending.e, stepName(pending.title));
              setPending(null);
              setSelected(null);
              setView("pupil");
            }}
          >
            <p>{pending.explanation}</p>
            <div
              className="ratio-import-preview"
              dangerouslySetInnerHTML={{
                __html: renderSvg(forView(pending.e, "pupil")),
              }}
            />
          </RatioDialog>
        )}
        {box && boxAnchor && (
          <OptionsBox
            anchor={boxAnchor}
            anchorKey={box.anchor}
            hidden={!active}
            focusField={!coarse}
            // Beside the diagram, the box stays over the diagram's card and never covers the settings.
            // Beside the whole diagram, so it never covers a neighbouring region or label.
            placeBy={boxAnchor.closest<HTMLElement>(".vn-resource")}
            bounds={boxAnchor.closest(".vn-resource") ? boxAnchor.closest<HTMLElement>(".editor-card") : null}
            title={box.type === "region" ? regionName(box.index, e) : `${panelName(box.index)} ${box.type}`}
            // A refused value keeps the box open, so it stays visible until it is fixed.
            onClose={() => {
              if (!refused.current) {
                closeBox();
                setSelected(null);
              }
            }}
          >
            <div className="vn-box">
              {box.type === "region" && (() => {
                const r = d.regions[box.index], seen = pupilSees(r.visibility);
                return (
                  <>
                    <label>
                      Region content
                      {/* Live as typed (STA-01): the first character makes an empty region a member list. */}
                      <LiveField
                        key={box.anchor}
                        label="Region content"
                        value={r.text}
                        multiline={r.kind === "members" || r.kind === "empty"}
                        maxLength={660}
                        placeholder="6, 12, 18"
                        onType={(text) =>
                          liveEdit(box.anchor, (n) => {
                            n.regions[box.index].text = text;
                            if (n.regions[box.index].kind === "empty" && text.trim()) n.regions[box.index].kind = "members";
                          }, `edit ${regionWords(box.index)}`)
                        }
                        onDone={typing.end}
                      />
                    </label>
                    <label>
                      Content type
                      <select
                        aria-label="Content type"
                        value={r.kind}
                        disabled={blocked}
                        onChange={(ev) => {
                          const kind = ev.target.value as Region["kind"];
                          if (boxEdit((n) => {
                            n.regions[box.index].kind = kind;
                          }, "content type")) return;
                          // The old text does not suit the new type: the type still changes, the text starts blank, and Undo brings it back.
                          if (boxEdit((n) => {
                            n.regions[box.index].kind = kind;
                            n.regions[box.index].text = "";
                          }, "content type"))
                            undoNote.say("Content type changed · the old text did not fit, so the region starts blank");
                        }}
                      >
                        {kinds.map((k) => (
                          <option key={k} value={k}>
                            {
                              {
                                empty: "Nothing written",
                                members: "Member list",
                                frequency: "Frequency",
                                number: "Number or fraction",
                                algebra: "Algebraic label",
                                text: "Ordinary text",
                              }[k]
                            }
                          </option>
                        ))}
                      </select>
                    </label>
                    <VisibilitySwitch name="What pupils see" caption="What pupils see" value={seen} disabled={blocked} onChange={(v) => setRegionVisibility(box.index, v)} />
                    {seen === "hidden" && (
                      <label className="vn-check">
                        <input
                          type="checkbox"
                          checked={r.visibility === "line"}
                          disabled={blocked}
                          onChange={(ev) =>
                            boxEdit((n) => {
                              n.regions[box.index].visibility = ev.target.checked ? "line" : "hidden";
                            }, ev.target.checked ? "dotted answer line" : "plain pupil space")
                          }
                        />
                        On a dotted answer line
                      </label>
                    )}
                    <p className="vn-note">
                      Separate members with commas. Each change shows as you type and is one undo step. An empty region prints nothing (not 0).
                    </p>
                  </>
                );
              })()}
              {box.type === "label" && (() => {
                const l = d.labels[box.index], seen = pupilSees(l.visibility);
                return (
                  <>
                    <label>
                      Label text
                      <LiveField
                        key={box.anchor}
                        label="Label text"
                        value={l.text}
                        maxLength={24}
                        onType={(text) =>
                          liveEdit(box.anchor, (n) => {
                            n.labels[box.index].text = text;
                          }, `edit ${labelName(box.index)} label`)
                        }
                        onDone={typing.end}
                      />
                    </label>
                    {/* STA-05: the definition belongs to the set, so it is here too. */}
                    <label>
                      Definition (printed above)
                      <LiveField
                        key={`${box.anchor}-definition`}
                        label="Definition"
                        value={d.definitions[box.index]}
                        maxLength={120}
                        placeholder={box.index === 0 ? "1, 2, 3, ..., 20" : "multiples of 3"}
                        onType={(text) =>
                          liveEdit(`${box.anchor}-definition`, (n) => {
                            n.definitions[box.index] = text;
                            if (text.trim()) n.showDefinitions = true;
                          }, `edit ${labelName(box.index)} definition`)
                        }
                        onDone={typing.end}
                      />
                      <span className="qs-field-note">Prints as {definitionLine(e, box.index) || `${box.index === 0 ? "ξ" : "ABC"[box.index - 1]} = {…}`}</span>
                    </label>
                    <VisibilitySwitch name="What pupils see" caption="What pupils see" value={seen} disabled={blocked} onChange={(v) => setLabelVisibility(box.index, v)} />
                    {seen === "hidden" && (
                      <label className="vn-check">
                        <input
                          type="checkbox"
                          checked={l.visibility === "line"}
                          disabled={blocked}
                          onChange={(ev) =>
                            boxEdit((n) => {
                              n.labels[box.index].visibility = ev.target.checked ? "line" : "hidden";
                            }, ev.target.checked ? "dotted answer line" : "plain pupil space")
                          }
                        />
                        On a dotted answer line
                      </label>
                    )}
                  </>
                );
              })()}
              {box.type === "definition" && (
                <label>
                  Definition text
                  <LiveField
                    key={box.anchor}
                    label="Definition text"
                    value={d.definitions[box.index]}
                    maxLength={120}
                    onType={(text) =>
                      liveEdit(box.anchor, (n) => {
                        n.definitions[box.index] = text;
                        if (text.trim()) n.showDefinitions = true;
                      }, `edit ${labelName(box.index)} definition`)
                    }
                    onDone={typing.end}
                  />
                  <span className="qs-field-note">Prints as {definitionLine(e, box.index) || "nothing yet"}. Braces and the set name are added for you.</span>
                </label>
              )}
              {boxError && (
                <p className="vn-error" role="alert">
                  {boxError}
                </p>
              )}
            </div>
          </OptionsBox>
        )}
        {draft && (
          <VennFloatingEditor
            active={active && !pending && recovery === null}
            anchor={draft.anchor}
            title={draft.title}
          >
            <form
              onSubmit={(ev) => {
                ev.preventDefault();
                applyDraft();
              }}
            >
              <label>
                Set expression
                <input
                  aria-label="Set expression"
                  value={draft.text}
                  aria-invalid={!!draftError}
                  onChange={(ev) => {
                    setDraft({ ...draft, text: ev.target.value });
                    setDraftError("");
                  }}
                />
              </label>
              <>
                  <div className="vn-expression-buttons">
                    {[
                      ..."ABC".slice(0, d.sets),
                      " ∪ ",
                      " ∩ ",
                      "'",
                      "(",
                      ")",
                    ].map((s) => (
                      <button
                        type="button"
                        key={s}
                        onClick={() =>
                          setDraft({ ...draft, text: draft.text + s })
                        }
                      >
                        {s}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, text: "" })}
                    >
                      Clear
                    </button>
                  </div>
                  <p className="vn-note">
                    For example {d.sets === 1 ? "A'" : "A ∩ B or (A ∪ B)'"}.
                    Applying replaces the current shading.
                  </p>
                </>

              {draftError && (
                <p className="vn-error" role="alert">
                  {draftError}
                </p>
              )}
              <div className="vn-actions">
                <button type="submit">Apply</button>
                <button type="button" onClick={closeDraft}>
                  Cancel
                </button>
              </div>
            </form>
          </VennFloatingEditor>
        )}
      </main>
    </div>
  );
}
