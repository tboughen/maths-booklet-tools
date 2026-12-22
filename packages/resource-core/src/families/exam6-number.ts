/**
 * Exam-first number families, batch 6 (20 Dec 2026; ./exam-helpers.ts): dividing and subtracting decimals,
 * estimating, the four fraction operations on proper fractions, HCF by listing, and simple interest. The exam parts
 * each family copies are named on it.
 */
import type { Features } from "../engine/family";
import { add, answerText, frac, mul, sub, type Fraction } from "../engine/fraction";
import { decimalOf, examFamily, line, longDivide, money, NAMES, NB, num, type Shown } from "./exam-helpers";

const gcdOf = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcdOf(b, a % b));

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np2.16-decimal-divide: NP2.16 Transform a calculation involving the division of decimals to an equivalent division
 * involving integers (Year 7). Exam parts: JUN 2018 1F Q12 (7.2 ÷ 0.3), NOV 2019 1F Q15b (4.68 ÷ 0.4), MOCK SET 02 1F
 * Q11.
 * Answer, two ways: from the quotient the question was built on; and both numbers multiplied by 10 or 100 until the
 * divisor is whole, then short division digit by digit.
 */
type DivValues = { level: number; d: number; dDp: number; q: number; qDp: number };
// divisor = d / 10^dDp, quotient = q / 10^qDp, dividend = divisor × quotient.
const dividendCount = (v: DivValues) => v.d * v.q; // in units of 10^-(dDp + qDp)
export const decimalDivide = examFamily<DivValues>({
  id: "np2.16-decimal-divide",
  version: 1,
  objective: "NP2.16",
  title: "Dividing by a decimal",
  starterForm: true,
  levels: [
    { level: 1, name: "A decimal ÷ a whole number", adds: "Short division with the point kept in place: 7.2 ÷ 3." },
    { level: 2, name: "÷ a tenth", adds: "Divide by 0.2 to 0.9: multiply both numbers by 10 first, so 4.8 ÷ 0.4 = 48 ÷ 4." },
    { level: 3, name: "÷ hundredths", adds: "Divide by a number with two decimal places (0.06, 0.15): multiply both by 100 first." },
  ],
  draw(r, level) {
    if (level === 1) return { level, d: r.int(2, 9), dDp: 0, q: r.int(11, 99), qDp: 1 };
    if (level === 2) return { level, d: r.int(2, 9), dDp: 1, q: r.int(3, 60), qDp: 0 };
    return { level, d: r.pick([2, 3, 4, 5, 6, 7, 8, 9, 12, 15, 25]), dDp: 2, q: r.int(4, 60), qDp: 0 };
  },
  problems(v) {
    const out: string[] = [];
    if (v.qDp === 1 && v.q % 10 === 0) out.push("A quotient with a decimal part.");
    if (v.qDp === 0 && v.q % 10 === 0) out.push("Not a multiple of 10.");
    if (dividendCount(v) % 10 === 0 && v.level === 1) out.push("The dividend keeps a decimal part.");
    return out;
  },
  answer: (v) => decimalOf(v.q, v.qDp),
  check(v) {
    // Scale both to whole numbers (the divisor's places), then divide digit by digit.
    const dividend = decimalOf(dividendCount(v), v.dDp + v.qDp);
    const [w, f = ""] = dividend.split(".");
    const shifted = w + f.padEnd(v.dDp, "0").slice(0, v.dDp), rest = f.slice(v.dDp);
    const n = Number(shifted + rest), places = rest.length;
    const { q, r } = longDivide(n, v.d);
    return r === 0 ? decimalOf(q, places) : "not exact";
  },
  key: (v) => `${v.level}|${v.d}|${v.q}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    return { ask: `Work out ${decimalOf(dividendCount(v), v.dDp + v.qDp)} ÷ ${decimalOf(v.d, v.dDp)}`, answer: line(decimalDivide.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np2.04-subtract-decimals: NP2.04 Subtract decimals with the same, and different, number of decimal places (Year 7).
 * Exam parts: JUN 2017 1F Q4 (8.4 − 3.67), NOV 2018 1F Q2b, MOCK SET 05 1F Q3 (change from £20).
 * Answer, two ways: in hundredths; and column subtraction, digit by digit with exchanges.
 */
type SubValues = { level: number; a: number; b: number; ctx: number };
// a and b in hundredths; level 1 both 2 dp, level 2 a 1 dp, level 3 a whole number of pounds (change).
function columnSubtract(a: string, b: string): string {
  const [aw, af = ""] = a.split("."), [bw, bf = ""] = b.split(".");
  const dp = Math.max(af.length, bf.length);
  const A = (aw + af.padEnd(dp, "0")).split("").map(Number), B = (bw + bf.padEnd(dp, "0")).padStart(aw.length + dp, "0").split("").map(Number);
  const out: number[] = [];
  let borrow = 0;
  for (let i = A.length - 1; i >= 0; i--) { let d = A[i] - borrow - B[i]; borrow = 0; if (d < 0) { d += 10; borrow = 1; } out.unshift(d); }
  const digits = out.join("").replace(/^0+(?=\d)/, "");
  const whole = digits.slice(0, digits.length - dp) || "0", frac = digits.slice(digits.length - dp).replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole;
}
export const subtractDecimals = examFamily<SubValues>({
  id: "np2.04-subtract-decimals",
  version: 1,
  objective: "NP2.04",
  title: "Subtracting decimals",
  starterForm: true,
  levels: [
    { level: 1, name: "Same decimal places", adds: "Line up the points and subtract: 8.45 − 3.72." },
    { level: 2, name: "Different decimal places", adds: "Fill the gap with a zero first: 12.5 − 3.68 = 12.50 − 3.68." },
    { level: 3, name: "Change from a whole amount", adds: "Change from £10, £20 or £50: 20.00 − 7.36." },
  ],
  draw(r, level) {
    if (level === 1) { const a = r.int(300, 2000); return { level, a, b: r.int(100, a - 50), ctx: 0 }; }
    if (level === 2) { const a = 10 * r.int(30, 250); return { level, a, b: r.int(100, a - 50), ctx: 0 }; }
    const a = r.pick([1000, 2000, 5000]);
    return { level, a, b: r.int(150, a - 100), ctx: r.int(0, 2) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.b % 10 === 0) out.push("The number taken away has two decimal places.");
    if (v.level === 1 && v.a % 10 === 0) out.push("Both with two decimal places.");
    // At least one exchange, so it is not digit-by-digit with no borrowing.
    if (v.a % 10 >= v.b % 10 && Math.floor(v.a / 10) % 10 >= Math.floor(v.b / 10) % 10) out.push("Needs an exchange.");
    return out;
  },
  answer: (v) => (v.level === 3 ? money(v.a - v.b) : decimalOf(v.a - v.b)),
  check(v) {
    const r = columnSubtract(decimalOf(v.a), decimalOf(v.b));
    if (v.level !== 3) return r;
    const [w, f = ""] = r.split(".");
    return `£${w}.${f.padEnd(2, "0")}`;
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.ctx}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 3) {
      const who = NAMES[(v.a + v.b) % NAMES.length], thing = ["a book", "a T-shirt", "some food"][v.ctx];
      return { ask: `${who} buys ${thing} costing ${money(v.b)}. ${who} pays with a £${v.a / 100} note. How much change should ${who} get?`, answer: line(subtractDecimals.answer(v)) };
    }
    const a = v.level === 2 ? decimalOf(v.a / 10, 1) : decimalOf(v.a);
    return { ask: `Work out ${a} − ${decimalOf(v.b)}`, answer: line(subtractDecimals.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np10.07-estimate: NP10.07 Use rounding to significant figures to estimate (Year 8). Exam parts: JUN 2017 1F Q15
 * (an estimate for 48.7 × 3.12), NOV 2018 1H Q2 (an estimate for (6.1 × 49.8) ÷ 0.198), MOCK SET 04 1F Q14.
 * Answer, two ways: from the one-figure numbers the question was built round; and each printed number rounded to
 * 1 significant figure by its digits, then worked out.
 */
type EstValues = { level: number; A: number; B: number; C: number; a: string; b: string; c: string };
/** One significant figure by the digits: the first non-zero digit, rounded up when the next digit is 5 or more. */
function oneSf(s: string): number {
  const digits = s.replace(".", "");
  const lead = digits.search(/[1-9]/);
  const point = s.includes(".") ? s.indexOf(".") : s.length;
  const power = point - lead - 1; // place value of the first figure (digit i sits at 10^(point − i − 1))
  let first = Number(digits[lead]);
  if (Number(digits[lead + 1] ?? "0") >= 5) first += 1;
  return first * 10 ** power;
}
const plain = (x: number) => (Math.abs(x) >= 1 ? String(x) : x.toFixed(Math.max(0, -Math.floor(Math.log10(x)))));
/** A printed number near R (1 s.f.): R × (1 + e), e small enough to round back to R, with 3 figures. */
function near(r: { int(a: number, b: number): number; chance(p: number): boolean }, R: number): string {
  const p = Math.floor(Math.log10(R)), unit = 10 ** p;
  const off = r.int(1, 3) * (r.chance(0.5) ? 1 : -1) * unit / 10 + r.int(1, 9) * (unit / 100) * (r.chance(0.5) ? 1 : -1);
  const x = R + off;
  const dp = Math.max(0, 2 - p);
  return x.toFixed(dp);
}
// C below 1 is worked in tenths so the estimate stays exact.
const product = (v: EstValues) => (v.level === 1 ? v.A * v.B : v.C < 1 ? (v.A * v.B * 10) / Math.round(v.C * 10) : (v.A * v.B) / v.C);
export const estimate = examFamily<EstValues>({
  id: "np10.07-estimate",
  version: 1,
  objective: "NP10.07",
  title: "Estimating by rounding to 1 significant figure",
  levels: [
    { level: 1, name: "A product", adds: "Round each number to 1 significant figure, then multiply: 48.7 × 3.12 ≈ 50 × 3." },
    { level: 2, name: "A product ÷ a number", adds: "Round all three numbers to 1 significant figure: (6.1 × 49.8) ÷ 2.98 ≈ 6 × 50 ÷ 3." },
    { level: 3, name: "÷ a decimal under 1", adds: "Dividing by a rounded number such as 0.2 makes the answer bigger: 6 × 50 ÷ 0.2 = 1500." },
  ],
  draw(r, level) {
    const pick1 = () => r.pick([2, 3, 4, 5, 6, 7, 8, 9]) * r.pick([1, 10, 100]);
    const A = pick1(), B = pick1();
    const C = level === 1 ? 1 : level === 2 ? r.pick([2, 3, 4, 5, 6, 8]) * r.pick([1, 10]) : r.pick([0.2, 0.3, 0.4, 0.5]);
    const v = { level, A, B, C, a: near(r, A), b: near(r, B), c: level === 1 ? "" : near(r, C) };
    return v;
  },
  problems(v) {
    const out: string[] = [];
    if (oneSf(v.a) !== v.A || oneSf(v.b) !== v.B || (v.level > 1 && Math.abs(oneSf(v.c) - v.C) > 1e-9)) out.push("Each number rounds to its intended 1 s.f. value.");
    if (!Number.isInteger(product(v)) || product(v) > 100000) out.push("A whole-number estimate under 100 000.");
    if ([v.a, v.b, v.c].some((s) => /\.\d*0$/.test(s))) out.push("No trailing zero after the point.");
    if (v.A === v.B) out.push("Two different numbers.");
    return out;
  },
  answer: (v) => num(product(v)),
  check(v) {
    const a = oneSf(v.a), b = oneSf(v.b);
    if (v.level === 1) return num(Math.round(a * b));
    const c = oneSf(v.c);
    return num(Math.round((a * b) / c));
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.c}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const expr = v.level === 1 ? `${v.a}${NB}×${NB}${v.b}` : `{${v.a} × ${v.b}/${v.c}}`;
    const lead = v.level === 1 ? `${plain(v.A)} × ${plain(v.B)}` : `{${plain(v.A)} × ${plain(v.B)}/${plain(v.C)}}`;
    return { ask: `Work out an estimate for the value of ${expr}`, full: [line(lead, "", "Rounded:")], answer: line(estimate.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * Fractions with proper fractions: NP9.02 multiply, NP9.04 add, NP9.06 subtract (Year 7). Exam parts: JUN 2017 1F Q8
 * ({2/3} × {4/5}), NOV 2018 1F Q12 ({3/4} + {1/6}), MOCK SET 03 1F Q10 ({5/6} − {2/5}). Answers in their simplest
 * form; level 3 of adding writes an improper total as a mixed number.
 * Answer, two ways: with fraction arithmetic; and the lowest common denominator found by listing multiples (adding and
 * subtracting), or cross-cancelling before multiplying.
 */
type FracValues = { level: number; a: [number, number]; b: [number, number] };
const fr = (p: [number, number]) => `{${p[0]}/${p[1]}}`;
const mixed = (f: Fraction) => (f.d === 1 || f.n < f.d ? answerText(f) : `${Math.floor(f.n / f.d)}{${f.n % f.d}/${f.d}}`);
function fractionFamily(op: "×" | "+" | "−") {
  const id = op === "×" ? "np9.02-multiply-fractions" : op === "+" ? "np9.04-add-fractions" : "np9.06-subtract-fractions";
  const objective = op === "×" ? "NP9.02" : op === "+" ? "NP9.04" : "NP9.06";
  const levels = op === "×"
    ? [
        { level: 1, name: "Multiply across", adds: "Numerator × numerator, denominator × denominator: {2/3} × {4/5} = {8/15}." },
        { level: 2, name: "Then simplify", adds: "The product cancels: {3/4} × {2/9} = {6/36} = {1/6}." },
        { level: 3, name: "A fraction of a fraction", adds: "\"{2/3} of {9/10}\" means {2/3} × {9/10}; simplest form." },
      ]
    : [
        { level: 1, name: "One denominator a multiple of the other", adds: `Change one fraction: {1/3} ${op} {1/6} = {2/6} ${op} {1/6}.` },
        { level: 2, name: "Different denominators", adds: `Use a common denominator: {2/3} ${op} {1/4} = {8/12} ${op} {3/12}; simplest form.` },
        op === "+"
          ? { level: 3, name: "More than 1", adds: "The total is more than 1: write it as a mixed number, {3/4} + {2/3} = 1{5/12}." }
          : { level: 3, name: "From an improper fraction", adds: "Take a proper fraction from an improper one: {7/4} − {2/3} = {13/12}; simplest form." },
      ];
  const value = (v: FracValues) => { const A = frac(v.a[0], v.a[1]), B = frac(v.b[0], v.b[1]); return op === "×" ? mul(A, B) : op === "+" ? add(A, B) : sub(A, B); };
  const fam = examFamily<FracValues>({
    id,
    version: 1,
    objective,
    title: op === "×" ? "Multiplying fractions" : op === "+" ? "Adding fractions" : "Subtracting fractions",
    starterForm: true,
    levels,
    draw(r, level) {
      const proper = (dMax: number): [number, number] => { const d = r.int(2, dMax); return [r.int(1, d - 1), d]; };
      if (op !== "×" && level === 1) { const d = r.int(2, 6), k = r.int(2, 4); return { level, a: [r.int(1, d - 1), d], b: [r.int(1, d * k - 1), d * k] }; }
      if (op === "−" && level === 3) { const d = r.int(2, 6); return { level, a: [r.int(d + 1, 2 * d - 1), d], b: proper(9) }; }
      return { level, a: proper(op === "×" ? 9 : 8), b: proper(op === "×" ? 10 : 9) };
    },
    problems(v, level) {
      const out: string[] = [];
      const A = frac(v.a[0], v.a[1]), B = frac(v.b[0], v.b[1]), val = value(v);
      if (A.d !== v.a[1] || B.d !== v.b[1]) out.push("Each fraction is given in its simplest form.");
      if (v.a[0] === v.b[0] && v.a[1] === v.b[1]) out.push("Two different fractions.");
      if (op === "×") {
        const raw = v.a[1] * v.b[1];
        if (level === 1 && val.d !== raw) out.push("Level 1 needs no simplifying.");
        if (level >= 2 && val.d === raw) out.push("The product simplifies.");
        if (val.n === val.d) out.push("Not 1.");
      } else {
        const lcm = (v.a[1] * v.b[1]) / gcdOf(v.a[1], v.b[1]);
        if (level === 1 && lcm !== Math.max(v.a[1], v.b[1])) out.push("One denominator is a multiple of the other.");
        if (level >= 2 && lcm === Math.max(v.a[1], v.b[1])) out.push("Neither denominator divides the other.");
        if (val.n <= 0) out.push("A positive answer.");
        if (op === "+" && level < 3 && val.n >= val.d) out.push("A total less than 1.");
        if (op === "+" && level === 3 && (val.n <= val.d)) out.push("A total more than 1.");
        if (val.d === 1) out.push("Not a whole number.");
        if (lcm > 40) out.push("A common denominator up to 40.");
      }
      return out;
    },
    answer: (v) => (op === "+" && v.level === 3 ? mixed(value(v)) : answerText(value(v))),
    check(v) {
      if (op === "×") {
        // Cross-cancel first, then multiply.
        let [n1, d1] = v.a, [n2, d2] = v.b;
        let g = gcdOf(n1, d2); n1 /= g; d2 /= g;
        g = gcdOf(n2, d1); n2 /= g; d1 /= g;
        g = gcdOf(n1, d1); n1 /= g; d1 /= g;
        g = gcdOf(n2, d2); n2 /= g; d2 /= g;
        const n = n1 * n2, d = d1 * d2;
        return d === 1 ? String(n) : `{${n}/${d}}`;
      }
      // The lowest common denominator by listing multiples of the larger denominator.
      let L = Math.max(v.a[1], v.b[1]);
      while (L % v.a[1] !== 0 || L % v.b[1] !== 0) L += Math.max(v.a[1], v.b[1]);
      const n = (v.a[0] * L) / v.a[1] + (op === "+" ? 1 : -1) * ((v.b[0] * L) / v.b[1]);
      let g = 1; for (let k = 2; k <= Math.min(Math.abs(n), L); k++) if (n % k === 0 && L % k === 0) g = k;
      const N = n / g, D = L / g;
      if (D === 1) return String(N);
      if (op === "+" && v.level === 3 && N > D) return `${Math.floor(N / D)}{${N % D}/${D}}`;
      return `{${N}/${D}}`;
    },
    key: (v) => `${v.level}|${v.a.join("/")}|${v.b.join("/")}`,
    features: (v): Features => ({ level: v.level }),
    show(v): Shown {
      if (op === "×" && v.level === 3) return { ask: `Work out {${v.a[0]}/${v.a[1]}} of ${fr(v.b)}. Give your answer in its simplest form.`, answer: line(fam.answer(v)) };
      const tail = op === "+" && v.level === 3 ? " Give your answer as a mixed number." : " Give your answer in its simplest form.";
      return { ask: `Work out ${fr(v.a)} ${op} ${fr(v.b)}.${tail}`, answer: line(fam.answer(v)) };
    },
  });
  return fam;
}
export const multiplyFractions = fractionFamily("×");
export const addFractions = fractionFamily("+");
export const subtractFractions = fractionFamily("−");

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np1.08-hcf: NP1.08 Find the highest common factor of numbers in simple cases, including co-prime examples (Year 7).
 * Exam parts: JUN 2019 1F Q5 (the HCF of 24 and 36), NOV 2017 1F Q6, MOCK SET 06 1F Q9 (the HCF of 18, 30 and 42).
 * Answer, two ways: listing the factors of each number and taking the biggest shared one; and Euclid's algorithm.
 */
type HcfValues = { level: number; nums: number[] };
const factors = (n: number) => Array.from({ length: n }, (_, i) => i + 1).filter((k) => n % k === 0);
export const hcfSimple = examFamily<HcfValues>({
  id: "np1.08-hcf",
  version: 1,
  objective: "NP1.08",
  title: "Highest common factor",
  starterForm: true,
  levels: [
    { level: 1, name: "Two numbers up to 50", adds: "List the factors of each number; the HCF is the biggest one in both lists." },
    { level: 2, name: "Two numbers up to 120", adds: "The same with bigger numbers, such as 72 and 84." },
    { level: 3, name: "Three numbers", adds: "The biggest factor shared by all three numbers, such as 18, 30 and 42." },
  ],
  draw(r, level) {
    const top = level === 1 ? 50 : 120;
    // Now and then (levels 1 and 2) two co-prime numbers, whose HCF is 1 (NP1.08 includes co-prime examples).
    if (level < 3 && r.chance(0.15)) {
      const [p, q] = [r.int(4, top), r.int(4, top)];
      return gcdOf(p, q) === 1 && p !== q ? { level, nums: [p, q].sort((a, b) => a - b) } : null;
    }
    const h = level === 1 ? r.int(2, 12) : r.int(3, 24);
    const k = Math.floor(top / h);
    if (k < 3) return null;
    const ms = r.shuffle(Array.from({ length: k - 1 }, (_, i) => i + 2)).slice(0, level === 3 ? 3 : 2);
    return { level, nums: ms.map((m) => m * h).sort((a, b) => a - b) };
  },
  problems(v) {
    const out: string[] = [];
    const h = v.nums.reduce(gcdOf);
    if (h === 1 && v.level === 3) out.push("Three numbers with a common factor.");
    if (v.nums.includes(h)) out.push("The HCF is not one of the numbers.");
    if (new Set(v.nums).size < v.nums.length) out.push("Different numbers.");
    return out;
  },
  answer(v) {
    const lists = v.nums.map(factors);
    return String(Math.max(...lists[0].filter((f) => lists.every((l) => l.includes(f)))));
  },
  check: (v) => String(v.nums.reduce(gcdOf)),
  key: (v) => `${v.level}|${v.nums.join(",")}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const list = v.nums.length === 2 ? `${v.nums[0]} and ${v.nums[1]}` : `${v.nums[0]}, ${v.nums[1]} and ${v.nums[2]}`;
    return { ask: `Find the highest common factor (HCF) of ${list}.`, answer: line(hcfSimple.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np13.04-simple-interest: NP13.04 Understand and calculate simple interest (Year 9). Exam parts: JUN 2018 1F Q20 (£3000
 * at 2% simple interest for 4 years: the interest), NOV 2019 2F Q18 (the total in the account), MOCK SET 03 2F Q17.
 * Answer, two ways: P × r% × n; and the interest for one year added year by year.
 */
type SiValues = { level: number; P: number; r2: number; n: number; ctx: number };
// r2: the rate in half-percents (5 = 2.5%).
const rateText = (r2: number) => (r2 % 2 === 0 ? `${r2 / 2}%` : `${(r2 / 2).toFixed(1)}%`);
export const simpleInterest = examFamily<SiValues>({
  id: "np13.04-simple-interest",
  version: 1,
  objective: "NP13.04",
  title: "Simple interest",
  levels: [
    { level: 1, name: "One year", adds: "The interest for one year: r% of the amount invested." },
    { level: 2, name: "Several years", adds: "Simple interest is the same each year: one year's interest × the number of years." },
    { level: 3, name: "The total", adds: "The amount in the account at the end: the money invested + all the interest." },
  ],
  draw(r, level) {
    return { level, P: 100 * r.int(4, 80), r2: r.int(2, 12), n: level === 1 ? 1 : r.int(2, 7), ctx: r.int(0, 1) };
  },
  problems(v) {
    const out: string[] = [];
    if ((v.P * 100 * v.r2) % 200 !== 0) out.push("Whole pence.");
    if (v.r2 === 2 || v.r2 === 20) out.push("Not 1% or 10% (too quick).");
    return out;
  },
  answer(v) {
    const yearPence = (v.P * 100 * v.r2) / 200, interest = yearPence * v.n;
    return money(v.level === 3 ? v.P * 100 + interest : interest);
  },
  check(v) {
    // Year by year: add one year's interest n times.
    const onePercent = v.P; // in pence: 1% of £P is P pence
    const year = (onePercent * v.r2) / 2;
    let total = v.level === 3 ? v.P * 100 : 0;
    for (let i = 0; i < v.n; i++) total += year;
    return money(total);
  },
  key: (v) => `${v.level}|${v.P}|${v.r2}|${v.n}|${v.ctx}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const who = NAMES[(v.P / 100 + v.n) % NAMES.length], where = v.ctx === 0 ? "a savings account" : "a bank account";
    const years = v.n === 1 ? "1 year" : `${v.n} years`;
    const ask = v.level === 1
      ? `${who} invests £${num(v.P)} in ${where}. The account pays ${rateText(v.r2)} per year simple interest. Work out the interest ${who} gets after 1 year.`
      : v.level === 2
        ? `${who} invests £${num(v.P)} in ${where} for ${years}. The account pays ${rateText(v.r2)} per year simple interest. Work out the total interest ${who} gets.`
        : `${who} invests £${num(v.P)} in ${where} for ${years}. The account pays ${rateText(v.r2)} per year simple interest. Work out the total amount in the account at the end of ${years}.`;
    return { ask, full: v.level === 1 ? [] : [line(money((v.P * 100 * v.r2) / 200), "", "Interest for 1 year:")], answer: line(simpleInterest.answer(v)) };
  },
});

export const EXAM6_NUMBER = [decimalDivide, subtractDecimals, estimate, multiplyFractions, addFractions, subtractFractions, hcfSimple, simpleInterest] as const;
void NB;
