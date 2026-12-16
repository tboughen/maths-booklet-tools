/**
 * NP9 calculation families (Year 7, engine-first NP9.13, 15 Dec 2026). Card form and number text: ./np9-helpers.ts.
 *
 * np9.09-mixed-calculate  NP9.09 (NP9.05, NP9.07) Add, subtract and multiply mixed numbers: retrieval for the NP9.13
 *                         and NP9.14 check ins.
 * np9.13-reciprocal       NP9.13 (NP9.11) The steps before dividing: a reciprocal, a mixed number as an improper
 *                         fraction, the reciprocal of a mixed number.
 * np9.13-divide-mixed     NP9.13 (NP9.10 to NP9.12) Divide by multiplying by the reciprocal: proper ÷ proper, mixed ÷
 *                         proper, mixed ÷ mixed (with and without cancelling), working backwards, how many pieces.
 *
 * Every answer is worked out two ways: with exact fractions (engine/fraction.ts), and by a second method written with
 * whole numbers (wholes and parts separately, the grid for products, a common denominator for division).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { add, div, frac, mul, sub, type Fraction } from "../engine/fraction";
import {
  NAMES, checkA4Template, drawMixed, formSentence, fracText, fromParts, gcd, gridProduct, isNeatMixed, lcm, line, mText, mixedText, np9Card, toFraction,
  type Mixed,
} from "./np9-helpers";

const isWholeF = (f: Fraction) => f.d === 1;
const RECIPROCAL_FRAME = "Write mixed numbers as improper fractions. Dividing by a fraction is the same as multiplying by its reciprocal.";

/* =================================================================================================================
 * np9.09-mixed-calculate
 * ================================================================================================================= */

export type CalcValues = { level: number; a: Mixed; b: Mixed };
const CALC_OP: Record<number, "+" | "−" | "×"> = { 1: "+", 2: "−", 3: "×" };
const calcExact = (v: CalcValues): Fraction => {
  const a = toFraction(v.a), b = toFraction(v.b);
  return v.level === 1 ? add(a, b) : v.level === 2 ? sub(a, b) : mul(a, b);
};
/** Second way: wholes and fractions separately (carrying or borrowing a whole), or the grid for a product. */
function calcSecond(v: CalcValues): string {
  if (v.level === 3) { const g = gridProduct(v.a, v.b); return fromParts(g.n, g.d); }
  const L = lcm(v.a.d, v.b.d);
  const na = v.a.n * (L / v.a.d), nb = v.b.n * (L / v.b.d);
  if (v.level === 1) return fromParts((v.a.w + v.b.w) * L + na + nb, L);
  // Subtract: borrow a whole when the first fraction is smaller.
  const borrow = na < nb ? 1 : 0;
  const wholes = v.a.w - v.b.w - borrow, part = na + borrow * L - nb;
  return fromParts(wholes * L + part, L);
}

