/**
 * The Resource library list (docs/content/RESOURCE-LIBRARY.md): every booklet and one-off we have
 * made, by year and unit, with each unit's planned lessons, its versions (Main, Foundation, …) and
 * every replaced version kept in each resource's history. The list and its files are served by the
 * site Worker behind staff sign-in; scripts/library/publish.mjs writes them.
 */
import { pageHref, siteBase } from "../site/routes";

export type ResourceType = "unit-booklet" | "lesson-booklet" | "revision-lesson" | "one-off";
/**
 * `source` is the lesson source a build wrote: it opens the booklet in the Booklet builder rather than downloading.
 * `board` and `board-answers` are a silent starter run's screen copies (one card a page), shown in Present, never listed.
 */
export type LibraryFile = { role: "pupil" | "answers" | "source" | "board" | "board-answers"; format: "pdf" | "docx" | "json" | "xlsx"; name: string; bytes: number; href: string };
/** number: the printed lesson version (v1, v2…), on every copy once a booklet is numbered (Tim, 1 December 2026). */
export type Earlier = { updated: string; note?: string; files: LibraryFile[]; number?: number };
export type Resource = {
  id: string; year: number; unit: string; lesson?: string; version: string; part?: string; note?: string;
  title: string; type: ResourceType; status: "ready" | "waiting"; updated: string; files: LibraryFile[]; history: Earlier[]; number?: number;
  /** One-offs only: the class, the day it is used, who asked for it, their sign-in email (they may delete it) and Kept (never folds away). */
  class?: string; used?: string; askedBy?: string; owner?: string; kept?: boolean;
  /**
   * A silent starter run (one-offs only) and the classes it was made for. `topic` names the run on the shelf, `starters`
   * says which starter each page is (page 1 is starter 4 in a run that starts at 4; 1 to 6 when left out) and `slots`
   * gives each question slot's type and the scheme lessons it draws on (Tim, 2 Dec 2026).
   */
  starter?: boolean; classes?: string[]; topic?: string; starters?: number[]; slots?: StarterSlot[];
  /** What an adaptation (a version beside Main) was made for, when a teacher asked for it. */
  adaptation?: { kind: "easier" | "harder" | "different"; from?: string };
  /** Set when a teacher ticked ✓ Checked on this version on the page (not in the published list). */
  checked?: Check;
  /** Lesson details worked out at publish from the lesson source (scripts/library/details.mjs), keyed by DetailField.key. */
  details?: Record<string, string | number | boolean>;
};
/**
 * One lesson detail (Tim, 9 Dec 2026): the served list names each, so a new detail needs no website release.
 * "everyone" details show on the info card; "editors" ones in its Build part and the Details grid.
 */
export type DetailField = { key: string; label: string; /** The Details grid heading, where the label is long. */ short?: string; /** A zero or No is amber: every new lesson should have it. */ flag?: boolean; audience: "everyone" | "editors"; kind: "date" | "count" | "ready" | "yesno" | "text" };
export type Part = { name: string; from: string; to: string };
/** A question slot of a starter run: its question type, the V3.1 lessons it draws on, and whether it is an extension question. */
export type StarterSlot = { name: string; codes?: string[]; extension?: boolean };
export type LibraryUnit = { code: string; title: string; lessons?: { code: string; title: string }[]; parts?: Part[] };
export type LibrarySection = { name: string; estimate?: boolean; units: LibraryUnit[] };
/**
 * One entry of the left-hand list (Tim, 6 Dec 2026). GCSE Years 7 to 11 are keyed by their year; every other course
 * (ELC Entry 1 now, Core Maths and A level later) has a key from 100 (see isCourseKey), a `name` such as "ELC Entry 1",
 * the `qualification` it is listed under ("Entry Level") and, optionally, the `pupils` it is for ("Year 10"); ELC Entry 1
 * is year agnostic and has none (Tim, 9 Dec 2026). Resources, feedback
 * and addresses all use the key, so a new course needs only a new entry in the list.
 */
