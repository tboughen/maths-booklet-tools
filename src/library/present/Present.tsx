/**
 * Present a booklet from the Resource library (docs/tools/PRESENT-BOOKLETS.md, Tim's option A, 28 Nov 2026):
 * the delivered PDF sides in one scrolling column on a light surround that is writable too, with the Question
 * Bank's pen rail, zoom and coloured overlays. Pupil | Answers swaps the page underneath: the answers copy
 * has the pupil copy's layout, so the ink on a side stays put. Ink is screen-only and never reaches a download.
 * Since 15 Dec 2026 it opens straight into the full-screen ribbon (Tim): the lesson card (Class, Version, Teacher
 * notes) is behind the lesson code, All pages behind the page you're on, feedback behind the lilac icon.
 */
import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { ChevronLeft, LoaderCircle, Map as MapIcon, Minus, Plus, Presentation, RotateCcw, X } from "lucide-react";
import { loadPdfUrl, renderPdfPage } from "../../bank/pdf";
import { AnnotationBar } from "../../bank/AnnotationBar";
import type { RailPlace } from "../../bank/railPlace";
import { AnnotationLayer, type AnnotationSettings } from "../../bank/AnnotationLayer";
import { MathsTools } from "../../bank/MathsTools";
import type { MathsTool, P } from "../../bank/mathsToolsGeometry";
import { finishBoardStep, useBoardTools } from "./constructionTools";
import { Spotlight } from "../../bank/Spotlight";
import { usePen } from "../../bank/usePen";
import { annotationReducer, hasInk, type AnnotationAction, type AnnotationState, layerOf, type Stroke } from "../../bank/annotations";
import { overlayColour, overlayPreference, type Overlay } from "../../bank/overlays";
import { OverlaySquares } from "../../bank/OverlaySquares";
import { starterNumbers, type Library, type LibraryFile, type Resource } from "../model";
import { readSettings, useSettingsSync } from "../../site/siteSettings";
import { onlyClassInYear, thisYearsClasses } from "../../settings/classes";
import { classRecord, className, dropDraft, lastBuildFor, lastClass, loadClass, loadClassSite, loadDraft, localBuilds, newerRecord, recentClasses, rememberClass, rememberLastClass, saveClass, saveClassSite, saveDraft, setTeacher, siteBuilds, takeCarryOn, type ClassRecord, type Stopped } from "./presentStore";

/** What a save would change: the ink and the side, not the time the place was last seen. */
const recordShape = (r: ClassRecord) => JSON.stringify([r.sides, r.stopped?.side, r.stopped?.flag, r.stopped?.of, r.stopped?.lesson, r.stopped?.nextFrom, r.live ?? {}]);
/** Two live tool views the same, so a board's report of what it shows saves nothing new. */
const sameView = (a: LiveView | undefined, b: LiveView) => !!a && JSON.stringify(a) === JSON.stringify(b);
import { ALL_NOTES, askParts, hasNotes, isLiveTool, liveInkSide, noteBoxes, sideNotes, toggleAllNotes, type NoteKinds, type SideNotes } from "./teacherNotes";
import { noteTokens } from "../../../packages/resource-core/src/teacher-notes-read";
import { LiveOverlay, type LiveOpen } from "./LiveOverlay";
import type { LiveView } from "../../live/LiveBoard";
import type { LiveToolSpot } from "../../../packages/resource-core/src/booklet-launch";
import { DisplayRibbon } from "./DisplayRibbon";
import { ribbonCode } from "./ribbonParts";
import { useDisplayClock } from "./useDisplayClock";

import { bookletSections, buildLabel, buildUrl, classNext, findBuild, fitScale, starterPage, stepZoom, type BookletSection, type PresentBuild, type ZoomFit } from "./presentModel";
import { useMouseGrab, useTouchScroll } from "./touchScroll";
import { plain, unitInk, unitOffset } from "./unitLaunches";
import { ModelBoard, WhiteboardIcon, type LocalInk, type ModelDrawer, type ModelEngine, type ModelKey, type ModelStart } from "./ModelBoard";
import type { Launch, LaunchSource, LaunchSpot, ModelSpot } from "../../../packages/resource-core/src/booklet-launch";
import "./present.css";

type Size = { width: number; height: number };
/** The Model button's height, its gap in from the right of the card's box, and its middle down from the card's top, in millimetres. */
const MODEL_BUTTON = 6.4, MODEL_INSET = 3, MODEL_DOWN = 5.6;

/** PDF points in a millimetre: the sides are drawn in points, launches are placed in millimetres. */
const MM_PT = 72 / 25.4;
type InkAction = AnnotationAction | { type: "replace"; state: AnnotationState };
/** The Question Bank's ink history, plus loading a class's saved ink in one go. */
const inkReducer = (state: AnnotationState, action: InkAction) => (action.type === "replace" ? action.state : annotationReducer(state, action));
/** Sends one comment on this booklet to the library feedback queue; `off` says why feedback is unavailable. */
export type PresentFeedback = { off?: string; send: (resource: Resource, text: string) => Promise<string> };
type Props = { list: Library; id: string; at?: string; /** A starter run opened at one starter's page (the numbers on its library row). */ page?: number; /** Called once the starter page has been opened, so the address stops forcing it. */ onPageUsed?: () => void; onClose: () => void; onPick: (id: string, at?: string) => void; feedback?: PresentFeedback };
/** A comment pinned to a spot on a side (PDF points from the top left). Quick notes come from N during a lesson. */
type Pin = { id: number; side: number; x: number; y: number; text: string; quick: boolean };

/** Both copies of one build, opened together so switching is instant. */
function useBuildDocs(build?: PresentBuild, retry = 0) {
  const [docs, setDocs] = useState<{ key: string; pupil?: PDFDocumentProxy; answers?: PDFDocumentProxy; sizes: Size[]; error?: string }>({ key: "", sizes: [] });
  useEffect(() => {
    if (!build) return;
    let live = true;
    setDocs({ key: build.key, sizes: [] });
    (async () => {
      const pupil = await loadPdfUrl(buildUrl(build.pupil), retry > 0);
      const sizes: Size[] = [];
      for (let n = 1; n <= pupil.numPages; n++) { const v = (await pupil.getPage(n)).getViewport({ scale: 1 }); sizes.push({ width: v.width, height: v.height }); }
      const answers = build.answers ? await loadPdfUrl(buildUrl(build.answers), retry > 0).catch(() => undefined) : undefined;
      if (live) setDocs({ key: build.key, pupil, answers, sizes });
    })().catch(() => { if (live) setDocs({ key: build.key, sizes: [], error: "This booklet could not load. Check your connection and try again." }); });
    return () => { live = false; };
  }, [build, retry]);
  return docs;
}

/**
 * The lesson's launches (docs/tools/PRESENT-BOOKLETS.md "Model board"), read from its source file: where each launch's
 * question, Worked example and Our turn print, and a drawer for its Model board frames. The booklet renderer loads
 * only when a booklet has launches. A unit booklet (Tim, 8 Dec 2026) has no source of its own: it gathers the launches
 * of its unit's lessons and finds where each lesson's pages are in it by their printed words (`unitOffset`).
 */
type Launches = { key: string; spots: LaunchSpot[]; launch: (i: number) => Launch | undefined; draw: (launch: number) => ModelDrawer;
  /** The launch's question family, when the engine made its whiteboards. */ engine: (i: number) => ModelEngine | undefined;
  /** The launch's number in its ink keys (`L<n>`): stable while the unit's lessons gain launches. */ ink: (i: number) => number };
type Core = typeof import("../../../packages/resource-core/src/booklet-launch");
type EngineCore = typeof import("../../../packages/resource-core/src/engine-launch");
/** The engine's code, loaded only for a booklet whose launches say which family made them. */
const engineFor = (source: LaunchSource) => (source.launches.some((l) => l.made) ? import("../../../packages/resource-core/src/engine-launch") : Promise.resolve(undefined));
/** One lesson's launches: its source, where they print in the lesson's own sides, and a drawer. */
function lessonLaunches(core: Core, source: LaunchSource, eng?: EngineCore) {
  const spots = core.launchSpots(source);
  const cache = new Map<string, ReturnType<ModelDrawer>>();
  const draw = (index: number): ModelDrawer => (k) => {
    const id = `${index}|${k}`;
    if (cache.has(id)) return cache.get(id) ?? null;
    const launch = source.launches[index], model = spots.find((l) => l.launch === index)?.model;
    let found: ReturnType<ModelDrawer> = null;
    if (k.startsWith("y")) { const card = launch?.youDo[Number(k.slice(1)) - 1]; if (card) found = core.modelPictures(source, launch.lesson, launch.section, card, false); }
    else if (launch && model) { const card = source.booklet.document.lessons[launch.lesson].sections[model.section].cards[k === "e" ? 0 : 1]; if (card) found = core.modelPictures(source, launch.lesson, model.section, card, k === "e"); }
    cache.set(id, found);
    return found;
  };
  const engines = new Map<number, ModelEngine | undefined>();
  const engine = (index: number): ModelEngine | undefined => {
    if (engines.has(index)) return engines.get(index);
    const launch = source.launches[index], found = eng && launch ? eng.launchFamily(launch) : null;
    const drawn = (w: ReturnType<EngineCore["anotherWhiteboard"]>) => {
      const pictures = w && launch && core.modelPictures(source, launch.lesson, launch.section, w.card, false);
      return w && pictures ? { pictures, key: w.key, seed: w.ref.seed } : null;
    };
    const made: ModelEngine | undefined = !eng || !launch || !found ? undefined : {
      levels: found.levels.map((l) => ({ level: l.level, name: l.name })),
      usable: eng.launchLevels(launch).map((l) => l.level),
      levelOf: (n) => eng.whiteboardLevel(launch, n),
      another: (level, avoid, help) => drawn(eng.anotherWhiteboard(launch, level, avoid, undefined, help)),
      helps: eng.launchHelps(launch),
      same: (n, help) => drawn(eng.sameWhiteboard(launch, n, help)),
      // A whiteboard made on the board comes from the family as the app has it now, not the launch's saved version.
      remade: (seed, level, help) => drawn(eng.remadeWhiteboard(launch, { family: found.family.id, version: found.family.version, level, seed }, help)),
    };
    engines.set(index, made);
    return made;
  };
  return { source, spots, draw, engine };
}
const fetchSource = async (file: LibraryFile) => {
  const response = await fetch(buildUrl(file), { cache: "force-cache" });
  if (!response.ok) return null;
  const raw = (await response.json()) as { launches?: unknown };
  return Array.isArray(raw?.launches) && raw.launches.length ? raw : null;
};
function useLaunches(list: Library, build?: PresentBuild, pupil?: PDFDocumentProxy) {
  const [found, setFound] = useState<Launches | null>(null);
  const key = build?.key, href = build?.source ? buildUrl(build.source) : undefined;
  const unit = build?.resource.type === "unit-booklet" ? build.resource : undefined;
  useEffect(() => {
    setFound(null);
    if (!key || !build) return;
    let live = true;
    void (async () => {
      if (!unit) {
        if (!href || !build.source) return;
        const raw = await fetchSource(build.source);
        if (!raw) return;
        const core = await import("../../../packages/resource-core/src/booklet-launch");
        const source = core.readLaunchSource(raw);
        if (!source?.launches.length || !live) return;
        const one = lessonLaunches(core, source, await engineFor(source));
        if (!live) return;
        setFound({ key, spots: one.spots, launch: (i) => source.launches[i], draw: one.draw, engine: one.engine, ink: (i) => i + 1 });
        return;
      }
      if (!pupil) return;
      // A unit booklet: its unit's lessons, in order, each with launches in its current source.
      const lessons = list.resources.filter((r) => r.type === "lesson-booklet" && r.year === unit.year && r.unit === unit.unit && r.version === "Main")
        .sort((a, b) => (a.lesson ?? "").localeCompare(b.lesson ?? "", undefined, { numeric: true }));
      const sources = (await Promise.all(lessons.map(async (r) => { const f = r.files.find((x) => x.role === "source" && x.format === "json"); return f ? { r, raw: await fetchSource(f).catch(() => null) } : null; })))
        .filter((x): x is { r: Resource; raw: NonNullable<Awaited<ReturnType<typeof fetchSource>>> } => !!x?.raw);
      if (!sources.length || !live) return;
      const core = await import("../../../packages/resource-core/src/booklet-launch");
      const pages: string[] = [];
      for (let n = 1; n <= pupil.numPages; n++) {
        const text = await (await pupil.getPage(n)).getTextContent();
        pages.push(plain(text.items.map((t) => ("str" in t ? t.str : "")).join("")));
      }
      const spots: LaunchSpot[] = [], parts: { launch: Launch; draw: ModelDrawer; engine: () => ModelEngine | undefined; ink: number }[] = [];
      const read = sources.map(({ r, raw }) => ({ r, source: core.readLaunchSource(raw) }));
      const eng = read.some((x) => x.source?.launches.some((l) => l.made)) ? await import("../../../packages/resource-core/src/engine-launch") : undefined;
      read.forEach(({ r, source }, li) => {
        if (!source?.launches.length) return;
        // Whiteboards-only launches (one on every engine question) can sit on check in and retrieval cards whose words
        // repeat elsewhere in the unit: the lesson's place is found from its own launches when it has any.
        const one = lessonLaunches(core, source, eng), own = one.spots.filter((s) => !source.launches[s.launch]?.whiteboards);
        const offset = unitOffset(pages, source, own.length ? own : one.spots);
        if (offset == null) return;
        const n = Number(/\.(\d+)/.exec(r.lesson ?? "")?.[1] ?? li + 1);
        one.spots.forEach((spot) => {
          const at = parts.length, handBefore = parts.filter((p) => !p.launch.whiteboards).length;
          parts.push({ launch: source.launches[spot.launch], draw: one.draw(spot.launch), engine: () => one.engine(spot.launch), ink: unitInk(n, spot.launch, !!source.launches[spot.launch]?.whiteboards, handBefore) });
          spots.push({ ...spot, launch: at, side: spot.side + offset, sides: pupil.numPages, ...(spot.model ? { model: { ...spot.model, cards: spot.model.cards.map((c) => ({ ...c, side: c.side + offset })) } } : {}) });
        });
      });
      if (!spots.length || !live) return;
      if (!live) return;
      setFound({ key, spots, launch: (i) => parts[i]?.launch, draw: (i) => parts[i]?.draw ?? (() => null), engine: (i) => parts[i]?.engine(), ink: (i) => parts[i]?.ink ?? i + 1 });
    })().catch(() => undefined);
    return () => { live = false; };
  }, [key, href, unit, list, build, pupil]);
  return found?.key === key ? found : null;
}

