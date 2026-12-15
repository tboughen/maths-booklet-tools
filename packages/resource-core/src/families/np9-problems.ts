/**
 * NP9.14 problem-solving families (Year 7, engine-first, 15 Dec 2026): "Problem solves with fractions, apply to area,
 * perimeter, averages". Card form and number text: ./np9-helpers.ts.
 *
 * np9.14-fraction-shape  A rectangle with mixed-number sides, drawn by the Area and perimeter tool (rectangle preset,
 *                        "not to scale"): its perimeter (add), its area (multiply), a missing side from the area
 *                        (divide by multiplying by the reciprocal) or from the perimeter.
 * np9.14-fraction-mean   The mean of fractions and mixed numbers (add, then divide by how many), and a missing value
 *                        from the mean (mean × how many, take away the others).
 *
 * Every answer is worked out two ways: with exact fractions, and by a second method with whole numbers (a common
 * denominator, or the grid for a product).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { add, div, frac, mul, sub, type Fraction } from "../engine/fraction";
import type { Random } from "../engine/random";
import {
  checkA4Template, diagram, drawMixed, formSentence, fracText, fromParts, gridProduct, isNeatMixed, lcm, line, mixedText, mText, np9Card, toFraction,
  type Item, type Mixed,
} from "./np9-helpers";

const value = (f: Fraction) => f.n / f.d;
/** A length as the Area tool prints it: "5 1/2 m" (the tool stacks a/b; a thin space keeps the whole number apart). */
const toolLength = (m: Mixed, unit: string) => `${m.n === 0 ? m.w : m.w ? `${m.w}\u2009${m.n}/${m.d}` : `${m.n}/${m.d}`} ${unit}`;

/* =================================================================================================================
 * np9.14-fraction-shape
 * ================================================================================================================= */

/** Rectangles with believable sizes: length and width ranges (whole parts) and denominators for each. */
const SHAPES = [
  { name: "garden", unit: "m", l: [5, 11], w: [3, 7], dens: [2, 3, 4] },
  { name: "patio", unit: "m", l: [3, 6], w: [2, 4], dens: [2, 3, 4] },
  { name: "rug", unit: "m", l: [1, 3], w: [1, 2], dens: [2, 3, 4, 5] },
  { name: "notice board", unit: "m", l: [1, 2], w: [0, 1], dens: [2, 3, 4, 5] },
  { name: "photo", unit: "cm", l: [10, 19], w: [6, 13], dens: [2, 4] },
] as const;

export type ShapeValues = { level: number; shape: number; l: Mixed; w: Mixed };
const perimeterOf = (v: ShapeValues) => mul(frac(2), add(toFraction(v.l), toFraction(v.w)));
const areaOf = (v: ShapeValues) => mul(toFraction(v.l), toFraction(v.w));
/** The answer: perimeter, area or the width, by the exact fractions. */
function shapeAnswer(v: ShapeValues): Fraction {
  switch (v.level) {
    case 1: return perimeterOf(v);
    case 2: return areaOf(v);
    case 3: return div(areaOf(v), toFraction(v.l));
    default: return sub(div(perimeterOf(v), frac(2)), toFraction(v.l));
  }
}
/** Second way: whole numbers over a common denominator (the grid for an area). */
function shapeSecond(v: ShapeValues): string {
  const L = toFraction(v.l), W = toFraction(v.w);
  switch (v.level) {
    case 1: { const D = lcm(L.d, W.d); const ln = L.n * (D / L.d), wn = W.n * (D / W.d); return fromParts(ln + wn + ln + wn, D); }
    case 2: { const g = gridProduct(v.l, v.w); return fromParts(g.n, g.d); }
    case 3: { const A = areaOf(v); const E = lcm(A.d, L.d); return fromParts(A.n * (E / A.d), L.n * (E / L.d)); }
    default: return halfPerimeterLess(perimeterOf(v), L);
  }
}
/** Level 4's second way: (perimeter − 2 × length) ÷ 2, worked in whole numbers over 2E. */
function halfPerimeterLess(P: Fraction, L: Fraction): string {
  const E = lcm(P.d, L.d);
  return fromParts(P.n * (E / P.d) - 2 * L.n * (E / L.d), 2 * E);
}

