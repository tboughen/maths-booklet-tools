/**
 * Series (docs/content/RESOURCE-LIBRARY.md, Tim 28 Nov and 1 Dec 2026): a teacher presses Adapt to ask for an
 * easier, harder or differently taught series of one lesson or a whole unit, for everyone or for one class. It is
 * built from Main and joins the library as a tab beside Main, named by the teacher or by kind and class ("Foundation",
 * "Easier (9X)"). A series is stored as the library's `version` field; the word "version" on screen means the rebuild
 * number (v1, v2, v3), never a series. The calls to the site Worker (scripts/cloudflare/adapt-requests.mjs). No Node
 * or browser side effects.
 */
import { siteBase } from "../site/routes";

export type AdaptKind = "easier" | "harder" | "different";
/** Who a series is for (Tim, 1 Dec): everyone who teaches the unit, or one class. */
export type AdaptAudience = "everyone" | "class";
/**
 * Lesson formats (Tim, 1 Dec 2026), in this order. Only the 8-side booklet can be asked for: the page layouts for the
 * others are for Tim and the head of department to settle, so they show greyed. 10 and 6 sides suit only full unit
 * booklets: on their own they print with blank A3 sides that are still paid for.
 */
export type LessonFormat = "lesson-8" | "long-12" | "long-10" | "short-6";
export const lessonFormats: { id: LessonFormat; name: string; sides: number; note: string; available: boolean }[] = [
  { id: "lesson-8", name: "Lesson booklet", sides: 8, note: "The standard, 2 sheets of A3", available: true },
  { id: "long-12", name: "Long lesson", sides: 12, note: "3 sheets of A3", available: false },
  { id: "long-10", name: "Long lesson", sides: 10, note: "Full unit booklets only", available: false },
  { id: "short-6", name: "Short lesson", sides: 6, note: "Full unit booklets only", available: false },
];
export const adaptKinds: Record<AdaptKind, string> = { easier: "Easier", harder: "Harder", different: "Different approach" };
export const ADAPT_TEXT_MAX = 2000;
export const ADAPT_CLASS_MAX = 12;
export const ADAPT_NAME_MAX = 24;
/** The same rule the bank list and the Worker use for version names. */
export const versionName = /^[A-Za-z0-9][A-Za-z0-9 ()+&,'-]{0,39}$/;

// A name starts with a letter or digit, as the version rule needs.
const tidy = (text: string, max: number) => text.replace(/[^A-Za-z0-9 +&,'-]+/g, " ").replace(/^[^A-Za-z0-9]+/, "").replace(/\s+/g, " ").trim().slice(0, max).trim();
/** "Easier" with class 9X is "Easier (9X)"; the teacher's own short name ("Foundation") replaces the kind. */
export function adaptName(kind: AdaptKind, className: string, own = ""): string {
  const mine = tidy(own, ADAPT_NAME_MAX);
  const base = mine && mine.toLowerCase() !== "main" ? mine : adaptKinds[kind];
  const group = tidy(className, ADAPT_CLASS_MAX);
  return group ? `${base} (${group})` : base;
}

/** The kind an existing adaptation was made as: from its booklets, or read from its name. */
export const kindOf = (name: string, recorded?: AdaptKind): AdaptKind => recorded ?? (/^easier/i.test(name) ? "easier" : /^harder/i.test(name) ? "harder" : "different");

export type AdaptRequestBody = { year: number; unit: string; lesson: string | null; kind: AdaptKind; name: string; text: string; audience?: AdaptAudience; format: LessonFormat; ourTurns?: 2 | 3 };
export type AdaptAsked = { number: number; when: string; year: number; unit: string; lesson: string | null; kind: AdaptKind; name: string; who: string; mine: boolean };

export async function loadAdaptRequests(year: number, unit: string, fetcher: typeof fetch = fetch): Promise<AdaptAsked[]> {
  const response = await fetcher(`${siteBase()}api/library/adapt?year=${year}&unit=${encodeURIComponent(unit)}`, { cache: "no-store" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "The requests could not be loaded.");
  return data.requests ?? [];
}

/** Every open series request in the library, for the Queue (Tim, 1 Dec 2026). */
export async function loadAllAdaptRequests(fetcher: typeof fetch = fetch): Promise<AdaptAsked[]> {
  const response = await fetcher(`${siteBase()}api/library/adapt`, { cache: "no-store" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "The requests could not be loaded.");
  return data.requests ?? [];
}

export async function sendAdaptRequest(body: AdaptRequestBody, fetcher: typeof fetch = fetch): Promise<{ number: number | null }> {
  const response = await fetcher(`${siteBase()}api/library/adapt`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "The request could not be sent. Try again, or tell Tim.");
  return data;
}
