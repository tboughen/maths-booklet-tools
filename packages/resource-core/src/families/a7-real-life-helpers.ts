/**
 * Shared pieces for the A7.10 and A7.11 real-life graph families (Year 9 Foundation, 15 Dec 2026):
 * a7.10-conversion-graph, a7.11-travel-graph and a7.10-real-life-gradient.
 *
 * Every graph is the Graph tool's own spec (graph-core): Edexcel axes with 1 cm squares and the 2 mm fine grid, the
 * origin O, axis titles in words with the unit in brackets (the y title above its axis, so a graph fits a booklet
 * column), and only straight pieces. Every value a pupil reads, and every value a question gives, sits exactly on a
 * 2 mm grid crossing that the line passes through, so no reading is ever "about" a value (Tim's exact-read rule).
 * Values are kept as whole numbers of small (2 mm) squares, so nothing is rounded.
 *
 * Card form (one question a card):
 *   [the context, the graph, the question, help items (by `help`), working space, the answer line]
 * Template options (never a layout to copy):
 * - `help`: "full" (the default), "frame" or "none". The values, key and answer of a seed never change with it.
 * No starter form: a graph a pupil can read (5 or 6 squares across, 4 or 5 up, titled axes) is about 70 to 90 mm wide
 * and 80 mm tall, more than a starter slot (62 mm wide) or even a tall double holds (checked 15 Dec 2026 with
 * scripts/engine/starter-fit.mjs, 4-square graphs included), and graphs are never drawn smaller to fit.
 */
import type { Card } from "../schema";
import { frac, mul, type Fraction } from "../engine/fraction";
import { helpOf, type Help } from "./a4-helpers";
import { card, diagram, num, text, working } from "./gm8-helpers";
import { decimalText } from "./np17-compound";

export type Item = Card["items"][number];
export { card, frac, helpOf, text, working, type Help };
export const NB = " ";

/** The template's options checked once, before any draw: `help` must be full, frame or none. */
export const checkGraphTemplate = (template?: Card) => {
  helpOf(template);
};

/**
 * A question sentence that never leaves a short tail alone on its last line (P10): a number keeps its unit ("16 kg",
 * "£40" is one word already) and the last three words stay together.
 */
export function ask(s: string): Item {
  let out = s.replace(/(\d) (?=[a-zA-Z£])/g, `$1${NB}`);
  for (let k = 0; k < 2; k++) out = out.replace(/ ([^ ]+)$/, `${NB}$1`);
  return text(out);
}

/** An answer line on a line of its own: label (prefix), hidden answer, unit (suffix). */
export const line = (answer: string, suffix = "", prefix = ""): Item => ({ type: "answerLine", prefix, suffix, answer, inline: false }) as Item;

/** An exact value as printed: thousands grouped from five digits ("12 500"), short decimals ("4.6"). */
export function val(f: Fraction): string {
  const s = decimalText(f);
  const [w, d] = s.replace("−", "").split(".");
  const sign = s.startsWith("−") ? "−" : "";
  return sign + (d ? `${num(Number(w))}.${d}` : num(Number(w)));
}
/** Money as exam papers print it: "£30", "£2.50". Throws for part pence. */
export function money(f: Fraction, symbol = "£"): string {
  const pence = mul(f, frac(100));
  if (pence.d !== 1) throw new Error(`Money must be whole pence, not ${f.n}/${f.d} pounds.`);
  const p = Math.abs(pence.n);
  return `${pence.n < 0 ? "−" : ""}${symbol}${p % 100 ? `${num(Math.floor(p / 100))}.${String(p % 100).padStart(2, "0")}` : num(p / 100)}`;
}
/** The number on an answer line for money: "30", "2.50". */
export const moneyNumber = (f: Fraction) => money(f).replace(/^−?£/, "");

/** Minutes after midnight as an Edexcel clock time with a space, "08 50" (the graph's own axis numbers print so). */
export const clockText = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}${NB}${String(m % 60).padStart(2, "0")}`;

/** A graph axis from its origin with `squares` 1 cm squares of `per` units each. */
export const axis = (squares: number, per: number, title: string, extra: Record<string, unknown> = {}) => ({ negativeSquares: 0, positiveSquares: squares, unitsPerSquare: per, title, ...extra });

/** A Graph tool diagram on the 2 mm grid with origin O. */
export const graph = (x: object, y: object, objects: unknown[]): Item => diagram("graph", { axes: { x, y: { ...y, titleAbove: true } }, grid: "2mm", objects });

/** Greatest common divisor. */
export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
