/**
 * Exam-first number families, batch 2 (20 Dec 2026; ./exam-helpers.ts). The next scheme objectives that the most
 * Edexcel exam parts practise and that had no family. The exam parts each family copies are named on it.
 */
import type { Features } from "../engine/family";
import { examFamily, money, NB, gcd, line, num, type Shown } from "./exam-helpers";

// A listed answer: a comma and a wide gap after each item (rule N47).
const join = (xs: readonly (number | string)[]) => xs.join(",   ");
/** A power for card text: 10^5, 10^{−3} (a braced negative index is raised whole). */
const pow = (base: number | string, e: number) => (e < 0 ? `${base}^{−${-e}}` : `${base}^${e}`);

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np13.07-compound-interest: NP13.07 Repeated percentage change, compound interest (Year 9). Exam parts: JUN 2017 2F
 * Q22 / 2H Q4 (£2000 at 3% for 3 years), NOV 2018 3F Q24 (a car depreciates 15% a year), JUN 2019 3H Q4 (total
 * interest after 2 years).
 * Answer, two ways: exact whole-number arithmetic in pence (BigInt), rounded half up; and multiplying year by year in
 * ordinary numbers (refused within a hundredth of a penny of a half).
 */
type CompoundValues = { level: number; start: number; rate: number; years: number; ctx: number };
const INVEST = ["is invested in a savings account", "is put in a bank account"] as const;
const DEPRECIATE: readonly [string, number, number][] = [["car", 6000, 30000], ["van", 8000, 25000], ["motorbike", 2000, 9000]];
/** Pounds and pence always to 2 decimal places, as "to the nearest penny" asks: £12 555.00, £2185.45. */
const penny = (pence: number) => `£${num(Math.floor(pence / 100))}.${String(pence % 100).padStart(2, "0")}`;
const compoundPence = (v: CompoundValues) => {
  const k = BigInt(v.level === 2 ? 100 - v.rate : 100 + v.rate);
  const n = BigInt(v.start) * 100n * k ** BigInt(v.years), d = 100n ** BigInt(v.years);
  return { n, d, pence: Number((2n * n + d) / (2n * d)) };
};
export const compoundInterest = examFamily<CompoundValues>({
  id: "np13.07-compound-interest",
  version: 2,
  objective: "NP13.07",
  title: "Compound interest and depreciation",
  columns: 2,
  levels: [
    { level: 1, name: "Compound interest", adds: "The value of an investment after 2 to 5 years of compound interest." },
    { level: 2, name: "Depreciation", adds: "The value of a car or van that loses the same percentage every year." },
    { level: 3, name: "The interest earned", adds: "The total interest after compound interest: the value minus the amount invested." },
  ],
  draw(r, level) {
    if (level === 2) {
      const ctx = r.int(0, DEPRECIATE.length - 1), [, lo, hi] = DEPRECIATE[ctx];
      return { level, start: r.int(lo / 500, hi / 500) * 500, rate: r.int(5, 20), years: r.int(2, 4), ctx };
    }
    return { level, start: r.int(4, 100) * 100, rate: r.int(1, 6) + (r.chance(0.2) ? 0.5 : 0), years: r.int(2, 5), ctx: r.int(0, INVEST.length - 1) };
  },
  problems(v) {
    const out: string[] = [];
    if (!Number.isInteger(v.rate * 2)) out.push("Rates are whole or halves.");
    if (!Number.isInteger(v.rate) && v.level === 2) out.push("Depreciation rates are whole.");
    if (Number.isInteger(v.rate)) {
      const { n, d } = compoundPence(v);
      const rem = (n * 1000n / d) % 1000n;
      if (rem >= 490n && rem <= 510n) out.push("The value is not close to a half penny.");
    } else out.push(...(halfRateClose(v) ? ["The value is not close to a half penny."] : []));
    return out;
  },
  answer(v) {
    const pence = Number.isInteger(v.rate) ? compoundPence(v).pence : halfRatePence(v);
    return penny(v.level === 3 ? pence - v.start * 100 : pence);
  },
  check(v) {
    // Year by year in ordinary numbers.
    let x = v.start;
    for (let i = 0; i < v.years; i++) x *= v.level === 2 ? 1 - v.rate / 100 : 1 + v.rate / 100;
    const pence = Math.round(x * 100);
    return penny(v.level === 3 ? pence - v.start * 100 : pence);
  },
  key: (v) => `${v.level}|${v.start}|${v.rate}|${v.years}|${v.ctx}`,
  features: (v): Features => ({ years: v.years, half: Number.isInteger(v.rate) ? "no" : "yes" }),
  show(v): Shown {
    const mult = v.level === 2 ? 1 - v.rate / 100 : 1 + v.rate / 100;
    const help = [line(String(Math.round(mult * 1000) / 1000), "", "Multiplier:")];
    if (v.level === 2) {
      const thing = DEPRECIATE[v.ctx][0];
      return { ask: `A ${thing} cost ${money(v.start * 100)}. Its value depreciates by ${v.rate}% each year. Work out the value of the ${thing} after ${v.years} years. Give your answer to the nearest penny.`, full: help, answer: line(compoundInterest.answer(v)) };
    }
    const intro = `${money(v.start * 100)} ${INVEST[v.ctx]} for ${v.years} years. The account pays ${v.rate}% compound interest per year.`;
    return v.level === 1
      ? { ask: `${intro} Work out the value of the investment at the end of the ${v.years} years. Give your answer to the nearest penny.`, full: help, answer: line(compoundInterest.answer(v)) }
      : { ask: `${intro} Work out the total interest earned. Give your answer to the nearest penny.`, full: help, answer: line(compoundInterest.answer(v)) };
  },
});
/** Half-percent rates in tenths of a pence-per-mille: (1000 + 10r)^n over 1000^n. */
function halfRateExact(v: CompoundValues) {
  const k = BigInt(Math.round(1000 + 10 * v.rate));
  return { n: BigInt(v.start) * 100n * k ** BigInt(v.years), d: 1000n ** BigInt(v.years) };
}
function halfRatePence(v: CompoundValues) {
  const { n, d } = halfRateExact(v);
  return Number((2n * n + d) / (2n * d));
}
function halfRateClose(v: CompoundValues) {
  const { n, d } = halfRateExact(v);
  const rem = (n * 1000n / d) % 1000n;
  return rem >= 490n && rem <= 510n;
}

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np13.11-percent-change: NP13.11 Solve problems involving percentage change (Year 9). Exam parts: JUN 2018 2F Q20
 * (a price rises from £40 to £46), NOV 2019 3F Q18 (percentage decrease in a population), JUN 2017 3H Q2 (bought for
 * £1 250, sold for £1 400: percentage profit).
 * Answer, two ways: the change over the original, times 100; and building the new amount back from the answer.
 */
