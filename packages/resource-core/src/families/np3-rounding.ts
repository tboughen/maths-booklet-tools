/**
 * NP3 rounding and estimating families (Year 7, Checking, approximating and estimating; engine-first NP3, 12 Dec 2026):
 * NP3.08 nearest 10, 100 and 1000, NP3.09 nearest whole number, NP3.11 decimal places, NP3.12 one significant figure,
 * NP3.13 estimating by rounding to one significant figure.
 *
 * School method (Hanley Castle scheme, NP3 unit plan): round on a number line between the two rounding points; a
 * number that is halfway rounds up (taught, and named in the level, never printed on a card). Every number line is
 * the number line tool's (packages/number-line-core), 8 cm wide so it fits a booklet column. The pupil copy never
 * shows where the number is: the pupil marks it, and its place is a hidden solution point printed only on the answers
 * copy. Think backwards: "which numbers round to 400?" (pick from five), the missing digit (NP3.09 missing piece),
 * and find the mistake (a pupil's answer to judge and correct). NP3.13 estimates, checks a given answer and finds the
 * wrong line of an estimate.
 *
 * Template options, as the A4 families (./a4-helpers.ts):
 * - `help`: "full" (the default: the number line with the two rounding points and the halfway point labelled; for an
 *   estimate, a prompt to round each number and a blank for each rounding), "frame" (the line with the rounding points
 *   and the halfway point left as blanks; for an estimate, the rounding blanks only), "none" (working space only).
 * - `form`: "card" (the default: "Round 3472 to the nearest 100") or "part" ("3472 to the nearest 100", or only the
 *   calculation, so a booklet instruction can ask it). Families whose question is a whole story print the same card in
 *   both forms.
 * The values, key and answer of a seed never change with `help` or `form`.
 *
 * Exact numbers: every value is a whole number m over a power of ten (no floating-point arithmetic in an answer).
 * Answers round by place value (the digit after the rounding place, carrying 9s); checks round again by the
 * number line tool's own positions (which end is nearer the number), or by fractions (engine/fraction.ts).
 *
 * Year 7 limits (unit-info "later"): no negative numbers, no fractions, no bounds or error intervals, no rounding to
 * more than one significant figure, no calculator, never dividing by a decimal. Every line asks the tool for thousands
 * gaps (groupThousands: 40 000, as the text prints it) and, on a decimal-places line, for labels to the target number
 * of places (labelDecimals: 22.0, 24.30, 8.560), so both rounding points are always labelled as the answer writes them.
 * Five-digit numbers come only in 1 sf rounding (NP3.12); the other families keep four-digit labels.
 */
