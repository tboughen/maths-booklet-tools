/**
 * Shared pieces for the NP15 families (Year 9, Proportional reasoning, taught from 3 February 2027). The school method
 * is a ratio table: two columns with headings (words, £ or a unit), each row scaled from another with the multiplier or
 * divisor beside a curved arrow (school scheme, "Ratio table"). Where a question has no ratio-table step (inverse
 * proportion, choosing direct or inverse, a formula) the help is labelled answer lines instead.
 *
 * Card form. Every NP15 family makes a one-question card:
 *   [question items, working space, ratio table or help lines (by `help`), answer line(s)]
 * Template options (the values, key and answer of a seed never change with any of them):
 * - `help`: "full" (the default: the ratio table with its headings, the numbers given and the steps; or the labelled
 *   help lines), "frame" (the table's headings only, every number and step left for the pupil; or one line saying what
 *   to find first), "none" (blank paper of the table's size, the table on the answers copy only; or working space).
 * - `starter: true` (a silent-starter slot): the question, 10 mm of working and the answer line(s): no table and no help.
 */
import type { Card } from "../schema";
import { frac, mul, type Fraction } from "../engine/fraction";
import { helpOf, starterOf } from "./a4-helpers";
import { card, working } from "./gm8-helpers";
import { fadeCard, t as t17 } from "./np17-review-helpers";

export type Item = Card["items"][number];
export { helpOf, starterOf };
export { cell, dec, h, isShort, keep, money, NB, price, step, table } from "./np17-review-helpers";
/**
 * Question text: units and ratio parts kept with their numbers (np17 `t`), and the last short word of every sentence
 * kept with the words before it, so no line starts with a lone "to x?" or "of pay." (P10).
 */
export const t = (s: string): Item =>
  t17(s.replace(/ (\S+) (\S+[.?!:])(?=\s|$)/g, (_m, a: string, b: string) => (a.length + b.length <= 8 ? `\u00a0${a}\u00a0${b}` : ` ${a}\u00a0${b}`)).replace(/the ratio /g, "the ratio\u00a0"));
export { answerLine, card, num, text, working } from "./gm8-helpers";

export const F = (n: number, d = 1): Fraction => frac(n, d);
export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
export const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/** A ratio as an exam prints it, its parts kept on one line: "3 : 5". */
export const ratio = (parts: readonly number[]) => parts.join("\u00a0:\u00a0");
/** A ratio as an answer: "3 : 5" (ordinary spaces: the blind solver's answers are compared with spaces forgiven). */
export const ratioAnswer = (parts: readonly number[]) => parts.join(" : ");
/** A stacked fraction in its simplest form ("{3/8}", or "1" and "0" when whole). */
export const stacked = (f: Fraction) => (f.d === 1 ? String(f.n) : `{${f.n}/${f.d}}`);

/** An answer line on a line of its own (prefix, hidden answer, suffix). */
export const line = (answer: string, suffix = "", prefix = ""): Item => ({ type: "answerLine", prefix, suffix, answer, inline: false }) as Item;
/** Circle one of the options (its index saved as the answer, marked only on the answers copy). */
export const choice = (options: string[], answer: number): Item => ({ type: "choice", mode: "circle", options, answer }) as unknown as Item;
/** A small table of given values (every cell printed). */
export const givenTable = (columns: string[] | undefined, rows: string[][]): Item =>
  ({ type: "table", ...(columns ? { columns } : {}), rows: rows.map((r) => r.map((text) => ({ text, state: "supplied" }))) }) as unknown as Item;

/** Pence as money without a pound sign, for an answer line printed after "£": "45.60", "92". */
export const pounds = (pence: number) => (pence % 100 ? `${Math.floor(pence / 100)}.${String(pence % 100).padStart(2, "0")}` : String(pence / 100));
/** True when a fraction is a whole number of pence (two decimal places of a pound at most). */
export const wholePence = (f: Fraction) => mul(f, F(100)).d === 1;

/** For a family's checkTemplate: refuses an unknown help once, before any draw. */
export const checkTemplate = (template?: Card) => void helpOf(template);

export type Parts = {
  /** The question: text, given tables and pictures. */
  ask: Item[];
  /** The full-help ratio table (hidden cells and steps written "[x]"). */
  table?: Item;
  /** Full-help lines: labelled answer lines for the steps (hidden answers). */
  lines?: Item[];
  /** Frame help when there is no table: what to find first. */
  frame?: Item[];
  /** The answer line(s), always last. */
  answers: Item[];
  /** Working space with help (mm); 8 by default. */
  work?: number;
  /** No working space at all (circle the answers). */
  noWorking?: boolean;
};

/** The card for a question at the template's help (see the file comment). */
export function np15Card(template: Card | undefined, p: Parts): Card {
  if (p.noWorking) return card([...p.ask, ...(starterOf(template) || helpOf(template) !== "frame" ? [] : p.frame ?? []), ...p.answers]);
  if (starterOf(template)) return card([...p.ask, working(10), ...p.answers]);
  const help = helpOf(template);
  const items: Item[] = [...p.ask];
  if (p.table) {
    items.push(working(p.work ?? 8));
    const faded = fadeCard(card([p.table]), help === "frame" ? "headings" : help).items[0];
    items.push(faded, ...(help === "full" ? (p.lines ?? []) : []));
  } else if (help === "full") items.push(...(p.lines ?? []), working(p.work ?? 10));
  else if (help === "frame") items.push(...(p.frame ?? []), working(p.lines?.length ? 14 : 16));
  else items.push(working(p.lines?.length ? 18 : 16));
  items.push(...p.answers);
  return card(items);
}

/** Every name has its own pronoun, so a question never guesses one from a name. */
export const PEOPLE = [["Amir", "he"], ["Beth", "she"], ["Chloe", "she"], ["Dev", "he"], ["Ella", "she"], ["Femi", "he"], ["Grace", "she"], ["Harry", "he"], ["Isla", "she"], ["Jack", "he"], ["Kiran", "he"], ["Lily", "she"], ["Noor", "she"], ["Omar", "he"]] as const;
export const pronoun = (i: number) => PEOPLE[i][1];
export const Pronoun = (i: number) => (PEOPLE[i][1] === "she" ? "She" : "He");
export const possessive = (i: number) => (PEOPLE[i][1] === "she" ? "her" : "his");
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
