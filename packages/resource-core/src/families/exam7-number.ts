/**
 * Exam-first number families, batch 7 (20 Dec 2026; ./exam-helpers.ts): subtracting mixed numbers, written
 * subtraction, mixing in a ratio, expanding brackets with surds and percentage change with a multiplier. The exam parts
 * each family copies are named on it.
 */
import type { Features } from "../engine/family";
import { frac, sub, type Fraction } from "../engine/fraction";
import { examFamily, line, money, NB, num, signed, type Shown } from "./exam-helpers";
import { mixedText } from "./np9-helpers";

const gcdOf = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcdOf(b, a % b));

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np9.07-subtract-mixed: NP9.07 Subtract mixed numbers (Year 7). Exam parts: NOV 2019 1F Q14 (7 3/8 − 2 1/2), JUN 2022
 * 1F Q15 / 1H Q2 (different denominators, the answer a mixed number), MOCK SET 03 1F Q17.
 * Answer, two ways: both as improper fractions over a common denominator; and wholes and fractions taken away
 * separately, exchanging a whole when the fraction part is too small.
 */
type MixValues = { level: number; w1: number; n1: number; d1: number; w2: number; n2: number; d2: number };
const mixOf = (w: number, n: number, d: number) => frac(w * d + n, d);
export const subtractMixed = examFamily<MixValues>({
  id: "np9.07-subtract-mixed",
  version: 1,
  objective: "NP9.07",
  title: "Subtracting mixed numbers",
  starterForm: true,
  levels: [
    { level: 1, name: "Same denominator", adds: "5{3/4} − 2{1/4}: take the wholes, then the fractions." },
    { level: 2, name: "Different denominators", adds: "4{5/6} − 1{1/4}: a common denominator first; the first fraction is the bigger." },
    { level: 3, name: "Exchange a whole", adds: "7{1/3} − 2{3/4}: the first fraction is smaller, so use improper fractions (or exchange a whole)." },
  ],
  draw(r, level) {
    const d1 = r.pick([3, 4, 5, 6, 8, 10, 12]), d2 = level === 1 ? d1 : r.pick([2, 3, 4, 5, 6, 8]);
    return { level, w1: r.int(3, 9), n1: r.int(1, d1 - 1), d1, w2: r.int(1, 4), n2: r.int(1, d2 - 1), d2 };
  },
  problems(v) {
    const out: string[] = [];
    if (gcdOf(v.n1, v.d1) !== 1 || gcdOf(v.n2, v.d2) !== 1) out.push("Fractions in their lowest terms.");
    if (v.w2 >= v.w1) out.push("A positive answer above 1.");
    const bigger = v.n1 * v.d2 - v.n2 * v.d1;
    if (v.level < 3 && bigger <= 0) out.push("The first fraction is the bigger (no exchange).");
    if (v.level === 3 && bigger >= 0) out.push("The first fraction is the smaller (an exchange).");
    if (v.level === 2 && v.d1 === v.d2) out.push("Different denominators.");
    const ans = sub(mixOf(v.w1, v.n1, v.d1), mixOf(v.w2, v.n2, v.d2));
    if (ans.d === 1) out.push("A fraction part in the answer.");
    if (ans.n <= ans.d) out.push("An answer above 1 (a mixed number).");
    return out;
  },
  answer: (v) => mixedText(sub(mixOf(v.w1, v.n1, v.d1), mixOf(v.w2, v.n2, v.d2))),
  check(v) {
    // Wholes and fractions apart: a common denominator by listing multiples, exchanging a whole if needed.
    let L = v.d1;
    while (L % v.d2) L += v.d1;
    let whole = v.w1 - v.w2, top = v.n1 * (L / v.d1) - v.n2 * (L / v.d2);
    if (top < 0) { whole -= 1; top += L; }
    for (let k = top; k > 1; k--) if (top % k === 0 && L % k === 0) { top /= k; L /= k; }
    return top === 0 ? String(whole) : `${whole ? whole : ""}{${top}/${L}}`;
  },
  key: (v) => `${v.level}|${v.w1} ${v.n1}/${v.d1}|${v.w2} ${v.n2}/${v.d2}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    return { ask: `Work out ${v.w1}{${v.n1}/${v.d1}} − ${v.w2}{${v.n2}/${v.d2}}. Give your answer as a mixed number.`, answer: line(subtractMixed.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np2.02-written-subtract: NP2.02 Subtract numbers up to six digits using a formal written method (Year 7). Exam parts:
 * NOV 2017 1F Q2 (700 − 452), JUN 2019 1F Q3 (£260 and £180 made equal), MOCK SET 04 1F Q1 (the difference of two
 * numbers from a table).
 * Answer, two ways: the difference; and column subtraction digit by digit with exchanges.
 */
type WsValues = { level: number; a: number; b: number; ctx: number };
const CTX_WS = [
  ["A school has {a} students. {b} of the students are in Key Stage 3. How many students are not in Key Stage 3?", ""],
  ["A theatre has {a} seats. {b} tickets have been sold. How many seats are left?", ""],
  ["Lena has £{a}. She spends £{b} on a holiday. How much money does she have left?", "£"],
] as const;
export const writtenSubtract = examFamily<WsValues>({
  id: "np2.02-written-subtract",
  version: 1,
  objective: "NP2.02",
  title: "Written subtraction",
  starterForm: true,
  levels: [
    { level: 1, name: "Three digits", adds: "843 − 271: column subtraction with one exchange." },
    { level: 2, name: "Bigger numbers", adds: "Four or five digits, with more than one exchange." },
    { level: 3, name: "From a round number", adds: "700 − 452 or 5000 − 2368: exchange across zeros." },
  ],
  draw(r, level) {
    if (level === 1) { const a = r.int(300, 999); return { level, a, b: r.int(101, a - 50), ctx: 3 }; }
    if (level === 2) { const a = r.int(2000, 60000); return { level, a, b: r.int(1000, a - 300), ctx: r.int(0, 3) }; }
    const a = r.pick([500, 600, 700, 800, 900, 1000, 2000, 3000, 5000, 10000]);
    return { level, a, b: r.int(Math.floor(a / 5), a - 11), ctx: r.int(0, 3) };
  },
  problems(v) {
    const out: string[] = [];
    let exchanges = 0;
    const A = String(v.a).split("").reverse().map(Number), B = String(v.b).split("").reverse().map(Number);
    let borrow = 0;
    for (let i = 0; i < A.length; i++) { const d = A[i] - borrow - (B[i] ?? 0); borrow = d < 0 ? 1 : 0; exchanges += borrow; }
    if (v.level === 1 && exchanges !== 1) out.push("Exactly one exchange.");
    if (v.level === 2 && exchanges < 2) out.push("At least two exchanges.");
    if (v.b % 10 === 0) out.push("The number taken away does not end in 0.");
    if (v.ctx === 0 && (v.a > 2000 || v.a < 600)) out.push("A believable school (600 to 2000 students).");
    if (v.ctx === 0 && (v.b < 0.35 * v.a || v.b > 0.65 * v.a)) out.push("Key Stage 3 about 35% to 65% of the school.");
    if (v.ctx === 1 && (v.a > 3000 || v.a < 300)) out.push("A believable theatre (300 to 3000 seats).");
    if (v.ctx === 2 && v.a > 10000) out.push("A believable amount of money.");
    return out;
  },
  answer: (v) => `${CTX_WS[v.ctx]?.[1] ?? ""}${num(v.a - v.b)}`,
  check(v) {
    const A = String(v.a).split("").reverse().map(Number), B = String(v.b).split("").reverse().map(Number);
    const out: number[] = [];
    let borrow = 0;
    for (let i = 0; i < A.length; i++) { let d = A[i] - borrow - (B[i] ?? 0); borrow = 0; if (d < 0) { d += 10; borrow = 1; } out.unshift(d); }
    return `${CTX_WS[v.ctx]?.[1] ?? ""}${num(Number(out.join("")))}`;
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.ctx}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.ctx === 3 || v.level === 1) return { ask: `Work out ${num(v.a)} − ${num(v.b)}`, answer: line(writtenSubtract.answer(v)) };
    return { ask: CTX_WS[v.ctx][0].replace("{a}", num(v.a)).replace("{b}", num(v.b)), answer: line(writtenSubtract.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np5.10-mixing-ratio: NP5.10 Solve simple ratio problems involving mixing or concentrations (Year 7). Exam parts: JUN
 * 2018 1F Q20 (orange juice and lemonade 5 : 2), NOV 2020 1F Q17 (cordial and water 1 : 9), MOCK SET 06 2F Q15 (the
 * most drink from limited amounts).
 * Answer, two ways: one part worked out, then scaled; and parts counted one batch at a time.
 */
type MixRValues = { level: number; a: number; b: number; k: number; spare: number; lim: number; ctx: number };
// [first thing, second thing, what they make, unit]
const MIX_CTX: readonly [string, string, string, string][] = [
  ["orange juice", "lemonade", "fruit punch", "ml"],
  ["cement", "sand", "mortar", "kg"],
  ["blue paint", "white paint", "light blue paint", "ml"],
  ["cordial", "water", "squash", "ml"],
];
// Level 1: the first amount (a × k) given, the second asked. Level 2: the second amount given, the total asked.
// Level 3: k batches' worth of the limiting ingredient (lim 0 the first, 1 the second) and spare more of the other.
export const mixingRatio = examFamily<MixRValues>({
  id: "np5.10-mixing-ratio",
  version: 1,
  objective: "NP5.10",
  title: "Mixing in a ratio",
  levels: [
    { level: 1, name: "The other amount", adds: "Mixed in the ratio 5 : 2: how much of the second for 400 ml of the first?" },
    { level: 2, name: "The total", adds: "From the amount of one ingredient, the total amount of mixture made." },
    { level: 3, name: "The most you can make", adds: "Limited amounts of both: which runs out first, then the most mixture." },
  ],
  draw(r, level) {
    const ctx = r.int(0, MIX_CTX.length - 1);
    const [a, b] = ctx === 1 ? r.pick([[1, 3], [1, 4], [1, 5], [2, 7]]) : ctx === 3 ? r.pick([[1, 4], [1, 5], [1, 9], [2, 7]]) : r.pick([[2, 3], [3, 2], [5, 2], [3, 4], [4, 3], [2, 5]]);
    const k = ctx === 1 ? r.pick([2, 3, 4, 5, 6, 8, 10]) : r.pick([20, 25, 30, 40, 50, 60, 80, 100, 120, 150]);
    return { level, a, b, k, spare: level === 3 ? (ctx === 1 ? r.int(2, 9) : 10 * r.int(2, 9)) : 0, lim: level === 3 ? r.int(0, 1) : 0, ctx };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level === 3 && v.spare < (v.lim === 0 ? v.b : v.a)) out.push("Enough spare that the other ingredient is clearly not the limit.");
    return out;
  },
  answer(v) {
    const u = `${NB}${MIX_CTX[v.ctx][3]}`;
    if (v.level === 1) return `${num(v.b * v.k)}${u}`;
    return `${num((v.a + v.b) * v.k)}${u}`;
  },
  check(v) {
    // Batches of a + b, one at a time, until an ingredient runs out.
    const u = `${NB}${MIX_CTX[v.ctx][3]}`;
    let first = v.level === 2 ? Infinity : v.a * v.k + (v.lim === 1 ? v.spare : 0), second = v.level === 1 ? Infinity : v.b * v.k + (v.lim === 0 ? v.spare : 0);
    let made = 0, used2 = 0;
    for (let i = 0; i < 100000; i++) {
      if (first < v.a || second < v.b) break;
      first -= v.a; second -= v.b; made += v.a + v.b; used2 += v.b;
      if (v.level === 1 && made === (v.a + v.b) * v.k) break;
      if (v.level === 2 && used2 === v.b * v.k) break;
    }
    return v.level === 1 ? `${num(used2)}${u}` : `${num(made)}${u}`;
  },
  key: (v) => `${v.level}|${v.a}:${v.b}|${v.k}|${v.spare}|${v.lim}|${v.ctx}`,
  features: (v): Features => ({ ctx: String(v.ctx) }),
  show(v): Shown {
    const [p, q, make, unit] = MIX_CTX[v.ctx];
    const stem = `${make[0].toUpperCase()}${make.slice(1)} is made by mixing ${p} and ${q} in the ratio ${v.a} : ${v.b}.`;
    if (v.level === 1) return { ask: `${stem} How much ${q} is needed to mix with ${num(v.a * v.k)}${NB}${unit} of ${p}?`, answer: line(mixingRatio.answer(v)) };
    if (v.level === 2) return { ask: `${stem} Sam uses ${num(v.b * v.k)}${NB}${unit} of ${q}. How much ${make} does Sam make?`, answer: line(mixingRatio.answer(v)) };
    return { ask: `${stem} Sam has ${num(v.a * v.k + (v.lim === 1 ? v.spare : 0))}${NB}${unit} of ${p} and ${num(v.b * v.k + (v.lim === 0 ? v.spare : 0))}${NB}${unit} of ${q}. What is the greatest amount of ${make} Sam can make?`, answer: line(mixingRatio.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np16.11-surd-brackets: NP16.11 Expand binomials involving surds (Year 10). Exam parts: NOV 2021 1H Q19 ((1 − √7)(3 +
 * 2√7) with a grid), JUN 2023 1H Q18 ((√7 + 5)(√7 − 5)), MOCK SET 05 1H Q16 ((a + √8)² as c + d√2).
 * Answer, two ways: the four products collected; and the value of both brackets on a calculator compared with the
 * answer's value (the answer printed only if they agree).
 */
type SurdValues = { level: number; a: number; b: number; c: number; d: number; p: number };
// (a + b√p)(c + d√p) = (ac + bdp) + (ad + bc)√p. Level 1: b = d = 1. Level 2: a difference of two squares or a square.
const surdText = (k: number, m: number, p: number) => {
  const root = m === 0 ? "" : `${Math.abs(m) === 1 ? "" : Math.abs(m)}√${p}`;
  if (k === 0) return m === 0 ? "0" : `${m < 0 ? "−" : ""}${root}`;
  return m === 0 ? signed(k) : `${signed(k)} ${m < 0 ? "−" : "+"} ${root}`;
};
const bracket = (k: number, m: number, p: number) => `(${surdText(k, m, p)})`;
const expandSurd = (v: SurdValues): [number, number] => [v.a * v.c + v.b * v.d * v.p, v.a * v.d + v.b * v.c];
export const surdBrackets = examFamily<SurdValues>({
  id: "np16.11-surd-brackets",
  version: 1,
  objective: "NP16.11",
  title: "Expanding brackets with surds",
  levels: [
    { level: 1, name: "Two brackets", adds: "(3 + √5)(2 + √5): four products, √5 × √5 = 5, then collect." },
    { level: 2, name: "Special products", adds: "(√7 + 5)(√7 − 5) has no surd left; (3 + √2)² has a middle term twice." },
    { level: 3, name: "Numbers in front", adds: "(1 − √7)(3 + 2√7): b√p × d√p = bdp." },
  ],
  draw(r, level) {
    const p = r.pick([2, 3, 5, 6, 7, 10, 11]);
    if (level === 1) return { level, a: r.int(1, 7), b: 1, c: r.pick([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]), d: 1, p };
    if (level === 2) {
      const a = r.int(1, 8);
      return r.chance(0.5) ? { level, a, b: 1, c: -a, d: 1, p } : { level, a, b: 1, c: a, d: 1, p: r.pick([2, 3, 5, 7]) };
    }
    return { level, a: r.int(1, 6), b: r.pick([-3, -2, -1, 2, 3]), c: r.int(1, 6), d: r.pick([-2, 2, 3, 4]), p };
  },
  problems(v) {
    const out: string[] = [];
    const [k, m] = expandSurd(v);
    if (v.level !== 2 && (k === 0 || m === 0)) out.push("Both a number and a surd in the answer.");
    if (v.level === 3 && Math.abs(v.b) === 1 && Math.abs(v.d) === 1) out.push("A number in front of a surd.");
    return out;
  },
  answer: (v) => { const [k, m] = expandSurd(v); return surdText(k, m, v.p); },
  check(v) {
    // The brackets' value on a calculator against the answer's value.
    const lhs = (v.a + v.b * Math.sqrt(v.p)) * (v.c + v.d * Math.sqrt(v.p));
    const [k, m] = [v.a * v.c + v.b * v.d * v.p, v.b * v.c + v.a * v.d];
    return Math.abs(lhs - (k + m * Math.sqrt(v.p))) < 1e-9 ? surdText(k, m, v.p) : "mismatch";
  },
  key: (v) => `${v.level}|${v.a},${v.b},${v.c},${v.d}|${v.p}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const square = v.level === 2 && v.c === v.a;
    const diff = v.level === 2 && v.c === -v.a;
    const expr = diff ? `(√${v.p} + ${v.a})(√${v.p} − ${v.a})` : square ? `${bracket(v.a, v.b, v.p)}²` : `${bracket(v.a, v.b, v.p)}${bracket(v.c, v.d, v.p)}`;
    const form = expandSurd(v)[1] === 0 ? "Give your answer as an integer." : `Give your answer in the form *a* + *b*√${v.p} where *a* and *b* are integers.`;
    return { ask: `Expand and simplify ${expr}. ${form}`, answer: line(surdBrackets.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np13.05-percent-multiplier: NP13.05 Use calculators to increase and decrease an amount by a percentage using
 * multiplicative methods (Year 9). Exam parts: NOV 2019 2F Q20 (£180 increased by 22%: 180 × 1.22), MOCK SET 07 2F Q18
 * (150 decreased by 3%: 150 × 0.97), JUN 2022 3F Q21.
 * Answer, two ways: the amount times the multiplier; and the percentage of the amount found and added or taken away
 * (in pence).
 */
type MultValues = { level: number; P: number; r10: number; up: boolean; ctx: number };
// P in pounds (whole), r10 the percentage in tenths.
const MULT_CTX = [
  ["The price of a bike is £{P}. The price is increased by {r}%.", "Work out the new price of the bike."],
  ["Sam earns £{P} a week. Sam gets a pay rise of {r}%.", "Work out how much Sam earns a week after the rise."],
  ["A laptop costs £{P}. In a sale the price is reduced by {r}%.", "Work out the sale price of the laptop."],
  ["A car is worth £{P}. Its value goes down by {r}% in one year.", "Work out the value of the car after one year."],
] as const;
const pct = (r10: number) => (r10 % 10 ? (r10 / 10).toFixed(1) : String(r10 / 10));
export const percentMultiplier = examFamily<MultValues>({
  id: "np13.05-percent-multiplier",
  version: 1,
  objective: "NP13.05",
  title: "Percentage change with a multiplier",
  levels: [
    { level: 1, name: "The multiplier", adds: "Write down the multiplier for an increase of 22% (1.22) or a decrease of 3% (0.97)." },
    { level: 2, name: "Increase", adds: "Increase an amount by a percentage: amount × (1 + r/100)." },
    { level: 3, name: "Decrease", adds: "Decrease an amount by a percentage: amount × (1 − r/100), with a decimal percentage at times." },
  ],
  draw(r, level) {
    const up = level === 1 ? r.chance(0.5) : level === 2;
    const ctx = up ? r.int(0, 1) : r.int(2, 3);
    const r10 = level === 3 && ctx === 3 && r.chance(0.5) ? r.int(11, 299) : ctx === 1 ? 10 * r.int(2, 12) : 10 * r.int(1, level === 1 ? 60 : 40);
    const P = ctx === 0 ? 10 * r.int(15, 120) : ctx === 1 ? 10 * r.int(25, 90) : ctx === 2 ? 10 * r.int(25, 150) : 500 * r.int(6, 60);
    return { level, P, r10, up, ctx };
  },
  problems(v) {
    const out: string[] = [];
    if (!v.up && v.r10 >= 500) out.push("A decrease under 50%.");
    if (v.ctx === 1 && (v.r10 < 20 || v.r10 > 120)) out.push("A believable pay rise (2% to 12%).");
    if (v.ctx === 2 && (v.r10 % 10 || v.r10 < 50)) out.push("A believable sale: a whole percentage of at least 5%.");
    if (v.level === 1 && v.r10 % 10 === 0 && v.r10 % 100 === 0) out.push("Not a multiple of 10% (multiplier 1.3 is too easy).");
    if (v.level > 1 && (v.P * v.r10) % 10) out.push("Whole pence.");
    return out;
  },
  answer(v) {
    const m = 1000 + (v.up ? v.r10 : -v.r10);
    if (v.level === 1) return String(m / 1000).replace(/^0\./, "0.");
    return money(Math.round((v.P * m) / 10));
  },
  check(v) {
    if (v.level === 1) { const pctNum = v.r10 / 1000; return String(Math.round((v.up ? 1 + pctNum : 1 - pctNum) * 1000) / 1000); }
    // The percentage of the amount in pence, then added or taken away.
    const change = (v.P * 100 * v.r10) / 1000;
    return money(Math.round(v.P * 100 + (v.up ? change : -change)));
  },
  key: (v) => `${v.level}|${v.P}|${v.r10}|${v.up}|${v.ctx}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 1) return { ask: `Write down the decimal multiplier that ${v.up ? "increases" : "decreases"} an amount by ${pct(v.r10)}%.`, answer: line(percentMultiplier.answer(v)) };
    const [stem, ask] = MULT_CTX[v.ctx];
    return { ask: `${stem.replace("{P}", num(v.P)).replace("{r}", pct(v.r10))} ${ask}`, answer: line(percentMultiplier.answer(v)) };
  },
});

export const EXAM7_NUMBER = [subtractMixed, writtenSubtract, mixingRatio, surdBrackets, percentMultiplier] as const;
void ({} as Fraction);
