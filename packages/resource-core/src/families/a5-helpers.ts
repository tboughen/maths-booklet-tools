/**
 * Shared pieces for the A5 families (Year 8, Pattern sniffing, taught from 4 February 2027). Objectives (Hanley Castle
 * scheme, curriculum workbook V26):
 *   A5.01 Use the language of sequences                      A5.10 Generate terms from a position-to-term rule
 *   A5.02 Find the next term in a linear sequence             A5.11 Find the nth term of an ascending linear sequence
 *   A5.03 Find a missing term in a linear sequence            A5.12 Find the nth term of a descending linear sequence
 *   A5.04 Generate a linear sequence from its description     A5.13 Use the nth term to decide if a number is in it
 *   A5.05 Recognise simple arithmetic progressions            A5.14 Special sequences: square, cube, triangular
 *   A5.06 Use a term-to-term rule to generate a sequence      A5.15 Recognise and use the Fibonacci sequence
 *   A5.07 Find the term-to-term rule for a sequence           A5.16 Generate Fibonacci type sequences
 *   A5.08 Use a term-to-term rule (linear)                    A5.17 Fibonacci type problems, including algebraic
 *   A5.09 Use a term-to-term rule (non-linear: ×2, ×3, ×0.5)
 * Nothing from later units: no quadratic sequences or geometric nth terms (A15), no solving beyond one step.
 * The scheme names no school method for sequences, so the help follows Edexcel's mark schemes: the difference, then
 * the times table it belongs to (the nth term); solve "nth term = N" for a whole n (is it a term?).
 *
 * Card form. Every A5 family makes a one-question card: [question, help (by `help`), working space, answer line(s)].
 * Template options (the values, key and answer of a seed never change with any of them):
 * - `help`: "full" (the default: a frame the pupil fills, every value in it a hidden answer), "frame" (one line saying
 *   what to do first), "none" (working space only).
 * - `starter: true` (a silent-starter slot, where the family has `starterForm`): the question, a little working and the
 *   answer line(s), no help.
 *
 * Terms print as Edexcel prints them: spaced, without commas ("7     13     19"), a missing term as "......", a true
 * minus (−5), letters italic (*n*).
 */
import type { Card } from "../schema";
import { helpOf, starterBeside, starterOf, type Help } from "./a4-helpers";
import { card, working } from "./gm8-helpers";
import { frame, line, longLine, NB, SPACED, text } from "./np4-helpers";

export type Item = Card["items"][number];
export { card, frame, helpOf, line, longLine, NB, starterOf, text, working, type Help };

export const MINUS = "−";
/** A whole number with a true minus: −5. */
export const sn = (n: number) => (n < 0 ? `${MINUS}${-n}` : String(n));
/** Terms as Edexcel prints them, spaced; null prints "......" (a missing term). */
export const termsText = (xs: readonly (number | string | null)[]) => xs.map((x) => (x === null ? "......" : typeof x === "number" ? sn(x) : x)).join(SPACED);
/** Listed answers, a comma and a space: "5, 9, 13". */
export const listAnswer = (xs: readonly number[]) => xs.map(sn).join(", ");
/** 1st, 2nd, 3rd, 4th ... 11th, 12th, 13th, 21st. */
export const ordinal = (n: number) => {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
};
/** A number word for small counts in a question: "four", "five". */
export const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** a·n + b as Edexcel writes it: "4*n* + 3", "5*n*", "*n* − 2"; descending with the number first, "20 − 3*n*". */
export function nthText(a: number, b: number, letter = "n"): string {
  const L = `*${letter}*`;
  const coef = (c: number) => (c === 1 ? L : `${c}${L}`);
  if (a > 0) return b > 0 ? `${coef(a)} + ${b}` : b < 0 ? `${coef(a)} ${MINUS} ${-b}` : coef(a);
  if (b > 0) return `${b} ${MINUS} ${coef(-a)}`;
  return b < 0 ? `${MINUS}${coef(-a)} ${MINUS} ${-b}` : `${MINUS}${coef(-a)}`;
}
/** The nth term a·n + b worked out by substitution: the term in position n. */
export const nthValue = (a: number, b: number, n: number) => a * n + b;

/** Circle one of the options (its index saved as the answer, marked only on the answers copy). */
export const choice = (options: string[], answer: number): Item => ({ type: "choice", mode: "circle", options, answer }) as unknown as Item;
/** A table of rows (no heading row: the first row is shaded); cells "[x]" are hidden answers, "" blank. */
export function rowsTable(rows: string[][]): Item {
  return {
    type: "table",
    rows: rows.map((r) => r.map((c) => (c.startsWith("[") && c.endsWith("]") ? { text: c.slice(1, -1), state: "hidden" } : c === "" ? { text: "", state: "blank" } : { text: c, state: "supplied" }))),
  } as unknown as Item;
}
/** A full-width ruled line holding a hidden answer (reasons and sentences). */
export const ruled = (answer: string): Item => longLine(answer);

export type Parts = {
  /** The question: text, terms and pictures. */
  ask: Item[];
  /** Full help: a frame the pupil fills (hidden answers only). */
  full?: Item[];
  /** Frame help: one line saying what to do first. */
  frame?: Item[];
  /** Working space (mm) at each help: [full, frame, none]. */
  work?: [number, number, number];
  /** The answer line(s), always last. */
  answers: Item[];
  /** Model working written in the working space on the answers copy only (the pupil copy keeps the space empty). */
  worked?: string;
  /** Ruled reason lines after the working (printed at every help, and in the starter form). */
  reason?: Item[];
  /**
   * The starter form's items (a silent-starter slot: the question in as few lines as it can, no help, no working
   * space); when left out, the question, the answer lines and the reason lines.
   */
  starter?: (b: (item: Item) => Item) => Item[];
};
/** An item printed beside the item before it (one row of the card). */
export const beside = (item: Item): Item => ({ ...item, ...((item as { type: string }).type === "answerLine" ? { inline: false } : {}), beside: true }) as Item;

/** The card for a question at the template's help (see the file comment). */
export function a5Card(template: Card | undefined, p: Parts): Card {
  const reason = p.reason ?? [];
  if (starterOf(template)) return card(p.starter ? p.starter(starterBeside(template) ? beside : (i) => i) : [...p.ask, ...p.answers, ...reason]);
  const help = helpOf(template);
  const [wf, wr, wn] = p.work ?? [10, 16, 20];
  const items: Item[] = [...p.ask];
  const space = (mm: number): Item => (p.worked ? ({ ...working(mm), answer: p.worked } as Item) : working(mm));
  if (help === "full") items.push(...(p.full ?? []), space(wf));
  else if (help === "frame") items.push(...(p.frame ?? []), space(wr));
  else items.push(space(wn));
  items.push(...p.answers, ...reason);
  return card(items);
}

/** For a family's checkTemplate: refuses an unknown help once, before any draw. */
export const checkTemplate = (template?: Card) => void helpOf(template);

/** Names with their own pronouns, so a question never guesses one from a name. */
export const PEOPLE = [["Amir", "he"], ["Beth", "she"], ["Chloe", "she"], ["Dev", "he"], ["Ella", "she"], ["Femi", "he"], ["Grace", "she"], ["Harry", "he"], ["Isla", "she"], ["Jack", "he"], ["Noor", "she"], ["Omar", "he"]] as const;