export type LibraryYear = { year: number; now?: string; sections: LibrarySection[]; qualification?: string; name?: string; pupils?: string };
/** School terms as [first, last] day ranges (Tim, 2 Dec 2026), from the private bank list; see notices.ts. */
export type Terms = { open: [string, string][]; closed: [string, string][] };
export type Library = { schema: "mathsdock-library-served/2"; published: string; years: LibraryYear[]; resources: Resource[]; terms?: Terms; detailFields?: DetailField[] };

/**
 * An open feedback thread (scripts/cloudflare/library-feedback.mjs). A lesson of null is the whole unit,
 * unless `booklet` names a unit booklet (its part, or "Unit booklet"). `mine` marks comments the signed-in
 * person wrote, which they may delete.
 */
export type Comment = { id?: number; who: string; when: string; text: string; mine?: boolean };
/** A request for a lesson not made yet (Tim, 1 Dec 2026): the teacher's code, and the class and date if given. */
export type LessonRequest = { by: string; class?: string; needed?: string; when: string; mine?: boolean };
export type Thread = { number: number; year: number; unit: string; version: string; lesson: string | null; booklet?: string | null; kind: "lesson" | "unit" | "booklet"; queued: boolean; agreed: boolean; opened: string; comments: Comment[]; newLesson?: boolean; requests?: LessonRequest[] };
export const threadKey = (year: number, unit: string, version: string, lesson: string | null, booklet?: string | null) => `${year}|${unit}|${version}|${lesson ?? ""}|${booklet ?? ""}`;
export const threadMap = (threads: Thread[]) => new Map(threads.map((t) => [threadKey(t.year, t.unit, t.version, t.lesson, t.booklet), t]));
/** The name a unit booklet's feedback and checks go by. */
export const bookletName = (r: Resource) => r.part ?? "Unit booklet";
/** The pages of a whole booklet a comment can name, in the order they print. */
export const BOOKLET_PAGES = ["Cover", "Contents", "Topic introduction", "Know it", "Do it", "Whole booklet"];
/** A comment that names pages starts with them on its own line: "Pages: Contents, Do it". */
export const withPages = (pages: string[], text: string) => pages.length ? `Pages: ${pages.join(", ")}\n${text}` : text;


export const typeNames: Record<ResourceType, string> = {
  "unit-booklet": "Unit booklet",
  "lesson-booklet": "Lesson booklet",
  "revision-lesson": "Revision lesson",
  "one-off": "One-off",
};
const roleNames = { pupil: "Pupil", answers: "Answers", source: "Lesson source", board: "Board", "board-answers": "Board answers" } as const;
export const fileLabel = (file: LibraryFile) => `${roleNames[file.role]} ${file.format === "pdf" ? "PDF" : file.format === "docx" ? "Word" : file.format === "xlsx" ? "Excel" : "file"}`;
/** The files to download: the lesson source opens in the Booklet builder instead, and a starter's board copies show in Present. */
export const downloads = (files: LibraryFile[]) => files.filter((f) => f.role === "pupil" || f.role === "answers");
/** Opens a booklet in the Booklet builder, to edit it and save it back as a new version; null without a lesson source. */
export function editHref(r: Resource): string | null {
  const source = r.files.find((f) => f.role === "source");
  if (!source) return null;
  const q = new URLSearchParams({ open: source.href, resource: r.id, version: r.version, title: r.lesson ? `${r.lesson} ${r.title}` : r.title });
  return `${pageHref("booklets")}?${q}`;
}
export const fileHref = (file: LibraryFile) => siteBase() + file.href;

export async function loadLibrary(fetcher: typeof fetch = fetch): Promise<Library> {
  const response = await fetcher(`${siteBase()}library-data/library.json`, { cache: "no-cache" });
  if (!response.ok) throw new Error(response.status === 403 ? "Sign in again to see the library." : "The library could not be loaded. Try again in a minute.");
  let list = (await response.json()) as Library;
  // The list published before schema 2 still loads until the next publish: booklets only, Main version.
  if ((list?.schema as string) === "mathsdock-library-served/1" && Array.isArray(list.resources)) {
    list = { ...list, schema: "mathsdock-library-served/2", resources: list.resources.filter((r) => r.type in typeNames).map((r) => ({ ...r, version: "Main", history: [], files: r.files.filter((f) => f.role === "pupil" || f.role === "answers") })) };
  }
  if (list?.schema !== "mathsdock-library-served/2" || !Array.isArray(list.resources) || !Array.isArray(list.years) || !list.years.length) throw new Error("The library list is in a format this page does not know.");
  return list;
}

