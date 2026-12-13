/**
 * Shared pieces for the SP1 families (Year 7, Measuring data; engine-first SP1, 13 Dec 2026): exact decimals, lists of
 * data, frequency tables and the card pieces every SP1 card uses.
 *
 * Card form, as the A4 and NP3 families (./a4-helpers.ts): [question text, help items (by `help`), working space,
 * answer line(s)]. Template options:
 * - `help`: "full" (the default: the steps or table columns a first lesson shows), "frame" (the frame with its blanks
 *   empty), "none" (working space only). The values, key and answer of a seed never change with `help`.
 * - `starter`: a silent-starter form (families with `starterForm`), laid out for an A5 slot.
 *
 * Exact numbers: every value is a whole number m over a power of ten (no floating-point arithmetic in an answer);
 * means are fractions (engine/fraction.ts) written as terminating decimals, never rounded.
 *
 * Year 7 limits (SP1 objectives, Hanley Castle scheme): lists and ungrouped frequency tables only. No charts or
 * diagrams (SP2 Presentation of data comes later), no grouped data (SP4), no stem-and-leaf (SP8), no quartiles (SP10),
 * no algebra for a missing value (the missing number is asked for in words).
 */
import type { Card } from "../schema";
import { frac, type Fraction } from "../engine/fraction";
import type { FamilyLevel } from "../engine/family";
import type { Random } from "../engine/random";
import { answerLine, card, text, working } from "./gm8-helpers";

export { answerLine, card, text, working };
export type Item = Card["items"][number];
export const NB = " ";
/** A list in a question or an answer: a comma and a wide gap (booklet rule N47). */
export const LIST_GAP = ",   ";
export const NAMES = ["Kai", "Mia", "Dev", "Amy", "Sam", "Zara", "Leo", "Ava", "Ben", "Isla", "Omar", "Ruby"] as const;

/* ------------------------------------------------------------------------------------------------------------ */
/* Exact decimals                                                                                               */
/* ------------------------------------------------------------------------------------------------------------ */

const P10 = (k: number) => 10 ** k;
/** m / 10^dp as text with exactly dp places and a true minus ("−3.5", "12", "4.0" when dp is 1). */
export function decText(m: number, dp = 0): string {
  const sign = m < 0 ? "−" : "";
  const s = String(Math.abs(m)).padStart(dp + 1, "0");
  return sign + (dp ? `${s.slice(0, s.length - dp)}.${s.slice(s.length - dp)}` : s);
}
/** A fraction whose denominator divides a power of ten, as decimal text with no trailing zeros; null if it recurs. */
export function fracDecimal(f: Fraction, maxDp = 6): string | null {
  for (let s = 0; s <= maxDp; s++) {
    const top = f.n * P10(s);
    if (top % f.d === 0) return decText(top / f.d, s);
  }
  return null;
}
/** The number of decimal places a terminating fraction needs (null if it recurs). */
export function placesOf(f: Fraction, maxDp = 6): number | null {
  for (let s = 0; s <= maxDp; s++) if ((f.n * P10(s)) % f.d === 0) return s;
  return null;
}
/** The value m / 10^dp as a fraction. */
export const decFrac = (m: number, dp = 0): Fraction => frac(m, P10(dp));
/** A list of values (m / 10^dp each) as booklet text. */
export const listText = (ms: readonly number[], dp = 0) => ms.map((m) => decText(m, dp)).join(LIST_GAP);

/* ------------------------------------------------------------------------------------------------------------ */
/* Template options                                                                                             */
/* ------------------------------------------------------------------------------------------------------------ */

export type Help = "full" | "frame" | "none";
export function helpOf(template?: Card): Help {
  const help = (template as { help?: unknown } | undefined)?.help ?? "full";
  if (help !== "full" && help !== "frame" && help !== "none") throw new Error(`help is "full", "frame" or "none", not ${JSON.stringify(help)}.`);
  return help;
}
export const starterOf = (template?: Card): boolean => { const v = (template as { starter?: unknown } | undefined)?.starter; return v === true || v === "beside"; };
export const checkSp1Template = (template?: Card) => { helpOf(template); };

/* ------------------------------------------------------------------------------------------------------------ */
/* Card pieces                                                                                                  */
/* ------------------------------------------------------------------------------------------------------------ */

export type Cell = { text: string; state: "supplied" | "blank" | "hidden"; tally?: true };
export const given = (t: string): Cell => ({ text: t, state: "supplied" });
export const hidden = (t: string): Cell => ({ text: t, state: "hidden" });
export const tallyCell = (n: number, state: "supplied" | "hidden"): Cell => ({ text: String(n), state, tally: true });
/** A table with a shaded heading row. */
export const table = (columns: string[], rows: Cell[][]): Item => ({ type: "table", columns, rows }) as unknown as Item;
/** An answer line across the column, with an optional label before it ("Amy:") and unit after it. */
export const answerRow = (answer: string, prefix = "", suffix = ""): Item => ({ type: "answerLine", prefix, suffix, answer, inline: false }) as unknown as Item;
/** A tick-one choice (mean, median, mode), the answer marked only on the answers copy. */
export const choice = (options: string[], answer: number): Item => ({ type: "choice", mode: "circle", options, answer }) as unknown as Item;

/* ------------------------------------------------------------------------------------------------------------ */
/* Levels and counting                                                                                          */
/* ------------------------------------------------------------------------------------------------------------ */

export type Level<V> = FamilyLevel & { draw(r: Random): V | null };
export const levelsOf = <V>(ls: Level<V>[]): FamilyLevel[] => ls.map(({ level, name, adds }) => ({ level, name, adds }));

/** How often each value comes up, in first-seen order. */
export function tallyOf<T>(xs: readonly T[]): Map<T, number> {
  const m = new Map<T, number>();
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
  return m;
}
/** n values from lo to hi (repeats allowed). */
export const someInts = (r: Random, n: number, lo: number, hi: number) => Array.from({ length: n }, () => r.int(lo, hi));
/** "1st", "2nd", "3rd", "11th", "22nd". */
export function ordinal(n: number): string {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}
/** Numbers sorted smallest first (a copy). */
export const ascending = (xs: readonly number[]) => [...xs].sort((a, b) => a - b);
