/**
 * Exam-first number families, batch 3 (20 Dec 2026; ./exam-helpers.ts). The next scheme objectives that the most
 * Edexcel exam parts practise and that had no family. The exam parts each family copies are named on it.
 */
import type { Features } from "../engine/family";
import { add, div, frac, mul, type Fraction } from "../engine/fraction";
import { examFamily, NB, line, num, type Shown } from "./exam-helpers";
import { dec, price } from "./np17-review-helpers";

// A listed answer: a comma and a wide gap after each item (rule N47).
const join = (xs: readonly (number | string)[]) => xs.join(",   ");

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np5.12-unit-pricing: NP5.12 Solve problems involving unit pricing (Year 7). Exam parts: JUN 2018 1F Q12 (the cost of
 * one from a pack), NOV 2019 2F Q15 (which pack is the better value), JUN 2022 3F Q11 (jars of different sizes, per
 * 100 g).
 * Answer, two ways: the price of one (or of 100 g) in pence for each; and cross-multiplying the two offers (price A ×
 * size B against price B × size A), never dividing.
 */
type UnitValues = { level: number; ctx: number; nA: number; pA: number; nB: number; pB: number };
// [item (singular), items (plural), pack sizes allowed, pence for one: lowest, highest]
const UNIT_CTX: readonly [string, string, readonly number[], number, number][] = [
  ["bread roll", "bread rolls", [4, 6, 8, 10, 12], 20, 60],
  ["pencil", "pencils", [5, 6, 10, 12, 20], 15, 45],
  ["can of cola", "cans of cola", [4, 6, 8, 12, 24], 35, 90],
  ["egg", "eggs", [6, 10, 12, 15, 18], 18, 40],
  ["battery", "batteries", [4, 6, 8, 12, 16], 40, 120],
];
// [product, sizes in grams, pence per 100 g: lowest, highest]
const JAR_CTX: readonly [string, readonly number[], number, number][] = [
  ["jar of coffee", [100, 200, 250, 300, 400], 180, 450],
  ["box of cereal", [300, 400, 500, 750, 1000], 40, 90],
  ["jar of jam", [200, 300, 340, 400, 450], 50, 120],
  ["bag of rice", [500, 1000, 2000, 2500], 15, 45],
];
const per = (v: UnitValues, a: boolean) => (a ? v.pA / v.nA : v.pB / v.nB) * (v.level === 3 ? 100 : 1);
export const unitPricing = examFamily<UnitValues>({
  id: "np5.12-unit-pricing",
  version: 1,
  objective: "NP5.12",
  title: "Unit pricing and best buys",
  starterForm: true,
  levels: [
    { level: 1, name: "The cost of one", adds: "A pack costs an amount: work out the cost of one item." },
    { level: 2, name: "The better value", adds: "Two packs of different sizes: which is the better value? Show the cost of one in each." },
    { level: 3, name: "Per 100 g", adds: "Two sizes of jar or box: compare the cost of 100 g in each." },
  ],
  draw(r, level) {
    if (level === 3) {
      const ctx = r.int(0, JAR_CTX.length - 1), [, sizes, lo, hi] = JAR_CTX[ctx];
      const [nA, nB] = r.shuffle([...sizes]).slice(0, 2).sort((a, b) => a - b);
      // The two sizes cost within about a quarter of each other per 100 g, as shops price them.
      const uA = r.int(lo, hi), uB = uA + r.int(-Math.ceil(uA / 4), Math.ceil(uA / 4));
      return { level, ctx, nA, pA: (uA * nA) / 100, nB, pB: (uB * nB) / 100 };
    }
    const ctx = r.int(0, UNIT_CTX.length - 1), [, , sizes, lo, hi] = UNIT_CTX[ctx];
    const [nA, nB] = r.shuffle([...sizes]).slice(0, 2).sort((a, b) => a - b);
    const uA = r.int(lo, hi), uB = uA + r.int(-Math.ceil(uA / 4), Math.ceil(uA / 4));
    return { level, ctx, nA, pA: uA * nA, nB, pB: uB * nB };
  },
  problems(v, level) {
    const out: string[] = [];
    if (!Number.isInteger(v.pA) || !Number.isInteger(v.pB)) out.push("Prices are whole pence.");
    if (!Number.isInteger(per(v, true)) || !Number.isInteger(per(v, false))) out.push("Unit prices are whole pence.");
    if (level > 1) {
      if (Math.abs(per(v, true) - per(v, false)) < 2) out.push("A clear difference of at least 2p.");
      // The bigger pack is usually cheaper per item, but not always: both happen.
      if (v.pB <= v.pA) out.push("The bigger pack costs more in total.");
    }
    return out;
  },
  answer(v) {
    if (v.level === 1) return price(per(v, true));
    const aBetter = per(v, true) < per(v, false);
    const unit = v.level === 3 ? " per 100 g" : " each";
    const name = (a: boolean) => (v.level === 3 ? `the ${num(a ? v.nA : v.nB)}${NB}g ${JAR_CTX[v.ctx][0].split(" ")[0]}` : `the pack of ${a ? v.nA : v.nB}`);
    return `${name(aBetter)}: ${price(per(v, aBetter))}${unit}, not ${price(per(v, !aBetter))}`;
  },
  check(v) {
    if (v.level === 1) {
      // Share the pence out one at a time.
      let each = 0;
      while ((each + 1) * v.nA <= v.pA) each++;
      return price(each);
    }
    // Cross-multiply: A is better when pA × nB < pB × nA.
    const aBetter = v.pA * v.nB < v.pB * v.nA;
    const scale = v.level === 3 ? 100 : 1;
    const unitOf = (p: number, n: number) => Number(div(mul(frac(p), frac(scale)), frac(n)).n);
    const unit = v.level === 3 ? " per 100 g" : " each";
    const name = (a: boolean) => (v.level === 3 ? `the ${num(a ? v.nA : v.nB)}${NB}g ${JAR_CTX[v.ctx][0].split(" ")[0]}` : `the pack of ${a ? v.nA : v.nB}`);
    return `${name(aBetter)}: ${price(aBetter ? unitOf(v.pA, v.nA) : unitOf(v.pB, v.nB))}${unit}, not ${price(aBetter ? unitOf(v.pB, v.nB) : unitOf(v.pA, v.nA))}`;
  },
  key: (v) => `${v.level}|${v.ctx}|${v.nA}|${v.pA}|${v.level > 1 ? `${v.nB}|${v.pB}` : ""}`,
  features: (v): Features => ({ bigger: v.level === 1 ? "none" : per(v, false) < per(v, true) ? "cheaper" : "dearer" }),
  show(v): Shown {
    if (v.level === 1) {
      const [, items] = UNIT_CTX[v.ctx];
      return { ask: `A pack of ${v.nA} ${items} costs ${price(v.pA)}. Work out the cost of one ${UNIT_CTX[v.ctx][0]}.`, answer: line(unitPricing.answer(v)) };
    }
    if (v.level === 2) {
      const [, items] = UNIT_CTX[v.ctx];
      return {
        ask: `A pack of ${v.nA} ${items} costs ${price(v.pA)}. A pack of ${v.nB} ${items} costs ${price(v.pB)}. Which pack is the better value? You must show your working.`,
        full: [line(price(per(v, true)), "", `${v.nA} pack, one:`), line(price(per(v, false)), "", `${v.nB} pack, one:`)],
        answer: line(unitPricing.answer(v)),
      };
    }
    const [thing] = JAR_CTX[v.ctx], kind = thing.split(" ")[0];
    return {
      ask: `A ${num(v.nA)}${NB}g ${thing} costs ${price(v.pA)}. A ${num(v.nB)}${NB}g ${thing} costs ${price(v.pB)}. Which ${kind} is the better value? You must show your working.`,
      full: [line(price(per(v, true)), "", `${num(v.nA)}${NB}g, per 100${NB}g:`), line(price(per(v, false)), "", `${num(v.nB)}${NB}g, per 100${NB}g:`)],
      answer: line(unitPricing.answer(v)),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np8.09-calculator-order: NP8.09 Use the order of operations including roots (check using a calculator) (Year 7).
 * Exam parts: JUN 2017 2F Q3 (√ and a square), NOV 2018 2F Q4 (a fraction with a sum on top), JUN 2019 3F Q6 (write
 * down all the figures, then round).
 * Every root is of a perfect square of tenths (√12.25 = 3.5), so the exact value is a fraction.
 * Answer, two ways: ordinary decimal arithmetic in the order of operations; and exact fractions built term by term.
 */
type CalcValues = { level: number; a: number; b: number; c: number; d: number };
// a, c in tenths; b = the root's value in tenths (the printed number is b²/100); d a whole number.
const tenths = (n: number) => dec(frac(n, 10));
const rootText = (b: number) => `√${dec(frac(b * b, 100))}`;
export const calculatorOrder = examFamily<CalcValues>({
  id: "np8.09-calculator-order",
  version: 1,
  objective: "NP8.09",
  title: "Order of operations on a calculator",
  starterForm: true,
  levels: [
    { level: 1, name: "A root and a square", adds: "Work out a sum such as √12.25 + 1.4^2, with an exact answer." },
    { level: 2, name: "A fraction line", adds: "Work out a fraction with a sum on top, such as {6.3 + 2.1/1.4}: the line works like brackets." },
    { level: 3, name: "Round the answer", adds: "Work out a fraction with a root and a square, and give the answer correct to 2 decimal places." },
  ],
  draw(r, level) {
    return { level, a: r.int(11, 99), b: r.int(11, 60), c: r.int(11, 49), d: r.int(2, 9) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.b % 10 === 0 || v.a % 10 === 0 || v.c % 10 === 0) out.push("Every number has a decimal part.");
    if (level === 2) {
      const q = div(add(frac(v.a, 10), frac(v.b * v.b, 100)), frac(v.c, 10));
      if (q.d !== 1 && q.d !== 2 && q.d !== 4 && q.d !== 5 && q.d !== 10) out.push("The answer is a short exact decimal.");
    }
    if (level === 3) {
      const x = calcValue(v);
      const third = Math.abs(((x * 100) % 1) - 0.5);
      if (third < 0.02) out.push("The answer is not close to a rounding boundary.");
      if (Number.isInteger(Math.round(x * 1e6) / 1e4)) out.push("Level 3 needs rounding.");
    }
    return out;
  },
  answer(v) {
    const x = calcValue(v);
    return v.level === 3 ? x.toFixed(2) : num(Math.round(x * 1e6) / 1e6);
  },
  check(v) {
    const root = frac(v.b, 10);
    let x: Fraction;
    if (v.level === 1) x = add(root, mul(frac(v.c, 10), frac(v.c, 10)));
    else if (v.level === 2) x = div(add(frac(v.a, 10), frac(v.b * v.b, 100)), frac(v.c, 10));
    else x = div(mul(root, frac(v.a, 10)), mul(frac(v.c, 10), frac(v.c, 10)));
    if (v.level < 3) return dec(x);
    // Round the exact fraction to hundredths: floor(100x + 1/2).
    const hundredths = Math.floor((200 * x.n + x.d) / (2 * x.d));
    return (hundredths / 100).toFixed(2);
  },
  key: (v) => (v.level === 1 ? `1|${v.b}|${v.c}` : `${v.level}|${v.a}|${v.b}|${v.c}`),
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const e = v.level === 1 ? `${rootText(v.b)} + ${tenths(v.c)}^2` : v.level === 2 ? `{${tenths(v.a)} + ${dec(frac(v.b * v.b, 100))}/${tenths(v.c)}}` : `{${rootText(v.b)} × ${tenths(v.a)}/${tenths(v.c)}^2}`;
    return v.level === 3
      ? { ask: `Use your calculator to work out ${e} Give your answer correct to 2 decimal places.`, part: e, answer: line(calculatorOrder.answer(v)) }
      : { ask: `Use your calculator to work out ${e}`, part: e, answer: line(calculatorOrder.answer(v)) };
  },
});
function calcValue(v: CalcValues): number {
  const root = Math.sqrt((v.b * v.b) / 100), a = v.a / 10, c = v.c / 10;
  if (v.level === 1) return root + c * c;
  if (v.level === 2) return (a + (v.b * v.b) / 100) / c;
  return (root * a) / (c * c);
}

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np1.06-primes: NP1.06 Find prime numbers and test numbers to see if they are prime (Year 7). Exam parts: JUN 2017 1F
 * Q2 (the prime numbers between two numbers), NOV 2018 1F Q1 (the prime numbers in a list), JUN 2019 1F Q8 (is it
 * prime? give a reason).
 * Answer, two ways: trial division by every number up to the square root; and a sieve of Eratosthenes to 200.
 */
type PrimeTestValues = { level: number; lo: number; list: number[] };
const isPrime = (n: number) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };
const SIEVE = (() => { const s = Array.from({ length: 201 }, (_, i) => i >= 2); for (let p = 2; p * p <= 200; p++) if (s[p]) for (let m = p * p; m <= 200; m += p) s[m] = false; return s; })();
/** Odd numbers that look prime: no factor 3 or 5 for level 3; level 2 also uses 21, 27, 33, 39, 51, 57, 63, 69, 81, 87 (to 100). */
const LOOKS_PRIME = [21, 27, 33, 39, 49, 51, 57, 63, 69, 77, 81, 87, 91, 119, 121, 133, 143, 161, 169, 187];
const smallestFactor = (n: number) => { for (let d = 2; d * d <= n; d++) if (n % d === 0) return d; return n; };
export const primeNumbers = examFamily<PrimeTestValues>({
  id: "np1.06-primes",
  version: 2,
  objective: "NP1.06",
  title: "Prime numbers",
  columns: 1,
  starterForm: true,
  levels: [
    { level: 1, name: "Primes between", adds: "Write down all the prime numbers between two numbers (a gap of 10 to 20)." },
    { level: 2, name: "Primes in a list", adds: "From a mixed list of six numbers (1, 2, even numbers and odd numbers that look prime), write down the prime numbers." },
    { level: 3, name: "Is it prime?", adds: "Is a number up to 200 prime? Give a reason (a factor pair, or no factors but 1 and itself)." },
  ],
  draw(r, level) {
    if (level === 1) return { level, lo: r.int(10, 80), list: [r.int(10, 20)] };
    if (level === 2) {
      // A trap or two (1, 2, an even number, an odd number that looks prime), then primes and other numbers to 60.
      const list = new Set<number>([r.pick([1, 2, 1, 2, 9]), r.pick(LOOKS_PRIME.filter((n) => n < 100)), 2 * r.int(2, 30)]);
      const k = r.int(2, 3);
      while ([...list].filter(isPrime).length < k + (list.has(2) ? 1 : 0)) list.add(r.pick(SIEVE.flatMap((p, i) => (p && i > 2 && i < 60 ? [i] : []))));
      while (list.size < 6) list.add(r.int(3, 60));
      return { level, lo: 0, list: r.shuffle([...list]) };
    }
    return { level, lo: 0, list: [r.chance(0.5) ? r.pick(SIEVE.flatMap((p, i) => (p && i > 30 ? [i] : []))) : r.pick(LOOKS_PRIME.filter((n) => n % 3 !== 0 && n % 5 !== 0))] };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 1) {
      const n = primesIn(v.lo, v.lo + v.list[0]).length;
      if (n < 2 || n > 6) out.push("Two to six primes (they fit the line).");
      if (isPrime(v.lo) || isPrime(v.lo + v.list[0])) out.push("Neither end number is prime (\"between\" is then clear).");
    }
    if (level === 2) {
      const n = v.list.filter(isPrime).length;
      if (n < 2 || n > 4) out.push("Two to four primes in the list.");
      if (new Set(v.list).size !== 6) out.push("Six different numbers.");
      if (!v.list.some((x) => LOOKS_PRIME.includes(x))) out.push("An odd number that looks prime is in the list.");
    }
    if (level === 3) { const n = v.list[0]; if (n % 2 === 0 || n % 3 === 0 || n % 5 === 0) out.push("Not an easy multiple of 2, 3 or 5."); if (n > 200) out.push("Up to 200."); }
    return out;
  },
  answer(v) {
    if (v.level === 1) return join(primesIn(v.lo, v.lo + v.list[0]));
    if (v.level === 2) return join(v.list.filter(isPrime));
    const n = v.list[0], d = smallestFactor(n);
    return d === n ? `Yes: ${n} has no factors except 1 and ${n}` : `No: ${n} = ${d} × ${n / d}`;
  },
  check(v) {
    if (v.level === 1) { const out: number[] = []; for (let n = v.lo + 1; n < v.lo + v.list[0]; n++) if (SIEVE[n]) out.push(n); return join(out); }
    if (v.level === 2) return join(v.list.filter((n) => SIEVE[n]));
    const n = v.list[0];
    if (SIEVE[n]) return `Yes: ${n} has no factors except 1 and ${n}`;
    // The factor pair with the smallest prime: test primes from the sieve in order.
    for (let p = 2; p <= n; p++) if (SIEVE[p] && n % p === 0) return `No: ${n} = ${p} × ${n / p}`;
    return "none";
  },
  key: (v) => `${v.level}|${v.lo}|${v.list.join(",")}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 1) return { ask: `Write down all the prime numbers between ${v.lo} and ${v.lo + v.list[0]}.`, answer: line(primeNumbers.answer(v)) };
    if (v.level === 2) { const l = v.list.join(",   "); return { before: [], ask: `Here is a list of numbers: ${l}. Write down all the prime numbers in the list.`, answer: line(primeNumbers.answer(v)) }; }
    return { ask: `Is ${v.list[0]} a prime number? You must give a reason for your answer.`, answer: line(primeNumbers.answer(v)) };
  },
});
function primesIn(lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let n = lo + 1; n < hi; n++) if (isPrime(n)) out.push(n);
  return out;
}

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np1.12-special-numbers: NP1.12 Recall square, cube and triangular numbers (Year 7). Exam parts: JUN 2018 1F Q1 (from
 * a list, a square number and a cube number), NOV 2017 1F Q4 (a triangular number), MOCK SET 03 1F Q2.
 * Answer, two ways: from the kind's own list (n², n³, n(n + 1)/2); and testing each listed number (a whole root, a
 * whole cube root, 8n + 1 a square).
 */
type SpecialValues = { level: number; list: number[] };
const KIND = ["square", "cube", "triangular"] as const;
const SPECIAL: readonly (readonly number[])[] = [
  Array.from({ length: 12 }, (_, i) => (i + 2) ** 2),
  Array.from({ length: 9 }, (_, i) => (i + 2) ** 3),
  Array.from({ length: 14 }, (_, i) => ((i + 3) * (i + 4)) / 2),
];
const isKind = (k: number, n: number) => {
  if (k === 0) return Number.isInteger(Math.round(Math.sqrt(n) * 1e9) / 1e9);
  if (k === 1) { const c = Math.round(Math.cbrt(n)); return c * c * c === n; }
  const s = Math.round(Math.sqrt(8 * n + 1)); return s * s === 8 * n + 1;
};
export const specialNumbers = examFamily<SpecialValues>({
  id: "np1.12-special-numbers",
  version: 1,
  objective: "NP1.12",
  title: "Square, cube and triangular numbers",
  starterForm: true,
  levels: [
    { level: 1, name: "A square number", adds: "From a list of six numbers, write down the square number." },
    { level: 2, name: "A cube number", adds: "From a list of six numbers, write down the cube number." },
    { level: 3, name: "A triangular number", adds: "From a list of six numbers, write down the triangular number." },
  ],
  draw(r, level) {
    const k = level - 1, top = Math.max(...SPECIAL[k]);
    const hit = r.pick(SPECIAL[k]);
    const others = Array.from({ length: 5 }, () => r.int(Math.max(4, Math.floor(hit / 2)), Math.min(top + 20, hit * 2 + 10)));
    return { level, list: r.shuffle([hit, ...others]) };
  },
  problems(v, level) {
    const k = level - 1, out: string[] = [];
    if (v.list.filter((n) => isKind(k, n)).length !== 1) out.push(`Exactly one ${KIND[k]} number in the list.`);
    if (new Set(v.list).size !== 6) out.push("Six different numbers.");
    // No other kind's number confuses the list (a square in a cube question is fine to include only once).
    if (v.list.filter((n) => [0, 1, 2].some((j) => j !== k && isKind(j, n) && n > 3)).length > 1) out.push("At most one number of another kind.");
    return out;
  },
  answer: (v) => String(v.list.find((n) => SPECIAL[v.level - 1].includes(n))),
  check: (v) => String(v.list.find((n) => isKind(v.level - 1, n))),
  key: (v) => `${v.level}|${v.list.join(",")}`,
  features: (v): Features => ({ kind: KIND[v.level - 1] }),
  show(v): Shown {
    return { ask: `Here is a list of numbers: ${v.list.join(",   ")}. From the list, write down the ${KIND[v.level - 1]} number.`, answer: line(specialNumbers.answer(v)) };
  },
});

export const EXAM3_NUMBER = [unitPricing, calculatorOrder, primeNumbers, specialNumbers] as const;