/** The qualification GCSE Years 7 to 11 are listed under; it is first in the left-hand list. */
export const GCSE = "GCSE";
/** Years 7 to 11 (GCSE), or 100 to 199 for any other course. The Worker checks the same rule. */
export const isCourseKey = (n: number) => Number.isInteger(n) && ((n >= 7 && n <= 11) || (n >= 100 && n <= 199));
export const qualificationOf = (y: LibraryYear) => y.qualification?.trim() || GCSE;
const entryOf = (list: Library, year: number) => list.years.find((y) => y.year === year);
/** "Year 9", or the course's own name, "ELC Entry 1". */
export const yearName = (list: Library, year: number) => entryOf(list, year)?.name?.trim() || `Year ${year}`;
/** "Y9", or the course's name: for the Noticeboard's short lines. */
export const yearShort = (list: Library, year: number) => entryOf(list, year)?.name?.trim() || `Y${year}`;
/** The left-hand list by qualification, in the order each first appears (GCSE first). */
export function yearGroups(list: Library): { qualification: string; years: LibraryYear[] }[] {
  const groups: { qualification: string; years: LibraryYear[] }[] = [];
  for (const y of list.years) {
    const q = qualificationOf(y);
    const found = groups.find((g) => g.qualification === q);
    if (found) found.years.push(y); else groups.push({ qualification: q, years: [y] });
  }
  return groups.sort((a, b) => Number(b.qualification === GCSE) - Number(a.qualification === GCSE));
}

/** A7.3 before A7.10, and A7.11 before A7.11b. */
export const byLesson = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });

export function unitOf(list: Library, year: number, code: string): LibraryUnit | undefined {
  return list.years.find((y) => y.year === year)?.sections.flatMap((s) => s.units).find((u) => u.code === code);
}
/** A scheme unit shows its code (A7); the extra shelves (starters, mock revision) show their name. */
export const isSchemeUnit = (code: string) => /^(A|NP|SP|GM|ELC)\d+$/.test(code);
export const unitLabel = (unit: LibraryUnit) => (isSchemeUnit(unit.code) ? unit.code : unit.title);
/** The short name inside a ring: the code, or ST, MR and so on for the extra shelves. */
export const ringLabel = (unit: LibraryUnit) => (isSchemeUnit(unit.code) ? unit.code : ({ [ONE_OFF_SHELF]: "1×", REVIEW: "REV" } as Record<string, string>)[unit.code] ?? unit.code.slice(0, 3));
/** Each year's One-offs shelf (Tim, 28 Nov): mock revision, follow-up sheets, silent starters and the like. */
export const ONE_OFF_SHELF = "ONEOFFS";
export const ONE_OFF_DAYS = 7;
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** The day a one-off folds into Past one-offs: 7 days after it is used (or made, if no date was given). */
export function foldDay(r: Resource) {
  const d = new Date(`${(r.used ?? r.updated).slice(0, 10)}T12:00:00`);
  d.setDate(d.getDate() + ONE_OFF_DAYS);
  return isoDay(d);
}
/**
 * The shelves round the units (Tim, 2 Dec 2026): Silent starters is each year's first shelf and Other its last. Other
 * holds the Review unit and every one-off that is not a starter run (mock revision, follow-up sheets) until formats
 * settle. Both are made on the page; the list keeps its REVIEW and ONEOFFS units, so no file moves.
 */
