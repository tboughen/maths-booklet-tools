/**
 * Exam-first number families, batch 4 (20 Dec 2026; ./exam-helpers.ts). The next scheme objectives that the most
 * Edexcel exam parts practise and that had no family. The exam parts each family copies are named on it.
 */
import type { Features } from "../engine/family";
import { answerText, div, frac, mul, type Fraction } from "../engine/fraction";
import { examFamily, index, line, longDivide, money, NAMES, NB, num, type Shown } from "./exam-helpers";
import { dec } from "./np17-review-helpers";

const nearBoundary = (x: number, dp: number) => Math.abs((((x * 10 ** dp) % 1) + 1) % 1 - 0.5) < 0.05;
/** 3 significant figures as printed, keeping trailing zeros (27.0). Values here are under 10 000. */
function sig3(x: number): string {
  const e = Math.floor(Math.log10(Math.abs(x)));
  const p = 10 ** (e - 2);
  return (Math.round(x / p) * p).toFixed(Math.max(0, 2 - e));
}
/** How far x is from a 3 s.f. rounding boundary, as a share of the last kept digit. */
const nearSig3 = (x: number) => { const e = Math.floor(Math.log10(Math.abs(x))); return nearBoundary(x / 10 ** (e - 2), 0); };

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np2.11-long-multiplication: NP2.11 Multiply a number up to four digits by a one- or two-digit number using a formal
 * written method (Year 7). Exam parts: JUN 2019 1F Q11 (a two-digit number times a two-digit number), MOCK SET 03 1F
 * Q14 (a three-digit number times a two-digit number), JUN 2019 1F Q6 (a cost problem: so many at so much each).
 * Answer, two ways: the product; and the column method by hand, one digit of the multiplier at a time, each row built
 * by repeated adding and shifted a place.
 */