export const mixedCalculate: QuestionFamily<CalcValues> = {
  id: "np9.09-mixed-calculate",
  version: 1,
  objective: "NP9.09",
  title: "Add, subtract and multiply mixed numbers",
  levels: [
    { level: 1, name: "Add mixed numbers", adds: "Two mixed numbers with different denominators added (NP9.05): 2{1/3} + 1{3/4}." },
    { level: 2, name: "Subtract mixed numbers", adds: "Two mixed numbers with different denominators subtracted (NP9.07), some needing a whole changed into the fraction." },
    { level: 3, name: "Multiply mixed numbers", adds: "Two mixed numbers multiplied as improper fractions (NP9.09): 1{1/2} × 2{2/3}." },
  ],
  draw(r, level) {
    if (level === 3) return { level, a: drawMixed(r, 1, 3, [2, 3, 4, 5, 6]), b: drawMixed(r, 1, 3, [2, 3, 4, 5, 6]) };
    const dens = [2, 3, 4, 5, 6, 8, 9, 10, 12];
    return { level, a: drawMixed(r, level === 2 ? 2 : 1, level === 2 ? 7 : 5, dens), b: drawMixed(r, 1, level === 2 ? 4 : 5, dens) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (!isNeatMixed(v.a) || !isNeatMixed(v.b)) out.push("Both numbers are mixed numbers in their simplest form.");
    if (v.a.d === v.b.d && level < 3) out.push("Different denominators.");
    if (level < 3 && lcm(v.a.d, v.b.d) > 24) out.push("The common denominator is at most 24.");
    const ans = calcExact(v);
    if (ans.n <= 0) out.push("The answer is positive.");
    if (level === 2 && ans.n > 0 && ans.n < ans.d) out.push("The answer is at least 1.");
    if (level === 3 && ans.d > 30) out.push("The answer's denominator is at most 30.");
    if (level === 3 && v.a.w === v.b.w && v.a.n === v.b.n && v.a.d === v.b.d) out.push("Two different numbers.");
    return out;
  },
  answer: (v) => mixedText(calcExact(v)),
  check: (v) => calcSecond(v),
  key: (v) => `${v.level}|${mText(v.a)}|${mText(v.b)}`,
  features(v): Features {
    if (v.level === 3) return { op: "×", cancel: gcd(toFraction(v.a).n, toFraction(v.b).d) > 1 || gcd(toFraction(v.b).n, toFraction(v.a).d) > 1 ? "yes" : "no" };
    const L = lcm(v.a.d, v.b.d);
    const na = v.a.n * (L / v.a.d), nb = v.b.n * (L / v.b.d);
    const step = v.level === 1 ? (na + nb >= L ? "carry" : "no carry") : na < nb ? "borrow" : "no borrow";
    return { op: CALC_OP[v.level], step, bottoms: L === v.a.d * v.b.d ? "product" : "lcm" };
  },
  card(v, template) {
    const op = CALC_OP[v.level];
    const sum = `${mText(v.a)} ${op} ${mText(v.b)}`;
    const ans = calcExact(v);
    return np9Card(template, {
      ask: `Work out ${sum}. ${formSentence(ans)}`,
      part: sum,
      full: [line(`${fracText(toFraction(v.a))} ${op} ${fracText(toFraction(v.b))}`, "", "=")],
      frame: "Write each mixed number as an improper fraction first.",
      answer: line(mixedText(ans)),
    });
  },
  checkTemplate: checkA4Template,
};

/* =================================================================================================================
 * np9.13-reciprocal
 * ================================================================================================================= */

/** Level 1: a fraction p/q (q 1 for a whole number). Levels 2 and 3: a mixed number. */
export type ReciprocalValues = { level: number; p: number; q: number; m: Mixed };
const recipOf = (v: ReciprocalValues): Fraction => (v.level === 1 ? frac(v.p, v.q) : toFraction(v.m));

export const reciprocal: QuestionFamily<ReciprocalValues> = {
  id: "np9.13-reciprocal",
  version: 1,
  objective: "NP9.13",
  title: "Reciprocals and improper fractions",
  levels: [
    { level: 1, name: "Reciprocal of a fraction", adds: "Turn a fraction or a whole number upside down: the reciprocal of {3/5} is {5/3}, of 4 is {1/4} (NP9.11)." },
    { level: 2, name: "Mixed to improper", adds: "Write a mixed number as an improper fraction: 2{3/4} = {11/4}." },
    { level: 3, name: "Reciprocal of a mixed number", adds: "Change to an improper fraction first, then turn it upside down: the reciprocal of 2{3/4} is {4/11}." },
  ],
  draw(r, level) {
    if (level === 1) {
      if (r.chance(0.15)) return { level, p: r.int(2, 12), q: 1, m: { w: 0, n: 0, d: 1 } };
      const q = r.int(2, 12);
      return { level, p: r.int(2, 15), q, m: { w: 0, n: 0, d: 1 } };
    }
    return { level, p: 0, q: 0, m: drawMixed(r, 1, level === 2 ? 9 : 6, [2, 3, 4, 5, 6, 7, 8, 9, 10, 12]) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level === 1) {
      if (gcd(v.p, v.q) !== 1) out.push("The fraction is in its simplest form.");
      if (v.p === v.q) out.push("Not 1.");
      if (v.p < 2) out.push("The top is at least 2 (the reciprocal is not a whole number).");
    } else {
      if (!isNeatMixed(v.m) || v.m.w < 1) out.push("A mixed number in its simplest form.");
      if (toFraction(v.m).n > 80) out.push("The improper fraction's top is at most 80.");
    }
    return out;
  },
  answer(v) {
    const f = recipOf(v);
    return v.level === 2 ? fracText(f) : fracText(frac(f.d, f.n));
  },
  // Second way: the improper top is wholes × bottom + top, and a reciprocal is 1 ÷ the number.
  check(v) {
    if (v.level === 2) return `{${v.m.w * v.m.d + v.m.n}/${v.m.d}}`;
    return fracText(div(frac(1), recipOf(v)));
  },
  key: (v) => (v.level === 1 ? `${v.level}|${v.p}/${v.q}` : `${v.level}|${mText(v.m)}`),
  features(v): Features {
    if (v.level === 1) return { kind: v.q === 1 ? "whole" : v.p < v.q ? "proper" : "improper" };
    return { bottom: v.m.d <= 5 ? "small" : "large" };
  },
  card(v, template) {
    const shown = v.level === 1 ? (v.q === 1 ? String(v.p) : `{${v.p}/${v.q}}`) : mText(v.m);
    const ans = reciprocal.answer(v);
    if (v.level === 2) return np9Card(template, { ask: `Write ${shown} as an improper fraction.`, part: shown, answer: line(ans) });
    return np9Card(template, {
      ask: `Write down the reciprocal of ${shown}.`,
      part: shown,
      full: v.level === 3 ? [line(fracText(toFraction(v.m)), "", `${shown} =`)] : undefined,
      frame: v.level === 3 ? "Write it as an improper fraction first." : undefined,
      answer: line(ans),
    });
  },
  checkTemplate: checkA4Template,
};

/* =================================================================================================================
 * np9.13-divide-mixed
 * ================================================================================================================= */

/** Things cut or shared into equal amounts (level 6): the whole, the piece and the count all believable. */
const CONTEXTS = [
  { whole: (t: string) => `A roll of ribbon is ${t}\u00a0m long.`, piece: (p: string) => `It is cut into pieces that are each ${p}\u00a0m long.`, ask: "How many pieces are there?", word: "pieces", dens: [2, 3, 4], piece0: [0, 1], max: 20 },
  { whole: (t: string) => `A plank of wood is ${t}\u00a0m long.`, piece: (p: string) => `It is cut into shelves that are each ${p}\u00a0m long.`, ask: "How many shelves are there?", word: "shelves", dens: [2, 3, 4], piece0: [0, 1], max: 6 },
  { whole: (t: string) => `A bag holds ${t}\u00a0kg of flour.`, piece: (p: string) => `Each loaf of bread uses ${p}\u00a0kg of flour.`, ask: "How many loaves can be made with all the flour?", word: "loaves", dens: [2, 4, 8], piece0: [0, 0], max: 5 },
  { whole: (t: string) => `A jug holds ${t}\u00a0litres of juice.`, piece: (p: string) => `Each glass holds ${p}\u00a0litre.`, ask: "How many glasses can be filled?", word: "glasses", dens: [3, 4, 5], piece0: [0, 0], max: 4 },
  { whole: (t: string) => `A film festival lasts ${t}\u00a0hours.`, piece: (p: string) => `Each film lasts ${p}\u00a0hours.`, ask: "How many films can be shown, one after another?", word: "films", dens: [2, 4], piece0: [1, 2], max: 16 },
] as const;

/** a ÷ b, and for level 5 a name; for level 6 a context and the count of pieces. */
export type DivideValues = { level: number; a: Mixed; b: Mixed; who: number; ctx: number };
const dividend = (v: DivideValues) => toFraction(v.a);
const divisor = (v: DivideValues) => toFraction(v.b);
/** Level 5 gives the product a × b and asks for a. */
const product = (v: DivideValues) => mul(toFraction(v.a), toFraction(v.b));
/** The calculation the pupil does: top ÷ bottom. */
const calc = (v: DivideValues): [Fraction, Fraction] => (v.level === 5 ? [product(v), divisor(v)] : v.level === 6 ? [mul(toFraction(v.a), toFraction(v.b)), divisor(v)] : [dividend(v), divisor(v)]);
const quotient = (v: DivideValues) => { const [t, b] = calc(v); return div(t, b); };
/** Second way: both over a common denominator, then divide the tops (whole numbers). */
const byCommonDenominator = (v: DivideValues) => { const [t, b] = calc(v); const L = lcm(t.d, b.d); return fromParts(t.n * (L / t.d), b.n * (L / b.d)); };
const crossCancels = (v: DivideValues) => { const [t, b] = calc(v); return gcd(t.n, b.n) > 1 || gcd(t.d, b.d) > 1; };

export const divideMixed: QuestionFamily<DivideValues> = {
  id: "np9.13-divide-mixed",
  version: 1,
  objective: "NP9.13",
  title: "Divide mixed numbers",
  levels: [
    { level: 1, name: "Proper ÷ proper", adds: "Multiply by the reciprocal of the second fraction (NP9.10): {3/4} ÷ {2/5} = {3/4} × {5/2}." },
    { level: 2, name: "Mixed ÷ proper", adds: "The first number is a mixed number: write it as an improper fraction first (NP9.12)." },
    { level: 3, name: "Mixed ÷ mixed", adds: "Both are mixed numbers; nothing cancels, and the answer is written as a mixed number." },
    { level: 4, name: "Mixed ÷ mixed, cancelling", adds: "Both are mixed numbers and the fractions cancel before (or after) multiplying." },
    { level: 5, name: "Work backwards", adds: "A number times a mixed number makes a given mixed number: divide to find the number." },
    { level: 6, name: "How many pieces", adds: "How many equal pieces (glasses, loaves, films) fit: a mixed number divided by a fraction or mixed number." },
  ],
  draw(r, level) {
    const who = r.int(0, NAMES.length - 1);
    switch (level) {
      case 1: return { level, a: drawMixed(r, 0, 0, [2, 3, 4, 5, 6, 7, 8, 9, 10]), b: drawMixed(r, 0, 0, [2, 3, 4, 5, 6, 7, 8, 9, 10]), who, ctx: 0 };
      case 2: return { level, a: drawMixed(r, 1, 4, [2, 3, 4, 5, 6, 8]), b: drawMixed(r, 0, 0, [2, 3, 4, 5, 6, 7, 8, 9]), who, ctx: 0 };
      case 3: return { level, a: drawMixed(r, 1, 4, [2, 3, 4, 5, 6]), b: drawMixed(r, 1, 3, [2, 3, 4, 5, 6]), who, ctx: 0 };
      case 4: return { level, a: drawMixed(r, 1, 6, [2, 3, 4, 5, 6, 8, 9]), b: drawMixed(r, 1, 4, [2, 3, 4, 5, 6, 8]), who, ctx: 0 };
      case 5: return { level, a: drawMixed(r, r.chance(0.25) ? 0 : 1, 4, [2, 3, 4, 5, 6]), b: drawMixed(r, 1, 3, [2, 3, 4, 5]), who, ctx: 0 };
      default: {
        // a is the count of pieces (a whole number), b the piece: the whole is their product.
        const ctx = r.int(0, CONTEXTS.length - 1), c = CONTEXTS[ctx];
        const b = drawMixed(r, c.piece0[0], c.piece0[1], c.dens);
        return { level, a: { w: r.int(3, 12), n: 0, d: 1 }, b, who, ctx };
      }
    }
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (!isNeatMixed(v.b)) out.push("The divisor is a fraction or mixed number in its simplest form.");
    const [t, b] = calc(v);
    const q = quotient(v);
    if (level === 6) {
      const c = CONTEXTS[v.ctx];
      if (!c) return [...out, "No such context."];
      if (v.a.n !== 0 || v.a.w < 3 || v.a.w > 12) out.push("Between 3 and 12 pieces.");
      if (isWholeF(t)) out.push("The whole amount is a mixed number.");
      if (t.n / t.d > c.max) out.push(`The whole is at most ${c.max}.`);
      if (b.n / b.d < (v.ctx === 4 ? 1.25 : v.ctx === 1 ? 0.5 : 0.2)) out.push("Believable pieces: films 1{1/4} hours or more, shelves {1/2} m or more.");
      if (v.ctx === 4 && b.n / b.d > 2.5) out.push("Films at most 2{1/2} hours.");
      if (v.ctx === 1 && b.n / b.d > 1.5) out.push("Shelves at most 1{1/2} m.");
      if (v.ctx === 2 && (b.n / b.d < 0.25 || b.n / b.d > 0.75)) out.push("A loaf uses {1/4} to {3/4} kg of flour.");
      if (v.ctx === 3 && b.n / b.d > 0.5) out.push("A glass holds at most {1/2} litre.");
      if (t.n / t.d < 1) out.push("The whole is more than 1 (a jug at least 1 litre, a roll of ribbon at least 1 m).");
      return out;
    }
    if (!isNeatMixed(v.a)) out.push("The first number is a fraction or mixed number in its simplest form.");
    if (level === 1 && (v.a.w || v.b.w)) out.push("Level 1 divides proper fractions.");
    if (level === 2 && (!v.a.w || v.b.w)) out.push("Level 2 divides a mixed number by a proper fraction.");
    if ((level === 3 || level === 4) && (!v.a.w || !v.b.w)) out.push("Both numbers are mixed numbers.");
    if (v.a.w === v.b.w && v.a.n === v.b.n && v.a.d === v.b.d) out.push("Two different numbers.");
    if (q.n === q.d) out.push("The answer is not 1.");
    if (level === 3 && crossCancels(v)) out.push("Nothing cancels at level 3.");
    if (level === 4 && !crossCancels(v)) out.push("Something cancels at level 4.");
    if ((level === 3 || level === 4) && q.n < q.d && v.a.w <= v.b.w) out.push("Mostly answers bigger than 1: the first number is bigger.");
    if (q.d > (level === 1 ? 40 : 30)) out.push("The answer's denominator is at most 30 (40 at level 1).");
    if (q.n / q.d > 15) out.push("The answer is at most 15.");
    if (level === 2 && t.n * b.d > 300) out.push("Products stay small.");
    if (level === 5) {
      if (isWholeF(t) || t.n < t.d) out.push("The given answer is a mixed number.");
      if (t.d > 24) out.push("The given answer's denominator is at most 24.");
      if (isWholeF(q)) out.push("The number found is a fraction or mixed number.");
    }
    return out;
  },
  answer: (v) => mixedText(quotient(v)),
  check: (v) => byCommonDenominator(v),
  key: (v) => `${v.level}|${mText(v.a)}|${mText(v.b)}|${v.level === 6 ? v.ctx : ""}`,
  features(v): Features {
    const q = quotient(v);
    if (v.level === 6) return { context: CONTEXTS[v.ctx].word, piece: v.b.w ? "mixed" : "proper" };
    if (v.level === 5) return { found: v.a.w ? "mixed" : "proper", name: NAMES[v.who] };
    return { answer: isWholeF(q) ? "whole" : q.n > q.d ? "mixed" : "proper", cancel: crossCancels(v) ? "yes" : "no" };
  },
  card(v, template) {
    const [t, b] = calc(v);
    const q = quotient(v);
    const full = [
      ...(v.level === 1 ? [] : [line(`${fracText(t)} ÷ ${fracText(b)}`, "", "=")]),
      line(`${fracText(t)} × ${fracText(frac(b.d, b.n))}`, "", "="),
    ];
    if (v.level === 6) {
      const c = CONTEXTS[v.ctx];
      return np9Card(template, {
        ask: `${c.whole(mixedText(t))} ${c.piece(mixedText(b))} ${c.ask}`,
        full,
        frame: RECIPROCAL_FRAME,
        answer: line(mixedText(q), c.word),
      });
    }
    if (v.level === 5) {
      const name = NAMES[v.who];
      return np9Card(template, {
        ask: `${name} multiplies a number by ${mixedText(b)}. The answer is ${mixedText(t)}. What number did ${name} start with? ${formSentence(q)}`,
        full,
        frame: RECIPROCAL_FRAME,
        answer: line(mixedText(q)),
      });
    }
    const sum = `${mixedText(t)} ÷ ${mixedText(b)}`;
    return np9Card(template, {
      ask: `Work out ${sum}. ${formSentence(q)}`,
      part: sum,
      full,
      frame: v.level === 1 ? "Dividing by a fraction is the same as multiplying by its reciprocal." : RECIPROCAL_FRAME,
      answer: line(mixedText(q)),
    });
  },
  checkTemplate: checkA4Template,
};

export const NP9_FRACTIONS = [mixedCalculate, reciprocal, divideMixed] as unknown as QuestionFamily<never>[];