export const STARTER_SHELF = "STARTERS";
export const OTHER_SHELF = "OTHER";
export const REVIEW_UNIT = "REVIEW";
export const OTHER_UNITS = [REVIEW_UNIT, ONE_OFF_SHELF];
/** The units a year shows in teaching order: every scheme unit, without the Review and One-offs units Other holds. */
/**
 * A course outside GCSE (Tim, 11 Dec 2026: one ELC page with Entry 1, Entry 2 and Entry 3) shows every level section,
 * even one with nothing yet, so the levels read as the page's structure. Its One-offs section is still left to Other.
 */
export const courseSections = (year: LibraryYear) => year.sections.filter((s) => !s.units.length || s.units.some((u) => !OTHER_UNITS.includes(u.code))).map((s) => ({ ...s, units: s.units.filter((u) => !OTHER_UNITS.includes(u.code)) }));
/** The section (term, or a course's level such as "Entry 1") that holds a unit. */
export const sectionOf = (list: Library, year: number, code: string) => list.years.find((y) => y.year === year)?.sections.find((s) => s.units.some((u) => u.code === code))?.name;
export const teachingSections = (year: LibraryYear) => year.sections.map((s) => ({ ...s, units: s.units.filter((u) => !OTHER_UNITS.includes(u.code)) })).filter((s) => s.units.length);
/** An address made before 2 Dec (unit=ONEOFFS or REVIEW) opens Other. */
export const shelfFor = (unit?: string) => (unit && OTHER_UNITS.includes(unit) ? OTHER_SHELF : unit);
export const OLDER_RUN_DAYS = 21;
/**
 * A year's silent starter runs, newest first (by the day a starter was last added), for every teacher: runs are shared
 * with all maths staff and only each class's place is private (Tim, 1 Dec 2026). A run not added to for three weeks
 * moves to Older runs, where it can still be opened and found by search.
 */
export function starterShelf(list: Library, year: number, today = new Date()) {
  const runs = list.resources.filter((r) => r.year === year && r.type === "one-off" && r.starter).sort((a, b) => b.updated.localeCompare(a.updated) || runName(a).localeCompare(runName(b)));
  const cut = new Date(today); cut.setDate(cut.getDate() - OLDER_RUN_DAYS);
  const older = (r: Resource) => r.updated.slice(0, 10) <= isoDay(cut);
  return { current: runs.filter((r) => !older(r)), older: runs.filter(older) };
}
/** A run is named by its maths, not "Run 3" (Tim, 1 Dec 2026); a run with no topic yet goes by its year and day. */
export function runName(r: Resource) {
  if (r.topic?.trim()) return r.topic.trim();
  const d = new Date(`${r.updated.slice(0, 10)}T12:00:00`);
  return `${r.year >= 100 ? `Course ${r.year}` : `Year ${r.year}`} starters, ${d.getDate()} ${d.toLocaleString("en-GB", { month: "short" })}`;
}
/** The starter number on each page of a run's PDF. */
export const starterNumbers = (r: Resource) => (r.starters?.length ? r.starters : [1, 2, 3, 4, 5, 6]);
/** "starters 1 to 6", "starters 4 to 6", "starter 2". */
export function starterSpan(r: Resource) {
  const n = starterNumbers(r);
  return n.length === 1 ? `starter ${n[0]}` : n.every((x, i) => i === 0 || x === n[i - 1] + 1) ? `starters ${n[0]} to ${n[n.length - 1]}` : `starters ${n.join(", ")}`;
}
/** Where a planned lesson lives: the latest year up to the run's own that plans it (A12 is in Years 9 and 10). */
export function findLesson(list: Library, code: string, upTo: number) {
  let found: { year: number; unit: string; title: string } | undefined;
  for (const y of [...list.years].sort((a, b) => a.year - b.year)) {
    if (y.year > upTo && found) break;
    for (const s of y.sections) for (const u of s.units) { const l = u.lessons?.find((x) => x.code === code); if (l) found = { year: y.year, unit: u.code, title: l.title }; }
    // Planned only after the run's year: the nearest later year, not the last.
    if (y.year > upTo && found) break;
  }
  return found;
}
/**
 * The lesson pills under a run (Tim, 2 Dec 2026, choice A): each scheme lesson its questions draw on, once, with the
 * question type as its short name, in slot order. A slot with no lesson yet is a red pill of its own; nothing is guessed.
 */
