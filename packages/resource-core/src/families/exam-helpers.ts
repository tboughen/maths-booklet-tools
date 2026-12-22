/**
 * Shared pieces for the exam-first families (20 Dec 2026): the 25 scheme objectives that the most Edexcel exam parts
 * practise and that had no family yet (docs/content/QUESTION-ENGINE.md, "Exam-first families"). Each family makes a
 * one-question card in the retrieval form (./retrieval-helpers.ts):
 *   [stem items (a chart, a table), question, help lines (by `help`), working space, answer line]
 * Template options: `help` "full", "frame" or "none"; `form` "card" or "part"; `starter: true`. The values, key and
 * answer of a seed never change with any option.
 */
import type { Card } from "../schema";
import type { Features, FamilyLevel, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { checkA4Template, oneQuestion, type Item } from "./retrieval-helpers";

export * from "./retrieval-helpers";

/** What a family's card shows for its values. */
export type Shown = {
  /** Items printed above the question (a chart, a table, a stem sentence). */
  before?: Item[];
  /** The question as a whole card writes it. */
  ask: string;
  /** Only the part under a booklet instruction (form "part"). */
  part?: string;
  /** Help lines for help "full" and "frame" (frame falls back to full). */
  full?: Item[];
  frame?: Item[];
  /** The answer line (or the last of several). */
  answer: Item;
  /** Answer lines printed before the last one (several labelled answers). */
  more?: Item[];
};

type Spec<V extends { level: number }> = {
  id: string;
  version: number;
  objective: string;
  title: string;
  columns?: 1 | 2;
  starterForm?: true;
  levels: readonly FamilyLevel[];
  draw(r: Random, level: number): V | null;
  problems(v: V, level: number): string[];
  answer(v: V): string;
  check(v: V): string;
  key(v: V): string;
  features(v: V): Features;
  show(v: V, template?: Card): Shown;
};

/**
 * A family from its parts: the engine's level check ("the values are for another level") is added to `problems`, and
 * the card is the retrieval card with any stem items above it.
 */
export function examFamily<V extends { level: number }>(s: Spec<V>): QuestionFamily<V> {
  return {
    id: s.id,
    version: s.version,
    objective: s.objective,
    title: s.title,
    ...(s.columns ? { columns: s.columns } : {}),
    ...(s.starterForm ? { starterForm: s.starterForm } : {}),
    levels: s.levels,
    draw: s.draw,
    problems(v, level) {
      return [...(v.level !== level ? ["The values are for another level."] : []), ...s.problems(v, level)];
    },
    answer: s.answer,
    check: s.check,
    key: s.key,
    features: s.features,
    card(v, template) {
      const shown = s.show(v, template);
      const q = oneQuestion(template, shown);
      const items = [...(shown.before ?? []), ...q.items];
      if (shown.more?.length) items.splice(items.length - 1, 0, ...shown.more);
      return { ...q, items } as Card;
    },
    checkTemplate: checkA4Template,
  };
}

/** A raised index: 36^{1/2}, 27^{−2/3} (text.ts raises a braced fraction after ^ whole, never stacked). */
export const index = (n: number, d = 1) => `^{${n < 0 ? "−" : ""}${Math.abs(n)}${d === 1 ? "" : `/${d}`}}`;

/** A whole number written with a true minus. */
export const signed = (n: number) => (n < 0 ? `−${Math.abs(n)}` : String(n));

/** An exact decimal from a count of hundredths (or 1/10^dp), no grouping: 73 -> "0.73", 30 -> "0.3". */
export function decimalOf(count: number, dp = 2): string {
  const neg = count < 0, c = Math.abs(count);
  const s = String(c).padStart(dp + 1, "0");
  const whole = s.slice(0, s.length - dp), frac = s.slice(s.length - dp).replace(/0+$/, "");
  return `${neg ? "−" : ""}${whole}${frac ? `.${frac}` : ""}`;
}

/** Long division of whole numbers by hand, digit by digit: the quotient and remainder (a check that never uses /). */
export function longDivide(n: number, d: number): { q: number; r: number } {
  let r = 0, q = "";
  for (const ch of String(n)) {
    r = r * 10 + Number(ch);
    let k = 0;
    while (r >= d) { r -= d; k++; }
    q += String(k);
  }
  return { q: Number(q), r };
}

export const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
export const NAMES = ["Amir", "Beth", "Chloe", "Dev", "Ella", "Femi", "Grace", "Harry", "Isla", "Jack", "Kiran", "Lily", "Maya", "Noah"] as const;