type ChangeValues = { level: number; old: number; pct: number; ctx: number };
// [thing, money?, lowest, highest, step]: each context keeps believable amounts.
const CHANGE_CTX: readonly [string, boolean, number, number, number][] = [
  ["the price of a TV", true, 200, 1200, 20],
  ["the price of a bike", true, 150, 900, 10],
  ["the number of members of a club", false, 40, 400, 20],
  ["the number of visitors to a museum", false, 4000, 80000, 1000],
];
// [who buys, item, lowest, highest, step] for profit and loss.
const TRADE_CTX: readonly [string, string, number, number, number][] = [
  ["A shop", "sofa", 300, 1500, 10],
  ["A car dealer", "car", 2000, 15000, 100],
  ["An art dealer", "painting", 200, 3000, 10],
  ["A property company", "house", 90000, 300000, 1000],
];
export const percentChange = examFamily<ChangeValues>({
  id: "np13.11-percent-change",
  version: 2,
  objective: "NP13.11",
  title: "Percentage change",
  starterForm: true,
  levels: [
    { level: 1, name: "Percentage increase", adds: "From the old and new amounts, the percentage increase (a whole number)." },
    { level: 2, name: "Percentage decrease", adds: "From the old and new amounts, the percentage decrease." },
    { level: 3, name: "Profit or loss", adds: "Bought for one price and sold for another: the percentage profit or loss, to 1 decimal place when needed." },
  ],
  draw(r, level) {
    const ctx = r.int(0, (level === 3 ? TRADE_CTX : CHANGE_CTX).length - 1);
    const [lo, hi, step] = level === 3 ? TRADE_CTX[ctx].slice(2) as number[] : CHANGE_CTX[ctx].slice(2) as number[];
    const old = r.int(lo / step, hi / step) * step;
    const pct = level === 3 ? r.int(-30, 60) / (r.chance(0.4) ? 2 : 1) : r.int(2, 45) * (level === 2 ? -1 : 1);
    return { level, old, pct, ctx };
  },
  problems(v, level) {
    const out: string[] = [];
    const nw = (v.old * (100 + v.pct)) / 100;
    if (!Number.isInteger(nw)) out.push("The new amount is whole.");
    if (v.pct === 0) out.push("There is a change.");
    if (level === 3 && Math.abs(v.pct) < 4) out.push("A clear profit or loss.");
    return out;
  },
  answer(v) {
    return `${num(Math.abs(v.pct))}%`;
  },
  check(v) {
    // From the printed amounts: (new − old) ÷ old × 100, in tenths of a per cent.
    const nw = (v.old * (100 + v.pct)) / 100;
    const tenths = Math.round((Math.abs(nw - v.old) * 1000) / v.old);
    return `${num(tenths / 10)}%`;
  },
  key: (v) => `${v.level}|${v.old}|${v.pct}|${v.ctx}`,
  features: (v): Features => ({ change: v.pct > 0 ? "up" : "down" }),
  show(v): Shown {
    const nw = (v.old * (100 + v.pct)) / 100;
    if (v.level === 3) {
      const loss = v.pct < 0, [who, item] = TRADE_CTX[v.ctx];
      return {
        ask: `${who} buys a ${item} for ${money(v.old * 100)}. It sells the ${item} for ${money(nw * 100)}. Work out the percentage ${loss ? "loss" : "profit"}.${Number.isInteger(v.pct) ? "" : " Give your answer to 1 decimal place."}`,
        full: [line(money(Math.abs(nw - v.old) * 100), "", `${loss ? "Loss" : "Profit"}:`)],
        answer: line(percentChange.answer(v)),
      };
    }
    const [thing, isMoney] = CHANGE_CTX[v.ctx];
    const show = (x: number) => (isMoney ? money(x * 100) : num(x));
    const word = v.level === 1 ? "increase" : "decrease";
    return {
      ask: `Last year ${thing} was ${show(v.old)}. This year it is ${show(nw)}. Work out the percentage ${word}.`,
      full: [line(show(Math.abs(nw - v.old)), "", `The ${word}:`)],
      answer: line(percentChange.answer(v)),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np10.08-standard-form-large and np10.09-standard-form-small: NP10.08 / NP10.09 Use standard form to write large and
 * small numbers (Year 8). Exam parts: JUN 2018 1F Q19 (write 5 700 000 in standard form), NOV 2017 1H Q2 (3.2 × 10^4 as
 * an ordinary number), JUN 2019 1F Q20 (0.000 47 in standard form), MOCK SET 02 1F Q22 (24 × 10^−3 in standard form).
 * Answer, two ways: from the digits and the power the question was built on; and by moving the digits one place at a
 * time in the written number until one digit is before the point.
 */
type SFValues = { level: number; digits: string; e: number; shift: number };
/** The ordinary number for digits d.ddd × 10^e (d as a string of significant figures). */
function ordinary(digits: string, e: number): string {
  if (e >= 0) {
    const whole = digits.length - 1 <= e ? digits + "0".repeat(e - digits.length + 1) : digits.slice(0, e + 1);
    const frac = digits.length - 1 <= e ? "" : digits.slice(e + 1);
    return `${num(Number(whole))}${frac ? `.${frac}` : ""}`;
  }
  return `0.${"0".repeat(-e - 1)}${digits}`;
}
const sfText = (digits: string, e: number) => `${digits[0]}${digits.length > 1 ? `.${digits.slice(1)}` : ""} × ${pow(10, e)}`;
/** The written number as a mantissa with the point moved `shift` places from standard form: 34 × 10^5, 0.34 × 10^7. */
function shifted(digits: string, e: number, shift: number) {
  // shift > 0: mantissa bigger (point moved right), so the power drops.
  const body = shift > 0 ? (digits.length - 1 >= shift ? `${digits.slice(0, shift + 1)}${digits.length > shift + 1 ? `.${digits.slice(shift + 1)}` : ""}` : digits + "0".repeat(shift - digits.length + 1)) : `0.${"0".repeat(-shift - 1)}${digits}`;
  return `${body} × ${pow(10, e - shift)}`;
}
function standardForm(id: string, objective: string, small: boolean) {
  return examFamily<SFValues>({
    id,
    // Small v2: no "× 10^0" at level 3, and the check reads the printed question. Large is unchanged at v1.
    version: small ? 2 : 1,
    objective,
    title: small ? "Standard form for small numbers" : "Standard form for large numbers",
    starterForm: true,
    levels: [
      { level: 1, name: "Into standard form", adds: small ? "Write a small number such as 0.000 47 in standard form." : "Write a large number such as 5 700 000 in standard form." },
      { level: 2, name: "Out of standard form", adds: small ? "Write a number such as 4.7 × 10^{−4} as an ordinary number." : "Write a number such as 3.2 × 10^4 as an ordinary number." },
      { level: 3, name: "Not yet standard form", adds: small ? "Write a number such as 24 × 10^{−3} or 0.6 × 10^{−2} in standard form." : "Write a number such as 45 × 10^6 or 0.3 × 10^5 in standard form." },
    ],
    draw(r, level) {
      const sig = r.int(1, 3);
      let digits = String(r.int(1, 9));
      for (let i = 1; i < sig; i++) digits += String(r.int(0, 9));
      // Small numbers stop at 10^−4 (0.000 47): longer runs of zeros read as a calculator leftover.
      const e = small ? -r.int(2, 4) : r.int(3, 9);
      return { level, digits, e, shift: level === 3 ? r.pick([-2, -1, 1, 2]) : 0 };
    },
    problems(v, level) {
      const out: string[] = [];
      if (v.digits.length > 1 && v.digits.endsWith("0")) out.push("No trailing zero in the digits.");
      if (level === 3 && v.shift === 0) out.push("Level 3 is not yet in standard form.");
      if (level === 3 && v.e - v.shift === 0) out.push("The written power is never 10^0.");
      if (level < 3 && v.shift !== 0) out.push("Levels 1 and 2 have no shift.");
      if (level === 3 && v.shift > 0 && v.digits.length <= v.shift) out.push("The written number has no trailing zeros before the power.");
      if (!small && v.e - v.digits.length < 0 && level !== 3) out.push("A large number is whole.");
      return out;
    },
    answer(v) {
      return v.level === 2 ? ordinary(v.digits, v.e) : sfText(v.digits, v.e);
    },
    check(v) {
      // Move the digits in the written ordinary number one place at a time.
      if (v.level === 2) {
        const sig = v.digits;
        if (v.e >= 0) { const w = sig.padEnd(v.e + 1, "0"); const whole = w.slice(0, v.e + 1), frac = w.slice(v.e + 1); return `${num(Number(whole))}${frac ? `.${frac}` : ""}`; }
        let s = sig;
        for (let i = 0; i < -v.e - 1; i++) s = `0${s}`;
        return `0.${s}`;
      }
      // Read the printed question: the ordinary number (level 1), or the mantissa and power (level 3).
      const printed = v.level === 1 ? ordinary(v.digits, v.e) : shifted(v.digits, v.e, v.shift);
      const [body, power = ""] = printed.split(" × ");
      const p = power ? (/\^\{−(\d+)\}$/.test(power) ? -Number(/\^\{−(\d+)\}$/.exec(power)![1]) : Number(/\^(\d+)$/.exec(power)![1])) : 0;
      const written = body.replace(/\s/g, "");
      const allDigits = written.replace(".", "");
      const firstNonZero = allDigits.search(/[1-9]/);
      const pointAt = written.includes(".") ? written.indexOf(".") : written.length;
      const e = pointAt - firstNonZero - 1 + p;
      const sig = allDigits.slice(firstNonZero).replace(/0+$/, "") || "0";
      return sfText(sig, e);
    },
    key: (v) => `${v.level}|${v.digits}|${v.e}|${v.shift}`,
    features: (v): Features => ({ figures: v.digits.length, shift: v.shift }),
    show(v): Shown {
      if (v.level === 1) { const o = ordinary(v.digits, v.e); return { ask: `Write ${o} in standard form.`, part: o, answer: line(sfText(v.digits, v.e)) }; }
      if (v.level === 2) { const s = sfText(v.digits, v.e); return { ask: `Write ${s} as an ordinary number.`, part: s, answer: line(ordinary(v.digits, v.e)) }; }
      const w = shifted(v.digits, v.e, v.shift);
      return { ask: `Write ${w} in standard form.`, part: w, answer: line(sfText(v.digits, v.e)) };
    },
  });
}
export const standardFormLarge = standardForm("np10.08-standard-form-large", "NP10.08", false);
export const standardFormSmall = standardForm("np10.09-standard-form-small", "NP10.09", true);

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np10.02-prime-factors: NP10.02 Write a number as a product of its prime factors (Year 8). Exam parts: JUN 2017 1F
 * Q18 (60 as a product of primes), NOV 2018 1F Q21 (index form), JUN 2019 1H Q1 (126 = 2 × 3^2 × 7).
 * Answer, two ways: from the primes the number was built from; and by trial division of the printed number.
 */
type PrimeValues = { level: number; exps: number[] };
const PRIMES = [2, 3, 5, 7, 11, 13] as const;
const valueOf = (exps: readonly number[]) => exps.reduce((p, e, i) => p * PRIMES[i] ** e, 1);
const productText = (exps: readonly number[], index: boolean) =>
  exps.flatMap((e, i) => (e === 0 ? [] : index ? [e === 1 ? String(PRIMES[i]) : `${PRIMES[i]}^${e}`] : Array.from({ length: e }, () => String(PRIMES[i])))).join(" × ");
export const primeFactors = examFamily<PrimeValues>({
  id: "np10.02-prime-factors",
  version: 2,
  objective: "NP10.02",
  title: "Products of prime factors",
  starterForm: true,
  levels: [
    { level: 1, name: "Product of primes", adds: "Write a number up to 100 as a product of its prime factors, such as 60 = 2 × 2 × 3 × 5." },
    { level: 2, name: "Index form", adds: "Write a number up to 300 as a product of prime factors in index form, such as 72 = 2^3 × 3^2." },
    { level: 3, name: "Bigger numbers", adds: "Index form for a number up to 2000 with three different primes, such as 1 260 = 2^2 × 3^2 × 5 × 7." },
  ],
  draw(r, level) {
    return { level, exps: [r.int(0, 5), r.int(0, 3), r.int(0, 2), r.int(0, 2), r.int(0, 1), r.int(0, 1)] };
  },
  problems(v, level) {
    const out: string[] = [];
    const n = valueOf(v.exps), count = v.exps.reduce((a, b) => a + b, 0), distinct = v.exps.filter((e) => e > 0).length;
    const max = level === 1 ? 100 : level === 2 ? 300 : 2000;
    if (n > max || n < (level === 1 ? 12 : level === 2 ? 40 : 300)) out.push("The number fits the level.");
    if (count < 3) out.push("At least three prime factors.");
    if (level > 1 && !v.exps.some((e) => e > 1)) out.push("Index form uses a power.");
    if (level === 3 && distinct < 3) out.push("Level 3 has three different primes.");
    return out;
  },
  answer: (v) => productText(v.exps, v.level > 1),
  check(v) {
    let n = valueOf(v.exps);
    const exps = PRIMES.map(() => 0);
    for (let d = 2; n > 1; d++) while (n % d === 0) { exps[PRIMES.indexOf(d as never)]++; n /= d; }
    return productText(exps, v.level > 1);
  },
  key: (v) => `${v.level}|${v.exps.join(",")}`,
  features: (v): Features => ({ biggest: Math.max(...v.exps.map((e, i) => (e ? PRIMES[i] : 0))) }),
  show(v): Shown {
    const n = num(valueOf(v.exps));
    return { ask: `Write ${n} as a product of its prime factors${v.level > 1 ? ". Give your answer in index form" : ""}.`, part: n, answer: line(primeFactors.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np1.10-lcm: NP1.10 Recognise and solve problems involving the lowest common multiple (Year 7). Exam parts: JUN 2017
 * 1F Q15 (LCM of 6 and 8), NOV 2018 1F Q14 (two buses every 12 and 20 minutes), JUN 2019 2F Q18 (lights flashing).
 * Answer, two ways: the product over the HCF; and listing multiples of each until they meet.
 */
type LcmValues = { level: number; ns: number[]; start: number; ctx: number };
// Buses, trains and ferries run every few minutes (lights flash every few seconds, so they are not used here).
const LCM_CTX = [["Bus A", "Bus B", "leave the bus station"], ["Train X", "Train Y", "leave the station"], ["Ferry A", "Ferry B", "leave the harbour"]] as const;
const lcm2 = (a: number, b: number) => (a / gcd(a, b)) * b;
const clock = (m: number) => { const h = Math.floor(m / 60) % 24, mm = String(m % 60).padStart(2, "0"); return `${h % 12 === 0 ? 12 : h % 12}:${mm}${NB}${h < 12 ? "am" : "pm"}`; };
export const lowestCommonMultiple = examFamily<LcmValues>({
  id: "np1.10-lcm",
  version: 2,
  objective: "NP1.10",
  title: "Lowest common multiple",
  starterForm: true,
  levels: [
    { level: 1, name: "Two numbers", adds: "The lowest common multiple of two numbers up to 20." },
    { level: 2, name: "When do they meet again?", adds: "Two buses, trains or ferries that leave every few minutes: the next time they leave together." },
    { level: 3, name: "Three numbers", adds: "The lowest common multiple of three numbers." },
  ],
  draw(r, level) {
    const n = level === 3 ? 3 : 2;
    const ns = Array.from({ length: n }, () => r.int(level === 2 ? 6 : 2, level === 2 ? 30 : level === 3 ? 12 : 20));
    return { level, ns, start: r.int(7 * 4, 16 * 4) * 15, ctx: r.int(0, LCM_CTX.length - 1) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (new Set(v.ns).size < v.ns.length) out.push("Different numbers.");
    if (v.ns.some((a) => v.ns.some((b) => a !== b && b % a === 0))) out.push("No number is a multiple of another.");
    const l = v.ns.reduce(lcm2);
    if (l === v.ns.reduce((p, x) => p * x, 1) && level === 1 && Math.max(...v.ns) > 9) out.push("Level 1 numbers share a factor or stay small.");
    if (level === 2 && (l > 120 || v.ns.some((x) => x % 2))) out.push("Even intervals, together again within 2 hours.");
    if (level === 3 && l > 200) out.push("At most 200.");
    return out;
  },
  answer(v) {
    const l = v.ns.reduce(lcm2);
    return v.level === 2 ? clock(v.start + l) : num(l);
  },
  check(v) {
    // List the multiples of the first until every other number divides it.
    let m = v.ns[0];
    while (!v.ns.every((x) => m % x === 0)) m += v.ns[0];
    return v.level === 2 ? clock(v.start + m) : num(m);
  },
  key: (v) => `${v.level}|${v.ns.join(",")}|${v.level === 2 ? `${v.start}|${v.ctx}` : ""}`,
  features: (v): Features => ({ coprime: v.ns.reduce(gcd) === 1 ? "yes" : "no" }),
  show(v): Shown {
    if (v.level === 2) {
      const [a, b, verb] = LCM_CTX[v.ctx];
      return {
        ask: `${a} leaves every ${v.ns[0]} minutes. ${b} leaves every ${v.ns[1]} minutes. They both ${verb} at ${clock(v.start)}. At what time will they next ${verb} at the same time?`,
        full: [line(num(v.ns.reduce(lcm2)), "minutes", "Lowest common multiple:")],
        answer: line(lowestCommonMultiple.answer(v)),
      };
    }
    const list = v.ns.length === 2 ? `${v.ns[0]} and ${v.ns[1]}` : `${v.ns[0]}, ${v.ns[1]} and ${v.ns[2]}`;
    return { ask: `Find the lowest common multiple (LCM) of ${list}.`, part: list, answer: line(lowestCommonMultiple.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np1.13-powers: NP1.13 Read, write and evaluate powers, squares, cubes and roots (Year 7). Exam parts: JUN 2017 1F Q1
 * (2^4), JUN 2018 1F Q2 (the cube of 4), NOV 2017 1F Q3 (√64), JUN 2019 1F Q5 (5^2 + 3^3).
 * Answer, two ways: Math powers; and repeated multiplication (and searching for the root).
 */
type PowerValues = { level: number; a: number; e: number; b: number; f: number; op: number };
const evalTerm = (base: number, e: number) => (e > 0 ? base ** e : e === -2 ? Math.sqrt(base) : Math.cbrt(base));
// The worksheet font has no ∛, so a cube root is written in words (Edexcel also writes "the cube root of 64").
const termText = (base: number, e: number) => (e > 0 ? `${base}^${e}` : e === -2 ? `√${base}` : `the cube root of ${base}`);
export const powersRoots = examFamily<PowerValues>({
  id: "np1.13-powers",
  version: 1,
  objective: "NP1.13",
  title: "Powers and roots",
  starterForm: true,
  levels: [
    { level: 1, name: "Powers", adds: "Work out a square, a cube or a small power, such as 7^2, 4^3 or 2^5." },
    { level: 2, name: "Roots", adds: "Work out a square root or a cube root, such as √81 or the cube root of 64." },
    { level: 3, name: "Two together", adds: "Add or subtract two powers, or a power and a square root, such as 5^2 + √49." },
  ],
  draw(r, level) {
    const power = () => { const e = r.pick([2, 2, 3, 3, 4, 5]); return { e, a: e === 2 ? r.int(2, 15) : e === 3 ? r.int(2, 6) : r.int(2, 3) }; };
    const root = () => { const e = r.pick([-2, -2, -3]); const k = e === -2 ? r.int(2, 15) : r.int(2, 6); return { e, a: e === -2 ? k * k : k ** 3 }; };
    const square = () => { const k = r.int(2, 12); return { e: -2, a: k * k }; };
    const t1 = level === 2 ? root() : power(), t2 = level === 3 ? (r.chance(0.5) ? square() : power()) : { a: 0, e: 0 };
    return { level, a: t1.a, e: t1.e, b: t2.a, f: t2.e, op: r.int(0, 1) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 1 && v.e === 2 && v.a === 10) out.push("Not 10 squared.");
    if (level === 3 && powersRoots.answer(v).startsWith("−")) out.push("The answer is positive.");
    if (level === 3 && v.e === v.f && v.a === v.b) out.push("Two different terms.");
    return out;
  },
  answer(v) {
    const x = evalTerm(v.a, v.e);
    if (v.level < 3) return num(Math.round(x));
    const y = evalTerm(v.b, v.f);
    const z = Math.round(v.op ? x - y : x + y);
    return z < 0 ? `−${num(-z)}` : num(z);
  },
  check(v) {
    const term = (base: number, e: number) => {
      if (e > 0) { let p = 1; for (let i = 0; i < e; i++) p *= base; return p; }
      let k = 1; while (k ** -e < base) k++; return k;
    };
    const x = term(v.a, v.e);
    if (v.level < 3) return num(x);
    const z = v.op ? x - term(v.b, v.f) : x + term(v.b, v.f);
    return z < 0 ? `−${num(-z)}` : num(z);
  },
  key: (v) => `${v.level}|${v.a}|${v.e}|${v.level === 3 ? `${v.b}|${v.f}|${v.op}` : ""}`,
  features: (v): Features => ({ kind: v.e > 0 ? "power" : "root" }),
  show(v): Shown {
    const e = v.level < 3 ? termText(v.a, v.e) : `${termText(v.a, v.e)} ${v.op ? "−" : "+"} ${termText(v.b, v.f)}`;
    return { ask: `Work out ${e}`, part: e, answer: line(powersRoots.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np1.04-factors: NP1.04 Find factors of numbers (Year 7). Exam parts: JUN 2018 1F Q1 (all the factors of 18), NOV
 * 2017 1F Q2 (factors of 20), JUN 2019 1F Q4 (factor pairs).
 * Answer, two ways: factor pairs up to the square root; and testing every number from 1 to n.
 */
type FactorValues = { level: number; n: number };
const factorsOf = (n: number) => { const lo: number[] = [], hi: number[] = []; for (let d = 1; d * d <= n; d++) if (n % d === 0) { lo.push(d); if (d * d !== n) hi.unshift(n / d); } return [...lo, ...hi]; };
const pairsText = (ds: readonly number[], n: number) => ds.filter((d) => d * d <= n).map((d) => `${d} × ${n / d}`).join(",   ");
export const factorsFamily = examFamily<FactorValues>({
  id: "np1.04-factors",
  version: 2,
  objective: "NP1.04",
  title: "Factors",
  starterForm: true,
  levels: [
    { level: 1, name: "All the factors", adds: "Write down all the factors of a number up to 60." },
    { level: 2, name: "Factor pairs", adds: "Write down all the factor pairs of a number up to 100." },
  ],
  draw(r, level) {
    return { level, n: r.int(12, level === 1 ? 60 : 100) };
  },
  problems(v) {
    const f = factorsOf(v.n).length;
    return [...(f < 4 ? ["At least four factors."] : []), ...(v.level === 2 && f > 8 ? ["At most four factor pairs (they fit one answer line)."] : []), ...(v.level === 1 && f > 8 ? ["At most eight factors (they fit one answer line)."] : [])];
  },
  answer: (v) => (v.level === 1 ? join(factorsOf(v.n)) : pairsText(factorsOf(v.n), v.n)),
  check(v) {
    const out: number[] = [];
    for (let d = 1; d <= v.n; d++) if (v.n % d === 0) out.push(d);
    return v.level === 1 ? join(out) : pairsText(out, v.n);
  },
  key: (v) => `${v.level}|${v.n}`,
  features: (v): Features => ({ count: factorsOf(v.n).length }),
  show(v): Shown {
    return v.level === 1
      ? { ask: `Write down all the factors of ${v.n}.`, part: String(v.n), answer: line(factorsFamily.answer(v)) }
      : { ask: `Write down all the factor pairs of ${v.n}.`, part: String(v.n), answer: line(factorsFamily.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np16.13-rationalise: NP16.13 Rationalise the denominator of a surd expression (Year 10, Higher). Exam parts: JUN
 * 2017 1H Q20 (6/√3 = 2√3), NOV 2018 1H Q17 (a/√b in the form c√b), JUN 2019 1H Q21 ((a)/(b + √c) by the conjugate).
 * Answer, two ways: from the values (multiply top and bottom, then cancel); and a numeric search for the simplest
 * p√c over q (or p ± q√c) that equals the expression.
 */
type SurdValues = { level: number; a: number; b: number; c: number; minus: boolean };
const surd = (k: number, c: number) => (k === 1 ? `√${c}` : `${k}√${c}`);
const squareFree = (c: number) => { for (let d = 2; d * d <= c; d++) if (c % (d * d) === 0) return false; return true; };
export const rationalise = examFamily<SurdValues>({
  id: "np16.13-rationalise",
  version: 1,
  objective: "NP16.13",
  title: "Rationalising the denominator",
  starterForm: true,
  levels: [
    { level: 1, name: "Over a surd", adds: "Rationalise a whole number over a surd, such as {6/√3} = 2√3." },
    { level: 2, name: "A fraction answer", adds: "Rationalise where a fraction stays, such as {5/√2} = {5√2/2}." },
    { level: 3, name: "The conjugate", adds: "Rationalise a number over *b* + √*c* or *b* − √*c*, multiplying by the conjugate." },
  ],
  draw(r, level) {
    const c = r.pick([2, 3, 5, 6, 7, 10, 11]);
    if (level === 3) { const b = r.int(2, 5); return { level, a: r.int(1, 6) * Math.abs(b * b - c), b, c, minus: r.chance(0.5) }; }
    return { level, a: level === 1 ? c * r.int(1, 6) : r.int(1, 12), b: 0, c, minus: false };
  },
  problems(v, level) {
    const out: string[] = [];
    if (!squareFree(v.c)) out.push("c is square-free.");
    if (level === 2 && v.a % v.c === 0) out.push("Level 2 keeps a fraction.");
    if (level === 2 && v.a === 1) out.push("Level 2 has a top bigger than 1.");
    if (level === 1 && v.a === v.c) out.push("Level 1 gives more than √c.");
    if (level === 3 && (v.b * v.b === v.c || v.a === 0)) out.push("The bottom is not zero.");
    return out;
  },
  answer(v) {
    if (v.level < 3) {
      const g = gcd(v.a, v.c), top = v.a / g, bottom = v.c / g;
      return bottom === 1 ? surd(top, v.c) : `{${surd(top, v.c)}/${bottom}}`;
    }
    // a/(b ± √c) × (b ∓ √c)/(b ∓ √c) = a(b ∓ √c)/(b² − c).
    const d = v.b * v.b - v.c, k = v.a / d;
    return conjugateText(k * v.b, v.minus ? k : -k, v.c);
  },
  check(v) {
    const value = v.level < 3 ? v.a / Math.sqrt(v.c) : v.a / (v.b + (v.minus ? -1 : 1) * Math.sqrt(v.c));
    if (v.level < 3) {
      for (let q = 1; q <= 20; q++) for (let p = 1; p <= 200; p++) if (gcd(p, q) === 1 && Math.abs((p * Math.sqrt(v.c)) / q - value) < 1e-9) return q === 1 ? surd(p, v.c) : `{${surd(p, v.c)}/${q}}`;
      return "none";
    }
    for (let p = -300; p <= 300; p++) for (let q = -60; q <= 60; q++) if (q !== 0 && Math.abs(p + q * Math.sqrt(v.c) - value) < 1e-9) return conjugateText(p, q, v.c);
    return "none";
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.c}|${v.minus}`,
  features: (v): Features => ({ c: v.c, sign: v.minus ? "minus" : "plus" }),
  show(v): Shown {
    const e = v.level < 3 ? `{${v.a}/√${v.c}}` : `{${v.a}/${v.b} ${v.minus ? "−" : "+"} √${v.c}}`;
    return { ask: `Rationalise the denominator of ${e}. Give your answer in its simplest form.`, part: e, answer: line(rationalise.answer(v)) };
  },
});
/** p + q√c with true minus signs: 12 − 4√5, −3 + √2. */
function conjugateText(p: number, q: number, c: number): string {
  const first = p === 0 ? "" : p < 0 ? `−${-p}` : String(p);
  const s = surd(Math.abs(q), c);
  if (!first) return q < 0 ? `−${s}` : s;
  return `${first} ${q < 0 ? "−" : "+"} ${s}`;
}

export const EXAM2_NUMBER = [compoundInterest, percentChange, standardFormLarge, standardFormSmall, primeFactors, lowestCommonMultiple, powersRoots, factorsFamily, rationalise] as const;
