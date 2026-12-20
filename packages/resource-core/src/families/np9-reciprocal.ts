/**
 * np9.11-reciprocal: the reciprocal of a number (NP9.11 "dividing a fraction is the same as multiplying by the
 * reciprocal", Year 7). Edexcel Higher: "Write down the reciprocal of 0.4" (June 2026 3H Q3a, 13% in one Year 11
 * class's mock: most dropped the zero and the point, or gave −0.4).
 *
 * Levels: 1 Whole numbers (the reciprocal of 8 is 1/8) · 2 Fractions (the reciprocal of 3/4 is 4/3; of 1/5 is 5)
 * · 3 Decimals (the reciprocal of 0.16 is 6.25; of 2.5 is 0.4), answers as decimals of at most 3 places.
 *
 * Exact numbers. Answer: 1 ÷ the number; check: the number as a fraction turned upside down.
 */
import type { Features, QuestionFamily } from "../engine/family";
import { div, frac, type Fraction } from "../engine/fraction";
import { dec, isShort } from "./np17-review-helpers";
import { checkA4Template, line, oneQuestion } from "./retrieval-helpers";

export type ReciprocalValues = { level: number; /** The number as top/bottom (level 3: bottom a power of 10). */ n: number; d: number };

const fracText = (f: Fraction) => (f.d === 1 ? String(f.n) : `{${f.n}/${f.d}}`);
/** Every decimal for level 3: from 0.004 to 8, at most 3 places, whose reciprocal has at most 3 places and is not itself
 * (3.125, 0.032, 0.064 and 0.32 left out: they or their reciprocals need long division). */
export const RECIPROCAL_DECIMALS: number[] = (() => {
  const out: number[] = [];
  for (let n = 40; n <= 80000; n++) {
    if (n % 10000 === 0 || n % 10 !== 0 || [31250, 320, 640, 3200].includes(n)) continue;
    const x = frac(n, 10000), r = div(frac(1), x);
    if (isShort(r, 3) && n !== 10000) out.push(n);
  }
  return out;
})();
const numberOf = (v: ReciprocalValues) => frac(v.n, v.d);
const written = (v: ReciprocalValues, x: Fraction) => (v.level === 3 ? dec(x) : fracText(x));

export const reciprocal: QuestionFamily<ReciprocalValues> = {
  id: "np9.11-reciprocal",
  version: 3,
  objective: "NP9.11",
  title: "The reciprocal of a number",
  starterForm: true,
  levels: [
    { level: 1, name: "Whole numbers", adds: "The reciprocal of a whole number is 1 over it: the reciprocal of 8 is 1/8." },
    { level: 2, name: "Fractions", adds: "Turn the fraction upside down: the reciprocal of 3/4 is 4/3, and of 1/5 is 5." },
    { level: 3, name: "Decimals", adds: "1 ÷ the decimal: the reciprocal of 0.4 is 2.5, never 4 and never −0.4." },
  ],
  draw(r, level) {
    if (level === 1) return { level, n: r.int(2, 20), d: 1 };
    if (level === 2) return { level, n: r.int(1, 9), d: r.int(2, 12) };
    return { level, n: r.pick(RECIPROCAL_DECIMALS), d: 10000 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const x = numberOf(v);
    if (level === 2) {
      if (x.n !== v.n || x.d !== v.d) out.push("The fraction is in its simplest form.");
      if (v.n === v.d) out.push("The fraction is not 1.");
    }
    if (level === 3) {
      if (v.d !== 10000 || !RECIPROCAL_DECIMALS.includes(v.n)) out.push("A decimal whose reciprocal has at most 3 decimal places.");
    }
    return out;
  },
  answer: (v) => written(v, div(frac(1), numberOf(v))),
  check: (v) => {
    const x = numberOf(v);
    return written(v, frac(x.d, x.n));
  },
  key: (v) => `${v.level}|${v.n}/${v.d}`,
  features(v): Features {
    const x = numberOf(v);
    return { level: v.level, size: x.n < x.d ? "below 1" : "above 1" };
  },
  card(v, template) {
    const x = written(v, numberOf(v));
    return oneQuestion(template, {
      ask: `Write down the reciprocal of ${x}.`,
      part: x,
      full: [line(`1 ÷ ${x}`, "", "Reciprocal =")],
      answer: line(reciprocal.answer(v)),
    });
  },
  checkTemplate: checkA4Template,
};

export const NP9_RECIPROCAL = [reciprocal] as unknown as QuestionFamily<never>[];
