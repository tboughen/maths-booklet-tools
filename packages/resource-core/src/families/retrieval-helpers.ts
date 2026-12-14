/**
 * Shared pieces for the retrieval families written for silent starters (Year 9 run 4, 14 Dec 2026): NP5.08 sharing in
 * a ratio, NP2.10 metric units, NP6.09 percentage change, GM7.10 angles in triangles and quadrilaterals and A6.09
 * equations from a context. Each makes a one-question card:
 *   [question, help lines (by `help`), working space, answer line]
 * Template options as the A4 families (./a4-helpers.ts): `help` "full", "frame" or "none"; `form` "card" or "part";
 * `starter: true` (a silent-starter slot: less working space, never any help). The values, key and answer of a seed
 * never change with any option.
 */
import type { Card } from "../schema";
import { checkA4Template, formOf, helpOf, starterOf } from "./a4-helpers";
import { card, num, text, working } from "./gm8-helpers";

export type Item = Card["items"][number];
export const NB = "\u00a0";
export const MINUS = "−";
export { checkA4Template, formOf, helpOf, starterOf, card, num, text, working };

/** An answer line on a line of its own (prefix, hidden answer, suffix). */
export const line = (answer: string, suffix = "", prefix = ""): Item => ({ type: "answerLine", prefix, suffix, answer, inline: false }) as Item;

/**
 * The card for a question: in a starter, the question, 8 mm of working and the answer; otherwise the question (or only
 * its part text under a booklet instruction), the help lines the template asks for, working space and the answer.
 */
export function oneQuestion(template: Card | undefined, q: { ask: string; part?: string; full?: Item[]; frame?: Item[]; answer: Item }): Card {
  if (starterOf(template)) return card([text(q.ask), working(8), q.answer]);
  const help = helpOf(template);
  const lines = help === "full" ? (q.full ?? []) : help === "frame" ? (q.frame ?? q.full ?? []) : [];
  const ask = formOf(template) === "part" && q.part ? q.part : q.ask;
  return card([text(ask), ...lines, working(lines.length ? 12 : 16), q.answer]);
}

/** Greatest common divisor. */
export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/**
 * An exact decimal from an integer count of 1/10^dp ("2350", dp 3 -> "2.35"), thousands grouped from five digits as on
 * exam papers ("12 500").
 */
export function scaled(count: number, dp: number): string {
  if (!Number.isInteger(count) || count < 0) throw new Error(`scaled() takes a whole count, not ${count}.`);
  const s = String(count).padStart(dp + 1, "0");
  const whole = dp ? s.slice(0, s.length - dp) : s;
  const frac = dp ? s.slice(s.length - dp).replace(/0+$/, "") : "";
  return frac ? `${num(Number(whole))}.${frac}` : num(Number(whole));
}

/** A written decimal ("2.35", "12 500") moved `places` places: positive multiplies by 10^places. Digit strings only. */
export function shiftDigits(written: string, places: number): string {
  const plain = written.replace(/[\s\u00a0]/g, "");
  const [w, f = ""] = plain.split(".");
  let digits = w + f, point = w.length + places;
  if (point > digits.length) digits = digits.padEnd(point, "0");
  if (point < 1) { digits = "0".repeat(1 - point) + digits; point = 1; }
  const whole = digits.slice(0, point).replace(/^0+(?=\d)/, "");
  const frac = digits.slice(point).replace(/0+$/, "");
  return frac ? `${num(Number(whole))}.${frac}` : num(Number(whole));
}

/** Money from a whole number of pence: "£92", "£45.60", "£0.75". */
export function money(pence: number): string {
  if (!Number.isInteger(pence) || pence < 0) throw new Error(`money() takes whole pence, not ${pence}.`);
  return pence % 100 ? `£${num(Math.floor(pence / 100))}.${String(pence % 100).padStart(2, "0")}` : `£${num(pence / 100)}`;
}
