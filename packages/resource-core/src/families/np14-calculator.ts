/**
 * NP14.04 standard form on a scientific calculator (Year 9 NP14, engine-first, 13 Dec 2026). docs/content/QUESTION-ENGINE.md.
 * Every display and key strip is drawn by the calculator display Diagram Tool (packages/calculator-core).
 *
 * - np14.04-read-display: the lesson's "Read the display" card (Q7) and MC Q11: 1 An ordinary-number display
 *   (400000 → 4 × 10⁵), 2 E notation, positive power (6.02E23), 3 E notation, negative power (4.5E−6, 3.2E−05),
 *   4 E notation to an ordinary number (5.4E8 = 540 000 000).
 * - np14.04-calculate: stage 1 Your turn ("Work out (2.5 × 10⁴) × (3.6 × 10⁵)", Edexcel June 2017 2F Q15 (b),
 *   June 2018 3F Q18, Nov 2025 3F Q21 (a)): 1 Multiply, 2 Divide, 3 Negative powers, 4 Add and subtract.
 *   Help "full" is the lesson's first card: the key strip, and the display with the input typed and the answer for
 *   pupils; "frame" the three step labels; "none" working space only.
 * - np14.04-calculate-3sf: stage 2 Your turn ("Give your answer in standard form correct to 3 significant figures",
 *   June 2018 3H Q9 (a)): 1 Multiply, 2 Divide, 3 Negative powers. Help "full": step 1, the display (answer for pupils),
 *   a Standard form: line and step 3; "frame" the three step labels; "none" working space only.
 * - np14.04-key-sequence: stage 1's key sequences (Our turn step 1, Your turn Q2 "Keys:"): 1 Fill the keys, positive
 *   power, 2 Fill the keys, negative power ((−) before the power), 3 Read the keys.
 *
 * Template options as the A4 families (./a4-helpers.ts): `help` "full" | "frame" | "none", `form` "card" | "part"
 * (part: only "Work out ..." so a booklet instruction can say "Use your calculator. Give each answer in standard form.").
 * The values, key and answer of a seed never change with them.
 *
 * Exact numbers: every value is a BigInt c × 10^e (or a fraction of two BigInts for 3 s.f.). Answers are made by
 * digit strings (strip zeros, count digits, round by the next digit) and checked by comparing with powers of ten
 * (find n with 10^n ≤ x < 10^(n+1), divide and round by the remainder). No floating-point arithmetic reaches a card.
 * What a display shows follows a modern calculator in its usual setting: 10 significant figures, an ordinary number
 * from 0.01 up to 10^10, otherwise × 10 to a power.
 */
