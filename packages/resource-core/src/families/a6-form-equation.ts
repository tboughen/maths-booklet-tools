/**
 * a6.09-form-equation: A6.09 Form and solve linear equations from a context, such as angles or perimeter (Year 8,
 * Algebraic proficiency: visualising). The highest-value objective a Year 9 Foundation group has been taught (12 of 17
 * sittings, about 3.6 marks a sitting, only 32% of grade 4 pupils; GCSE topic value, 29 Nov 2026). Edexcel prints a
 * shape with its sides or angles as expressions and the perimeter or the angle sum; pupils form an equation and solve it.
 * The card says it in words so it fits a silent-starter slot.
 *
 * Levels: 1 Perimeter of a triangle (three sides added) · 2 Perimeter of a rectangle (two lengths and two widths) ·
 * 3 Angles in a triangle (they add to 180°) · 4 Angles in a quadrilateral (they add to 360°).
 * Expressions are x, ax or x + b with a from 2 to 4 and b from 1 to 25 (or x − b where every side or angle stays
 * positive). x is a whole number; every side is at most 40 cm and every angle at least 20°.
 *
 * Answer, two ways: solving (total − the numbers) ÷ the number of x's, and putting x = 1, 2, 3 ... into the sum until it
 * makes the total.
 */
import type { Features, QuestionFamily } from "../engine/family";
import { MINUS, NB, checkA4Template, line, oneQuestion } from "./retrieval-helpers";

/** An expression a·x + b. */
export type Term = { a: number; b: number };
export type EquationValues = { level: number; terms: Term[]; x: number };