export type LessonPill = { code?: string; name: string; year?: number; unit?: string; title?: string };
export function lessonPills(list: Library, r: Resource): LessonPill[] {
  const pills: LessonPill[] = [], seen = new Set<string>();
  for (const slot of r.slots ?? []) {
    if (!slot.codes?.length) { pills.push({ name: slot.name }); continue; }
    for (const code of slot.codes) {
      if (seen.has(code)) continue;
      seen.add(code);
      const where = findLesson(list, code, r.year);
      pills.push({ code, name: slot.name, year: where?.year, unit: where?.unit, title: where?.title });
    }
  }
  return pills;
}
/** Every resource the Other shelf holds for a year. */
export const otherResources = (list: Library, year: number) => list.resources.filter((r) => r.year === year && OTHER_UNITS.includes(r.unit) && !r.starter);

/** A year's one-offs: current (newest use first), kept (never fold) and past (folded away). Deleted ones are left out. */
export function oneOffs(list: Library, year: number, today = new Date()) {
  const all = list.resources.filter((r) => r.year === year && r.type === "one-off");
  const when = (r: Resource) => r.used ?? r.updated;
  const newest = (a: Resource, b: Resource) => when(b).localeCompare(when(a)) || a.title.localeCompare(b.title);
  const now = isoDay(today);
  return {
    current: all.filter((r) => !r.kept && foldDay(r) > now).sort(newest),
    kept: all.filter((r) => r.kept).sort((a, b) => byLesson(a.title, b.title)),
    past: all.filter((r) => !r.kept && foldDay(r) <= now).sort(newest),
  };
}
export const resourcesFor = (list: Library, year: number, unit: string) => list.resources.filter((r) => r.year === year && r.unit === unit);

/** Main first, then the other versions in the order they were added. */
export function versionsOf(list: Library, year: number, unit: string): string[] {
  return ["Main", ...new Set(resourcesFor(list, year, unit).map((r) => r.version).filter((v) => v !== "Main"))];
}

/** `requested`: not made yet, and a teacher has asked for it to be built (a new-lesson request). */
export type LessonState = "none" | "requested" | "waiting" | "ready" | "feedback";
/** `main` is the Main lesson shown, greyed, where an adaptation leaves a lesson as it is. */
export type LessonRow = { code: string; title: string; resource?: Resource; state: LessonState; thread?: Thread; main?: Resource };
/**
 * One row per lesson of one version: the planned lessons in order, with any made lesson the plan does
 * not name (A4.00 Unit start) in its place. Starters and booster booklets have no lesson code, so each
 * is a row of its own. Open feedback makes a row violet, whether the lesson is ready or not.
 */
export function lessonPlan(list: Library, year: number, code: string, version: string, threads = new Map<string, Thread>()): LessonRow[] {
  const unit = unitOf(list, year, code);
  const made = resourcesFor(list, year, code).filter((r) => r.version === version && r.type !== "unit-booklet");
  const rows = new Map<string, LessonRow>();
  for (const l of unit?.lessons ?? []) rows.set(l.code, { code: l.code, title: l.title, state: "none" });
  for (const r of made) {
    const key = r.lesson ?? r.id;
    rows.set(key, { code: r.lesson ?? "", title: rows.get(key)?.title ?? r.title, resource: r, state: r.status });
  }
  const ordered = [...rows.entries()].sort(([a, x], [b, y]) => (x.code && y.code ? byLesson(a, b) : x.code ? -1 : y.code ? 1 : byLesson(x.title, y.title))).map(([, row]) => row);
  for (const row of ordered) {
    const thread = row.code ? threads.get(threadKey(year, code, version, row.code)) : undefined;
    if (thread) Object.assign(row, { thread, state: !row.resource && thread.newLesson ? "requested" : "feedback" });
  }
  return ordered;
}
/**
 * An adaptation's rows (Tim, 28 Nov): the lessons it changes, and Main's lesson, greyed, for every lesson it leaves
 * as it is, so a teacher sees the whole unit in one list. The squares and summary still count only its own lessons.
 */