/** Where each live tool's question prints in a lesson booklet, from its source file; nothing for a unit booklet. */
function useLiveSpots(build?: PresentBuild) {
  const [found, setFound] = useState<{ key: string; spots: LiveToolSpot[] } | null>(null);
  const key = build?.key, file = build?.resource.type === "unit-booklet" ? undefined : build?.source;
  useEffect(() => {
    if (!key || !file || found?.key === key) return;
    let live = true;
    void (async () => {
      const response = await fetch(buildUrl(file), { cache: "force-cache" });
      if (!response.ok) return;
      const core = await import("../../../packages/resource-core/src/booklet-launch");
      const source = core.readLaunchSource(await response.json());
      if (live && source) setFound({ key, spots: core.liveToolSpots(source.booklet) });
    })().catch(() => undefined);
    return () => { live = false; };
  }, [key, file, found?.key]);
  return found && found.key === key ? found.spots : undefined;
}

type Anchor = { side: number; at: number; across: number };
/** The side under the middle of the stage, and where the middle is on it as fractions of its height and width. */
function middleSide(el: HTMLElement): Anchor | null {
  const s = el.getBoundingClientRect(), middle = s.top + el.clientHeight / 2, centre = s.left + el.clientWidth / 2;
  let best: Anchor | null = null, distance = Infinity;
  el.querySelectorAll<HTMLElement>("[data-side]").forEach((page) => {
    const r = page.getBoundingClientRect();
    const d = middle < r.top ? r.top - middle : middle > r.bottom ? middle - r.bottom : 0;
    if (d < distance) { distance = d; best = { side: Number(page.dataset.side), at: r.height ? (middle - r.top) / r.height : 0, across: r.width ? (centre - r.left) / r.width : 0.5 }; }
  });
  return best;
}