const KINDS = ["triangle sides", "rectangle", "triangle angles", "quadrilateral angles"] as const;
const it = (s: string) => `*${s}*`;
/** "x", "3x", "x + 4", "2x − 5" in booklet maths text. */
export function expr(t: Term): string {
  const head = t.a === 1 ? it("x") : `${t.a}${it("x")}`;
  // Non-breaking spaces: an expression never breaks across two lines.
  return t.b === 0 ? head : t.b > 0 ? `${head}${NB}+${NB}${t.b}` : `${head}${NB}${MINUS}${NB}${-t.b}`;
}
const at = (t: Term, x: number) => t.a * x + t.b;
/** The perimeter or angle sum: a rectangle counts its length and width twice. */
const totalOf = (v: EquationValues, x: number) => {
  const s = v.terms.reduce((acc, t) => acc + at(t, x), 0);
  return v.level === 2 ? 2 * s : v.level === 3 ? 180 : v.level === 4 ? 360 : s;
};
const sumAt = (v: EquationValues, x: number) => (v.level === 2 ? 2 : 1) * v.terms.reduce((acc, t) => acc + at(t, x), 0);
const given = (v: EquationValues) => (v.level <= 2 ? totalOf(v, v.x) : v.level === 3 ? 180 : 360);
const bracket = (t: Term) => (t.b === 0 ? expr(t) : `(${expr(t)})`);
const listed = (xs: string[]) => `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;

function ask(v: EquationValues): string {
  if (v.level === 1) return `The sides of a triangle are ${listed(v.terms.map((t) => `${bracket(t)}${NB}cm`))}. The perimeter is ${given(v)}${NB}cm. Work out the value of ${it("x")}.`;
  if (v.level === 2) return `A rectangle is ${bracket(v.terms[0])}${NB}cm long and ${bracket(v.terms[1])}${NB}cm wide. The perimeter is ${given(v)}${NB}cm. Work out the value of ${it("x")}.`;
  const shape = v.level === 3 ? "triangle" : "quadrilateral";
  return `The angles in a ${shape} are ${listed(v.terms.map((t) => `${bracket(t)}°`))}. Work out the value of ${it("x")}.`;
}

export const formEquation: QuestionFamily<EquationValues> = {
  id: "a6.09-form-equation",
  version: 1,
  objective: "A6.09",
  title: "Form and solve an equation from a perimeter or angles",
  starterForm: true,
  levels: [
    { level: 1, name: "Perimeter of a triangle", adds: "Three sides as expressions in x and the perimeter: add the sides, then solve." },
    { level: 2, name: "Perimeter of a rectangle", adds: "The length and width as expressions: the perimeter counts each twice." },
    { level: 3, name: "Angles in a triangle", adds: "Three angles as expressions: the total, 180°, is not printed." },
    { level: 4, name: "Angles in a quadrilateral", adds: "Four angles as expressions: the total, 360°, is not printed." },
  ],
  draw(r, level) {
    const n = level === 2 ? 2 : level === 4 ? 4 : 3;
    const term = (): Term => {
      const a = r.chance(0.55) ? 1 : r.int(2, level >= 3 ? 4 : 3);
      const b = a > 1 && r.chance(0.4) ? 0 : (r.chance(level >= 3 ? 0.3 : 0.2) ? -1 : 1) * r.int(1, level >= 3 ? 30 : 9);
      return { a, b };
    };
    const terms = Array.from({ length: n }, term);
    if (level <= 2) return { level, terms, x: r.int(2, 15) };
    // Angles: x is whatever makes the sum right; the draw is refused when it is not a whole number.
    const xs = terms.reduce((s, t) => s + t.a, 0), bs = terms.reduce((s, t) => s + t.b, 0);
    return { level, terms, x: (given({ level, terms, x: 0 }) - bs) / xs };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const n = level === 2 ? 2 : level === 4 ? 4 : 3;
    if (v.terms.length !== n) out.push(`Level ${level} has ${n} expressions.`);
    if (!Number.isInteger(v.x) || v.x < 2) out.push("x is a whole number, at least 2.");
    if (v.terms.some((t) => t.a < 1 || t.a > 4 || !Number.isInteger(t.b))) out.push("Expressions are ax + b with a from 1 to 4.");
    if (!v.terms.some((t) => t.b !== 0)) out.push("At least one expression has a number added or taken away.");
    if (!v.terms.some((t) => t.a > 1)) out.push("At least one expression has more than one x.");
    if (new Set(v.terms.map(expr)).size !== v.terms.length) out.push("The expressions differ.");
    const values = v.terms.map((t) => at(t, v.x));
    if (level <= 2) {
      if (values.some((s) => s < 2 || s > 40)) out.push("Sides from 2 cm to 40 cm.");
      if (level === 1) {
        const [p, q, s] = [...values].sort((a, b) => a - b);
        if (p + q <= s) out.push("The sides make a triangle.");
      }
      if (level === 2 && values[0] <= values[1]) out.push("The length is longer than the width.");
    } else {
      if (values.some((a) => a < 20)) out.push("Every angle is at least 20°.");
      if (level === 3 && values.some((a) => a >= 150)) out.push("Triangle angles stay under 150°.");
      if (level === 4 && values.some((a) => a >= 180)) out.push("Quadrilateral angles stay under 180° (a convex shape).");
      if (v.x > 60) out.push("x is at most 60.");
    }
    if (sumAt(v, v.x) !== given(v)) out.push("The sides or angles make the total.");
    return out;
  },
  // Method 1: (total − the numbers) ÷ the number of x's.
  answer(v) {
    const k = v.level === 2 ? 2 : 1;
    const xs = k * v.terms.reduce((s, t) => s + t.a, 0), bs = k * v.terms.reduce((s, t) => s + t.b, 0);
    return String((given(v) - bs) / xs);
  },
  // Method 2: try x = 1, 2, 3 ... until the sum makes the total.
  check(v) {
    for (let x = 1; x <= 200; x++) if (sumAt(v, x) === given(v)) return String(x);
    return "none";
  },
  key: (v) => `${v.level}|${v.terms.map(expr).join(",")}|${given(v)}`,
  features(v): Features {
    return { kind: KINDS[v.level - 1], minus: v.terms.some((t) => t.b < 0) ? 1 : 0, xs: v.terms.reduce((s, t) => s + t.a, 0) };
  },
  card(v, template) {
    const k = v.level === 2 ? 2 : 1;
    const xs = k * v.terms.reduce((s, t) => s + t.a, 0), bs = k * v.terms.reduce((s, t) => s + t.b, 0);
    const lhs = bs === 0 ? `${xs}${it("x")}` : `${xs}${it("x")} ${bs > 0 ? "+" : MINUS} ${Math.abs(bs)}`;
    return oneQuestion(template, {
      ask: ask(v),
      full: [line(`${lhs} = ${given(v)}`, "", "Equation:")],
      frame: [line(String(given(v)), "", v.level <= 2 ? "Perimeter =" : "Angles add to")],
      answer: line(formEquation.answer(v), "", `${it("x")} =`),
    });
  },
  checkTemplate: checkA4Template,
};

export const A6_EQUATION = [formEquation] as unknown as QuestionFamily<never>[];
