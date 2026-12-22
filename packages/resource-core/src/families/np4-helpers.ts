/**
 * Shared pieces for the NP4 families (Year 7, Exploring fractions, decimals and percentages; engine-first NP4,
 * 19 Dec 2026). Objectives (Hanley Castle scheme, curriculum workbook V26):
 *   NP4.01 Understand the concept of a fraction: shading shapes, bar models, placing on a number line
 *   NP4.02 Use common multiples to find equivalent fractions
 *   NP4.03 Simplify a fraction by cancelling common factors
 *   NP4.04 Convert between mixed numbers and improper fractions
 *   NP4.05 Convert between fractions and decimals (tenths and hundredths)
 *   NP4.06 Convert between fractions and decimals (fifths and quarters)
 *   NP4.07 Write one quantity as a fraction of another
 *   NP4.08 Identify if a fraction is terminating or recurring (only 2 and 5 in the denominator's prime factors)
 *   NP4.09 Write uncommon terminating decimals as a fraction (e.g. 0.42)
 *   NP4.11 Order fractions with the same denominator or where denominators are a multiple of each other
 *   NP4.12 Order fractions where the denominators are not multiples of each other
 *   NP4.13 Order mixed numbers and fractions
 *   NP4.14 Order a combination of integers, decimals, fractions and mixed numbers
 * Nothing from later units: no percentages (NP6), no fractions of amounts (NP6.07), no fraction arithmetic (NP9).
 *
 * Card form (as the A4 and NP3 families, ./a4-helpers.ts): the template carries options only.
 * - `help`: "full" (the default), "frame" (one line saying what to do) or "none".
 * - `form`: "card" (the default) or "part" (the instruction is left off, for parts a), b), c) under one instruction).
 * The values, key and answer of a seed never change with either option.
 *
 * Fractions always print stacked ({3/4}); a mixed number as 2{1/3}. Pictures come only from the diagram tools: the
 * Fraction shapes tool (shapes, bars and grids) and the Number line tool.
 */
import type { Card } from "../schema";
import { checkA4Template, formOf, helpOf, starterOf, type Help } from "./a4-helpers";
import { answerLine, card, diagram, text as gmText, working } from "./gm8-helpers";

export type Item = Card["items"][number];
export { card, checkA4Template, diagram, formOf, helpOf, starterOf, working, type Help };

export const NB = "\u00a0";
export const MINUS = "−";
/** N47: listed answers, a comma and a wide gap. */
export const LIST = ",   ";
/** Numbers a question lists, spaced as on an exam paper. */
export const SPACED = `${NB}${NB}${NB}${NB}${NB}`;

export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
export const lcmAll = (xs: readonly number[]) => xs.reduce((m, x) => lcm(m, x), 1);
/** The prime factors of n, smallest first, with repeats (40 -> 2, 2, 2, 5). */
export function primeFactors(n: number): number[] {
  const out: number[] = [];
  for (let p = 2; n > 1; p++) while (n % p === 0) { out.push(p); n /= p; }
  return out;
}

/**
 * Words on a card. The last words are held together until they make more than 7 characters, so a wrapped line never
 * ends with a short word or number alone on the next line (booklet check P10).
 */
export function text(t: string): Item {
  const words = t.split(" ");
  let n = 1;
  while (n < words.length && words.slice(-n).join(" ").replace(/\{[^}]*\}/g, "ab").length <= 7) n++;
  return gmText(n > 1 ? [...words.slice(0, -n), words.slice(-n).join(NB)].join(" ") : t);
}
/** A short answer line holding a hidden answer, with words before and after it. */
export const line = (answer: string, prefix = "", suffix = ""): Item => answerLine(answer, suffix, prefix);
/** An answer line on its own row (a long answer: an order, two fractions). */
export const longLine = (answer: string, prefix = "", suffix = ""): Item => ({ type: "answerLine", prefix, suffix, answer, inline: false }) as Item;
/** An answer frame of 2 to 4 short blanks on one line. */
export const frame = (prefix: string, blanks: { before?: string; answer: string }[], suffix = ""): Item =>
  ({ type: "answerLine", prefix, suffix, answer: "", inline: false, blanks: blanks.map((b) => ({ before: b.before ?? "", answer: b.answer })) }) as unknown as Item;