export default function Present({ list, id, at, page, onPageUsed, onClose, onPick, feedback }: Props) {
  const { builds, build } = useMemo(() => findBuild(list, id, at), [list, id, at]);
  const [retry, setRetry] = useState(0);
  const docs = useBuildDocs(build, retry);
  const launches = useLaunches(list, build, docs.key === build?.key ? docs.pupil : undefined);
  // The board open over the page: how it opened, and the ribbon's Model and Whiteboards ticks (at least one on).
  const [modelOpen, setModelOpen] = useState<{ launch: number; start: ModelStart; model: boolean; boards: boolean } | null>(null);
  const launchOpen = modelOpen?.launch ?? null;
  useEffect(() => setModelOpen(null), [build?.key]);
  // A live tool open over the lesson (docs/tools/LIVE-TOOLS.md). Its ink is kept with the class's ink for this build.
  const [liveOpen, setLiveOpen] = useState<LiveOpen | null>(null);
  const [answers, setAnswers] = useState(false);
  const [fit, setFit] = useState<ZoomFit>("width");
  const [zoom, setZoom] = useState(1);
  const [overlay, setOverlay] = useState<Overlay>(overlayPreference);
  useEffect(() => { try { localStorage.setItem("qb-overlay", overlay); } catch { /* Optional device preference, shared with the Question Bank. */ } }, [overlay]);
  // Present opens straight from the library in full screen (Tim, 15 Dec 2026): there is no page in between. The
  // class, version, teacher notes, all pages and feedback are in the ribbon (docs/tools/PRESENT-BOOKLETS.md).
  const display = true;
  const displayClock = useDisplayClock();
  const [ink, dispatchInk] = useReducer(inkReducer, {});
  const pen = usePen(ink, dispatchInk);
  const { annotating, prefs, resetHistory, handleKey: handlePenKey, close: closePen } = pen;
  // The pen rail can be moved; where it was left is kept with the pens, so it is the same everywhere the pen appears.
  const { setPrefs } = pen, rail = pen.prefs.rail, setRail = useCallback((place: RailPlace) => setPrefs((p) => ({ ...p, rail: place })), [setPrefs]);
  const [side, setSide] = useState(1);
  // Who is signed in: this browser's copies are kept apart for each teacher. Until the site has answered, nothing is read
  // or saved (ink drawn meanwhile stays on screen and is kept); with no sign-in (the dev server) the teacher is "". The
  // 15 s wait is only for a page where the settings are never asked for.
  const sync = useSettingsSync();
  const [waited, setWaited] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => setWaited(true), 15_000); return () => window.clearTimeout(id); }, []);
  // Once known, the teacher stays the same while Present is open, so a late answer never moves the ink to another label.
  const whoRef = useRef<string | undefined>(undefined);
  if (whoRef.current === undefined) whoRef.current = sync.email ?? (sync.status === "idle" && !waited ? undefined : "");
  const who = whoRef.current;
  if (who !== undefined) setTeacher(who);
  // The class being taught: its ink and place are saved for each exact build. Without a class, ink is kept in this
  // browser as a draft for the build, and goes with the class when one is chosen.
  const [cls, setCls] = useState<string>();
  const [recent, setRecent] = useState<ReturnType<typeof recentClasses>>([]);
  useEffect(() => { if (who !== undefined) setRecent(recentClasses()); }, [who]);
  // Present opens with the class this teacher last taught from this booklet, so its ink is there at once (Tim, 8 Dec
  // 2026: ink written in Display was missing when the lesson was opened again).
  // With none remembered, it opens with the teacher's only class in the booklet's year in Settings › My classes
  // (Tim, 10 Dec 2026: an NP17 lesson is Year 10 and 10T is his only Year 10 class). Change class still picks another.
  // A classless draft with ink on this build is never moved into a class nobody chose: then Present asks.
  const picked = useRef("");
  const resourceId = build?.resource.id;
  const resourceYear = build?.resource.year;
  const buildKey = build?.key;
  useEffect(() => {
    if (who === undefined || !resourceId || picked.current === resourceId) return;
    picked.current = resourceId;
    const hasDraft = !!buildKey && Object.values(loadDraft(buildKey)?.sides ?? {}).some((strokes) => strokes.length > 0);
    const last = lastClass(resourceId) ?? (hasDraft ? undefined : onlyClassInYear(thisYearsClasses(readSettings().classes).map((c) => c.code), resourceYear));
    if (last) setCls((c) => c ?? last);
  }, [who, resourceId, resourceYear, buildKey]);
  // Whichever way a class is in use on a booklet (chosen, picked for it, or carried from its starter), it is the one
  // the booklet opens with next time.
  useEffect(() => { if (who !== undefined && cls && resourceId) rememberLastClass(resourceId, cls); }, [who, cls, resourceId]);
  // The classes in Settings › My classes come first; recent classes not among them follow.
  const myClasses = thisYearsClasses(readSettings().classes).map((c) => c.code);
  const otherRecent = recent.filter((c) => !myClasses.includes(c.name));
  const [stopped, setStopped] = useState<Stopped>();
  // What the class saw on each live tool (its step and setup), kept with the class's ink (Tim, 9 December 2026).
  const [liveViews, setLiveViews] = useState<Record<string, LiveView>>({});
  const [resume, setResume] = useState<Stopped>();
  const [saveError, setSaveError] = useState(false);
  const [typed, setTyped] = useState("");
  // Teacher notes from the answers copy, shown on the pupil copy on screen only: each kind has its own tick, and T
  // turns them all off or on. The ticks are remembered in this browser.
  const [notesShown, setNotesShown] = useState<NoteKinds>(readShown);
  useEffect(() => { try { localStorage.setItem(SHOWN_KEY, JSON.stringify(notesShown)); } catch { /* not saved */ } }, [notesShown]);
  const tick = (kind: keyof NoteKinds) => <input type="checkbox" className="present-note-tick" checked={notesShown[kind]} onChange={(e) => setNotesShown((v) => ({ ...v, [kind]: e.target.checked }))}
    aria-label={`Show ${kind === "ncetm" ? "the NCETM links" : kind === "watch" ? "Watch for" : "Ask"} on the pupil copy`} title="Show on the pupil copy" />;
  const [notes, setNotes] = useState<Record<number, SideNotes>>({});
  // Feedback: comments pinned to a spot on a side, sent together. The quiet lilac icon on the ribbon opens the card;
  // pins show on the page only while it is open. N drops a quick note at any time.
  const [pins, setPins] = useState<Pin[]>([]);
  const [pinMode, setPinMode] = useState(false);
  const pinModeRef = useRef(pinMode); pinModeRef.current = pinMode;
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentMessage, setSentMessage] = useState("");
  const [exitAsk, setExitAsk] = useState(false);
  // Which class, and where Present opened, across the top for a few seconds (Tim, 15 Dec 2026).
  const [openNote, setOpenNote] = useState<{ text: string; stay?: boolean; fading?: boolean } | null>(null);
  const [lessonAsk, setLessonAsk] = useState(0);
  const lastPoint = useRef<{ side: number; x: number; y: number } | null>(null);
  const pinCount = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState<Size>({ width: 1200, height: 800 });

  const ready = docs.key === build?.key && !!docs.pupil;
  // A board or live tool over the page shows no answers, so the eye is off there, and the page always comes
  // back as the pupil copy: answers left on behind a board would show the class when the teacher goes Back
  // (review USE-02). A different booklet also opens as the pupil copy.
  const overPage = modelOpen !== null || liveOpen !== null;
  useEffect(() => setAnswers(false), [overPage, build?.key]);
  const overPageRef = useRef(overPage); overPageRef.current = overPage;
  const showAnswers = answers && !!docs.answers && !overPage;
  const pdf = showAnswers ? docs.answers : docs.pupil;
  const sizes = useMemo(() => (ready ? docs.sizes : []), [ready, docs.sizes]);
  // The side count saved with a place (My classes reads "of 8" and "finished"), read through a ref so a count still
  // loading never saves a new place by itself; left out until the copies are open.
  const sizesRef = useRef(sizes); sizesRef.current = sizes;
  // A unit booklet's lessons (set below), so a place also says which lesson it is in and where the next one starts.
  const sectionsRef = useRef<BookletSection[] | null>(null);
  const sideCount = useCallback((at?: number): Pick<Stopped, "of" | "lesson" | "nextLesson" | "nextFrom"> => {
    if (!sizesRef.current.length) return {};
    const list = sectionsRef.current, i = at === undefined || !list ? -1 : list.findIndex((s) => at >= s.from && at < s.from + s.pages);
    // In a lesson, the next lesson; on the booklet's start pages, its first lesson.
    const here = i >= 0 ? list![i] : undefined, inLesson = !!here?.label.startsWith("L");
    const next = inLesson || here?.label === "Start" ? list!.slice(i + 1).find((s) => s.label.startsWith("L")) : undefined;
    return { of: sizesRef.current.length, ...(inLesson ? { lesson: here!.label } : {}), ...(next ? { nextLesson: next.label, nextFrom: next.from } : {}) };
  }, []);
  useEffect(() => {
    setNotes({});
    const answers = docs.answers;
    if (!answers || docs.key !== build?.key) return;
    let live = true;
    (async () => { for (let n = 1; n <= answers.numPages && live; n++) { const found = await sideNotes(answers, n).catch(() => undefined); if (live && found) setNotes((old) => ({ ...old, [n]: found })); } })();
    return () => { live = false; };
  }, [docs.answers, docs.key, build?.key]);
  const mismatch = ready && !!docs.answers && docs.answers.numPages !== docs.pupil!.numPages;
  // A unit booklet's lessons for the Display ribbon and the class's place (My classes), read from the "Lesson N" badge
  // at the top of each page.
  const [sections, setSections] = useState<{ key: string; list: BookletSection[] | null }>({ key: "", list: null });
  useEffect(() => {
    const doc = docs.pupil, key = docs.key;
    if (!ready || !doc || build?.resource.type !== "unit-booklet" || sections.key === key) return;
    let gone = false;
    void (async () => {
      const tops: string[] = [];
      for (let n = 1; n <= doc.numPages && !gone; n++) {
        const items = (await (await doc.getPage(n)).getTextContent()).items.map((i) => ("str" in i ? i.str.trim() : "")).filter(Boolean);
        tops.push(items.slice(0, 2).join(" "));
      }
      if (!gone) setSections({ key, list: bookletSections(tops) });
    })().catch(() => { if (!gone) setSections({ key, list: null }); });
    return () => { gone = true; };
  }, [ready, docs.pupil, docs.key, build?.resource.type, sections.key]);
  useEffect(() => { sectionsRef.current = sections.key === docs.key ? sections.list : null; }, [sections, docs.key]);
  // The sections arrive after the pages: a place saved since Present opened gains its lesson then. An older place is
  // left as it was, so only looking at a booklet never makes it the class's newest.
  const openedAt = useRef(new Date().toISOString());
  useEffect(() => {
    if (sections.key !== docs.key || !sections.list) return;
    setStopped((old) => {
      if (!old || old.at < openedAt.current) return old;
      const more = sideCount(old.side);
      return more.lesson === old.lesson && more.nextFrom === old.nextFrom && more.of === old.of ? old : { ...old, ...more };
    });
  }, [sections, docs.key, sideCount]);
  // A starter run in Display is the starter board: one card fitted to the screen, beside the starter strip.
  const starterBoard = display && !!build?.resource.starter;
  const oneSide = useRef(false);
  useLayoutEffect(() => { oneSide.current = starterBoard; }, [starterBoard]);
  const scale = sizes.length ? fitScale(starterBoard ? "side" : fit, sizes[0], stageSize) * zoom : 1;
  const inkKey = (n: number | string) => `${build?.key}|${n}`;
  const liveUrl = liveOpen?.url ?? null;
  const liveRef = useRef(liveUrl);
  liveRef.current = liveUrl;
  // Another booklet or version closes the tool: it belonged to the lesson that was open.
  useEffect(() => setLiveOpen(null), [build?.key]);
  // Where each live tool's question prints, from the lesson's own plan (lesson booklets with a source file).
  const liveSpots = useLiveSpots(liveOpen ? build : undefined);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setStageSize({ width: el.clientWidth, height: el.clientHeight }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // The place in view: the side under the middle of the stage and how far down that side the middle is, as a fraction
  // of its height. Kept on every scroll, so anything that resizes the pages (a zoom, a fit, folding or opening the
  // Display ribbon, a window resize) puts the same spot back under the middle (Tim, 5 Dec 2026: no jumping about).
  const anchor = useRef<Anchor | null>(null);
  // Where the last restore put the stage: its own scroll event must not move the place (a clamp at the top would).
  const restored = useRef<{ top: number; left: number } | null>(null);
  // The side under the middle of the stage is the current side.
  const onScroll = useCallback(() => {
    const el = stage.current;
    // The starter board shows one starter at a time (Tim, 3 Dec 2026): the numbers and arrows choose it, never a scroll.
    if (!el || oneSide.current) return;
    const found = middleSide(el), r = restored.current;
    restored.current = null;
    if (!r || Math.abs(el.scrollTop - r.top) >= 1 || Math.abs(el.scrollLeft - r.left) >= 1) anchor.current = found;
    setSide(found?.side ?? 1);
  }, []);
  // A side asked for before the booklet has opened is shown as soon as it has.
  const pendingSide = useRef<number | null>(null);
  const goTo = useCallback((n: number) => {
    const page = stage.current?.querySelector<HTMLElement>(`[data-side="${n}"]`);
    if (!page || !stage.current) { pendingSide.current = n; return; }
    pendingSide.current = null;
    stage.current.scrollTo({ top: page.offsetTop - 16, behavior: "auto" });
    restored.current = null;
    anchor.current = middleSide(stage.current) ?? anchor.current;
    setSide(n);
  }, []);
  // A zoom, a fit or a resized stage keeps the same place in the booklet in view.
  const rememberPlace = useCallback(() => { const el = stage.current; if (el && !oneSide.current) anchor.current = middleSide(el) ?? anchor.current; }, []);
  useLayoutEffect(() => {
    const el = stage.current, a = anchor.current;
    if (!el || !a || oneSide.current) return;
    const page = el.querySelector<HTMLElement>(`[data-side="${a.side}"]`);
    if (!page) return;
    const s = el.getBoundingClientRect(), r = page.getBoundingClientRect();
    const top = el.scrollTop + r.top - s.top + a.at * r.height - el.clientHeight / 2;
    const left = el.scrollLeft + r.left - s.left + a.across * r.width - el.clientWidth / 2;
    if (Math.abs(top - el.scrollTop) < 1 && Math.abs(left - el.scrollLeft) < 1) return;
    el.scrollTop = top; el.scrollLeft = left;
    restored.current = { top: el.scrollTop, left: el.scrollLeft };
  }, [scale, stageSize.height]);
  // Going in or out of Display resizes the stage: the current side comes back to the top once the new size settles.
  const sideRef = useRef(side); sideRef.current = side;
  const settle = useRef(0);
  useLayoutEffect(() => { settle.current = performance.now() + 400; }, []);
  useLayoutEffect(() => { if (pendingSide.current) goTo(pendingSide.current); else if (performance.now() < settle.current) goTo(sideRef.current); }, [scale, ready, goTo]);
  const changeZoom = useCallback((next: number | ((z: number) => number)) => { rememberPlace(); setZoom(next); }, [rememberPlace]);
  const changeFit = (next: ZoomFit) => { rememberPlace(); setFit(next); setZoom(1); };

  // Ink: undo and redo walk back through the sides in the order they were drawn on.
  const inkRef = useRef(ink); inkRef.current = ink;
  const { commit } = pen;

  // Choosing a class (or another build) loads that class's ink and place; its last place is offered, never forced.
  // Each record is saved in this browser at once and on the site ten seconds later (and as the page closes), so it
  // follows the teacher to another computer. Whichever copy is newer wins when a class opens.
  const loaded = useRef("");
  const [site, setSite] = useState<"checking" | "on" | "off" | "failed">("checking");
  const [siteList, setSiteList] = useState<{ build: string; updated: string }[]>([]);
  const siteReady = useRef("");
  const shape = useRef("");
  const pendingSite = useRef<{ cls: string; key: string; record: ClassRecord } | undefined>(undefined);
  const siteTimer = useRef<number | undefined>(undefined);
  const saveNow = useRef<(() => void) | undefined>(undefined);
  const flushSite = useCallback((keepalive = false) => {
    window.clearTimeout(siteTimer.current); siteTimer.current = undefined;
    const job = pendingSite.current;
    if (!job) return;
    pendingSite.current = undefined;
    void saveClassSite(job.cls, job.key, job.record, { keepalive }).then((ok) => {
      setSite(ok ? "on" : "failed");
      if (!ok && !keepalive && !pendingSite.current) { pendingSite.current = job; siteTimer.current = window.setTimeout(() => flushSite(), 30_000); }
    });
  }, []);
  const queueSite = useCallback((job: { cls: string; key: string; record: ClassRecord }) => {
    pendingSite.current = job;
    if (!siteTimer.current) siteTimer.current = window.setTimeout(() => flushSite(), 10_000);
  }, [flushSite]);
  useEffect(() => {
    const away = () => { if (document.visibilityState === "hidden") { saveNow.current?.(); flushSite(true); } };
    const leave = () => { saveNow.current?.(); flushSite(true); };
    document.addEventListener("visibilitychange", away); window.addEventListener("pagehide", leave);
    return () => { document.removeEventListener("visibilitychange", away); window.removeEventListener("pagehide", leave); saveNow.current?.(); flushSite(); };
  }, [flushSite]);
  const showRecord = useCallback((key: string, record: ClassRecord | undefined) => {
    const state: AnnotationState = {};
    for (const [n, strokes] of Object.entries(record?.sides ?? {})) state[`${key}|${n}`] = { strokes, past: [], future: [] };
    resetHistory();
    dispatchInk({ type: "replace", state });
    setStopped(record?.stopped); setResume(record?.stopped); setLiveViews((record?.live ?? {}) as Record<string, LiveView>);
  }, [resetHistory]);
  // The strokes on screen for a build that are not in `base`: ink drawn before a class was chosen, or while the site
  // copy was on its way. They are added to whatever copy is shown, never thrown away.
  const strokesSince = useCallback((key: string, base: ClassRecord | undefined) => {
    const added: Record<string, Stroke[]> = {};
    for (const [k, layer] of Object.entries(inkRef.current)) {
      if (!k.startsWith(`${key}|`)) continue;
      const n = k.slice(key.length + 1), known = new Set((base?.sides[n] ?? []).map((st) => st.id));
      const extra = layer.strokes.filter((st) => !known.has(st.id));
      if (extra.length) added[n] = extra;
    }
    return added;
  }, []);
  const withStrokes = (record: ClassRecord | undefined, added: Record<string, Stroke[]>): ClassRecord | undefined => {
    if (!Object.keys(added).length) return record;
    const sides: Record<string, Stroke[]> = { ...(record?.sides ?? {}) };
    for (const [n, extra] of Object.entries(added)) { const ids = new Set((sides[n] ?? []).map((st) => st.id)); sides[n] = [...(sides[n] ?? []), ...extra.filter((st) => !ids.has(st.id))]; }
    return { schema: 1, sides, stopped: record?.stopped, ...(record?.live ? { live: record.live } : {}), updated: record?.updated ?? "" };
  };
  // Nothing is saved for a class until its copies are settled (the site answered, or 4 s passed), so opening a class on
  // a slow connection never sends an older copy over a newer one.
  const [readyFor, setReadyFor] = useState("");
  const shown = useRef<{ key: string; base?: ClassRecord }>({ key: "" });
  // The build whose draft is on screen, when no class is chosen: only then is the draft saved.
  const draftFor = useRef("");
  const draftCarried = useRef("");
  // The ink on screen when a copy was loaded: until the loaded copy is drawn, there is nothing new to save.
  const loadedInk = useRef<AnnotationState | undefined>(undefined);
  useEffect(() => {
    const key = build?.key;
    if (!key || who === undefined) return;
    // Ink drawn on this build before a class was chosen (on screen, from this browser's draft) goes with the class.
    const carry = cls && !loaded.current && shown.current.key === key ? strokesSince(key, undefined) : {};
    // Only a draft that was on screen and went with the class is removed once the class is saved.
    draftCarried.current = cls && !loaded.current && shown.current.key === key ? key : "";
    const here = cls ? loadClass(cls, key) : undefined;
    const draft = cls ? undefined : loadDraft(key);
    // Ink drawn while the teacher was still being looked up is kept too.
    showRecord(key, cls ? withStrokes(here, carry) : shown.current.key === key ? draft : withStrokes(draft, strokesSince(key, draft)));
    shown.current = { key, base: here };
    shape.current = recordShape(cls ? here ?? classRecord({}, undefined) : draft ?? classRecord({}, undefined));
    setSaveError(false);
    loaded.current = cls ? `${cls}|${key}` : "";
    draftFor.current = cls ? "" : key;
    loadedInk.current = inkRef.current;
    siteReady.current = "";
    setReadyFor("");
    if (!cls) return;
    let live = true;
    const id = `${cls}|${key}`;
    setSite("checking");
    const late = new Promise<undefined>((done) => window.setTimeout(() => done(undefined), 4000));
    void Promise.race([loadClassSite(cls, key), late]).then((remote) => {
      if (!live) return;
      if (remote === undefined) setSite("off");
      else {
        setSite("on"); siteReady.current = id;
        if (remote && newerRecord(here, remote) === remote && remote.updated !== here?.updated) {
          showRecord(key, withStrokes(remote, strokesSince(key, here)));
          shown.current = { key, base: remote };
          shape.current = recordShape(remote);
          saveClass(cls, key, remote);
        } else if (here && (!remote || here.updated !== remote.updated)) queueSite({ cls, key, record: here });
      }
      setReadyFor(id);
    });
    return () => { live = false; saveNow.current?.(); flushSite(); };
  }, [cls, build?.key, who, showRecord, strokesSince, queueSite, flushSite]);
  useEffect(() => {
    if (!cls) { setSiteList([]); return; }
    let live = true;
    void siteBuilds(cls).then((list) => { if (live) setSiteList(list ?? []); });
    return () => { live = false; };
  }, [cls]);
  const settled = !!cls && !!build && readyFor === `${cls}|${build.key}`;
  // The place moves with the teacher unless they set the flag by hand. Opening a booklet on a class leaves its place
  // alone until the teacher moves to another page, so a quick look never moves it.
  const placeStart = useRef<{ id: string; side: number; moved: boolean }>({ id: "", side: 0, moved: false });
  useEffect(() => {
    const id = `${cls}|${build?.key}`, start = placeStart.current;
    // The starting page is the one the class opened on, before its copies settled.
    if (start.id !== id) { placeStart.current = { id, side, moved: false }; return; }
    if (!start.moved && side === start.side) return;
    start.moved = true;
    if (!settled || !ready) return;
    setStopped((old) => (old?.flag ? old : { side, at: new Date().toISOString(), flag: false, ...sideCount(side) }));
  }, [settled, side, ready, cls, build?.key, sideCount]);
  useEffect(() => {
    const key = build?.key;
    if (!key) return;
    const sidesNow = (from: AnnotationState) => {
      const sides: Record<string, Stroke[]> = {};
      for (const [k, layer] of Object.entries(from)) if (k.startsWith(`${key}|`)) sides[k.slice(key.length + 1)] = layer.strokes;
      return sides;
    };
    if (!cls) {
      if (draftFor.current !== key) return;
      const keep = () => {
        saveNow.current = undefined;
        if (draftFor.current !== key || inkRef.current === loadedInk.current) return;
        // The ink as last drawn on screen, so a draft saved late (as Present closes) is never older ink.
        const record = classRecord(sidesNow(inkRef.current), undefined);
        if (recordShape(record) === shape.current) return;
        shape.current = recordShape(record);
        setSaveError(!saveDraft(key, record));
      };
      saveNow.current = keep;
      const timer = window.setTimeout(keep, 400);
      return () => window.clearTimeout(timer);
    }
    if (!settled) return;
    const save = () => {
      saveNow.current = undefined;
      // A view too big for the site (a huge built net) is left out rather than stop the class's ink saving.
      const views = Object.fromEntries(Object.entries(liveViews).filter(([, v]) => v.href.length <= 20000));
      const record = classRecord(sidesNow(ink), stopped, undefined, views);
      // Opening a class changes nothing, so it saves nothing: only new ink or a new place gets a newer copy.
      if (recordShape(record) === shape.current) return;
      shape.current = recordShape(record);
      const kept = saveClass(cls, key, record);
      setSaveError(!kept);
      // The draft's ink is in the class's record now.
      if (kept && draftCarried.current === key) { dropDraft(key); draftCarried.current = ""; }
      if (siteReady.current === `${cls}|${key}`) queueSite({ cls, key, record });
    };
    saveNow.current = save;
    const timer = window.setTimeout(save, 400);
    return () => window.clearTimeout(timer);
  }, [ink, stopped, liveViews, cls, build?.key, settled, queueSite]);
  // A silent starter run opens on the class's starter for today; a lesson reached from its starter opens where the
  // class stopped. Both happen once, when the class's copies have settled.
  const [printError, setPrintError] = useState("");
  useEffect(() => setPrintError(""), [side]);
  const autoGo = useRef(""), autoDone = useRef(""), pageUsed = useRef(false), pageUsedFn = useRef(onPageUsed);
  // Opened by My classes' Carry on: straight to where the class stopped, like the starter's Lesson button.
  const carryKey = build?.key;
  const autoSide = useRef<number | undefined>(undefined);
  const sideNow = useRef(side); sideNow.current = side;
  // Every lesson opened from the library goes to where the class stopped, as Carry on does (Tim, 15 Dec 2026).
  useEffect(() => { if (!carryKey) return; const take = takeCarryOn(carryKey); autoGo.current = carryKey; autoSide.current = take && take !== true ? take : undefined; }, [carryKey]);
  useEffect(() => { pageUsedFn.current = onPageUsed; });
  useEffect(() => {
    if (!settled || !ready || !build) return;
    const isStarter = !!build.resource.starter, done = `${cls}|${build.key}`;
    if (autoDone.current === done || (!isStarter && autoGo.current !== build.key)) return;
    autoDone.current = done; autoGo.current = "";
    if (!isStarter) {
      const target = Math.min(autoSide.current ?? resume?.side ?? 1, sizes.length); autoSide.current = undefined;
      // A class chosen after the teacher has moved on (say to page 6) never pulls them back; Go to where we stopped
      // stays in the lesson card instead.
      if (sideNow.current > 1 && sideNow.current !== target) { setOpenNote({ text: `Teaching ${cls}` }); return; }
      // Going back to the class's place is not a move of the teacher's: the place keeps its date.
      placeStart.current = { ...placeStart.current, side: target };
      goTo(target); if (target > 1) setResume(undefined);
      setOpenNote({ text: target > 1 ? `Teaching ${cls} · opened where you stopped, page ${target}` : `Teaching ${cls}` });
      return;
    }
    // A run rebuilt with a new starter is a new build: the class carries on from its place in the newest earlier build.
    const place = async () => {
      if (resume || !cls) return resume;
      const earlier = [...localBuilds(cls), ...siteList].filter((b) => b.build !== build.key && b.build.startsWith(`${build.resource.id}@`)).sort((a, b) => b.updated.localeCompare(a.updated))[0];
      if (!earlier) return undefined;
      return (newerRecord(loadClass(cls, earlier.build), (await loadClassSite(cls, earlier.build)) ?? undefined))?.stopped;
    };
    // A starter picked by its number on the library row opens there, and becomes the class's starter for today.
    // It applies once only: another class picked afterwards keeps its own starter for today.
    const picked = pageUsed.current ? undefined : page;
    if (picked) { pageUsed.current = true; pageUsedFn.current?.(); }
    void (picked ? Promise.resolve(undefined) : place()).then((from) => {
      if (autoDone.current !== done) return; // Another class or build since.
      const target = Math.max(1, Math.min(picked ?? starterPage(from, sizes.length), sizes.length));
      goTo(target); setResume(undefined);
      // Each starter is that day's: the place moves on with the class, even past a flag set by hand.
      setStopped({ side: target, at: new Date().toISOString(), flag: false, ...sideCount(target) });
    });
  }, [settled, ready, build, cls, resume, sizes.length, goTo, siteList, page, sideCount]);
  // The class's starter and its lesson (Tim, 29 Nov 2026): one press moves between them in the same window, keeping
  // the class, Display, pen and overlay. Each is the newest one the class has used.
  const next = useMemo(() => {
    if (!cls || !build) return undefined;
    const saved = [...localBuilds(cls), ...siteList];
    return classNext(list, saved, build.resource.starter ? "lesson" : "starter");
    // build.key: the list is read again after each switch, so the starter just used counts.
  }, [cls, build, list, siteList]);
  const goNext = useCallback(() => {
    if (!next) return;
    saveNow.current?.();
    const target = findBuild(list, next.resource.id, next.at).build;
    if (target) autoGo.current = target.key;
    onPick(next.resource.id, target && !target.current ? next.at : undefined);
  }, [next, list, onPick]);
  const nextLabel = next ? (next.resource.starter ? `Starter: ${next.resource.title}` : `Lesson: ${next.resource.lesson ? `${next.resource.lesson} ` : ""}${next.resource.title}`) : "";
  const chooseClass = (text: string) => { const name = className(text); if (!name) return; setRecent(rememberClass(name)); if (build) rememberLastClass(build.resource.id, name); setCls(name); setTyped(""); };
  const changeClass = () => { saveNow.current?.(); if (build) rememberLastClass(build.resource.id, undefined); setCls(undefined); };
  const newerBuild = useMemo(() => { if (!cls || !build || build.resource.starter) return undefined; const k = lastBuildFor(cls, builds.map((b) => b.key), siteList); return k && k !== build.key ? builds.find((b) => b.key === k) : undefined; }, [cls, build, builds, siteList]);
  const buildKeyRef = useRef(build?.key); buildKeyRef.current = build?.key;
  const onBuild = useCallback((key: string) => key.startsWith(`${buildKeyRef.current}|`), []);
  // While a launch board is open, Clear clears the cards on the board, never the hidden side behind it.
  const [launchShowing, setLaunchShowing] = useState<string[]>([]);
  // A whiteboard made on the spot has ink of its own, kept off the class ink: Undo and Clear reach it here.
  const [localInk, setLocalInk] = useState<LocalInk | null>(null);
  const local = launchOpen !== null && !liveUrl ? localInk : null;
  const launchOpenRef = useRef(launchOpen); launchOpenRef.current = launchOpen;
  // A live tool's ink, a launch board's cards, or the side in view.
  const shownKeys = liveUrl ? [inkKey(liveInkSide(liveUrl))] : launchOpen !== null ? launchShowing : [inkKey(side)];
  const clearSide = () => { pen.clear(shownKeys); local?.clear(); };
  const buildInk = useMemo(() => Object.fromEntries(Object.entries(ink).filter(([k]) => k.startsWith(`${build?.key}|`))), [ink, build?.key]);
  // Clear all clears every side and every launch card of this build.
  const clearAll = () => pen.clear([...new Set([...sizes.map((_, n) => inkKey(n + 1)), ...Object.keys(buildInk)])]);

  const { settings, drawing, now } = pen;

  // Present opens with a fresh clock (Timer on 5 minutes), the pen out and full screen. Full screen needs the click
  // that opened it: from a shared link it opens in the window, and ⋯ offers Full screen.
  const [full, setFull] = useState(false);
  const goFull = () => void root.current?.requestFullscreen?.().catch(() => undefined);
  useEffect(() => {
    displayClock.fresh();
    if (!now.current.annotating) pen.toggle();
    goFull();
    (document.activeElement as HTMLElement | null)?.blur();
    const change = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pinsRef = useRef(pins); pinsRef.current = pins;
  // Exit goes back to the library. Comments not sent are asked about once first.
  const closePresent = useCallback(() => { saveNow.current?.(); if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); onClose(); }, [onClose]);
  const exitPresent = useCallback(() => { if (pinsRef.current.length) setExitAsk(true); else closePresent(); }, [closePresent]);
  // The opening note fades after a few seconds; a note asking for a class stays until one is chosen.
  useEffect(() => {
    if (!openNote || openNote.stay) return;
    // Fades at 5 s, then goes 600 ms later (the fade's own length).
    const id = window.setTimeout(() => setOpenNote((n) => (n === openNote ? (openNote.fading ? null : { ...openNote, fading: true }) : n)), openNote.fading ? 600 : 5000);
    return () => window.clearTimeout(id);
  }, [openNote]);
  // No class chosen once the teacher is known: the note asks which class, and the lesson card opens on a tap.
  useEffect(() => {
    if (who === undefined || !build) return;
    const id = window.setTimeout(() => { if (!clsRef.current) setOpenNote({ text: "Which class? Ink stays in this browser until you choose.", stay: true }); }, 600);
    return () => window.clearTimeout(id);
  }, [who, build]);
  const clsRef = useRef(cls); clsRef.current = cls;
  useEffect(() => { if (cls) setOpenNote((n) => (n?.stay ? null : n)); }, [cls]);
  // A board (Model, Whiteboards or a live tool) always opens in Display, over the page (Tim, 9 Dec 2026). Back, in
  // the ribbon, returns to the page the board was opened from; Escape with the pen down does the same.
  const openBoard = (launch: number, start: ModelStart) => {
    setModelOpen({ launch, start, model: start !== "y", boards: start === "y" });
  };
  const openLive = (open: LiveOpen) => { setLiveOpen(open); };
  // The Model board's steps and the pen share the ruler and compasses (Tim, 19 Dec 2026): while a step has them the
  // rail shows them out, and pressing one ends the step and puts that tool away; after a step they lie on the board as
  // the pen's own, with the pen down too (they move, turn and open; swinging the compasses picks the pen up).
  const boardTools = useBoardTools();
  const stepTool = (t: MathsTool | "loupe") => !!modelOpen && boardTools.playing && (t === "ruler" || t === "compasses");
  const railTools = {
    on: (t: MathsTool | "loupe") => t === "loupe" ? pen.mathsTools.loupe : !!pen.mathsTools[t] || stepTool(t),
    onToggle: (t: MathsTool | "loupe") => {
      if (!stepTool(t)) { pen.toggleMathsTool(t); return; }
      // Hidden after a step, the teacher's own tools have just come back: leave them.
      if (finishBoardStep()) pen.setMathsTools((m) => { const next = { ...m }; delete next[t as MathsTool]; return next; });
    },
    loupeDown: !!pen.mathsTools.loupeDown,
  };
  const { ruler: penRuler, compasses: penCompasses } = pen.mathsTools;
  const boardOnlyTools = useMemo(() => ({ loupe: false, ruler: penRuler, compasses: penCompasses }), [penRuler, penCompasses]);
  /** A Model board's marked points on screen, which the compasses' needle snaps to. */
  const boardPoints = (): P[] => [...document.querySelectorAll<SVGGraphicsElement>(".present-model .present-launch-picture path[data-part], .present-model .present-launch-picture circle[data-part]")]
    .map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.width < 30 && r.height > 0 && r.height < 30 && r.width / r.height > 0.6 && r.width / r.height < 1.7)
    .map((r): P => [r.left + r.width / 2, r.top + r.height / 2]);
  const boardSpot = modelOpen && launches ? launches.spots.find((l) => l.launch === modelOpen.launch) : undefined;
  const boardWhiteboards = modelOpen && launches ? launches.launch(modelOpen.launch)?.youDo.length ?? 0 : 0;
  const boardSide = !modelOpen || !boardSpot ? undefined
    : modelOpen.start === "y" ? boardSpot.side : boardSpot.model?.cards.find((c) => c.card === (modelOpen.start === "e" ? 0 : 1))?.side ?? boardSpot.side;
  const closeBoard = () => { setModelOpen(null); setLaunchShowing([]); if (boardSide && boardSide !== side) goTo(boardSide); };
  const ribbonBoard = modelOpen && boardSide ? {
    backLabel: `Back to page ${boardSide}`, back: closeBoard,
    modes: { model: modelOpen.model, boards: modelOpen.boards, canModel: !!boardSpot?.model, canBoards: boardWhiteboards > 0,
      set: (model: boolean, boards: boolean) => { if (model || boards) setModelOpen((o) => (o ? { ...o, model, boards } : o)); } },
  } : liveOpen ? { backLabel: `Back to page ${liveOpen.side}`, back: () => setLiveOpen(null) } : undefined;
  // With library feedback switched off there is nowhere to send a note, so N does nothing.
  const feedbackOff = !!feedback?.off;
  const addPin = useCallback((side: number, x: number, y: number, quick: boolean) => { const pin = { id: ++pinCount.current, side, x, y, text: "", quick }; setPins((old) => [...old, pin]); return pin; }, []);
  /** Sends the pins as one feedback comment; true once they are sent. */
  const sendPins = async () => {
    if (!feedback || !build || !pins.length) return false;
    setSending(true); setSentMessage("");
    const lines = pins.map((p) => `Page ${p.side} (${Math.round((p.x / (sizes[p.side - 1]?.width || 1)) * 100)}% across, ${Math.round((p.y / (sizes[p.side - 1]?.height || 1)) * 100)}% down): ${p.text.trim() || "flagged during a lesson, no words added"}`);
    try {
      const warning = await feedback.send(build.resource, [`From Present (${buildLabel(build)}${showAnswers ? ", answers copy" : ""}):`, ...lines].join("\n"));
      setPins([]); setPinMode(false); setSentMessage(warning || `Sent ${lines.length} comment${lines.length === 1 ? "" : "s"} to the library feedback.`);
      setSending(false);
      return true;
    } catch (e) { setSentMessage((e as Error).message); }
    setSending(false);
    return false;
  };

  // Keys, as in the Question Bank: arrows or Page Up/Down step sides, + − 0 zoom, P pen, Shift+A answers. Escape puts the
  // pen down, closes a board or stops pinning, and never leaves Present (only Exit does, Tim 15 Dec 2026).
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      // Keys still work from a tick box (a teacher note's tick, say), which takes no typing.
      if (target.closest("input:not([type=checkbox]), select, textarea, [contenteditable='true']")) return;
      // Arrow and page keys stay with the tick box, so turning a page never pulls focus out of the panel.
      if (target.closest("input[type=checkbox]") && /^(Arrow|Page)/.test(e.key)) return;
      const k = e.key.toLowerCase();
      // With the Model board open and the pen away, Escape closes the board (its own handler), never Present.
      if (e.key === "Escape") { if (now.current.annotating) { closePen(); return; } if (launchOpenRef.current !== null) return; if (liveRef.current) { setLiveOpen(null); return; } if (pinModeRef.current) { setPinMode(false); return; } return; }
      // The booklet's own keys wait while a live tool is open over it.
      if (liveRef.current && !e.ctrlKey && !e.metaKey && !/^[pP]$/.test(e.key)) return;
      if (handlePenKey(e, onBuild)) return;
      // The launch board takes its own keys; the booklet behind it stays where it is.
      if (launchOpenRef.current !== null) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (target.closest(".qb-annotate-bar") && e.key.startsWith("Arrow")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || (e.key === "ArrowDown" && !e.shiftKey && !target.closest("button"))) { e.preventDefault(); goTo(Math.min(sizes.length, side + 1)); return; }
      if (e.key === "ArrowLeft" || e.key === "PageUp" || (e.key === "ArrowUp" && !e.shiftKey && !target.closest("button"))) { e.preventDefault(); goTo(Math.max(1, side - 1)); return; }
      if (e.key === "+" || e.key === "=") { e.preventDefault(); changeZoom((z) => stepZoom(z, 1)); return; }
      if (e.key === "-" || e.key === "_") { e.preventDefault(); changeZoom((z) => stepZoom(z, -1)); return; }
      if (e.key === "0") { e.preventDefault(); changeZoom(1); return; }
      if (k === "n" && !feedbackOff) { e.preventDefault(); const at = lastPoint.current?.side === side ? lastPoint.current : { side, x: (sizes[side - 1]?.width ?? 595) - 40, y: 60 }; addPin(at.side, at.x, at.y, true); return; }
      if (k === "t" && !now.current.annotating) { e.preventDefault(); setNotesShown(toggleAllNotes); return; }
      if ((k === "l" || k === "s") && next && (k === "l") === !!build?.resource.starter) { e.preventDefault(); goNext(); return; }
      // Shift+A, never a bare A: a stray key press at the board must not show the class the answers (review USE-03).
      if (k === "a" && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && docs.answers && !overPageRef.current) { e.preventDefault(); setAnswers((v) => !v); return; }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [handlePenKey, closePen, now, onBuild, goTo, side, sizes, changeZoom, docs.answers, addPin, next, goNext, build?.resource.starter, feedbackOff]);

  // Ctrl + wheel or a trackpad pinch zooms; an ordinary wheel scrolls the booklet.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); changeZoom((z) => Math.min(4, Math.max(0.5, z * Math.exp(-e.deltaY / 300)))); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [changeZoom]);
  // While the pen draws, two fingers scroll and pinch (one finger too once a stylus is in use).
  const pinch = useCallback((ratio: number) => changeZoom((z) => Math.min(4, Math.max(0.5, z * ratio))), [changeZoom]);
  useTouchScroll(stage, drawing, pinch);
  useMouseGrab(stage, annotating && prefs.tool === "hand");

  if (!build) return <div className="present present-missing" role="alert"><p>This booklet is no longer in the library.</p><button type="button" className="qb-button" onClick={onClose}><ChevronLeft size={16} aria-hidden="true" />Back to the library</button></div>;
  const title = build.resource.lesson ? `${build.resource.lesson} ${build.resource.title}` : build.resource.title;
  const tint = overlayColour(overlay);
  const cursor = pen.cursor(scale);
  const sideHasInk = shownKeys.some((k) => layerOf(ink, k).strokes.length > 0) || !!local?.hasInk;
  // The lesson card, from the lesson code on the ribbon: the class, the version and this page's teacher notes.
  const lessonCard = <>
    <div className="present-card-head"><b>{title}</b></div>
    <span className="present-card-label">Class</span>
    {!cls ? <>
      <p className="present-hint">Teaching which class? Your ink and where you got to are saved for each class.</p>
      {myClasses.length > 0 && <div className="present-recent" role="group" aria-label="My classes">{myClasses.map((c) => <button key={c} type="button" onClick={() => chooseClass(c)}>{c}</button>)}</div>}
      {otherRecent.length > 0 && <div className="present-recent" role="group" aria-label="Recent classes">{otherRecent.map((c) => <button key={c.name} type="button" onClick={() => chooseClass(c.name)}>{c.name}</button>)}</div>}
      <form className="present-class-form" onSubmit={(e) => { e.preventDefault(); chooseClass(typed); }}>
        <label><span className="sr-only">Class</span><input value={typed} maxLength={12} placeholder="For example 9X" onChange={(e) => setTyped(e.target.value)} /></label>
        <button type="submit" disabled={!className(typed)}>Teach</button>
      </form>
      <p className="present-hint">Without a class, ink is kept in this browser only, and goes with the class you choose.</p>
    </> : <>
      <p className="present-class-now"><b>Teaching {cls}</b>{stopped && <> · {stopped.flag ? "stopped at" : "on"} page {stopped.side}</>}</p>
      {resume && resume.side > 1 && <button type="button" onClick={() => { goTo(resume.side); setResume(undefined); }}>Go to where we stopped (page {resume.side})</button>}
      {newerBuild && <p className="present-warning">{cls} has ink on the {buildLabel(newerBuild)} build. <button type="button" className="library-link" onClick={() => onPick(newerBuild.resource.id, newerBuild.current ? undefined : newerBuild.at)}>Open that build</button></p>}
      <button type="button" aria-pressed={!!stopped?.flag && stopped.side === side} onClick={() => setStopped({ side, at: new Date().toISOString(), flag: true, ...sideCount(side) })}>⚑ We stopped here</button>
      <p className="present-hint present-saved">{site === "on" ? <>Ink is saved on MathsDock for {cls}, so it follows you to another computer.</> : <>Ink is saved in this browser for {cls}.</>} This version only; another class has its own.</p>
      {site === "failed" && <p className="present-warning" role="status">MathsDock could not save the ink just now. It is kept in this browser and tried again shortly.</p>}
      {saveError && <p className="present-warning" role="alert">This browser would not save the ink. {site === "on" ? "It is still saved on MathsDock." : "It stays until you leave."}</p>}
      <button type="button" className="library-link" onClick={changeClass}>Change class</button>
    </>}
    <label className="present-version"><span className="present-card-label">Version</span> <select value={build.key} onChange={(e) => { const b = builds.find((x) => x.key === e.target.value); if (b) onPick(b.resource.id, b.current ? undefined : b.at); }}>
      {builds.map((b) => <option key={b.key} value={b.key}>{buildLabel(b)}</option>)}
    </select></label>
    <span className="present-card-label">Teacher notes on this page</span>
    {!ready ? <p className="present-hint">Looking for notes…</p> : !docs.answers ? <p className="present-hint">This booklet has no answers copy, so it has no teacher notes.</p>
      : !hasNotes(notes[side]) ? <p className="present-hint">None on page {side}.</p>
      : <div className="present-notes">
        {notes[side].links.filter((l) => isLiveTool(l.url)).map((l) => <div key={l.url + l.box.x + l.box.y} className="present-note-row"><span className="present-note-tick" aria-hidden="true" /><button type="button" className="present-note-link is-live" onClick={() => openLive({ url: l.url, side, box: l.box, label: l.label })}><span>{l.label ?? "Live tool"}</span> ▶</button></div>)}
        {notes[side].links.filter((l) => !isLiveTool(l.url)).map((l, i) => <div key={l.url + l.box.x + l.box.y} className="present-note-row">{i === 0 ? tick("ncetm") : <span className="present-note-tick" aria-hidden="true" />}<a className="present-note-link" href={l.url} target="_blank" rel="noreferrer"><span>{l.label ?? `NCETM ${l.url.replace(/^https?:\/\/(www\.)?/, "")}`}</span> ↗</a></div>)}
        {notes[side].watch && <div className="present-note-row">{tick("watch")}<p className="present-note-watch"><b>Watch for</b> <NoteText note={notes[side].watch} /></p></div>}
        {notes[side].ask && <div className="present-note-row">{tick("ask")}<p className="present-note-ask"><b>Ask</b> <NoteText note={notes[side].ask} /></p></div>}
      </div>}
    {ready && docs.answers && <p className="present-hint present-notes-hint">Ticked notes show on the pupil copy. T turns them all off or on.</p>}
    {mismatch && <p className="present-warning" role="status">The answers copy has a different number of pages, so ink may not line up when you switch.</p>}
  </>;
  // All pages, from the page you're on in the Page wheel: each with its ink, and the flag where the class stopped.
  const allPages = <>
    <div className="present-sides">
      {sizes.map((size, i) => { const strokes = layerOf(ink, inkKey(i + 1)).strokes; return <button key={i} type="button" className="present-thumb" aria-current={side === i + 1 ? "true" : undefined} onClick={() => goTo(i + 1)} aria-label={`Page ${i + 1}${strokes.length ? ", has ink" : ""}${stopped?.flag && stopped.side === i + 1 ? ", where you stopped" : ""}`}>
        {pdf && <Thumb pdf={pdf} n={i + 1} size={size} strokes={strokes} settings={settings} />}
        {stopped?.flag && stopped.side === i + 1 && <span className="present-flag" aria-hidden="true" />}<span className="present-thumb-number">{i + 1}</span>
      </button>; })}
    </div>
    {stopped?.flag && <p className="present-hint">The flag marks where you stopped.</p>}
  </>;
  const toggleFeedback = () => { if (feedbackOpen) { setFeedbackOpen(false); setPinMode(false); } else { setFeedbackOpen(true); if (!pins.length && !feedback?.off) setPinMode(true); } };
  // The feedback card: comments pinned to spots on the pages, sent together to the library feedback.
  const feedbackCard = <>
    <div className="present-card-head"><b>Feedback on {ribbonCode(build.resource) || title}</b><button type="button" aria-label="Close feedback" title="Close" onClick={toggleFeedback}><X size={16} aria-hidden="true" /></button></div>
    {feedback?.off ? <p className="present-hint">{feedback.off}</p> : <>
      <p className="present-hint">Tap a spot on any page to pin a comment. Pins never print or show to pupils.</p>
      {pins.map((p, i) => <div key={p.id} className="present-pin-row">
        <div className="present-pin-head">
          <button type="button" className="present-pin-number" title={`Go to page ${p.side}`} onClick={() => goTo(p.side)}>{i + 1}</button>
          <span className="present-pin-where">Page {p.side}{p.quick ? " · quick note" : ""}</span>
          <button type="button" className="present-pin-remove" aria-label={`Remove comment ${i + 1}`} title="Remove" onClick={() => setPins((old) => old.filter((x) => x.id !== p.id))}><X size={14} aria-hidden="true" /></button>
        </div>
        <textarea rows={2} value={p.text} aria-label={`Comment ${i + 1} on page ${p.side}`} placeholder="What should change here?" onChange={(e) => setPins((old) => old.map((x) => (x.id === p.id ? { ...x, text: e.target.value } : x)))} />
      </div>)}
      <div className="present-feedback-actions">
        <button type="button" className="present-feedback-pin" aria-pressed={pinMode} onClick={() => setPinMode((v) => !v)}>{pinMode ? "Tap a spot on a page…" : pins.length ? "Pin another" : "Pin a comment"}</button>
        {pins.length > 0 && <button type="button" className="present-feedback-send" disabled={sending || !feedback} onClick={() => void sendPins()}>{sending ? "Sending…" : `Send ${pins.length} comment${pins.length === 1 ? "" : "s"}`}</button>}
      </div>
    </>}
    {sentMessage && <p className="library-status" role="status">{sentMessage}</p>}
  </>;
  const exitQuestion = exitAsk ? <>
    <p><b>{pins.length} comment{pins.length === 1 ? "" : "s"} not sent yet.</b> Send {pins.length === 1 ? "it" : "them"} as feedback on {ribbonCode(build.resource) || title} before you go?</p>
    <div>
      <button type="button" className="qb-button qb-primary" disabled={sending || !!feedback?.off || !feedback} onClick={() => void sendPins().then((done) => { if (done) closePresent(); else { setExitAsk(false); setFeedbackOpen(true); } })}>Send and exit</button>
      <button type="button" className="qb-button" onClick={() => { setExitAsk(false); setFeedbackOpen(true); }}>Look first</button>
      <button type="button" className="qb-button" onClick={() => { setPins([]); setExitAsk(false); closePresent(); }}>Exit without sending</button>
    </div>
  </> : undefined;

  // Zoom in and out, the zoom (tap it to go back to fit), Fit width and Fit page: in the foot bar, and in the Display dock.
  const zoomControls = <div className="present-zoom" role="group" aria-label="Zoom">
    <button type="button" className="qb-button" aria-label="Zoom out" title="Zoom out · −" onClick={() => changeZoom((z) => stepZoom(z, -1))}><Minus size={16} aria-hidden="true" /></button>
    <button type="button" className="qb-button present-zoom-level" title="Back to fit · 0" aria-label={`Zoom ${Math.round(zoom * 100)}%. Back to fit`} onClick={() => changeZoom(1)}>{Math.round(zoom * 100)}%</button>
    <button type="button" className="qb-button" aria-label="Zoom in" title="Zoom in · +" onClick={() => changeZoom((z) => stepZoom(z, 1))}><Plus size={16} aria-hidden="true" /></button>
    <button type="button" className="qb-button" aria-pressed={fit === "width" && zoom === 1} onClick={() => changeFit("width")}>Fit width</button>
    <button type="button" className="qb-button" aria-pressed={fit === "side" && zoom === 1} onClick={() => changeFit("side")}>Fit page</button>
  </div>;
  return (
    <div ref={root} className={`present${display ? " is-display has-ribbon" : ""}${starterBoard ? " is-starter-board" : ""}`} role="region" aria-label={`Present ${title}`}>
      <div className="present-body">
        <div className="qb-stage-frame present-frame">
          <div className="present-stage-wrap">
          <div ref={stage} data-scale={scale} className={`qb-stage present-stage${drawing ? " is-drawing" : ""}`} style={{ cursor }} onScroll={onScroll} tabIndex={-1} aria-label="Booklet pages">
            {docs.error ? <div className="qb-view-error" role="alert"><p>{docs.error}</p><button type="button" className="qb-button" onClick={() => setRetry((n) => n + 1)}><RotateCcw size={16} aria-hidden="true" />Try again</button><a className="qb-button" href={buildUrl(build.pupil)} target="_blank" rel="noreferrer">Open PDF</a></div>
              : !ready ? <p className="qb-view-status" role="status"><LoaderCircle className="spin" size={18} aria-hidden="true" /> Opening the booklet…</p>
              : sizes.map((size, i) => <Side key={i + 1} pdf={pdf!} n={i + 1} off={starterBoard && i + 1 !== Math.min(Math.max(side, 1), sizes.length)} size={size} scale={scale} tint={tint} label={`Page ${i + 1}${showAnswers ? " (answers)" : ""}`} notes={notes[i + 1]} answers={showAnswers} show={!showAnswers && !mismatch && docs.answers ? notesShown : undefined}
                  // Pinning a comment wins over the pen: with the pen up, the tap still drops the pin (Tim, 30 Nov).
                  strokes={layerOf(ink, inkKey(i + 1)).strokes} active={annotating && !pinMode} settings={settings} onCommit={(s) => commit(inkKey(i + 1), s)}
                  models={starterBoard ? undefined : launches?.spots.filter((l) => l.sides === sizes.length).flatMap((l) => (l.model?.cards ?? []).filter((c) => c.side === i + 1).map((c) => ({ launch: l.launch, spot: c })))} onModel={openBoard} onLive={(url, box, label) => openLive({ url, side: i + 1, box, label })}
                  boards={starterBoard ? undefined : launches?.spots.filter((l) => l.sides === sizes.length && l.side === i + 1 && (launches.launch(l.launch)?.youDo.length ?? 0) > 0)}
                  pins={feedbackOpen ? pins.filter((p) => p.side === i + 1) : []} pinMode={pinMode} onPin={(x, y) => { addPin(i + 1, x, y, false); setPinMode(false); setFeedbackOpen(true); }} onPoint={(x, y) => { lastPoint.current = { side: i + 1, x, y }; }} />)}
          </div>
          {ready && launches && modelOpen && (() => {
            const spot = launches.spots.find((l) => l.launch === modelOpen.launch), launch = launches.launch(modelOpen.launch);
            if (!spot || !launch || (!spot.model && modelOpen.model)) return null;
            return <ModelBoard key={`${build.key}|${modelOpen.launch}`} title={spot.model?.title ?? spot.label} cards={spot.model?.cards ?? []} whiteboards={launch.youDo.length} like={spot.label}
              draw={launches.draw(modelOpen.launch)} start={modelOpen.start} engine={launches.engine(modelOpen.launch)} model={modelOpen.model} boards={modelOpen.boards}
              inkKey={(card: ModelKey) => `${build.key}|L${launches.ink(modelOpen.launch)}${card}`} strokes={(key) => layerOf(ink, key).strokes} onCommit={commit}
              active={annotating} settings={settings} tint={tint} cursor={cursor} onShowing={setLaunchShowing} onLocalInk={setLocalInk}
              tools={ready ? { state: pen.mathsTools, set: pen.setMathsTools } : undefined}
              penTools={pen.mathsTools}
              resetTools={(before) => pen.setMathsTools((s) => ({ ...s, ruler: before.ruler, compasses: before.compasses }))}
              onClose={closeBoard} />;
          })()}
          {/* Answers are never on without a sign on the page itself, not only the pink eye (review USE-03). */}
          {ready && showAnswers && <p className="present-answers-chip" role="status">Answers showing</p>}
          {ready && <PageOverview stage={stage} side={side} active={zoom > 1.001} redrawKey={`${showAnswers}|${scale}|${overlay}`} />}
          {liveOpen && ready && <LiveOverlay key={`${liveOpen.url}|${liveOpen.side}|${readyFor}`} open={liveOpen} spot={liveSpots?.find((l) => l.url === liveOpen.url && l.side === liveOpen.side)} pdf={docs.pupil ?? null} page={sizes[liveOpen.side - 1] ?? sizes[0]}
            pageStrokes={layerOf(ink, inkKey(liveOpen.side)).strokes} saved={liveViews[liveInkSide(liveOpen.url)]} onView={(v) => setLiveViews((all) => sameView(all[liveInkSide(liveOpen.url)], v) ? all : { ...all, [liveInkSide(liveOpen.url)]: v })}
            strokes={layerOf(ink, inkKey(liveInkSide(liveOpen.url))).strokes} active={annotating} drawing={drawing} settings={settings} cursor={cursor} tint={tint} onCommit={(s) => commit(inkKey(liveInkSide(liveOpen.url)), s)} />}
          </div>
          {annotating && <AnnotationBar preferences={prefs} onChange={pen.setPrefs} canUndo={local?.canUndo || pen.canUndo(onBuild)} canRedo={!local && pen.canRedo(onBuild)} hasInk={sideHasInk} anyInk={hasInk(buildInk)} onUndo={() => (local?.canUndo ? local.undo() : pen.undo(onBuild))} onRedo={() => { if (!local) pen.redo(onBuild); }} onClear={clearSide} onClearAll={clearAll} onClose={pen.close} movable={{ place: rail, onPlace: setRail }} mathsTools={{ ...railTools, onPutAway: () => { finishBoardStep(); pen.putAwayMathsTools(); } }} spotlight={{ spot: pen.spot, onToggle: pen.toggleSpot, onChange: pen.setSpot }} />}
          {annotating && ready && pen.spot && <Spotlight spot={pen.spot} onSpot={pen.setSpot} active={prefs.tool === "spotlight"} />}
          {annotating && ready && <MathsTools state={pen.mathsTools} onChange={pen.setMathsTools} settings={settings} paperUndo={pen.paperUndo} loupeSettings={prefs.loupe} snapPoints={modelOpen ? boardPoints : undefined} />}
          {!annotating && ready && modelOpen && boardTools.handed && (pen.mathsTools.ruler || pen.mathsTools.compasses) && <MathsTools state={boardOnlyTools}
            onChange={(next) => pen.setMathsTools((m) => ({ ...m, ruler: next.ruler, compasses: next.compasses }))} settings={settings} penUp={pen.toggle} snapPoints={boardPoints} />}
        </div>
        {display && <DisplayRibbon kind={build.resource.starter ? "starter" : "booklet"} code={build.resource.starter ? "Starters" : ribbonCode(build.resource)} board={ribbonBoard} pages={sizes.length} numbers={starterNumbers(build.resource).slice(0, sizes.length)}
          sections={sections.key === docs.key ? sections.list ?? undefined : undefined} page={side} goTo={goTo} answers={showAnswers} canAnswer={!!build.answers && !overPage} setAnswers={setAnswers}
          annotating={annotating} toggleAnnotate={pen.toggle} clock={displayClock} exit={exitPresent} zoom={starterBoard ? undefined : zoomControls}
          overlays={<OverlaySquares value={overlay} onChange={setOverlay} size={30} />}
          next={next ? (build.resource.starter ? { label: "Go to the lesson", title: `${nextLabel} · L`, go: goNext } : { label: "Back to the starter", title: `${nextLabel} · S`, go: goNext }) : undefined}
          print={!starterBoard ? undefined : () => {
            // A new tab would take the screen out of full screen and end Display, so in full screen the file downloads.
            const tab = document.fullscreenElement ? null : window.open("", "_blank"); // Inside the click, for the pop-up blocker.
            setPrintError("");
            void import("../starterPrint").then(({ openPrintFile, printOne }) => openPrintFile(tab, buildUrl(build.print.pupil), (b) => printOne(b, side - 1), `${build.print.pupil.name.replace(/_pupil\.pdf$/, "")}_starter.pdf`))
              .catch((e: Error) => { tab?.close(); setPrintError(e.message || "The print file could not be made. Try again."); });
          }} printError={printError}
          lessonCard={lessonCard} lessonAsk={lessonAsk} allPages={starterBoard ? undefined : allPages} fullscreen={{ on: full, enter: goFull }} exitAsk={exitQuestion}
          feedback={{ open: feedbackOpen, toggle: toggleFeedback, waiting: pins.length > 0, card: feedbackCard }} />}
        {openNote && <div className={`present-open-note${openNote.fading ? " is-fading" : ""}`} role="status">
          <span>{openNote.text}</span>
          <button type="button" onClick={() => { setLessonAsk((n) => n + 1); setOpenNote(null); }}>{cls ? "Change" : "Choose a class"}</button>
          {openNote.stay && <button type="button" aria-label="Close" title="Close" onClick={() => setOpenNote(null)}><X size={14} aria-hidden="true" /></button>}
        </div>}
      </div>
    </div>
  );
}

