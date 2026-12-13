/**
 * Shared pieces for the A4 families (Year 8, Algebraic proficiency: tinkering; engine-first rebuild, 11 Dec 2026).
 *
 * Card form. Every A4 family makes a one-question card:
 *   [question text, help items (by `help`), working space, answer line]
 * The template carries options only (engine.py `template=`), never a layout to copy:
 * - `help`: "full" (the default: every step the booklet's own Your turn first shows), "frame" (the same frame with
 *   its blanks empty: brackets to fill, an empty grid, a bubble chain with hidden bubbles), "none" (working space only).
 *   The values, key and answer of a seed never change with `help`, and the answer line stays the same.
 * - `form`: "card" (the default: "Simplify 3^2 × 3^3") or "part" (the first text item is only "3^2 × 3^3", so a
 *   booklet can put several engine questions under one instruction as parts a), b), c): a4lib `parts()`).
 *
 * Maths text: letters italic (*x*), a true minus (−), powers as ^n (the renderer raises them), stacked fractions
 * as {a/b}. `alg("3ab^2 - 4")` writes "3*ab*^2 − 4".
 */
import type { Card } from "../schema";
import { answerLine, card, num, text, working } from "./gm8-helpers";

export { answerLine, card, num, text, working };
type Item = Card["items"][number];
export const NB = " ";

export type Help = "full" | "frame" | "none";
export type Form = "card" | "part";

/** The template's `help`, checked. */
export function helpOf(template?: Card): Help {
  const help = (template as { help?: unknown } | undefined)?.help ?? "full";
  if (help !== "full" && help !== "frame" && help !== "none") throw new Error(`help is "full", "frame" or "none", not ${JSON.stringify(help)}.`);
  return help;
}
/** The template's `form`, checked. */
export function formOf(template?: Card): Form {
  const form = (template as { form?: unknown } | undefined)?.form ?? "card";
  if (form !== "card" && form !== "part") throw new Error(`form is "card" or "part", not ${JSON.stringify(form)}.`);
  return form;
}
/**
 * The template's silent-starter form (`starter: true`, from engine-cards for a family with `starterForm`): the card is
 * laid out for an A5 starter slot. The values, key and answer never change with it.
 */
export const starterOf = (template?: Card): boolean => { const v = (template as { starter?: unknown } | undefined)?.starter; return v === true || v === "beside"; };
/** A starter form whose first answer line may print beside its diagram (a wide four-question slot). */
export const starterBeside = (template?: Card): boolean => (template as { starter?: unknown } | undefined)?.starter === "beside";

/** For a family's checkTemplate: refuses unknown help or form once, before any draw. */
export const checkA4Template = (template?: Card) => {
  helpOf(template);
  formOf(template);
};

/** Plain algebra ("3ab^2 - 4", "(x + 2)/3" is not handled: use {a/b}) in booklet maths markup. */
export function alg(s: string): string {
  return s
    .replace(/-/g, "−")
    .replace(/(^|[^^a-zA-Z*])([a-z]+)/g, (_m, pre: string, letters: string) => `${pre}*${letters}*`);
}

/** The question text: the instruction and the expression, or only the expression in part form. */
export function ask(instruction: string, expression: string, template?: Card): Item {
  return formOf(template) === "part" ? text(expression) : text(`${instruction} ${expression}`);
}

/** A one-question A4 card. */
export function a4Card(items: Item[]): Card {
  return card(items);
}

/** A term c·letters as written: 1x -> x, −1x -> −x, 3x^2 -> 3x^2. Letters already in plain form ("x^2y"). */
export function termText(c: number, letters: string, first: boolean): string {
  const size = Math.abs(c);
  const body = letters ? (size === 1 ? letters : `${size}${letters}`) : String(size);
  if (first) return (c < 0 ? "-" : "") + body;
  return (c < 0 ? " - " : " + ") + body;
}
/** Terms joined as an expression in plain algebra ("3x + 2y - 5"); zero terms dropped; "0" if none left. */
export function exprText(terms: readonly { c: number; v: string }[]): string {
  const kept = terms.filter((t) => t.c !== 0);
  if (!kept.length) return "0";
  return kept.map((t, i) => termText(t.c, t.v, i === 0)).join("");
}

export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export const gcdAll = (xs: readonly number[]) => xs.reduce((g, x) => gcd(g, x), 0);