import type { FamilyLevel, Features, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { add as fAdd, div as fDiv, frac, mul as fMul, sub as fSub, type Fraction } from "../engine/fraction";
import type { Card } from "../schema";
import { create as createLine, labelKey, position } from "../../../number-line-core/src/index";
import { checkA4Template, formOf, helpOf, starterOf } from "./a4-helpers";
import { card, diagram, text, working } from "./gm8-helpers";

type Item = Card["items"][number];

/* ------------------------------------------------------------------------------------------------------------ */
/* Exact decimals                                                                                               */
/* ------------------------------------------------------------------------------------------------------------ */

/** The number m / 10^dp, m a whole number at least 0. */
export type Dec = { m: number; dp: number };
const P10 = (k: number) => 10 ** k;
const NB = " ";
const LINE_CM = 8;
/** A list in an answer: a comma and a wide gap (booklet rule N47). */
const LIST_GAP = ",   ";
const NAMES = ["Kai", "Mia", "Dev", "Amy", "Sam", "Zara", "Leo", "Ava"] as const;

/** The digits with exactly `shown` decimal places ("3.40"); shown must be at least dp. */
function digitsOf(d: Dec, shown = d.dp): string {
  if (shown < d.dp) throw new Error("digitsOf: fewer places than the number has.");
  const s = String(d.m * P10(shown - d.dp)).padStart(shown + 1, "0");
  return shown ? `${s.slice(0, s.length - shown)}.${s.slice(s.length - shown)}` : s;
}
/** The plain number with no trailing zeros ("3.4", "3400"). */
const canon = (d: Dec) => {
  const s = digitsOf(d);
  return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
};
/** Text with a non-breaking space between thousands in a whole part of five or more digits (40 000). */
function group(s: string): string {
  const [w, f] = s.split(".");
  const g = w.length > 4 ? w.replace(/\B(?=(\d{3})+(?!\d))/g, NB) : w;
  return f !== undefined ? `${g}.${f}` : g;
}
/** A Dec from plain text ("3.40" keeps its two places). */
function fromText(s: string): Dec {
  const [w, f = ""] = s.split(".");
  return { m: Number(w + f), dp: f.length };
}
/** The same value at `k` places (k at least dp). */
const atScale = (d: Dec, k: number) => d.m * P10(k - d.dp);
const decValue = (d: Dec) => d.m / P10(d.dp);
const shown = (d: Dec) => group(digitsOf(d));
const decFrac = (d: Dec): Fraction => frac(d.m, P10(d.dp));
/** A fraction whose denominator divides a power of ten, as decimal text with no trailing zeros. */
function fracText(f: Fraction): string {
  for (let s = 0; s <= 9; s++) {
    const top = f.n * P10(s);
    if (top % f.d === 0) return canon({ m: top / f.d, dp: s });
  }
  throw new Error("Not a terminating decimal.");
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Rounding two ways                                                                                            */
/* ------------------------------------------------------------------------------------------------------------ */

/**
 * Rounds by place value (the answer's way): keep the digits up to the rounding place (10^p), look at the next digit,
 * and add one to the rounding digit if it is 5 or more, carrying through 9s. p = 2 is the nearest 100, p = 0 the
 * nearest whole number, p = −1 one decimal place. The answer keeps −p decimal places (3.96 to 1 dp is 4.0).
 */
export function roundByDigits(s: string, p: number): string {
  const [w0, f = ""] = s.split(".");
  const w = "00000" + w0;
  const all = (w + f + "00000").split("").map(Number);
  const point = w.length;
  const keep = point - 1 - p;
  const out = all.slice(0, keep + 1);
  if (all[keep + 1] >= 5) {
    let i = keep;
    while (out[i] === 9) { out[i] = 0; i--; }
    out[i] += 1;
  }
  let whole: string, decimals = "";
  if (p >= 0) whole = out.join("") + "0".repeat(p);
  else { whole = out.slice(0, point).join(""); decimals = out.slice(point).join(""); }
  whole = whole.replace(/^0+(?=\d)/, "");
  return decimals ? `${whole}.${decimals}` : whole;
}
/** The place of the first significant figure by reading the digits (0.0372 → −2, 4721 → 3). */
export function sfPlaceByDigits(s: string): number {
  const [w, f = ""] = s.split(".");
  const ww = w.replace(/^0+/, "");
  if (ww) return ww.length - 1;
  const i = f.search(/[1-9]/);
  if (i < 0) throw new Error("Zero has no significant figure.");
  return -(i + 1);
}
/** The same place by comparing with powers of ten: the largest p with 10^p ≤ the number. */
export function sfPlaceByValue(d: Dec): number {
  for (let p = 7; p >= -8; p--) if (p + d.dp >= 0 ? d.m >= P10(p + d.dp) : true) return p;
  throw new Error("No place found.");
}
/** The two rounding points either side of the number (the lower one at or below it), at a scale holding both. */
export function roundingPoints(d: Dec, p: number): { L: Dec; U: Dec; k: number; u: number } {
  const k = Math.max(d.dp, -p, 0), N = atScale(d, k), u = P10(p + k);
  const L = Math.floor(N / u) * u;
  return { L: { m: L, dp: k }, U: { m: L + u, dp: k }, k, u };
}
/**
 * A plain number line from a to b, ten small steps between rounding points, labels every five steps. `places`: the
 * labels keep that many decimal places (the rounding points written to the target accuracy, 22.0 and 22.1).
 */
function lineSpec(a: Dec, b: Dec, step: Dec, places = 0) {
  return { axis: { minimum: canon(a), maximum: canon(b), step: canon(step), labelEvery: 5, variable: "", minorTicks: true, groupThousands: true, ...(places ? { labelDecimals: places } : {}) }, widthCm: LINE_CM };
}
/** The step of a rounding line: a tenth of the gap between the rounding points. */
const tenth = (u: number, k: number): Dec => ({ m: u, dp: k + 1 });
/**
 * Rounds by the number line tool (the check's way): draws the line between the two rounding points and asks the
 * tool where the number and the two ends are. The nearer end is the answer; exactly halfway goes up.
 */
export function roundByLine(d: Dec, p: number, sf = false): string {
  const { L, U, k, u } = roundingPoints(d, p);
  const doc = createLine(lineSpec(L, U, tenth(u, k))).document;
  const x = position(doc, canon(d)), xl = position(doc, canon(L)), xu = position(doc, canon(U));
  if (x < xl - 1e-9 || x > xu + 1e-9) throw new Error("The number is not between its rounding points.");
  const near = x - xl < xu - x - 1e-6 ? L : U;
  const places = Math.max(0, -p);
  const s = digitsOf({ m: near.m / P10(k - places), dp: places });
  return sf ? canon(fromText(s)) : s;
}
/** Rounded by place value, as booklet text (sf answers drop trailing zeros: 0.96 to 1 sf is 1). */
const roundText = (d: Dec, p: number, sf: boolean) => {
  const s = roundByDigits(digitsOf(d), p);
  return sf ? canon(fromText(s)) : s;
};
const isHalfway = (d: Dec, p: number) => { const { L, k, u } = roundingPoints(d, p); return 2 * (atScale(d, k) - L.m) === u; };
const isMultiple = (d: Dec, p: number) => { const { L, k } = roundingPoints(d, p); return atScale(d, k) === L.m; };
/** Rounds up to a point that is a multiple of ten rounding units (2970 → 3000, 3.96 → 4.0, 96 → 100). */
const crosses = (d: Dec, p: number) => {
  const { U, u } = roundingPoints(d, p);
  return fromText(roundByDigits(digitsOf(d), p)).m !== 0 && roundsUp(d, p) && U.m % (10 * u) === 0;
};
const roundsUp = (d: Dec, p: number) => { const { L, k, u } = roundingPoints(d, p); return 2 * (atScale(d, k) - L.m) >= u; };
/** Rounding twice (to the next place first) gives a different answer: 4648 → 4650 → 4700. */
const twiceDiffers = (d: Dec, p: number) => roundByDigits(roundByDigits(digitsOf(d), p - 1), p) !== roundByDigits(digitsOf(d), p);
/** The rounded decimal ends in 0 (3.96 → 4.0, 5.03 → 5.0): the zero must be kept. */
const endsInZero = (d: Dec, p: number) => p < 0 && roundByDigits(digitsOf(d), p).endsWith("0");
/** Trailing zeros in the decimal part are never written in a question number. */
const tidyDec = (d: Dec) => d.dp === 0 || d.m % 10 !== 0;

/** "the nearest 100", "the nearest whole number", "1 decimal place", "1 significant figure". */
function placeWords(p: number, sf: boolean): string {
  if (sf) return "1 significant figure";
  if (p > 0) return `the nearest ${P10(p)}`;
  if (p === 0) return "the nearest whole number";
  return `${-p} decimal place${p === -1 ? "" : "s"}`;
}
const placeFeature = (p: number, sf: boolean) => (sf ? `sf${p}` : p > 0 ? String(P10(p)) : p === 0 ? "whole" : `${-p}dp`);

/* ------------------------------------------------------------------------------------------------------------ */
/* Card pieces                                                                                                  */
/* ------------------------------------------------------------------------------------------------------------ */

const answerRow = (answer: string, prefix = ""): Item => ({ type: "answerLine", prefix, suffix: "", answer, inline: false }) as unknown as Item;
const shortAnswer = (answer: string): Item => ({ type: "answerLine", prefix: "", suffix: "", answer, inline: true }) as unknown as Item;
const rowOf = (cells: string[]): Item => ({ type: "table", rows: [cells.map((t) => ({ text: t, state: "supplied" }))] }) as unknown as Item;

/**
 * The decimal places a line's labels keep: the target's on a decimal-places line (24.30 to 2 decimal places), none
 * for 1 sf, whose answers drop trailing zeros (0.96 to 1 sf is 1).
 */
const labelPlaces = (p: number, keepZeros: boolean) => (keepZeros && p < 0 ? -p : 0);
/**
 * The rounding line for one number. The pupil copy never shows where the number is: its place is a hidden solution
 * point that only the answers copy prints. "full": the two rounding points and the halfway point labelled; "frame":
 * all three left as blanks for the pupil (the answers copy prints their values). The pupil marks the number.
 */
function roundingLine(d: Dec, p: number, help: "full" | "frame", keepZeros = true): Item {
  const { L, U, k, u } = roundingPoints(d, p);
  const spec = lineSpec(L, U, tenth(u, k), labelPlaces(p, keepZeros));
  const mid: Dec = { m: (L.m * 2 + u) * 5, dp: k + 1 };
  const blanks = help === "frame" ? { [labelKey(canon(L))]: "answer-line", [labelKey(canon(U))]: "answer-line", [labelKey(canon(mid))]: "answer-line" } : {};
  return diagram("number-line", {
    ...spec,
    solution: { kind: "points", id: "n", points: [{ id: "n", value: canon(d), included: true }] },
    teaching: { solutionVisible: false, labels: blanks },
  });
}
/** The line around a rounded value T: T − 1 unit to T + 1 unit, the halfway points labelled ("full") or blank. */
function aroundLine(T: Dec, p: number, help: "full" | "frame", keepZeros = true): Item {
  const k = Math.max(T.dp, -p, 0), u = P10(p + k), t = atScale(T, k);
  const spec = lineSpec({ m: t - u, dp: k }, { m: t + u, dp: k }, tenth(u, k), labelPlaces(p, keepZeros));
  const lo: Dec = { m: (2 * t - u) * 5, dp: k + 1 }, hi: Dec = { m: (2 * t + u) * 5, dp: k + 1 };
  const blanks = help === "frame" ? { [labelKey(canon(lo))]: "answer-line", [labelKey(canon(hi))]: "answer-line" } : {};
  return diagram("number-line", help === "frame" ? { ...spec, teaching: { labels: blanks } } : spec);
}

type Level<V> = FamilyLevel & { draw(r: Random): V | null };
const levelsOf = <V>(ls: Level<V>[]): FamilyLevel[] => ls.map(({ level, name, adds }) => ({ level, name, adds }));
const drawFrom = <V>(ls: Level<V>[], r: Random, level: number) => ls[level - 1].draw(r);
/** A whole number from lo to hi, or a decimal with dp places in that range. */
const decIn = (r: Random, lo: number, hi: number, dp: number): Dec => ({ m: r.int(Math.round(lo * P10(dp)), Math.round(hi * P10(dp))), dp });

/* ------------------------------------------------------------------------------------------------------------ */
/* Round a number                                                                                               */
/* ------------------------------------------------------------------------------------------------------------ */

export type RoundValues = { n: Dec; p: number; sf: boolean };
type RoundLevel = Level<RoundValues> & { rule(v: RoundValues): string[] };
const roundCase = (v: RoundValues) =>
  isHalfway(v.n, v.p) ? "halfway" : crosses(v.n, v.p) ? "boundary" : endsInZero(v.n, v.p) ? "zero" : twiceDiffers(v.n, v.p) ? "twice" : "plain";

function roundFamily(id: string, objective: string, title: string, sf: boolean, levels: RoundLevel[]): QuestionFamily<RoundValues> {
  return {
    id, version: 1, objective, title, levels: levelsOf(levels),
    draw: (r, level) => drawFrom(levels, r, level),
    problems(v, level) {
      const out = [...levels[level - 1].rule(v)];
      if (!tidyDec(v.n)) out.push("A decimal never ends in 0.");
      if (v.n.m <= 0) out.push("The number is positive.");
      if (sf && (sfPlaceByDigits(digitsOf(v.n)) !== v.p || sfPlaceByValue(v.n) !== v.p)) out.push("The place is the first significant figure's.");
      if (isMultiple(v.n, v.p)) out.push("The number needs rounding (it is not already rounded).");
      const ans = fromText(roundText(v.n, v.p, sf));
      if (ans.m === 0) out.push("The answer is not 0.");
      if (decValue(roundingPoints(v.n, v.p).U) >= (sf ? 100_000 : 10_000)) out.push(sf ? "The line's labels have at most five digits." : "The line's labels have at most four digits.");
      return out;
    },
    answer: (v) => group(roundText(v.n, v.p, v.sf)),
    check: (v) => group(roundByLine(v.n, v.p, v.sf)),
    key: (v) => `${canon(v.n)}:${v.p}`,
    features: (v): Features => ({ place: placeFeature(v.p, v.sf), case: roundCase(v), dp: v.n.dp }),
    card(v, template) {
      const help = helpOf(template), words = placeWords(v.p, v.sf), num = shown(v.n);
      const items: Item[] = [text(formOf(template) === "part" ? `${num} to ${words}` : `Round ${num} to ${words}.`)];
      if (help === "full") items.push(text(`Mark ${num} on the line.`), roundingLine(v.n, v.p, "full", !sf));
      if (help === "frame") items.push(text(`Write the rounding points and halfway. Mark ${num} on the line.`), roundingLine(v.n, v.p, "frame", !sf));
      if (help === "none") items.push(working(12));
      items.push(shortAnswer(group(roundText(v.n, v.p, v.sf))));
      return card(items);
    },
    checkTemplate: checkA4Template,
  };
}

/**
 * A whole number exactly halfway (p = 1 to 3), or just below a multiple of ten rounding units (p = 1 or 2: 2996 to
 * the nearest 10, 2970 to the nearest 100). The nearest 1000 has only eight halfway numbers under 10 000 (lines keep
 * four-digit labels), so it comes up least, and the wider pools (998 and 98 halfway numbers, 396 and 441 boundary
 * numbers) carry the level, so a sheet seldom repeats.
 */
function halfwayOrBoundary(r: Random): { n: Dec; p: number } {
  if (r.chance(0.5)) {
    const p = r.pick([1, 1, 1, 1, 2, 2, 2, 3]), u = P10(p);
    return { n: { m: r.int(1, p === 3 ? 8 : p === 2 ? 98 : 998) * u + u / 2, dp: 0 }, p };
  }
  const p = r.int(1, 2), u = P10(p);
  return { n: { m: r.int(1, p === 2 ? 9 : 99) * 10 * u - r.int(1, u / 2 - 1), dp: 0 }, p };
}
const plainRule = (v: RoundValues) => [
  ...(isHalfway(v.n, v.p) ? ["Halfway numbers wait for their own level."] : []),
  ...(crosses(v.n, v.p) ? ["Rounding up across a boundary waits for its own level."] : []),
];
const at = (n: Dec, p: number, sf = false): RoundValues => ({ n, p, sf });

export const np308Round = roundFamily("np3.08-round", "NP3.08", "Round to the nearest 10, 100 or 1000", false, [
  { level: 1, name: "Nearest 10", adds: "Round a three- or four-digit whole number to the nearest 10 on a line between two multiples of 10.",
    draw: (r) => at({ m: r.chance(0.7) ? r.int(101, 999) : r.int(1001, 9999), dp: 0 }, 1), rule: plainRule },
  { level: 2, name: "Nearest 100", adds: "Round to the nearest 100: the rounding points are multiples of 100 and keep their zeros.",
    draw: (r) => at({ m: r.chance(0.5) ? r.int(101, 999) : r.int(1001, 9999), dp: 0 }, 2), rule: plainRule },
  { level: 3, name: "Nearest 1000", adds: "Round a four-digit number to the nearest 1000.",
    draw: (r) => at({ m: r.int(1001, 9999), dp: 0 }, 3), rule: plainRule },
  { level: 4, name: "Halfway and across a boundary", adds: "Exactly halfway rounds up (450 to 500); rounding up can change the next digit too (2970 to 3000).",
    draw(r) {
      const v = halfwayOrBoundary(r);
      return at(v.n, v.p);
    },
    rule: (v) => (isHalfway(v.n, v.p) || crosses(v.n, v.p) ? [] : ["The number is halfway or rounds up across a boundary."]) },
  { level: 5, name: "Decimals to the nearest 10 or 100", adds: "A number with one decimal place, rounded to the nearest 10 or 100: the same rounding points.",
    draw: (r) => (r.chance(0.5) ? at(decIn(r, 10.1, 999.9, 1), 1) : at(decIn(r, 100.1, 999.9, 1), 2)), rule: plainRule },
]);

export const np309Round = roundFamily("np3.09-round", "NP3.09", "Round to the nearest whole number", false, [
  { level: 1, name: "One decimal place", adds: "A number with one decimal place, on a line between two whole numbers.",
    draw: (r) => at(r.chance(0.5) ? decIn(r, 1.1, 99.9, 1) : decIn(r, 100.1, 999.9, 1), 0), rule: plainRule },
  { level: 2, name: "Two decimal places", adds: "Two decimal places: only the tenths digit decides (3.49 rounds to 3, never 4).",
    draw: (r) => at(r.chance(0.4) ? { m: r.int(1, 99) * 100 + 40 + r.int(5, 9), dp: 2 } : decIn(r, 1.01, 99.99, 2), 0), rule: plainRule },
  { level: 3, name: "Halfway and up to the next ten", adds: "Exactly .5 rounds up, and rounding up can reach the next ten (9.7 to 10, 99.6 to 100).",
    draw(r) {
      if (r.chance(0.5)) return at({ m: r.int(1, 999) * 10 + 5, dp: 1 }, 0);
      // Up to any multiple of 10 from 10 to 990: 9.5 to 10, 99.7 to 100, 39.96 to 40.
      const ten = r.int(1, 99) * 10;
      return r.chance(0.5) ? at({ m: ten * 10 - r.int(1, 5), dp: 1 }, 0) : at({ m: ten * 100 - r.int(1, 49), dp: 2 }, 0);
    },
    rule: (v) => (isHalfway(v.n, v.p) || crosses(v.n, v.p) ? [] : ["The number is halfway or rounds up to the next ten."]) },
]);

export const np311Round = roundFamily("np3.11-round", "NP3.11", "Round to a given number of decimal places", false, [
  { level: 1, name: "One decimal place", adds: "Round a number with two or three decimal places to 1 decimal place.",
    draw: (r) => at(decIn(r, 0.11, 49.999, r.chance(0.7) ? 2 : 3), -1), rule: (v) => [...plainRule(v), ...(endsInZero(v.n, v.p) ? ["Answers ending in 0 wait for their own level."] : [])].filter((s) => !s.startsWith("Halfway")) },
  { level: 2, name: "Two decimal places", adds: "Round a number with three decimal places to 2 decimal places.",
    draw: (r) => at(decIn(r, 0.101, 49.999, 3), -2), rule: (v) => [...plainRule(v), ...(endsInZero(v.n, v.p) ? ["Answers ending in 0 wait for their own level."] : [])].filter((s) => !s.startsWith("Halfway")) },
  { level: 3, name: "Keep the zero", adds: "The rounded number ends in 0, which stays: 3.96 to 1 decimal place is 4.0.",
    draw(r) {
      const p = r.chance(0.5) ? -1 : -2;
      return at(decIn(r, 0.11, 49.999, p === -1 ? (r.chance(0.6) ? 2 : 3) : 3), p);
    },
    rule: (v) => (endsInZero(v.n, v.p) ? [] : ["The rounded number ends in 0."]) },
  { level: 4, name: "Three decimal places", adds: "Round a number with four decimal places to 3 decimal places.",
    draw: (r) => at(decIn(r, 0.1001, 19.9999, 4), -3), rule: (v) => [...plainRule(v), ...(endsInZero(v.n, v.p) ? ["Answers ending in 0 wait for their own level."] : [])].filter((s) => !s.startsWith("Halfway")) },
]);

/** 1 sf values: the place is the number's first significant figure. */
const sfAt = (n: Dec): RoundValues => at(n, sfPlaceByValue(n), true);
const sfPlain = (v: RoundValues) => (crosses(v.n, v.p) ? ["Rounding up to a new power of ten waits for its own level."] : []);
export const np312Round = roundFamily("np3.12-round", "NP3.12", "Round to 1 significant figure", true, [
  { level: 1, name: "Whole numbers", adds: "A whole number of two to five digits: find the first non-zero digit, then the line (47 213 to 50 000).",
    draw: (r) => sfAt({ m: r.pick([() => r.int(11, 99), () => r.int(101, 999), () => r.int(1001, 9999), () => r.int(1001, 9999), () => r.int(10_001, 99_999)])(), dp: 0 }), rule: sfPlain },
  { level: 2, name: "Decimals over 1", adds: "A decimal over 1 (27.6 to 30, 3.72 to 4).",
    draw: (r) => sfAt(r.chance(0.5) ? decIn(r, 1.01, 9.99, r.chance(0.5) ? 1 : 2) : decIn(r, 10.1, 99.9, 1)), rule: (v) => [...sfPlain(v), ...(decValue(v.n) < 1 ? ["The number is over 1."] : [])] },
  { level: 3, name: "Decimals under 1", adds: "A decimal under 1: zeros before the first non-zero digit are not significant (0.037 to 0.04).",
    draw: (r) => sfAt(r.chance(0.5) ? { m: r.int(101, 999), dp: 3 } : r.chance(0.5) ? { m: r.int(11, 99), dp: 2 } : { m: r.int(11, 99), dp: 3 }),
    rule: (v) => [...sfPlain(v), ...(decValue(v.n) >= 1 ? ["The number is under 1."] : [])] },
  { level: 4, name: "Up to the next power of ten", adds: "Rounding up gains a digit: 96 to 100, 9.7 to 10, 0.97 to 1.",
    draw(r) {
      // A number just below a power of ten 10^q, with one or two figures after its first: 96, 9.7, 0.97, 0.096, 963,
      // 0.982. Two extra figures carry the level (245 numbers), so a sheet seldom repeats.
      const q = r.int(-1, 3), p = q - 1, e = r.chance(0.8) ? 2 : 1, k = Math.max(0, e - p);
      const off = r.int(1, e === 1 ? 5 : 49);
      return sfAt(fromText(canon({ m: P10(q + k) - off * P10(p - e + k), dp: k })));
    },
    rule: (v) => (crosses(v.n, v.p) ? [] : ["Rounding up reaches the next power of ten."]) },
]);

/* ------------------------------------------------------------------------------------------------------------ */
/* Which numbers round to ... ? and the missing digit                                                           */
/* ------------------------------------------------------------------------------------------------------------ */

export type RoundsToValues =
  | { kind: "pick"; T: Dec; p: number; sf: boolean; list: Dec[]; halfway: boolean }
  | { kind: "digit"; n: Dec; p: number; box: number };

/** The candidates of a pick list that round to T, in the order printed (place-value rounding). */
const pickAnswer = (v: Extract<RoundsToValues, { kind: "pick" }>, how: (d: Dec, p: number, sf: boolean) => string) =>
  v.list.filter((d) => canon(fromText(how(d, v.sf ? sfPlaceByValue(d) : v.p, v.sf))) === canon(v.T)).map(shown);
/** The digits of the number with the box in place of one digit. */
const boxed = (v: Extract<RoundsToValues, { kind: "digit" }>) => { const s = group(digitsOf(v.n)); const i = boxIndex(s, v.box); return s.slice(0, i) + "□" + s.slice(i + 1); };
/** The index in the printed text of the box-th digit (counting digits only). */
function boxIndex(s: string, box: number): number {
  let seen = -1;
  for (let i = 0; i < s.length; i++) if (/\d/.test(s[i]) && ++seen === box) return i;
  throw new Error("No such digit.");
}
/** The digit index (digits only, from the left) of the rounding place 10^p in the number's digits. */
const placeDigit = (d: Dec, p: number) => digitsOf(d).split(".")[0].length - 1 - p;
const digitTarget = (v: Extract<RoundsToValues, { kind: "digit" }>) => roundByDigits(digitsOf(v.n), v.p);

/** halfway: true puts both halfway numbers in the list, "one" exactly one of them (picked at random). */
type PickPlan = { p: number; sf?: boolean; T: Dec; extra: 1 | 2; halfway?: boolean | "one"; decoy?: boolean };
/**
 * Five numbers near T. Half of them sit close to the halfway points (the ones pupils get wrong), the rest anywhere
 * between T − 1 unit and T + 1 unit. A halfway level puts both halfway numbers in; a decoy is a number ten times too
 * big or small (1 sf: 3920 does not round to 400).
 */
function drawPick(r: Random, plan: PickPlan): RoundsToValues {
  const K = Math.max(0, plan.extra - plan.p, plan.T.dp), step = P10(plan.p + K - plan.extra), u = P10(plan.p + K), t = atScale(plan.T, K);
  const half = [t - u / 2, t + u / 2];
  const near = () => r.pick(half) + r.pick([-1, 1]) * r.int(1, Math.max(1, Math.floor(u / 5 / step))) * step;
  const any = () => t - u + r.int(1, Math.floor((2 * u) / step) - 1) * step;
  const nums: number[] = plan.halfway === true ? [...half] : plan.halfway === "one" ? [r.pick(half)] : [];
  while (nums.length < 5) {
    const x = nums.length % 2 ? near() : any();
    if (x <= t - u || x >= t + u || x % u === 0 || nums.includes(x) || (plan.halfway !== true && half.includes(x))) continue;
    nums.push(x);
  }
  let list = r.shuffle(nums).map((m) => fromText(canon({ m, dp: K })));
  if (plan.decoy) {
    const i = r.int(0, 4), d = list[i];
    list = list.map((x, j) => (j === i ? { m: d.m * (d.dp ? 1 : 10), dp: d.dp ? d.dp - 1 : 0 } : x)).map((x) => fromText(canon(x)));
  }
  return { kind: "pick", T: plan.T, p: plan.p, sf: !!plan.sf, list, halfway: !!plan.halfway };
}
/** A number with its rounding-place digit boxed: "2□.6 rounded to the nearest whole number is 25". */
function drawDigit(n: Dec, p: number): RoundsToValues {
  return { kind: "digit", n, p, box: placeDigit(n, p) };
}

function roundsToFamily(id: string, objective: string, title: string, levels: Level<RoundsToValues>[]): QuestionFamily<RoundsToValues> {
  return {
    id, version: 1, objective, title, levels: levelsOf(levels), starterForm: true,
    draw: (r, level) => drawFrom(levels, r, level),
    problems(v) {
      const out: string[] = [];
      if (v.kind === "pick") {
        const right = pickAnswer(v, (d, p, sf) => roundText(d, p, sf)).length;
        if (right < 2 || right > 3) out.push("Two or three of the five numbers round to it.");
        if (new Set(v.list.map(canon)).size !== 5) out.push("The five numbers are different.");
        if (v.list.some((d) => d.m === 0 || isMultiple(d, v.sf ? sfPlaceByValue(d) : v.p))) out.push("No number is already rounded.");
        if (v.list.some((d) => decValue(d) >= 10_000)) out.push("Numbers have at most four digits.");
        const T = v.T;
        if (v.sf && !/^[2-9]/.test(canon(T).replace(/^[0.]+/, ""))) out.push("A 1 sf target starts 2 to 9, so the numbers either side have the same number of digits.");
        if (decValue(T) + P10(v.p) >= 10_000) out.push("The line's labels have at most four digits.");
      } else {
        if (!tidyDec(v.n)) out.push("A decimal never ends in 0.");
        if (v.box === 0) out.push("The box is never the first digit.");
        const t = fromText(digitTarget(v));
        if (t.m === 0) out.push("The rounded number is not 0.");
      }
      return out;
    },
    answer(v) {
      if (v.kind === "pick") return pickAnswer(v, (d, p, sf) => roundText(d, p, sf)).join(LIST_GAP);
      return digitsOf(v.n).replace(".", "")[v.box];
    },
    check(v) {
      if (v.kind === "pick") return pickAnswer(v, (d, p, sf) => roundByLine(d, p, sf)).join(LIST_GAP);
      // Try every digit in the box: exactly one must round to the given number on the number line.
      const s = digitsOf(v.n), i = boxIndex(s, v.box), target = digitTarget(v);
      const fits = "0123456789".split("").filter((c) => roundByLine(fromText(s.slice(0, i) + c + s.slice(i + 1)), v.p) === target);
      return fits.length === 1 ? fits[0] : `${fits.length} digits fit`;
    },
    key: (v) => (v.kind === "pick" ? `pick:${v.p}:${canon(v.T)}:${v.list.map(canon).join(",")}` : `digit:${v.p}:${boxed(v)}:${digitTarget(v)}`),
    features(v): Features {
      if (v.kind === "pick") return { kind: "pick", place: placeFeature(v.p, v.sf), right: pickAnswer(v, (d, p, sf) => roundText(d, p, sf)).length, halfway: v.halfway ? "yes" : "no" };
      return { kind: "digit", place: placeFeature(v.p, false), up: roundsUp(v.n, v.p) ? "yes" : "no" };
    },
    card(v, template) {
      const help = helpOf(template);
      const items: Item[] = [];
      if (v.kind === "pick") {
        const words = placeWords(v.p, v.sf), T = group(digitsOf(v.T, v.sf ? v.T.dp : Math.max(v.T.dp, -v.p)));
        // A silent starter: the five numbers on one line, no working space (the answer is a choice, not a sum).
        if (starterOf(template)) return card([text(`Which of these round to ${T} to ${words}?`), text(v.list.map(shown).join(LIST_GAP)), answerRow(pickAnswer(v, (d, p, sf) => roundText(d, p, sf)).join(LIST_GAP))]);
        items.push(text("Here are five numbers."), rowOf(v.list.map(shown)), text(`Write down each number that rounds to ${T} to ${words}.`));
        if (help !== "none") items.push(aroundLine(v.T, v.p, help, !v.sf));
        else items.push(working(10));
        items.push(answerRow(pickAnswer(v, (d, p, sf) => roundText(d, p, sf)).join(LIST_GAP)));
        return card(items);
      }
      const T = fromText(digitTarget(v));
      if (starterOf(template)) return card([text(`${boxed(v)} is rounded to ${placeWords(v.p, false)}.`), text(`The answer is ${shown(T)}. Find the missing digit.`), shortAnswer(this.answer(v))]);
      items.push(text(`${boxed(v)} is rounded to ${placeWords(v.p, false)}.`), text(`The answer is ${shown(T)}. Find the missing digit.`));
      if (help !== "none") items.push(aroundLine(T, v.p, help));
      else items.push(working(10));
      items.push(shortAnswer(this.answer(v)));
      return card(items);
    },
    checkTemplate: checkA4Template,
  };
}

/** A rounded target: a multiple of 10^p from lo to hi rounding units. */
const target = (r: Random, p: number, lo: number, hi: number): Dec => (p >= 0 ? { m: r.int(lo, hi) * P10(p), dp: 0 } : fromText(canon({ m: r.int(lo, hi), dp: -p })));

export const np308RoundsTo = roundsToFamily("np3.08-rounds-to", "NP3.08", "Which numbers round to a given number", [
  { level: 1, name: "Nearest 10", adds: "Pick the numbers that round to a multiple of 10: those from 5 below it up to just under 5 above.",
    draw: (r) => drawPick(r, { p: 1, T: target(r, 1, 10, 99), extra: 1 }) },
  { level: 2, name: "Nearest 100", adds: "The same for a multiple of 100 (numbers from 350 up to 449 round to 400).",
    draw: (r) => drawPick(r, { p: 2, T: target(r, 2, 2, 98), extra: r.chance(0.5) ? 1 : 2 }) },
  { level: 3, name: "Nearest 1000", adds: "The same for a multiple of 1000.",
    draw: (r) => drawPick(r, { p: 3, T: target(r, 3, 2, 8), extra: 2 }) },
  { level: 4, name: "Halfway numbers", adds: "Both halfway numbers are in the list: 350 rounds up to 400, but 450 rounds up to 500.",
    draw(r) { const p = r.int(1, 3); return drawPick(r, { p, T: target(r, p, 2, p === 3 ? 8 : p === 2 ? 98 : 99), extra: p === 1 ? 1 : 2, halfway: true }); } },
]);

export const np309RoundsTo = roundsToFamily("np3.09-rounds-to", "NP3.09", "Which numbers round to a whole number; the missing digit", [
  { level: 1, name: "Which numbers round to it", adds: "Pick the numbers with one decimal place that round to a whole number.",
    draw: (r) => drawPick(r, { p: 0, T: target(r, 0, 2, 99), extra: 1 }) },
  { level: 2, name: "Two decimal places and halfway", adds: "Numbers with two decimal places, and one or both halfway numbers (6.5 rounds to 7, 7.5 does not).",
    draw: (r) => drawPick(r, { p: 0, T: target(r, 0, 2, 99), extra: 2, halfway: r.chance(0.5) ? true : "one" }) },
  { level: 3, name: "The missing digit", adds: "Work backwards to the whole-number digit: 2□.6 rounded to the nearest whole number is 25.",
    draw: (r) => drawDigit(decIn(r, 10.1, 99.99, r.chance(0.6) ? 1 : 2), 0) },
]);

export const np311RoundsTo = roundsToFamily("np3.11-rounds-to", "NP3.11", "Which numbers round to a given decimal; the missing digit", [
  { level: 1, name: "One decimal place", adds: "Pick the numbers that round to a given number with one decimal place.",
    draw: (r) => drawPick(r, { p: -1, T: target(r, -1, 11, 99), extra: 1, halfway: r.chance(0.3) }) },
  { level: 2, name: "Two decimal places", adds: "Pick the numbers that round to a given number with two decimal places.",
    draw: (r) => drawPick(r, { p: -2, T: target(r, -2, 101, 999), extra: 1, halfway: r.chance(0.3) }) },
  { level: 3, name: "The missing digit", adds: "Work backwards to a digit: 3.□7 rounded to 1 decimal place is 3.5.",
    draw: (r) => (r.chance(0.6) ? drawDigit(decIn(r, 1.01, 29.99, 2), -1) : drawDigit(decIn(r, 1.001, 9.999, 3), -2)) },
]);

/** A 1 sf target starting 2 to 9. */
const sfTarget = (r: Random, p: number): Dec => fromText(canon({ m: r.int(2, 9) * P10(Math.max(p, 0)), dp: Math.max(0, -p) }));
export const np312RoundsTo = roundsToFamily("np3.12-rounds-to", "NP3.12", "Which numbers round to it to 1 significant figure", [
  { level: 1, name: "Whole numbers", adds: "Pick the numbers that round to 400 to 1 significant figure; one number has the wrong number of digits.",
    draw(r) { const p = r.int(1, 2); return drawPick(r, { p, sf: true, T: sfTarget(r, p), extra: p === 1 ? 1 : 2, decoy: true }); } },
  { level: 2, name: "Decimals", adds: "Pick the decimals that round to 0.04, 0.6 or 7 to 1 significant figure.",
    draw(r) { const p = r.int(-2, 0); return drawPick(r, { p, sf: true, T: sfTarget(r, p), extra: 1 }); } },
]);

/* ------------------------------------------------------------------------------------------------------------ */
/* Find the mistake                                                                                              */
/* ------------------------------------------------------------------------------------------------------------ */

type Mistake = "right" | "other" | "zeros" | "place" | "twice" | "zero";
export type WrongValues = { n: Dec; p: number; sf: boolean; mistake: Mistake; name: string };

/** The pupil's answer for a mistake (plain text), worked from the right answer. */
function claimOf(v: WrongValues): string {
  const s = digitsOf(v.n), right = roundText(v.n, v.p, v.sf);
  const tidy = (t: string) => (v.sf ? canon(fromText(t)) : t);
  switch (v.mistake) {
    case "right": return right;
    case "other": {
      const { L, U, k } = roundingPoints(v.n, v.p), places = Math.max(0, -v.p);
      const wrong = isHalfway(v.n, v.p) || roundsUp(v.n, v.p) ? L : U;
      return tidy(digitsOf({ m: wrong.m / P10(k - places), dp: places }));
    }
    case "zeros": {
      const r = fromText(right);
      if (v.p > 0) return String(r.m / P10(v.p));
      return canon({ m: r.m, dp: Math.max(1, r.dp + v.p + 1) });
    }
    case "place": return tidy(roundByDigits(s, v.p - 1));
    case "twice": return tidy(roundByDigits(roundByDigits(s, v.p - 1), v.p));
    case "zero": return canon(fromText(right));
  }
}
type WrongLevel = Level<{ n: Dec; p: number; sf?: boolean }> & { mistakes: Mistake[] };

function wrongFamily(id: string, objective: string, title: string, levels: WrongLevel[]): QuestionFamily<WrongValues> {
  return {
    id, version: 1, objective, title, levels: levelsOf(levels), starterForm: true,
    draw(r, level) {
      // The mistake first, then numbers where that mistake gives a wrong answer, so rare mistakes still come up.
      const l = levels[level - 1], mistake: Mistake = r.chance(0.25) ? "right" : r.pick(l.mistakes), name = r.pick(NAMES);
      for (let i = 0; i < 60; i++) {
        const got = l.draw(r);
        if (!got) continue;
        const v: WrongValues = { n: got.n, p: got.p, sf: !!got.sf, mistake, name };
        if (!this.problems(v, level).length) return v;
      }
      return null;
    },
    problems(v, level) {
      const out: string[] = [];
      const right = roundText(v.n, v.p, v.sf), claim = claimOf(v);
      if (v.mistake !== "right" && !levels[level - 1].mistakes.includes(v.mistake)) out.push("The mistake belongs to another level.");
      if (v.mistake !== "right" && claim === right) out.push("A wrong answer differs from the right one.");
      if (canon(fromText(claim)) === canon(v.n)) out.push("The pupil's answer is not the number itself.");
      if (!tidyDec(v.n)) out.push("A decimal never ends in 0.");
      if (isMultiple(v.n, v.p)) out.push("The number needs rounding.");
      if (fromText(right).m === 0 || fromText(claim).m === 0) out.push("No answer is 0.");
      if (v.sf && sfPlaceByDigits(digitsOf(v.n)) !== v.p) out.push("The place is the first significant figure's.");
      if (decValue(roundingPoints(v.n, v.p).U) >= 10_000) out.push("The line's labels have at most four digits.");
      if (v.mistake === "zeros" && v.p <= 0 && !(v.sf && v.p <= -2)) out.push("Dropped zeros need place-holder zeros.");
      if (v.mistake === "zero" && !endsInZero(v.n, v.p)) out.push("Only an answer ending in 0 can lose its zero.");
      return out;
    },
    answer(v) {
      const right = roundText(v.n, v.p, v.sf);
      return `${claimOf(v) === right ? "Right" : "Wrong"}, ${group(right)}`;
    },
    check(v) {
      const right = roundByLine(v.n, v.p, v.sf), claim = claimOf(v);
      // Compared as numbers, except that a dropped zero (4 for 4.0) is wrong: the written places must match.
      const same = canon(fromText(claim)) === canon(fromText(right)) && claim.length === right.length;
      return `${same ? "Right" : "Wrong"}, ${group(right)}`;
    },
    key: (v) => `${canon(v.n)}:${v.p}:${claimOf(v)}`,
    features: (v): Features => ({ place: placeFeature(v.p, v.sf), mistake: v.mistake }),
    card(v, template) {
      const help = helpOf(template), num = shown(v.n);
      if (starterOf(template)) {
        // A silent starter: the claim in one line, then the two answers; the rounding is done in the head.
        const right = roundText(v.n, v.p, v.sf);
        return { title: `Is ${v.name} right?`, items: [text(`${v.name} rounds ${num} to ${placeWords(v.p, v.sf)} and gets ${group(claimOf(v))}.`), answerRow(claimOf(v) === right ? "Right" : "Wrong", "Right or wrong:"), answerRow(group(right), "Correct answer:")] } as Card;
      }
      const items: Item[] = [text(`${v.name} rounds ${num} to ${placeWords(v.p, v.sf)}.`), text(`${v.name}'s answer: ${group(claimOf(v))}`), text(`Is ${v.name} right? Write the correct answer.`)];
      if (help !== "none") items.push(roundingLine(v.n, v.p, help, !v.sf));
      if (help === "none") items.push(working(10));
      const right = roundText(v.n, v.p, v.sf);
      items.push(answerRow(claimOf(v) === right ? "Right" : "Wrong", "Right or wrong:"), answerRow(group(right), "Correct answer:"));
      return card(items);
    },
    checkTemplate: checkA4Template,
  };
}

const wholeAt = (r: Random) => { const p = r.int(1, 3); return { n: { m: r.int(p === 1 ? 101 : p === 2 ? 101 : 1001, 9999), dp: 0 }, p }; };
const notHalf = <T extends { n: Dec; p: number }>(v: T | null) => (v && !isHalfway(v.n, v.p) && !crosses(v.n, v.p) ? v : null);
export const np308WrongStep = wrongFamily("np3.08-wrong-step", "NP3.08", "Find the mistake in rounding to 10, 100 or 1000", [
  { level: 1, name: "Lost zeros or the wrong place", adds: "Judge an answer that drops the zeros (3472 to 35) or rounds to the wrong place (3470).",
    draw: (r) => notHalf(wholeAt(r)), mistakes: ["zeros", "place"] },
  { level: 2, name: "The wrong way or rounded twice", adds: "Judge an answer that goes to the further rounding point, or rounds twice (4648 to 4650 to 4700).",
    draw: (r) => notHalf(wholeAt(r)), mistakes: ["other", "twice"] },
  { level: 3, name: "Halfway and across a boundary", adds: "Judge a halfway number rounded down, or 2970 rounded to 2900.",
    draw: (r) => halfwayOrBoundary(r),
    mistakes: ["other"] },
]);

export const np311WrongStep = wrongFamily("np3.11-wrong-step", "NP3.11", "Find the mistake in rounding to decimal places", [
  { level: 1, name: "The wrong way or the wrong place", adds: "Judge an answer that goes to the further rounding point (3.476 to 3.4) or keeps too many places (3.48).",
    draw(r) { const v = { n: decIn(r, 0.101, 29.999, 3), p: -1 }; return notHalf(v) && !endsInZero(v.n, v.p) ? v : null; }, mistakes: ["other", "place"] },
  { level: 2, name: "Rounded twice", adds: "Judge an answer rounded twice: 3.446 to 3.45 to 3.5.",
    draw(r) { const v = { n: decIn(r, 0.101, 29.999, 3), p: -1 }; return notHalf(v) && !endsInZero(v.n, v.p) ? v : null; }, mistakes: ["twice"] },
  { level: 3, name: "Keep the zero", adds: "Judge an answer that drops the final zero: 3.96 to 1 decimal place is 4.0, not 4.",
    draw(r) { const p = r.chance(0.6) ? -1 : -2; const v = { n: decIn(r, 0.11, 29.999, -p + 1), p }; return endsInZero(v.n, v.p) ? v : null; }, mistakes: ["zero"] },
]);

export const np312WrongStep = wrongFamily("np3.12-wrong-step", "NP3.12", "Find the mistake in rounding to 1 significant figure", [
  { level: 1, name: "Whole numbers", adds: "Judge an answer that drops the place-holder zeros (4721 to 5) or keeps too many figures (4700).",
    draw(r) { const n = { m: r.chance(0.5) ? r.int(101, 999) : r.int(1001, 9999), dp: 0 }; return notHalf({ n, p: sfPlaceByValue(n), sf: true }); }, mistakes: ["zeros", "place"] },
  { level: 2, name: "Rounded twice", adds: "Judge an answer rounded twice: 3460 to 3500 to 4000.",
    draw(r) { const n = r.chance(0.6) ? { m: r.int(101, 9999), dp: 0 } : decIn(r, 1.01, 9.99, 2); return notHalf({ n, p: sfPlaceByValue(n), sf: true }); }, mistakes: ["twice"] },
  { level: 3, name: "Decimals under 1", adds: "Judge an answer that loses the place-holder zero (0.0372 to 0.4) or keeps too many figures.",
    draw(r) { const n = r.chance(0.5) ? { m: r.int(101, 999), dp: 3 } : { m: r.int(11, 99), dp: 3 }; return notHalf({ n, p: sfPlaceByValue(n), sf: true }); }, mistakes: ["zeros", "place"] },
]);

/* ------------------------------------------------------------------------------------------------------------ */
/* NP3.13 estimates                                                                                             */
/* ------------------------------------------------------------------------------------------------------------ */

type Form = "mul" | "div" | "mulAdd" | "addMul" | "mulSub" | "mulDiv";
export type EstimateValues = { form: Form; nums: Dec[] };
const FORM_TEXT: Record<Form, (s: string[]) => string> = {
  mul: ([a, b]) => `${a} × ${b}`,
  div: ([a, b]) => `${a} ÷ ${b}`,
  mulAdd: ([a, b, c]) => `${a} × ${b} + ${c}`,
  addMul: ([a, b, c]) => `${a} + ${b} × ${c}`,
  mulSub: ([a, b, c]) => `${a} × ${b} − ${c}`,
  mulDiv: ([a, b, c]) => `${a} × ${b} ÷ ${c}`,
};
const exprText = (form: Form, nums: Dec[]) => FORM_TEXT[form](nums.map(shown));
const sf1 = (d: Dec) => fromText(roundText(d, sfPlaceByValue(d), true));
const sf1Line = (d: Dec) => fromText(roundByLine(d, sfPlaceByDigits(digitsOf(d)), true));

/** Exact decimal arithmetic on whole numbers over powers of ten (the answer's way). */
const align = (a: Dec, b: Dec) => { const k = Math.max(a.dp, b.dp); return [atScale(a, k), atScale(b, k), k] as const; };
const dAdd = (a: Dec, b: Dec): Dec => { const [x, y, k] = align(a, b); return { m: x + y, dp: k }; };
const dSub = (a: Dec, b: Dec): Dec | null => { const [x, y, k] = align(a, b); return x - y >= 0 ? { m: x - y, dp: k } : null; };
const dMul = (a: Dec, b: Dec): Dec => ({ m: a.m * b.m, dp: a.dp + b.dp });
function dDiv(a: Dec, b: Dec): Dec | null {
  for (let s = 0; s <= 6; s++) {
    const top = a.m * P10(b.dp + s), bottom = b.m * P10(a.dp);
    if (top % bottom === 0) return { m: top / bottom, dp: s };
  }
  return null;
}
/** The calculation's value by exact decimals; null when it is not a whole-step decimal or goes below 0. */
function evalDec(form: Form, [a, b, c]: Dec[]): Dec | null {
  switch (form) {
    case "mul": return dMul(a, b);
    case "div": return dDiv(a, b);
    case "mulAdd": return dAdd(dMul(a, b), c);
    case "addMul": return dAdd(a, dMul(b, c));
    case "mulSub": return dSub(dMul(a, b), c);
    case "mulDiv": return dDiv(dMul(a, b), c);
  }
}
/** The same by fractions (the check's way). */
function evalFrac(form: Form, nums: Dec[]): Fraction {
  const [a, b, c] = nums.map(decFrac);
  switch (form) {
    case "mul": return fMul(a, b);
    case "div": return fDiv(a, b);
    case "mulAdd": return fAdd(fMul(a, b), c);
    case "addMul": return fAdd(a, fMul(b, c));
    case "mulSub": return fSub(fMul(a, b), c);
    case "mulDiv": return fDiv(fMul(a, b), c);
  }
}
const estimateDec = (v: EstimateValues) => evalDec(v.form, v.nums.map(sf1));
const estimateText = (v: EstimateValues) => { const e = estimateDec(v); return e ? group(canon(e)) : "none"; };
const estimateCheck = (v: EstimateValues) => group(fracText(evalFrac(v.form, v.nums.map(sf1Line))));

/** An unrounded number near a 1 sf value r: one or two more significant figures, never r itself. */
function near1sf(rand: Random, lead: number, p: number, extra: 1 | 2): Dec {
  const K = Math.max(0, extra - p), u = P10(p + K), step = P10(p + K - extra);
  const t = lead * u, room = Math.floor(u / 2 / step) - 1;
  let off = 0;
  while (off === 0) off = rand.int(-room, room) * step;
  return fromText(canon({ m: t + off, dp: K }));
}
/** The rules every estimate's numbers keep. */
function estimateProblems(v: EstimateValues): string[] {
  const out: string[] = [];
  const rounded = v.nums.map(sf1);
  v.nums.forEach((d, i) => {
    if (canon(d) === canon(rounded[i])) out.push("Every number needs rounding.");
    if (!tidyDec(d) || d.m === 0) out.push("Numbers are positive and never end in a decimal 0.");
  });
  const e = estimateDec(v);
  if (!e) out.push("The rounded calculation has an exact answer at least 0.");
  else {
    if (e.dp !== 0 && canon(e).includes(".")) out.push("The estimate is a whole number.");
    if (decValue(e) < 2 || decValue(e) > 50_000) out.push("The estimate is from 2 to 50 000.");
  }
  if ((v.form === "div" || v.form === "mulDiv") && v.nums[v.nums.length - 1].dp !== 0) out.push("Never divide by a decimal.");
  if (v.form === "div") {
    const q = dDiv(rounded[0], rounded[1]);
    if (!q || q.dp !== 0 || q.m < 2) out.push("The rounded division gives a whole number, at least 2.");
  }
  if (v.form === "mulDiv") {
    const q = dDiv(dMul(rounded[0], rounded[1]), rounded[2]);
    if (!q || q.dp !== 0) out.push("The rounded division gives a whole number.");
  }
  if (v.form === "mulSub") {
    const pr = dMul(rounded[0], rounded[1]);
    if (decValue(pr) <= decValue(rounded[2])) out.push("The subtraction stays above 0.");
  }
  if (v.form === "mulAdd" || v.form === "addMul" || v.form === "mulSub") {
    // The number added or taken away matters: at least a twentieth of the product, so the answer is not 6307 from 7 + 6300.
    const [x, y, z] = v.form === "addMul" ? [rounded[1], rounded[2], rounded[0]] : rounded;
    const pr = decValue(dMul(x, y)), other = decValue(z);
    if (other * 20 < pr || other > pr * 20) out.push("The number added or taken away is not tiny or huge next to the product.");
  }
  return out;
}
const leadNot1 = (r: Random) => r.int(2, 9);
/** A number over 1 with two or three significant figures: 38.2, 4.9, 612. */
const over1 = (r: Random, pMin = 0, pMax = 2) => near1sf(r, leadNot1(r), r.int(pMin, pMax), r.chance(0.5) ? 1 : 2);
/** A two-digit whole number that is not a multiple of 10 (the divisor). */
const divisor = (r: Random) => near1sf(r, leadNot1(r), 1, 1);
/**
 * Dividing estimates: each whole answer q from 2 to 50 that some rounded divisor (20 to 90) gives with a 1 sf number
 * divided, and those divisors' first digits. Drawing q first keeps the answers spread (10 is not half of them).
 */
const DIVISOR_LEADS: Record<number, number[]> = {};
for (let q = 2; q <= 50; q++) for (let d = 2; d <= 9; d++) if (/^[1-9]0*$/.test(String(q * d * 10))) (DIVISOR_LEADS[q] ??= []).push(d);
const QUOTIENTS = Object.keys(DIVISOR_LEADS).map(Number);
function drawEstimate(r: Random, level: number): EstimateValues | null {
  if (level === 1) return { form: "mul", nums: [over1(r), over1(r, 0, 1)] };
  if (level === 2) {
    // The rounded division comes out whole: the rounded number divided is a 1 sf multiple of the rounded divisor.
    const q = r.pick(QUOTIENTS), b = near1sf(r, r.pick(DIVISOR_LEADS[q]), 1, 1), s = String(q * decValue(sf1(b)));
    return { form: "div", nums: [near1sf(r, Number(s[0]), s.length - 1, r.chance(0.5) ? 1 : 2), b] };
  }
  if (level === 3) {
    const form = r.pick(["mulAdd", "addMul", "mulSub", "mulDiv"] as const);
    if (form === "mulDiv") return { form, nums: [over1(r, 0, 1), over1(r, 0, 1), divisor(r)] };
    return { form, nums: [over1(r), over1(r, 0, 1), over1(r)] };
  }
  // Level 4: a number under 1 times a number over 10.
  return { form: "mul", nums: r.shuffle([near1sf(r, leadNot1(r), r.int(-2, -1), 1), near1sf(r, leadNot1(r), r.int(1, 2), r.chance(0.5) ? 1 : 2)]) };
}
const ESTIMATE_LEVELS: FamilyLevel[] = [
  { level: 1, name: "Products", adds: "Round both numbers to 1 significant figure, write ≈, then multiply: 38.2 × 4.9 ≈ 40 × 5 = 200." },
  { level: 2, name: "Dividing by a whole number", adds: "Round both numbers and divide: 612 ÷ 29 ≈ 600 ÷ 30 = 20." },
  { level: 3, name: "Two steps", adds: "Three numbers and two operations: multiply or divide before adding or subtracting." },
  { level: 4, name: "A number under 1", adds: "One number is under 1: 0.48 × 612 ≈ 0.5 × 600 = 300." },
];

/** The rounding lines "38.2 ≈ ____": the pupil rounds each number; only the answers copy prints the rounded value. */
function roundingLines(v: EstimateValues): Item[] {
  return v.nums.map((d) => ({ type: "answerLine", prefix: `${shown(d)} ≈`, suffix: "", answer: group(canon(sf1(d))), inline: true }) as unknown as Item);
}

export const np313Estimate: QuestionFamily<EstimateValues> = {
  id: "np3.13-estimate", version: 1, objective: "NP3.13", title: "Estimate a calculation by rounding to 1 significant figure",
  levels: ESTIMATE_LEVELS,
  draw: (r, level) => drawEstimate(r, level),
  problems(v, level) {
    const out = estimateProblems(v);
    const want: Form[] = level === 1 || level === 4 ? ["mul"] : level === 2 ? ["div"] : ["mulAdd", "addMul", "mulSub", "mulDiv"];
    if (!want.includes(v.form)) out.push("The calculation belongs to another level.");
    const under = v.nums.filter((d) => decValue(d) < 1).length;
    if (under !== (level === 4 ? 1 : 0)) out.push(level === 4 ? "Exactly one number is under 1." : "Numbers under 1 wait for level 4.");
    return out;
  },
  answer: estimateText,
  check: estimateCheck,
  key: (v) => `${v.form}:${v.nums.map(canon).join(":")}`,
  features: (v): Features => ({ form: v.form, decimals: v.nums.filter((d) => d.dp > 0).length }),
  card(v, template) {
    const help = helpOf(template), expr = exprText(v.form, v.nums);
    const items: Item[] = [text(formOf(template) === "part" ? expr : `Work out an estimate for ${expr}.`)];
    if (help === "full") items.push(text("Round each number to 1 significant figure."), ...roundingLines(v), text("Work out the calculation with the rounded numbers."), working(10));
    if (help === "frame") items.push(...roundingLines(v), working(10));
    if (help === "none") items.push(working(16));
    items.push(shortAnswer(estimateText(v)));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* Check a given answer ------------------------------------------------------------------------------------------ */

export type CheckValues = EstimateValues & { shift: number; name: string };
/** The exact answer the pupil would get on a calculator, by exact decimals. */
const exactOf = (v: EstimateValues) => evalDec(v.form, v.nums);
/** The pupil's answer: the exact answer times 10^shift (0 is right; ±1 or 2 a place-value slip). */
const claimDec = (v: CheckValues): Dec | null => {
  const e = exactOf(v);
  if (!e) return null;
  return v.shift >= 0 ? fromText(canon({ m: e.m * P10(v.shift), dp: e.dp })) : fromText(canon({ m: e.m, dp: e.dp - v.shift }));
};
const claimText = (v: CheckValues) => { const c = claimDec(v); return c ? shown(c) : "none"; };

export const np313CheckAnswer: QuestionFamily<CheckValues> = {
  id: "np3.13-check-answer", version: 1, objective: "NP3.13", title: "Use an estimate to check an answer",
  levels: [
    { level: 1, name: "Products", adds: "Estimate a product to decide whether a given answer could be right (a slip of ten times shows)." },
    { level: 2, name: "Dividing by a whole number", adds: "The same for a division by a whole number." },
    { level: 3, name: "Two steps", adds: "The same for a calculation with two operations." },
  ],
  draw(r, level) {
    let base: EstimateValues | null;
    if (level === 2) {
      // The pupil's division is exact: the number divided is the divisor times a decimal answer.
      const b = divisor(r), q = near1sf(r, leadNot1(r), r.int(0, 1), 1);
      base = { form: "div", nums: [fromText(canon(dMul(b, q))), b] };
    } else base = drawEstimate(r, level === 1 ? 1 : 3);
    if (!base || base.form === "mulDiv") return null;
    return { ...base, shift: r.chance(0.35) ? 0 : r.pick([1, -1, 2]), name: r.pick(NAMES) };
  },
  problems(v, level) {
    const out = estimateProblems(v);
    const want: Form[] = level === 1 ? ["mul"] : level === 2 ? ["div"] : ["mulAdd", "addMul", "mulSub"];
    if (!want.includes(v.form)) out.push("The calculation belongs to another level.");
    if (v.nums.some((d) => decValue(d) < 1)) out.push("Numbers are over 1.");
    const e = exactOf(v), est = estimateDec(v), c = claimDec(v);
    if (!e || !est || !c) out.push("The exact answer is a decimal that ends.");
    else {
      const ratio = decValue(e) / decValue(est);
      if (ratio < 0.6 || ratio > 1.6) out.push("The estimate is close to the exact answer.");
      if (c.dp > 2) out.push("The pupil's answer has at most two decimal places.");
      if (canon(c).replace(".", "").length > 7) out.push("The pupil's answer has at most seven digits.");
    }
    if (v.form === "div" && v.nums[0].dp > 2) out.push("The number divided has at most two decimal places.");
    return out;
  },
  answer: (v) => `${estimateText(v)}, ${v.shift === 0 ? "Yes" : "No"}`,
  check(v) {
    // By fractions: the estimate, then whether the given answer is within a factor of 2 of it.
    const est = evalFrac(v.form, v.nums.map(sf1Line)), c = claimDec(v);
    if (!c) return "none";
    const ratio = fDiv(decFrac(c), est);
    const close = ratio.n * 2 >= ratio.d && ratio.n <= 2 * ratio.d;
    return `${group(fracText(est))}, ${close ? "Yes" : "No"}`;
  },
  key: (v) => `${v.form}:${v.nums.map(canon).join(":")}:${v.shift}`,
  features: (v): Features => ({ form: v.form, right: v.shift === 0 ? "yes" : "no" }),
  card(v, template) {
    const help = helpOf(template), expr = exprText(v.form, v.nums);
    const items: Item[] = [text(`${v.name} says ${expr} = ${claimText(v)}.`), text(`Work out an estimate to check ${v.name}'s answer.`)];
    if (help === "full") items.push(text("Round each number to 1 significant figure."), ...roundingLines(v), working(8));
    if (help === "frame") items.push(...roundingLines(v), working(8));
    if (help === "none") items.push(working(14));
    items.push(answerRow(estimateText(v), "Estimate:"), answerRow(v.shift === 0 ? "Yes" : "No", `Could ${v.name} be right?`));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* Find the wrong line ------------------------------------------------------------------------------------------- */

type EstMistake = "keep" | "cut" | "whole" | "zeros" | "order";
export type WrongEstimateValues = EstimateValues & { mistake: EstMistake; at: number; name: string };

/**
 * The pupil's lines: one rounding line a number, the calculation, then "So <calculation> ≈ <estimate>" on every card,
 * so the summary line never gives the wrong line away. The last line carries the calculation's value, except when the
 * mistake is keeping the exact answer. The first wrong line is `wrongLine`.
 */
function pupilLines(v: WrongEstimateValues): { lines: string[]; wrongLine: number } | null {
  const used = v.nums.map(sf1);
  if (v.mistake === "cut") {
    // Cut off after the first figure instead of rounding (4.9 ≈ 4): only wrong when the number should round up.
    const d = v.nums[v.at], { L, k } = roundingPoints(d, sfPlaceByValue(d));
    used[v.at] = fromText(canon({ m: L.m, dp: k }));
  }
  // Rounded to the nearest whole number instead (38.2 ≈ 38).
  if (v.mistake === "whole") used[v.at] = fromText(roundByDigits(digitsOf(v.nums[v.at]), 0));
  const lines = v.nums.map((d, i) => `${shown(d)} ≈ ${group(canon(used[i]))}`);
  const usedExpr = exprText(v.form, used);
  let value = evalDec(v.form, used);
  if (!value) return null;
  if (v.mistake === "zeros") value = { m: value.m * 10, dp: value.dp };
  if (v.mistake === "order") {
    if (v.form !== "addMul") return null;
    value = dMul(dAdd(used[0], used[1]), used[2]);
  }
  lines.push(`${usedExpr} = ${group(canon(value))}`);
  let last = value;
  if (v.mistake === "keep") {
    const e = exactOf(v);
    if (!e) return null;
    last = e;
  }
  lines.push(`So ${exprText(v.form, v.nums)} ≈ ${group(canon(last))}`);
  const wrongLine = v.mistake === "cut" || v.mistake === "whole" ? v.at + 1 : v.mistake === "keep" ? lines.length : lines.length - 1;
  return { lines, wrongLine };
}
/** The first wrong line found again by checking each line (line rounding, fractions). */
function firstWrongLine(v: WrongEstimateValues): number {
  const got = pupilLines(v);
  if (!got) return 0;
  for (let i = 0; i < v.nums.length; i++) {
    const right = group(canon(sf1Line(v.nums[i])));
    if (!got.lines[i].endsWith(`≈ ${right}`)) return i + 1;
  }
  const rounded = v.nums.map(sf1Line);
  const value = group(fracText(evalFrac(v.form, rounded)));
  const calc = got.lines[v.nums.length];
  if (calc !== `${exprText(v.form, rounded)} = ${value}`) return v.nums.length + 1;
  if (got.lines[v.nums.length + 1] !== `So ${exprText(v.form, v.nums)} ≈ ${value}`) return v.nums.length + 2;
  return 0;
}

export const np313WrongStep: QuestionFamily<WrongEstimateValues> = {
  id: "np3.13-wrong-step", version: 1, objective: "NP3.13", title: "Find the wrong line in an estimate",
  levels: [
    { level: 1, name: "Products", adds: "Find the wrong line of an estimate for a product: a number not rounded to 1 significant figure, a slip in the zeros, or the exact answer kept." },
    { level: 2, name: "Dividing by a whole number", adds: "The same for a division by a whole number." },
    { level: 3, name: "Two steps", adds: "The same for two operations, where adding before multiplying is a mistake too." },
  ],
  draw(r, level) {
    // The mistake first, then numbers where it shows, so every mistake comes up.
    const mistake: EstMistake = r.pick(level === 3 ? ["keep", "cut", "whole", "zeros", "order"] as const : level === 2 ? ["cut", "whole", "zeros"] as const : ["keep", "cut", "whole", "zeros"] as const);
    const name = r.pick(NAMES);
    for (let i = 0; i < 60; i++) {
      const base = drawEstimate(r, level);
      if (!base) continue;
      const v: WrongEstimateValues = { ...base, mistake, at: r.int(0, base.nums.length - 1), name };
      if (!this.problems(v, level).length) return v;
    }
    return null;
  },
  problems(v, level) {
    const out = estimateProblems(v);
    const want: Form[] = level === 1 ? ["mul"] : level === 2 ? ["div"] : ["mulAdd", "addMul", "mulSub"];
    if (!want.includes(v.form)) out.push("The calculation belongs to another level.");
    if (v.nums.some((d) => decValue(d) < 1)) out.push("Numbers are over 1.");
    const d = v.nums[v.at];
    if (v.mistake === "cut" && !roundsUp(d, sfPlaceByValue(d))) out.push("Cutting off is only wrong for a number that rounds up.");
    if (v.mistake === "whole" && (d.dp === 0 || decValue(d) < 10)) out.push("Rounding to a whole number is only wrong for a decimal over 10.");
    const got = pupilLines(v);
    if (!got) out.push("The pupil's working can be written.");
    else {
      const e = estimateDec(v);
      if (got.lines.some((l) => l.includes("NaN") || l.includes("none"))) out.push("Every line prints.");
      if (got.wrongLine < 1) out.push("One line is wrong.");
      const exact = exactOf(v);
      if (v.mistake === "keep" && (!exact || !e || canon(exact) === canon(e) || exact.dp > 2)) out.push("The kept exact answer differs from the estimate and has at most two decimal places.");
      if (v.mistake === "cut" || v.mistake === "whole") {
        const used = got.lines[v.at].split("≈ ")[1];
        if (used === group(canon(sf1(d)))) out.push("The wrong rounding differs from the right one.");
      }
      if ((v.mistake === "cut" || v.mistake === "whole") && v.form === "div") {
        const used = v.nums.map(sf1);
        used[v.at] = fromText(got.lines[v.at].split("≈ ")[1].replace(/\s/g, ""));
        const q = dDiv(used[0], used[1]);
        if (!q || q.dp > 1) out.push("The pupil's division still works out.");
      }
      if (got.lines.length > 5) out.push("At most five lines.");
    }
    return out;
  },
  answer(v) {
    const got = pupilLines(v);
    return `Line ${got ? got.wrongLine : 0}, ${estimateText(v)}`;
  },
  check: (v) => `Line ${firstWrongLine(v)}, ${estimateCheck(v)}`,
  key: (v) => `${v.form}:${v.nums.map(canon).join(":")}:${v.mistake}:${v.mistake === "cut" || v.mistake === "whole" ? v.at : 0}`,
  features: (v): Features => ({ form: v.form, mistake: v.mistake }),
  card(v, template) {
    const help = helpOf(template), got = pupilLines(v);
    if (!got) throw new Error("No working to show.");
    const items: Item[] = [text(`${v.name} estimates ${exprText(v.form, v.nums)} by rounding each number to 1 significant figure.`), text(`Here is ${v.name}'s working.`)];
    got.lines.forEach((l, i) => items.push(text(`Line ${i + 1}:  ${l}`)));
    items.push(text("Which line is wrong? Write a correct estimate."));
    if (help === "full") items.push(text("Check each line in turn."));
    items.push(working(help === "none" ? 12 : 8));
    items.push(answerRow(`Line ${got.wrongLine}`, "Wrong line:"), answerRow(estimateText(v), "Correct estimate:"));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

export const NP3_ROUNDING: QuestionFamily<never>[] = [
  np308Round, np308RoundsTo, np308WrongStep,
  np309Round, np309RoundsTo,
  np311Round, np311RoundsTo, np311WrongStep,
  np312Round, np312RoundsTo, np312WrongStep,
  np313Estimate, np313CheckAnswer, np313WrongStep,
] as unknown as QuestionFamily<never>[];
