/**
 * Present a booklet (docs/tools/PRESENT-BOOKLETS.md): which files a library booklet is shown from, and the other
 * builds of the same booklet a teacher can switch to. The pages are always the delivered PDFs, never re-laid-out.
 */
import { fileHref, type Library, type LibraryFile, type Resource } from "../model";

/** One build of a booklet that can be presented: a version's current files, or an earlier build from its history. */
export type PresentBuild = {
  key: string; at: string; resource: Resource; version: string; updated: string; current: boolean;
  /** The files shown: a silent starter run's board copies (one card a page) when it has them. */
  pupil: LibraryFile; answers?: LibraryFile;
  /** The files to download and print, as delivered. */
  print: { pupil: LibraryFile; answers?: LibraryFile };
  /** The lesson's source file, which holds its launches (docs/tools/PRESENT-BOOKLETS.md "Launches"), when it has one. */
  source?: LibraryFile;
};

const pdf = (files: LibraryFile[], role: LibraryFile["role"]) => files.find((f) => f.role === role && f.format === "pdf");
export const canPresent = (files: LibraryFile[]) => !!pdf(files, "pupil");

/** One build's files: on screen a starter run shows its board copies, falling back to the print copies. */
function filesOf(files: LibraryFile[]) {
  const pupil = pdf(files, "pupil");
  if (!pupil) return undefined;
  const answers = pdf(files, "answers"), board = pdf(files, "board");
  const source = files.find((f) => f.role === "source" && f.format === "json");
  return { pupil: board ?? pupil, answers: board ? pdf(files, "board-answers") ?? answers : answers, print: { pupil, answers }, source };
}

/** The same booklet in every version: the same lesson, or the same unit booklet part. */
function sameBooklet(a: Resource, b: Resource) {
  if (a.year !== b.year || a.unit !== b.unit || a.type !== b.type) return false;
  if (a.type === "unit-booklet") return (a.part ?? "") === (b.part ?? "");
  return a.lesson ? a.lesson === b.lesson : a.id === b.id;
}