/** Help items by the template's help. */
export const byHelp = (help: Help, full: Item[], frameItems: Item[]): Item[] => (help === "full" ? full : help === "frame" ? frameItems : []);
/** The instruction, or nothing in part form. */
export const ask = (template: Card | undefined, words: string): Item[] => (formOf(template) === "part" ? [] : [text(words)]);

/* ------------------------------------------------------------------------------------------------------------ */
/* Number text                                                                                                  */

/** A fraction as written, not cancelled: {6/8}; a whole number as itself when the bottom is 1. */
export const ft = (n: number, d: number) => (d === 1 ? String(n) : `{${n}/${d}}`);
/** A fraction in its simplest form, as a mixed number when it is more than 1: 2{1/3}. */
export function mixedText(n: number, d: number): string {
  const g = gcd(n, d), N = n / g, D = d / g;
  if (D === 1) return String(N);
  const w = Math.floor(N / D), r = N - w * D;
  return w ? `${w}{${r}/${D}}` : `{${r}/${D}}`;
}
/** A fraction in its simplest form, improper when it is more than 1: {7/3}. */
export function simplest(n: number, d: number): string {
  const g = gcd(n, d);
  return ft(n / g, d / g);
}
/** A decimal from whole units of 10^−dp, trailing zeros dropped: dec(75, 2) = "0.75", dec(−5, 1) = "−0.5". */
export function dec(u: number, dp: number): string {
  let v = u, p = dp;
  while (p > 0 && v % 10 === 0) { v /= 10; p--; }
  const a = Math.abs(v), s = 10 ** p, whole = Math.floor(a / s), part = a % s;
  return (v < 0 ? MINUS : "") + (p ? `${whole}.${String(part).padStart(p, "0")}` : String(whole));
}
/** The digits of a decimal string read as a fraction over a power of ten (the second way): "0.42" -> [42, 100]. */
export function decimalDigits(s: string): [number, number] {
  const neg = s.startsWith(MINUS);
  const [w, f = ""] = (neg ? s.slice(1) : s).split(".");
  const top = Number(w + f), bottom = 10 ** f.length;
  return [neg ? -top : top, bottom];
}
/**
 * A fraction n/d written as a decimal by short division, digit by digit (the second way of working out a decimal);
 * null when it does not stop within 6 places.
 */
export function shortDivision(n: number, d: number): string | null {
  const neg = n < 0;
  n = Math.abs(n);
  const whole = Math.floor(n / d);
  let r = n % d, digits = "";
  while (r !== 0 && digits.length < 6) {
    r *= 10;
    digits += String(Math.floor(r / d));
    r %= d;
  }
  if (r !== 0) return null;
  return (neg ? MINUS : "") + (digits ? `${whole}.${digits}` : String(whole));
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Pictures                                                                                                     */

/** One Fraction shapes tool item (packages/fraction-core, connector spec form). */
export type ShapeItem =
  | { type: "circle"; parts: number; sizeMm?: number; shaded?: number[]; answer?: number[] }
  | { type: "polygon"; sides: number; sizeMm?: number; shaded?: number[]; answer?: number[] }
  | { type: "rectangle"; columns: number; rows?: number; cellMm?: { w: number; h: number }; shaded?: number[]; answer?: number[] };
/** A Fraction shapes tool diagram: one shape, nothing labelled (the answer goes on the card's answer line). */
export const shapes = (items: ShapeItem[]): Item => diagram("fraction-shapes", { items });

/** A 0 to 1 Number line tool diagram in steps of 1/d, labelled only at 0 and 1, with fraction labels. */
export function fractionLine(d: number, o: { arrow?: number; mark?: number; widthCm?: number }): Item {
  return diagram("number-line", {
    axis: { minimum: "0", maximum: "1", step: `1/${d}`, labelEvery: d, variable: "", numberFormat: "fraction" },
    widthCm: o.widthCm ?? 8.5,
    ...(o.arrow !== undefined ? { markers: [{ id: "m0", value: `${o.arrow}/${d}` }] } : {}),
    ...(o.mark !== undefined ? { solution: { kind: "points", id: "marked", points: [{ id: "p0", value: `${o.mark}/${d}` }] } } : {}),
    teaching: { solutionVisible: o.mark === undefined, labels: {} },
  });
}

export const NAMES = ["Sam", "Amy", "Kai", "Zara", "Ben", "Mia", "Leo", "Isla"] as const;
