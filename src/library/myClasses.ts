/**
 * My classes (Tim, 15 Dec 2026): a strip at the top of the Resource library with one card per class from Settings ›
 * My classes, saying where each class is up to: today's silent starter and the booklet lesson Present last showed it,
 * with the side it stopped at and the next lesson in the unit. Everything comes from the places Present already saves
 * for each teacher and class (this browser's copy and the site's), so it is private to the teacher who taught it.
 */
import { canPresent, keyResource, starterPage } from "./present/presentModel";
import { loadClass, loadClassSite, localBuilds, newerRecord, siteBuilds, type Stopped } from "./present/presentStore";
import { starterNumbers, starterShelf, unitBooklets, unitOf, type Library, type LibraryFile, type Resource } from "./model";
import { pinnedCopy } from "./pins";
import type { LibraryPins } from "../site/siteSettings";
import { classYearGroup } from "../settings/classes";

/** A build a class has anything saved for, with when, as Present lists them. */
export type SavedBuild = { build: string; updated: string };

export type StarterPlace = {
  run: Resource;
  /** The page Present opens on today, its starter number, the run's last starter number and its page count. */
  page: number; number: number; of: number; pages: number;
  /** Every starter used, the last on an earlier day: the run is finished. */
  done: boolean;
};
export type LessonPlace = {
  resource: Resource;
  /** The build stamp the class used, for Present's address when it is not the current copy. */
  at: string;
  side?: number;
  /** The booklet's side count, saved by Present since 15 Dec 2026; older places do not know it. */
  of?: number;
  /** Present reached the last side. */
  finished: boolean;
  /** The lesson's code ("A7.04"; in a unit booklet the lesson it stopped in, "NP14.03") and its plan title. */
  code?: string; title?: string;
  /** In a unit booklet: the next lesson in the same booklet and the side it starts on, for Next. */
  nextInBook?: { code: string; side: number };
};
export type ClassPlace = {
  cls: string;
  /** The newest time Present saved anything for the class. */
  last?: string;
  starter?: StarterPlace;
  /** The newest run on the class's year shelf, offered when the class has no run or has finished its run. */
  newRun?: Resource;
  lesson?: LessonPlace;
  /** The next lesson in the unit that has a booklet to present. */
  next?: Resource;
};

const atOf = (key: string) => key.slice(key.indexOf("@") + 1);
const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Each build once, with its newest date, newest first. */
export function mergeBuilds(...lists: SavedBuild[][]) {
  const best = new Map<string, string>();
  for (const b of lists.flat()) if (!best.has(b.build) || b.updated > best.get(b.build)!) best.set(b.build, b.updated);
  return [...best].map(([build, updated]) => ({ build, updated })).sort((a, b) => b.updated.localeCompare(a.updated));
}

/** The class's newest starter run build and newest booklet build that are still in the library. */
export function newestBuilds(list: Library, builds: SavedBuild[]) {
  let starter: SavedBuild | undefined, lesson: SavedBuild | undefined;
  for (const b of mergeBuilds(builds)) {
    const r = keyResource(list, b.build);
    if (!r) continue;
    if (r.starter) starter ??= b; else lesson ??= b;
    if (starter && lesson) break;
  }
  return { starter, lesson };
}

/** The next lesson after this one in its unit's plan, in the same version (or Main), that has a booklet to present. */
export function nextLesson(list: Library, r: Resource) {
  if (!r.lesson || r.type === "unit-booklet" || r.type === "one-off") return undefined;
  const plan = unitOf(list, r.year, r.unit)?.lessons ?? [];
  const at = plan.findIndex((l) => l.code === r.lesson);
  if (at < 0) return undefined;
  const made = (code: string, version: string) => list.resources.find((x) => x.year === r.year && x.unit === r.unit && x.lesson === code && x.version === version && x.type !== "unit-booklet" && !x.starter && canPresent(x.files));
  for (const l of plan.slice(at + 1)) {
    const found = made(l.code, r.version) ?? made(l.code, "Main");
    if (found) return found;
  }
  return undefined;
}

/** Where one class is up to, from its saved builds and the place saved on its newest starter and booklet builds. */
export function classPlace(list: Library, cls: string, builds: SavedBuild[], stops: { starter?: Stopped; lesson?: Stopped }, today = new Date()): ClassPlace {
  const all = mergeBuilds(builds);
  const { starter, lesson } = newestBuilds(list, all);
  const place: ClassPlace = { cls, last: all[0]?.updated };
  if (starter) {
    const run = keyResource(list, starter.build)!;
    // The board copy's page count as Present saved it; the run's starter list for places saved before then.
    const numbers = starterNumbers(run), stop = stops.starter, pages = stop?.of && stop.of > 0 ? stop.of : numbers.length;
    const page = starterPage(stop, pages, today);
    const done = !!stop && stop.side >= pages && localDay(new Date(stop.at)) < localDay(today);
    place.starter = { run, page, number: numbers[page - 1] ?? page, of: numbers[pages - 1] ?? Math.max(...numbers), pages, done };
  }
  if (!place.starter || place.starter.done) {
    const year = classYearGroup(cls);
    const shelf = year === undefined ? [] : starterShelf(list, year, today).current;
    place.newRun = shelf.find((r) => r.id !== place.starter?.run.id && (!r.classes?.length || r.classes.includes(cls)) && canPresent(r.files));
  }
  if (lesson) {
    const resource = keyResource(list, lesson.build)!;
    const stop = stops.lesson, of = stop?.of;
    place.lesson = { resource, at: atOf(lesson.build), side: stop?.side, of, finished: !!stop && !!of && stop.side >= of };
    if (resource.type === "unit-booklet") {
      const code = sectionCode(list, resource, stop?.lesson), next = sectionCode(list, resource, stop?.nextLesson);
      Object.assign(place.lesson, { code, title: code && planTitle(list, resource, code) });
      if (next && stop?.nextFrom) place.lesson.nextInBook = { code: next, side: stop.nextFrom };
    } else if (resource.lesson) Object.assign(place.lesson, { code: resource.lesson, title: planTitle(list, resource, resource.lesson) });
    place.next = nextLesson(list, resource);
  }
  return place;
}