/** One side: drawn when it is near the view, kept stretched at the old size while a zoom redraws it sharp. */
/** A small picture of one page with its ink, drawn once it scrolls into the Pages card (Tim, 29 Nov 2026). */
const THUMB_WIDTH = 120;
const Thumb = memo(function Thumb({ pdf, n, size, strokes, settings }: { pdf: PDFDocumentProxy; n: number; size: Size; strokes: Stroke[]; settings: AnnotationSettings }) {
  const box = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const watch = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setSeen(true); }, { rootMargin: "200px" });
    watch.observe(el);
    return () => watch.disconnect();
  }, [seen]);
  useEffect(() => {
    const el = box.current;
    if (!seen || !el) return;
    // The other copy's picture goes at once, so an answer never lingers on the pupil copy.
    el.querySelector("canvas")?.remove();
    const show = (canvas: HTMLCanvasElement) => { el.querySelector("canvas")?.remove(); el.prepend(canvas); };
    const cached = thumbCache.get(pdf)?.get(n);
    if (cached) { show(cached); return; }
    const controller = new AbortController();
    void thumbSlot(() => controller.signal.aborted ? Promise.resolve() : renderPdfPage(pdf, n, (THUMB_WIDTH / size.width) * Math.min(window.devicePixelRatio || 1, 2), controller.signal).then((canvas) => {
      canvas.className = "present-thumb-page"; canvas.setAttribute("aria-hidden", "true");
      const pages = thumbCache.get(pdf) ?? new Map<number, HTMLCanvasElement>(); pages.set(n, canvas); thumbCache.set(pdf, pages);
      if (!controller.signal.aborted) show(canvas);
    })).catch(() => undefined);
    return () => controller.abort();
  }, [seen, pdf, n, size.width]);
  return <span ref={box} className="present-thumb-picture" aria-hidden="true">
    {strokes.length > 0 && <AnnotationLayer strokes={strokes} width={size.width} height={size.height} scale={THUMB_WIDTH / size.width} active={false} settings={settings} onCommit={noCommit} />}
  </span>;
});
const noCommit = () => undefined;
// Thumbnails are drawn two at a time so they never hold up the pages, and kept per copy so leaving Display or
// switching copies back shows them at once.
const thumbCache = new WeakMap<PDFDocumentProxy, Map<number, HTMLCanvasElement>>();
let thumbBusy = 0;
const thumbWaiting: (() => void)[] = [];
function thumbSlot(job: () => Promise<unknown>): Promise<unknown> {
  return new Promise<void>((go) => { if (thumbBusy < 2) { thumbBusy++; go(); } else thumbWaiting.push(() => { thumbBusy++; go(); }); })
    .then(job).finally(() => { thumbBusy--; thumbWaiting.shift()?.(); });
}

