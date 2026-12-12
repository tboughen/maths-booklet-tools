/**
 * My classes and where shared classes are up to (docs/tools/SETTINGS-PAGE.md, Tim 5 Dec 2026). Each teacher types the
 * classes they teach this school year and may turn on, per class, "let colleagues see where this class is up to".
 * Colleagues then see the place only (the booklet and the side Present stopped at), never ink: on the class's unit in
 * the Resource library, in Settings, and once in their Inbox when the class is first shared.
 */
import { siteBase } from "../site/routes";
import type { MyClass } from "../site/siteSettings";
import type { Library, Resource } from "../library/model";
import type { Notice } from "../library/notices";

/** The school year a day falls in, "2026-27"; a year starts on 1 September in the UK. The site counts the same way. */
export function schoolYear(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "numeric" }).formatToParts(date).map((p) => [p.type, p.value]));
  const y = Number(parts.year), start = Number(parts.month) >= 9 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}
/** The school year before, "2025-26": its classes are kept (listed, never shared); older ones are dropped on the next save. */
export const lastSchoolYear = (year: string) => { const start = Number(year.slice(0, 4)) - 1; return `${start}-${String((start + 1) % 100).padStart(2, "0")}`; };

/** "9 t", "9T " and "9-t" are the same class: letters and digits only, as Present keeps them. */
export const classCode = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);

export const thisYearsClasses = (classes: MyClass[] | undefined, now = new Date()) => (classes ?? []).filter((c) => c.year === schoolYear(now));

/** The year group a class code starts with: 10 for "10T", 7 for "7AB3"; undefined when it starts with no number. */
export const classYearGroup = (code: string) => { const m = classCode(code).match(/^(\d+)/); return m ? Number(m[1]) : undefined; };
/**
 * The teacher's only class in a year group, from their codes for this school year (Tim, 10 Dec 2026: "I only have one
 * Year 10 class, so assume 10T"). None when they have no class in that year, or more than one, so Present still asks.
 * Only GCSE Years 7 to 11 count; a course such as ELC Entry 1 is keyed from 100 and never matches.
 */
export function onlyClassInYear(codes: string[], year: number | undefined) {
  if (year === undefined || year < 7 || year > 11) return undefined;
  const matches = [...new Set(codes.map(classCode))].filter((c) => c && classYearGroup(c) === year);
  return matches.length === 1 ? matches[0] : undefined;
}

/** One shared class as the site lists it: where Present last stopped this school year (build and side null if never). */
export type SharedPlace = { class: string; teacher: string; sharedAt: string; mine: boolean; build: string | null; side: number | null; at: string | null };

export async function loadSharedPlaces(fetcher: typeof fetch = fetch): Promise<SharedPlace[]> {
  try {
    const response = await fetcher(`${siteBase()}api/settings/classes`, { cache: "no-store" });
    if (!response.ok || !/json/.test(response.headers.get("Content-Type") ?? "")) { await response.body?.cancel(); return []; }
    const body = (await response.json()) as { classes?: SharedPlace[] };
    return Array.isArray(body.classes) ? body.classes : [];
  } catch {
    return [];
  }
}

export type Place = { resource?: Resource; words: string };
/** "A7 lesson 6, side 4", or "A7b, side 12" for a unit booklet part, from a Present build key ("<resource id>@<date>"). */
export function placeOf(list: Library | null, p: SharedPlace): Place {
  if (!p.build) return { words: "not shown in Present yet" };
  const at = p.build.lastIndexOf("@"), id = at < 0 ? p.build : p.build.slice(0, at);
  const resource = list?.resources.find((r) => r.id === id);
  const side = p.side ? `, side ${p.side}` : "";
  if (!resource) return { words: `a booklet no longer in the library${side}` };
  const lesson = resource.lesson?.match(/\.0*(\d+[a-z]?)$/)?.[1];
  const what = lesson ? `${resource.unit} lesson ${lesson}` : resource.type === "unit-booklet" ? (resource.part ?? `${resource.unit} unit booklet`) : resource.title;
  return { resource, words: `${what}${side}` };
}

const who = (p: SharedPlace) => p.teacher || "a colleague";
/** The chip on a library unit: "9T · lesson 6 (TB)". */
export function chipWords(p: SharedPlace, place: Place) {
  const r = place.resource;
  const lesson = r?.lesson?.match(/\.0*(\d+[a-z]?)$/)?.[1];
  const where = lesson ? `lesson ${lesson}` : p.side ? `side ${p.side}` : r?.title ?? "";
  return `${p.class} · ${where}${p.teacher ? ` (${p.teacher})` : ""}`;
}

/** Colleagues' shared classes whose place is on this unit. */
export const placesOnUnit = (list: Library, places: SharedPlace[], year: number, unit: string) =>
  places.filter((p) => !p.mine).map((p) => ({ p, place: placeOf(list, p) })).filter(({ place }) => place.resource?.year === year && place.resource.unit === unit);

/** One Inbox line the first time a colleague shares a class (it then drops off like any other notice). */
export function sharedNotices(list: Library, places: SharedPlace[]): Notice[] {
  // The key leaves out the teacher code, so changing it does not repeat the line; a class with no first-shared time never notifies.
  return places.filter((p) => !p.mine && p.sharedAt).map((p) => {
    const place = placeOf(list, p), r = place.resource;
    return { key: `shared:${p.class}:${p.sharedAt}`, when: p.sharedAt, title: `${p.class} · where it is up to`, words: `${who(p)} now shares where ${p.class} is up to: ${place.words}`, ...(r ? { year: r.year, unit: r.unit, version: r.version } : {}) };
  });
}
