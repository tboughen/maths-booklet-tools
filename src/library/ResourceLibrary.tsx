import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, CalendarPlus, Plus, MonitorPlay, Printer, Check, Clock, Copy, Download, Hand, History, Moon, LayoutGrid, RotateCcw, Map as MapIcon, MessageSquare, PencilLine, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import { PageHeading } from "../site/PageHeading";
import { readSettings, rememberSetting, settingsKey, useSettingsSync } from "../site/siteSettings";
import { pageHref, readPage } from "../site/routes";
import {
  adaptationPlan, applyChecks, BOOKLET_PAGES, withPages, requestable, requestWords, starterShelf, teachingSections, courseSections, sectionOf, otherResources, shelfFor, STARTER_SHELF, OTHER_SHELF, REVIEW_UNIT, runName, starterNumbers, starterSpan, lessonPills, bookletName, foldDay, ONE_OFF_SHELF, oneOffs, downloads, editHref, countState, fileHref, predictFeedback, fileLabel, isSchemeUnit, yearGroups, yearName, GCSE, qualificationOf, lessonPlan, loadFeedback, loadLibrary, partRanges, readState, resourcesFor, ringLabel, searchLibrary, sendFeedback,
  summary, threadKey, threadMap, typeNames, unitBooklets, unitLabel, unitOf, versionsOf, writeState,
  type Feedback, type FeedbackAction, type LessonRow, type LessonState, type Library, type LibraryFile, type LibraryState, type LibraryUnit, type Rebuilt, type Resource, type Thread,
  versionTag,
} from "./model";
import { announceRebuilt } from "../site/rebuiltCount";
import "./library.css";
import CoverRequest from "./CoverRequest";
import { isCoverWork, loadCoverRemoved, removeCoverLesson } from "./cover";
import AdaptForm from "./AdaptForm";
import RequestForm from "./RequestForm";
import { loadAdaptRequests, loadAllAdaptRequests, type AdaptAsked, type AdaptKind } from "./adapt";
import { buildAt, canPresent } from "./present/presentModel";
import Noticeboard from "./Noticeboard";
import { boardGroups, boardItems, day, dismiss, forYou as forYouNotices, isNew, isNewIdea, itemName, loadMarks, markOpened, myWaiting, noticeState, pruneMarks, saveMarks, type Notice, type NoticeMarks, type ShownNotice } from "./notices";
import { loadIdeas, type Ideas } from "./ideas";
import { DetailsButton, DetailsGrid, FactRows, ModelPill } from "./LessonDetails";
import { cardFacts } from "./details";
import { copiesOf, pinnedCopy, usePins, type Copy as BookletCopy } from "./pins";
import type { LibraryPins } from "../site/siteSettings";
import { chipWords, classCode, loadSharedPlaces, placesOnUnit, sharedNotices, thisYearsClasses, type SharedPlace } from "../settings/classes";
import MyClassesStrip from "./MyClassesStrip";
import { lessonName, loadClassPlaces, type ClassPlace } from "./myClasses";
import { setTeacher } from "./present/presentStore";

// Present (docs/tools/PRESENT-BOOKLETS.md) loads only when a teacher opens it, with pdf.js.
const Present = lazy(() => import("./present/Present"));
/** Opens a booklet in Present: its id, and the date of an earlier build. */
const PresentContext = createContext<(id: string, at?: string, page?: number) => void>(() => undefined);

const YEAR_KEY = settingsKey("libraryYear");
// The Noticeboard (Tim, 2 Dec 2026): when this person last opened it, so New marks what has come in since.
const SEEN_KEY = "mathsdock.queueSeen";
const SERIES_SENT = "mathsdock:series-sent";
const savedSeen = () => { try { return localStorage.getItem(SEEN_KEY) ?? ""; } catch { return ""; } };
const saveSeen = (iso: string) => { try { localStorage.setItem(SEEN_KEY, iso); } catch { /* Only a convenience. */ } };
const savedYear = () => { try { return Number(localStorage.getItem(YEAR_KEY)) || 7; } catch { return 7; } };
/** M, F, or what is in brackets: "Extra challenge (9X)" is 9X. */
const shortVersion = (v: string) => /\(([^)]+)\)/.exec(v)?.[1] ?? v.split(/\s+/).map((w) => w[0]).join("").toUpperCase().slice(0, 3);
const stateNames: Record<LessonState, string> = { none: "Not made yet", requested: "Requested, to be built", waiting: "Waiting for check", feedback: "Feedback to act on", ready: "Ready" };

type FeedbackTools = { threads: Map<string, Thread>; all: Thread[]; rebuilt: Map<string, Rebuilt>; canAct: boolean; off?: string; act: (a: FeedbackAction) => Promise<string>; reload: () => void };
const FeedbackContext = createContext<FeedbackTools>({ threads: new Map(), all: [], rebuilt: new Map(), canAct: false, off: "Loading feedback…", act: async () => "", reload: () => undefined });
const rebuiltKey = (x: Rebuilt) => threadKey(x.year, x.unit, x.version, x.lesson, x.booklet);
/** The notices still to show: that version not checked, not replaced and no new comments since. */
const stillRebuilt = (fb: Pick<FeedbackTools, "rebuilt" | "threads">, list: Library) => [...fb.rebuilt.values()].filter((x) => !x.checked && !fb.threads.has(rebuiltKey(x)) && list.resources.some((r) => r.id === x.id && r.updated === x.updated && !r.checked));
/** Deleting a one-off (its owner or a library editor): it leaves the list, its files stay in the private store. */
type DeleteTools = { canDelete: boolean; me: string; remove: (id: string) => Promise<void> };
const DeleteContext = createContext<DeleteTools>({ canDelete: false, me: "", remove: async () => undefined });
/** The library list, for the lesson details on each row (LessonDetails.tsx). */
const ListContext = createContext<Library | null>(null);
/** Your version (Tim, 14 Dec 2026): the copy of each booklet this teacher chose to keep using (pins.ts). */
const PinContext = createContext<{ pins: LibraryPins; pin: (id: string, at: string | undefined) => void }>({ pins: {}, pin: () => undefined });

/**
 * Resource library (docs/content/RESOURCE-LIBRARY.md): pick a year, then a unit. Each unit card has a
 * ring with one segment per lesson (grey not made, amber waiting for check, violet feedback to act
 * on, green ready); the unit panel on the right has its versions, parts, lessons, history and the
 * feedback threads every signed-in colleague can read. The search finds any booklet in every year;
 * the Map shows the whole scheme as squares.
 */