export function adaptationPlan(list: Library, year: number, code: string, version: string, threads = new Map<string, Thread>()): LessonRow[] {
  const rows = lessonPlan(list, year, code, version, threads);
  if (version === "Main") return rows;
  const main = new Map(lessonPlan(list, year, code, "Main").map((r) => [r.code, r.resource]));
  // A lesson someone has asked for or commented on in this adaptation keeps its own row, so the thread stays open to read.
  return rows.map((r) => (!r.resource && !r.thread && r.code && main.get(r.code) ? { ...r, main: main.get(r.code) } : r));
}
/** Main's lessons not made yet that nobody has requested: the ones the Request lessons form offers. */
export const requestable = (rows: LessonRow[]) => rows.filter((r) => r.code && !r.resource && !r.main && !r.thread?.newLesson);
/** The request the Worker takes: lessons of one unit, the teacher's code, and the class, date and note if given. */
export type LessonRequestForm = { year: number; unit: string; lessons: string[]; by: string; className?: string; needed?: string; text?: string };
export async function sendLessonRequest(form: LessonRequestForm, fetcher: typeof fetch = fetch): Promise<string[]> {
  const response = await fetcher(`${siteBase()}api/library/feedback`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request", version: "Main", ...form }) });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(body.error ?? "The request could not be sent."), { done: Array.isArray(body.done) ? body.done : [] });
  return Array.isArray(body.done) ? body.done : form.lessons;
}
/** "Requested by AMA · for 7X2 · needed by Thu 3 Dec": every teacher who asked, the first one's class and date. */
export function requestWords(t: Thread, day: (iso: string) => string) {
  const rs = t.requests ?? [];
  const first = rs[0];
  if (!first) return "Requested";
  return [`Requested by ${[...new Set(rs.map((r) => r.by))].join(", ")}`, first.class && `for ${first.class}`, first.needed && `needed by ${day(first.needed)}`].filter(Boolean).join(" · ");
}

/** Where each part starts and ends among the rows, or null for a unit in one booklet. */
export function partRanges(unit: LibraryUnit | undefined, rows: LessonRow[]) {
  if (!unit?.parts?.length) return null;
  return unit.parts.map((p) => ({ ...p, start: rows.findIndex((r) => r.code === p.from), end: rows.findIndex((r) => r.code === p.to) })).filter((p) => p.start >= 0 && p.end >= p.start);
}
export const unitBooklets = (list: Library, year: number, unit: string, version: string) => resourcesFor(list, year, unit).filter((r) => r.type === "unit-booklet" && r.version === version);
export const countState = (rows: LessonRow[], state: LessonState) => rows.filter((r) => r.state === state).length;
/** "5 of 13 ready · 2 waiting", or "Nothing yet". */
export function summary(rows: LessonRow[]) {
  if (rows.every((r) => r.state === "none" || r.state === "requested")) return "Nothing yet";
  const ready = rows.filter((r) => r.resource?.status === "ready").length, waiting = rows.filter((r) => r.resource?.status === "waiting").length;
  return [`${ready} of ${rows.length} ready`, waiting ? `${waiting} waiting` : ""].filter(Boolean).join(" · ");
}

/** What a search matches for a year: "year 9 y9 gcse", or "elc entry 1 entry level year 10 y10" for a course. */
function yearWords(list: Library, year: number) {
  const y = entryOf(list, year);
  if (!y?.name) return `year ${year} y${year} ${y ? qualificationOf(y) : ""}`;
  const pupils = y.pupils?.match(/\d+/)?.[0];
  return `${y.name} ${qualificationOf(y)} ${pupils ? `year ${pupils} y${pupils}` : ""}`;
}
const normal = (text: string) => text.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
/** Every resource whose code, title, unit, type, version or year has every word of the search. */
export function searchLibrary(list: Library, query: string): Resource[] {
  const words = normal(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return list.resources.filter((r) => {
    const unit = unitOf(list, r.year, r.unit);
    const starter = r.starter ? `silent starter ${r.topic ?? ""} ${(r.slots ?? []).map((x) => `${x.name} ${(x.codes ?? []).join(" ")}`).join(" ")}` : "";
    const text = normal(`${r.lesson ?? ""} ${r.unit} ${unit?.title ?? ""} ${r.title} ${starter} ${typeNames[r.type]} ${r.class ?? ""} ${r.askedBy ?? ""} ${r.version} ${r.part ?? ""} ${yearWords(list, r.year)} ${r.status === "waiting" ? "waiting" : "ready"}`);
    return words.every((w) => text.includes(w));
  }).sort((a, b) => a.year - b.year || byLesson(a.lesson ?? a.unit, b.lesson ?? b.unit) || byLesson(a.type, b.type) || byLesson(a.version, b.version));
}

export type View = "shelves" | "map" | "cover";
/** `present` (a resource id, with `at` for an earlier build) opens that booklet in Present over the page; `page` opens a starter run at one starter's page. */
/** A starter's page from the address: a whole number from 1, or nothing. */
const wholePage = (v: string | null | "") => { const n = Number(v); return v && Number.isInteger(n) && n >= 1 ? n : undefined; };
export type LibraryState = { year: number; unit?: string; version?: string; view: View; q: string; present?: string; at?: string; page?: number };
/** The page's state from its address: `?year=9&unit=A7&version=Foundation`, `?view=map`, `?q=gradient`. */
export function readState(search: string, fallbackYear = 7): LibraryState {
  const p = new URLSearchParams(search);
  const year = Number(p.get("year"));
  return { year: isCourseKey(year) ? year : fallbackYear, unit: p.get("unit") || undefined, version: p.get("version") || undefined, view: p.get("view") === "map" ? "map" : p.get("view") === "cover" ? "cover" : "shelves", q: p.get("q") ?? "", present: p.get("present") || undefined, at: (p.get("present") && p.get("at")) || undefined, page: wholePage(p.get("present") && p.get("page")) };
}
export function writeState(state: LibraryState): string {
  const p = new URLSearchParams();
  p.set("year", String(state.year));
  if (state.unit) p.set("unit", state.unit);
  if (state.unit && state.version && state.version !== "Main") p.set("version", state.version);
  if (state.view !== "shelves") p.set("view", state.view);
  if (state.q) p.set("q", state.q);
  if (state.present) p.set("present", state.present);
  if (state.present && state.at) p.set("at", state.at);
  if (state.present && state.page) p.set("page", String(state.page));
  return `?${p}`;
}

/** "v3", or "" before a booklet is numbered. */
export const versionTag = (copy: { number?: number }) => (copy.number ? `v${copy.number}` : "");

/** A teacher's ✓ Checked on one version of a booklet: it stays only while that version is current. */
export type Check = { updated: string; by: string; at: string };
export type Checks = Record<string, Check>;
/** The list as the page shows it: a waiting booklet checked at its current version is ready. */
export function applyChecks(list: Library, checks: Checks): Library {
  if (!Object.keys(checks).length) return list;
  return { ...list, resources: list.resources.map((r) => { const c = checks[r.id]; return c && c.updated === r.updated && r.status === "waiting" ? { ...r, status: "ready", checked: c } : r; }) };
}

/** A booklet the nightly run rebuilt from this person's comments, not yet checked: the run's note and their own comments. */
export type Rebuilt = { number: number; year: number; unit: string; version: string; lesson: string | null; booklet?: string | null; id: string; updated: string; closed: string; built?: boolean; checked?: boolean; note: string; mine: { when: string; text: string }[] };
/** Feedback from the Worker. `off` when the Worker has no GitHub token yet. */
export type Feedback = { threads: Thread[]; checks: Checks; rebuilt: Rebuilt[]; canAct: boolean; me: string } | { off: string };
export async function loadFeedback(fetcher: typeof fetch = fetch): Promise<Feedback> {
  const response = await fetcher(`${siteBase()}api/library/feedback`, { cache: "no-store" });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !Array.isArray(body.threads)) return { off: body.error ?? "Feedback could not be loaded." };
  const rebuilt = Array.isArray(body.rebuilt) ? body.rebuilt : [];
  return { threads: body.threads, checks: body.checks && typeof body.checks === "object" ? body.checks : {}, rebuilt, canAct: body.canAct === true, me: String(body.me ?? "") };
}
export type FeedbackAction = { action: "comment" | "delete" | "queue" | "unqueue" | "no-change" | "restore" | "agree" | "keep" | "check" | "uncheck"; year: number; unit: string; version: string; lesson?: string | null; booklet?: string | null; text?: string; updated?: string; id?: string; close?: boolean; cancelQueued?: boolean; comment?: number };

/** What an action does to the feedback the page holds, so the page can show it before the Worker answers. */
export function predictFeedback(old: Feedback, a: FeedbackAction): Feedback {
  if ("off" in old) return old;
  // Commenting on a rebuilt booklet again ends its notice; checking it marks it checked, so the Noticeboard keeps it
  // until its teacher has seen it (as the Worker does).
  if (a.action === "comment" && old.rebuilt.some((x) => same(x, a))) return predictFeedback({ ...old, rebuilt: old.rebuilt.filter((x) => !same(x, a)) }, a);
  if (a.action === "check" && old.rebuilt.some((x) => same(x, a) && !x.checked)) return predictFeedback({ ...old, rebuilt: old.rebuilt.map((x) => (same(x, a) ? { ...x, checked: true } : x)) }, a);
  if (a.action === "check" && a.id && a.updated) return { ...old, checks: { ...old.checks, [a.id]: { updated: a.updated, by: old.me, at: new Date().toISOString() } }, threads: a.close ? old.threads.filter((t) => !same(t, a) || (t.queued && !a.cancelQueued)) : old.threads };
  if (a.action === "delete") return { ...old, threads: old.threads.flatMap((t) => { if (!same(t, a)) return [t]; const comments = t.comments.filter((c) => c.id !== a.comment); return comments.length || t.queued || t.agreed ? [{ ...t, comments }] : []; }) };
  if (a.action === "uncheck" && a.id) { const checks = { ...old.checks }; delete checks[a.id]; return { ...old, checks }; }
  if (a.action === "no-change" || a.action === "keep") return { ...old, threads: old.threads.filter((t) => !same(t, a)) };
  const lesson = a.lesson ?? null, booklet = a.booklet ?? null, found = old.threads.find((t) => same(t, a));
  const thread: Thread = found ?? { number: 0, year: a.year, unit: a.unit, version: a.version, lesson, booklet, kind: lesson ? "lesson" : booklet ? "booklet" : "unit", queued: false, agreed: false, opened: new Date().toISOString(), comments: [] };
  const note = a.action === "comment" ? a.text?.trim() : a.action === "restore" ? `Make the version of ${a.updated} current again.` : a.action === "agree" ? "Agreed: plan the change." : "";
  const next: Thread = {
    ...thread,
    queued: a.action === "queue" || a.action === "restore" ? true : a.action === "unqueue" ? false : thread.queued,
    agreed: a.action === "agree" || thread.agreed,
    comments: note ? [...thread.comments, { who: old.me, when: new Date().toISOString(), text: note, mine: true }] : thread.comments,
  };
  return { ...old, threads: found ? old.threads.map((t) => (t === found ? next : t)) : [next, ...old.threads] };
}
const same = (t: Pick<Thread, "year" | "unit" | "version" | "lesson" | "booklet">, a: FeedbackAction) => t.year === a.year && t.unit === a.unit && t.version === a.version && t.lesson === (a.lesson ?? null) && (t.booklet ?? null) === (a.booklet ?? null);
export async function sendFeedback(action: FeedbackAction, fetcher: typeof fetch = fetch) {
  const response = await fetcher(`${siteBase()}api/library/feedback`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action) });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? "That could not be saved.");
  return typeof body.warning === "string" ? body.warning : "";
}
