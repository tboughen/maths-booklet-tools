/**
 * NP14.00 (lesson 0 of Year 9 NP14 "Calculating", 14 Dec 2026): write numbers in standard form and back, and compare
 * numbers in standard form. Lesson 0 teaches the Year 8 skill (NP10.08) the NP14 lessons start from.
 * docs/content/QUESTION-ENGINE.md
 *
 * - np14.00-convert: 1 Large numbers, 1 significant figure (300 000 → 3 × 10⁵) · 2 Large numbers, 2 or 3 significant
 *   figures (45 600 000, 3 050 000) · 3 Small numbers, 1 to 3 significant figures (0.000 72) · 4 Back to ordinary
 *   numbers, large and small · 5 Mixed: either way, either size. Edexcel's one-mark pairs "write in standard form" and
 *   "write as an ordinary number" (June 2019 2F Q27, June 2019 2H Q8). School method (NP10.08): the first
 *   number is at least 1 and less than 10; the power is how many places the digits move (negative for small numbers).
 * - np14.00-compare: 1 Large numbers · 2 Small numbers · 3 Mixed, with a bigger first number but a smaller power.
 *   "Which is bigger?" as the NP14.01 check-in; Edexcel compares numbers in standard form in Nov 2019 3F Q28.
 *
 * Template options, as the A4 families (./a4-helpers.ts): `help` "full" (the first Your turn: numbered steps, the
 * first number and the power as blanks), "frame" (the blanks only), "none" (question, a little working space, the
 * answer line); `form` "card" or "part" (only the number, under a booklet instruction); `starter: true`.
 * The values, key and answer of a seed never change with any option.
 *
 * Exact numbers only: the mantissa is a string and the power an integer. Each answer is worked out two separate ways:
 * converting by digit strings and by BigInt place value (an integer times a power of ten).
 *
 * The school teaches that the decimal point never moves: the digits move places (Tim, 14 Dec 2026; booklet rule N54).
 * The "back" help asks which way the digits move: left for a positive power (the number gets bigger), right for a
 * negative one.
 */