function Side({ pdf, n, size, scale, tint, label, strokes, active, settings, onCommit, notes, answers, show, pins, pinMode, onPin, onPoint, off, models, boards, onModel, onLive }: { /** The questions on this side with whiteboards, each with a "Whiteboards" button on its heading. */ boards?: LaunchSpot[]; /** Opens a live tool over the lesson. */ onLive: (url: string, box: { x: number; y: number; w: number; h: number }, label?: string) => void; /** The Worked example and Our turn cards on this side that open the Model board, each with a "Model" button on its heading. */ models?: { launch: number; spot: ModelSpot }[]; onModel?: (launch: number, start: ModelStart) => void; pdf: PDFDocumentProxy; n: number; /** Not shown: the starter board shows one starter at a time. */ off?: boolean; size: Size; scale: number; tint?: string; label: string; strokes: Stroke[]; active: boolean; settings: AnnotationSettings; onCommit: (s: Stroke[]) => void; notes?: SideNotes; answers: boolean; show?: NoteKinds; pins: Pin[]; pinMode: boolean; onPin: (x: number, y: number) => void; onPoint: (x: number, y: number) => void }) {
  const box = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(n <= 2);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const drawn = useRef<PDFDocumentProxy | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setNear(true); }, { root: el.closest(".present-stage"), rootMargin: "150% 0px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const canvas = host.current?.querySelector("canvas");
    if (canvas && drawn.current === pdf) { canvas.style.width = `${size.width * scale}px`; canvas.style.height = `${size.height * scale}px`; }
  }, [pdf, size, scale]);
  useEffect(() => {
    if (!near) return;
    const controller = new AbortController();
    // A new copy (Pupil to Answers) removes the old picture at once, so an answer never lingers on the pupil copy.
    const keep = drawn.current === pdf;
    if (!keep) { host.current?.replaceChildren(); drawn.current = null; }
    setError(false);
    const draw = () => void renderPdfPage(pdf, n, scale * Math.min(window.devicePixelRatio || 1, 3), controller.signal).then((canvas) => {
      if (controller.signal.aborted || !host.current) return;
      canvas.style.width = `${size.width * scale}px`; canvas.style.height = `${size.height * scale}px`;
      canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", label);
      host.current.replaceChildren(canvas); drawn.current = pdf;
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    const timer = keep ? window.setTimeout(draw, 140) : undefined;
    if (!keep) draw();
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [near, pdf, n, scale, size, label, retry]);
  return (
    <div ref={box} className={`qb-pdf present-side${pinMode ? " is-pinning" : ""}`} data-side={n} style={{ width: size.width * scale, height: size.height * scale, display: off ? "none" : undefined }}
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); onPoint((e.clientX - r.left) / scale, (e.clientY - r.top) / scale); }}
      onClick={pinMode ? (e) => { const r = e.currentTarget.getBoundingClientRect(); onPin((e.clientX - r.left) / scale, (e.clientY - r.top) / scale); } : undefined}>
      <div className="qb-canvas-surface">
        <div ref={host} className="qb-canvas-host" />
        {show && hasNotes(notes) && <NotesOnPage notes={notes!} show={show} scale={scale} />}
        {tint && <div className="qb-coloured-overlay" aria-hidden="true" style={{ backgroundColor: tint }} />}
        <AnnotationLayer strokes={strokes} width={size.width} height={size.height} scale={scale} active={active} settings={settings} onCommit={onCommit} />
        {/* The Model board (Tim, 6 Dec 2026): a "Model" button on the heading of the lesson's Worked example and Our turn
            opens them on the board. Screen only; it sits inside the card's heading row, so nothing on the page moves. */}
        {!pinMode && models?.map(({ launch, spot }) => <button key={`${launch}|${spot.card}`} type="button" className="present-model-open" onClick={() => onModel?.(launch, spot.card === 0 ? "e" : "o")}
          title={`Model the ${spot.title}`} aria-label={`Model the ${spot.title}`}
          style={{ right: (size.width - (spot.x + spot.w - MODEL_INSET) * MM_PT) * scale, top: (spot.y + MODEL_DOWN) * MM_PT * scale, height: MODEL_BUTTON * MM_PT * scale, fontSize: MODEL_BUTTON * 0.52 * MM_PT * scale }}>
          <Presentation size={MODEL_BUTTON * 0.55 * MM_PT * scale} aria-hidden="true" />Model</button>)}
        {/* Whiteboards (Tim, 9 Dec 2026): on the heading of each question that has them, opening the board with the
            whiteboards and Working paper alone. */}
        {!pinMode && boards?.map((spot) => <button key={`wb${spot.launch}`} type="button" className="present-model-open" onClick={() => onModel?.(spot.launch, "y")}
          title={`Whiteboards like ${spot.label}`} aria-label={`Whiteboards like ${spot.label}`}
          style={{ right: (size.width - (spot.x + spot.w - MODEL_INSET) * MM_PT) * scale, top: (spot.y + MODEL_DOWN) * MM_PT * scale, height: MODEL_BUTTON * MM_PT * scale, fontSize: MODEL_BUTTON * 0.52 * MM_PT * scale }}>
          <WhiteboardIcon size={MODEL_BUTTON * 0.7 * MM_PT * scale} />Whiteboards</button>)}
        {pins.map((p) => <span key={p.id} className={`present-pin${p.quick ? " is-quick" : ""}`} style={{ left: p.x * scale, top: p.y * scale }} aria-label={`Comment on page ${n}`} />)}
        {/* The NCETM chips open their page as in the side panel. With the pen up the whole chip is the link; while
            drawing, a small arrow at its end stays clickable so ink can still go over the chip. */}
        {/* A live tool's chip is always marked on the question, in Display too (Tim, 5 Dec 2026), and opens over the lesson. */}
        {!pinMode && (answers || show) && notes?.links.filter((l) => isLiveTool(l.url)).map((l) => !active
          ? <button key={l.url + l.box.x + l.box.y} type="button" className="present-link-spot is-live" title={l.label ?? "Live tool"} aria-label={`Open ${l.label ?? "the live tool"}`} style={{ left: l.box.x * scale, top: l.box.y * scale, width: l.box.w * scale, height: l.box.h * scale }} onClick={() => onLive(l.url, l.box, l.label)} />
          : <button key={l.url + l.box.x + l.box.y} type="button" className="present-link-badge is-live" title={l.label ?? "Live tool"} aria-label={`Open ${l.label ?? "the live tool"}`} style={{ left: Math.min(l.box.x + l.box.w, size.width - 6) * scale, top: (l.box.y + l.box.h / 2) * scale }} onClick={() => onLive(l.url, l.box, l.label)}>▶</button>)}
        {!pinMode && (answers || show?.ncetm) && notes?.links.filter((l) => !isLiveTool(l.url)).map((l) => !active
          ? <a key={l.url + l.box.x + l.box.y} className="present-link-spot" href={l.url} target="_blank" rel="noreferrer" title={l.label ?? l.url} aria-label={l.label ? `Open ${l.label}` : "Open the NCETM link"} style={{ left: l.box.x * scale, top: l.box.y * scale, width: l.box.w * scale, height: l.box.h * scale }} />
          : <a key={l.url + l.box.x + l.box.y} className="present-link-badge" href={l.url} target="_blank" rel="noreferrer" title={l.label ?? l.url} aria-label={l.label ? `Open ${l.label}` : "Open the NCETM link"} style={{ left: Math.min(l.box.x + l.box.w, size.width - 6) * scale, top: (l.box.y + l.box.h / 2) * scale }}>↗</a>)}
      </div>
      {error && <div className="qb-view-error" role="alert"><p>Page {n} could not load.</p><button type="button" className="qb-button" onClick={() => setRetry((x) => x + 1)}><RotateCcw size={16} aria-hidden="true" />Retry</button></div>}
    </div>
  );
}

