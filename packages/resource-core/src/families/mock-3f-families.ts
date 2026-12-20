/**
 * Families made for the June 2026 3F questions a Year 11 Foundation class found hardest in their mock (Lights Out
 * escape room, Foundation tier, December 2026). Each keeps to one scheme objective and works its answer out two ways.
 *
 * - np7.01-temperature-change (NP7.01): how far a temperature rises from below zero (3F Q9b, 57%).
 * - a4.05-multiply-divide-powers (A4.05): 5⁷ × 5⁴ ÷ 5³ as a single power (3F Q23b/c, 35% and 39%).
 * - np6.10-compare-discounts (NP6.10): a fraction off one price against a percentage off another (3F Q18, 52%).
 * - sp7.04-independent-tree (SP7.04): both or neither of two independent events from a tree (3F Q29b, 4%).
 * - gm7.07-isosceles-ratio (GM7.07): the angles of an isosceles triangle from a ratio (3F Q19, 35%).
 *
 * All five are registered in FAMILIES and signed off (docs/content/QUESTION-ENGINE.md, exam-first batch 3).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { frac, mul, sub, type Fraction } from "../engine/fraction";
import { dec } from "./np17-review-helpers";
import { checkA4Template, gcd, line, MINUS, money, oneQuestion } from "./retrieval-helpers";

const signed = (n: number) => (n < 0 ? `${MINUS}${-n}` : String(n));

/* ---------- NP7.01 temperature change ---------- */
export type TempValues = { level: number; low: number; high: number };
export const temperatureChange: QuestionFamily<TempValues> = {
  id: "np7.01-temperature-change",
  version: 2,
  objective: "NP7.01",
  title: "A temperature change across zero",
  levels: [
    { level: 1, name: "A rise from below zero", adds: "From a negative temperature up past zero: count up to 0, then on to the new temperature." },
    { level: 2, name: "A fall to below zero", adds: "The temperature falls by a number of degrees from above zero: count down to 0, then on below it, to find the new temperature." },
  ],
  draw(r, level) {
    return { level, low: -r.int(1, 15), high: r.int(1, 17) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (!(v.low < 0 && v.high > 0)) out.push("One temperature is below zero and the other above it.");
    if (v.high - v.low > 18) out.push("A believable change: at most 18 degrees.");
    if (v.level === 2 && v.high === -v.low) out.push("The fall is not twice the starting temperature (the new temperature is not its negative).");
    return out;
  },
  answer: (v) => (v.level === 1 ? String(v.high - v.low) : signed(v.low)),
  check: (v) => {
    // Step one degree at a time along the thermometer.
    if (v.level === 1) { let t = v.low, k = 0; while (t < v.high) { t++; k++; } return String(k); }
    let t = v.high;
    for (let k = 0; k < v.high - v.low; k++) t--;
    return signed(t);
  },
  key: (v) => `${v.level}|${v.low}|${v.high}`,
  features: (v): Features => ({ level: v.level, size: v.high - v.low > 12 ? "big" : "small" }),
  card(v, template) {
    if (v.level === 1) {
      const ask = `At 6 am the temperature was ${signed(v.low)} °C. At noon it was ${v.high} °C. By how many degrees did the temperature rise?`;
      return oneQuestion(template, { ask, full: [line(`${-v.low} + ${v.high}`, "", "Up to 0, then on:")], answer: line(temperatureChange.answer(v), "°C") });
    }
    const fall = v.high - v.low;
    const ask = `At noon the temperature was ${v.high} °C. By midnight the temperature had fallen by ${fall} degrees. Work out the temperature at midnight.`;
    return oneQuestion(template, { ask, full: [line(`${v.high} + ${-v.low}`, "", "Down to 0, then on:")], answer: line(temperatureChange.answer(v), "°C") });
  },
  checkTemplate: checkA4Template,
};

/* ---------- A4.05 multiply and divide powers ---------- */
export type PowersValues = { level: number; base: number; a: number; b: number; c: number };
export const powersOf = (v: PowersValues) => v.a + v.b - v.c;
export const multiplyDividePowers: QuestionFamily<PowersValues> = {
  id: "a4.05-multiply-divide-powers",
  version: 2,
  objective: "A4.05",
  title: "Multiply and divide powers of a number",
  levels: [
    { level: 1, name: "Multiply, then divide", adds: "Add the powers when you multiply, take away when you divide (seven add four take away three)." },
  ],
  draw(r, level) {
    const v = { level, base: r.pick([2, 3, 5, 6, 7, 9]), a: r.int(2, 15), b: r.int(2, 12), c: r.int(2, 12) };
    return powersOf(v) >= 2 ? v : null;
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (powersOf(v) < 2) out.push("The answer's power is at least 2.");
    if (v.a === v.b) out.push("The two powers multiplied are different.");
    if (v.c === v.a || v.c === v.b) out.push("The dividing power differs from both multiplied powers (no cancelling shortcut).");
    return out;
  },
  answer: (v) => `${v.base}^${powersOf(v)}`,
  check: (v) => {
    let k = 0;
    for (let i = 0; i < v.a; i++) k++;
    for (let i = 0; i < v.b; i++) k++;
    for (let i = 0; i < v.c; i++) k--;
    return `${v.base}^${k}`;
  },
  key: (v) => `${v.base}|${v.a}|${v.b}|${v.c}`,
  features: (v): Features => ({ level: v.level, base: String(v.base) }),
  card(v, template) {
    const sum = `${v.base}^${v.a} × ${v.base}^${v.b} ÷ ${v.base}^${v.c}`;
    return oneQuestion(template, { ask: `Write ${sum} as a single power of ${v.base}.`, full: [line(`${v.a} + ${v.b} − ${v.c}`, "", "Power:")], answer: line(multiplyDividePowers.answer(v)) });
  },
  checkTemplate: checkA4Template,
};

/* ---------- NP6.10 compare a fraction off with a percentage off ---------- */
export type DiscountValues = { level: number; /** pounds */ a: number; /** 1/d off */ d: number; /** pounds */ b: number; p: number };
const pence = (pounds: number, keep: Fraction) => { const f = mul(frac(pounds * 100), keep); return f.n / f.d; };
export const discountPrices = (v: DiscountValues) => ({ a: pence(v.a, sub(frac(1), frac(1, v.d))), b: pence(v.b, frac(100 - v.p, 100)) });
/** Items and their believable full prices in pounds: a card names an item whose range holds both prices. */
const DISCOUNT_ITEMS: [string, number, number][] = [["jumper", 18, 60], ["pair of headphones", 18, 150], ["pair of trainers", 30, 130], ["coat", 40, 200], ["camera", 60, 260], ["bike", 80, 260], ["tablet", 80, 260], ["games console", 120, 260]];
const itemsFor = (v: DiscountValues) => DISCOUNT_ITEMS.filter(([, lo, hi]) => Math.min(v.a, v.b) >= lo && Math.max(v.a, v.b) <= hi);
export const compareDiscounts: QuestionFamily<DiscountValues> = {
  id: "np6.10-compare-discounts",
  version: 4,
  objective: "NP6.10",
  title: "Which is cheaper: a fraction off or a percentage off",
  levels: [
    { level: 1, name: "Two prices, two discounts", adds: "Work out each sale price in full (the price take away the discount), then compare the prices, not the discounts." },
  ],
  draw(r, level) {
    const d = r.pick([3, 4, 5]), p = r.pick([10, 15, 20, 25, 30, 35, 40]);
    const a = d * r.int(6, 40), step = p % 10 ? 4 : 2;
    // Shop B's price within 30% of shop A's (the same item); half the time the dearer price is cheaper in the sale.
    const trap = r.chance(0.5);
    for (let t = 0; t < 40; t++) {
      const b = step * Math.round((a * (0.7 + 0.6 * r.next())) / step);
      const s = discountPrices({ level, a, d, b, p });
      if (b !== a && (a > b) === (s.a < s.b) === trap) return { level, a, d, b, p };
    }
    return null;
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const s = discountPrices(v);
    if (!Number.isInteger(s.a) || !Number.isInteger(s.b)) out.push("Both sale prices are whole pence.");
    if (Math.abs(s.a - s.b) < 100) out.push("The sale prices differ by at least £1.");
    if (v.a === v.b) out.push("The two prices before the sales are different.");
    if (Math.max(v.a, v.b) > 1.45 * Math.min(v.a, v.b)) out.push("The two prices are close (the same item in two shops).");
    if (!itemsFor(v).length) out.push("An item in DISCOUNT_ITEMS has a believable price range holding both prices.");
    return out;
  },
  answer: (v) => { const s = discountPrices(v); return `${s.a < s.b ? "Shop A" : "Shop B"}: ${money(Math.min(s.a, s.b))}`; },
  check: (v) => {
    const a = v.a * 100 - (v.a * 100) / v.d, b = v.b * 100 - (v.b * v.p);
    return `${a < b ? "Shop A" : "Shop B"}: ${money(Math.min(a, b))}`;
  },
  key: (v) => `${v.a}|${v.d}|${v.b}|${v.p}`,
  features: (v): Features => ({ level: v.level, cheaper: discountPrices(v).a < discountPrices(v).b ? "fraction" : "percentage", trap: (v.a > v.b) === (discountPrices(v).a < discountPrices(v).b) ? "dearer first" : "cheaper first" }),
  card(v, template) {
    const fits = itemsFor(v), item = fits.length ? fits[(v.a + v.b + v.d) % fits.length][0] : "item";
    const s = discountPrices(v);
    const ask = `Two shops sell the same ${item}. Shop A: £${v.a}, {1/${v.d}} off in a sale. Shop B: £${v.b}, ${v.p}% off in a sale. In which shop is the sale price lower? Write down the shop and its sale price.`;
    return oneQuestion(template, { ask, full: [line(money(s.a), "", "Shop A:"), line(money(s.b), "", "Shop B:")], answer: line(compareDiscounts.answer(v)) });
  },
  checkTemplate: checkA4Template,
};

/* ---------- SP7.04 two independent events on a tree ---------- */
export type TreeValues = { level: number; /** tenths */ p: number; q: number };
const tenth = (n: number) => frac(n, 10);
export const treeProbability = (v: TreeValues): Fraction => (v.level === 1 ? mul(tenth(v.p), tenth(v.q)) : mul(sub(frac(1), tenth(v.p)), sub(frac(1), tenth(v.q))));
export const independentTree: QuestionFamily<TreeValues> = {
  id: "sp7.04-independent-tree",
  version: 2,
  objective: "SP7.04",
  title: "Both or neither of two independent events",
  levels: [
    { level: 1, name: "Both happen", adds: "Multiply along the branches: P(both) = P(first) × P(second), never add." },
    { level: 2, name: "Neither happens", adds: "Use the 'not' branches, 1 − p each, then multiply along them." },
  ],
  draw(r, level) {
    return { level, p: r.int(1, 9), q: r.int(1, 9) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.p === v.q) out.push("The two probabilities are different.");
    if (v.p === 5 || v.q === 5) out.push("Neither probability is 0.5 (its 'not' branch would be the same).");
    return out;
  },
  answer: (v) => dec(treeProbability(v)),
  check: (v) => {
    const a = v.level === 1 ? v.p : 10 - v.p, b = v.level === 1 ? v.q : 10 - v.q;
    return dec(frac(a * b, 100));
  },
  key: (v) => `${v.level}|${v.p}|${v.q}`,
  features: (v): Features => ({ level: v.level }),
  card(v, template) {
    const ask = `P(A) = ${dec(tenth(v.p))} and P(B) = ${dec(tenth(v.q))}. A and B are independent. Work out the probability that ${v.level === 1 ? "both A and B happen" : "neither A nor B happens"}.`;
    // The multiplication is the taught step, so it is a working line filled only in the answer copy (never printed).
    const working = v.level === 1 ? `${dec(tenth(v.p))} × ${dec(tenth(v.q))}` : `${dec(tenth(10 - v.p))} × ${dec(tenth(10 - v.q))}`;
    return oneQuestion(template, { ask, full: [line(working, "", v.level === 1 ? "P(A and B) =" : "P(not A and not B) =")], answer: line(independentTree.answer(v)) });
  },
  checkTemplate: checkA4Template,
};

/* ---------- GM7.07 isosceles triangle from a ratio ---------- */
export type IsoValues = { level: number; /** apex : one base angle = m : n */ m: number; n: number };
export const apexOf = (v: IsoValues) => (180 * v.m) / (v.m + 2 * v.n);
export const isoscelesRatio: QuestionFamily<IsoValues> = {
  id: "gm7.07-isosceles-ratio",
  version: 1,
  objective: "GM7.07",
  title: "The angles of an isosceles triangle from a ratio",
  levels: [
    { level: 1, name: "Apex to base angle", adds: "The two base angles are equal, so there are m + n + n parts in 180°, never m + n." },
  ],
  draw(r, level) {
    const m = r.int(1, 12), n = r.int(1, 16);
    return gcd(m, n) === 1 && m !== n ? { level, m, n } : null;
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (gcd(v.m, v.n) !== 1) out.push("The ratio is in its simplest form.");
    if (!Number.isInteger(apexOf(v)) || !Number.isInteger((180 * v.n) / (v.m + 2 * v.n))) out.push("Every angle is a whole number of degrees.");
    if (v.m === v.n) out.push("The triangle is not equilateral.");
    return out;
  },
  answer: (v) => String(apexOf(v)),
  check: (v) => String(180 - 2 * ((180 * v.n) / (v.m + 2 * v.n))),
  key: (v) => `${v.m}:${v.n}`,
  features: (v): Features => ({ level: v.level, apex: v.m > v.n ? "big" : "small" }),
  card(v, template) {
    const ask = `Triangle ABC is isosceles with AB = AC. Angle BAC : angle ABC = ${v.m} : ${v.n}. Work out the size of angle BAC.`;
    return oneQuestion(template, { ask, full: [line(`${v.m} + ${v.n} + ${v.n}`, "", "Parts:")], answer: line(isoscelesRatio.answer(v), "°") });
  },
  checkTemplate: checkA4Template,
};

export const MOCK_3F_FAMILIES = [temperatureChange, multiplyDividePowers, compareDiscounts, independentTree, isoscelesRatio] as unknown as QuestionFamily<never>[];
