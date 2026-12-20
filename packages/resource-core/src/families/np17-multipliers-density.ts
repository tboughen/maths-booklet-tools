/**
 * Two NP17 Higher families for problems that chain steps (Year 10, Proportional reasoning):
 *
 * - np17.12-formula-change: NP17.12 Solve complex problems combining understanding of fractions, percentages and/or
 *   ratio. A formula's letters change by percentages; find the percentage change in its value. Edexcel: "W = m²/p.
 *   m increases by 20%, p decreases by 10%: work out the percentage change in W" (June 2026 3H Q11). Pupils add the
 *   percentages; the multipliers must be multiplied, and a squared letter's multiplier squared.
 *   Levels: 1 One letter, squared (y = x²) · 2 Two letters (S = L²/c).
 * - np17.13-density-two: NP17.13 Solve more complex problems involving density. Two solid objects, the density and
 *   volume of one, the density of the other and how their masses compare; find the other's volume (June 2026 3H Q5).
 *   Levels: 1 Equal masses · 2 One mass k times the other.
 *
 * Exact fractions throughout (engine/fraction.ts).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { compare, div, frac, mul, sub, type Fraction } from "../engine/fraction";
import { dec, isShort } from "./np17-review-helpers";
import { checkA4Template, line, oneQuestion } from "./retrieval-helpers";

const F = (n: number, d = 1) => frac(n, d);

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.12-formula-change                                                                                       */
/* ------------------------------------------------------------------------------------------------------------ */

export type FormulaChangeValues = { level: number; /** % change of the squared letter (+ up, − down). */ a: number; /** % change of the divisor (level 2). */ b: number };

const STEPS_A = [-50, -40, -30, -20, -10, 10, 20, 30, 40, 50];
const STEPS_B = [-50, -40, -25, -20, 20, 25, 50, 60, 100];
/** The value's multiplier: (1 + a/100)² ÷ (1 + b/100). */
export const formulaFactor = (v: FormulaChangeValues): Fraction => {
  const m = F(100 + v.a, 100);
  return div(mul(m, m), F(100 + (v.level === 2 ? v.b : 0), 100));
};
const pct = (change: Fraction) => `${dec(change.n < 0 ? mul(change, F(-1)) : change)}%`;
/** "increase" or "decrease": the way the value changes. */
export const formulaWay = (v: FormulaChangeValues) => (compare(formulaFactor(v), F(1)) > 0 ? "increase" : "decrease");

