/**
 * Shared pieces for the NP9 fraction families (Year 7, Calculating fractions, decimals and percentages; engine-first
 * NP9.13 and NP9.14, 15 Dec 2026).
 *
 * Card form (as the A4 and retrieval families, ./a4-helpers.ts): the template carries options only.
 * - `help`: "full" (the default: working lines whose working prints only on the answers copy, such as
 *   "= {9/4} ÷ {5/3}" then "= {9/4} × {3/5}"), "frame" (one line saying what to do), "none" (working space only).
 * - `form`: "card" (the default) or "part" (the first text item is only the calculation, for parts a), b), c)).
 * The values, key and answer of a seed never change with either option.
 *
 * Numbers: a mixed number prints as 2{1/3} (stacked), an improper fraction as {7/3}. School method for dividing:
 * "Dividing by a fraction is the same as multiplying by its reciprocal"; mixed numbers become improper fractions
 * first. Answers are in their simplest form, as a mixed number when bigger than 1, and every card says which.
 */
import type { Card } from "../schema";
import { add, frac, mul, type Fraction } from "../engine/fraction";
import type { Random } from "../engine/random";
import { checkA4Template, formOf, helpOf } from "./a4-helpers";
import { card, diagram, text, working } from "./gm8-helpers";

export type Item = Card["items"][number];
export const NB = "\u00a0";
export { checkA4Template, diagram, frac };

/** Greatest common divisor of whole numbers. */
export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;

/** A mixed number w n/d as drawn: 0 < n < d in lowest terms, or a whole number (n = 0, d = 1), or a proper fraction (w = 0). */
export type Mixed = { w: number; n: number; d: number };
export const toFraction = (m: Mixed): Fraction => frac(m.w * m.d + m.n, m.d);
/** The fraction as a mixed number (wholes and a proper part). */
export function toMixed(f: Fraction): Mixed {
  if (f.n < 0) throw new Error("NP9 numbers are positive.");
  const w = Math.floor(f.n / f.d);
  return { w, n: f.n - w * f.d, d: f.d };
}

/** Booklet text: 3, {3/4} or 2{1/3}. */
export function mixedText(f: Fraction): string {
  const m = toMixed(f);
  if (m.n === 0) return String(m.w);
  return m.w ? `${m.w}{${m.n}/${m.d}}` : `{${m.n}/${m.d}}`;
}
export const mText = (m: Mixed) => mixedText(toFraction(m));
/** An improper (or proper) fraction as it is: {7/3}; a whole number as itself. */
export const fracText = (f: Fraction) => (f.d === 1 ? String(f.n) : `{${f.n}/${f.d}}`);

/**
 * The second way of writing an answer: a top and bottom (whole numbers, not yet cancelled) straight to a mixed number
 * in its simplest form, dividing out the wholes first and then cancelling the part left over.
 */
export function fromParts(top: number, bottom: number): string {
  if (!Number.isSafeInteger(top) || !Number.isSafeInteger(bottom) || bottom <= 0 || top < 0) throw new Error(`Cannot write ${top}/${bottom}.`);
  const w = Math.floor(top / bottom), r = top % bottom;
  if (r === 0) return String(w);
  const g = gcd(r, bottom);
  return w ? `${w}{${r / g}/${bottom / g}}` : `{${r / g}/${bottom / g}}`;
}

/** The sentence that says which form the answer takes. */
export function formSentence(f: Fraction): string {
  return f.d !== 1 && f.n > f.d ? "Give your answer as a mixed number in its simplest form." : "Give your answer in its simplest form.";
}

/** The numerators that make n/d a proper fraction in lowest terms. */
const coprimes = (d: number) => Array.from({ length: d - 1 }, (_, i) => i + 1).filter((n) => gcd(n, d) === 1);
/** A mixed number with wholes from wMin to wMax (0 gives a proper fraction) and one of the denominators. */
export function drawMixed(r: Random, wMin: number, wMax: number, dens: readonly number[]): Mixed {
  const d = r.pick(dens);
  return { w: r.int(wMin, wMax), n: r.pick(coprimes(d)), d };
}
/** The mixed number's own rules: a proper part in lowest terms. */
export const isNeatMixed = (m: Mixed) => Number.isInteger(m.w) && m.w >= 0 && m.d >= 2 && m.n >= 1 && m.n < m.d && gcd(m.n, m.d) === 1;

/** Check by a second method for products: the grid (w1 + a)(w2 + b) = w1w2 + w1b + a·w2 + ab. */
export function gridProduct(a: Mixed, b: Mixed): Fraction {
  const pa = frac(a.n, a.d), pb = frac(b.n, b.d);
  return [frac(a.w * b.w), mul(frac(a.w), pb), mul(pa, frac(b.w)), mul(pa, pb)].reduce(add, frac(0));
}

/** An answer line on its own line: prefix, hidden answer, suffix. */
export const line = (answer: string, suffix = "", prefix = ""): Item => ({ type: "answerLine", prefix, suffix, answer, inline: false }) as Item;

/**
 * An NP9 card: the question (or only its calculation in part form), a picture, the help lines the template asks for,
 * working space, then the answer line.
 */
export function np9Card(template: Card | undefined, q: { ask: string; part?: string; picture?: Item; full?: Item[]; frame?: string; answer: Item }): Card {
  const help = helpOf(template);
  const lines = help === "full" ? (q.full ?? []) : help === "frame" && q.frame ? [text(q.frame)] : [];
  const ask = formOf(template) === "part" && q.part ? q.part : q.ask;
  return card([text(ask), ...(q.picture ? [q.picture] : []), ...lines, working(lines.length ? 12 : 16), q.answer]);
}

/** Names for "work backwards" questions. */
export const NAMES = ["Amir", "Beth", "Chloe", "Dev", "Ella", "Finn", "Grace", "Harry", "Isla", "Jack", "Kofi", "Lena", "Maya", "Noah", "Priya", "Sam"] as const;