import type { Features, FamilyLevel, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import type { Card } from "../schema";
import { checkA4Template, formOf, helpOf, starterOf } from "./a4-helpers";
import { answerLine, card, text, working } from "./gm8-helpers";
import { ordinary, ordinaryText, sfFromOrdinary, sfText, type SF } from "./np14-standard-form";

type Item = Card["items"][number];
const MINUS = "−";
const TEN = 10n;

const levelsOf = (xs: [string, string][]): FamilyLevel[] => xs.map(([name, adds], i) => ({ level: i + 1, name, adds }));
const line = (prefix: string, answer: string): Item => ({ type: "answerLine", prefix, suffix: "", answer, inline: false }) as Item;
const signed = (k: number) => (k < 0 ? `${MINUS}${-k}` : String(k));
const validMantissa = (a: string) => /^[1-9](\.\d*[1-9])?$/.test(a);
const sfDigits = (a: string) => a.replace(".", "").length;

/** Method 2 for writing in standard form: the ordinary number as an integer c ÷ 10^d, zeros stripped, digits counted. */
export function sfByPlaceValue(s: string): SF {
  const [w, f = ""] = s.split(".");
  let c = BigInt(w + f), e = -f.length;
  if (c <= 0n) throw new Error("Standard form needs a positive number.");
  while (c % TEN === 0n) { c /= TEN; e++; }
  const digits = c.toString();
  return { a: digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits, n: e + digits.length - 1 };
}
/** Method 2 for writing as an ordinary number: the mantissa's digits as an integer, times or divided by a power of 10. */
export function ordinaryByPlaceValue(x: SF): string {
  const [w, f = ""] = x.a.split(".");
  const c = BigInt(w + f), e = x.n - f.length;
  if (e >= 0) return (c * TEN ** BigInt(e)).toString();
  const s = c.toString().padStart(-e + 1, "0");
  const whole = s.slice(0, s.length + e), frac = s.slice(s.length + e).replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole;
}

/** A mantissa with exactly k significant figures (1 to 3); a middle zero is allowed at 3 (3.05). */
function mantissa(r: Random, k: number): string {
  const first = String(r.int(1, 9));
  if (k === 1) return first;
  if (k === 2) return `${first}.${r.int(1, 9)}`;
  return `${first}.${r.int(0, 9)}${r.int(1, 9)}`;
}
/** Large powers 2 to 9, small −1 to −6: ordinary numbers keep to 10 digits and 6 zeros after the point. */
const LARGE = [2, 9] as const, SMALL = [-6, -1] as const;
const inRange = (n: number, [lo, hi]: readonly [number, number]) => n >= lo && n <= hi;

/* ------------------------------------------------------------------------------------------------------------ */
/* np14.00-convert                                                                                              */
/* ------------------------------------------------------------------------------------------------------------ */

export type ConvertValues = { level: number; x: SF; dir: "to" | "from" };

/** The number the question gives: an ordinary number to write in standard form, or a standard form number. */
const given = (v: ConvertValues) => (v.dir === "to" ? ordinaryText(ordinary(v.x)) : sfText(v.x));
const ask = (v: ConvertValues) => (v.dir === "to" ? `Write ${given(v)} in standard form.` : `Write ${given(v)} as an ordinary number.`);

export const np1400Convert: QuestionFamily<ConvertValues> = {
  id: "np14.00-convert",
  version: 2,
  objective: "NP14.00",
  title: "Write numbers in standard form and back",
  starterForm: true,
  levels: levelsOf([
    ["Large numbers, 1 significant figure", "A large number with one non-zero digit, such as 300 000 or 7 000 000, written in standard form."],
    ["Large numbers, 2 or 3 significant figures", "Large numbers with two or three significant figures, such as 45 600 000 or 3 050 000 (a zero in the middle)."],
    ["Small numbers", "Numbers less than 1 with one to three significant figures, such as 0.00072, so the power of 10 is negative."],
    ["Back to ordinary numbers", "Standard form written as an ordinary number, large or small, such as 3.05 × 10 to the power 6 or 7.2 × 10 to the power −4."],
    ["Mixed", "Either way, large or small, one to three significant figures: the pupil decides which way the digits move."],
  ]),
  draw(r, level) {
    const small = level === 3 || (level >= 4 && r.chance(0.5));
    const dir = level <= 3 ? "to" : level === 4 ? "from" : r.chance(0.5) ? "to" : "from";
    const k = level === 1 ? 1 : level === 2 ? r.int(2, 3) : r.int(1, 3);
    const n = small ? r.int(SMALL[0], SMALL[1]) : r.int(LARGE[0], LARGE[1]);
    return { level, x: { a: mantissa(r, k), n }, dir };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (!validMantissa(v.x.a)) out.push("The number is in standard form (at least 1 and less than 10, no trailing zeros).");
    const k = sfDigits(v.x.a), small = v.x.n < 0;
    if (k > 3) out.push("At most three significant figures.");
    if (!inRange(v.x.n, small ? SMALL : LARGE)) out.push("Powers from −6 to −1 or from 2 to 9.");
    if (level === 1 && (k !== 1 || small)) out.push("Level 1: a large number with one significant figure.");
    if (level === 2 && (k < 2 || small)) out.push("Level 2: a large number with two or three significant figures.");
    if (level === 3 && !small) out.push("Level 3: a number less than 1.");
    if (level <= 3 && v.dir !== "to") out.push("Levels 1 to 3 write numbers in standard form.");
    if (level === 4 && v.dir !== "from") out.push("Level 4 writes standard form as an ordinary number.");
    return out;
  },
  answer: (v) => (v.dir === "to" ? sfText(sfFromOrdinary(ordinary(v.x))) : ordinaryText(ordinary(v.x))),
  check: (v) => (v.dir === "to" ? sfText(sfByPlaceValue(ordinaryByPlaceValue(v.x))) : ordinaryText(ordinaryByPlaceValue(v.x))),
  key: (v) => `${v.dir}|${sfText(v.x)}`,
  features(v): Features {
    return {
      way: v.dir === "to" ? "into standard form" : "to ordinary",
      size: v.x.n < 0 ? "small" : "large",
      sf: sfDigits(v.x.a),
      middleZero: /\.\d*0\d/.test(v.x.a) ? 1 : 0,
      power: v.x.n,
    };
  },
  card(v, template) {
    const to = v.dir === "to";
    if (starterOf(template)) return card([text(ask(v)), working(8), answerLine(np1400Convert.answer(v), "", "Answer:")]);
    const q: Item[] = formOf(template) === "part" ? [text(given(v))] : [text(ask(v))];
    const help = helpOf(template), places = Math.abs(v.x.n);
    // The digits move, the point stays (N54): 3.2 × 10⁴ is 32 000 with the digits 4 places left; 7.2 × 10⁻⁴ is 0.00072
    // with the digits 4 places right. Only the "back" help asks for the way.
    const way = v.x.n < 0 ? "right" : "left";
    // NP10.08: the first number (at least 1, less than 10), then the power from the places the digits move. Every
    // step is a blank (sign-off review, 14 Dec 2026: a printed first number or direction gave the skill away); the
    // full help adds the step numbers and the last step.
    const moves = `${places} place${places === 1 ? "" : "s"} ${way}`;
    const steps: Item[] = to
      ? [line("**1** First number:", v.x.a), line("**2** Power of 10:", signed(v.x.n)), text("**3** Write it in standard form.")]
      : [line("**1** The digits move:", moves), text("**2** Fill the gaps with zeros.")];
    const items: Item[] = help === "none" ? [] : help === "full" ? steps
      : to ? [line("First number:", v.x.a), line("Power of 10:", signed(v.x.n))] : [line("The digits move:", moves)];
    return card([...q, ...items, working(help === "none" ? 14 : 10), answerLine(np1400Convert.answer(v), "", "Answer:")]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np14.00-compare                                                                                              */
/* ------------------------------------------------------------------------------------------------------------ */

export type CompareValues = { level: number; x: SF; y: SF };

/** Method 1: the bigger by the index first, then the first numbers (both are in standard form). */
function biggerByIndex(v: CompareValues): SF {
  if (v.x.n !== v.y.n) return v.x.n > v.y.n ? v.x : v.y;
  return Number(v.x.a) > Number(v.y.a) ? v.x : v.y; // one or two decimal places: exact enough to order
}
/** Method 2: both as ordinary numbers over a common power of ten, compared as integers. */
function biggerByOrdinary(v: CompareValues): SF {
  const scale = (s: string, d: number) => { const [w, f = ""] = s.split("."); return BigInt(w + f.padEnd(d, "0")); };
  const p = ordinary(v.x), q = ordinary(v.y);
  const d = Math.max((p.split(".")[1] ?? "").length, (q.split(".")[1] ?? "").length);
  return scale(p, d) > scale(q, d) ? v.x : v.y;
}

export const np1400Compare: QuestionFamily<CompareValues> = {
  id: "np14.00-compare",
  version: 1,
  objective: "NP14.00",
  title: "Which is bigger? Compare numbers in standard form",
  starterForm: true,
  levels: levelsOf([
    ["Large numbers", "Two large numbers in standard form with different powers of 10, such as 3 × 10 to the power 5 or 9 × 10 to the power 4."],
    ["Small numbers", "Two small numbers with different negative powers of 10, such as 4 × 10 to the power −3 or 8 × 10 to the power −4."],
    ["Mixed, same or different powers", "Large or small; the powers may be the same (compare the first numbers) or the number with the bigger first number has the smaller power."],
  ]),
  draw(r, level) {
    const small = level === 2 || (level === 3 && r.chance(0.5));
    const n1 = small ? r.int(-6, -2) : r.int(4, 8);
    const same = level === 3 && r.chance(0.35);
    const n2 = same ? n1 : n1 - r.int(1, 2);
    // The trap: the number with the smaller power has the bigger first number (9 × 10⁴ against 3 × 10⁵).
    const a1 = String(r.int(1, 5)) + (r.chance(0.4) ? `.${r.int(1, 9)}` : "");
    const a2 = same ? `${r.int(1, 9)}.${r.int(1, 9)}` : String(r.int(Math.ceil(Number(a1)) + 1, 9)) + (r.chance(0.4) ? `.${r.int(1, 9)}` : "");
    const x: SF = { a: a1, n: n1 }, y: SF = { a: a2, n: n2 };
    return r.chance(0.5) ? { level, x, y } : { level, x: y, y: x };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (![v.x, v.y].every((s) => validMantissa(s.a) && sfDigits(s.a) <= 2)) out.push("Both are in standard form with at most two significant figures.");
    if (v.x.a === v.y.a && v.x.n === v.y.n) out.push("The two numbers differ.");
    const gap = Math.abs(v.x.n - v.y.n), small = v.x.n < 0;
    if ((v.y.n < 0) !== small) out.push("Both large or both small.");
    if (level <= 2 && (gap < 1 || gap > 2)) out.push("The powers differ by 1 or 2.");
    if (level === 1 && small) out.push("Level 1: large numbers.");
    if (!small && Math.min(v.x.n, v.y.n) < 2) out.push("Large numbers have a power of 2 or more.");
    if (level === 2 && !small) out.push("Level 2: small numbers.");
    if (gap > 0) {
      const [hi, lo] = v.x.n > v.y.n ? [v.x, v.y] : [v.y, v.x];
      if (Number(lo.a) <= Number(hi.a)) out.push("The number with the smaller power has the bigger first number.");
    }
    return out;
  },
  answer: (v) => sfText(biggerByIndex(v)),
  check: (v) => sfText(biggerByOrdinary(v)),
  key: (v) => [sfText(v.x), sfText(v.y)].sort().join("|"),
  features(v): Features {
    return { size: v.x.n < 0 ? "small" : "large", gap: Math.abs(v.x.n - v.y.n), bigFirst: biggerByIndex(v) === v.x ? "first" : "second" };
  },
  card(v, template) {
    const pair = `${sfText(v.x)} or ${sfText(v.y)}`;
    if (starterOf(template)) return card([text(`Which is bigger, ${pair}?`), working(8), answerLine(np1400Compare.answer(v), "", "Answer:")]);
    const q: Item[] = formOf(template) === "part" ? [text(pair)] : [text(`Which is bigger, ${pair}?`)];
    const help = helpOf(template);
    const items: Item[] = help === "none" ? [] : help === "full"
      ? [text("**1** Compare the powers of 10 first."), text("**2** Same power? Compare the first numbers.")]
      : [line(`${sfText(v.x)} =`, ordinaryText(ordinary(v.x))), line(`${sfText(v.y)} =`, ordinaryText(ordinary(v.y)))];
    return card([...q, ...items, working(help === "none" ? 14 : 10), answerLine(np1400Compare.answer(v), "", "Answer:")]);
  },
  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const NP14_CONVERT = [np1400Convert, np1400Compare] as unknown as QuestionFamily<never>[];
