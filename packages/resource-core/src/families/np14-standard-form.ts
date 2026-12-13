/**
 * NP14.01 to NP14.03: add, subtract, multiply and divide numbers in standard form (Year 9 NP14 "Calculating",
 * engine-first NP14, 13 Dec 2026). docs/content/QUESTION-ENGINE.md
 *
 * - np14.01-add-subtract: 1 Large numbers, same power · 2 Large numbers, different powers · 3 Small numbers, same
 *   power · 4 Small numbers, different powers. The NP14.01 Your turn cards (Q1 to Q6, Q13 to Q18), Edexcel's
 *   "Work out 5.7 × 10² + 9.8 × 10³. Give your answer in standard form." (June 2025 1H Q5, Nov 2021 3H Q3 (c)) and
 *   the NP14.02 check-in G retrieval card. School method (unit plan): write each as an ordinary number, add or subtract
 *   with the place values lined up, then write the answer in standard form.
 * - np14.02-multiply: 1 Product under 10 · 2 Product 10 or more · 3 Negative indices. NP14.02 Your turn (Q1 to Q6,
 *   Q13 to Q18), Edexcel's "(4 × 10³) × (6 × 10⁻⁵)" (June 2022 1H Q4 (c)), NP14.03 check-in G. Multiply the numbers,
 *   add the indices, write the answer in standard form.
 * - np14.03-divide: 1 Quotient 1 or more · 2 Quotient less than 1 · 3 Negative indices. NP14.03 Your turn (Q1 to Q6,
 *   Q13 to Q18), Edexcel's "(2.52 × 10⁵) ÷ (4 × 10⁻³)" (June 2017 1H Q8 (b)). Divide the numbers, subtract the
 *   indices, write the answer in standard form. Divisions in Edexcel brackets, as the lesson prints them.
 *
 * Template options, as the A4 families (./a4-helpers.ts):
 * - `help`: "full" (the default: what the lesson's first Your turn card prints: for adding, both ordinary numbers
 *   given and the sum to finish; for multiplying and dividing, the Numbers and Indices lines to fill), "frame" (the
 *   same steps with every blank empty: the conversions, then the sum or the two calculations written by the pupil),
 *   "none" (the question and working space only).
 * - `form`: "card" ("Work out ... Give your answer in standard form.") or "part" (only the calculation, so a booklet
 *   instruction can ask several as parts).
 * - `starter: true`: the silent-starter form (A5 slot): the question and a short working space.
 * The values, key and answer of a seed never change with any option.
 *
 * Exact numbers only: every number is a mantissa string ("2.4") and a power of ten; arithmetic is BigInt. Each answer
 * is worked out by the index rules (mantissas and indices, then one shift back into standard form) and checked by the
 * lesson's other way: ordinary numbers (digit strings added in columns, or BigInt products and long division), then
 * standard form read off the digits by counting places.
 *
 * Year 9 limits (NP14.05 unit-info "later"): no calculator (NP14.04), no rounding or bounds, mantissas of at most two
 * significant figures in the question (three at np14.03 level 3, as Edexcel's 2.52), answers of at most three.
 */