export const fractionShape: QuestionFamily<ShapeValues> = {
  id: "np9.14-fraction-shape",
  version: 1,
  objective: "NP9.14",
  title: "Perimeter and area with fractions",
  levels: [
    { level: 1, name: "Perimeter", adds: "Add the four sides of a rectangle with mixed-number sides (NP9.05)." },
    { level: 2, name: "Area", adds: "Multiply the length by the width: mixed numbers as improper fractions (NP9.09)." },
    { level: 3, name: "A side from the area", adds: "Divide the area by the length, multiplying by the reciprocal (NP9.13)." },
    { level: 4, name: "A side from the perimeter", adds: "Halve the perimeter, then take away the length (NP9.07)." },
  ],
  draw(r: Random, level) {
    const shape = r.int(0, SHAPES.length - 1), s = SHAPES[shape];
    return { level, shape, l: drawMixed(r, s.l[0], s.l[1], s.dens), w: drawMixed(r, s.w[0], s.w[1], s.dens) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const s = SHAPES[v.shape];
    if (!s) return [...out, "No such shape."];
    if (!isNeatMixed(v.l) || !isNeatMixed(v.w)) out.push("Both sides are mixed numbers (or fractions) in their simplest form.");
    if (v.l.w < s.l[0] || v.l.w > s.l[1] || v.w.w < s.w[0] || v.w.w > s.w[1]) out.push(`A believable ${s.name}.`);
    if (value(toFraction(v.w)) >= value(toFraction(v.l)) * 0.85) out.push("The length is clearly longer than the width.");
    if (s.name === "notice board" && (value(toFraction(v.w)) < 0.5 || value(toFraction(v.l)) > 3 * value(toFraction(v.w))))
      out.push("A believable notice board: each side at least half a metre, the length at most 3 times the width.");
    if (v.l.d === v.w.d && level === 1) out.push("Different denominators to add.");
    const a = areaOf(v);
    if (level >= 2 && a.d > 24) out.push("The area's denominator is at most 24.");
    if (level === 3 && toFraction(v.l).n > 40) out.push("The length's improper top is at most 40.");
    const ans = shapeAnswer(v);
    if (ans.d === 1) out.push("The answer is a fraction or mixed number.");
    return out;
  },
  answer: (v) => mixedText(shapeAnswer(v)),
  check: (v) => shapeSecond(v),
  key: (v) => `${v.level}|${v.shape}|${mText(v.l)}|${mText(v.w)}`,
  features(v): Features {
    return { shape: SHAPES[v.shape].name, bottoms: v.l.d === v.w.d ? "same" : "different" };
  },
  card(v, template) {
    const s = SHAPES[v.shape];
    const lab = (id: string, t: string) => ({ id, text: t, state: "value" as const });
    const picture: Item = diagram("area", { preset: "rectangle", labels: [lab("e1", toolLength(v.l, s.unit)), lab("e2", v.level >= 3 ? "w" : toolLength(v.w, s.unit))], settings: { notToScale: true } });
    const ans = shapeAnswer(v);
    const L = toFraction(v.l), W = toFraction(v.w);
    const intro = `The diagram shows a rectangular ${s.name}.`;
    const units = s.unit;
    switch (v.level) {
      case 1:
        return np9Card(template, { ask: `${intro} Work out the perimeter of the ${s.name}. ${formSentence(ans)}`, picture, full: [line(mixedText(add(L, W)), units, "Length + width =")], frame: "Perimeter = the four sides added.", answer: line(mixedText(ans), units, "Perimeter =") });
      case 2:
        return np9Card(template, { ask: `${intro} Work out the area of the ${s.name}. ${formSentence(ans)}`, picture, full: [line(`${fracText(L)} × ${fracText(W)}`, "", "Length × width =")], frame: "Area of a rectangle = length × width.", answer: line(mixedText(ans), `${units}²`, "Area =") });
      case 3: {
        const A = areaOf(v);
        return np9Card(template, {
          ask: `${intro} Its area is ${mixedText(A)}\u00a0${units}². Work out the width, w. ${formSentence(ans)}`,
          picture,
          full: [line(`${fracText(A)} ÷ ${fracText(L)}`, "", "w ="), line(`${fracText(A)} × ${fracText(frac(L.d, L.n))}`, "", "=")],
          frame: "Width = area ÷ length.",
          answer: line(mixedText(ans), units, "w ="),
        });
      }
      default: {
        const P = perimeterOf(v);
        return np9Card(template, {
          ask: `${intro} Its perimeter is ${mixedText(P)}\u00a0${units}. Work out the width, w. ${formSentence(ans)}`,
          picture,
          full: [line(mixedText(div(P, frac(2))), units, "Length + width =")],
          frame: "Half the perimeter is the length + the width.",
          answer: line(mixedText(ans), units, "w ="),
        });
      }
    }
  },
  checkTemplate: checkA4Template,
};

/* =================================================================================================================
 * np9.14-fraction-mean
 * ================================================================================================================= */

/** Things with believable sizes; level 1 is plain numbers. */
const MEAN_THINGS = [
  { plural: "parcels", one: "parcel", unit: (_f: Fraction) => "kg", w: [0, 4], dens: [2, 4, 8], what: "mass", whats: "masses", verb: "weigh" },
  { plural: "planks of wood", one: "plank", unit: (_f: Fraction) => "m", w: [1, 3], dens: [2, 3, 4], what: "length", whats: "lengths", verb: "are" },
  { plural: "bottles", one: "bottle", unit: (f: Fraction) => (value(f) > 1 ? "litres" : "litre"), w: [0, 2], dens: [2, 4], what: "amount of water", whats: "amounts of water", verb: "hold" },
] as const;
const WORDS = ["", "One", "Two", "Three", "Four"];

/** The values; at level 3 the last is the one to find. thing −1 is plain numbers (level 1). */
export type MeanValues = { level: number; thing: number; vals: Mixed[] };
const fs = (v: MeanValues) => v.vals.map(toFraction);
const total = (v: MeanValues) => fs(v).reduce(add, frac(0));
const meanOf = (v: MeanValues) => div(total(v), frac(v.vals.length));
const meanAnswer = (v: MeanValues) => (v.level === 3 ? fs(v)[v.vals.length - 1] : meanOf(v));
/** Second way: every value over the common denominator, whole-number tops added. */
function meanSecond(v: MeanValues): string {
  const D = v.vals.reduce((d, m) => lcm(d, m.d), 1);
  const tops = fs(v).map((f) => f.n * (D / f.d));
  const sum = tops.reduce((a, b) => a + b, 0);
  if (v.level !== 3) return fromParts(sum, D * v.vals.length);
  // The mean as given, times how many, take away the others: over D × n so the mean's own denominator fits.
  const M = meanOf(v), n = v.vals.length;
  const E = lcm(D, M.d);
  const others = tops.slice(0, -1).reduce((a, b) => a + b, 0) * (E / D);
  return fromParts(M.n * (E / M.d) * n - others, E);
}
const list = (xs: string[]) => (xs.length === 1 ? xs[0] : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export const fractionMean: QuestionFamily<MeanValues> = {
  id: "np9.14-fraction-mean",
  version: 1,
  objective: "NP9.14",
  title: "The mean of fractions",
  levels: [
    { level: 1, name: "Mean of fractions", adds: "Add two or three proper fractions with different denominators, then divide by how many (NP9.03)." },
    { level: 2, name: "Mean of mixed numbers", adds: "Three or four masses, lengths or amounts: add the mixed numbers, then divide by how many." },
    { level: 3, name: "A missing value", adds: "The mean and all but one value are given: the mean × how many is the total; take away the others." },
  ],
  draw(r, level) {
    if (level === 1) return { level, thing: -1, vals: Array.from({ length: r.chance(0.6) ? 2 : 3 }, () => drawMixed(r, 0, 0, [2, 3, 4, 5, 6, 7, 8, 9, 10, 12])) };
    const thing = r.int(0, MEAN_THINGS.length - 1), t = MEAN_THINGS[thing];
    const n = r.chance(0.6) ? 3 : 4;
    return { level, thing, vals: Array.from({ length: n }, () => drawMixed(r, t.w[0], t.w[1], t.dens)) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (!v.vals.every(isNeatMixed)) out.push("Every value is a fraction or mixed number in its simplest form.");
    const keys = new Set(v.vals.map(mText));
    if (keys.size !== v.vals.length) out.push("The values are all different.");
    if (level === 1) {
      if (v.vals.length < 2 || v.vals.length > 3 || v.thing !== -1 || v.vals.some((m) => m.w !== 0)) out.push("Level 1 is two or three proper fractions.");
      if (new Set(v.vals.map((m) => m.d)).size !== v.vals.length) out.push("Different denominators.");
      if (v.vals.reduce((d, m) => lcm(d, m.d), 1) > 24) out.push("The common denominator is at most 24.");
      if (meanOf(v).d > 40) out.push("The mean's denominator is at most 40.");
    } else {
      const t = MEAN_THINGS[v.thing];
      if (!t) return [...out, "No such thing."];
      if (v.vals.length < 3 || v.vals.length > 4) out.push("Three or four values.");
      if (v.vals.some((m) => m.w < t.w[0] || m.w > t.w[1])) out.push(`Believable ${t.plural}.`);
      if (v.vals.some((m) => value(toFraction(m)) < 0.25)) out.push("Nothing under a quarter.");
      if (v.vals.reduce((d, m) => lcm(d, m.d), 1) > 24) out.push("The common denominator is at most 24.");
      const M = meanOf(v);
      if (M.d === 1) out.push("The mean is a fraction or mixed number.");
      if (level === 2 && M.d > 24) out.push("The mean's denominator is at most 24.");
      if (level === 3 && M.d > 12) out.push("The given mean's denominator is at most 12.");
    }
    return out;
  },
  answer: (v) => mixedText(meanAnswer(v)),
  check: (v) => meanSecond(v),
  // The order of the values never changes the mean (level 3's last value is the one to find, so it stays last).
  key: (v) => `${v.level}|${v.thing}|${v.level === 3 ? [...v.vals.slice(0, -1).map(mText).sort(), mText(v.vals[v.vals.length - 1])].join(",") : v.vals.map(mText).sort().join(",")}`,
  features(v): Features {
    return { thing: v.thing < 0 ? "numbers" : MEAN_THINGS[v.thing].one, count: v.vals.length };
  },
  card(v, template) {
    const ans = meanAnswer(v);
    const n = v.vals.length;
    if (v.level === 1) {
      const xs = list(v.vals.map(mText));
      return np9Card(template, {
        ask: `Work out the mean of ${xs}. ${formSentence(ans)}`,
        part: xs,
        full: [line(mixedText(total(v)), "", "Total =")],
        frame: "Mean = total ÷ how many.",
        answer: line(mixedText(ans), "", "Mean ="),
      });
    }
    const t = MEAN_THINGS[v.thing];
    const with_ = (f: Fraction) => `${mixedText(f)}\u00a0${t.unit(f)}`;
    const shown = fs(v).map(with_);
    if (v.level === 2) {
      const ask = v.thing === 2
        ? `${WORDS[n]} bottles hold ${list(shown)} of water. Work out the mean amount of water in a bottle.`
        : `The ${t.whats} of ${n} ${t.plural} are ${list(shown)}. Work out the mean ${t.what}.`;
      return np9Card(template, { ask: `${ask} ${formSentence(ans)}`, full: [line(mixedText(total(v)), t.unit(total(v)), "Total =")], frame: "Mean = total ÷ how many.", answer: line(mixedText(ans), t.unit(ans)) });
    }
    const M = meanOf(v);
    const others = list(shown.slice(0, -1));
    const ask = v.thing === 2
      ? `The mean amount of water in ${n} bottles is ${with_(M)}. ${WORDS[n - 1]} of the bottles hold ${others}. Work out the amount of water in the other bottle.`
      : `The mean ${t.what} of ${n} ${t.plural} is ${with_(M)}. ${WORDS[n - 1]} of the ${t.plural} ${t.verb} ${others}. Work out the ${t.what} of the other ${t.one}.`;
    return np9Card(template, {
      ask: `${ask} ${formSentence(ans)}`,
      full: [line(mixedText(mul(M, frac(n))), t.unit(mul(M, frac(n))), `Total of all ${n} =`)],
      frame: "Total = mean × how many.",
      answer: line(mixedText(ans), t.unit(ans)),
    });
  },
  checkTemplate: checkA4Template,
};

export const NP9_PROBLEMS = [fractionShape, fractionMean] as unknown as QuestionFamily<never>[];