const SHOWN_KEY = "present-notes-shown";
function readShown(): NoteKinds {
  try {
    const v = JSON.parse(localStorage.getItem(SHOWN_KEY) ?? "null") as Partial<NoteKinds> | null;
    if (v && typeof v === "object") return { ncetm: v.ncetm !== false, watch: v.watch !== false, ask: v.ask !== false };
  } catch { /* the default */ }
  return ALL_NOTES;
}

/** A teacher note as printed: raised powers and maths letters in the maths serif (teacher-notes-read.ts marks them). */
function NoteText({ note }: { note?: string }) {
  return <>{noteTokens(note ?? "").map((t, i) => (t.kind === "sup" ? <sup key={i} className="present-note-sup">{t.text}</sup> : t.kind === "sub" ? <sub key={i} className="present-note-sub">{t.text}</sub> : t.kind === "maths" ? <i key={i} className="present-note-maths">{t.text}</i> : <Fragment key={i}>{t.text}</Fragment>))}</>;
}

/**
 * The answers copy's teacher notes drawn on the pupil side, on screen only, where the answers copy prints them and at
 * its size (8 pt), in the side panel's colours: green NCETM chips, the orange Watch for box and the grey Ask box.
 * Ink goes over them; the chips' links are the spots laid on top in Side.
 */
