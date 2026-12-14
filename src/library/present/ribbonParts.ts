import type { BookletSection } from "./presentModel";

/**
 * Pure parts of the Display ribbon (Tim, 6 Dec 2026): the clock's quick lengths and the lesson and page wheels.
 * Kept apart from DisplayRibbon.tsx so they can be tested without a browser.
 */

/** Quick timer lengths in the clock card, in minutes: like coins and notes (Tim, 6 Dec 2026). */
export const QUICK_MINUTES = [1, 2, 5, 10, 20, 50];
/** The timer runs from 1 to 60 minutes; it always opens on 5. */
export const MAX_MINUTES = 60;
export const START_MINUTES = 5;
/**
 * The code at the top of Display's ribbon: the lesson code, or a unit booklet's own name.
 * A part's name is already whole ("NP14a", "A7b"), so it is never put after the unit code again
 * (Tim, 14 Dec 2026: NP14a showed "NP14NP14a"). A part named some other way ("Part 1") keeps the unit in front.
 */
export function ribbonCode(r: { unit: string; lesson?: string; part?: string }): string {
  if (r.lesson) return r.lesson;
  const part = r.part?.trim();
  if (!part) return r.unit;
  return part.toUpperCase().startsWith(r.unit.toUpperCase()) ? part : `${r.unit} ${part}`;
}
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** One of the five places on a wheel: the entry there (null past either end), its distance from the middle, and
 *  whether a line marks a lesson break above it. Lines sit in the gap between pills, never on a pill. */
export type WheelSlot = { index: number | null; offset: number; lineBefore: boolean };

/** The five places around entry `index` of `count`, with a line above each place where `breakBefore` says so and the
 *  entry above it exists. */
export function wheelSlots(count: number, index: number, breakBefore: (i: number) => boolean): WheelSlot[] {
  return [-2, -1, 0, 1, 2].map((offset) => {
    const i = index + offset, here = i >= 0 && i < count;
    const above = offset > -2 && i - 1 >= 0 && i - 1 < count;
    return { index: here ? i : null, offset, lineBefore: here && above && breakBefore(i) };
  });
}

/** The part of a unit booklet that holds a page (1-based), or -1. */
export function sectionAt(sections: BookletSection[], page: number) {
  return sections.findIndex((s) => page >= s.from && page < s.from + s.pages);
}

/** The first page of the part `step` parts on from the one holding `page`, kept within the booklet. */
export function lessonStep(sections: BookletSection[], page: number, step: number) {
  const i = sectionAt(sections, page);
  if (i < 0) return page;
  return sections[Math.max(0, Math.min(sections.length - 1, i + step))].from;
}

/** True when page `page` (1-based) starts a new part of the booklet, so the page wheel draws a line above it. */
export const startsSection = (sections: BookletSection[] | undefined, page: number) => !!sections?.some((s) => s.from === page && page > 1);
