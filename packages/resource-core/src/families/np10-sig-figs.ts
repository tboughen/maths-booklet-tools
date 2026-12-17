/**
 * np10.06-calculate-3sf: NP10.06 Round numbers to a given number of significant figures (Year 8, Numbers and the
 * number system). Edexcel Higher calculator papers open with it: "Work out (a + b²) ÷ (c − d). Give your answer
 * correct to 3 significant figures" (June 2026 3H Q1).
 *
 * Levels: 1 One division (a ÷ b, a with 2 decimal places, b with 1) · 2 A fraction calculation (a + b²) over (c − d).
 * Every answer has a digit after the third significant figure, so rounding is needed, and its third figure is not 0, so
 * "correct to 3 s.f." prints all three figures. Rounding to 3 decimal places always gives something different, so that
 * mistake is never marked correct.
 *
 * Exact numbers: the value is a fraction of whole numbers (BigInt). Answer: rounded by the remainder; check: by long
 * division digit by digit (np14-calculator.ts).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { ordinaryFromSf, roundSfByDigits, roundSfByRemainder } from "./np14-calculator";
import { checkA4Template, line, num, oneQuestion } from "./retrieval-helpers";

export type SigFigValues = {
  level: number;
  /** Hundredths. */
  a: number;
  /** Tenths (level 1: the divisor). */
  b: number;
  /** Tenths (level 2 only). */
  c: number;
  /** Tenths (level 2 only). */
  d: number;
};

type Q = { t: bigint; b: bigint };
const big = BigInt;
/** The exact value as top / bottom. */
export function sigFigValue(v: SigFigValues): Q {
  if (v.level === 1) return { t: big(v.a) * 10n, b: big(v.b) * 100n };
  return { t: big(v.a + v.b * v.b) * 10n, b: big(100 * (v.c - v.d)) };
}
const approx = (q: Q) => Number(q.t) / Number(q.b);
/** A value stored in hundredths or tenths, as the card prints it. */
export const shown = (n: number, dp: number) => (n / 10 ** dp).toFixed(dp).replace(/\.?0+$/, "").replace(/^(\d+)/, (w) => num(Number(w)));
/** The calculation as the card prints it: a stacked fraction. */
export function sigFigSum(v: SigFigValues): string {
  if (v.level === 1) return `{${shown(v.a, 2)}/${shown(v.b, 1)}}`;
  return `{${shown(v.a, 2)}+${shown(v.b, 1)}^2/${shown(v.c, 1)}-${shown(v.d, 1)}}`;
}
/** The value correct to `k` decimal places, as an ordinary number (for a mistake that rounds to places, not figures). */
export function toPlaces(q: Q, k: number): string {
  const top = q.t * 10n ** big(k);
  let m = top / q.b;
  if (2n * (top % q.b) >= q.b) m += 1n;
  const s = m.toString().padStart(k + 1, "0");
  return k ? `${s.slice(0, -k)}.${s.slice(-k)}` : s;
}
/** The first `k` figures of the calculator display (more than 3), as an ordinary number. */
export const displayFigures = (q: Q, k = 10) => ordinaryFromSf(roundSfByDigits(q, k));

export const calculate3sf: QuestionFamily<SigFigValues> = {
  id: "np10.06-calculate-3sf",
  version: 1,
  objective: "NP10.06",
  title: "Calculate, then round to 3 significant figures",
  levels: [
    { level: 1, name: "One division", adds: "Divide on a calculator, then round the display to 3 significant figures." },
    { level: 2, name: "A fraction calculation", adds: "A square on top and a subtraction underneath: work out the top and the bottom first (or use the fraction key), then round to 3 significant figures." },
  ],
  draw(r, level) {
    if (level === 1) return { level, a: r.int(1000, 9999), b: r.int(15, 99), c: 0, d: 0 };
    return { level, a: r.int(1000, 7000), b: r.int(15, 49), c: r.int(30, 79), d: r.int(5, 25) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level === 2 && v.c - v.d < 15) out.push("The bottom is at least 1.5.");
    if (v.a % 10 === 0) out.push("a has 2 decimal places.");
    if (v.b % 10 === 0 || (level === 2 && (v.c % 10 === 0 || v.d % 10 === 0))) out.push("Every number given has 1 decimal place.");
    const q = sigFigValue(v);
    if (q.b <= 0n) return [...out, "The bottom is positive."];
    const x = approx(q);
    if (x < (level === 1 ? 1 : 10) || x >= 100) out.push(level === 1 ? "The answer is from 1 to 100." : "The answer is from 10 to 100.");
    const r3 = roundSfByRemainder(q, 3, true);
    if (r3.a.endsWith("0")) out.push("The third significant figure is not 0.");
    if (roundSfByDigits(q, 12).a.replace(".", "").length <= 3) out.push("The value needs rounding.");
    if (ordinaryFromSf(r3) === toPlaces(q, 3).replace(/\.?0+$/, "")) out.push("3 decimal places gives a different answer.");
    return out;
  },
  answer: (v) => ordinaryFromSf(roundSfByRemainder(sigFigValue(v), 3, true)),
  check: (v) => ordinaryFromSf(roundSfByDigits(sigFigValue(v), 3, true)),
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.c}|${v.d}`,
  features(v): Features {
    return { level: v.level, size: approx(sigFigValue(v)) < 10 ? "units" : "tens" };
  },
  card(v, template) {
    const q = sigFigValue(v);
    return oneQuestion(template, {
      ask: `Work out ${sigFigSum(v)}. Give your answer correct to 3 significant figures.`,
      part: sigFigSum(v),
      full: [line(displayFigures(q), "", "Calculator display:")],
      answer: line(calculate3sf.answer(v)),
    });
  },
  checkTemplate: checkA4Template,
};

export const NP10_SIG_FIGS = [calculate3sf] as unknown as QuestionFamily<never>[];