const planTitle = (list: Library, r: Resource, code: string) => unitOf(list, r.year, r.unit)?.lessons?.find((l) => l.code === code)?.title;

/**
 * The plan lesson a unit booklet's section is: Present saves "L3" from the "Lesson 3" badge, which is the unit's lesson
 * numbered 3 (NP14.03; NP14.00 is Lesson 0). With no such lesson in the plan it is "Lesson 3".
 */
export function sectionCode(list: Library, r: Resource, label: string | undefined) {
  const n = label && /^L(\d{1,2})$/.exec(label)?.[1];
  if (!n) return undefined;
  const plan = unitOf(list, r.year, r.unit)?.lessons ?? [];
  return plan.find((l) => Number(l.code.split(".").pop()) === Number(n))?.code ?? `Lesson ${Number(n)}`;
}

/** A booklet's PDFs: the teacher's pinned copy where they chose one (Your version), else the current one. */
export function bookletPdfs(r: Resource, pins: LibraryPins): { pupil?: LibraryFile; answers?: LibraryFile } {
  const files = pinnedCopy(r, pins)?.files ?? r.files;
  return { pupil: files.find((f) => f.role === "pupil" && f.format === "pdf"), answers: files.find((f) => f.role === "answers" && f.format === "pdf") };
}

/** The lesson's own booklet (same version, else Main), for a place in a unit booklet. */
export function lessonBooklet(list: Library, r: Resource, code: string | undefined) {
  if (!code) return undefined;
  const find = (version: string) => list.resources.find((x) => x.year === r.year && x.unit === r.unit && x.lesson === code && x.version === version && x.type !== "unit-booklet" && !x.starter);
  return find(r.version) ?? find("Main");
}

/** The unit booklet that holds a lesson (the version's, else Main's): the part whose lessons run over it, or the unit's only booklet. */
export function wholeBooklet(list: Library, r: Resource, code: string | undefined) {
  const own = unitBooklets(list, r.year, r.unit, r.version), books = own.length ? own : unitBooklets(list, r.year, r.unit, "Main");
  const unit = unitOf(list, r.year, r.unit), plan = unit?.lessons?.map((l) => l.code) ?? [];
  if (!unit?.parts?.length) return books.length === 1 ? books[0] : books.find((b) => !b.part);
  const at = code ? plan.indexOf(code) : -1;
  if (at < 0) return undefined;
  const part = unit.parts.find((p) => plan.indexOf(p.from) <= at && at <= plan.indexOf(p.to));
  return part ? books.find((b) => b.part === part.name) : undefined;
}

/** The newer of this browser's and the site's copy of the place saved on one build. */
async function stoppedOn(cls: string, build: string | undefined, fetcher: typeof fetch) {
  if (!build) return undefined;
  return newerRecord(loadClass(cls, build), (await loadClassSite(cls, build, fetcher)) ?? undefined)?.stopped;
}

/** Where each class is up to: one list call and at most two record reads a class on the site. */
export async function loadClassPlaces(list: Library, classes: string[], fetcher: typeof fetch = fetch, today = new Date()) {
  return Promise.all(classes.map(async (cls) => {
    const builds = mergeBuilds(localBuilds(cls), (await siteBuilds(cls, fetcher)) ?? []);
    const { starter, lesson } = newestBuilds(list, builds);
    const [s, l] = await Promise.all([stoppedOn(cls, starter?.build, fetcher), stoppedOn(cls, lesson?.build, fetcher)]);
    return classPlace(list, cls, builds, { starter: s, lesson: l }, today);
  }));
}

/** "Today", "Yesterday", or "Thu 11 Dec", for when the class last had a lesson in Present. */
export function lastTaught(iso: string | undefined, today = new Date()) {
  if (!iso) return "Not in Present yet";
  const d = new Date(iso), yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  if (localDay(d) === localDay(today)) return "Taught today";
  if (localDay(d) === localDay(yesterday)) return "Taught yesterday";
  return `Taught ${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}`;
}

/** "A7.04", or a unit booklet's part ("NP14a"), or the booklet's title. */
export const lessonName = (r: Resource) => r.lesson ?? (r.type === "unit-booklet" ? r.part ?? `${r.unit} unit booklet` : r.title);

/** Where the class stopped: "side 6 of 8", "finished", or nothing before Present saved a side. */
export function sideWords(l: LessonPlace) {
  if (l.finished) return "finished";
  return l.side ? `side ${l.side}${l.of ? ` of ${l.of}` : ""}` : "";
}

/** The starter line: "Today: starter 4 of 6", "Run finished", "No starter run yet". */
export function starterWords(p: ClassPlace) {
  const s = p.starter;
  if (!s) return "No starter run yet";
  if (s.done) return "Run finished";
  return `Today: starter ${s.number} of ${s.of}`;
}