/** A short, stable tag for a build's pupil file, so two builds published on the same day keep apart. */
function fileTag(file: LibraryFile) {
  let h = 0x811c9dc5;
  for (const c of fileHref(file)) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
/** The `at` that names one build in an address and in its saved ink: its date and its pupil file's tag. */
export const buildAt = (updated: string, files: LibraryFile[]) => { const pupil = pdf(files, "pupil"); return pupil ? `${updated}.${fileTag(pupil)}` : updated; };

/** Every build of this booklet: Main first, then the other versions, each newest first. */
export function presentBuilds(list: Library, resource: Resource): PresentBuild[] {
  const family = list.resources.filter((r) => sameBooklet(r, resource));
  const order = (r: Resource) => (r.version === "Main" ? 0 : 1);
  family.sort((a, b) => order(a) - order(b) || a.version.localeCompare(b.version));
  const builds: PresentBuild[] = [];
  for (const r of family) {
    const now = filesOf(r.files);
    if (now) builds.push({ key: `${r.id}@${buildAt(r.updated, r.files)}`, at: buildAt(r.updated, r.files), resource: r, version: r.version, updated: r.updated, current: true, ...now });
    for (const old of r.history) {
      const then = filesOf(old.files);
      if (then) builds.push({ key: `${r.id}@${buildAt(old.updated, old.files)}`, at: buildAt(old.updated, old.files), resource: r, version: r.version, updated: old.updated, current: false, ...then });
    }
  }
  return builds;
}

/** The build an address names (`?present=<id>&at=<date>.<tag>`, or just a date), or that resource's current build. */
export function findBuild(list: Library, id: string, at?: string): { builds: PresentBuild[]; build?: PresentBuild } {
  const resource = list.resources.find((r) => r.id === id);
  if (!resource) return { builds: [] };
  const builds = presentBuilds(list, resource);
  const mine = builds.filter((b) => b.resource.id === id);
  const named = at ? mine.find((b) => b.at === at) ?? mine.find((b) => !b.current && b.updated === at) ?? mine.find((b) => b.updated === at) : undefined;
  return { builds, build: named || mine.find((b) => b.current) || mine[0] };
}

export const buildUrl = (file: LibraryFile) => fileHref(file);

/** A build key names its resource before the "@". */
export const keyResource = (list: Library, key: string) => list.resources.find((r) => r.id === key.slice(0, key.indexOf("@")));

/**
 * Where a class goes next between its silent starter and its lesson (Tim, 29 Nov 2026): the newest build the class has
 * anything saved for that is a starter run (`want` "starter") or a booklet ("lesson"). `builds` are the class's saved
 * builds with their dates, newest first or not.
 */
export function classNext(list: Library, builds: { build: string; updated: string }[], want: "starter" | "lesson") {
  const sorted = [...builds].sort((a, b) => b.updated.localeCompare(a.updated));
  for (const b of sorted) {
    const r = keyResource(list, b.build);
    if (r && !!r.starter === (want === "starter")) return { resource: r, at: b.build.slice(b.build.indexOf("@") + 1) };
  }
  return undefined;
}

/** The local day of an ISO time, as 2026-11-29. */
const localDay = (iso: string | Date) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/**
 * The page a starter run opens on for a class: the starter it was on, again on the same day, or the next starter on a
 * later day (each lesson moves the class on one starter). The first starter when the class has not used the run.
 */
export function starterPage(stopped: { side: number; at: string } | undefined, pages: number, today = new Date()) {
  if (!stopped || pages < 1) return 1;
  const side = Math.min(Math.max(1, stopped.side), pages);
  return localDay(stopped.at) < localDay(today) ? Math.min(side + 1, pages) : side;
}
export const dayName = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
/** "Main · 25 Nov 2026", with "(earlier)" for a replaced build. */
export const buildLabel = (b: PresentBuild) => `${b.version} · ${dayName(b.updated)}${b.current ? "" : " (earlier)"}`;

export type ZoomFit = "width" | "side";
/** The scale that shows a side at the chosen fit inside the stage, before any zoom. */
export function fitScale(fit: ZoomFit, page: { width: number; height: number }, stage: { width: number; height: number }, gutter = 48) {
  const across = Math.max(stage.width - gutter * 2, 120) / page.width;
  if (fit === "width") return Math.min(across, 3);
  return Math.min(across, Math.max(stage.height - gutter, 120) / page.height);
}

export const ZOOM_STEPS = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4];
export function stepZoom(zoom: number, direction: 1 | -1) {
  if (direction > 0) return ZOOM_STEPS.find((z) => z > zoom + 0.001) ?? ZOOM_STEPS[ZOOM_STEPS.length - 1];
  return [...ZOOM_STEPS].reverse().find((z) => z < zoom - 0.001) ?? ZOOM_STEPS[0];
}

/** One part of a unit booklet on the Display ribbon: Start (cover, introduction), a lesson, or End (Know it, Do it). */
export type BookletSection = { label: string; title: string; from: number; pages: number };
/**
 * A unit booklet's parts from the words at the top of each page (Tim, 3 Dec 2026): every lesson side carries its
 * "Lesson N" badge, so consecutive pages with the same N are one lesson; pages before the first lesson are Start and
 * pages after the last are End. Null when fewer than two lessons are found, so the ribbon lists plain page numbers.
 */
export function bookletSections(tops: string[]): BookletSection[] | null {
  const lesson = tops.map((t) => /^\s*Lesson\s*(\d{1,2})(?!\d)/.exec(t)?.[1] ?? null);
  const out: BookletSection[] = [];
  lesson.forEach((n, i) => {
    const last = out[out.length - 1];
    const label = n === null ? (out.some((s) => s.label.startsWith("L")) ? "End" : "Start") : `L${n}`;
    if (last && last.label === label && last.from + last.pages === i + 1) last.pages++;
    else out.push({ label, title: n === null ? (label === "Start" ? "Start of the booklet" : "End of the booklet") : `Lesson ${n}`, from: i + 1, pages: 1 });
  });
  const lessons = out.filter((s) => s.label.startsWith("L"));
  const end = out.findIndex((s) => s.label === "End");
  if (end >= 0 && out.slice(end).some((s) => s.label.startsWith("L"))) return null;
  // A page with no badge between lessons, or the same lesson twice, means the guess is wrong: list pages instead.
  if (lessons.length < 2 || new Set(lessons.map((s) => s.label)).size !== lessons.length || out.filter((s) => s.label === "End").length > 1 || out.filter((s) => s.label === "Start").length > 1) return null;
  return out;
}