import type { QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import type { Card } from "../schema";
import { checkA4Template, formOf, helpOf } from "./a4-helpers";
import { card, diagram, text, working } from "./gm8-helpers";

type Item = Card["items"][number];
const NB = " ";
const MINUS = "−";
const TOOL = "calculator-display";
/** Keys a row in a booklet column: 7 keys are 73.4 mm. */
const KEYS_PER_ROW = 7;

/* ------------------------------------------------------------------------------------------------------------ */
/* Exact numbers                                                                                                */
/* ------------------------------------------------------------------------------------------------------------ */

/** The number c × 10^e, c a whole number (BigInt), positive. */
export type Ex = { c: bigint; e: number };
const TEN = 10n;
const pow10 = (k: number) => TEN ** BigInt(k);
/** A decimal string ("3.76", "7") as c × 10^e. */
export function ex(s: string): Ex {
  const [w, f = ""] = s.split(".");
  return { c: BigInt(w + f), e: -f.length };
}
/** a × 10^p as an exact number. */
const sfEx = (a: string, p: number): Ex => {
  const x = ex(a);
  return { c: x.c, e: x.e + p };
};
const mulEx = (x: Ex, y: Ex): Ex => ({ c: x.c * y.c, e: x.e + y.e });
/** Lines both numbers up on the smaller power of ten. */
const align = (x: Ex, y: Ex): [bigint, bigint, number] => {
  const e = Math.min(x.e, y.e);
  return [x.c * pow10(x.e - e), y.c * pow10(y.e - e), e];
};
const addEx = (x: Ex, y: Ex): Ex => {
  const [a, b, e] = align(x, y);
  return { c: a + b, e };
};
const subEx = (x: Ex, y: Ex): Ex => {
  const [a, b, e] = align(x, y);
  return { c: a - b, e };
};
/** x ÷ y when it is exact, else null. */
function divEx(x: Ex, y: Ex): Ex | null {
  // Scale the top until the division is exact or clearly never will be.
  for (let k = 0; k <= 12; k++) {
    const top = x.c * pow10(k);
    if (top % y.c === 0n) return { c: top / y.c, e: x.e - y.e - k };
  }
  return null;
}

/** Standard form with the mantissa as plain text ("2.28") and the power: method 1, by the digit string. */
export type SF = { a: string; n: number };
export function sfByDigits(x: Ex): SF {
  let s = x.c.toString(),
    e = x.e;
  while (s.length > 1 && s.endsWith("0")) {
    s = s.slice(0, -1);
    e++;
  }
  return { a: s.length > 1 ? `${s[0]}.${s.slice(1)}` : s, n: e + s.length - 1 };
}
/** Method 2: find n with 10^n ≤ x < 10^(n+1) by comparing with powers of ten, then x ÷ 10^n written out. */
export function sfByPowers(x: Ex): SF {
  if (x.c <= 0n) throw new Error("Standard form needs a positive number.");
  let n = 0;
  // x = c × 10^e compared with 10^n: c × 10^(e − n) against 1.
  const atLeast = (k: number) => (x.e - k >= 0 ? x.c * pow10(x.e - k) >= 1n : x.c >= pow10(k - x.e));
  n = x.e + 40;
  while (!atLeast(n)) n--;
  // a = x ÷ 10^n = c × 10^(e − n); written with as many places as it needs.
  const places = Math.max(0, n - x.e);
  const scaled = x.c * pow10(Math.max(0, x.e - n)); // whole number a × 10^places
  const digits = scaled.toString().padStart(places + 1, "0");
  const whole = digits.slice(0, digits.length - places),
    frac = digits.slice(digits.length - places).replace(/0+$/, "");
  return { a: frac ? `${whole}.${frac}` : whole, n };
}
/** The power as the booklet raises it: 10^4, 10^{−3}. */
const tenTo = (n: number) => (n < 0 ? `10^{${MINUS}${-n}}` : `10^${n}`);
/** a × 10^n as printed, kept on one line. */
export const sfText = (x: SF) => `${x.a}${NB}×${NB}${tenTo(x.n)}`;
const sfDigits = (a: string) => a.replace(".", "").length;
/** An ordinary number as printed: thousands spaced when five digits or more (540 000 000, 0.00035). */
export function ordinary(x: Ex): string {
  const s = x.c.toString();
  let w: string, f: string;
  if (x.e >= 0) {
    w = s + "0".repeat(x.e);
    f = "";
  } else {
    const p = s.padStart(-x.e + 1, "0");
    w = p.slice(0, p.length + x.e);
    f = p.slice(p.length + x.e).replace(/0+$/, "");
  }
  const g = w.length > 4 ? w.replace(/\B(?=(\d{3})+(?!\d))/g, NB) : w;
  return f ? `${g}.${f}` : g;
}
/** The same ordinary number from standard form by moving the point n places (the check's way). */
export function ordinaryFromSf(x: SF): string {
  const [w, f = ""] = x.a.split(".");
  const digits = w + f;
  const point = w.length + x.n;
  let whole: string, frac: string;
  if (point <= 0) {
    whole = "0";
    frac = "0".repeat(-point) + digits;
  } else if (point >= digits.length) {
    whole = digits + "0".repeat(point - digits.length);
    frac = "";
  } else {
    whole = digits.slice(0, point);
    frac = digits.slice(point);
  }
  frac = frac.replace(/0+$/, "");
  const g = whole.length > 4 ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, NB) : whole;
  return frac ? `${g}.${frac}` : g;
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Fractions of BigInts and rounding to significant figures                                                      */
/* ------------------------------------------------------------------------------------------------------------ */

/** top / bottom, both positive BigInts. */
type Q = { t: bigint; b: bigint };
const qOf = (x: Ex): Q => (x.e >= 0 ? { t: x.c * pow10(x.e), b: 1n } : { t: x.c, b: pow10(-x.e) });
const qMul = (x: Q, y: Q): Q => ({ t: x.t * y.t, b: x.b * y.b });
const qDiv = (x: Q, y: Q): Q => ({ t: x.t * y.b, b: x.b * y.t });
/** The n with 10^n ≤ q < 10^(n+1). */
function qPlace(q: Q): number {
  let n = 0;
  const atLeast = (k: number) => (k >= 0 ? q.t >= q.b * pow10(k) : q.t * pow10(-k) >= q.b);
  while (!atLeast(n)) n--;
  while (atLeast(n + 1)) n++;
  return n;
}
/** Written to exactly k significant figures: zeros kept ("1.90", "4.50", "1.00"), for an answer correct to k s.f. */
function keepFigures(x: SF, k: number): SF {
  const digits = x.a.replace(".", "").padEnd(k, "0");
  return { a: k > 1 ? `${digits[0]}.${digits.slice(1)}` : digits, n: x.n };
}
/**
 * Method 1: q rounded to k significant figures by the remainder (half up), as standard form. A round up to 10.0...
 * moves to the next power. Trailing zeros are dropped unless `keep` (an answer "correct to k s.f." keeps all k).
 */
export function roundSfByRemainder(q: Q, k: number, keep = false): SF {
  let n = qPlace(q);
  // m = q × 10^(k − 1 − n), as a whole part and a remainder.
  const s = k - 1 - n;
  const top = s >= 0 ? q.t * pow10(s) : q.t,
    bottom = s >= 0 ? q.b : q.b * pow10(-s);
  let m = top / bottom;
  const r = top % bottom;
  if (2n * r >= bottom) m += 1n;
  if (m === pow10(k)) {
    m = pow10(k - 1);
    n++;
  }
  const sf = sfByDigits({ c: m, e: n - (k - 1) });
  return keep ? keepFigures(sf, k) : sf;
}
/** Method 2: the first k + 12 digits by long division, rounded by the next digit (carrying through 9s). */
export function roundSfByDigits(q: Q, k: number, keep = false): SF {
  const n = qPlace(q);
  // Digits of q / 10^n = d.ddddd...
  let rem = n >= 0 ? q.t : q.t * pow10(-n);
  const div = n >= 0 ? q.b * pow10(n) : q.b;
  const digits: number[] = [];
  for (let i = 0; i < k + 12; i++) {
    digits.push(Number(rem / div));
    rem = (rem % div) * TEN;
  }
  const kept = digits.slice(0, k);
  let power = n;
  if (digits[k] >= 5) {
    let i = k - 1;
    while (i >= 0 && kept[i] === 9) {
      kept[i] = 0;
      i--;
    }
    if (i < 0) {
      kept.unshift(1);
      kept.pop();
      power++;
    } else kept[i]++;
  }
  const s = keep ? kept.join("") : kept.join("").replace(/0+$/, "") || "0";
  return { a: s.length > 1 ? `${s[0]}.${s.slice(1)}` : s, n: power };
}

/* ------------------------------------------------------------------------------------------------------------ */
/* What a calculator shows                                                                                       */
/* ------------------------------------------------------------------------------------------------------------ */

/** The display: an ordinary number from 0.01 up to 10^10, otherwise standard form; 10 significant figures. */
export type Shown = { kind: "decimal"; value: string } | { kind: "standard"; sf: SF };
export function displayOf(q: Q): Shown {
  const sf = roundSfByRemainder(q, 10);
  if (sf.n >= -2 && sf.n < 10) return { kind: "decimal", value: ordinaryFromSf(sf).replace(new RegExp(NB, "g"), "") };
  return { kind: "standard", sf };
}
/** The display panel: what was typed and its result, the result a blank for pupils (hidden) or shown. */
function displaySpec(input: string, s: Shown, state: "shown" | "hidden") {
  const result =
    s.kind === "decimal"
      ? { format: "decimal", value: { text: s.value, state } }
      : { format: "standard", mantissa: { text: s.sf.a, state }, exponent: { text: String(s.sf.n), state } };
  return { input: { text: input, state: "shown" }, result };
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Text and keys                                                                                                 */
/* ------------------------------------------------------------------------------------------------------------ */

/** "(2.5 × 10^4)" as printed. */
const br = (x: SF) => `(${sfText(x)})`;
/** What the calculator's input line shows for a × 10^p typed with the ×10^x key: "2.5×10^-3". */
const typed = (x: SF) => `${x.a}×10^${x.n}`;
/** The keys for a × 10^p: digits, ×10^x, (−) for a negative power, the power's digits. */
const keysOf = (x: SF) => `${x.a.split("").join(" ")} ×10^x ${x.n < 0 ? "(-) " : ""}${String(Math.abs(x.n)).split("").join(" ")}`;
const answerRow = (answer: string, prefix = "Answer:"): Item => ({ type: "answerLine", prefix, suffix: "", answer, inline: true }) as unknown as Item;
const fullRow = (answer: string, prefix: string): Item => ({ type: "answerLine", prefix, suffix: "", answer, inline: false }) as unknown as Item;

/** A mantissa with up to `dp` decimal places, 1.1 to 9.9 (no trailing zero), `whole` allowing 2 to 9. */
function mantissa(r: Random, dp: 1 | 2, whole = true): string {
  for (;;) {
    if (whole && r.chance(0.2)) return String(r.int(2, 9));
    const m = dp === 1 ? r.int(11, 99) : r.int(101, 999);
    if (m % 10 === 0) continue;
    const s = String(m);
    return `${s[0]}.${s.slice(1)}`;
  }
}

/* ------------------------------------------------------------------------------------------------------------ */
/* np14.04-read-display                                                                                          */
/* ------------------------------------------------------------------------------------------------------------ */

type ReadV = { level: number; x: SF; pad: boolean };
const readDisplay = (v: ReadV) =>
  v.level === 1
    ? { input: null, result: { format: "decimal", value: ordinaryFromSf(v.x).replace(new RegExp(NB, "g"), "") } }
    : { input: null, result: { format: "e", mantissa: v.x.a, exponent: String(v.x.n), pad: v.pad } };
const eText = (v: ReadV) => `${v.x.a}E${v.x.n < 0 ? MINUS : ""}${v.pad && Math.abs(v.x.n) < 10 ? "0" : ""}${Math.abs(v.x.n)}`;

export const np1404ReadDisplay: QuestionFamily<ReadV> = {
  id: "np14.04-read-display",
  version: 1,
  objective: "NP14.04",
  title: "Read a calculator display",
  levels: [
    { level: 1, name: "An ordinary-number display", adds: "The display shows an ordinary number, such as 400000 or 0.0625, to write in standard form." },
    { level: 2, name: "E notation, positive power", adds: "An E display such as 6.02E23: E23 means × 10 to the power 23." },
    { level: 3, name: "E notation, negative power", adds: "A negative power, such as 4.5E−6 or 3.2E−05, where the 0 changes nothing." },
    { level: 4, name: "E notation to an ordinary number", adds: "Write an E display as an ordinary number, such as 5.4E8 = 540 000 000." },
  ],
  draw(r, level) {
    const a = r.chance(0.45) ? mantissa(r, 1) : mantissa(r, 2, false);
    if (level === 1) return { level, x: { a, n: r.pick([-2, -2, 2, 3, 4, 5, 5, 6, 7, 8, 9]) }, pad: false };
    if (level === 2) return { level, x: { a, n: r.int(3, 25) }, pad: false };
    if (level === 3) {
      // About half the cards show the two-digit "E−05" style the level promises.
      const pad = r.chance(0.5);
      return { level, x: { a, n: -(pad ? r.int(2, 9) : r.int(2, 15)) }, pad };
    }
    const n = r.chance(0.5) ? r.int(3, 8) : -r.int(1, 5);
    return { level, x: { a: r.chance(0.6) ? mantissa(r, 1) : mantissa(r, 2, false), n }, pad: false };
  },
  problems(v, level) {
    const out: string[] = [];
    const a = Number(v.x.a);
    if (!(a >= 1 && a < 10)) out.push("The number is not between 1 and 10.");
    if (level === 1 && v.x.n >= -2 && v.x.n < 0 && sfDigits(v.x.a) > 3) out.push("A small ordinary number has at most 3 figures.");
    if (level === 3 && v.pad && Math.abs(v.x.n) >= 10) out.push("A padded power has one digit.");
    if (level === 4 && v.x.n < 0 && sfDigits(v.x.a) - v.x.n > 7) out.push("The ordinary number is too long.");
    return out;
  },
  answer(v) {
    if (v.level === 4) return ordinaryFromSf(v.x);
    if (v.level === 1) return sfText(sfByDigits(ex(ordinaryFromSf(v.x).replace(new RegExp(NB, "g"), ""))));
    return sfText(v.x);
  },
  check(v) {
    const value = sfEx(v.x.a, v.x.n);
    if (v.level === 4) return ordinary(value);
    return sfText(sfByPowers(value));
  },
  key: (v) => `${v.level}|${v.x.a}|${v.x.n}|${v.pad ? 1 : 0}`,
  features: (v) => ({ sign: v.x.n < 0 ? "negative" : "positive", figures: sfDigits(v.x.a), pad: v.pad ? 1 : 0 }),
  checkTemplate: checkA4Template,
  card(v, template) {
    const help = helpOf(template),
      part = formOf(template) === "part";
    const items: Item[] = [];
    items.push(text(part ? "The display shows" : "A calculator display shows"));
    items.push(diagram(TOOL, { display: readDisplay(v) }));
    // Levels 2 and 3: reading the E is the skill, so full help gives only the general rule, never this card's power.
    if ((v.level === 2 || v.level === 3) && help === "full") items.push(text("The number after E is the power of 10."));
    if (v.level === 4 && help === "full") items.push(text(`E${v.x.n < 0 ? MINUS : ""}${Math.abs(v.x.n)} means ×${NB}${tenTo(v.x.n)}.`));
    if (v.level === 1 && help === "full") items.push(text("Write it as a number between 1 and 10 times a power of 10."));
    items.push(text(v.level === 4 ? "Write the number as an ordinary number." : "Write the number in standard form."));
    if (help === "none" || v.level === 4) items.push(working(8));
    items.push(answerRow(this.answer(v), v.level === 1 ? "" : `${eText(v)} =`));
    return card(items);
  },
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np14.04-calculate and np14.04-calculate-3sf                                                                   */
/* ------------------------------------------------------------------------------------------------------------ */

type Op = "×" | "÷" | "+" | "−";
type CalcV = { level: number; x: SF; y: SF; op: Op };
const exOf = (x: SF) => sfEx(x.a, x.n);
/** The exact value of the calculation as a fraction. */
function valueQ(v: CalcV): Q {
  const a = qOf(exOf(v.x)),
    b = qOf(exOf(v.y));
  if (v.op === "×") return qMul(a, b);
  if (v.op === "÷") return qDiv(a, b);
  const s = v.op === "+" ? addEx(exOf(v.x), exOf(v.y)) : subEx(exOf(v.x), exOf(v.y));
  return qOf(s);
}
/** The exact value by the index laws (multiply or divide the numbers, add or subtract the powers): method 1. */
function exactByLaws(v: CalcV): Ex | null {
  const a = ex(v.x.a),
    b = ex(v.y.a);
  if (v.op === "×") return mulEx({ c: a.c * b.c, e: a.e + b.e }, { c: 1n, e: v.x.n + v.y.n });
  if (v.op === "÷") {
    const d = divEx(a, b);
    return d && { c: d.c, e: d.e + v.x.n - v.y.n };
  }
  const s = v.op === "+" ? addEx(exOf(v.x), exOf(v.y)) : subEx(exOf(v.x), exOf(v.y));
  return s.c > 0n ? s : null;
}
const expression = (v: CalcV) => (v.op === "+" || v.op === "−" ? `${sfText(v.x)} ${v.op} ${sfText(v.y)}` : `${br(v.x)} ${v.op} ${br(v.y)}`);
const inputLine = (v: CalcV) => `${typed(v.x)}${v.op === "−" ? "-" : v.op}${typed(v.y)}`;
const keySequence = (v: CalcV) => `${keysOf(v.x)} ${v.op === "−" ? "-" : v.op} ${keysOf(v.y)} =`;

const STEPS = ["Type each number with the ×10^x key.", "Press =. Read the display.", "Write the answer in standard form."];
const STEPS_3SF = ["Type it in. Press =.", "Write down the display.", "Round to 3 significant figures."];
const labels = (steps: readonly string[]) => steps.map((s, i) => text(`**${i + 1}** ${s}`));

/** Draws a calculation whose numbers are 1 ≤ a < 10. */
function drawCalc(r: Random, level: number, exact: boolean): CalcV | null {
  const dp = (): 1 | 2 => (exact ? 1 : r.chance(0.35) ? 2 : 1);
  if (exact && level === 2) {
    // Divide: the answer's number and the divisor chosen, so the division is exact.
    const y = mantissa(r, 1);
    const q = r.pick(["1.5", "2", "2.5", "3", "3.5", "4", "4.5", "1.2", "1.4", "1.6", "2.4", "3", "6", "8", "1.8",
      "1.25", "1.75", "2.25", "3.2", "3.6", "4.2", "4.8", "5", "5.5", "6.4", "7.2", "7.5", "9"]);
    const a = sfByDigits(mulEx(ex(q), ex(y)));
    if (a.n !== 0) return null;
    const p = r.int(4, 9),
      s = r.int(1, p - 1);
    return { level, x: { a: a.a, n: p }, y: { a: y, n: s }, op: "÷" };
  }
  if (exact && level === 4) {
    const p = r.int(3, 9),
      gap = r.pick([1, 1, 2]);
    return { level, x: { a: mantissa(r, 1), n: p }, y: { a: mantissa(r, 1), n: p - gap }, op: r.chance(0.5) ? "+" : "−" };
  }
  const neg = level === 3;
  const op: Op = level === 2 || (neg && r.chance(0.5)) ? "÷" : "×";
  let p = r.int(2, 9),
    q = r.int(2, 9);
  if (neg) {
    const which = r.int(0, 2);
    if (which !== 1) p = -r.int(2, 9);
    if (which !== 0) q = -r.int(2, 9);
  }
  if (op === "÷" && exact) {
    const y = mantissa(r, 1);
    const k = r.pick(["1.5", "2", "2.5", "3", "4", "1.2", "1.4", "1.6", "2.4", "6", "8"]);
    const a = sfByDigits(mulEx(ex(k), ex(y)));
    if (a.n !== 0) return null;
    return { level, x: { a: a.a, n: p }, y: { a: y, n: q }, op };
  }
  return { level, x: { a: mantissa(r, dp()), n: p }, y: { a: mantissa(r, dp()), n: q }, op };
}

function calcProblems(v: CalcV, exact: boolean): string[] {
  const out: string[] = [];
  for (const z of [v.x, v.y]) if (!(Number(z.a) >= 1 && Number(z.a) < 10)) out.push("A number is not between 1 and 10.");
  if (v.x.a === v.y.a && v.x.n === v.y.n) out.push("The two numbers are the same.");
  const q = valueQ(v);
  if (q.t <= 0n) out.push("The answer is not positive.");
  if (exact) {
    const e = exactByLaws(v);
    if (!e) out.push("The answer is not exact.");
    else if (sfDigits(sfByDigits(e).a) > 4) out.push("The answer has more than 4 figures.");
    if (v.level === 3 && v.x.n > 0 && v.y.n > 0) out.push("No power is negative.");
    if (v.level === 1 && v.x.a.length === 1 && v.y.a.length === 1) out.push("Both numbers are whole: too easy for a calculator.");
  } else {
    const ten = roundSfByRemainder(q, 12);
    if (sfDigits(ten.a) <= 3) out.push("The answer needs no rounding.");
    // A fourth figure of exactly 5 then nothing would be a tie: the halfway rule is not this lesson's point.
    if (sfDigits(ten.a) === 4 && ten.a.endsWith("5")) out.push("The answer is exactly halfway.");
    if (roundSfByRemainder(q, 3).a === "1" && roundSfByRemainder(q, 4).a.startsWith("9")) out.push("The answer rounds up to the next power of ten.");
    // "Give your answer in standard form" keeps standard form, so prefer answers that are not between 1 and 10 (no × 10^0).
    if (q.t > 0n && qPlace(q) === 0) out.push("The answer is between 1 and 10.");
  }
  if (q.t > 0n && Math.abs(qPlace(q)) > 20) out.push("The answer's power is too big for this lesson.");
  if (v.level === 3 && !exact && v.x.n > 0 && v.y.n > 0) out.push("No power is negative.");
  return out;
}

function calcCard(v: CalcV, template: Card | undefined, exact: boolean, answer: string): Card {
  const help = helpOf(template),
    part = formOf(template) === "part";
  const tail = exact ? "Give your answer in standard form." : "Give your answer in standard form correct to 3 significant figures.";
  const items: Item[] = [text(part ? `Work out ${expression(v)}.` : `Use your calculator to work out ${expression(v)}. ${tail}`)];
  const shown = displayOf(valueQ(v));
  if (help === "full") {
    if (exact) {
      items.push(diagram(TOOL, { display: displaySpec(inputLine(v), shown, "hidden"), sequence: keySequence(v), keysPerRow: KEYS_PER_ROW }));
    } else {
      items.push(text(`**1** ${STEPS_3SF[0]}`), text("**2** Display:"), diagram(TOOL, { display: displaySpec(inputLine(v), shown, "hidden") }));
      if (shown.kind === "decimal") items.push(fullRow(sfText(roundSfByRemainder(valueQ(v), 10)), "Standard form:"));
      items.push(text(`**3** ${STEPS_3SF[2]}`));
    }
    items.push(working(exact ? 12 : 10));
  } else if (help === "frame") {
    items.push(...labels(exact ? STEPS : STEPS_3SF), working(exact ? 24 : 30));
  } else items.push(working(exact ? 34 : 40));
  items.push(answerRow(answer));
  return card(items);
}

const calcFeatures = (v: CalcV) => ({ op: v.op, negative: (v.x.n < 0 ? 1 : 0) + (v.y.n < 0 ? 1 : 0) });
const calcKey = (v: CalcV) => `${v.x.a}|${v.x.n}|${v.op}|${v.y.a}|${v.y.n}`;

export const np1404Calculate: QuestionFamily<CalcV> = {
  id: "np14.04-calculate",
  version: 1,
  objective: "NP14.04",
  title: "Standard form on a calculator",
  levels: [
    { level: 1, name: "Multiply", adds: "Two numbers in standard form multiplied on the calculator, such as 2.4 × 10 to the power 3 times 9.5 × 10 to the power 5." },
    { level: 2, name: "Divide", adds: "A division, whose display is often an ordinary number such as 400000 to write in standard form." },
    { level: 3, name: "Negative powers", adds: "One or both powers negative, typed with the (−) key." },
    { level: 4, name: "Add and subtract", adds: "Two numbers with different powers added or subtracted, such as 7.2 × 10 to the power 5 plus 4.8 × 10 to the power 4." },
  ],
  draw: (r, level) => drawCalc(r, level, true),
  problems: (v) => calcProblems(v, true),
  answer(v) {
    const e = exactByLaws(v);
    if (!e) throw new Error("Not exact.");
    return sfText(sfByDigits(e));
  },
  check(v) {
    // The calculator's way: the exact fraction, rounded to 10 figures (more than any answer has), by the powers of ten.
    const q = valueQ(v);
    const r = roundSfByDigits(q, 10);
    return sfText(sfByPowers(sfEx(r.a, r.n)));
  },
  key: calcKey,
  features: calcFeatures,
  checkTemplate: checkA4Template,
  card(v, template) {
    return calcCard(v, template, true, this.answer(v));
  },
};

export const np1404Calculate3sf: QuestionFamily<CalcV> = {
  id: "np14.04-calculate-3sf",
  version: 1,
  objective: "NP14.04",
  title: "Standard form on a calculator, to 3 significant figures",
  levels: [
    { level: 1, name: "Multiply", adds: "A long product, such as 2.3 × 10 to the power 5 times 3.76 × 10 to the power 5, rounded to 3 significant figures." },
    { level: 2, name: "Divide", adds: "A division, often an ordinary-number display such as 7714.285714 to write in standard form first." },
    { level: 3, name: "Negative powers", adds: "One or both powers negative, so the answer may be very small, such as 1.52 × 10 to the power −7." },
  ],
  draw: (r, level) => drawCalc(r, level, false),
  problems: (v) => calcProblems(v, false),
  answer: (v) => sfText(roundSfByRemainder(valueQ(v), 3, true)),
  check: (v) => sfText(roundSfByDigits(valueQ(v), 3, true)),
  key: calcKey,
  features: calcFeatures,
  checkTemplate: checkA4Template,
  card(v, template) {
    return calcCard(v, template, false, this.answer(v));
  },
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np14.04-key-sequence                                                                                          */
/* ------------------------------------------------------------------------------------------------------------ */

type KeyV = { level: number; x: SF };
/** The keys after the number's digits, as the answer writes them. */
const tailKeys = (x: SF) => `×10^x ${x.n < 0 ? `(${MINUS}) ` : ""}${String(Math.abs(x.n)).split("").join(" ")}`;
export const np1404KeySequence: QuestionFamily<KeyV> = {
  id: "np14.04-key-sequence",
  version: 1,
  objective: "NP14.04",
  title: "Type standard form on a calculator",
  columns: 2,
  levels: [
    { level: 1, name: "Fill the keys: positive power", adds: "Fill in the keys after the number: the ×10 to the x key, then the power." },
    { level: 2, name: "Fill the keys: negative power", adds: "A negative power: the ×10 to the x key, then (−), then the power." },
    { level: 3, name: "Read the keys", adds: "Write down the number a key sequence types, in standard form." },
  ],
  draw(r, level) {
    const a = r.chance(0.6) ? mantissa(r, 1) : mantissa(r, 2, false);
    const n = level === 1 ? r.int(2, 12) : level === 2 ? -r.int(2, 12) : r.chance(0.5) ? r.int(2, 12) : -r.int(2, 12);
    return { level, x: { a, n } };
  },
  problems(v) {
    const out: string[] = [];
    const keys = keysOf(v.x).split(" ").length;
    if (keys > KEYS_PER_ROW) out.push("Too many keys for one row.");
    return out;
  },
  answer: (v) => (v.level === 3 ? sfText(v.x) : tailKeys(v.x)),
  check(v) {
    // Read the keys back: the digits, then ×10^x, then the sign and the power.
    const keys = keysOf(v.x).split(" ");
    const at = keys.indexOf("×10^x");
    const a = keys.slice(0, at).join("");
    const rest = keys.slice(at + 1);
    const negative = rest[0] === "(-)";
    const n = Number(rest.slice(negative ? 1 : 0).join("")) * (negative ? -1 : 1);
    if (v.level === 3) return sfText(sfByPowers(sfEx(a, n)));
    return keys
      .slice(at)
      .map((k) => (k === "(-)" ? `(${MINUS})` : k))
      .join(" ");
  },
  key: (v) => `${v.level}|${v.x.a}|${v.x.n}`,
  features: (v) => ({ sign: v.x.n < 0 ? "negative" : "positive", figures: sfDigits(v.x.a), powerDigits: String(Math.abs(v.x.n)).length }),
  checkTemplate: checkA4Template,
  card(v, template) {
    const help = helpOf(template);
    const digits = v.x.a.split("").length;
    const keys = keysOf(v.x)
      .split(" ")
      .map((k, j) => ({ key: k, state: v.level === 3 || j < digits ? "shown" : "hidden" }));
    const items: Item[] = [];
    if (v.level === 3) {
      items.push(text("Kim types these keys on her calculator."), diagram(TOOL, { display: null, keys, keysPerRow: KEYS_PER_ROW }), text("Write down the number she types, in standard form."));
      if (help === "full") items.push(text("×10^x means × 10 to the power that follows."));
      items.push(answerRow(this.answer(v), ""));
    } else {
      items.push(text(`Fill in the keys to type ${sfText(v.x)} on a calculator.`));
      if (help === "full") items.push(text(v.x.n < 0 ? "Press (−) before a negative power." : "Use the ×10^x key, then the power."));
      items.push(diagram(TOOL, { display: null, keys, keysPerRow: KEYS_PER_ROW }));
    }
    return card(items);
  },
};

export const NP14_CALCULATOR = [np1404ReadDisplay, np1404Calculate, np1404Calculate3sf, np1404KeySequence] as unknown as QuestionFamily<never>[];