function NotesOnPage({ notes, show, scale }: { notes: SideNotes; show: NoteKinds; scale: number }) {
  const at = (b: { x: number; y: number; w: number; h: number }) => ({ left: b.x * scale, top: b.y * scale, width: b.w * scale, height: b.h * scale, fontSize: 8 * scale });
  const boxes = noteBoxes(), ask = notes.ask ? askParts(notes.ask) : undefined;
  const page = useRef<HTMLDivElement>(null);
  // The boxes keep their printed size. If this screen's font sets the words a little wider than the PDF did, they are
  // eased down just enough to fit rather than cut off.
  const [fontsReady, setFontsReady] = useState(0);
  useEffect(() => { let live = true; void document.fonts?.ready.then(() => { if (live) setFontsReady((n) => n + 1); }); return () => { live = false; }; }, []);
  useLayoutEffect(() => {
    for (const box of page.current?.querySelectorAll<HTMLElement>(":scope > span") ?? []) {
      // Always from the printed 8 pt, so the size never creeps down render by render; a few halving steps find the
      // largest size up to 8 pt that fits, since wrapped words do not shrink in proportion.
      const words = box.querySelector<HTMLElement>(".present-page-words");
      const fits = () => (words ? words.offsetHeight <= box.clientHeight + 0.5 : box.scrollWidth <= box.clientWidth + 0.5);
      const full = 8 * scale;
      box.style.fontSize = `${full}px`;
      if (fits()) continue;
      let lo = full * 0.6, hi = full;
      for (let i = 0; i < 6; i++) { const mid = (lo + hi) / 2; box.style.fontSize = `${mid}px`; if (fits()) lo = mid; else hi = mid; }
      box.style.fontSize = `${lo}px`;
    }
  }, [notes, show, scale, fontsReady]);
  return <div ref={page} className="present-notes-page" aria-hidden="true">
    {notes.links.filter((l) => isLiveTool(l.url)).map((l) => <span key={l.url + l.box.x + l.box.y} className="present-page-chip is-live" style={at(l.box)}>{l.label ?? "Live tool"}</span>)}
    {show.ncetm && notes.links.filter((l) => !isLiveTool(l.url)).map((l) => { const [tag, ...rest] = (l.label ?? "NCETM").split(" "); return <span key={l.url + l.box.x + l.box.y} className="present-page-chip" style={at(l.box)}><b>{tag}</b> {rest.join(" ")}</span>; })}
    {show.watch && notes.watch && <span className="present-page-watch" style={at(boxes.watch)}><span className="present-page-words"><b>Watch for</b> <NoteText note={notes.watch} /></span></span>}
    {show.ask && ask && <span className="present-page-ask" style={at(boxes.ask)}><span className="present-page-words"><b>Ask:</b> <NoteText note={ask.question} />{ask.source && <> <b className="present-page-source">Source:</b> <span className="present-page-source"><NoteText note={ask.source} /></span></>}</span></span>}
  </div>;
}