import type { Features, FamilyLevel, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import type { Card } from "../schema";
import { checkA4Template, formOf, helpOf, starterOf } from "./a4-helpers";
import { answerLine, card, text, working } from "./gm8-helpers";

type Item = Card["items"][number];
const NB = " ";
const MINUS = "−";

/* ------------------------------------------------------------------------------------------------------------ */
/* Exact standard form                                                                                          */
/* ------------------------------------------------------------------------------------------------------------ */

/** a × 10^n with the mantissa as plain text ("2.4", "7"), 1 ≤ a < 10, no trailing zeros. */
export type SF = { a: string; n: number };

const TEN = 10n;
const pow10 = (k: number): bigint => TEN ** BigInt(k);
/** "2.4" → 24 and 1 decimal place. */
function scaled(a: string): { c: bigint; d: number } {
  const [w, f = ""] = a.split(".");
  return { c: BigInt(w + f), d: f.length };
}
const sfDigits = (a: string) => a.replace(".", "").replace(/^0+/, "").length;
/** Signed text with a true minus. */
const signed = (k: number) => (k < 0 ? `${MINUS}${-k}` : String(k));
/** The power as the renderer raises it: 10^4, 10^{−3}. */
const tenTo = (n: number) => (n < 0 ? `10^{${MINUS}${-n}}` : `10^${n}`);
/** a × 10^n as printed (non-breaking spaces keep it on one line). */
export const sfText = (x: SF) => `${x.a}${NB}×${NB}${tenTo(x.n)}`;
const bracketed = (x: SF) => `(${sfText(x)})`;
const validMantissa = (a: string) => /^[1-9](\.\d*[1-9])?$/.test(a);

/** Method 1 (index rules): the integer c × 10^e written in standard form by stripping zeros and counting digits. */
function sfFromInt(c: bigint, e: number): SF {
  if (c <= 0n) throw new Error("Standard form needs a positive number.");
  while (c % TEN === 0n) { c /= TEN; e++; }
  const s = c.toString();
  return { a: s.length > 1 ? `${s[0]}.${s.slice(1)}` : s, n: e + s.length - 1 };
}
/** The value of x as an integer c × 10^e. */
function asInt(x: SF): { c: bigint; e: number } {
  const { c, d } = scaled(x.a);
  return { c, e: x.n - d };
}

/* Method 2 (ordinary numbers): digit strings, as a pupil writes them. */

/** x as an ordinary number ("53000", "0.0067"). */
export function ordinary(x: SF): string {
  const [w, f = ""] = x.a.split(".");
  const digits = w + f;
  const point = 1 + x.n; // place of the decimal point after this many digits
  if (point <= 0) return `0.${"0".repeat(-point)}${digits}`;
  if (point >= digits.length) return digits + "0".repeat(point - digits.length);
  return `${digits.slice(0, point)}.${digits.slice(point)}`;
}
/** An ordinary number as printed: thousands gaps from four digits ("3 000", "53 000"), decimals as they are. */
export function ordinaryText(s: string): string {
  const [w, f] = s.split(".");
  const g = w.length >= 4 ? w.replace(/\B(?=(\d{3})+(?!\d))/g, NB) : w;
  return f !== undefined ? `${g}.${f}` : g;
}
/** Both numbers' digits lined up at the point: whole parts padded on the left, decimals on the right. */
function lineUp(p: string, q: string): { x: number[]; y: number[]; point: number } {
  const [pw, pf = ""] = p.split("."), [qw, qf = ""] = q.split(".");
  const W = Math.max(pw.length, qw.length) + 1, F = Math.max(pf.length, qf.length);
  const row = (w: string, f: string) => (w.padStart(W, "0") + f.padEnd(F, "0")).split("").map(Number);
  return { x: row(pw, pf), y: row(qw, qf), point: W };
}
/** Column addition or subtraction (p − q, p ≥ q) of two ordinary numbers, carrying and exchanging digit by digit. */
export function columns(p: string, q: string, op: "+" | "-"): string {
  const { x, y, point } = lineUp(p, q);
  const out = new Array<number>(x.length).fill(0);
  let carry = 0;
  for (let i = x.length - 1; i >= 0; i--) {
    let d = op === "+" ? x[i] + y[i] + carry : x[i] - y[i] - carry;
    if (op === "+") { carry = d >= 10 ? 1 : 0; d %= 10; } else { carry = d < 0 ? 1 : 0; if (d < 0) d += 10; }
    out[i] = d;
  }
  if (carry) throw new Error("Column subtraction went below zero.");
  const w = out.slice(0, point).join("").replace(/^0+(?=\d)/, "");
  const f = out.slice(point).join("").replace(/0+$/, "");
  return f ? `${w}.${f}` : w;
}
/** Standard form read off an ordinary number: the first non-zero digit, and how many places the point moves. */
export function sfFromOrdinary(s: string): SF {
  const [w, f = ""] = s.split(".");
  const ww = w.replace(/^0+/, "");
  let digits: string, n: number;
  if (ww) { digits = ww + f; n = ww.length - 1; } else {
    const i = f.search(/[1-9]/);
    if (i < 0) throw new Error("Zero has no standard form.");
    digits = f.slice(i); n = -(i + 1);
  }
  digits = digits.replace(/0+$/, "");
  return { a: digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits, n };
}
/** An ordinary number as a fraction top / 10^d. */
function ordToInt(s: string): { c: bigint; d: number } {
  const [w, f = ""] = s.split(".");
  return { c: BigInt(w + f), d: f.length };
}
/** top / 10^d as an ordinary number. */
function intToOrd(c: bigint, d: number): string {
  const s = c.toString().padStart(d + 1, "0");
  if (!d) return s;
  const f = s.slice(s.length - d).replace(/0+$/, "");
  return f ? `${s.slice(0, s.length - d)}.${f}` : s.slice(0, s.length - d);
}
/** Long division top ÷ bottom of positive integers as an ordinary number; throws if it does not end in 30 places. */
function longDivide(top: bigint, bottom: bigint): string {
  const whole = top / bottom;
  let rest = top % bottom, f = "";
  for (let i = 0; rest && i < 30; i++) { rest *= TEN; f += (rest / bottom).toString(); rest %= bottom; }
  if (rest) throw new Error("The division does not end.");
  return f ? `${whole}.${f}` : whole.toString();
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Shared card pieces                                                                                           */
/* ------------------------------------------------------------------------------------------------------------ */

const levelsOf = (xs: [string, string][]): FamilyLevel[] => xs.map(([name, adds], i) => ({ level: i + 1, name, adds }));
const line = (prefix: string, answer: string): Item => ({ type: "answerLine", prefix, suffix: "", answer, inline: false }) as Item;
const STEP3 = "**3** Write the answer in standard form.";

/** The card around a calculation: question, help items, working space, answer line. */
function calcCard(expr: string, help: Item[], answer: SF, template: Card | undefined, roomMm: number): Card {
  if (starterOf(template)) return card([text(`Work out ${expr}.`), text("Give your answer in standard form."), working(12), answerLine(sfText(answer), "", "Answer:")]);
  const q: Item[] = formOf(template) === "part" ? [text(expr)] : [text(`Work out ${expr}.`), text("Give your answer in standard form.")];
  const helping = helpOf(template) !== "none";
  return card([...q, ...(helping ? help : []), working(helping ? roomMm : 40), answerLine(sfText(answer), "", "Answer:")]);
}

/** Draws a mantissa with one or two significant figures ("7", "2.4"). */
const mantissa = (r: Random, twoSf: boolean) => (twoSf ? `${r.int(1, 9)}.${r.int(1, 9)}` : String(r.int(1, 9)));
/** Compares two positive standard form numbers: −1, 0 or 1. */
function compare(x: SF, y: SF): number {
  const p = asInt(x), q = asInt(y);
  const e = Math.min(p.e, q.e);
  const a = p.c * pow10(p.e - e), b = q.c * pow10(q.e - e);
  return a < b ? -1 : a > b ? 1 : 0;
}

/* ------------------------------------------------------------------------------------------------------------ */
/* np14.01-add-subtract                                                                                         */
/* ------------------------------------------------------------------------------------------------------------ */

export type AddValues = { level: number; x: SF; y: SF; op: "+" | "-" };

const addExpr = (v: AddValues) => `${sfText(v.x)} ${v.op === "+" ? "+" : MINUS} ${sfText(v.y)}`;
/** Method 1: both as integers over the same power of ten, added, then written in standard form. */
function addByIndex(v: AddValues): SF {
  const p = asInt(v.x), q = asInt(v.y);
  const e = Math.min(p.e, q.e);
  const a = p.c * pow10(p.e - e), b = q.c * pow10(q.e - e);
  return sfFromInt(v.op === "+" ? a + b : a - b, e);
}
/** Method 2 (the lesson's): ordinary numbers, columns, standard form from the digits. */
const addByColumns = (v: AddValues): SF => sfFromOrdinary(columns(ordinary(v.x), ordinary(v.y), v.op));

export const np1401AddSubtract: QuestionFamily<AddValues> = {
  id: "np14.01-add-subtract",
  version: 1,
  objective: "NP14.01",
  title: "Add and subtract in standard form",
  starterForm: true,
  levels: levelsOf([
    ["Large numbers, same power", "Two large numbers with the same power of 10 to add or subtract, such as 7000 + 6000 in standard form; the answer may need a new power."],
    ["Large numbers, different powers", "The powers of 10 differ by 1 or 2, as on Edexcel papers (570 + 9800 in standard form), so the place values must be lined up."],
    ["Small numbers, same power", "Small numbers: both have the same negative power of 10, such as 0.008 + 0.005 written in standard form."],
    ["Small numbers, different powers", "Small numbers whose negative powers of 10 differ by 1 or 2, such as 0.009 − 0.0004 written in standard form."],
  ]),
  draw(r, level) {
    const small = level >= 3, same = level % 2 === 1;
    const n1 = small ? r.int(-5, -2) : r.int(3, 6);
    const n2 = same ? n1 : n1 - (r.chance(0.8) ? 1 : 2);
    const op = r.chance(0.4) ? "-" : "+";
    let x: SF = { a: mantissa(r, r.chance(0.45)), n: n1 }, y: SF = { a: mantissa(r, r.chance(0.45)), n: n2 };
    if (op === "-" && compare(x, y) < 0) [x, y] = [y, x];
    if (op === "+" && !same && r.chance(0.4)) [x, y] = [y, x]; // the smaller first, as June 2025 1H Q5
    return { level, x, y, op };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (![v.x, v.y].every((s) => validMantissa(s.a))) out.push("Both numbers are in standard form.");
    if ([v.x, v.y].some((s) => sfDigits(s.a) > 2)) out.push("Each number has at most two significant figures.");
    const small = level >= 3, same = level % 2 === 1, gap = Math.abs(v.x.n - v.y.n);
    if (same ? gap !== 0 : gap < 1 || gap > 2) out.push(same ? "Both numbers have the same power." : "The powers differ by 1 or 2.");
    if ([v.x, v.y].some((s) => (small ? s.n > -2 || s.n < -6 : s.n < 2 || s.n > 6))) out.push(small ? "Powers from −6 to −2." : "Powers from 2 to 6.");
    if (v.op === "-" && compare(v.x, v.y) <= 0) out.push("A subtraction takes the smaller number from the larger.");
    else {
      const ans = addByIndex(v);
      if (sfDigits(ans.a) > 3) out.push("The answer has at most three significant figures.");
      if (ordinary(v.x).length > 9 || ordinary(v.y).length > 9) out.push("Ordinary numbers fit their help line (at most 9 characters).");
      if (ans.n === 0) out.push("The answer is not a power of 10 to the 0.");
    }
    return out;
  },
  answer: (v) => sfText(addByIndex(v)),
  check: (v) => sfText(addByColumns(v)),
  key: (v) => `${v.level}|${addExpr(v)}`,
  features(v): Features {
    const ans = addByIndex(v), top = Math.max(v.x.n, v.y.n);
    return {
      op: v.op === "+" ? "add" : "subtract",
      power: ans.n > top ? "up" : ans.n < top ? "down" : "same",
      gap: Math.abs(v.x.n - v.y.n),
      decimals: [v.x, v.y].filter((s) => s.a.includes(".")).length,
      order: compare(v.x, v.y) < 0 ? "smaller first" : "larger first",
    };
  },
  card(v, template) {
    const help = helpOf(template);
    const ox = ordinaryText(ordinary(v.x)), oy = ordinaryText(ordinary(v.y));
    const sum = ordinaryText(columns(ordinary(v.x), ordinary(v.y), v.op));
    const word = v.op === "+" ? "Add" : "Subtract", sign = v.op === "+" ? "+" : MINUS;
    // NP14.01 Q1 prints both ordinary numbers and leaves the sum; its emptied version leaves every step.
    const items: Item[] = help === "full"
      ? [text("**1** Ordinary numbers:"), text(`${sfText(v.x)} = ${ox}`), text(`${sfText(v.y)} = ${oy}`),
        // Long ordinary numbers put the sum on a line of its own, so the answer line keeps its room.
        ...(ox.length + oy.length > 14 ? [text(`**2** ${word}:`), line(`${ox} ${sign} ${oy} =`, sum)] : [line(`**2** ${word}: ${ox} ${sign} ${oy} =`, sum)]), text(STEP3)]
      : [text("**1** Ordinary numbers:"), line(`${sfText(v.x)} =`, ox), line(`${sfText(v.y)} =`, oy), line(`**2** ${word}:`, sum), text(STEP3)];
    return calcCard(addExpr(v), items, addByIndex(v), template, 26);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np14.02-multiply and np14.03-divide                                                                          */
/* ------------------------------------------------------------------------------------------------------------ */

export type MulDivValues = { level: number; x: SF; y: SF };

/** Index working as printed: "2 + 4", "4 + (−7)", "5 − (−3)", "−4 − 2". */
const indexSum = (p: number, q: number, op: "+" | "-") => `${signed(p)} ${op === "+" ? "+" : MINUS} ${q < 0 ? `(${signed(q)})` : q}`;
const mulExpr = (v: MulDivValues) => `${bracketed(v.x)} × ${bracketed(v.y)}`;
const divExpr = (v: MulDivValues) => `${bracketed(v.x)} ÷ ${bracketed(v.y)}`;

/** Method 1: multiply the mantissas exactly, add the indices, then move one place if the product is 10 or more. */
export function mulByIndex(v: MulDivValues): SF {
  const p = scaled(v.x.a), q = scaled(v.y.a);
  let c = p.c * q.c, d = p.d + q.d, n = v.x.n + v.y.n;
  if (c >= 10n * pow10(d)) { d += 1; n += 1; }
  while (d > 0 && c % TEN === 0n) { c /= TEN; d--; }
  return { a: intToOrd(c, d), n };
}
/** The product of the numbers (1.5 × 3 = 4.5), as the help line's answer. */
const numberProduct = (v: MulDivValues) => { const p = scaled(v.x.a), q = scaled(v.y.a); return intToOrd(p.c * q.c, p.d + q.d); };
/** Method 2: both as ordinary numbers, multiplied, standard form read off the digits. */
function mulByOrdinary(v: MulDivValues): SF {
  const p = ordToInt(ordinary(v.x)), q = ordToInt(ordinary(v.y));
  return sfFromOrdinary(intToOrd(p.c * q.c, p.d + q.d));
}

/** a ÷ b of two mantissas as an exact decimal (8.4 ÷ 2 = 4.2, 3 ÷ 6 = 0.5), or null if it does not end in 6 places. */
export function mantissaQuotient(a: string, b: string): string | null {
  const p = scaled(a), q = scaled(b);
  const top = p.c * pow10(q.d), bottom = q.c * pow10(p.d);
  for (let k = 0; k <= 6; k++) if ((top * pow10(k)) % bottom === 0n) return intToOrd((top * pow10(k)) / bottom, k);
  return null;
}
/** Method 1: divide the mantissas, subtract the indices, then move one place if the quotient is less than 1. */
export function divByIndex(v: MulDivValues): SF {
  const q = mantissaQuotient(v.x.a, v.y.a);
  if (q === null) throw new Error("The numbers do not divide exactly.");
  const s = sfFromOrdinary(q); // q is from 0.1 to 9.99: its own power is 0 or −1
  return { a: s.a, n: v.x.n - v.y.n + s.n };
}
/** Method 2: both as ordinary numbers, long division, standard form read off the digits. */
function divByOrdinary(v: MulDivValues): SF {
  const p = ordToInt(ordinary(v.x)), q = ordToInt(ordinary(v.y));
  // (p.c / 10^p.d) ÷ (q.c / 10^q.d) = p.c·10^q.d ÷ q.c·10^p.d
  return sfFromOrdinary(longDivide(p.c * pow10(q.d), q.c * pow10(p.d)));
}

/** Mantissas for multiplying and dividing: whole numbers 2 to 9, and decimals the lessons use. */
const WHOLE = ["2", "3", "4", "5", "6", "7", "8", "9"] as const;
const DECIMALS = ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "2.1", "2.4", "2.5", "3.2", "3.5", "4.5"] as const;
const nonZero = (r: Random, lo: number, hi: number) => { for (;;) { const k = r.int(lo, hi); if (k) return k; } };

export const np1402Multiply: QuestionFamily<MulDivValues> = {
  id: "np14.02-multiply",
  version: 1,
  objective: "NP14.02",
  title: "Multiply in standard form",
  starterForm: true,
  levels: levelsOf([
    ["Product under 10", "Multiply the numbers and add the indices; the product of the numbers is under 10, so the answer is already in standard form."],
    ["Product 10 or more", "The product of the numbers is 10 or more, such as 6 × 3 = 18, so it is changed to standard form and the index goes up by 1."],
    ["Negative indices", "One or both indices are negative (Edexcel June 2022: 4 × 10 to the power 3, times 6 × 10 to the power −5); the product may need changing too."],
  ]),
  draw(r, level) {
    // At most one decimal, as every NP14.02 card and Edexcel question.
    const dec = r.chance(level === 1 ? 0.45 : 0.25);
    const a = dec ? r.pick(DECIMALS) : r.pick(WHOLE), b = r.pick(WHOLE);
    const [x, y] = r.chance(0.5) ? [a, b] : [b, a];
    let n1: number, n2: number;
    if (level <= 2) { n1 = r.int(1, 8); n2 = r.int(1, 8); } else {
      n1 = nonZero(r, -9, 9); n2 = nonZero(r, -9, 9);
      if (n1 > 0 && n2 > 0) { if (r.chance(0.5)) n1 = -n1; else n2 = -n2; }
    }
    return { level, x: { a: x, n: n1 }, y: { a: y, n: n2 } };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (![v.x, v.y].every((s) => validMantissa(s.a))) out.push("Both numbers are in standard form.");
    if ([v.x, v.y].filter((s) => s.a.includes(".")).length > 1) out.push("At most one number has a decimal.");
    if ([v.x, v.y].some((s) => s.n === 0)) out.push("No power of 10 to the 0 in the question.");
    const big = scaled(numberProduct(v)).c >= 10n * pow10(scaled(numberProduct(v)).d);
    const ans = mulByIndex(v);
    if (sfDigits(ans.a) > 2) out.push("The answer has at most two significant figures (a times-table product).");
    if (level === 1 && big) out.push("The product of the numbers is under 10.");
    if (level === 2 && !big) out.push("The product of the numbers is 10 or more.");
    if (level <= 2 && (v.x.n < 1 || v.y.n < 1)) out.push("Positive indices only.");
    if (level === 3 && v.x.n > 0 && v.y.n > 0) out.push("At least one index is negative.");
    if (ans.n === 0) out.push("The answer's index is not 0.");
    if (Math.abs(ans.n) > 12) out.push("The answer's index is at most 12 either way.");
    if (level <= 2 && v.x.n + v.y.n > 12) out.push("The indices add to at most 12.");
    if (level === 1 && v.x.n === 1 && v.y.n === 1) out.push("At most one index is 1.");
    return out;
  },
  answer: (v) => sfText(mulByIndex(v)),
  check: (v) => sfText(mulByOrdinary(v)),
  key: (v) => `${v.level}|${mulExpr(v)}`,
  features(v): Features {
    const pd = scaled(numberProduct(v));
    return {
      product: pd.c >= 10n * pow10(pd.d) ? "10 or more" : "under 10",
      decimal: v.x.a.includes(".") || v.y.a.includes(".") ? 1 : 0,
      negatives: [v.x, v.y].filter((s) => s.n < 0).length,
      answerSign: mulByIndex(v).n < 0 ? "negative" : "positive",
      one: v.x.n === 1 || v.y.n === 1 ? 1 : 0,
    };
  },
  card(v, template, level) {
    const help = helpOf(template), lv = level ?? v.level;
    const nums = `${v.x.a} × ${v.y.a}`, idx = indexSum(v.x.n, v.y.n, "+");
    const pd = numberProduct(v), sum = signed(v.x.n + v.y.n);
    const step3 = text(lv === 2 ? "**3** Change to standard form." : STEP3);
    // NP14.02 Q1: "1 Numbers: 3 × 2 = ___", "2 Indices: 2 + 4 = ___"; its emptied version leaves the sums too.
    const items: Item[] = help === "full"
      ? [line(`**1** Numbers: ${nums} =`, pd), line(`**2** Indices: ${idx} =`, sum), step3]
      : [line("**1** Numbers:", `${nums} = ${pd}`), line("**2** Indices:", `${idx} = ${sum}`), step3];
    return calcCard(mulExpr(v), items, mulByIndex(v), template, 26);
  },
  checkTemplate: checkA4Template,
};

const DECIMAL_DIVISORS = ["1.5", "2.5", "1.2"] as const;
/**
 * First numbers a that b divides exactly: a = b × q is a mantissa (1 ≤ a < 10) with at most two significant figures
 * (three over a whole divisor when `three`, as Edexcel's 2.52 ÷ 4), q ≥ 1 when `up` (never 1) and q < 1 otherwise;
 * over a decimal divisor q is whole.
 */
function firstNumbers(b: string, up: boolean, three: boolean): string[] {
  const out: string[] = [], whole = !b.includes(".");
  const p = scaled(b);
  for (let k = 1; k < 1000; k++) {
    const q = intToOrd(BigInt(k), 2), s = scaled(q);
    if (up ? k <= 100 : k >= 100) continue;
    if (!whole && k % 100) continue;
    const a = intToOrd(p.c * s.c, p.d + s.d);
    if (validMantissa(a) && sfDigits(a) <= (three && whole ? 3 : 2) && sfDigits(q) <= 2) out.push(a);
  }
  return out;
}

export const np1403Divide: QuestionFamily<MulDivValues> = {
  id: "np14.03-divide",
  version: 1,
  objective: "NP14.03",
  title: "Divide in standard form",
  starterForm: true,
  levels: levelsOf([
    ["Quotient 1 or more", "Divide the numbers and subtract the indices; the first number is the bigger, so the answer is already in standard form."],
    ["Quotient less than 1", "The numbers divide to less than 1, such as 3 ÷ 6 = 0.5, so it is changed to standard form and the index goes down by 1."],
    ["Negative indices", "One or both indices are negative, so subtracting a negative index adds (Edexcel June 2017: 2.52 × 10 to the power 5, divided by 4 × 10 to the power −3)."],
  ]),
  draw(r, level) {
    // The divisor first, then a first number it divides exactly (a = b × q) from the list of them, so every
    // divisor and quotient comes up evenly. A decimal divisor about one card in five, only with a whole quotient.
    const up = level === 1 || (level === 3 && r.chance(0.5));
    const b = up && r.chance(0.2) ? r.pick(DECIMAL_DIVISORS) : r.pick(WHOLE);
    const a = r.pick(firstNumbers(b, up, level === 3 && r.chance(0.25)));
    let n1: number, n2: number;
    if (level === 1) { n2 = r.int(1, 8); n1 = r.int(n2 + 2, 12); } else if (level === 2) { n2 = r.int(1, 7); n1 = r.int(n2 + 3, 12); } else {
      n1 = nonZero(r, -9, 9); n2 = nonZero(r, -9, 9);
      if (n1 > 0 && n2 > 0) { if (r.chance(0.5)) n1 = -n1; else n2 = -n2; }
    }
    return { level, x: { a, n: n1 }, y: { a: b, n: n2 } };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (![v.x, v.y].every((s) => validMantissa(s.a))) out.push("Both numbers are in standard form.");
    const q = mantissaQuotient(v.x.a, v.y.a);
    if (q === null) { out.push("The numbers divide exactly."); return out; }
    if (sfDigits(v.y.a) > 2 || sfDigits(v.x.a) > (level === 3 && !v.y.a.includes(".") ? 3 : 2)) out.push("At most two significant figures in each number (three in the first at level 3 over a whole number, as 2.52 ÷ 4).");
    if (v.x.a === v.y.a) out.push("The numbers are not the same (no 1 × 10^n).");
    if ([v.x, v.y].some((s) => s.n === 0)) out.push("No power of 10 to the 0 in the question.");
    const less = Number(q) < 1; // q is an exact short decimal, so this comparison is exact
    const ans = divByIndex(v);
    if (sfDigits(ans.a) > 2) out.push("The answer has at most two significant figures.");
    if (level === 1 && less) out.push("The first number is the bigger, so the quotient is 1 or more.");
    if (level === 2 && !less) out.push("The quotient is less than 1.");
    if (level <= 2 && (v.x.n < 1 || v.y.n < 1)) out.push("Positive indices only.");
    if (level <= 2 && ans.n < 2) out.push("The answer's index is 2 or more, as the lesson's.");
    if (sfText(ans) === sfText(v.y)) out.push("The answer is not the number divided by (a square divided by its root).");
    if (v.y.a.includes(".") && !/^\d+$/.test(q)) out.push("Dividing by a decimal gives a whole number (7.5 ÷ 2.5 = 3), so it can be done without a calculator.");
    if (level === 3 && v.x.n > 0 && v.y.n > 0) out.push("At least one index is negative.");
    if (ans.n === 0) out.push("The answer's index is not 0.");
    if (Math.abs(ans.n) > 12) out.push("The answer's index is at most 12 either way.");
    return out;
  },
  answer: (v) => sfText(divByIndex(v)),
  check: (v) => sfText(divByOrdinary(v)),
  key: (v) => `${v.level}|${divExpr(v)}`,
  features(v): Features {
    const q = mantissaQuotient(v.x.a, v.y.a) ?? "0";
    return {
      quotient: Number(q) < 1 ? "less than 1" : "1 or more",
      decimal: v.y.a.includes(".") ? "divisor" : v.x.a.includes(".") ? "first" : "none",
      negatives: [v.x, v.y].filter((s) => s.n < 0).length,
      answerSign: divByIndex(v).n < 0 ? "negative" : "positive",
      one: v.y.n === 1 ? 1 : 0,
    };
  },
  card(v, template, level) {
    const help = helpOf(template), lv = level ?? v.level;
    const nums = `${v.x.a} ÷ ${v.y.a}`, idx = indexSum(v.x.n, v.y.n, "-");
    const q = mantissaQuotient(v.x.a, v.y.a) ?? "", diff = signed(v.x.n - v.y.n);
    const step3 = text(lv === 2 ? "**3** Change to standard form." : STEP3);
    // NP14.03 Q1: "1 Numbers: 6 ÷ 3 = ___", "2 Indices: 8 − 2 = ___"; its emptied version leaves the sums too.
    const items: Item[] = help === "full"
      ? [line(`**1** Numbers: ${nums} =`, q), line(`**2** Indices: ${idx} =`, diff), step3]
      : [line("**1** Numbers:", `${nums} = ${q}`), line("**2** Indices:", `${idx} = ${diff}`), step3];
    return calcCard(divExpr(v), items, divByIndex(v), template, 26);
  },
  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const NP14_STANDARD_FORM = [np1401AddSubtract, np1402Multiply, np1403Divide] as unknown as QuestionFamily<never>[];