type MultValues = { level: number; a: number; b: number; ctx: number };
// [the thing, the count's word, what a costs, a's range (pounds or items), b's range]
const MULT_CTX: readonly [string, string, string, [number, number], [number, number]][] = [
  ["A school buys {b} calculators. Each calculator costs £{a}.", "Work out the total cost.", "£", [12, 48], [14, 36]],
  ["A coach company has {b} coaches. Each coach has {a} seats.", "Work out the total number of seats.", "", [45, 72], [12, 28]],
  ["A shop sells boxes of pencils. Each box holds {a} pencils. The shop has {b} boxes.", "Work out the total number of pencils.", "", [24, 144], [15, 48]],
  ["Tickets for a concert cost £{a} each. A group buys {b} tickets.", "Work out the total cost.", "£", [18, 85], [12, 35]],
];
const columnMultiply = (a: number, b: number) => {
  // Each digit of b, from the units: a added that many times, then shifted.
  let total = 0, shift = 1;
  for (const ch of String(b).split("").reverse()) {
    let row = 0;
    for (let k = 0; k < Number(ch); k++) row += a;
    total += row * shift;
    shift *= 10;
  }
  return total;
};
export const longMultiplication = examFamily<MultValues>({
  id: "np2.11-long-multiplication",
  version: 1,
  objective: "NP2.11",
  title: "Long multiplication",
  starterForm: true,
  levels: [
    { level: 1, name: "Two digits by two digits", adds: "Work out a two-digit number times a two-digit number with a written method." },
    { level: 2, name: "Three digits by two digits", adds: "Work out a three-digit number times a two-digit number with a written method." },
    { level: 3, name: "In context", adds: "So many at so much each: the total cost or the total number." },
  ],
  draw(r, level) {
    if (level === 3) { const ctx = r.int(0, MULT_CTX.length - 1), [, , , [a0, a1], [b0, b1]] = MULT_CTX[ctx]; return { level, a: r.int(a0, a1), b: r.int(b0, b1), ctx }; }
    return { level, a: level === 1 ? r.int(13, 98) : r.int(104, 989), b: r.int(13, 98), ctx: 0 };
  },
  problems(v) {
    const out: string[] = [];
    if (v.a % 10 === 0 || v.b % 10 === 0) out.push("Neither number is a multiple of 10.");
    if (v.b % 11 === 0 || v.a === v.b) out.push("Not a repeated digit (11, 22, ...) or a square.");
    if (String(v.b).includes("1") && v.level < 3) out.push("Each row of the method is real work (no digit 1 in the multiplier).");
    return out;
  },
  answer(v) {
    const unit = v.level === 3 ? MULT_CTX[v.ctx][2] : "";
    return unit ? money(v.a * v.b * 100) : num(v.a * v.b);
  },
  check(v) {
    const p = columnMultiply(v.a, v.b);
    return v.level === 3 && MULT_CTX[v.ctx][2] ? money(p * 100) : num(p);
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.ctx}`,
  features: (v): Features => ({ size: v.a * v.b >= 10000 ? "five digits" : "four digits" }),
  show(v): Shown {
    if (v.level < 3) return { ask: `Work out ${v.a} × ${v.b}`, answer: line(longMultiplication.answer(v)) };
    const [stem, ask, unit] = MULT_CTX[v.ctx];
    return { ask: `${stem.replace("{a}", String(v.a)).replace("{b}", String(v.b))} ${ask}`, answer: line(unit ? money(v.a * v.b * 100) : num(v.a * v.b)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np2.14-decimal-multiply: NP2.14 Multiply an integer or a decimal by a decimal (up to 2 dp) using integer
 * multiplication (Year 7). Exam parts: MOCK SET 03 1F Q7 (an amount of money times a whole number), JUN 2017 1F Q23 /
 * 1H Q3 (a decimal times a decimal, such as 3.7 × 2.4), MOCK SET 05 1F Q19.
 * Answer, two ways: exact fractions (tenths and hundredths multiplied); and the whole numbers multiplied by the column
 * method, then the decimal places counted and the point placed in the digits.
 */
type DecMultValues = { level: number; a: number; da: number; b: number; db: number; ctx: number };
// Money times a whole number: [stem with {a} pounds and {b} items, question]
/** Stem, question, believable price range in 5p steps, believable count range. */
const DEC_CTX: readonly [string, string, [number, number], [number, number]][] = [
  ["A cinema ticket costs £{a}. {name} buys {b} tickets.", "Work out the total cost.", [130, 259], [3, 12]],
  ["A notebook costs £{a}. A teacher buys {b} notebooks.", "Work out the total cost.", [25, 99], [12, 32]],
  ["A swimming lesson costs £{a}. {name} pays for {b} lessons.", "Work out the total cost.", [110, 199], [4, 12]],
];
const gcdOf = (a: number, b: number): number => (b === 0 ? a : gcdOf(b, a % b));
const placePoint = (digits: number, places: number) => {
  const s = String(digits).padStart(places + 1, "0");
  const whole = s.slice(0, s.length - places), part = s.slice(s.length - places).replace(/0+$/, "");
  return part ? `${num(Number(whole))}.${part}` : num(Number(whole));
};
export const decimalMultiply = examFamily<DecMultValues>({
  id: "np2.14-decimal-multiply",
  version: 2,
  objective: "NP2.14",
  title: "Multiplying decimals",
  starterForm: true,
  levels: [
    { level: 1, name: "Money times a whole number", adds: "An amount such as £7.45 times a whole number, by multiplying whole numbers of pence." },
    { level: 2, name: "Tenths times tenths", adds: "Work out a decimal times a decimal, such as 3.7 × 2.4: multiply 37 × 24, then count the decimal places." },
    { level: 3, name: "Two decimal places", adds: "A number with two decimal places times one with one, such as 0.36 × 4.5." },
  ],
  draw(r, level) {
    if (level === 1) { const ctx = r.int(0, DEC_CTX.length - 1), [, , [p0, p1], [b0, b1]] = DEC_CTX[ctx]; return { level, a: 5 * r.int(p0, p1), da: 2, b: r.int(b0, b1), db: 0, ctx }; }
    if (level === 2) return { level, a: r.int(12, 98), da: 1, b: r.int(12, 98), db: 1, ctx: 0 };
    return { level, a: r.chance(0.5) ? r.int(12, 98) : r.int(112, 975), da: 2, b: r.int(12, 98), db: 1, ctx: 0 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level > 1 && (v.a % 10 === 0 || v.b % 10 === 0)) out.push("Both numbers are true decimals (no final zero).");
    if (level === 1 && v.a % 100 === 0) out.push("Pence to work with.");
    if (level > 1 && v.b % 11 === 0) out.push("Not a repeated digit.");
    if (level === 2 && v.a === v.b) out.push("Two different decimals.");
    return out;
  },
  answer(v) {
    const f = frac(v.a * v.b, 10 ** (v.da + v.db));
    return v.level === 1 ? money(v.a * v.b) : dec(f);
  },
  check(v) {
    // Whole numbers by the column method, then the decimal places counted.
    let total = 0, shift = 1;
    for (const ch of String(v.b).split("").reverse()) { let row = 0; for (let k = 0; k < Number(ch); k++) row += v.a; total += row * shift; shift *= 10; }
    return v.level === 1 ? money(total) : placePoint(total, v.da + v.db);
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.ctx}`,
  features: (v): Features => ({ level: v.level }),
  show(v, template): Shown {
    const a = placePoint(v.a, v.da), b = placePoint(v.b, v.db);
    if (v.level === 1) {
      const [stem, ask] = DEC_CTX[v.ctx];
      const name = NAMES[(v.a + v.b) % NAMES.length];
      return { ask: `${stem.replace("{a}", money(v.a).slice(1)).replace("{b}", String(v.b)).replace("{name}", name)} ${ask}`, answer: line(decimalMultiply.answer(v)) };
    }
    void template;
    return { ask: `Work out ${a} × ${b}`, full: [line(num(v.a * v.b), "", `${v.a} × ${v.b} =`)], answer: line(decimalMultiply.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np6.06-percentage-of: NP6.06 Write a quantity as a percentage of another (Year 7). Exam parts: MOCK SET 06 2F Q12b
 * (3/8 as a percentage), MOCK SET 04 3F Q12b (7 out of 25 as a percentage), MOCK SET 02 3H Q2 (a percentage to 1
 * decimal place).
 * Answer, two ways: the fraction times 100 exactly (or rounded); and long division of the part × 1000 by the whole
 * (tenths of a per cent), rounding by the remainder.
 */
type PctValues = { level: number; n: number; d: number; ctx: number };
// [stem with {n} out of {d} and {name}, question]
const PCT_CTX: readonly [string, string, number[]][] = [
  ["{name} scored {n} marks out of {d} in a test.", "Write {n} as a percentage of {d}.", [20, 25, 40, 50, 80]],
  ["A box holds {d} chocolates. {n} of the chocolates are dark chocolates.", "What percentage of the chocolates are dark chocolates?", [20, 24, 40, 50]],
  ["There are {d} students in a year group. {n} of them walk to school.", "What percentage of the students walk to school?", [120, 125, 150, 160, 200, 240, 250]],
  ["A farmer plants {d} trees. {n} of the trees are apple trees.", "What percentage of the trees are apple trees?", [40, 50, 80, 120, 200]],
];
const L3_CTX: readonly [string, string][] = [
  ["There are {d} people at a club. {n} of them are under 18.", "What percentage of the people are under 18?"],
  ["{name} spends {n} minutes of a {d}-minute lesson on homework questions.", "What percentage of the lesson is that?"],
  ["A bag holds {d} counters. {n} of the counters are red.", "What percentage of the counters are red?"],
];
const tenthsOfPct = (n: number, d: number) => (1000 * n) / d;
export const percentageOf = examFamily<PctValues>({
  id: "np6.06-percentage-of",
  version: 2,
  objective: "NP6.06",
  title: "One quantity as a percentage of another",
  starterForm: true,
  levels: [
    { level: 1, name: "A fraction as a percentage", adds: "Write a fraction such as 3/8 as a percentage." },
    { level: 2, name: "Out of a total", adds: "Write one amount as a percentage of a total, such as 18 out of 40." },
    { level: 3, name: "To 1 decimal place", adds: "A percentage that does not work out exactly: give it correct to 1 decimal place." },
  ],
  draw(r, level) {
    if (level === 1) { const d = r.pick([4, 5, 8, 20, 25, 40, 50]); return { level, n: r.int(1, d - 1), d, ctx: 0 }; }
    if (level === 2) { const ctx = r.int(0, PCT_CTX.length - 1), d = r.pick(PCT_CTX[ctx][2]); return { level, n: r.int(Math.ceil(d / 10), d - 2), d, ctx }; }
    const d = r.int(23, 97), ctx = r.int(0, L3_CTX.length - 1);
    return { level, n: r.int(Math.ceil(d / 8), d - 3), d: ctx === 1 ? r.pick([45, 50, 55, 60, 65, 70]) : d, ctx };
  },
  problems(v, level) {
    const out: string[] = [];
    const t = tenthsOfPct(v.n, v.d);
    if (v.n >= v.d) out.push("A part of the whole.");
    if (level < 3 && !Number.isInteger(t)) out.push("Exact to at most 1 decimal place.");
    if (level === 1 && (Number.isInteger(t / 10) ? false : t % 5 !== 0)) out.push("Exact.");
    if (level === 1 && [v.d / 2, v.d / 4, (3 * v.d) / 4].includes(v.n)) out.push("Not a half or a quarter (too easy).");
    if (level === 1 && gcdOf(v.n, v.d) !== 1) out.push("Level 1 fractions are in simplest form.");
    if (level === 3) {
      if (Number.isInteger(t)) out.push("Level 3 needs rounding.");
      if (nearBoundary(t / 10, 1)) out.push("Not close to a rounding boundary.");
      if (v.ctx === 1 && v.n > v.d * 0.6) out.push("A believable share of a lesson.");
    }
    return out;
  },
  answer(v) {
    const t = tenthsOfPct(v.n, v.d);
    return `${v.level === 3 ? (Math.round(t) / 10).toFixed(1) : dec(frac(v.n * 100, v.d))}%`;
  },
  check(v) {
    // Long division of 1000n by d: tenths of a per cent, rounded by the remainder.
    const { q, r } = longDivide(1000 * v.n, v.d);
    const tenths = 2 * r >= v.d ? q + 1 : q;
    const s = `${Math.floor(tenths / 10)}.${tenths % 10}`;
    return `${v.level === 3 ? s : s.replace(/\.0$/, "")}%`;
  },
  key: (v) => `${v.level}|${v.n}|${v.d}|${v.ctx}`,
  features: (v): Features => ({ exact: Number.isInteger(tenthsOfPct(v.n, v.d) / 10) ? "whole" : "decimal" }),
  show(v): Shown {
    if (v.level === 1) return { ask: `Write {${v.n}/${v.d}} as a percentage.`, answer: line(percentageOf.answer(v)) };
    const name = NAMES[(v.n + v.d) % NAMES.length];
    const fill = (s: string) => s.replace(/\{n\}/g, String(v.n)).replace(/\{d\}/g, String(v.d)).replace("{name}", name);
    if (v.level === 2) { const [stem, ask] = PCT_CTX[v.ctx]; return { ask: `${fill(stem)} ${fill(ask)}`, answer: line(percentageOf.answer(v)) }; }
    const [stem, ask] = L3_CTX[v.ctx];
    return { ask: `${fill(stem)} ${fill(ask)} Give your answer correct to 1 decimal place.`, answer: line(percentageOf.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np16.06-negative-index: NP16.06 Know and use the fact that a⁻ⁿ = 1/aⁿ (Year 10). Exam parts: MOCK SET 03 1F Q20c /
 * 1H Q1c (3 to the power −2), MOCK SET 06 1F Q25a (10 to the power −2), JUN 2019 1H Q8c, MOCK SET 01 2H Q14 (3^−n
 * given as a fraction).
 * Answer, two ways: exact fractions (1 over the power); and dividing 1 by the base (or the fraction) n times.
 */
type NegValues = { level: number; p: number; q: number; n: number };
const FRACTION_BASES: readonly [number, number][] = [[1, 2], [1, 3], [1, 4], [1, 5], [2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [3, 2], [5, 2], [4, 3]];
export const negativeIndex = examFamily<NegValues>({
  id: "np16.06-negative-index",
  version: 2,
  objective: "NP16.06",
  title: "Negative indices",
  starterForm: true,
  levels: [
    { level: 1, name: "A whole-number base", adds: "Work out a power such as 3^{−2}: one over 3^2, so {1/9}." },
    { level: 2, name: "A fraction base", adds: "Work out a power such as ({2/3})^{−2}: turn the fraction over, then square it." },
    { level: 3, name: "As a power", adds: "Write a unit fraction as a power of a number, such as {1/8} as a power of 2: 2^{−3}." },
  ],
  draw(r, level) {
    if (level === 2) { const [p, q] = r.pick(FRACTION_BASES); return { level, p, q, n: r.int(1, 3) }; }
    return { level, p: r.pick([2, 3, 4, 5, 6, 10]), q: 1, n: r.int(1, 4) };
  },
  problems(v, level) {
    const out: string[] = [];
    const big = Math.max(v.p, v.q) ** v.n;
    if (big > (level === 2 ? 125 : 1000)) out.push("A power you can work out without a calculator.");
    if (level === 1 && v.n === 1 && v.p !== 10) out.push("Power −1 only for 10 (otherwise too easy).");
    if (level === 2 && v.n === 1 && v.p === 1) out.push("More than turning a unit fraction over.");
    if (level === 3 && v.n === 1) out.push("A power from −2.");
    return out;
  },
  answer(v) {
    if (v.level === 3) return `${v.p}${index(-v.n)}`;
    return answerText(frac(v.q ** v.n, v.p ** v.n));
  },
  check(v) {
    if (v.level === 3) { let k = 0, x = 1; while (x < v.p ** v.n) { x *= v.p; k++; } return `${v.p}^{−${k}}`; }
    let x: Fraction = frac(1);
    for (let k = 0; k < v.n; k++) x = div(x, frac(v.p, v.q));
    return answerText(x);
  },
  key: (v) => `${v.level}|${v.p}|${v.q}|${v.n}`,
  features: (v): Features => ({ power: String(v.n) }),
  show(v): Shown {
    if (v.level === 1) return { ask: `Work out the value of ${v.p}${index(-v.n)}`, answer: line(negativeIndex.answer(v)) };
    if (v.level === 2) return { ask: `Work out the value of ({${v.p}/${v.q}})${index(-v.n)}.${v.p === 1 ? "" : " Give your answer as a fraction."}`, answer: line(negativeIndex.answer(v)) };
    return { ask: `Write {1/${num(v.p ** v.n)}} as a power of ${v.p}.`, answer: line(negativeIndex.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * Bounds (NP16.05 and NP16.14, Year 10, Higher). A rounded value is kept as a count of tenths and its accuracy in
 * tenths (1 = to 1 decimal place, 10 = to the nearest whole number, 50 = to the nearest 5, 100 = to the nearest 10).
 */
type Rounded = { t: number; u: number };
const lower = (x: Rounded) => frac(2 * x.t - x.u, 20);
const upper = (x: Rounded) => frac(2 * x.t + x.u, 20);
/** A rounded value as printed: to 1 decimal place it keeps its final zero (13.0). */
const shown = (x: Rounded) => (x.u === 1 ? `${num(Math.floor(x.t / 10))}.${x.t % 10}` : dec(frac(x.t, 10)));
const accuracy = (x: Rounded, unit = "") => (x.u === 1 ? "correct to 1 decimal place" : x.u === 10 ? (unit ? `correct to the nearest ${unit}` : "correct to the nearest whole number") : `correct to the nearest ${x.u / 10}${unit ? `${NB}${unit}` : ""}`);
const value = (f: Fraction) => f.n / f.d;
const OPS = ["+", "−", "×", "÷"] as const;
const apply = (op: number, a: Fraction, b: Fraction) => (op === 0 ? frac(a.n * b.d + b.n * a.d, a.d * b.d) : op === 1 ? frac(a.n * b.d - b.n * a.d, a.d * b.d) : op === 2 ? mul(a, b) : div(a, b));
/** The bound by choosing the right ends: the same ends for + and ×, opposite ends for − and ÷. */
const boundOf = (op: number, a: Rounded, b: Rounded, up: boolean) => {
  const same = op === 0 || op === 2;
  return apply(op, up ? upper(a) : lower(a), same === up ? upper(b) : lower(b));
};
/** The bound by trying all four pairs of ends (the check). */
const boundByTrying = (op: number, a: Rounded, b: Rounded, up: boolean) => {
  const all = [lower(a), upper(a)].flatMap((x) => [lower(b), upper(b)].map((y) => apply(op, x, y)));
  return all.reduce((m, f) => ((up ? value(f) > value(m) : value(f) < value(m)) ? f : m));
};
const exactOrSig3 = (f: Fraction, sig: boolean) => (sig ? sig3(value(f)) : dec(f));

type BoundValues = { level: number; a: Rounded; b: Rounded; op: number; up: boolean; ctx: number };
// Level 3 contexts: [stem with {a} and {b}, a's unit word, b's unit word, ask (greatest/least), answer unit]
const BOUND_CTX: readonly [string, string, string, string, string][] = [
  ["A car travels {a} km, {aa}. The journey takes {b} hours, {ba}.", "km", "hours", "{bound} for the average speed of the car", "km/h"],
  ["A block of metal has a mass of {a} g, {aa}. Its volume is {b} cm³, {ba}.", "g", "cm³", "{bound} for the density of the metal", "g/cm³"],
  ["A tank holds {a} litres of water, {aa}. A bucket holds {b} litres, {ba}.", "litres", "litres", "{bound} for the number of buckets of water the tank holds", ""],
];
export const boundsCalc = examFamily<BoundValues>({
  id: "np16.05-bounds-calculation",
  version: 2,
  objective: "NP16.05",
  title: "Choosing bounds in a calculation",
  levels: [
    { level: 1, name: "An area", adds: "The upper or lower bound of the area of a rectangle from two rounded lengths: same ends." },
    { level: 2, name: "Take away or divide", adds: "The upper or lower bound of x − y or x ÷ y: the opposite end of y." },
    { level: 3, name: "In context", adds: "A speed, a density or a number of buckets from two rounded amounts: choose the ends, then divide." },
  ],
  draw(r, level) {
    const tenths = () => (r.chance(0.5) ? { t: r.int(31, 159), u: 1 } : { t: 10 * r.int(5, 40), u: 10 });
    if (level === 1) return { level, a: tenths(), b: tenths(), op: 2, up: r.chance(0.5), ctx: 0 };
    if (level === 2) return { level, a: tenths(), b: tenths(), op: r.pick([1, 3]), up: r.chance(0.5), ctx: 0 };
    const ctx = r.int(0, BOUND_CTX.length - 1);
    if (ctx === 0) { const u = r.pick([50, 100]); return { level, a: { t: u === 100 ? 100 * r.int(8, 30) : 50 * r.int(16, 60), u }, b: { t: r.int(15, 45), u: 1 }, op: 3, up: r.chance(0.5), ctx }; }
    if (ctx === 1) return { level, a: { t: 10 * r.int(150, 900), u: 10 }, b: { t: 10 * r.int(40, 200), u: 10 }, op: 3, up: r.chance(0.5), ctx };
    return { level, a: { t: 100 * r.int(15, 60), u: 100 }, b: { t: r.int(80, 150), u: 1 }, op: 3, up: false, ctx };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 1 && v.a.t < v.b.t) out.push("The length is the longer side.");
    if (level === 1 && v.a.t === v.b.t) out.push("Not a square.");
    if (level === 2 && v.op === 1 && v.a.t <= v.b.t + 10) out.push("x is clearly bigger than y.");
    if (level === 2 && v.op === 3 && v.a.t <= v.b.t) out.push("x is bigger than y.");
    const b = boundOf(v.op, v.a, v.b, v.up);
    if (v.op === 3 && nearSig3(value(b))) out.push("Not close to a rounding boundary.");
    if (level === 3 && v.ctx === 1 && (value(b) < 2 || value(b) > 12)) out.push("A believable density (2 to 12 g/cm³).");
    if (level === 3 && v.ctx === 0 && (value(b) < 30 || value(b) > 130)) out.push("A believable speed (30 to 130 km/h).");
    return out;
  },
  answer(v) {
    const b = boundOf(v.op, v.a, v.b, v.up);
    if (v.level === 3 && v.ctx === 2) return String(Math.floor(value(b)));
    const unit = v.level === 1 ? `${NB}cm²` : v.level === 3 ? `${NB}${BOUND_CTX[v.ctx][4]}` : "";
    return `${exactOrSig3(b, v.op === 3)}${unit}`;
  },
  check(v) {
    const b = boundByTrying(v.op, v.a, v.b, v.up);
    if (v.level === 3 && v.ctx === 2) { let k = 0; while (value(frac(k + 1)) <= value(b)) k++; return String(k); }
    const unit = v.level === 1 ? `${NB}cm²` : v.level === 3 ? `${NB}${BOUND_CTX[v.ctx][4]}` : "";
    return `${exactOrSig3(b, v.op === 3)}${unit}`;
  },
  key: (v) => `${v.level}|${v.a.t}/${v.a.u}|${v.b.t}/${v.b.u}|${v.op}|${v.up}|${v.ctx}`,
  features: (v): Features => ({ op: OPS[v.op], bound: v.up ? "upper" : "lower" }),
  show(v): Shown {
    const bound = v.up ? "upper bound" : "lower bound";
    const sig = v.op === 3 ? " Give your answer correct to 3 significant figures." : "";
    if (v.level === 1)
      return { ask: `A rectangle is ${shown(v.a)}${NB}cm long, ${accuracy(v.a, "cm")}. It is ${shown(v.b)}${NB}cm wide, ${accuracy(v.b, "cm")}. Work out the ${bound} for the area of the rectangle.`, full: [line(dec(v.up ? upper(v.a) : lower(v.a)), "cm", "Length:"), line(dec(v.up ? upper(v.b) : lower(v.b)), "cm", "Width:")], answer: line(boundsCalc.answer(v)) };
    if (v.level === 2)
      return { ask: `*x* = ${shown(v.a)} ${accuracy(v.a)}. *y* = ${shown(v.b)} ${accuracy(v.b)}. Work out the ${bound} for *x* ${OPS[v.op]} *y*.${sig}`, answer: line(boundsCalc.answer(v)) };
    const [stem, ua, ub, ask] = BOUND_CTX[v.ctx];
    const unitWord = (u: string) => (u === "km" ? "km" : u === "g" ? "gram" : u === "litres" ? "litres" : u === "cm³" ? "cm³" : "");
    const text = stem.replace("{a}", num(v.a.t / 10)).replace("{b}", shown(v.b)).replace("{aa}", accuracy(v.a, unitWord(ua))).replace("{ba}", accuracy(v.b, ub === "hours" ? "" : unitWord(ub)));
    if (v.ctx === 2) return { ask: `${text} Work out the greatest number of full buckets of water the tank can definitely fill. You must show your working.`, answer: line(boundsCalc.answer(v)) };
    return { ask: `${text} Work out the ${ask.replace("{bound}", bound)}.${sig}`, answer: line(boundsCalc.answer(v)) };
  },
});

/**
 * np16.14-bounds-accuracy: NP16.14 Calculate the upper and lower bounds in a given situation and give a value to a
 * suitable degree of accuracy (Year 10, Higher). Exam parts: MOCK SET 05 2H Q19 (both bounds of T, then the accuracy
 * they agree to), JUN 2019 3H Q19, MOCK SET 01 3H Q16.
 * Answer, two ways: the bounds from the right ends, then the most significant figures both round to; and the bounds
 * by trying every pair of ends, then the most decimal places both round to.
 */
type AccValues = { level: number; a: Rounded; b: Rounded; op: number };
/** The most significant figures both bounds round to: the value and how many figures (k). */
const agreeSigK = (lo: number, hi: number) => {
  let best = "", most = 0;
  for (let k = 1; k <= 5; k++) { const e = Math.floor(Math.log10(lo)), p = 10 ** (e - k + 1); const A = (Math.round(lo / p) * p).toFixed(Math.max(0, k - 1 - e)), B = (Math.round(hi / p) * p).toFixed(Math.max(0, k - 1 - e)); if (A === B) { best = A; most = k; } else break; }
  return { s: best, k: most };
};
const agreeSig = (lo: number, hi: number) => agreeSigK(lo, hi).s;
/** A bound cut (not rounded) to 4 significant figures, with "…" when digits are left off, as mark schemes print it. */
const cut4 = (f: Fraction) => {
  const x = value(f), e = Math.floor(Math.log10(x)), p = 10 ** (e - 3);
  const kept = Math.floor(x / p + 1e-9), s = (kept * p).toFixed(Math.max(0, 3 - e));
  return Math.abs(kept * p - x) < 1e-12 ? s : `${s}…`;
};
const agreeDp = (lo: number, hi: number) => {
  let best = "";
  for (let dp = -3; dp <= 4; dp++) { const p = 10 ** -dp; const A = (Math.round(lo / p) * p).toFixed(Math.max(0, dp)), B = (Math.round(hi / p) * p).toFixed(Math.max(0, dp)); if (A === B) best = A; else if (best) break; }
  return best;
};
export const boundsAccuracy = examFamily<AccValues>({
  id: "np16.14-bounds-accuracy",
  version: 2,
  objective: "NP16.14",
  title: "Both bounds, and a suitable degree of accuracy",
  columns: 1,
  levels: [
    { level: 1, name: "Both bounds", adds: "Work out the lower and the upper bound of x × y or x ÷ y, each from the right ends." },
    { level: 2, name: "A suitable accuracy", adds: "From both bounds of x ÷ y, give the value to the accuracy both bounds round to." },
  ],
  draw(r, level) {
    // Level 2 needs bounds close enough to agree to 2 significant figures: x to 1 dp above 40, y to 1 dp from 5.
    const a = level === 1 ? { t: r.int(41, 199), u: 1 } : { t: r.int(400, 1990), u: 1 }, b = level === 1 ? { t: r.int(11, 39), u: 1 } : { t: r.int(50, 99), u: 1 };
    return { level, a, b, op: level === 1 ? r.pick([2, 3]) : 3 };
  },
  problems(v, level) {
    const out: string[] = [];
    const lo = value(boundOf(v.op, v.a, v.b, false)), hi = value(boundOf(v.op, v.a, v.b, true));
    if (v.op === 3 && (nearSig3(lo) || nearSig3(hi))) out.push("Neither bound is close to a 3 s.f. rounding boundary.");
    if (level === 2) {
      const { k } = agreeSigK(lo, hi);
      if (k < 2) out.push("Both bounds agree to at least 2 significant figures.");
      else {
        const p = 10 ** (Math.floor(Math.log10(lo)) - k + 1);
        if (nearBoundary(lo / p, 0) || nearBoundary(hi / p, 0)) out.push("Neither bound is near a rounding edge.");
      }
    }
    return out;
  },
  answer(v) {
    const lo = boundOf(v.op, v.a, v.b, false), hi = boundOf(v.op, v.a, v.b, true);
    if (v.level === 2) return agreeSig(value(lo), value(hi));
    return `${exactOrSig3(lo, v.op === 3)} and ${exactOrSig3(hi, v.op === 3)}`;
  },
  check(v) {
    const lo = boundByTrying(v.op, v.a, v.b, false), hi = boundByTrying(v.op, v.a, v.b, true);
    if (v.level === 2) return agreeDp(value(lo), value(hi));
    return `${exactOrSig3(lo, v.op === 3)} and ${exactOrSig3(hi, v.op === 3)}`;
  },
  key: (v) => `${v.level}|${v.a.t}|${v.b.t}|${v.op}`,
  features: (v): Features => ({ op: OPS[v.op] }),
  show(v): Shown {
    const lo = boundOf(v.op, v.a, v.b, false), hi = boundOf(v.op, v.a, v.b, true);
    const given = `*x* = ${shown(v.a)} ${accuracy(v.a)}. *y* = ${shown(v.b)} ${accuracy(v.b)}.`;
    if (v.level === 1)
      return {
        ask: `${given} Work out the lower bound and the upper bound for *x* ${OPS[v.op]} *y*.${v.op === 3 ? " Give each correct to 3 significant figures." : ""}`,
        more: [line(exactOrSig3(lo, v.op === 3), "", "Lower bound:")],
        answer: line(exactOrSig3(hi, v.op === 3), "", "Upper bound:"),
      };
    return {
      ask: `${given} *D* = *x* ÷ *y*. By considering bounds, work out the value of *D* to a suitable degree of accuracy. You must give a reason for your answer.`,
      full: [line(cut4(lo), "", "Lower bound of *D*:"), line(cut4(hi), "", "Upper bound of *D*:")],
      answer: line(boundsAccuracy.answer(v), "", "*D* ="),
    };
  },
});

export const EXAM4_NUMBER = [longMultiplication, decimalMultiply, percentageOf, negativeIndex, boundsCalc, boundsAccuracy] as const;