const OVERVIEW_SIZE = 168;
const overviewShown = () => { try { return localStorage.getItem("qb-overview") !== "hidden"; } catch { return true; } };
/**
 * The Question Bank's overview map, for the page in view (Tim, 29 Nov 2026): while zoomed in, a small picture of the
 * whole page with a box for the part on screen. Click or drag in it to move there. It copies only the page's own
 * drawing, so it never shows anything the page is not showing; shown or hidden is shared with the Question Bank.
 */
function PageOverview({ stage, side, active, redrawKey }: { stage: React.RefObject<HTMLDivElement | null>; side: number; active: boolean; redrawKey: string }) {
  const [open, setOpen] = useState(overviewShown);
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), ratio = useRef(1);
  useEffect(() => { try { localStorage.setItem("qb-overview", open ? "shown" : "hidden"); } catch { /* Optional device preference. */ } }, [open]);
  const pageOf = useCallback(() => stage.current?.querySelector<HTMLElement>(`.present-side[data-side="${side}"]`) ?? null, [stage, side]);
  const draw = useCallback((full: boolean) => {
    const el = stage.current, page = pageOf(), map = canvas.current, frame = box.current;
    if (!el || !page || !map || !frame) return;
    const pw = page.offsetWidth, ph = page.offsetHeight, r = Math.min(OVERVIEW_SIZE / pw, OVERVIEW_SIZE / ph);
    ratio.current = r;
    const s = el.getBoundingClientRect(), p = page.getBoundingClientRect();
    const x0 = Math.max(0, s.left - p.left), y0 = Math.max(0, s.top - p.top), x1 = Math.min(pw, s.right - p.left), y1 = Math.min(ph, s.bottom - p.top);
    Object.assign(frame.style, { left: `${x0 * r}px`, top: `${y0 * r}px`, width: `${Math.max(0, x1 - x0) * r}px`, height: `${Math.max(0, y1 - y0) * r}px` });
    if (!full) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.max(1, Math.round(pw * r)), h = Math.max(1, Math.round(ph * r));
    map.style.width = `${w}px`; map.style.height = `${h}px`; map.width = Math.round(w * dpr); map.height = Math.round(h * dpr);
    const context = map.getContext("2d");
    if (!context) return;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.fillStyle = "#fff"; context.fillRect(0, 0, w, h);
    const source = page.querySelector<HTMLCanvasElement>(".qb-canvas-host canvas");
    if (source) try { context.drawImage(source, 0, 0, w, h); } catch { /* A page still being drawn. */ }
  }, [stage, pageOf]);
  useEffect(() => {
    const el = stage.current, page = pageOf();
    if (!el || !page || !active || !open) return;
    let frame = 0, full = true;
    const schedule = (redraw: boolean) => { full ||= redraw; if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(full); full = false; }); };
    const onScroll = () => schedule(false);
    const resize = new ResizeObserver(() => schedule(true));
    const mutation = new MutationObserver(() => schedule(true));
    resize.observe(el); mutation.observe(page.querySelector(".qb-canvas-host") ?? page, { childList: true, subtree: true });
    el.addEventListener("scroll", onScroll, { passive: true });
    schedule(true);
    return () => { if (frame) cancelAnimationFrame(frame); resize.disconnect(); mutation.disconnect(); el.removeEventListener("scroll", onScroll); };
  }, [stage, pageOf, active, open, draw, redrawKey]);
  const moveTo = (event: React.PointerEvent<HTMLDivElement>) => {
    const el = stage.current, page = pageOf();
    if (!el || !page) return;
    const m = event.currentTarget.getBoundingClientRect(), r = ratio.current, s = el.getBoundingClientRect(), p = page.getBoundingClientRect();
    const x = (event.clientX - m.left) / r, y = (event.clientY - m.top) / r;
    el.scrollLeft += p.left + x - (s.left + el.clientWidth / 2);
    el.scrollTop += p.top + y - (s.top + el.clientHeight / 2);
  };
  if (!active) return null;
  if (!open) return <button type="button" className="qb-button qb-overview-toggle" onClick={() => setOpen(true)} aria-label="Show overview map" title="Show overview map"><MapIcon size={16} aria-hidden="true" /></button>;
  return <div className="qb-overview" role="group" aria-label={`Overview map of page ${side}`}>
    <button type="button" className="qb-overview-close" onClick={() => setOpen(false)} aria-label="Hide overview map" title="Hide overview map"><X size={14} aria-hidden="true" /></button>
    <div className="qb-overview-map" aria-hidden="true"
      onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); moveTo(event); }}
      onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) moveTo(event); }}>
      <canvas ref={canvas} />
      <div ref={box} className="qb-overview-box" />
    </div>
  </div>;
}