export const formulaChange: QuestionFamily<FormulaChangeValues> = {
  id: "np17.12-formula-change",
  version: 1,
  objective: "NP17.12",
  title: "Percentage change in a formula's value",
  levels: [
    { level: 1, name: "One letter, squared", adds: "y = x²: x's multiplier is squared, never the percentage doubled." },
    { level: 2, name: "Two letters", adds: "S = L²/c: L's multiplier squared, then divided by c's multiplier; percentages are never added." },
  ],
  draw(r, level) {
    return { level, a: r.pick(STEPS_A), b: level === 2 ? r.pick(STEPS_B) : 0 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (!STEPS_A.includes(v.a) || (level === 2 && !STEPS_B.includes(v.b)) || (level === 1 && v.b !== 0)) out.push("Percentages from the level's lists.");
    const change = mul(sub(formulaFactor(v), F(1)), F(100));
    if (!isShort(change, 1)) out.push("The percentage change has at most 1 decimal place.");
    if (change.n === 0) out.push("The value changes.");
    // Adding the percentages (the mistake) must not land on the answer.
    const added = Math.abs(2 * v.a - v.b);
    if (isShort(change, 1) && Number(dec(change.n < 0 ? mul(change, F(-1)) : change).replace(/\s/g, "")) === added) out.push("Adding the percentages gives a different answer.");
    return out;
  },
  answer: (v) => pct(mul(sub(formulaFactor(v), F(1)), F(100))),
  // A second way: start from numbers (x = 10, c = 10), work out the new value and compare.
  check(v) {
    const x0 = F(10), c0 = F(10);
    const before = div(mul(x0, x0), c0);
    const x1 = mul(x0, F(100 + v.a, 100)), c1 = mul(c0, F(100 + (v.level === 2 ? v.b : 0), 100));
    const after = div(mul(x1, x1), c1);
    return pct(mul(div(sub(after, before), before), F(100)));
  },
  key: (v) => `${v.level}|${v.a}|${v.b}`,
  features: (v): Features => ({ level: v.level, way: formulaWay(v) }),
  card(v, template) {
    const said = (n: number) => `${n > 0 ? "increases" : "decreases"} by ${Math.abs(n)}%`;
    const ask = v.level === 1
      ? `y = x^2. The value of x ${said(v.a)}. Work out the percentage ${formulaWay(v)} in the value of y.`
      : `S = {L^2/c}. The value of L ${said(v.a)}. The value of c ${said(v.b)}. Work out the percentage ${formulaWay(v)} in the value of S.`;
    return oneQuestion(template, {
      ask,
      full: [line(dec(formulaFactor(v)), "", "Multiplier for the value:")],
      answer: line(formulaChange.answer(v)),
    });
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.13-density-two                                                                                          */
/* ------------------------------------------------------------------------------------------------------------ */

export type DensityTwoValues = {
  level: number;
  /** Volume of A in cm³. */
  va: number;
  /** Density of A in tenths of g/cm³. */
  da: number;
  /** Density of B in hundredths of g/cm³. */
  db: number;
  /** mass of A = k × mass of B (level 1: k = 1). */
  k: number;
};

const DA = [20, 25, 40, 50, 60, 75, 80, 100, 120, 193];
const DB = [40, 50, 60, 75, 80, 90, 120, 150, 250];
export const densityMassA = (v: DensityTwoValues) => mul(F(v.va), F(v.da, 10));
/** Method 1: mass of A, then B's mass, then B's volume. */
const volumeB = (v: DensityTwoValues) => div(div(densityMassA(v), F(v.k)), F(v.db, 100));

export const densityTwo: QuestionFamily<DensityTwoValues> = {
  id: "np17.13-density-two",
  version: 2,
  objective: "NP17.13",
  title: "Density with two objects",
  levels: [
    { level: 1, name: "Equal masses", adds: "A's mass from its density and volume; B has the same mass, so B's volume = mass ÷ B's density." },
    { level: 2, name: "One mass k times the other", adds: "mass of A = k × mass of B: divide A's mass by k before finding B's volume." },
  ],
  draw(r, level) {
    return { level, va: 5 * r.int(4, 60), da: r.pick(DA), db: r.pick(DB), k: level === 1 ? 1 : r.pick([2, 3, 4, 5]) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level === 1 && v.k !== 1) out.push("Level 1 masses are equal.");
    if (level === 2 && (v.k < 2 || v.k > 5)) out.push("k is from 2 to 5.");
    const vb = volumeB(v);
    if (!isShort(vb, 1)) out.push("B's volume has at most 1 decimal place.");
    if (compare(vb, F(5)) < 0 || compare(vb, F(5000)) > 0) out.push("B's volume is from 5 to 5000 cm³.");
    if (!isShort(densityMassA(v), 1)) out.push("A's mass has at most 1 decimal place.");
    if (v.da * 10 === v.db) out.push("The two densities differ.");
    return out;
  },
  answer: (v) => `${dec(volumeB(v))} cm³`,
  // A second way: B's volume = A's volume × (A's density ÷ B's density) ÷ k.
  check: (v) => `${dec(div(mul(F(v.va), div(F(v.da, 10), F(v.db, 100))), F(v.k)))} cm³`,
  key: (v) => `${v.level}|${v.va}|${v.da}|${v.db}|${v.k}`,
  features: (v): Features => ({ level: v.level, k: v.k }),
  card(v, template) {
    const rel = v.level === 1 ? "Cube A and cube B have the same mass" : `The mass of cube A is ${v.k} times the mass of cube B`;
    return oneQuestion(template, {
      ask: `Cube A has a volume of ${v.va} cm³ and a density of ${dec(F(v.da, 10))} g/cm³. Cube B has a density of ${dec(F(v.db, 100))} g/cm³. ${rel}. Work out the volume of cube B.`,
      full: [line(`${dec(densityMassA(v))}`, "g", "Mass of A ="), line(`${dec(div(densityMassA(v), F(v.k)))}`, "g", "Mass of B =")],
      answer: line(dec(volumeB(v)), "cm³"),
    });
  },
  checkTemplate: checkA4Template,
};

export const NP17_CHAINS = [formulaChange, densityTwo] as unknown as QuestionFamily<never>[];