export default function ResourceLibrary({ active = true }: { active?: boolean }) {
  const [raw, setList] = useState<Library | null>(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState<Feedback>({ off: "Loading feedback…" });
  const [drawer, setDrawer] = useState(false);
  const [removed, setRemoved] = useState<{ ids: Set<string>; canDelete: boolean; me: string }>({ ids: new Set(), canDelete: false, me: "" });
  const [state, setStateValue] = useState<LibraryState>(() => readState(location.search, savedYear()));
  const box = useRef<HTMLInputElement>(null);
  const [pins, pin] = usePins();
  const pinTools = useMemo(() => ({ pins, pin }), [pins, pin]);
  const boardButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let live = true;
    loadLibrary().then((l) => live && setList(l), (e: Error) => live && setError(e.message));
    loadFeedback().then((f) => live && setFeedback(f), () => live && setFeedback({ off: "Feedback could not be loaded." }));
    loadCoverRemoved().then((c) => live && setRemoved({ ids: new Set(c.removed), canDelete: c.canDelete, me: c.me ?? "" }), () => { /* Cover lessons then simply all show. */ });
    return () => { live = false; };
  }, []);
  const pushedPresent = useRef(false);
  useEffect(() => {
    if (!active) return;
    const back = () => { pushedPresent.current = false; if (readPage() === "library") setStateValue(readState(location.search, savedYear())); };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [active]);
  // Press / to search, as on Home and the Diagram builder; Escape closes the feedback drawer.
  useEffect(() => {
    if (!active) return;
    function key(event: KeyboardEvent) {
      if (event.key === "Escape") {
        // A half-written idea or reply is not thrown away by Escape.
        if ((event.target as HTMLElement).closest?.(".notice-board textarea")) return;
        if (document.querySelector(".notice-board")) boardButton.current?.focus();
        setDrawer(false); return;
      }
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (document.querySelector(".present")) return; // Present has its own keys.
      if ((event.target as HTMLElement).closest("input, textarea, select, [contenteditable='true']")) return;
      event.preventDefault();
      box.current?.focus();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [active]);

  // The page changes at once and the fresh feedback loads in the background. Only the newest load
  // or action counts, so an older answer never overwrites a newer change. If the Worker refuses,
  // the page reloads what is really saved (or, if that fails too, goes back) and the error shows.
  const seq = useRef(0);
  const reload = useCallback((fallback?: Feedback) => {
    const n = ++seq.current;
    loadFeedback().then(
      (next) => { if (n === seq.current) setFeedback((old) => ("off" in next && !("off" in old) ? fallback ?? old : next)); },
      () => { if (n === seq.current && fallback) setFeedback(fallback); });
  }, []);
  const act = useCallback(async (a: FeedbackAction) => {
    let before: Feedback | undefined;
    seq.current++;
    setFeedback((old) => { before = old; return predictFeedback(old, a); });
    let warning: string;
    try { warning = await sendFeedback(a); }
    catch (e) { reload(before); throw e; }
    reload();
    return warning;
  }, [reload]);
  // A booklet a teacher has ticked ✓ Checked at its current version shows green everywhere. Cover work lives only in
  // the Cover library on the Create cover booklet page (Tim, 27 Nov), never on the shelves, search or Map.
  // A deleted one-off leaves the shelves, search and Map; its files stay in the private store.
  const list = useMemo(() => (raw ? applyChecks({ ...raw, resources: raw.resources.filter((r) => !isCoverWork(r) && !(r.type === "one-off" && removed.ids.has(r.id))) }, "off" in feedback ? {} : feedback.checks) : null), [raw, feedback, removed.ids]);
  const covers = useMemo(() => raw?.resources.filter(isCoverWork) ?? [], [raw]);
  const removeCover = useCallback(async (id: string) => { const ids = await removeCoverLesson(id); setRemoved((old) => ({ ...old, ids: new Set([...ids, id]) })); }, []);
  const deleting = useMemo<DeleteTools>(() => ({ canDelete: removed.canDelete, me: removed.me, remove: removeCover }), [removed.canDelete, removed.me, removeCover]);
  const tools = useMemo<FeedbackTools>(() => ("off" in feedback
    ? { threads: new Map(), all: [], rebuilt: new Map(), canAct: false, off: feedback.off, act, reload: () => reload() }
    : { threads: threadMap(feedback.threads), all: feedback.threads, rebuilt: new Map(feedback.rebuilt.map((x) => [rebuiltKey(x), x])), canAct: feedback.canAct, act, reload: () => reload() }), [feedback, act, reload]);
  // The top bar's teal count follows what this page holds, including a check or comment made here.
  const forYou = useMemo(() => (list ? stillRebuilt(tools, list) : []), [tools, list]);
  const [series, setSeries] = useState<AdaptAsked[]>([]);
  const [seen, setSeen] = useState(savedSeen);
  const [drawerSeen, setDrawerSeen] = useState("");
  const loadSeries = useCallback(() => { loadAllAdaptRequests().then(setSeries, () => { /* The series list is only a help. */ }); }, []);
  useEffect(() => { if (!tools.off) loadSeries(); }, [tools.off, loadSeries]);
  // A series asked for in a unit's Adapt form shows on the Noticeboard at once.
  useEffect(() => { window.addEventListener(SERIES_SENT, loadSeries); return () => window.removeEventListener(SERIES_SENT, loadSeries); }, [loadSeries]);
  const [ideas, setIdeas] = useState<Ideas | null>(null);
  const [ideasError, setIdeasError] = useState("");
  const loadAllIdeas = useCallback(() => { loadIdeas().then((i) => { setIdeas(i); setIdeasError(""); }, (e: Error) => setIdeasError(e.message)); }, []);
  useEffect(() => { if (!tools.off) loadAllIdeas(); }, [tools.off, loadAllIdeas]);
  // Classes colleagues share (Settings, My classes): a chip on their unit and one Inbox line when first shared.
  const [places, setPlaces] = useState<SharedPlace[]>([]);
  useEffect(() => { if (!tools.off) loadSharedPlaces().then(setPlaces); }, [tools.off]);
  // My classes (Tim, 15 Dec 2026): where each of this teacher's classes is up to, from Present's saved places. Read
  // again each time Present closes, so a lesson just taught shows at once. Guests have no classes.
  const sync = useSettingsSync();
  const signedIn = sync.status !== "idle", guest = sync.access?.role === "guest";
  // The classes setting, read again whenever it changes (in Settings, another tab or from the site).
  const [classSetting, setClassSetting] = useState(() => readSettings().classes);
  useEffect(() => {
    const key = settingsKey("classes");
    const on = (e: StorageEvent) => { if (e.key === key) setClassSetting(readSettings().classes); };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, []);
  const classKey = signedIn && !guest ? [...new Set(thisYearsClasses(classSetting).map((c) => classCode(c.code)).filter(Boolean))].join(" ") : "";
  const myClasses = useMemo(() => (classKey ? classKey.split(" ") : []), [classKey]);
  const [myPlaces, setMyPlaces] = useState<ClassPlace[] | null>(null);
  useEffect(() => {
    if (!classKey) { setMyPlaces(null); return; }
    if (!list || !active || state.present) return;
    let live = true;
    setTeacher(sync.email);
    loadClassPlaces(list, classKey.split(" ")).then((p) => live && setMyPlaces(p), () => live && setMyPlaces([]));
    return () => { live = false; };
  }, [list, active, sync.email, classKey, state.present]);
  // The Noticeboard (Tim, 2 Dec 2026): For you items stay until opened, then drop off 7 school days later (notices.ts).
  const [marks, setMarksValue] = useState<NoticeMarks>(loadMarks);
  const setMarks = (next: NoticeMarks) => { setMarksValue(next); saveMarks(next); };
  const [focusIdea, setFocusIdea] = useState<number | null>(null);
  const notices = useMemo<ShownNotice[]>(() => {
    if (!list) return [];
    const now = new Date();
    // Rebuilt for you while the library still holds that version, even once checked, until you have seen it.
    const rebuilt = [...tools.rebuilt.values()].filter((x) => !tools.threads.has(rebuiltKey(x)) && list.resources.some((r) => r.id === x.id && r.updated === x.updated));
    return [...forYouNotices(rebuilt, tools.all, ideas?.ideas ?? [], (t) => itemName(list, t)), ...sharedNotices(list, places)]
      .sort((a, b) => (a.when < b.when ? 1 : a.when > b.when ? -1 : 0))
      .map((n) => ({ ...n, state: noticeState(n.key, marks, now, list.terms) }))
      .filter((n): n is ShownNotice => n.state !== "gone");
  }, [list, tools, ideas, marks, places]);
  // Once everything has loaded, forget marks for items no longer listed (kept 120 days, notices.ts).
  const allKeys = useMemo(() => (list && ideas && !tools.off ? [...forYouNotices([...tools.rebuilt.values()], tools.all, ideas.ideas, () => "").map((n) => n.key), ...sharedNotices(list, places).map((n) => n.key)] : null), [list, ideas, tools, places]);
  useEffect(() => {
    if (!allKeys) return;
    setMarksValue((old) => { const next = pruneMarks(old, new Date(), new Set(allKeys)); if (Object.keys(next).length !== Object.keys(old).length) saveMarks(next); return next; });
  }, [allKeys]);
  const groups = useMemo(() => (list ? boardGroups(list, tools.all, series) : null), [list, tools.all, series]);
  const waiting = myWaiting(tools.all, series);
  const fresh = notices.filter((n) => n.state === "new").length
    + (ideas?.ideas ?? []).filter((i) => isNewIdea(i, seen)).length
    + (groups && tools.canAct ? boardItems(groups).filter((x) => isNew(x, seen)).length : 0);
  function openBoard() {
    if (drawer) { setDrawer(false); return; }
    setDrawerSeen(seen);
    const now = new Date().toISOString();
    saveSeen(now); setSeen(now); setDrawer(true); setFocusIdea(null); loadSeries(); loadAllIdeas();
  }
  function openNotice(n: Notice) {
    setMarks(markOpened(marks, n.key, new Date()));
    if (n.idea) { setFocusIdea(null); window.setTimeout(() => setFocusIdea(n.idea ?? null)); }
    else if (n.year && n.unit) openUnit(n.year, n.unit, n.version, n.booklet);
  }
  useEffect(() => { if (list && !tools.off) announceRebuilt(forYou.length); }, [forYou, list, tools.off]);

  function setState(next: Partial<LibraryState>, push = false) {
    const value = { ...state, ...next };
    setStateValue(value);
    const address = pageHref("library") + writeState(value);
    if (push) history.pushState({}, "", address); else history.replaceState({}, "", address);
    window.dispatchEvent(new Event("maths-tools:route"));
  }
  // A starter run's notices and threads still name the one-offs unit: they open the Silent starters shelf.
  const openUnit = (year: number, unit: string, version?: string, booklet?: string | null) => {
    const starter = booklet && list?.resources.some((r) => r.id === booklet && r.starter);
    setDrawer(false); setState({ year, unit: starter ? STARTER_SHELF : unit, version: starter ? undefined : version, view: "shelves", q: "" }, true);
  };
  const found = useMemo(() => (list ? searchLibrary(list, state.q) : []), [list, state.q]);
  // Opening Present adds one history entry, so closing it (or Back) returns to the same library page.
  const present = (id: string, at?: string, page?: number) => { pushedPresent.current = true; setState({ present: id, at, page }, true); };
  const clearPage = () => setState({ page: undefined });
  const closePresent = () => { if (pushedPresent.current) { pushedPresent.current = false; history.back(); } else setState({ present: undefined, at: undefined, page: undefined }); };

  return (
    <FeedbackContext.Provider value={tools}>
    <PresentContext.Provider value={present}>
      <DeleteContext.Provider value={deleting}>
      <ListContext.Provider value={list}>
      <PinContext.Provider value={pinTools}>
      <main className="resource-library" id="main-content" tabIndex={-1}>
        <PageHeading title="Resource library" description="Every booklet we have made, by year and unit, at its newest version. Send a colleague a unit's link: they sign in with their school email.">
          {/* Its own colour and place, apart from the Shelves and Map switch (Tim, 27 Nov). */}
          <button type="button" className="library-cover-button" aria-pressed={state.view === "cover"} onClick={() => setState({ view: "cover", q: "" })}><CalendarPlus size={16} aria-hidden="true" />Cover</button>
        </PageHeading>
        <div className="library-controls">
          <label className="library-search">
            <Search size={18} aria-hidden="true" />
            <span className="sr-only">Search the library</span>
            <input ref={box} type="search" value={state.q} placeholder="Search a code, title or topic: A7.03, gradient, pie charts…" onChange={(e) => setState({ q: e.target.value })} />
            {!state.q && <kbd aria-hidden="true">/</kbd>}
          </label>
          {!tools.off && groups && (
            <button ref={boardButton} type="button" className="library-noticeboard" aria-expanded={drawer} onClick={openBoard}>
              <MessageSquare size={16} aria-hidden="true" />Noticeboard
              {fresh > 0 && <><b>{fresh}</b><span className="library-dot is-new"><span className="sr-only"> new since you last looked</span></span></>}
              {fresh === 0 && waiting.lessons.length + waiting.series.length > 0 && <b>{waiting.lessons.length + waiting.series.length}<span className="sr-only"> of your requests waiting</span></b>}
            </button>
          )}
          <div className="library-views" role="group" aria-label="View">
            <button type="button" aria-pressed={state.view === "shelves"} onClick={() => setState({ view: "shelves", q: "" })}><LayoutGrid size={16} aria-hidden="true" />Shelves</button>
            <button type="button" aria-pressed={state.view === "map"} onClick={() => setState({ view: "map", q: "" })}><MapIcon size={16} aria-hidden="true" />Map</button>
          </div>
        </div>
        {drawer && list && groups && <Noticeboard list={list} threads={tools.all} series={series} canAct={tools.canAct} act={act} notices={notices} seen={drawerSeen} ideas={ideas} ideasError={ideasError} reloadIdeas={loadAllIdeas}
          openNotice={openNotice} dismissNotice={(n) => setMarks(dismiss(marks, n.key, new Date()))} focusIdea={focusIdea} open={openUnit} close={() => { setDrawer(false); boardButton.current?.focus(); }} />}
        {list && signedIn && !guest && !state.q && state.view === "shelves" && <MyClassesStrip list={list} classes={myClasses} places={myPlaces} open={present} />}
        <Key />
        {error ? <p className="library-message" role="alert">{error}</p>
          : !list ? <p className="library-message" role="status">Loading the library…</p>
          : state.q ? <Results list={list} found={found} query={state.q} open={openUnit} />
          : state.view === "map" ? <LibraryMap list={list} open={openUnit} />
          : state.view === "cover" ? <CoverRequest list={list} covers={covers} removed={removed.ids} canDelete={removed.canDelete} remove={removeCover} />
          : <Shelves list={list} state={state} setState={setState} places={places} mine={myPlaces ?? []} />}
        {active && list && state.present && <Suspense fallback={<p className="library-message" role="status">Opening Present…</p>}>
          <Present list={list} id={state.present} at={state.at ?? pinnedAt(list, state.present, pins)} page={state.page} feedback={{ off: tools.off, send: (r, text) => act({ action: "comment", year: r.year, unit: r.unit, version: r.version, lesson: r.type === "unit-booklet" ? null : r.lesson ?? null, booklet: r.type === "unit-booklet" ? bookletName(r) : r.type === "one-off" ? r.id : null, text }) }} onClose={closePresent} onPageUsed={clearPage} onPick={(id, at) => setState({ present: id, at, page: undefined })} />
        </Suspense>}
      </main>
      </PinContext.Provider>
      </ListContext.Provider>
      </DeleteContext.Provider>
    </PresentContext.Provider>
    </FeedbackContext.Provider>
  );
}

function Key() {
  return (
    <p className="library-legend">
      {(["none", "requested", "waiting", "feedback", "ready"] as LessonState[]).map((s) => <span key={s}><i className={`library-sq is-${s}`} aria-hidden="true" />{stateNames[s]}</span>)}
    </p>
  );
}

/**
 * One segment per lesson, with a navy tick across the ring where each later piece of a split unit starts
 * (Tim, 29 November 2026, option B), and one at 12 o'clock where the first piece starts (Tim, 30 November 2026).
 */
function Ring({ rows, starts, label }: { rows: LessonRow[]; starts: number[]; label: string }) {
  const n = Math.max(rows.length, 1), r = 22, c = 2 * Math.PI * r, partGap = 4, gap = n > 14 ? 1.4 : 2.2;
  const split = starts.some((i) => i > 0 && i < rows.length);
  // A split unit has one more break, at the top: its gap is shared either side of 12 o'clock.
  const seg = (c - (starts.length + (split ? 1 : 0)) * partGap) / n;
  const segments: { state: LessonState; at: number }[] = [];
  let at = split ? (partGap + gap) / 2 : 0;
  (rows.length ? rows : [{ state: "none" as LessonState }]).forEach((row, i) => {
    if (starts.includes(i)) at += partGap;
    segments.push({ state: row.state, at });
    at += seg;
  });
  const dash = rows.length ? `${Math.max(seg - gap, 0.5)} ${c - seg + gap}` : `${c} 0`;
  // Each tick sits in the middle of its gap: the ring starts at the top and runs clockwise.
  const ticks = starts.filter((i) => i > 0 && i < segments.length).map((i) => {
    const a = (segments[i].at - partGap / 2 - gap / 2) / r - Math.PI / 2;
    return { x1: 28 + (r - 5.5) * Math.cos(a), y1: 28 + (r - 5.5) * Math.sin(a), x2: 28 + (r + 5.5) * Math.cos(a), y2: 28 + (r + 5.5) * Math.sin(a) };
  });
  if (split) ticks.unshift({ x1: 28, y1: 28 - r + 5.5, x2: 28, y2: 28 - r - 5.5 });
  return (
    <svg className="library-ring" viewBox="0 0 56 56" aria-hidden="true">
      {segments.map((s, i) => <circle key={i} cx="28" cy="28" r={r} className={`is-${s.state}`} strokeDasharray={dash} strokeDashoffset={-s.at} transform="rotate(-90 28 28)" />)}
      {ticks.map((t, i) => <line key={`t${i}`} className="library-ring-tick" {...t} />)}
      <text x="28" y="32" textAnchor="middle" className={label.length > 3 ? "is-long" : undefined}>{label}</text>
    </svg>
  );
}
function Squares({ rows, starts = [] }: { rows: LessonRow[]; starts?: number[] }) {
  return (
    <span className="library-squares" aria-hidden="true">
      {rows.map((row, i) => <span key={`${row.code}-${i}`} className="library-sq-wrap">{starts.includes(i) && <i className="library-gap" />}<i className={`library-sq is-${row.state}`} title={`${row.code || row.title}: ${stateNames[row.state]}`} /></span>)}
    </span>
  );
}
const partStarts = (unit: LibraryUnit | undefined, rows: LessonRow[]) => (partRanges(unit, rows) ?? []).slice(1).map((p) => p.start);

/** A made resource as a ring segment: its status, or violet with open feedback. */
const madeRow = (r: Resource, threads: Map<string, Thread>): LessonRow => {
  const thread = threads.get(threadKey(r.year, r.unit, r.version, r.type === "one-off" ? null : r.lesson ?? null, r.type === "one-off" ? r.id : null));
  return { code: r.lesson ?? "", title: r.title, resource: r, state: thread ? "feedback" : r.status, thread };
};

function Shelves({ list, state, setState, places, mine }: { list: Library; state: LibraryState; setState: (s: Partial<LibraryState>, push?: boolean) => void; places: SharedPlace[]; mine: ClassPlace[] }) {
  const fb = useContext(FeedbackContext);
  const year = list.years.find((y) => y.year === state.year) ?? list.years[0];
  const shelf = shelfFor(state.unit);
  const unit = shelf && shelf !== STARTER_SHELF && shelf !== OTHER_SHELF ? unitOf(list, year.year, shelf) : undefined;
  const runs = starterShelf(list, year.year);
  const other = otherResources(list, year.year);
  const course = qualificationOf(year) !== GCSE;
  const sections = course ? courseSections(year) : teachingSections(year);
  const pick = (code: string) => setState({ unit: code === shelf ? undefined : code, version: undefined }, true);
  // The two shelves made on the page (Tim, 2 Dec 2026): Silent starters above the first term, Other last. Each ring is its resources.
  const extraShelf = (code: string, title: string, label: string, items: Resource[], meta: string) => {
    const rows = items.map((r) => madeRow(r, fb.threads));
    const waiting = items.filter((r) => r.status === "waiting").length, feedback = rows.filter((r) => r.state === "feedback").length;
    return (
      <button key={code} type="button" className={`library-unit library-extra-shelf${items.length ? "" : " is-empty"}`} aria-pressed={shelf === code} onClick={() => pick(code)}>
        <Ring rows={rows} starts={[]} label={label} />
        <span className="library-unit-text">
          <span className="library-unit-code">{title}</span>
          <span className="library-unit-meta">{items.length ? meta : "Nothing yet"}{waiting > 0 && ` · ${waiting} waiting`}{feedback > 0 && <> · <span className="library-fb">{feedback} feedback</span></>}</span>
        </span>
      </button>
    );
  };
  const allRuns = [...runs.current, ...runs.older];
  return (
    <div className="library-shelves">
      {/* Grouped by qualification (Tim, 6 Dec 2026): GCSE Years 7 to 11 first, then Entry Level and any later course. */}
      <nav className="library-years" aria-label="Years">
        {yearGroups(list).map((g) => (
          <div key={g.qualification} className="library-year-group" role="group" aria-label={g.qualification}>
            <h3>{g.qualification}</h3>
            {g.years.map((y) => {
              const units = new Set(list.resources.filter((r) => r.year === y.year).map((r) => r.unit)).size;
              return <button key={y.year} type="button" aria-pressed={y.year === year.year} onClick={() => { if (savedYear() !== y.year) rememberSetting("libraryYear", y.year); setState({ year: y.year, unit: undefined, version: undefined }, true); }}><span>{yearName(list, y.year)}{y.pupils && <small className="library-year-pupils">{y.pupils}</small>}</span><small>{units} {units === 1 ? "unit" : "units"}</small></button>;
            })}
          </div>
        ))}
      </nav>
      {/* Clicking the open unit again, or empty space among the units, closes it (Tim, 26 Nov). */}
      <section className="library-units" aria-label={`${yearName(list, year.year)} units`} onClick={(e) => { if (shelf && !(e.target as HTMLElement).closest("button, a, input") && !window.getSelection()?.toString()) setState({ unit: undefined, version: undefined }, true); }}>
        {/* The year is already lit in the list on the left, so its name is for screen readers only (Tim, 14 Dec 2026). */}
        <h2 className="sr-only">{yearName(list, year.year)}{year.pupils && <small className="library-year-for"> · {qualificationOf(year)} · for {year.pupils}</small>}</h2>
        {/* Silent starters sit on their own between the year and its first term, with their own heading in the same style as the terms (Tim, 3 and 14 Dec 2026). A course
            outside GCSE shows the shelf only once it has a run. */}
        {(qualificationOf(year) === GCSE || allRuns.length > 0) && <div className="library-section library-starter-section">
          <h3>Silent starters</h3>
          <div className="library-unit-grid">{extraShelf(STARTER_SHELF, "Silent starters", "SS", allRuns, `${allRuns.length} run${allRuns.length === 1 ? "" : "s"}`)}</div>
        </div>}
        {sections.map((section) => (
          <div key={section.name} className="library-section">
            <h3>{section.name}{section.estimate && <em> (estimate)</em>}</h3>
            {course && !section.units.length && <p className="library-hint">Nothing for {section.name} yet.</p>}
            <div className="library-unit-grid">
              {section.units.map((u) => {
                const rows = lessonPlan(list, year.year, u.code, "Main", fb.threads);
                const empty = !resourcesFor(list, year.year, u.code).length;
                const versions = versionsOf(list, year.year, u.code).slice(1);
                const asked = countState(rows, "requested");
                const lessonFb = fb.all.filter((t) => t.year === year.year && t.unit === u.code && t.kind === "lesson").length - asked;
                const unitFb = fb.all.filter((t) => t.year === year.year && t.unit === u.code && t.kind === "unit").length;
                const now = year.now === u.code;
                // Nothing made or asked for: a dashed card that keeps its grey wheel, one segment a planned lesson (Tim, 15 Dec 2026, option B).
                const quiet = empty && !asked && !now;
                return (
                  <button key={u.code} type="button" className={`library-unit${empty ? " is-empty" : ""}${quiet ? " is-quiet" : ""}${now ? " has-now" : ""}`} aria-pressed={u.code === unit?.code} onClick={() => pick(u.code)}>
                    {now && <span className="library-now">Now</span>}
                    <Ring rows={rows} starts={partStarts(u, rows)} label={ringLabel(u)} />
                    <span className="library-unit-text">
                      <span className="library-unit-code">{isSchemeUnit(u.code) ? u.code : u.title}</span>
                      {isSchemeUnit(u.code) && <span className="library-unit-title">{u.title}</span>}
                      <span className="library-unit-meta">
                        {quiet && rows.length ? `${rows.length} lesson${rows.length === 1 ? "" : "s"} planned` : summary(rows)}
                        {lessonFb > 0 && <> · <span className="library-fb">{lessonFb} feedback</span></>}
                        {asked > 0 && <> · <span className="library-asked-count">{asked} requested</span></>}
                        {unitFb > 0 && <> · <span className="library-fb">{unitFb} unit comment{unitFb === 1 ? "" : "s"}</span></>}
                      </span>
                      {versions.length > 0 && <span className="library-pills">{versions.map((v) => <span key={v}>{v}</span>)}</span>}
                      {(() => {
                        const shared = placesOnUnit(list, places, year.year, u.code);
                        // Your own classes on this unit (My classes): blue, with the lesson and side Present stopped at.
                        const own = mine.filter((m) => m.lesson?.resource.year === year.year && m.lesson.resource.unit === u.code);
                        return shared.length + own.length > 0 && <span className="library-class-chips">
                          {own.map((m) => <span key={`mine|${m.cls}`} className="library-class-chip is-mine">{m.cls} · {lessonName(m.lesson!.resource)}{m.lesson!.side ? `, side ${m.lesson!.side}` : ""}</span>)}
                          {shared.map(({ p, place }) => <span key={`${p.teacher}|${p.class}`} className="library-class-chip">{chipWords(p, place)}</span>)}
                        </span>;
                      })()}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <div className="library-section">
          <h3>Other</h3>
          <div className="library-unit-grid">{extraShelf(OTHER_SHELF, "Other", "OTH", other, "revision, boosters and one-offs")}</div>
        </div>
      </section>
      <aside className="library-detail" aria-label="Unit resources">
        {shelf === STARTER_SHELF ? <StarterShelfDetail key={`${year.year}/starters`} list={list} year={year.year} open={(y, u) => setState({ year: y, unit: u, version: undefined }, true)} />
          : shelf === OTHER_SHELF ? <OtherDetail key={`${year.year}/other`} list={list} year={year.year} setVersion={(v) => setState({ version: v })} version={state.version} openStarters={allRuns.length ? () => setState({ unit: STARTER_SHELF, version: undefined }, true) : undefined} />
          : unit ? <UnitDetail key={`${year.year}/${unit.code}`} list={list} year={year.year} unit={unit} version={state.version} setVersion={(v) => setState({ version: v })} />
          : <p className="library-hint">Choose a unit to see its booklets, answers and feedback here.</p>}
      </aside>
    </div>
  );
}

function FileLinks({ files, resource, present, at, noEdit = false }: { files: LibraryFile[]; resource?: Resource; present?: string; at?: string; noEdit?: boolean }) {
  const open = useContext(PresentContext);
  const edit = resource && !noEdit ? editHref(resource) : null;
  return (
    <span className="library-files">
      {present && canPresent(files) && <a href={pageHref("library") + `?present=${encodeURIComponent(present)}${at ? `&at=${encodeURIComponent(at)}` : ""}`} className="library-file is-present" onClick={(e) => { if (e.button || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); open(present, at); }}><MonitorPlay size={14} aria-hidden="true" />Present</a>}
      {edit && <a href={edit} className="library-file is-edit" aria-label={`Edit ${resource!.title} in the Booklet builder`}><PencilLine size={13} aria-hidden="true" /> Edit</a>}
      {downloads(files).map((f) => (
        <a key={f.href} href={fileHref(f)} className={`library-file${f.role === "answers" ? " is-answers" : ""}`} target={f.format === "pdf" ? "_blank" : undefined} rel="noreferrer" download={f.format === "docx" || f.format === "xlsx" ? f.name : undefined}>{fileLabel(f)}</a>
      ))}
    </span>
  );
}

function UnitDetail({ list, year, unit, version: asked, setVersion }: { list: Library; year: number; unit: LibraryUnit; version?: string; setVersion: (v: string) => void }) {
  const fb = useContext(FeedbackContext);
  const versions = versionsOf(list, year, unit.code);
  const version = asked && versions.includes(asked) ? asked : "Main";
  const rows = adaptationPlan(list, year, unit.code, version, fb.threads);
  const ranges = partRanges(unit, rows);
  const booklets = unitBooklets(list, year, unit.code, version);
  const items = resourcesFor(list, year, unit.code).filter((r) => r.version === version);
  const unitThread = fb.threads.get(threadKey(year, unit.code, version, null));
  const [message, setMessage] = useState("");
  const [unitBox, setUnitBox] = useState<boolean | null>(null);
  // Series (Tim, 28 Nov and 1 Dec): which lesson's form is open (null is the whole unit), and the open requests.
  const [adapt, setAdapt] = useState<{ lesson: string | null } | null>(null);
  const [requests, setRequests] = useState<AdaptAsked[]>([]);
  // New lessons (Tim, 1 Dec 2026): the lessons ticked to request, or null when the form is shut.
  const [picking, setPicking] = useState<string[] | null>(null);
  // The editors' Details grid (Tim, 9 Dec 2026): every lesson's details in one table, in place of the rows.
  const [grid, setGrid] = useState(false);
  const canGrid = fb.canAct && !!list.detailFields?.length && rows.some((r) => r.resource?.details);
  useEffect(() => { setMessage(""); setAdapt(null); setPicking(null); }, [version]);
  useEffect(() => {
    if (!isSchemeUnit(unit.code)) return;
    let live = true;
    loadAdaptRequests(year, unit.code).then((a) => live && setRequests(a), () => { /* The asked-for list is only a help. */ });
    return () => { live = false; };
  }, [year, unit.code]);
  const others = versions.filter((v) => v !== "Main");
  const kinds = Object.fromEntries(others.map((v) => [v, resourcesFor(list, year, unit.code).find((r) => r.version === v && r.adaptation)?.adaptation?.kind as AdaptKind | undefined]));
  const form = (lesson: string | null, title: string) => (
    <AdaptForm key={lesson ?? "unit"} year={year} unit={unit.code} lesson={lesson} title={title} existing={others} current={version} kinds={kinds}
      onCancel={() => setAdapt(null)} onSent={(a, words) => { setRequests((old) => [...old, a]); setAdapt(null); setMessage(words); window.dispatchEvent(new Event(SERIES_SENT)); }} />
  );
  async function copyLink() {
    const link = new URL(pageHref("library") + writeState({ year, unit: unit.code, version, view: "shelves", q: "" }), location.origin).href;
    try { await navigator.clipboard.writeText(link); setMessage("Link copied. Colleagues sign in with their school email to open it."); }
    catch { setMessage(`Copy this link: ${link}`); }
  }
  const { pins } = useContext(PinContext);
  async function downloadUnit() {
    setMessage("Gathering the files…");
    try {
      const { zipSync } = await import("fflate");
      const entries: Record<string, Uint8Array> = {};
      // Each booklet as the copy this teacher uses (Your version), so a reprint matches the pupils' copies.
      for (const r of items) for (const f of downloads(pinnedCopy(r, pins)?.files ?? r.files)) {
        const response = await fetch(fileHref(f));
        if (!response.ok) throw new Error(f.name);
        // Two files with one name would overwrite each other in the zip.
        let name = f.name;
        for (let n = 2; name in entries; n++) name = f.name.replace(/(\.\w+)$/, `-${n}$1`);
        entries[name] = new Uint8Array(await response.arrayBuffer());
      }
      const url = URL.createObjectURL(new Blob([zipSync(entries, { level: 0 }) as BlobPart], { type: "application/zip" }));
      const a = document.createElement("a");
      a.href = url; a.download = `${yearName(list, year).replace(/\W+/g, "-")}-${unit.code}${version === "Main" ? "" : `-${version.replace(/\W+/g, "-")}`}-booklets.zip`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setMessage("Download started.");
    } catch (e) { setMessage(`A file could not be downloaded (${(e as Error).message}). Try again, or open the files one at a time.`); }
  }
  const scheme = isSchemeUnit(unit.code);
  const open = scheme && version === "Main" && !fb.off ? requestable(rows).map((r) => r.code) : [];
  // Up to ten at a time, as the Worker takes (docs/content/RESOURCE-LIBRARY.md).
  const toggle = (code: string) => setPicking((p) => (p?.includes(code) ? p.filter((c) => c !== code) : (p?.length ?? 0) >= 10 ? p : [...(p ?? []), code].sort((a, b) => a.localeCompare(b, "en", { numeric: true }))));
  const showUnitBox = scheme && !fb.off && (unitBox ?? !!unitThread);
  return (
    <>
      <h2>{scheme ? `${unit.code} ${unit.title}` : unit.title}</h2>
      <p className="library-hint">{yearName(list, year)}{(() => { const y = list.years.find((x) => x.year === year); const level = y && qualificationOf(y) !== GCSE ? sectionOf(list, year, unit.code) : undefined; return level ? ` · ${level}` : ""; })()} · {rows.length} {scheme ? "lessons" : "booklets"} · {summary(rows)}</p>
      {versions.length > 1 && (
        <>
          <div className="library-tabs" role="group" aria-label="Series">
            {versions.map((v) => {
              const flagged = lessonPlan(list, year, unit.code, v, fb.threads).some((r) => r.state === "feedback");
              return <button key={v} type="button" aria-pressed={v === version} onClick={() => setVersion(v)}>{v}{flagged && <i className="library-dot" aria-label="has feedback" />}</button>;
            })}
          </div>
          <p className="library-hint">{version === "Main" ? "Each series sits beside Main and is checked on its own." : "Each series sits beside Main and is checked on its own. Lessons it leaves as they are show Main, greyed."}</p>
        </>
      )}
      <div className="library-actions">
        <button type="button" className="primary" onClick={copyLink}><Copy size={15} aria-hidden="true" />Copy link</button>
        {items.length > 0 && <button type="button" onClick={downloadUnit}><Download size={15} aria-hidden="true" />Download all (zip)</button>}
        {scheme && <button type="button" aria-expanded={adapt?.lesson === null} onClick={() => setAdapt(adapt?.lesson === null ? null : { lesson: null })}><SlidersHorizontal size={15} aria-hidden="true" />Adapt whole unit</button>}
        {scheme && !fb.off && <button type="button" className="violet" aria-expanded={showUnitBox} onClick={() => setUnitBox(!showUnitBox)}><MessageSquare size={15} aria-hidden="true" />Feedback on this unit{unitThread ? ` (${unitThread.comments.length})` : ""}</button>}
      </div>
      {fb.off && fb.off !== "Loading feedback…" && <p className="library-hint">{fb.off}</p>}
      {message && <p className="library-status" role="status">{message}</p>}
      {adapt?.lesson === null && form(null, unit.title)}
      {requests.length > 0 && (
        <div className="library-asked">
          <p className="library-adapt-label">Series asked for</p>
          <ul>{requests.map((a) => <li key={`${a.number}-${a.name}-${a.lesson}`}><b>{a.name}</b> · {a.lesson ?? "whole unit"} · {a.mine ? "you" : a.who}, {day(a.when)}</li>)}</ul>
        </div>
      )}
      {showUnitBox && <ThreadView target={{ year, unit: unit.code, version, lesson: null }} thread={unitThread} />}
      {open.length > 0 && (
        <div className="library-request-bar">
          <Plus size={16} aria-hidden="true" />
          <span><b>{open.length} lesson{open.length === 1 ? "" : "s"} not made yet.</b> {picking ? "Tick the ones a class needs." : "A teacher can ask for them to be built."}</span>
          {picking ? <span className="library-hint">{picking.length} ticked{picking.length >= 10 ? " (up to 10 at a time)" : ""}</span> : <button type="button" className="library-chip is-blue" onClick={() => setPicking([])}>Request lessons</button>}
        </div>
      )}
      {picking && <RequestForm year={year} yearLabel={yearName(list, year)} unit={unit.code} picked={picking.filter((c) => open.includes(c))} onCancel={() => setPicking(null)}
        onSent={(_, words) => { setPicking(null); setMessage(words); fb.reload(); }} onPartly={(done) => { setPicking((p) => p?.filter((c) => !done.includes(c)) ?? null); fb.reload(); }} />}
      {/* Unit booklets (Tim, 14 Dec 2026): one slim row each, above the lessons, like a lesson row. */}
      {(() => {
        const lines = (ranges ?? [{ name: "", start: 0, end: rows.length - 1, from: "", to: "" }]).flatMap((p) => {
          const booklet = booklets.find((b) => (p.name ? b.part === p.name : !b.part)) ?? (ranges ? undefined : booklets[0]);
          return booklet ? [<BookletLine key={p.name || "whole"} booklet={booklet} year={year} unit={unit.code} version={version} heading={p.name || unit.title} span={p.name ? `${p.from} to ${p.to}` : "whole unit"} />] : [];
        });
        return lines.length > 0 && <><h3 className="library-line-head">{lines.length === 1 ? "Unit booklet" : "Unit booklets"}<small>what gets printed</small></h3><ul className="library-rows is-booklets">{lines}</ul></>;
      })()}
      {!items.length && <p className="library-hint">Nothing made yet for this {version === "Main" ? "unit" : "series"}. Its lessons are listed below.</p>}
      {canGrid && (
        <div className="library-rows-view" role="group" aria-label="Show lessons as">
          <button type="button" aria-pressed={!grid} onClick={() => setGrid(false)}>List</button>
          <button type="button" aria-pressed={grid} onClick={() => setGrid(true)}>Details</button>
        </div>
      )}
      {canGrid && grid ? <DetailsGrid list={list} rows={rows} /> : <ul className="library-rows">
        {rows.map((row, i) => {
          const canAdapt = scheme && !!row.code && !!(row.resource || row.main);
          const pick = open.includes(row.code) ? { on: !!picking?.includes(row.code), picking: !!picking, toggle: () => (picking ? toggle(row.code) : setPicking([row.code])) } : undefined;
          const part = ranges?.find((p) => p.start === i);
          return <LessonLine key={row.code || row.resource?.id} row={row} year={year} unit={unit.code} version={version} part={part && { name: part.name, span: `${part.from} to ${part.to}` }} pick={pick}
            onAdapt={canAdapt ? () => setAdapt(adapt?.lesson === row.code ? null : { lesson: row.code }) : undefined} adapting={canAdapt && adapt?.lesson === row.code ? form(row.code, row.title) : null} />;
        })}
      </ul>}
    </>
  );
}

/**
 * Other (Tim, 2 Dec 2026): everything that is neither a unit lesson nor a starter run, at the bottom of each year until
 * formats settle: one-offs for one class and one day (mock revision, follow-up sheets), then the Review unit's
 * revision lessons, boosters and cover lessons. Cover is still reached mainly through the Cover button.
 */
function OtherDetail({ list, year, version, setVersion, openStarters }: { list: Library; year: number; version?: string; setVersion: (v: string) => void; openStarters?: () => void }) {
  const { current, kept, past } = oneOffs(list, year);
  const plain = (rs: Resource[]) => rs.filter((r) => !r.starter);
  const card = (r: Resource) => <OneOffCard key={r.id} r={r} year={year} />;
  const review = unitOf(list, year, REVIEW_UNIT);
  const nothing = !plain([...current, ...kept, ...past]).length && !(review && resourcesFor(list, year, REVIEW_UNIT).length);
  return (
    <>
      <h2>Other</h2>
      <p className="library-hint">{yearName(list, year)} · revision, boosters, mock revision and material for one class and one day. Cover lessons are also in Cover, at the top of the page.</p>
      {/* Notices and older links for a starter run still name the one-offs shelf, which now opens here. */}
      {openStarters && <p className="library-hint">Silent starter runs have their own shelf: <button type="button" className="library-link" onClick={openStarters}>Silent starters</button></p>}
      {nothing && <p className="library-hint">Nothing here yet.</p>}
      {plain(current).length > 0 && <ul className="library-rows">{plain(current).map(card)}</ul>}
      {plain(kept).length > 0 && <><h3 className="library-oneoff-head">Kept</h3><ul className="library-rows">{plain(kept).map(card)}</ul></>}
      {plain(past).length > 0 && (
        <details className="library-oneoff-past">
          <summary>Past one-offs ({plain(past).length})</summary>
          <ul className="library-rows">{plain(past).map(card)}</ul>
        </details>
      )}
      {review && resourcesFor(list, year, REVIEW_UNIT).length > 0 && <div className="library-other-review"><UnitDetail list={list} year={year} unit={review} version={version} setVersion={setVersion} /></div>}
    </>
  );
}

/**
 * Silent starters (Tim, 2 Dec 2026): each year's first shelf, shared with all maths staff, laid out like a unit's lessons.
 * Newest runs first, named by their maths; a run not added to for three weeks folds into Older runs.
 */
function StarterShelfDetail({ list, year, open }: { list: Library; year: number; open: (year: number, unit: string) => void }) {
  const { current, older } = starterShelf(list, year);
  const all = [...current, ...older];
  const ready = all.filter((r) => r.status === "ready").length, waiting = all.length - ready;
  const row = (r: Resource) => <StarterRunRow key={r.id} r={r} list={list} open={open} />;
  return (
    <>
      <h2>Silent starters</h2>
      <p className="library-hint">{yearName(list, year)} · {all.length} run{all.length === 1 ? "" : "s"} · newest first{all.length > 0 && ` · ${ready} of ${all.length} ready${waiting ? ` · ${waiting} waiting` : ""}`}</p>
      <p className="library-hint">Present opens each class on its starter for today, and L goes on to the lesson. The numbers open one starter. Print one gives that starter twice on A4; Print all gives every starter, two different ones a sheet (print with Collate off, then cut once).</p>
      {!all.length && <p className="library-hint">No silent starters for {yearName(list, year)} yet. Make a run in the Starter tool and save it to the library.</p>}
      {current.length > 0 && <ul className="library-rows">{current.map(row)}</ul>}
      {older.length > 0 && (
        <details className="library-oneoff-past">
          <summary>Older runs ({older.length})</summary>
          <ul className="library-rows">{older.map(row)}</ul>
        </details>
      )}
    </>
  );
}

/** One starter run, like a lesson row: status and feedback, then Present, a button per starter, the print files and the lessons it draws on. */
function StarterRunRow({ r, list, open }: { r: Resource; list: Library; open: (year: number, unit: string) => void }) {
  const fb = useContext(FeedbackContext);
  const del = useContext(DeleteContext);
  const present = useContext(PresentContext);
  const t: Target = { year: r.year, unit: ONE_OFF_SHELF, version: "Main", lesson: null, booklet: r.id };
  const thread = fb.threads.get(threadKey(r.year, ONE_OFF_SHELF, "Main", null, r.id));
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const mayDelete = del.canDelete || (!!r.owner && !!del.me && r.owner.toLowerCase() === del.me);
  const numbers = starterNumbers(r);
  const pupil = r.files.find((f) => f.role === "pupil" && f.format === "pdf");
  const answers = r.files.filter((f) => f.role === "answers");
  const pills = lessonPills(list, r);
  const name = runName(r);
  async function remove() {
    setBusy(true); setMessage("");
    try { await del.remove(r.id); } catch (e) { setMessage((e as Error).message); setBusy(false); setSure(false); }
  }
  async function print(which: "one" | "all", index = 0) {
    if (!pupil) return;
    setMessage("");
    const tab = window.open("", "_blank"); // Inside the click, before anything loads, so a pop-up blocker lets it through.
    try {
      const { openPrintFile, printAll, printOne } = await import("./starterPrint");
      const stem = pupil.name.replace(/_pupil\.pdf$/, "");
      await openPrintFile(tab, fileHref(pupil), (bytes) => (which === "one" ? printOne(bytes, index) : printAll(bytes)), which === "one" ? `${stem}_starter-${numbers[index]}.pdf` : `${stem}_all.pdf`);
    } catch (e) { tab?.close(); setMessage((e as Error).message); }
  }
  const meta = [starterSpan(r), r.classes?.length && `for ${r.classes.join(", ")}`, r.askedBy && `by ${r.askedBy}`].filter(Boolean).join(" · ");
  const title = <><b>{name}</b> <span className="library-oneoff-meta">{meta}</span></>;
  const openStarter = (page: number) => (e: React.MouseEvent<HTMLAnchorElement>) => { if (e.button || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); present(r.id, undefined, page); };
  const href = (page?: number) => pageHref("library") + `?present=${encodeURIComponent(r.id)}${page ? `&page=${page}` : ""}`;
  const files = (
    <span className="library-files library-starter-files">
      {canPresent(r.files) && <a href={href()} className="library-file is-present" onClick={openStarter(0)}><MonitorPlay size={14} aria-hidden="true" />Present</a>}
      {canPresent(r.files) && <span className="library-starter-numbers" role="group" aria-label={`Open one starter of ${name}`}>
        {[1, 2, 3, 4, 5, 6].map((n) => { const page = numbers.indexOf(n) + 1; return page ? <a key={n} href={href(page)} className="library-starter-number" title={`Open starter ${n}`} aria-label={`Open starter ${n}`} onClick={openStarter(page)}>{n}</a> : <span key={n} className="library-starter-number is-missing" title={`Starter ${n} is not in the library`}>{n}</span>; })}
      </span>}
      {pupil && <details className="library-print-menu">
        <summary className="library-file"><Printer size={13} aria-hidden="true" />Print one</summary>
        <span className="library-print-list">{numbers.map((n, i) => <button key={n} type="button" onClick={(e) => { (e.currentTarget.closest("details") as HTMLDetailsElement).open = false; void print("one", i); }}>Starter {n}<small>twice on A4</small></button>)}</span>
      </details>}
      {pupil && numbers.length > 1 && <button type="button" className="library-file" onClick={() => void print("all")} title="Two different starters a sheet. Print with Collate off, then cut once."><Printer size={13} aria-hidden="true" />Print all {numbers.length}</button>}
      {answers.map((f) => <a key={f.href} href={fileHref(f)} className="library-file is-answers" target="_blank" rel="noreferrer">Answers</a>)}
    </span>
  );
  return (
    <li className={`library-row is-${thread ? "feedback" : r.status} library-starter-run`}>
      {fb.off ? <><div className="library-row-main"><i className={`library-sq is-${r.status}`} aria-hidden="true" /><span className="library-row-text"><span className="library-row-title">{title}</span><span className="library-row-state">{stateNames[r.status]} · {day(r.updated)}</span></span></div>{files}</>
        : <MadeRow t={t} r={r} thread={thread} title={title} files={files} />}
      {pills.length > 0 && <span className="library-lesson-pills" aria-label="Lessons the questions draw on">
        {pills.map((p, i) => p.code && p.year && p.unit
          ? <button key={p.code} type="button" className="library-lesson-pill" title={`${p.code} ${p.title ?? ""}`.trim()} onClick={() => open(p.year!, p.unit!)}><b>{p.code}</b> {p.name}</button>
          : <span key={`${p.code ?? ""}${i}`} className="library-lesson-pill is-untagged" title="No scheme lesson linked yet">{p.code ? <><b>{p.code}</b> {p.name}</> : `${p.name}: no lesson yet`}</span>)}
      </span>}
      {mayDelete && <span className="library-actions">
        {!sure ? <button type="button" className="library-chip" disabled={busy} onClick={() => setSure(true)}><Trash2 size={13} aria-hidden="true" />Delete</button>
          : <><span className="library-hint">Delete it from the library? Its files are kept.</span><button type="button" className="library-chip" disabled={busy} onClick={() => void remove()}>Yes, delete it</button><button type="button" className="library-chip" disabled={busy} onClick={() => setSure(false)}>Keep it</button></>}
      </span>}
      {message && <p className="library-status" role="status">{message}</p>}
    </li>
  );
}

function OneOffCard({ r, year }: { r: Resource; year: number }) {
  const fb = useContext(FeedbackContext);
  const del = useContext(DeleteContext);
  const t: Target = { year, unit: ONE_OFF_SHELF, version: "Main", lesson: null, booklet: r.id };
  const thread = fb.threads.get(threadKey(year, ONE_OFF_SHELF, "Main", null, r.id));
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const mayDelete = del.canDelete || (!!r.owner && !!del.me && r.owner.toLowerCase() === del.me);
  const keepAsked = !!thread?.comments.some((c) => c.text.startsWith(KEEP_TEXT));
  async function remove() {
    setBusy(true); setMessage("");
    try { await del.remove(r.id); } catch (e) { setMessage((e as Error).message); setBusy(false); setSure(false); }
  }
  async function keep() {
    setBusy(true); setMessage("");
    try { await fb.act({ action: "comment", year, unit: ONE_OFF_SHELF, version: "Main", lesson: null, booklet: r.id, text: KEEP_TEXT }); setMessage("Asked for. It is in Feedback to act on, for the nightly run."); }
    catch (e) { setMessage((e as Error).message); }
    finally { setBusy(false); }
  }
  const meta = [r.class && `Class ${r.class}`, r.classes?.length && `For ${r.classes.join(", ")}`, r.used ? `used ${day(r.used)}` : null, r.askedBy && `asked for by ${r.askedBy}`, r.kept ? "kept" : `folds ${day(foldDay(r))}`].filter(Boolean).join(" · ");
  const title = <><b>{r.title}</b> <span className="library-oneoff-meta">{meta}</span></>;
  return (
    <li className={`library-row is-${thread ? "feedback" : r.status}`}>
      {fb.off ? <><div className="library-row-main"><i className={`library-sq is-${r.status}`} aria-hidden="true" /><span className="library-row-text"><span className="library-row-title">{title}</span><span className="library-row-state">{stateNames[r.status]} · {day(r.updated)}</span></span></div><FileLinks files={r.files} /></>
        : <MadeRow t={t} r={r} thread={thread} title={title} />}
      <span className="library-actions">
        {!r.kept && fb.canAct && !fb.off && (keepAsked ? <span className="library-hint">Keep as booklet asked for</span> : <button type="button" className="library-chip" disabled={busy} onClick={() => void keep()}><BookOpen size={13} aria-hidden="true" />Keep as booklet</button>)}
        {mayDelete && (!sure ? <button type="button" className="library-chip" disabled={busy} onClick={() => setSure(true)}><Trash2 size={13} aria-hidden="true" />Delete</button>
          : <><span className="library-hint">Delete it from the library? Its files are kept.</span><button type="button" className="library-chip" disabled={busy} onClick={() => void remove()}>Yes, delete it</button><button type="button" className="library-chip" disabled={busy} onClick={() => setSure(false)}>Keep it</button></>)}
      </span>
      {message && <p className="library-status" role="status">{message}</p>}
    </li>
  );
}
const KEEP_TEXT = "Keep as booklet: rebuild this as a real booklet in its unit, with versions from then on.";

type Target = { year: number; unit: string; version: string; lesson: string | null; booklet?: string | null };
type Ask = null | "waiting" | "checked";

/**
 * The status switch (Tim, 25 Nov): Waiting (clock) · Feedback (speech bubble, a moon when queued) · Checked (tick), the lit part always in the row's
 * colour. Any teacher taps a part to set it (Tim, 8 Dec 2026: anyone may check a lesson; closing comments stays with
 * editors). Feedback lights at once and opens the comment box and sticks once a comment is sent; Waiting is the undo.
 * On narrow screens only the lit part keeps its word.
 */
function StatusSwitch({ status, queued, busy, label, onPick }: { status: "waiting" | "feedback" | "ready"; queued: boolean; busy: boolean; label: string; onPick: (to: "waiting" | "feedback" | "ready") => void }) {
  const parts = [
    { to: "waiting", Icon: Clock, word: "Waiting" },
    { to: "feedback", Icon: queued ? Moon : MessageSquare, word: "Feedback" },
    { to: "ready", Icon: Check, word: "Checked" },
  ] as const;
  return (
    <span className={`library-switch is-${status}`} role="group" aria-label={`Status of ${label}`}>
      {parts.map((p) => (
        <button key={p.to} type="button" className={p.to === status ? "on" : ""} aria-pressed={p.to === status} disabled={busy} onClick={() => onPick(p.to)}>
          <p.Icon size={14} aria-hidden="true" /><span className="word">{p.word}</span>
        </button>
      ))}
    </span>
  );
}

/**
 * Everything a made lesson or unit booklet row does with its status: the switch, the line saying who set
 * it, the confirm before closing comments or cancelling a rebuild, and the comment thread.
 */
function useStatus(t: Target, r: Resource, thread: Thread | undefined) {
  const fb = useContext(FeedbackContext);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [ask, setAsk] = useState<Ask>(null);
  const [open, setOpen] = useState<boolean | null>(null);
  // Tapping Feedback lights it at once while the comment is written; cancelling goes back.
  const [draft, setDraft] = useState(false);
  const status: "waiting" | "feedback" | "ready" = thread || draft ? "feedback" : r.status;
  async function run(...actions: FeedbackAction[]) {
    setBusy(true); setMessage(""); setAsk(null);
    try { let warning = ""; for (const a of actions) warning = (await fb.act(a)) || warning; setMessage(warning); }
    catch (e) { setMessage((e as Error).message); }
    finally { setBusy(false); }
  }
  const base = { year: t.year, unit: t.unit, version: t.version, lesson: t.lesson, booklet: t.booklet ?? null, id: r.id, updated: r.updated };
  const toChecked = (cancelQueued = false) => run({ action: "check", ...base, close: !!thread, cancelQueued });
  // Open comments are closed only by an editor; a colleague says it is fine now in a comment.
  const editorCloses = "This has open comments, so an editor closes them. Add a comment if it is fine now.";
  const toWaiting = () => run(...[thread && { action: "no-change", ...base } as FeedbackAction, r.checked && { action: "uncheck", ...base } as FeedbackAction].filter((a): a is FeedbackAction => !!a));
  function pick(to: "waiting" | "feedback" | "ready") {
    // While unsent feedback is being written, Waiting cancels it and Checked replaces it.
    if (draft && !thread && to !== "feedback") { setDraft(false); setOpen(false); if (to === "waiting") return; }
    if (to === status) { if (to === "feedback") setOpen(true); return; }
    if (to === "feedback") { setDraft(true); setOpen(true); setMessage(""); return; }
    if (thread && !fb.canAct) { setMessage(editorCloses); return; }
    if (to === "ready") { if (thread?.queued) setAsk("checked"); else void toChecked(); return; }
    if (thread) setAsk("waiting");
    else if (r.checked) void toWaiting();
    else setMessage("This booklet was published as ready, so it can't be put back to waiting here. Ask Claude to change it.");
  }
  // The Worker takes any check off when a comment arrives, so the colour says Feedback after the reload.
  const onSent = () => { setMessage(""); setDraft(false); };
  // Closing the box without sending takes back an unsent Feedback.
  const close = () => { setDraft(false); setOpen(false); };
  const [Icon, words] = thread?.queued ? [Moon, `Queued for tonight · ${thread.comments.length} comment${thread.comments.length === 1 ? "" : "s"}`]
    : draft && !thread ? [MessageSquare, "Feedback: say what needs changing, then Send"]
    : thread ? [MessageSquare, `Feedback from ${thread.comments[0]?.who ?? "a colleague"} · ${day(thread.opened)}`]
    : r.checked ? [Check, `Checked by ${r.checked.by} · ${day(r.checked.at || r.checked.updated)}`]
    : r.status === "ready" ? [Check, `Ready · ${day(r.updated)}`] : [Clock, `Waiting for a check · made ${day(r.updated)}`];
  const who = <><Icon size={13} aria-hidden="true" />{words}</>;
  const confirm = ask && (
    <div className="library-confirm" role="group" aria-label="Confirm">
      {ask === "checked" ? <p>This is queued for a rebuild tonight. Mark it Checked and cancel the rebuild?</p> : <p>Close the {thread?.comments.length ?? 0} comment{thread?.comments.length === 1 ? "" : "s"}{thread?.queued ? " and cancel tonight's rebuild" : ""}{r.status === "ready" && !r.checked ? "?" : " and put it back to Waiting?"}</p>}
      <div className="library-actions">
        {ask === "checked" ? <button type="button" className="green-fill" onClick={() => toChecked(true)}>Yes, it's fine</button> : <button type="button" className="primary" onClick={toWaiting}>Yes, close them</button>}
        <button type="button" onClick={() => setAsk(null)}>{ask === "checked" ? "Keep the rebuild" : "Keep the comments"}</button>
      </div>
    </div>
  );
  return { status, busy, message, confirm, who, pick, onSent, close, open: open ?? !!thread, setOpen: (v: boolean) => (v ? setOpen(true) : close()) };
}

function CommentCount({ thread, open, setOpen }: { thread?: Thread; open: boolean; setOpen: (v: boolean) => void }) {
  const n = thread?.comments.length ?? 0;
  return <button type="button" className="library-count" aria-expanded={open} aria-label={`${n} comment${n === 1 ? "" : "s"}`} onClick={() => setOpen(!open)}><MessageSquare size={14} aria-hidden="true" />{n}</button>;
}

type RowPick = { on: boolean; picking: boolean; toggle: () => void };
function LessonLine({ row, year, unit, version, part, onAdapt, adapting, pick }: { row: LessonRow; year: number; unit: string; version: string; part?: { name: string; span: string }; onAdapt?: () => void; adapting?: React.ReactNode; pick?: RowPick }) {
  const r = row.resource;
  const [history, setHistory] = useState(false);
  return (
    <li className={`library-row is-${row.main ? "main" : row.state}${pick?.on ? " is-picked" : ""}`}>
      {part && <p className="library-part-label library-line-head">{part.name}<small>{part.span}</small></p>}
      {row.main ? <MainRow row={row} main={row.main} onAdapt={onAdapt} />
        : r && row.code ? <UnitRow t={{ year, unit, version, lesson: row.code }} r={r} thread={row.thread} title={<><b>{row.code}</b> {row.title}</>} label={row.code} onAdapt={onAdapt} kind="lesson" />
        : <PlainRow row={row} t={{ year, unit, version, lesson: row.code || null }} history={history} setHistory={setHistory} onAdapt={onAdapt} pick={pick} />}
      {adapting}
    </li>
  );
}

const AdaptLink = ({ onAdapt }: { onAdapt?: () => void }) => (onAdapt ? <>{" · "}<button type="button" className="library-link" onClick={onAdapt}><SlidersHorizontal size={13} aria-hidden="true" />Adapt</button></> : null);

/** The Model pill and the lesson details button at the end of a made lesson's state line (Tim, 9 Dec 2026). */
function LessonExtras({ r, label }: { r: Resource; label: string }) {
  const list = useContext(ListContext);
  const fb = useContext(FeedbackContext);
  if (!list || !r.details) return null;
  return <span className="library-extras"><ModelPill r={r} /><DetailsButton list={list} r={r} label={label} editor={fb.canAct} /></span>;
}

/** A lesson a series leaves as it is: Main's booklet, greyed, so the whole unit reads in one list. */
function MainRow({ row, main, onAdapt }: { row: LessonRow; main: Resource; onAdapt?: () => void }) {
  return (
    <>
      <div className="library-row-main">
        <i className={`library-sq is-${main.status}`} aria-hidden="true" />
        <span className="library-row-text">
          <span className="library-row-title"><b>{row.code}</b> {row.title}</span>
          <span className="library-row-state">Same as Main · {stateNames[main.status]}<AdaptLink onAdapt={onAdapt} /></span>
        </span>
      </div>
      <FileLinks files={main.files} present={main.id} />
    </>
  );
}

function MadeRow({ t, r, thread, title, history, setHistory, onAdapt, files }: { t: Target; r: Resource; thread?: Thread; title: React.ReactNode; history?: boolean; setHistory?: (v: boolean) => void; onAdapt?: () => void; files?: React.ReactNode }) {
  const fb = useContext(FeedbackContext);
  const s = useStatus(t, r, thread);
  const label = t.lesson ?? t.booklet ?? r.title;
  // Shown only to those who commented, until the version is checked, commented on again or replaced.
  const found = fb.rebuilt.get(threadKey(t.year, t.unit, t.version, t.lesson, t.booklet));
  const rebuilt = found && !found.checked && !thread && !r.checked && found.updated === r.updated ? found : undefined;
  const [changed, setChanged] = useState(false);
  return (
    <>
      <div className="library-row-main">
        <i className={`library-sq is-${s.status}`} aria-hidden="true" />
        <span className="library-row-text">
          <span className="library-row-title">{title}</span>
          <span className={`library-row-state is-${s.status}`}>{versionTag(r) && <span className="library-vtag">{versionTag(r)}</span>}{s.who}{setHistory && <>{" · "}<button type="button" className="library-link" aria-expanded={history} onClick={() => setHistory(!history)}><History size={13} aria-hidden="true" />{r.history.length ? `${r.history.length} earlier version${r.history.length === 1 ? "" : "s"}` : "History"}</button></>}<AdaptLink onAdapt={onAdapt} />{t.lesson && <LessonExtras r={r} label={t.lesson} />}</span>
        </span>
        <StatusSwitch status={s.status} queued={!!thread?.queued} busy={s.busy} label={label} onPick={s.pick} />
        <CommentCount thread={thread} open={s.open} setOpen={s.setOpen} />
      </div>
      {rebuilt && (
        <div className="library-rebuilt">
          <span className="library-rebuilt-chip"><RotateCcw size={13} aria-hidden="true" />{rebuilt.built ? "Built from your request" : "Rebuilt from your feedback"}</span>
          <span className="library-row-state">{versionTag(r) ? `${versionTag(r)} is ready` : `${day(rebuilt.updated)} · ready for you to look at`}</span>
          <button type="button" className="library-link is-teal" aria-expanded={changed} onClick={() => setChanged(!changed)}>What changed</button>
          {changed && (
            <div className="library-rebuilt-changed">
              {rebuilt.note && <p>{rebuilt.note}</p>}
              {rebuilt.mine.length > 0 && <span className="library-who">Your comment{rebuilt.mine.length === 1 ? "" : "s"}, {day(rebuilt.mine[0].when)}</span>}
              {rebuilt.mine.map((c, i) => <q key={i}>{c.text}</q>)}
              <p className="library-hint">Tap Checked if it is right now, or Feedback to ask for more. The earlier version is in History.</p>
            </div>
          )}
        </div>
      )}
      {files ?? <FileLinks files={r.files} resource={r} present={r.id} />}
      {history && <HistoryList resource={r} year={t.year} unit={t.unit} version={t.version} />}
      {s.confirm}
      {s.message && <p className="library-status" role="status">{s.message}</p>}
      {s.open && <ThreadView target={t} thread={thread} onSent={s.onSent} onClose={s.close} />}
    </>
  );
}

/**
 * A small box that opens under its button and shuts on Escape, a tap elsewhere or a second tap (Tim, 14 Dec 2026: the
 * state square and the version chip on each unit row).
 */
function useLittleBox() {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    const away = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("keydown", key, true);
    document.addEventListener("pointerdown", away);
    return () => { window.removeEventListener("keydown", key, true); document.removeEventListener("pointerdown", away); };
  }, [open]);
  return { open, setOpen, wrap };
}

/** Present opened with no copy named (a shared link, the Noticeboard) opens the copy this teacher chose, if older. */
const pinnedAt = (list: Library, id: string, pins: LibraryPins) => { const r = list.resources.find((x) => x.id === id); const c = r && pinnedCopy(r, pins); return c && !c.current ? c.at : undefined; };
const copyName = (c: BookletCopy) => versionTag(c) || day(c.updated);

/**
 * The version chip (Tim, 14 Dec 2026): the copy this teacher uses, "Your v1" once they have chosen one. Its box lists
 * every copy with its files; "Use this one" keeps the row, its PDFs and Present on that copy until they choose
 * another or "Always use the newest". Editors can also make an earlier copy current again for everyone.
 */
function VersionChip({ r, t, label }: { r: Resource; t: Target; label: string }) {
  const { pins, pin } = useContext(PinContext);
  const fb = useContext(FeedbackContext);
  const box = useLittleBox();
  const [message, setMessage] = useState("");
  const copies = copiesOf(r);
  const mine = pinnedCopy(r, pins);
  const shown = mine ?? copies[0];
  async function restore(updated: string) {
    setMessage("Asking for it back…");
    try { await fb.act({ action: "restore", year: t.year, unit: t.unit, version: t.version, lesson: r.lesson, updated }); setMessage("Queued for tonight's run: it comes back as the newest version, waiting for a check."); }
    catch (e) { setMessage((e as Error).message); }
  }
  return (
    <span ref={box.wrap} className="library-ver">
      <button type="button" className={`library-ver-chip${mine ? " is-mine" : ""}`} aria-expanded={box.open} aria-label={`Versions of ${label}: ${mine ? `you use ${copyName(mine)}` : `newest, ${copyName(shown)}`}`} onClick={() => box.setOpen(!box.open)}>
        {mine ? `Your ${copyName(mine)}` : copyName(shown)}<span aria-hidden="true"> ▾</span>
      </button>
      {box.open && (
        <div className="library-ver-box" role="group" aria-label={`Versions of ${label}`}>
          {copies.map((c, i) => {
            const using = mine ? c.at === mine.at : false;
            return (
              <div key={c.at} className={`library-ver-row${using ? " is-using" : ""}`}>
                <span className="library-ver-name"><b className="library-vnum">{copyName(c)}</b>{versionTag(c) && <span>{day(c.updated)}</span>}{i === 0 && <span className="library-current">Newest</span>}{c.note && <small>{c.note}</small>}</span>
                <FileLinks files={c.files} present={r.id} at={c.current ? undefined : c.at} noEdit />
                {using ? <span className="library-ver-using"><Check size={13} aria-hidden="true" />You use this one</span>
                  : <button type="button" className="library-chip is-blue" onClick={() => { pin(r.id, c.at); box.setOpen(false); }}>Use this one</button>}
                {fb.canAct && !c.current && r.lesson && <button type="button" className="library-chip" onClick={() => void restore(c.updated)}>Make current again</button>}
              </div>
            );
          })}
          {pins[r.id] ? <button type="button" className="library-link" onClick={() => { pin(r.id, undefined); box.setOpen(false); }}>Always use the newest</button> : <span className="library-hint">You see the newest copy.</span>}
          <p className="library-hint">Printed one? Choose it with Use this one: the library keeps opening that copy, on every computer, even when a newer one comes. Newer copies stay here.</p>
          {message && <p className="library-status" role="status">{message}</p>}
        </div>
      )}
    </span>
  );
}

/**
 * A made lesson or unit booklet on the unit page (Tim, 14 Dec 2026, design G1): one line with the state square, code
 * and title, the version chip, Present, Pupil PDF, Answers PDF and a violet Feedback button. The square opens the
 * status switch; the title opens a strip with what it has, the check, Edit and Adapt.
 */
function UnitRow({ t, r, thread, title, label, onAdapt, kind }: { t: Target; r: Resource; thread?: Thread; title: React.ReactNode; label: string; onAdapt?: () => void; kind: "lesson" | "booklet" }) {
  const fb = useContext(FeedbackContext);
  const list = useContext(ListContext);
  const { pins } = useContext(PinContext);
  const s = useStatus(t, r, thread);
  const [strip, setStrip] = useState(false);
  const square = useLittleBox();
  const found = fb.rebuilt.get(threadKey(t.year, t.unit, t.version, t.lesson, t.booklet));
  const rebuilt = found && !found.checked && !thread && !r.checked && found.updated === r.updated ? found : undefined;
  const [changed, setChanged] = useState(false);
  const mine = pinnedCopy(r, pins);
  const older = !!mine && !mine.current;
  const edit = editHref(r);
  const n = thread?.comments.length ?? 0;
  const facts = list && r.details ? cardFacts(list, r, fb.canAct) : null;
  const feedback = () => (thread ? s.setOpen(!s.open) : s.open ? s.close() : s.pick("feedback"));
  return (
    <>
      <div className="library-urow">
        <span ref={square.wrap} className="library-ustate">
          {fb.off ? <i className={`library-sq is-${r.status}`} title={stateNames[r.status]} aria-hidden="true" /> : <button type="button" className={`library-sq-button is-${s.status}`} aria-expanded={square.open} aria-label={`${stateNames[s.status]}: change the status of ${label}`} title={stateNames[s.status]} onClick={() => square.setOpen(!square.open)}>
            <i className={`library-sq is-${s.status}`} aria-hidden="true" />
          </button>}
          {square.open && !fb.off && (
            <div className="library-ustate-box">
              <StatusSwitch status={s.status} queued={!!thread?.queued} busy={s.busy} label={label} onPick={(to) => { s.pick(to); square.setOpen(false); }} />
              <span className={`library-row-state is-${s.status}`}>{s.who}</span>
              {older && <span className="library-hint">This is the check on the newest copy ({copyName(copiesOf(r)[0])}), not on {copyName(mine!)}, the one you use.</span>}
            </div>
          )}
        </span>
        <button type="button" className="library-uname" aria-expanded={strip} aria-label={`${label}: details`} onClick={() => setStrip(!strip)}>
          <span className="library-uname-text">{title}</span>
          <ModelPill r={r} />
          <span className="library-umore" aria-hidden="true">{strip ? "▴ less" : "▾ details"}</span>
        </button>
        <span className="library-utools">
          <VersionChip r={r} t={t} label={label} />
          <FileLinks files={mine?.files ?? r.files} present={r.id} at={mine && !mine.current ? mine.at : undefined} noEdit />
          {!fb.off && <button type="button" className="library-fb-button" aria-expanded={s.open} aria-label={`Feedback on ${label}${n ? `: ${n} comment${n === 1 ? "" : "s"}` : ""}`} onClick={feedback}><MessageSquare size={14} aria-hidden="true" />Feedback{n > 0 && <b>{n}</b>}</button>}
        </span>
      </div>
      {strip && (
        <div className="library-strip" role="group" aria-label={`${label} details`}>
          <div className="library-strip-part"><b>State</b><span className={`library-row-state is-${s.status}`}>{s.who}</span></div>
          {older && <p className="library-hint library-strip-note">You use {copyName(mine!)}. The state, check and feedback here are for the newest copy, {copyName(copiesOf(r)[0])}.</p>}
          {!fb.off && <div className="library-strip-part"><b>Check</b><StatusSwitch status={s.status} queued={!!thread?.queued} busy={s.busy} label={label} onPick={s.pick} /></div>}
          {(edit || onAdapt) && <div className="library-strip-part"><b>Change</b>
            {edit && <a href={edit} className="library-file is-edit" aria-label={`Edit ${r.title} in the Booklet builder`}><PencilLine size={13} aria-hidden="true" /> Edit</a>}
            {onAdapt && <button type="button" className="library-chip is-blue" onClick={onAdapt}><SlidersHorizontal size={13} aria-hidden="true" />Adapt</button>}
          </div>}
          {facts && <div className="library-strip-facts"><b>{kind === "lesson" ? "This lesson" : "This booklet"}</b><FactRows facts={facts.facts} />{facts.build.length > 0 && <><b>Build (editors only)</b><FactRows facts={facts.build} /></>}</div>}
        </div>
      )}
      {rebuilt && (
        <div className="library-rebuilt">
          <span className="library-rebuilt-chip"><RotateCcw size={13} aria-hidden="true" />{rebuilt.built ? "Built from your request" : "Rebuilt from your feedback"}</span>
          <span className="library-row-state">{versionTag(r) ? `${versionTag(r)} is ready` : `${day(rebuilt.updated)} · ready for you to look at`}</span>
          <button type="button" className="library-link is-teal" aria-expanded={changed} onClick={() => setChanged(!changed)}>What changed</button>
          {changed && (
            <div className="library-rebuilt-changed">
              {rebuilt.note && <p>{rebuilt.note}</p>}
              {rebuilt.mine.length > 0 && <span className="library-who">Your comment{rebuilt.mine.length === 1 ? "" : "s"}, {day(rebuilt.mine[0].when)}</span>}
              {rebuilt.mine.map((c, i) => <q key={i}>{c.text}</q>)}
              <p className="library-hint">Tap the square and Checked if it is right now, or Feedback to ask for more. The earlier version is under the version button.</p>
            </div>
          )}
        </div>
      )}
      {s.confirm}
      {s.message && <p className="library-status" role="status">{s.message}</p>}
      {s.open && <ThreadView target={t} thread={thread} onSent={s.onSent} onClose={s.close} />}
    </>
  );
}

/** A lesson not made yet (anyone can ask for it), or a row when feedback is off. */
function PlainRow({ row, t, history, setHistory, onAdapt, pick }: { row: LessonRow; t: Target; history: boolean; setHistory: (v: boolean) => void; onAdapt?: () => void; pick?: RowPick }) {
  const fb = useContext(FeedbackContext);
  const r = row.resource;
  const [open, setOpen] = useState<boolean | null>(null);
  const canAsk = !r && !!row.code && !fb.off;
  const asked = row.thread;
  // A requested lesson's thread opens on demand; an older "Ask for this" thread opens by itself, as before.
  const shown = canAsk && (open ?? (!!asked && !asked.newLesson));
  return (
    <>
      <div className={`library-row-main${pick?.picking ? " has-tick" : ""}`}>
        {pick?.picking && <input type="checkbox" className="library-tick" checked={pick.on} onChange={pick.toggle} aria-label={`Request ${row.code}`} />}
        <i className={`library-sq is-${row.state}`} aria-hidden="true" />
        <span className="library-row-text">
          <span className="library-row-title">{row.code && <b>{row.code}</b>} {row.title}</span>
          {r && <span className="library-row-state">{versionTag(r) && <span className="library-vtag">{versionTag(r)}</span>}{stateNames[r.status]} · {day(r.updated)} <button type="button" className="library-link" aria-expanded={history} onClick={() => setHistory(!history)}><History size={13} aria-hidden="true" />{r.history.length ? `${r.history.length} earlier version${r.history.length === 1 ? "" : "s"}` : "History"}</button><AdaptLink onAdapt={onAdapt} /><LessonExtras r={r} label={row.code || r.title} /></span>}
          {!r && asked?.newLesson && <span className="library-row-state is-requested">{asked.queued && <span className="library-request-chip"><Moon size={13} aria-hidden="true" />New build tonight</span>}{requestWords(asked, day)} · {asked.queued ? "in tonight's build queue" : "waiting to be queued"}</span>}
          {!r && asked && !asked.newLesson && <span className="library-row-state"><Hand size={13} aria-hidden="true" />Asked for by {asked.comments[0]?.who ?? "a colleague"}</span>}
          {!r && !asked && pick && !pick.picking && <span className="library-row-state">Not made yet</span>}
        </span>
        {canAsk && pick && !pick.picking && <button type="button" className="library-chip is-blue" onClick={pick.toggle}><Plus size={14} aria-hidden="true" />Request</button>}
        {canAsk && asked && <CommentCount thread={asked} open={!!shown} setOpen={setOpen} />}
      </div>
      {r && <FileLinks files={r.files} resource={r} present={r.id} />}
      {r && history && <HistoryList resource={r} year={t.year} unit={t.unit} version={t.version} />}
      {shown && <ThreadView target={t} thread={row.thread} ask />}
    </>
  );
}

/** A unit booklet: its own cover, contents, topic pages and assembly, checked and commented on apart from its lessons. */
function BookletLine({ booklet, year, unit, version, heading, span }: { booklet: Resource; year: number; unit: string; version: string; heading: string; span: string }) {
  const fb = useContext(FeedbackContext);
  const name = bookletName(booklet);
  const thread = fb.threads.get(threadKey(year, unit, version, null, name));
  return (
    <li className={`library-row is-booklet is-${thread ? "feedback" : booklet.status}`}>
      <UnitRow t={{ year, unit, version, lesson: null, booklet: name }} r={booklet} thread={thread} title={<><BookOpen size={15} aria-hidden="true" /> <b>{heading}</b> <span className="library-booklet-span">{span}</span></>} label={`Whole booklet ${heading}`} kind="booklet" />
    </li>
  );
}

function HistoryList({ resource: r, year, unit, version }: { resource: Resource; year: number; unit: string; version: string }) {
  const fb = useContext(FeedbackContext);
  const [message, setMessage] = useState("");
  async function restore(updated: string) {
    setMessage("Asking for it back…");
    try { await fb.act({ action: "restore", year, unit, version, lesson: r.lesson, updated }); setMessage("Queued for tonight's run: it comes back as the newest version, waiting for a check."); }
    catch (e) { setMessage((e as Error).message); }
  }
  return (
    <div className="library-history">
      <div className="library-history-row"><span>{versionTag(r) && <b className="library-vnum">{versionTag(r)}</b>}<b>{day(r.updated)}</b> <span className="library-current">Current</span>{r.note && <small>{r.note}</small>}</span></div>
      {r.history.map((old) => (
        <div key={old.updated + (old.files[0]?.href ?? "")} className="library-history-row">
          <span>{versionTag(old) && <b className="library-vnum">{versionTag(old)}</b>}<b>{day(old.updated)}</b>{old.note && <small>{old.note}</small>}</span>
          <FileLinks files={old.files} present={r.id} at={buildAt(old.updated, old.files)} />
          {fb.canAct && r.lesson && <button type="button" className="library-chip" onClick={() => restore(old.updated)}>Make current again</button>}
        </div>
      ))}
      <p className="library-hint">{r.history.length ? "Every replaced version stays here, so a change can always be undone." : "No earlier versions. When this booklet is replaced, the old one stays here."}</p>
      {message && <p className="library-status" role="status">{message}</p>}
    </div>
  );
}

function ThreadView({ target, thread, onSent, onClose, ask = false }: { target: Target; thread?: Thread; onSent?: () => void; onClose?: () => void; ask?: boolean }) {
  const fb = useContext(FeedbackContext);
  const { year, unit, version, lesson } = target;
  const booklet = target.booklet ?? null;
  const [text, setText] = useState("");
  // Whole-booklet comments may name the pages they are about (Tim, 1 Dec 2026); sent as a first line.
  const [pages, setPages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  // A deleted comment hides at once and is only sent after a few seconds, so Undo is instant.
  const [gone, setGone] = useState<number[]>([]);
  const timers = useRef(new Map<number, number>());
  // Closing the comments (or leaving the unit) sends any pending delete at once rather than dropping it.
  const pending = useRef(new Map<number, () => void>());
  useEffect(() => () => { for (const [id, t] of timers.current) { window.clearTimeout(t); pending.current.get(id)?.(); } }, []);
  async function run(action: FeedbackAction["action"], done: string) {
    setBusy(true); setMessage("");
    try { await fb.act({ action, year, unit, version, lesson, booklet, text: action === "comment" ? withPages(pages, text) : undefined }); if (action === "comment") { setText(""); setPages([]); onSent?.(); } setMessage(done); }
    catch (e) { setMessage((e as Error).message); }
    finally { setBusy(false); }
  }
  function remove(id: number) {
    setGone((g) => [...g, id]);
    const send = () => {
      timers.current.delete(id); pending.current.delete(id);
      fb.act({ action: "delete", year, unit, version, lesson, booklet, comment: id }).then(() => setGone((g) => g.filter((x) => x !== id)), (e: Error) => { setGone((g) => g.filter((x) => x !== id)); setMessage(e.message); });
    };
    pending.current.set(id, send);
    timers.current.set(id, window.setTimeout(send, 5000));
  }
  function undo(id: number) { window.clearTimeout(timers.current.get(id)); timers.current.delete(id); pending.current.delete(id); setGone((g) => g.filter((x) => x !== id)); }
  const forUnit = lesson === null && !booklet;
  const name = forUnit ? "this unit" : booklet ? `the whole booklet${booklet === "Unit booklet" ? "" : ` ${booklet}`}` : lesson;
  return (
    <div className={`library-thread${forUnit ? " is-unit" : ""}`} role="group" aria-label={forUnit ? "Feedback on this unit" : booklet ? `Feedback on ${name}` : `Feedback on ${lesson}`}>
      {forUnit && <p className="library-thread-label">Unit structure: objectives, lesson order, combining or splitting lessons, where the unit sits</p>}
      {booklet && <p className="library-thread-label">The whole booklet: cover, contents, topic introduction, Know it, Do it, and how the lessons fit together. Comments about one lesson's pages go on that lesson's row.</p>}
      {thread?.comments.length ? thread.comments.map((c, i) => c.id !== undefined && gone.includes(c.id)
        ? <div key={c.id} className="library-comment is-gone"><span className="library-who">Comment deleted · <button type="button" className="library-link" onClick={() => undo(c.id!)}>Undo</button></span></div>
        : <div key={c.id ?? i} className="library-comment"><span className="library-who"><b>{c.who}</b> · {day(c.when)}{c.mine && c.id !== undefined && <button type="button" className="library-link library-delete" onClick={() => remove(c.id!)} aria-label={`Delete your comment from ${day(c.when)}`}><Trash2 size={12} aria-hidden="true" />Delete</button>}</span><p>{c.text}</p></div>
      ) : <p className="library-hint">{ask ? "Ask for this lesson to be made: say which class needs it, and by when." : `No comments on ${name} yet. Anyone signed in can read them.`}</p>}
      {booklet && <div className="library-pages" role="group" aria-label="Which pages is this about? (optional)">
        {BOOKLET_PAGES.map((p) => <button key={p} type="button" className={`library-chip${pages.includes(p) ? " is-on" : ""}`} aria-pressed={pages.includes(p)} onClick={() => setPages((old) => old.includes(p) ? old.filter((x) => x !== p) : BOOKLET_PAGES.filter((x) => x === p || old.includes(x)))}>{p}</button>)}
      </div>}
      <label className="library-say">
        <span className="sr-only">Add a comment</span>
        <textarea rows={2} value={text} maxLength={2000 - withPages(pages, "").length} autoFocus={!thread} placeholder={forUnit ? "Suggest a change to how this unit is put together…" : booklet ? "What should change on these pages?" : ask ? "Which class needs it, and by when?" : "Add a comment: what to change, and where (page, question)…"} onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="library-actions">
        <button type="button" className="primary" disabled={busy || !text.trim()} onClick={() => run("comment", ask && !thread ? "Asked. It shows in Feedback to act on." : "Comment added.")}>Send</button>
        {onClose && <button type="button" disabled={busy} onClick={onClose}>{thread ? "Close" : "Cancel"}</button>}
        {fb.canAct && thread && !forUnit && !thread.queued && !(ask && !thread.newLesson) && <button type="button" className="violet-fill" disabled={busy} onClick={() => run("queue", "Queued for tonight's run.")}><Moon size={14} aria-hidden="true" />Add to queue</button>}
        {fb.canAct && thread && !forUnit && thread.queued && <button type="button" disabled={busy} onClick={() => run("unqueue", "Taken out of the queue.")}>Take out of the queue</button>}
        {fb.canAct && thread && ask && <button type="button" disabled={busy} onClick={() => run("no-change", "Closed.")}>Close the request</button>}
        {!fb.canAct && thread?.newLesson && !!thread.requests?.length && thread.requests.every((r) => r.mine) && thread.comments.every((c) => c.mine) && <button type="button" disabled={busy} onClick={() => run("no-change", "Your request is cancelled.")}>Cancel my request</button>}
        {fb.canAct && thread && forUnit && !thread.agreed && <button type="button" disabled={busy} onClick={() => run("agree", "Agreed. Plan the change in a thread with Claude.")}>Agree: plan the change</button>}
        {fb.canAct && thread && forUnit && <button type="button" disabled={busy} onClick={() => run("keep", "Closed: the unit stays as it is.")}>Keep as it is</button>}
      </div>
      {thread?.queued && thread.newLesson && <p className="library-toast">In tonight's build queue. At 10 PM Claude asks Tim whether to run it; if he says yes, this lesson is built new from the scheme objective and comes back here amber, waiting for a check.</p>}
      {thread?.queued && !thread.newLesson && <p className="library-toast">Queued for tonight's run. At 10 PM Claude asks Tim whether to run it; if he says yes, it is rebuilt from these comments, comes back here amber, waiting for a check, and the comments are closed.</p>}
      {forUnit && <p className="library-hint">{thread?.agreed ? "Agreed: waiting to be planned. " : ""}Unit comments never go in the nightly queue: they wait for a decision.</p>}
      {message && <p className="library-status" role="status">{message}</p>}
    </div>
  );
}

function Results({ list, found, query, open }: { list: Library; found: Resource[]; query: string; open: (year: number, unit: string, version?: string) => void }) {
  if (!found.length) return <p className="library-message" role="status">Nothing matches “{query}”. Try a unit code such as A7, or one word from the title.</p>;
  return (
    <section className="library-results" aria-label="Search results">
      <p className="library-hint" role="status">{found.length} {found.length === 1 ? "booklet" : "booklets"} found</p>
      <ul className="library-rows">
        {found.map((r) => (
          <li key={r.id} className={`library-row is-${r.status}`}>
            <p className="library-row-title">
              <button type="button" className="library-link" onClick={() => open(r.year, r.starter ? STARTER_SHELF : shelfFor(r.unit)!, r.version)}>{yearName(list, r.year)} · {r.starter ? "Silent starters" : isSchemeUnit(r.unit) ? `${r.unit} ${unitOf(list, r.year, r.unit)?.title ?? ""}` : "Other"}</button>
              {r.lesson && <b> {r.lesson}</b>} {r.starter ? runName(r) : r.title}
            </p>
            <span className="library-row-state">{r.starter ? "Silent starter run" : typeNames[r.type]}{r.version !== "Main" ? ` · ${r.version}` : ""} · {r.status === "ready" ? "Ready" : "Waiting for check"} · {day(r.updated)}</span>
            <FileLinks files={r.files} resource={r} present={r.id} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function LibraryMap({ list, open }: { list: Library; open: (year: number, unit: string, version?: string) => void }) {
  const fb = useContext(FeedbackContext);
  return (
    <section className="library-map" aria-label="Scheme map">
      <p className="library-hint">Every unit's lessons as squares, one row per version, in teaching order.</p>
      {list.years.map((y) => (
        <div key={y.year} className="library-map-year">
          <h2>{yearName(list, y.year)}{y.pupils && <small className="library-year-pupils">{qualificationOf(y)} · {y.pupils}</small>}</h2>
          <div className="library-map-units">
            {y.sections.map((section) => (
              <div key={section.name} className="library-map-section">
                <h3>{section.name.replace(/ term$/, "")}{section.estimate && <em> (estimate)</em>}</h3>
                <div className="library-map-cells">
                  {section.units.map((u) => {
                    const versions = versionsOf(list, y.year, u.code);
                    const main = lessonPlan(list, y.year, u.code, "Main", fb.threads);
                    const empty = !resourcesFor(list, y.year, u.code).length;
                    return (
                      <button key={u.code} type="button" className={`library-map-cell${empty ? " is-empty" : ""}`} title={u.title} aria-label={`${isSchemeUnit(u.code) ? `${u.code} ${u.title}` : u.title}: ${summary(main).toLowerCase()}`} onClick={() => open(y.year, u.code)}>
                        <b>{unitLabel(u)}</b>
                        {versions.map((v) => {
                          const rows = v === "Main" ? main : lessonPlan(list, y.year, u.code, v, fb.threads);
                          return <span key={v} className="library-map-version">{versions.length > 1 && <small>{shortVersion(v)}</small>}<Squares rows={rows} starts={partStarts(u, rows)} /></span>;
                        })}
                        {countState(main, "feedback") > 0 && <span className="library-fb">{countState(main, "feedback")} feedback</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
