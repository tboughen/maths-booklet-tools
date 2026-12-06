import type { Booklet } from "./booklet";

/**
 * Splitting a unit into parts (BOOKLET-STANDARD N33, Tim 25 November 2026: the school copier finishers
 * staple at most 60 sides, Tim 6 December 2026; it was 64 until then) and checking each part's own topic pages (Tim 29 November 2026: the split is decided
 * before any lesson is built, and each part's Know it and Do it cover only its own lessons).
 */

/** A part: lessons from..to (0-based, inclusive) and its printed sides, topic pages included. */
export interface UnitPart {
  from: number;
  to: number;
  sides: number;
}
export interface UnitSplit {
  parts: UnitPart[];
  /** Why no split works, or what the teacher should know about the one chosen. Empty when all is well. */
  problems: string[];
}

/** The cover, topic introduction, Know it and Do it (N30). */
export const TOPIC_PAGES = 4;
/** Every lesson is eight sides (N30), so a unit's split is known from its lesson list alone. */
export const LESSON_SIDES = 8;

/**
 * The parts a unit prints as. One part when the whole unit fits; otherwise the fewest parts that
 * each fit, cut only at the marked topic breaks, and of those the most even. breaks holds the
 * 0-based lessons a topic break FOLLOWS (A4: break after lesson index 3, so lessons 0 to 3 and 4 to 9).
 * With no breaks marked any lesson boundary may be used, and that is reported as a problem.
 */
export function planUnitParts(lessonSides: number[], o: { breaks?: number[]; maxSides?: number; topicPages?: number } = {}): UnitSplit {
  const max = o.maxSides ?? 60;
  const extra = o.topicPages ?? TOPIC_PAGES;
  const n = lessonSides.length;
  if (!n) return { parts: [], problems: ["The unit has no lessons."] };
  const sidesOf = (from: number, to: number) => extra + lessonSides.slice(from, to + 1).reduce((a, b) => a + b, 0);
  const whole = sidesOf(0, n - 1);
  if (whole <= max) return { parts: [{ from: 0, to: n - 1, sides: whole }], problems: [] };
  const problems: string[] = [];
  const marked = o.breaks ?? [];
  const bad = marked.filter((b) => !Number.isInteger(b) || b < 0 || b >= n - 1);
  if (bad.length) problems.push(`A topic break must follow one lesson and come before another: ${bad.join(", ")} is not between two lessons.`);
  const cuts = (marked.length ? [...new Set(marked)].filter((b) => !bad.includes(b)) : Array.from({ length: n - 1 }, (_, i) => i)).sort((a, b) => a - b);
  if (!marked.length) problems.push(`The unit has ${whole} sides, more than ${max}, and no topic break is marked. The split below uses the most even lesson break: mark the unit's topic breaks to choose a natural one.`);
  if (cuts.length > 24) return { parts: [], problems: [...problems, `The unit has ${n} lessons and too many possible breaks to try: mark its topic breaks.`] };
  let best: { parts: UnitPart[]; spread: number; top: number } | null = null;
  for (let mask = 1; mask < 1 << cuts.length; mask++) {
    const at = cuts.filter((_, i) => mask & (1 << i));
    const parts: UnitPart[] = [];
    let from = 0;
    for (const c of [...at, n - 1]) {
      parts.push({ from, to: c, sides: sidesOf(from, c) });
      from = c + 1;
    }
    if (parts.some((p) => p.sides > max)) continue;
    const sizes = parts.map((p) => p.sides);
    const spread = Math.max(...sizes) - Math.min(...sizes);
    const top = Math.max(...sizes);
    if (!best || parts.length < best.parts.length || (parts.length === best.parts.length && (spread < best.spread || (spread === best.spread && top < best.top)))) best = { parts, spread, top };
  }
  if (!best) return { parts: [], problems: [...problems, `No split at the marked topic breaks keeps every part within ${max} sides. Mark another topic break.`] };
  if (best.parts.length > 9) return { parts: [], problems: [...problems, `The unit would need ${best.parts.length} parts; a unit prints in at most 9.`] };
  return { parts: best.parts, problems };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * What is wrong with one part's own topic pages (N33). An earlier part's Know it and Do it must be its
 * own, not the whole unit's, and no part's topic pages may name a lesson after the part's last one
 * (nothing later is taught yet). The topic introduction must be the unit's, word for word.
 */
export function partPageProblems(unit: Booklet, part: Booklet): string[] {
  const u = unit.document, p = part.document;
  if (!p.part) return [];
  const out: string[] = [];
  const label = u.code.trim() ? `${u.code.trim()}${"abcdefghi"[p.part.n - 1]}` : `Piece ${p.part.n}`;
  const first = p.firstLessonNumber, last = first + p.lessons.length - 1;
  if (p.part.n < p.part.of) {
    if (!p.retrieval) out.push(`${label} has no Know it page of its own. Write one for lessons ${first} to ${last} only.`);
    else if (same(p.retrieval, u.retrieval)) out.push(`${label}'s Know it page is the whole unit's. Write one for lessons ${first} to ${last} only.`);
    if (!p.revision) out.push(`${label} has no Do it page of its own. Write one for lessons ${first} to ${last} only.`);
    else if (same(p.revision, u.revision)) out.push(`${label}'s Do it page is the whole unit's. Write one for lessons ${first} to ${last} only.`);
  }
  // Lessons printed after this part: by number ("Lesson 7") and by code ("A4.07").
  const laterCodes = u.lessons.slice(last - u.firstLessonNumber + 1).map((l) => (l as { code?: string }).code ?? "").filter(Boolean);
  const named = (what: string, value: unknown) => {
    const text = JSON.stringify(value ?? "");
    // "Lesson 7", and every number of "Lessons 3 to 7", "Lessons 2, 4 and 5".
    const numbers = [...text.matchAll(/\bLessons? (\d+(?:\s*(?:,|and|to|-|–)\s*\d+)*)/gi)].flatMap((m) => m[1].match(/\d+/g)!.map(Number)).filter((k) => k > last);
    const codes = laterCodes.filter((c) => new RegExp(`(^|[^\\w.])${c.replace(/\./g, "\\.")}(?![\\w.]*\\d)`).test(text));
    if (numbers.length || codes.length) out.push(`${label}'s ${what} names a later lesson (${[...new Set(numbers.map((k) => `lesson ${k}`)), ...codes].join(", ")}). Nothing after lesson ${last} is taught yet.`);
  };
  named("Know it page", p.retrieval);
  named("Do it page", p.revision);
  if (u.intro && p.intro && (!same({ ...u.intro, highlight: [], lessons: [] }, { ...p.intro, highlight: [], lessons: [] }) || p.intro.lessons.length !== (u.intro.lessons.length || u.lessons.length)))
    out.push(`${label}'s topic introduction differs from the unit's. Every part prints the same whole-unit introduction, with its own lessons highlighted.`);
  return out;
}
