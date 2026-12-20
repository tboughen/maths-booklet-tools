/**
 * Exam-first number families (20 Dec 2026; ./exam-helpers.ts). Each is one of the scheme objectives that the most
 * Edexcel exam parts practise and that had no family. The exam parts each family copies are named on it.
 */
import type { Features } from "../engine/family";
import { answerText, frac } from "../engine/fraction";
import { examFamily, decimalOf, index, longDivide, money, NB, gcd, line, num, shiftDigits, text, NAMES, sum, type Item, type Shown } from "./exam-helpers";

const ratio = (xs: readonly (number | string)[]) => xs.join(" : ");
const ratioNB = (xs: readonly (number | string)[]) => xs.join(`${NB}:${NB}`);

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np6.05-fdp: NP6.05 Write a percentage as a fraction and decimal (Year 7). Exam parts: JUN 2018 3F Q2 (0.3 as a
 * percentage), JUN 2019 1F Q2 (0.73), JUN 2018 1F Q3 (20% as a fraction), JUN 2017 1F Q4 (4/5 as a percentage),
 * JUN 2018 2F Q1 (4/50 as a percentage).
 * Answer, two ways: by place value (a count of hundredths), and by moving the digits two places.
 */
type FdpValues = { level: number; kind: number; a: number; d: number };
const FDP_DENS = [2, 4, 5, 10, 20, 25, 50] as const;
function simplestByTrial(n: number, d: number): string {
  for (const p of [2, 5]) while (n % p === 0 && d % p === 0) { n /= p; d /= p; }
  return d === 1 ? String(n) : `{${n}/${d}}`;
}
export const fdp = examFamily<FdpValues>({
  id: "np6.05-fdp",
  version: 1,
  objective: "NP6.05",
  title: "Percentages, fractions and decimals",
  starterForm: true,
  levels: [
    { level: 1, name: "Percentages and decimals", adds: "Write a decimal as a percentage or a percentage as a decimal, such as 0.73 = 73%." },
    { level: 2, name: "Percentage to fraction", adds: "Write a percentage as a fraction in its simplest form, such as 20% = {1/5}." },
    { level: 3, name: "Fraction to percentage", adds: "Write a fraction as a percentage, such as {4/5} = 80% or {4/50} = 8%." },
  ],
  draw(r, level) {
    if (level === 3) {
      const d = r.pick(FDP_DENS);
      return { level, kind: 0, a: r.int(1, d - 1), d };
    }
    const kind = level === 1 ? r.int(0, 1) : 0;
    const a = level === 1 && r.chance(0.25) ? r.int(1, 9) * 10 : r.int(1, 99);
    return { level, kind, a, d: 100 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 3) {
      if (!FDP_DENS.includes(v.d as never)) out.push("The denominator divides 100.");
      if (v.a < 1 || v.a >= v.d) out.push("The fraction is less than 1.");
      if (v.a * 2 === v.d) out.push("A half is too well known for level 3.");
    } else {
      if (v.d !== 100 || v.a < 1 || v.a > 99) out.push("A whole percentage from 1% to 99%.");
      if (level === 2 && gcd(v.a, 100) === 1) out.push("Level 2 fractions simplify.");
      if (level === 2 && v.a === 50) out.push("50% is too well known for level 2.");
    }
    return out;
  },
  answer(v) {
    if (v.level === 1) return v.kind === 0 ? `${v.a}%` : decimalOf(v.a);
    if (v.level === 2) return answerText(frac(v.a, 100));
    return `${(v.a * 100) / v.d}%`;
  },
  check(v) {
    if (v.level === 1) return v.kind === 0 ? `${shiftDigits(decimalOf(v.a), 2)}%` : shiftDigits(String(v.a), -2);
    if (v.level === 2) return simplestByTrial(v.a, 100);
    // Scale the fraction up to hundredths by counting the multiplier.
    let k = 0;
    while (v.d * k < 100) k++;
    return `${v.a * k}%`;
  },
  key: (v) => `${v.level}|${v.kind}|${v.a}|${v.d}`,
  features: (v): Features => ({ direction: v.level === 1 ? (v.kind ? "% to decimal" : "decimal to %") : v.level === 2 ? "% to fraction" : "fraction to %", tens: v.level < 3 && v.a % 10 === 0 ? "yes" : "no" }),
  show(v): Shown {
    if (v.level === 1 && v.kind === 0) return { ask: `Write ${decimalOf(v.a)} as a percentage.`, part: decimalOf(v.a), full: [line(String(v.a), "hundredths", `${decimalOf(v.a)} =`)], answer: line(`${v.a}%`) };
    if (v.level === 1) return { ask: `Write ${v.a}% as a decimal.`, part: `${v.a}%`, full: [text(`${v.a}% = {${v.a}/100}`)], answer: line(decimalOf(v.a)) };
    if (v.level === 2) return { ask: `Write ${v.a}% as a fraction in its simplest form.`, part: `${v.a}%`, full: [text(`${v.a}% = {${v.a}/100}`)], answer: line(answerText(frac(v.a, 100))) };
    return { ask: `Write {${v.a}/${v.d}} as a percentage.`, part: `{${v.a}/${v.d}}`, full: [line(String((v.a * 100) / v.d), "hundredths", `{${v.a}/${v.d}} =`)], answer: line(`${(v.a * 100) / v.d}%`) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np6.07-fraction-of: NP6.07 Find a fraction of an amount (Year 7). Exam parts: JUN 2019 1F Q14 (1/5 of 70), JUN 2019
 * 3F Q8 (3/4 of 52 litres), JUN 2017 3F Q4 (4/5 of a number is 32), JUN 2018 3F Q16 (1/8 is £2.50).
 * Answer, two ways: divide by the denominator and multiply by the numerator; and count groups of the denominator.
 */
type FracOfValues = { level: number; n: number; d: number; whole: number; unit: number };
const UNITS = ["", "£", "kg", "litres", "cm"] as const;
const withUnit = (u: number, x: number) => (UNITS[u] === "£" ? money(x * 100) : UNITS[u] ? `${num(x)} ${UNITS[u]}` : num(x));
export const fractionOf = examFamily<FracOfValues>({
  id: "np6.07-fraction-of",
  version: 1,
  objective: "NP6.07",
  title: "Find a fraction of an amount",
  starterForm: true,
  levels: [
    { level: 1, name: "Unit fractions", adds: "A unit fraction of an amount, such as {1/5} of 70." },
    { level: 2, name: "Non-unit fractions", adds: "A fraction with a numerator above 1, such as {3/4} of 52." },
    { level: 3, name: "Back to the whole", adds: "Find the whole from a fraction of it, such as {4/5} of a number is 32." },
  ],
  draw(r, level) {
    const d = r.int(level === 1 ? 2 : 3, 10);
    const n = level === 1 ? 1 : r.int(2, d - 1);
    return { level, n, d, whole: d * r.int(level === 3 ? 2 : 3, level === 3 ? 15 : 25), unit: r.int(0, UNITS.length - 1) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 1 && v.n !== 1) out.push("Level 1 fractions are unit fractions.");
    if (level > 1 && (v.n < 2 || v.n >= v.d)) out.push("Levels 2 and 3 have a numerator from 2 to one less than the denominator.");
    if (gcd(v.n, v.d) !== 1) out.push("The fraction is in its simplest form.");
    if (v.whole % v.d) out.push("The amount divides by the denominator.");
    if (v.whole > 250 || v.whole < 6) out.push("Amounts from 6 to 250.");
    return out;
  },
  answer(v) {
    return withUnit(v.unit, v.level === 3 ? v.whole : (v.whole / v.d) * v.n);
  },
  check(v) {
    // Count how many groups of the denominator make the whole (one part), then add up the parts.
    const target = v.level === 3 ? (v.whole / v.d) * v.n : v.whole;
    let part = 0;
    for (let left = target; left > 0; left -= v.level === 3 ? v.n : v.d) part++;
    let out = 0;
    for (let i = 0; i < (v.level === 3 ? v.d : v.n); i++) out += part;
    return withUnit(v.unit, out);
  },
  key: (v) => `${v.level}|${v.n}/${v.d}|${v.whole}|${v.unit}`,
  features: (v): Features => ({ unit: UNITS[v.unit] || "none", denominator: v.d }),
  show(v): Shown {
    const f = `{${v.n}/${v.d}}`;
    const u = UNITS[v.unit];
    const suffix = u && u !== "£" ? u : "";
    const ans = (x: number) => (u === "£" ? money(x * 100) : num(x));
    if (v.level === 3) {
      const part = (v.whole / v.d) * v.n;
      const given = withUnit(v.unit, part);
      const ask = u ? `${f} of an amount is ${given}. Work out the whole amount.` : `${f} of a number is ${num(part)}. Work out the number.`;
      return { ask, full: [line(ans(v.whole / v.d), suffix, `{1/${v.d}}:`)], answer: line(ans(v.whole), suffix) };
    }
    return { ask: `Work out ${f} of ${withUnit(v.unit, v.whole)}.`, part: `${f} of ${withUnit(v.unit, v.whole)}`, full: [line(ans(v.whole / v.d), suffix, `{1/${v.d}}:`)], answer: line(ans((v.whole / v.d) * v.n), suffix) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np6.08-percent-of: NP6.08 Find more complex percentages of amounts (Year 7). Exam parts: JUN 2017 1F Q5 (60% of 70),
 * JUN 2018 1F Q15 (15% of 160), MOCK SET 01 2F Q16 (13% with a calculator). School method: the ratio table from 10%.
 * Answer, two ways: the percentage times the amount over 100; and the ratio table's 10%, 5% and 1% added up.
 */
type PctValues = { level: number; p: number; amount: number; unit: number };
export const percentOf = examFamily<PctValues>({
  id: "np6.08-percent-of",
  version: 1,
  objective: "NP6.08",
  title: "Find a percentage of an amount",
  starterForm: true,
  levels: [
    { level: 1, name: "Multiples of 10%", adds: "A multiple of 10% without a calculator, such as 60% of 70." },
    { level: 2, name: "Multiples of 5%", adds: "Build 5% from 10%, such as 15% of 160." },
    { level: 3, name: "Any percentage", adds: "Any whole percentage with a calculator, such as 13% of 480." },
  ],
  draw(r, level) {
    const p = level === 1 ? r.int(2, 9) * 10 : level === 2 ? r.int(0, 9) * 10 + 5 : r.int(1, 99);
    const amount = level === 1 ? r.int(2, 90) * 10 : level === 2 ? r.int(1, 45) * 20 : r.int(20, 960);
    return { level, p, amount, unit: r.int(0, 3) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 1 && (v.p % 10 || v.p === 50)) out.push("Level 1 is a multiple of 10% (not 50%).");
    if (level === 2 && (v.p % 10 !== 5 || v.p === 25 || v.p === 75)) out.push("Level 2 ends in 5% (not 25% or 75%).");
    if (level === 3 && v.p % 5 === 0) out.push("Level 3 is not a multiple of 5%.");
    if (level < 3 && (v.p * v.amount) % 100) out.push("Without a calculator the answer is whole.");
    return out;
  },
  answer(v) {
    return UNITS[v.unit] === "£" ? money(v.p * v.amount) : `${decimalOf(v.p * v.amount)}${UNITS[v.unit] ? ` ${UNITS[v.unit]}` : ""}`;
  },
  check(v) {
    // In hundredths of the unit: 1% of the amount is `amount` hundredths; build p from 10s, a 5 and 1s.
    const tens = Math.floor(v.p / 10), five = v.p % 10 >= 5 ? 1 : 0, ones = (v.p % 10) % 5;
    const total = tens * 10 * v.amount + five * 5 * v.amount + ones * v.amount;
    return UNITS[v.unit] === "£" ? money(total) : `${decimalOf(total)}${UNITS[v.unit] ? ` ${UNITS[v.unit]}` : ""}`;
  },
  key: (v) => `${v.level}|${v.p}|${v.amount}|${v.unit}`,
  features: (v): Features => ({ unit: UNITS[v.unit] || "none", whole: (v.p * v.amount) % 100 ? "no" : "yes" }),
  show(v): Shown {
    const u = UNITS[v.unit];
    const amount = withUnit(v.unit, v.amount);
    const value = u === "£" ? money(v.p * v.amount) : decimalOf(v.p * v.amount);
    const tenth = u === "£" ? money(v.amount * 10) : decimalOf(v.amount * 10);
    return {
      ask: `Work out ${v.p}% of ${amount}.`,
      part: `${v.p}% of ${amount}`,
      full: [v.level === 3 ? line(u === "£" ? money(v.amount) : decimalOf(v.amount), u && u !== "£" ? u : "", "1%:") : line(tenth, u && u !== "£" ? u : "", "10%:")],
      answer: line(value, u && u !== "£" ? u : ""),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np3.08-round-whole: NP3.08 Round a number to the nearest 10, 100, 1000 (Year 7). Exam parts: MOCK SET 03 1F Q4 (to
 * the nearest 10), JUN 2019 3F Q1 (478 to the nearest hundred), JUN 2018 3F Q3 (2538), MOCK SET 01 3F Q1 (41 675 to
 * the nearest 1000).
 * Answer, two ways: add half and drop to the multiple below; and read the digit after the rounding place.
 */
type RoundValues = { level: number; n: number };
const PLACE = ["", "ten", "hundred", "thousand"] as const;
export const roundWhole = examFamily<RoundValues>({
  id: "np3.08-round-whole",
  version: 1,
  objective: "NP3.08",
  title: "Round to the nearest 10, 100 or 1000",
  starterForm: true,
  levels: [
    { level: 1, name: "Nearest 10", adds: "Round a two- or three-digit number to the nearest 10." },
    { level: 2, name: "Nearest 100", adds: "Round a three- or four-digit number to the nearest 100, such as 2538." },
    { level: 3, name: "Nearest 1000", adds: "Round a four- or five-digit number to the nearest 1000, such as 41 675." },
  ],
  draw(r, level) {
    const to = 10 ** level;
    return { level, n: r.int(to + 1, level === 3 ? 99_999 : to * 100 - 1) };
  },
  problems(v, level) {
    const to = 10 ** level;
    const out: string[] = [];
    if (v.n % to === 0) out.push("The number is not already a multiple.");
    if (v.n < to || v.n >= to * 100) out.push("The number has up to two more digits than the place.");
    return out;
  },
  answer(v) {
    const to = 10 ** v.level;
    return num(Math.floor((v.n + to / 2) / to) * to);
  },
  check(v) {
    const s = String(v.n), cut = s.length - v.level;
    const up = Number(s[cut]) >= 5;
    const head = Number(s.slice(0, cut) || "0") + (up ? 1 : 0);
    return num(head * 10 ** v.level);
  },
  key: (v) => `${v.level}|${v.n}`,
  features: (v): Features => ({ direction: Number(String(v.n)[String(v.n).length - v.level]) >= 5 ? "up" : "down", digits: String(v.n).length }),
  show(v): Shown {
    return { ask: `Round ${num(v.n)} to the nearest ${PLACE[v.level]}.`, part: num(v.n), answer: line(roundWhole.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np1.01-multiples: NP1.01 Understand the term multiple (Year 7). Exam parts: JUN 2019 3F Q2 (a multiple of 8 between
 * 41 and 60), JUN 2018 1F Q5 (the first even multiple of 7), MOCK SET 01 2F Q11 (34 is not a multiple of 3).
 * Answer, two ways: by division; and by counting up in steps of the number.
 */
type MultValues = { level: number; n: number; a: number; b: number };
export const multiples = examFamily<MultValues>({
  id: "np1.01-multiples",
  version: 1,
  objective: "NP1.01",
  title: "Multiples",
  starterForm: true,
  levels: [
    { level: 1, name: "A multiple between", adds: "Write down the multiple of a number that lies between two numbers." },
    { level: 2, name: "The first multiple after", adds: "Write down the first multiple of a number greater than a given number." },
    { level: 3, name: "Is it a multiple?", adds: "Decide whether a number is a multiple and give a reason." },
  ],
  draw(r, level) {
    const n = r.int(3, 12);
    if (level === 1) {
      const m = n * r.int(4, 12);
      return { level, n, a: m - r.int(1, n - 1), b: m + r.int(1, n - 1) };
    }
    if (level === 2) return { level, n, a: r.int(20, 120), b: 0 };
    const k = r.int(5, 20);
    return { level, n, a: n * k + (r.chance(0.5) ? 0 : r.int(1, n - 1)), b: 0 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.n < 3 || v.n > 12) out.push("Multiples of 3 to 12.");
    if (level === 1) {
      const count = Array.from({ length: Math.max(0, v.b - v.a - 1) }, (_, i) => v.a + 1 + i).filter((x) => x % v.n === 0).length;
      if (count !== 1) out.push("Exactly one multiple lies between the two numbers.");
      if (v.a % v.n === 0 || v.b % v.n === 0) out.push("Neither end is a multiple.");
    }
    if (level === 2 && v.a % v.n === 0 && v.a / v.n < 3) out.push("Level 2 starts past the third multiple.");
    if (level === 3 && v.a < 15) out.push("Level 3 numbers are at least 15.");
    return out;
  },
  answer(v) {
    if (v.level === 1) return String(Math.ceil((v.a + 1) / v.n) * v.n);
    if (v.level === 2) return String((Math.floor(v.a / v.n) + 1) * v.n);
    const q = Math.floor(v.a / v.n), r = v.a % v.n;
    return r ? `No: ${v.a} = ${v.n} × ${q} + ${r}` : `Yes: ${v.a} = ${v.n} × ${q}`;
  },
  check(v) {
    let m = 0, k = 0;
    if (v.level === 1) { while (m <= v.a) m += v.n; return String(m); }
    if (v.level === 2) { while (m <= v.a) m += v.n; return String(m); }
    while (m + v.n <= v.a) { m += v.n; k++; }
    return m === v.a ? `Yes: ${v.a} = ${v.n} × ${k}` : `No: ${v.a} = ${v.n} × ${k} + ${v.a - m}`;
  },
  key: (v) => `${v.level}|${v.n}|${v.a}|${v.b}`,
  features: (v): Features => ({ n: v.n, verdict: v.level === 3 ? (v.a % v.n ? "no" : "yes") : "-" }),
  show(v): Shown {
    if (v.level === 1) return { ask: `Write down the multiple of ${v.n} that is between ${v.a} and ${v.b}.`, answer: line(multiples.answer(v)) };
    if (v.level === 2) return { ask: `Write down the first multiple of ${v.n} that is greater than ${v.a}.`, answer: line(multiples.answer(v)) };
    return { ask: `Is ${v.a} a multiple of ${v.n}? Give a reason for your answer.`, answer: line(multiples.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np2.12-written-division: NP2.12 Divide by a one- or two-digit number using a formal written method (Year 7). Exam
 * parts: JUN 2018 1F Q10 (a total divided by 4), MOCK SET 03 2F Q11 (5 kg into 350 g bags: whole bags), JUN 2018 1F
 * Q13 (150 ÷ 40 and the remainder). School method: short division (bus stop); long division for two digits.
 * Answer, two ways: integer division; and long division digit by digit.
 */
type DivValues = { level: number; a: number; d: number; ctx: number };
// [question with {total} and {size}, answer suffix, rounds up]
const DIV_CTX: readonly [string, string, boolean][] = [
  ["Eggs are packed in boxes of {size}. How many boxes can be filled with {total} eggs?", "boxes", false],
  ["A minibus holds {size} people. {total} people go on a trip. How many minibuses are needed?", "minibuses", true],
  ["A ribbon {total} cm long is cut into pieces {size} cm long. How many pieces can be cut?", "pieces", false],
  ["Chairs are put in rows of {size}. How many rows are needed for {total} chairs?", "rows", true],
  ["A bag holds {size} g of flour. How many bags can be filled from {total} g of flour?", "bags", false],
  ["Pencils come in packs of {size}. A teacher needs {total} pencils. How many packs must the teacher buy?", "packs", true],
];
export const writtenDivision = examFamily<DivValues>({
  id: "np2.12-written-division",
  version: 1,
  objective: "NP2.12",
  title: "Written division",
  starterForm: true,
  levels: [
    { level: 1, name: "Three digits ÷ one digit", adds: "Short division of a three-digit number by 2 to 9, no remainder." },
    { level: 2, name: "Four digits ÷ one digit", adds: "Short division of a four-digit number by 2 to 9, no remainder." },
    { level: 3, name: "÷ a two-digit number", adds: "Divide by a two-digit number from 11 to 25, no remainder, such as 576 ÷ 16." },
    { level: 4, name: "Remainders in context", adds: "A division with a remainder: decide whether to round up or down." },
  ],
  draw(r, level) {
    if (level === 4) {
      const ctx = r.int(0, DIV_CTX.length - 1);
      const d = ctx === 4 ? r.pick([150, 200, 250, 300, 350, 400]) : r.int(4, 40);
      return { level, a: d * r.int(4, 40) + r.int(1, d - 1), d, ctx };
    }
    const d = level === 3 ? r.int(11, 25) : r.int(2, 9);
    const lo = level === 1 ? 100 : 1000, hi = level === 1 ? 999 : 9999;
    const q = r.int(Math.ceil(lo / d), Math.floor(hi / d));
    return { level, a: q * d, d, ctx: -1 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level < 4 && v.a % v.d) out.push("Levels 1 to 3 have no remainder.");
    if (level === 4 && v.a % v.d === 0) out.push("Level 4 has a remainder.");
    if (level === 1 && (v.a < 100 || v.a > 999)) out.push("Level 1 divides a three-digit number.");
    if (level === 2 && (v.a < 1000 || v.a > 9999)) out.push("Level 2 divides a four-digit number.");
    if (level === 3 && (v.a < 100 || v.a > 9999 || v.a / v.d < 12)) out.push("Level 3 divides three or four digits and the answer is at least 12.");
    if (level < 3 && v.a / v.d < 12) out.push("The answer is at least 12.");
    if (level === 4 && (v.a > 10_000 || Math.floor(v.a / v.d) < 3)) out.push("Level 4 totals stay below 10 000 and fill at least 3.");
    return out;
  },
  answer(v) {
    if (v.level < 4) return num(v.a / v.d);
    return num(DIV_CTX[v.ctx][2] ? Math.ceil(v.a / v.d) : Math.floor(v.a / v.d));
  },
  check(v) {
    const { q, r } = longDivide(v.a, v.d);
    return num(v.level === 4 && DIV_CTX[v.ctx][2] && r ? q + 1 : q);
  },
  key: (v) => `${v.level}|${v.a}|${v.d}|${v.ctx}`,
  features: (v): Features => ({ divisor: v.d < 10 ? "one digit" : "two digits", round: v.level === 4 ? (DIV_CTX[v.ctx][2] ? "up" : "down") : "-" }),
  show(v): Shown {
    if (v.level < 4) return { ask: `Work out ${num(v.a)} ÷ ${v.d}`, part: `${num(v.a)} ÷ ${v.d}`, answer: line(num(v.a / v.d)) };
    const [q, unit] = DIV_CTX[v.ctx];
    return { ask: q.replace("{size}", num(v.d)).replace("{total}", num(v.a)), answer: line(writtenDivision.answer(v), unit) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np2.13-order-of-operations: NP2.13 Apply the order of operations with up to four operations and brackets (Year 7).
 * Exam parts: JUN 2019 1F Q3 (10 × (3 + 5)), JUN 2018 3F Q15 (12 − 2 × 4), JUN 2019 3F Q14 (a fraction bar as
 * brackets), JUN 2017 3F Q8 ((372 − 36) ÷ 4).
 * Answer, two ways: the shape's own sum worked in order; and a general calculator that reads the written expression.
 */
type OpsValues = { level: number; shape: number; n: number[] };
// Each shape: the written expression with a b c d, and its value worked in the right order.
type Shape = [string, (n: number[]) => number];
const OPS: Shape[][] = [
  [["a + b × c", ([a, b, c]) => a + b * c], ["a − b × c", ([a, b, c]) => a - b * c], ["a × b + c × d", ([a, b, c, d]) => a * b + c * d], ["a + b ÷ c", ([a, b, c]) => a + b / c], ["a − b ÷ c", ([a, b, c]) => a - b / c]],
  [["a × (b + c)", ([a, b, c]) => a * (b + c)], ["(a + b) × c", ([a, b, c]) => (a + b) * c], ["(a − b) × c", ([a, b, c]) => (a - b) * c], ["a × (b − c)", ([a, b, c]) => a * (b - c)], ["(a + b) ÷ c", ([a, b, c]) => (a + b) / c]],
  [["a + b × c − d", ([a, b, c, d]) => a + b * c - d], ["a × b − c ÷ d", ([a, b, c, d]) => a * b - c / d], ["(a + b) × c − d", ([a, b, c, d]) => (a + b) * c - d], ["a − (b + c) ÷ d", ([a, b, c, d]) => a - (b + c) / d], ["a + b ÷ c × d", ([a, b, c, d]) => a + (b / c) * d]],
  [["{a + b/c − d}", ([a, b, c, d]) => (a + b) / (c - d)], ["{a × b/c + d}", ([a, b, c, d]) => (a * b) / (c + d)], ["{a − b/c}", ([a, b, c]) => (a - b) / c]],
];
/** A number divided by itself somewhere, such as 9 ÷ 9 (too easy to be worth a step). */
const selfDivide = (written: string) => /(?<!\d)(\d+) ÷ \1(?!\d)/.test(written);
const fill = (shape: string, n: number[]) => shape.replace(/[abcd]/g, (ch) => String(n["abcd".indexOf(ch)]));
/** A general calculator for + − × ÷ and brackets (a fraction {top/bottom} is (top) ÷ (bottom)); exact or NaN. */
function evaluate(written: string): number {
  const src = written.replace(/\{(.+)\/(.+)\}/, "($1) ÷ ($2)").replace(/\s+/g, "");
  let at = 0;
  const peek = () => src[at];
  const factor = (): number => {
    if (peek() === "(") { at++; const x = expr(); at++; return x; }
    let s = "";
    while (at < src.length && /\d/.test(src[at])) s += src[at++];
    return Number(s);
  };
  const term = (): number => {
    let x = factor();
    while (peek() === "×" || peek() === "÷") { const op = src[at++]; const y = factor(); x = op === "×" ? x * y : y && Number.isInteger(x / y) ? x / y : NaN; }
    return x;
  };
  const expr = (): number => {
    let x = term();
    while (peek() === "+" || peek() === "−") { const op = src[at++]; const y = term(); x = op === "+" ? x + y : x - y; }
    return x;
  };
  return expr();
}
export const orderOfOperations = examFamily<OpsValues>({
  id: "np2.13-order-of-operations",
  version: 1,
  objective: "NP2.13",
  title: "Order of operations",
  starterForm: true,
  levels: [
    { level: 1, name: "Multiply or divide first", adds: "No brackets: multiply and divide before adding and subtracting, such as 12 − 2 × 4." },
    { level: 2, name: "Brackets", adds: "Two operations with brackets, such as 10 × (3 + 5)." },
    { level: 3, name: "Three operations", adds: "Three operations, with or without brackets." },
    { level: 4, name: "A fraction bar", adds: "A fraction line works like brackets round the top and the bottom." },
  ],
  draw(r, level) {
    // Pick the shape first, then numbers that suit it, so shapes with − and ÷ (often refused) still come up as often.
    const shape = r.int(0, OPS[level - 1].length - 1);
    const big = level === 4 ? 30 : 20;
    const [written, value] = OPS[level - 1][shape];
    let n: number[] = [];
    for (let i = 0; i < 200; i++) {
      n = Array.from({ length: 4 }, () => r.int(2, big));
      const x = value(n);
      if (Number.isInteger(x) && x >= (level === 4 ? 2 : 1) && x <= 200 && !selfDivide(fill(written, n)) && Number.isFinite(evaluate(fill(written, n)))) break;
    }
    return { level, shape, n };
  },
  problems(v, level) {
    const out: string[] = [];
    const [shape, value] = OPS[level - 1][v.shape] ?? [];
    if (!shape) return ["Unknown shape."];
    const x = value(v.n);
    if (!Number.isInteger(x) || x < 1) out.push("The answer is a whole number, 1 or more (0 can skip the order).");
    if (level === 4 && x < 2) out.push("Level 4's answer is 2 or more (a fraction of 1 can be guessed).");
    if (selfDivide(fill(shape, v.n))) out.push("No number divided by itself.");
    if (level === 4) {
      const bottom = shape.match(/\/(.+)\}/)?.[1] ?? "";
      if (evaluate(fill(bottom, v.n)) === 1) out.push("The bottom of the fraction is not 1.");
    }
    if (/÷/.test(shape) || level === 4) {
      // Every division in the shape is exact.
      if (!Number.isFinite(evaluate(fill(shape, v.n)))) out.push("Every division is exact.");
    }
    if (x > 200) out.push("The answer stays at 200 or less.");
    // The wrong order (left to right) gives a different answer, so the question tests the order.
    const leftToRight = fill(shape.replace(/[{}()]/g, ""), v.n).split(" ").reduce<{ acc: number; op: string }>((s, tok) => {
      if (/^\d+$/.test(tok)) { const y = Number(tok); s.acc = s.op === "" ? y : s.op === "+" ? s.acc + y : s.op === "−" ? s.acc - y : s.op === "×" ? s.acc * y : s.op === "/" || s.op === "÷" ? s.acc / y : s.acc; } else s.op = tok === "/" ? "÷" : tok;
      return s;
    }, { acc: 0, op: "" }).acc;
    if (level < 4 && leftToRight === x && evaluate(fill(shape.replace(/[()]/g, ""), v.n)) === x) out.push("Working left to right, or ignoring the brackets, gives a different answer.");
    return out;
  },
  answer: (v) => String(OPS[v.level - 1][v.shape][1](v.n)),
  check: (v) => String(evaluate(fill(OPS[v.level - 1][v.shape][0], v.n))),
  key: (v) => `${v.level}|${v.shape}|${v.n.slice(0, (OPS[v.level - 1][v.shape][0].match(/[abcd]/g) ?? []).length).join(",")}`,
  features: (v): Features => ({ shape: v.shape }),
  show(v): Shown {
    const e = fill(OPS[v.level - 1][v.shape][0], v.n);
    return { ask: `Work out ${e}`, part: e, answer: line(orderOfOperations.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np5.07-ratio-fraction: NP5.07 Understand and use the connections between ratios and fractions (Year 7). Exam parts:
 * JUN 2018 1F Q17 (1/4 white: the ratio 1 : 3), MOCK SET 01 2F Q2 (2/5 red: red to yellow 2 : 3), JUN 2019 3F Q12
 * (6 : 9 : 10, Ben's fraction 9/25), MOCK SET 03 2F Q14 (6 : 4 in the form n : 1).
 * Answer, two ways: from the parts (parts over the total); and by counting objects in a row of tiles.
 */
type RatioFracValues = { level: number; parts: number[]; ask: number; who: number[]; ctx: number };
// [the things, colour words]
const RF_CTX: readonly [string, string[]][] = [
  ["tiles", ["white", "grey", "black"]],
  ["counters", ["red", "blue", "green"]],
  ["beads", ["red", "yellow", "blue"]],
  ["sweets", ["orange", "green", "red"]],
];
const DECIMAL_DIV = [2, 4, 5, 8, 10, 20, 25] as const;
export const ratioFraction = examFamily<RatioFracValues>({
  id: "np5.07-ratio-fraction",
  version: 1,
  objective: "NP5.07",
  title: "Ratios and fractions",
  starterForm: true,
  levels: [
    { level: 1, name: "Fraction to ratio", adds: "From the fraction that is one colour, write the ratio of the two colours." },
    { level: 2, name: "Ratio to fraction", adds: "From a ratio of two parts, write the fraction one part is." },
    { level: 3, name: "Three parts", adds: "From a ratio of three parts, write the fraction one person gets." },
    { level: 4, name: "The form n : 1", adds: "Write a ratio in the form n : 1, such as 6 : 4 = 1.5 : 1." },
  ],
  draw(r, level) {
    const ctx = r.int(0, RF_CTX.length - 1);
    if (level === 3) return { level, parts: [r.int(1, 12), r.int(1, 12), r.int(1, 12)], ask: r.int(0, 2), who: r.shuffle(NAMES.map((_, i) => i)).slice(0, 3), ctx };
    if (level === 4) {
      const b = r.pick(DECIMAL_DIV), k = r.int(1, 4);
      return { level, parts: [r.int(b + 1, b * 4) * k, b * k], ask: 0, who: [], ctx };
    }
    return { level, parts: [r.int(1, 9), r.int(1, 9)], ask: 0, who: [], ctx };
  },
  problems(v, level) {
    const out: string[] = [];
    const g = v.parts.reduce(gcd, 0);
    if (level < 4 && g !== 1) out.push("The ratio is in its simplest form.");
    if (level < 3 && v.parts[0] === v.parts[1]) out.push("The two parts differ.");
    if (level === 3 && new Set(v.parts).size < 3) out.push("Three different parts.");
    if (level === 3 && sum(v.parts) > 30) out.push("At most 30 parts.");
    if (level === 4) {
      const [a, b] = v.parts;
      if (a <= b || a % b === 0) out.push("Level 4: the first part is bigger and n is not whole.");
      if (!DECIMAL_DIV.includes((b / gcd(a, b)) as never)) out.push("n is an exact decimal.");
      if (a > 120) out.push("Parts stay at 120 or less.");
    }
    return out;
  },
  answer(v) {
    if (v.level === 1) return ratio(v.parts);
    if (v.level === 2) return answerText(frac(v.parts[0], sum(v.parts)));
    if (v.level === 3) return answerText(frac(v.parts[v.ask], sum(v.parts)));
    const [a, b] = v.parts, f = frac(a, b);
    return `${decimalOf(f.n * (1000 / f.d), 3)} : 1`;
  },
  check(v) {
    // A row of objects: count each colour.
    const row = v.parts.flatMap((p, i) => Array.from({ length: p }, () => i));
    const count = (i: number) => row.filter((x) => x === i).length;
    if (v.level === 1) return ratio([count(0), count(1)]);
    const pick = v.level === 3 ? v.ask : 0;
    if (v.level < 4) {
      let n = count(pick), d = row.length;
      for (let p = 2; p <= Math.min(n, d); p++) while (n % p === 0 && d % p === 0) { n /= p; d /= p; }
      return d === 1 ? String(n) : `{${n}/${d}}`;
    }
    // n = a ÷ b by long division to two decimal places.
    const { q } = longDivide(count(0) * 1000, count(1));
    return `${decimalOf(q, 3)} : 1`;
  },
  key: (v) => `${v.level}|${v.parts.join(":")}|${v.ask}|${v.ctx}`,
  features: (v): Features => ({ context: RF_CTX[v.ctx][0], bigFirst: v.parts[0] > v.parts[1] ? "yes" : "no" }),
  show(v): Shown {
    const [things, colours] = RF_CTX[v.ctx];
    if (v.level === 1) {
      const total = sum(v.parts);
      return { ask: `{${v.parts[0]}/${total}} of the ${things} in a box are ${colours[0]}. The rest are ${colours[1]}. Write down the ratio of ${colours[0]} ${things} to ${colours[1]} ${things}.`, answer: line(ratio(v.parts)) };
    }
    if (v.level === 2) return { ask: `The ratio of ${colours[0]} ${things} to ${colours[1]} ${things} in a bag is ${ratioNB(v.parts)}. What fraction of the ${things} are ${colours[0]}?`, answer: line(ratioFraction.answer(v)) };
    if (v.level === 3) {
      const ns = v.who.map((i) => NAMES[i]);
      return { ask: `${ns[0]}, ${ns[1]} and ${ns[2]} share some money in the ratio ${ratioNB(v.parts)}. What fraction of the money does ${ns[v.ask]} get?`, answer: line(ratioFraction.answer(v)) };
    }
    return { ask: `Write the ratio ${ratioNB(v.parts)} in the form *n*${NB}:${NB}1`, part: ratioNB(v.parts), answer: line(ratioFraction.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np16.07-fractional-indices: NP16.07 Know and use a^(1/n) = ⁿ√a and a^(m/n) = (ⁿ√a)^m (Year 10, Higher). Exam parts:
 * JUN 2018 1H Q9 (36^(1/2), 27^(−2/3)), JUN 2017 1H Q12 (81^(−1/2), (8/27)^(2/3)).
 * Answer, two ways: from the root the question was built on; and by searching for the root of the base.
 */
type IndexValues = { level: number; root: number; m: number; neg: boolean; r: number; s: number };
const intRoot = (x: number, n: number) => { let k = 1; while (k ** n < x) k++; return k ** n === x ? k : NaN; };
// The largest root a base may have for each index denominator (bases up to 1000).
const ROOT_MAX: Record<number, number> = { 2: 12, 3: 10, 4: 5, 5: 3 };
export const fractionalIndices = examFamily<IndexValues>({
  id: "np16.07-fractional-indices",
  version: 1,
  objective: "NP16.07",
  title: "Fractional and negative indices",
  starterForm: true,
  levels: [
    { level: 1, name: "Unit fraction index", adds: "A power of {1/2}, {1/3}, {1/4} or {1/5} is a root, such as 36^{1/2} = 6." },
    { level: 2, name: "Fraction index", adds: "Root then power, such as 8^{2/3} = 4." },
    { level: 3, name: "Negative fraction index", adds: "A negative index is the reciprocal, such as 27^{−2/3} = {1/9}." },
    { level: 4, name: "A fraction to a fraction index", adds: "A fraction raised to a fraction index, such as ({8/27})^{2/3} = {4/9}." },
  ],
  draw(r, level) {
    const root = r.pick([2, 2, 2, 3, 3, 4, 5]);
    const m = level === 1 ? 1 : r.int(level === 2 ? 2 : 1, 2 * root - 1);
    const neg = level === 3 || (level === 4 && r.chance(0.5));
    const R = r.int(2, ROOT_MAX[root]);
    const S = level === 4 ? r.int(2, ROOT_MAX[root]) : 1;
    return { level, root, m, neg, r: R, s: S };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.m < 1 || v.m >= 2 * v.root || gcd(v.m, v.root) !== 1) out.push("The index is a fraction in its simplest form, less than 2.");
    if (level === 1 && (v.m !== 1 || v.neg)) out.push("Level 1 is a unit fraction index.");
    if (level === 2 && (v.m === 1 || v.neg)) out.push("Level 2 has a numerator above 1 and no minus.");
    if (level === 3 && !v.neg) out.push("Level 3 is negative.");
    if (level < 4 && v.s !== 1) out.push("Levels 1 to 3 have a whole-number base.");
    if (level === 4 && (v.s === 1 || v.r === v.s || gcd(v.r, v.s) !== 1)) out.push("Level 4 base is a fraction in its simplest form.");
    if (v.r ** v.root > 1000 || v.s ** v.root > 1000) out.push("The base stays at 1000 or less.");
    if (v.r ** v.m > 400 || v.s ** v.m > 400) out.push("The answer's parts stay at 400 or less.");
    return out;
  },
  answer(v) {
    const top = v.r ** v.m, bottom = v.s ** v.m;
    return answerText(v.neg ? frac(bottom, top) : frac(top, bottom));
  },
  check(v) {
    // From the printed base: find its root by search, then raise it to the power.
    const a = intRoot(v.r ** v.root, v.root) ** v.m, b = intRoot(v.s ** v.root, v.root) ** v.m;
    const [n, d] = v.neg ? [b, a] : [a, b];
    return d === 1 ? String(n) : `{${n}/${d}}`;
  },
  key: (v) => `${v.level}|${v.root}|${v.m}|${v.neg}|${v.r}|${v.s}`,
  features: (v): Features => ({ root: v.root === 2 ? "square" : "cube", m: v.m, negative: v.neg ? "yes" : "no" }),
  show(v): Shown {
    const base = v.s === 1 ? String(v.r ** v.root) : `({${v.r ** v.root}/${v.s ** v.root}})`;
    const e = `${base}${index(v.neg ? -v.m : v.m, v.root)}`;
    return { ask: `Find the value of ${e}`, part: e, answer: line(fractionalIndices.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np18.03-growth-decay: NP18.03 Solve problems involving growth and decay (Year 11, Higher). Exam parts: MOCK SET 03
 * 3H Q17 (decay of 0.87 each year, three times, to the nearest gram), MOCK SET 04 2H Q17 (find the multiplier, then
 * apply it), JUN 2017 3H Q10 (the compound interest rate from the total).
 * Answer, two ways: exact whole-number arithmetic in hundredths; and repeated multiplication in ordinary numbers,
 * rounded (refused near a half).
 */
type GrowthValues = { level: number; start: number; k: number; years: number; ctx: number };
// Believable sizes and rates (reviewer, 20 Dec): bacteria grow by the hour, a town by a few per cent a year.
type GrowthCtx = { thing: string; what: string; unit: string; period: string; start: [number, number, number]; pct: [number, number]; decay?: true };
const GROWTH_CTX: readonly GrowthCtx[] = [
  { thing: "The number of bacteria in a dish", what: "the number of bacteria", unit: "", period: "hour", start: [200, 2000, 50], pct: [10, 30] },
  { thing: "The number of rabbits on a farm", what: "the number of rabbits", unit: "", period: "year", start: [20, 200, 10], pct: [5, 20] },
  { thing: "The mass of a radioactive sample", what: "the mass of the sample", unit: "g", period: "year", start: [20, 600, 10], pct: [5, 25], decay: true },
  { thing: "The number of people in a town", what: "the number of people in the town", unit: "", period: "year", start: [2000, 60000, 500], pct: [1, 5] },
];
/** start × (k/100)^years exactly, as [numerator, denominator]. */
const exactGrowth = (v: GrowthValues) => [BigInt(v.start) * BigInt(v.k) ** BigInt(v.years), 100n ** BigInt(v.years)] as const;
const nearest = (v: GrowthValues) => {
  const [n, d] = exactGrowth(v);
  return Number((2n * n + d) / (2n * d));
};
export const growthDecay = examFamily<GrowthValues>({
  id: "np18.03-growth-decay",
  version: 1,
  objective: "NP18.03",
  title: "Growth and decay",
  columns: 2,
  levels: [
    { level: 1, name: "Repeated multiplier", adds: "Multiply by the same number each year for 2 to 4 years, to the nearest whole number." },
    { level: 2, name: "Find the multiplier", adds: "Find the multiplier from two years, then use it for another year." },
    { level: 3, name: "Find the rate", adds: "Find a compound interest rate from the start and the total (a root)." },
  ],
  draw(r, level) {
    const ctx = r.int(0, GROWTH_CTX.length - 1);
    if (level === 3) return { level, start: r.pick([500, 800, 1000, 1200, 2000, 2500, 3000, 4000, 5000, 6000, 8000]), k: 100 + r.int(1, 9), years: r.int(2, 6), ctx: -1 };
    const c = GROWTH_CTX[ctx], [lo, hi, step] = c.start;
    const rate = r.int(c.pct[0], c.pct[1]);
    return { level, start: r.int(lo / step, hi / step) * step, k: c.decay ? 100 - rate : 100 + rate, years: level === 1 ? r.int(2, 4) : 3, ctx };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level < 3) {
      const [n, d] = exactGrowth(v);
      const rem = (n * 1000n) / d % 1000n;
      if (rem >= 495n && rem <= 505n) out.push("The answer is not close to a half.");
      if (level === 2 && (BigInt(v.start) * BigInt(v.k)) % 100n) out.push("Level 2's year-1 value is whole.");
      if (!!GROWTH_CTX[v.ctx].decay !== (v.k < 100)) out.push("Only the sample decays.");
    } else {
      const total = (BigInt(v.start) * 100n * BigInt(v.k) ** BigInt(v.years)) / 100n ** BigInt(v.years);
      if (total <= 0n) out.push("A total.");
    }
    return out;
  },
  answer(v) {
    if (v.level === 3) return String(v.k - 100);
    return num(nearest(v));
  },
  check(v) {
    if (v.level === 3) {
      // Search the whole-number rates for the one that makes the printed total.
      const total = growthTotal(v);
      for (let r = 1; r <= 20; r++) if (growthTotal({ ...v, k: 100 + r }) === total) return String(r);
      return "none";
    }
    let x = v.start;
    for (let i = 0; i < v.years; i++) x *= v.k / 100;
    return num(Math.round(x));
  },
  key: (v) => `${v.level}|${v.start}|${v.k}|${v.years}|${v.ctx}`,
  features: (v): Features => ({ change: v.k > 100 ? "growth" : "decay", years: v.years }),
  show(v): Shown {
    if (v.level === 3) {
      const total = growthTotal(v);
      return {
        ask: `${money(v.start * 100)} is invested for ${v.years} years at a compound interest rate of *r*% per year. At the end of the ${v.years} years the investment is worth ${money(total)}. Work out the value of *r*.`,
        full: [line(decimalOf(v.k), "", "Multiplier for one year:")],
        answer: line(`${v.k - 100}`, "", "*r* ="),
      };
    }
    const c = GROWTH_CTX[v.ctx];
    const mult = decimalOf(v.k);
    const amount = (n: number) => `${num(n)}${c.unit ? NB + c.unit : ""}`;
    if (v.level === 1)
      return {
        ask: `${c.thing} is ${amount(v.start)}. Each ${c.period} it is multiplied by ${mult}. Work out ${c.what} after ${v.years} ${c.period}s. Give your answer to the nearest whole number.`,
        full: [line(`${num(v.start)} × ${mult}^${v.years}`, "", "Calculation:")],
        answer: line(num(nearest(v)), c.unit),
      };
    const year1 = (v.start * v.k) / 100;
    return {
      ask: `${c.thing} is ${amount(v.start)} at the start. After 1 ${c.period} it is ${amount(year1)}. It is multiplied by the same number each ${c.period}. Work out ${c.what} after 3 ${c.period}s. Give your answer to the nearest whole number.`,
      full: [line(mult, "", "Multiplier:")],
      answer: line(num(nearest(v)), c.unit),
    };
  },
});
function growthTotal(v: GrowthValues): number {
  // The total in pence, rounded to the nearest penny, as a bank statement prints it.
  const n = BigInt(v.start) * 100n * BigInt(v.k) ** BigInt(v.years), d = 100n ** BigInt(v.years);
  return Number((2n * n + d) / (2n * d));
}

export const EXAM_NUMBER = [fdp, fractionOf, percentOf, roundWhole, multiples, writtenDivision, orderOfOperations, ratioFraction, fractionalIndices, growthDecay] as const;
export type { Item };
