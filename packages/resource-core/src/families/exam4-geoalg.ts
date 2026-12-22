/**
 * Exam-first geometry and algebra families, batch 4 (20 Dec 2026; ./exam-helpers.ts). The exam parts each family
 * copies are named on it. Lengths and shapes are text unless a tool draws them; answers that need rounding say so on
 * the card, and values close to a rounding boundary are refused.
 */
import type { Features } from "../engine/family";
import { answerText, div, frac, mul, sub, type Fraction } from "../engine/fraction";
import { alg } from "./a4-helpers";
import { decimalOf, examFamily, line, longDivide, NB, num, signed, type Shown } from "./exam-helpers";
import { dec } from "./np17-review-helpers";

const oneDp = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
const nearBoundary = (x: number, dp: number) => Math.abs((((x * 10 ** dp) % 1) + 1) % 1 - 0.5) < 0.05;
const value = (f: Fraction) => f.n / f.d;

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm16.03-vector-scalar: GM16.03 Multiply a vector by a scalar (Year 10). Exam parts: JUN 2019 2F Q29 (a − 2b as a
 * column vector), MOCK SET 02 3F Q20a / 3H Q4a (2a + 3b), JUN 2018 2H Q10a (−2a).
 * Answer, two ways: each component times its scalar, then added; and the vectors added one copy at a time.
 */
type VecValues = { level: number; a: [number, number]; b: [number, number]; k: number; m: number };
const vec = (x: number, y: number) => `[${signed(x)};${signed(y)}]`;
export const vectorScalar = examFamily<VecValues>({
  id: "gm16.03-vector-scalar",
  version: 1,
  objective: "GM16.03",
  title: "Column vectors: multiplying by a scalar",
  starterForm: true,
  levels: [
    { level: 1, name: "A scalar times a vector", adds: "Write a multiple such as 3**a** or −2**a** as a column vector." },
    { level: 2, name: "Add two multiples", adds: "Write k**a** + m**b** as a column vector." },
    { level: 3, name: "Take away a multiple", adds: "Write k**a** − m**b** as a column vector, with negative numbers in the answer." },
  ],
  draw(r, level) {
    const c = () => r.pick([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]);
    return { level, a: [c(), c()], b: [c(), c()], k: level === 1 ? r.pick([-3, -2, 2, 3, 4, 5]) : r.int(1, 4), m: level === 1 ? 0 : r.int(1, 4) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level > 1 && v.k === 1 && v.m === 1) out.push("At least one multiple is not 1.");
    if (level > 1 && v.a[0] === v.b[0] && v.a[1] === v.b[1]) out.push("Two different vectors.");
    const ans = vecOf(v);
    if (ans.some((x) => x === 0)) out.push("No zero component in the answer.");
    if (level === 3 && !ans.some((x) => x < 0)) out.push("A negative component in the answer.");
    if (ans.some((x) => Math.abs(x) > 30)) out.push("Components up to 30.");
    return out;
  },
  answer: (v) => { const [x, y] = vecOf(v); return vec(x, y); },
  check(v) {
    // One copy at a time.
    let x = 0, y = 0;
    const s = Math.sign(v.k);
    for (let i = 0; i < Math.abs(v.k); i++) { x += s * v.a[0]; y += s * v.a[1]; }
    const t = v.level === 3 ? -1 : 1;
    for (let i = 0; i < v.m; i++) { x += t * v.b[0]; y += t * v.b[1]; }
    return vec(x, y);
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.k}|${v.m}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const mult = (k: number, name: string) => `${k === 1 ? "" : k === -1 ? "−" : signed(k)}**${name}**`;
    if (v.level === 1) return { ask: `**a** = ${vec(...v.a)}. Write ${mult(v.k, "a")} as a column vector.`, answer: line(vectorScalar.answer(v)) };
    const expr = `${mult(v.k, "a")} ${v.level === 3 ? "−" : "+"} ${mult(v.m, "b")}`;
    return { ask: `**a** = ${vec(...v.a)} and **b** = ${vec(...v.b)}. Write ${expr} as a column vector.`, answer: line(vectorScalar.answer(v)) };
  },
});
function vecOf(v: VecValues): [number, number] {
  const t = v.level === 3 ? -1 : 1;
  return [v.k * v.a[0] + t * v.m * v.b[0], v.k * v.a[1] + t * v.m * v.b[1]];
}

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm14.10-scale-factors: GM14.10 Move freely between scale factors for length, area and volume (Year 10). Exam parts:
 * MOCK SET 02 3H Q15 (volume factor 8 to length 2 to area 4), JUN 2018 3H Q13 (an area ratio to a volume), JUN 2019 2H
 * Q9b (an area multiplier back to a length).
 * Answer, two ways: the length scale factor k, then k² and k³ as fractions; and k found by trying fractions p/q until
 * the given ratio matches, then the amount multiplied by k one factor at a time.
 */
/** m: the multiple of q^n and p^n printed as the surface areas (level 2) or volumes (level 3). */
type SfValues = { level: number; p: number; q: number; base: number; m: number; ctx: number };
const SOLIDS = ["cylinders", "cones", "bottles", "cuboids"] as const;
export const scaleFactors = examFamily<SfValues>({
  id: "gm14.10-scale-factors",
  version: 2,
  objective: "GM14.10",
  title: "Length, area and volume scale factors",
  levels: [
    { level: 1, name: "From a length scale factor", adds: "Shape B is an enlargement of A, scale factor k: the area of B is k² times the area of A." },
    { level: 2, name: "From an area ratio", adds: "Two similar solids: from their surface areas find k, then the volume of the bigger one (k³)." },
    { level: 3, name: "From a volume ratio", adds: "Two similar solids: from their volumes find k (a cube root), then the surface area (k²)." },
  ],
  draw(r, level) {
    const [p, q] = level === 1 ? r.pick([[2, 1], [3, 1], [4, 1], [5, 1], [3, 2], [5, 2]]) : r.pick([[2, 1], [3, 1], [3, 2], [4, 3], [5, 2], [5, 3], [5, 4]]);
    const base = r.int(2, 30), ctx = r.int(0, SOLIDS.length - 1);
    // A real solid has surface area at least about 7 × volume^(2/3) (a cube has 6), and not much more than twice that.
    const m = level === 2 ? Math.round(base ** (2 / 3) * r.int(7, 13)) : level === 3 ? r.int(1, 8) : 0;
    return { level, p, q, base, m, ctx };
  },
  problems(v, level) {
    const out: string[] = [];
    const given = level === 1 ? v.base * v.q ** 2 : level === 2 ? v.base * v.q ** 3 : v.base * v.q ** 2;
    if (given > 500 || given < 8) out.push("The given amount is 8 to 500.");
    if (level > 1) {
      const [, t] = ratioNumbers(v);
      if (t > 3000) out.push("The printed surface areas or volumes are at most 3000.");
      // Surface area against volume for solid A (similar solids share the ratio): 7 to 14 times volume^(2/3).
      const [sa, vol] = level === 2 ? [v.m * v.q ** 2, v.base * v.q ** 3] : [v.base * v.q ** 2, v.m * v.q ** 3];
      const shape = sa / vol ** (2 / 3);
      if (shape < 7 || shape > 14) out.push("A solid that can exist: surface area 7 to 14 times volume^(2/3).");
    }
    const ans = level === 1 ? v.base * v.p ** 2 : level === 2 ? v.base * v.p ** 3 : v.base * v.p ** 2;
    if (ans > 5000) out.push("An answer under 5000.");
    return out;
  },
  answer(v) {
    const unit = v.level === 2 ? "cm³" : "cm²";
    return `${num(v.base * v.p ** (v.level === 2 ? 3 : 2))}${NB}${unit}`;
  },
  check(v) {
    // Find k from the printed ratio by trying p/q, then multiply the given amount by k, one factor at a time.
    const [s, t] = ratioNumbers(v);
    const pow = v.level === 2 ? 2 : v.level === 3 ? 3 : 1;
    let k: Fraction = frac(v.p, v.q);
    if (v.level > 1) for (let qq = 1; qq <= 6; qq++) for (let pp = 1; pp <= 12; pp++) if (pp ** pow * s === qq ** pow * t) k = frac(pp, qq);
    let amount = frac(givenOf(v));
    const times = v.level === 2 ? 3 : 2;
    for (let i = 0; i < times; i++) amount = mul(amount, k);
    return `${num(value(amount))}${NB}${v.level === 2 ? "cm³" : "cm²"}`;
  },
  key: (v) => `${v.level}|${v.p}|${v.q}|${v.base}|${v.m}|${v.ctx}`,
  features: (v): Features => ({ k: `${v.p}/${v.q}` }),
  show(v): Shown {
    const k = v.q === 1 ? String(v.p) : `{${v.p}/${v.q}}`;
    if (v.level === 1)
      return { ask: `Shape **B** is an enlargement of shape **A** with scale factor ${k}. The area of shape **A** is ${num(givenOf(v))}${NB}cm². Work out the area of shape **B**.`, full: [line(answerText(frac(v.p ** 2, v.q ** 2)), "", "Area scale factor:")], answer: line(scaleFactors.answer(v)) };
    const [s, t] = ratioNumbers(v), solids = SOLIDS[v.ctx];
    if (v.level === 2)
      return { ask: `**A** and **B** are two mathematically similar ${solids}. The surface area of **A** is ${num(s)}${NB}cm². The surface area of **B** is ${num(t)}${NB}cm². The volume of **A** is ${num(givenOf(v))}${NB}cm³. Work out the volume of **B**.`, full: [line(k, "", "Length scale factor:")], answer: line(scaleFactors.answer(v)) };
    return { ask: `**A** and **B** are two mathematically similar ${solids}. The volume of **A** is ${num(s)}${NB}cm³. The volume of **B** is ${num(t)}${NB}cm³. The surface area of **A** is ${num(givenOf(v))}${NB}cm². Work out the surface area of **B**.`, full: [line(k, "", "Length scale factor:")], answer: line(scaleFactors.answer(v)) };
  },
});
/** The printed areas (level 2) or volumes (level 3) of A and B: a multiple of q^n and p^n. */
function ratioNumbers(v: SfValues): [number, number] {
  const n = v.level === 2 ? 2 : 3;
  return [v.m * v.q ** n, v.m * v.p ** n];
}
const givenOf = (v: SfValues) => v.base * v.q ** (v.level === 2 ? 3 : 2);

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm3.07-triangle-area: GM3.07 Use and apply the formula to calculate the area of triangles (Year 8). Exam parts:
 * MOCK SET 04 1F Q8c (base 6 and height 4), JUN 2017 1F Q15 (a triangle's area, then a rectangle's width), MOCK SET 03
 * 3F Q13.
 * Answer, two ways: ½ × base × height as a fraction; and the rectangle base × height halved by long division (for the
 * height, trying heights until half the rectangle is the area).
 */
type TriValues = { level: number; b: number; h: number };
// b and h in tenths of a cm.
export const triangleArea = examFamily<TriValues>({
  id: "gm3.07-triangle-area",
  version: 2,
  objective: "GM3.07",
  title: "Area of a triangle",
  starterForm: true,
  levels: [
    { level: 1, name: "Whole numbers", adds: "Area of a triangle from its base and perpendicular height: ½ × base × height." },
    { level: 2, name: "A decimal length", adds: "Base or height such as 7.5 cm or 4.2 cm." },
    { level: 3, name: "A missing length", adds: "Find the perpendicular height from the area and the other length." },
  ],
  draw(r, level) {
    if (level === 2) return r.chance(0.5) ? { level, b: r.int(21, 119), h: 10 * r.int(2, 12) } : { level, b: 10 * r.int(2, 12), h: r.int(21, 119) };
    return { level, b: 10 * r.int(3, 16), h: 10 * r.int(2, 14) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.b === v.h) out.push("Base and height differ.");
    if (level === 2 && (v.b % 10 === 0) === (v.h % 10 === 0)) out.push("Exactly one decimal length.");
    if (level === 2 && (v.b % 10 === 0 ? v.h : v.b) % 5 !== 0 && ((v.b * v.h) / 200) * 10 % 1 !== 0) out.push("A tidy area.");
    if (((v.b * v.h) / 2) % 100 !== 0 && level !== 2) out.push("A whole-number area (b × h is in hundredths of cm²).");
    if (level === 2 && ((v.b * v.h) / 2) % 1 !== 0) out.push("Area to at most 2 decimal places.");
    return out;
  },
  answer(v) {
    if (v.level === 3) return `${decimalOf(v.h, 1)}${NB}cm`;
    return `${dec(frac(v.b * v.h, 200))}${NB}cm²`;
  },
  check(v) {
    const rect = v.b * v.h; // hundredths of cm²
    if (v.level === 3) { let h = 0; while ((v.b * h) / 2 < rect / 2) h++; return `${decimalOf(h, 1)}${NB}cm`; }
    const { q } = longDivide(rect, 2);
    return `${decimalOf(q, 2)}${NB}cm²`;
  },
  key: (v) => `${v.level}|${v.b}|${v.h}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const b = `${decimalOf(v.b, 1)}${NB}cm`, h = `${decimalOf(v.h, 1)}${NB}cm`;
    if (v.level === 3) return { ask: `A triangle has an area of ${dec(frac(v.b * v.h, 200))}${NB}cm². Its base is ${b}. Work out the perpendicular height of the triangle.`, answer: line(triangleArea.answer(v)) };
    return { ask: `A triangle has a base of ${b} and a perpendicular height of ${h}. Work out the area of the triangle.`, answer: line(triangleArea.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm3.02-perimeter: GM3.02 Calculate the perimeter of a shape (Year 8). Exam parts: MOCK SET 04 3F Q8a (a perimeter
 * with units), JUN 2019 1F Q28 / 1H Q7 (a side from the perimeter, a side from the area), JUN 2019 3F Q16.
 * Answer, two ways: 2 × (length + width) as tenths; and walking round the four sides adding each.
 */
type PerValues = { level: number; l: number; w: number };
// l and w in tenths of a cm.
export const perimeter = examFamily<PerValues>({
  id: "gm3.02-perimeter",
  version: 1,
  objective: "GM3.02",
  title: "Perimeter of a rectangle",
  starterForm: true,
  levels: [
    { level: 1, name: "The perimeter", adds: "The perimeter of a rectangle from its length and width, one of them a decimal." },
    { level: 2, name: "A missing side", adds: "The width of a rectangle from its perimeter and its length: halve, then take away." },
    { level: 3, name: "From the area", adds: "One side from the area, then the perimeter: area ÷ side, then add all four sides." },
  ],
  draw(r, level) {
    if (level === 3) return { level, l: 10 * r.int(4, 15), w: r.chance(0.5) ? 5 * r.int(5, 21) : 10 * r.int(2, 11) };
    return { level, l: r.chance(0.5) ? r.int(31, 159) : 10 * r.int(4, 16), w: r.int(15, 99) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.l <= v.w) out.push("The length is the longer side.");
    if (level === 1 && v.l % 10 === 0 && v.w % 10 === 0) out.push("One decimal length.");
    if (level === 3 && ((v.l * v.w) / 100) % 1 !== 0 && ((v.l * v.w) / 10) % 1 !== 0) out.push("An area with at most 1 decimal place.");
    if (level === 3 && v.w % 10 === 0 && v.l % 10 === 0 && v.w * v.l < 3000) out.push("Area big enough.");
    return out;
  },
  answer(v) {
    if (v.level === 2) return `${decimalOf(v.w, 1)}${NB}cm`;
    return `${decimalOf(2 * (v.l + v.w), 1)}${NB}cm`;
  },
  check(v) {
    if (v.level === 2) { let w = 0; while (v.l + w + v.l + w < 2 * (v.l + v.w)) w++; return `${decimalOf(w, 1)}${NB}cm`; }
    let total = 0;
    for (const side of [v.l, v.w, v.l, v.w]) total += side;
    return `${decimalOf(total, 1)}${NB}cm`;
  },
  key: (v) => `${v.level}|${v.l}|${v.w}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const l = `${decimalOf(v.l, 1)}${NB}cm`, w = `${decimalOf(v.w, 1)}${NB}cm`;
    if (v.level === 1) return { ask: `A rectangle is ${l} long and ${w} wide. Work out the perimeter of the rectangle.`, answer: line(perimeter.answer(v)) };
    if (v.level === 2) return { ask: `A rectangle has a perimeter of ${decimalOf(2 * (v.l + v.w), 1)}${NB}cm. The length of the rectangle is ${l}. Work out the width of the rectangle.`, answer: line(perimeter.answer(v)) };
    return { ask: `A rectangle has an area of ${dec(frac(v.l * v.w, 100))}${NB}cm². The length of the rectangle is ${l}. Work out the perimeter of the rectangle.`, full: [line(w, "", "Width:")], answer: line(perimeter.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm6.09-composite-circle: GM6.09 Calculate the area of composite shapes that include sections of a circle (Year 8).
 * Exam parts: MOCK SET 01 3F Q24a / 3H Q7a (a rectangle and a semicircle), MOCK SET 04 2F Q24 (a semicircle and a
 * trapezium), and similar shapes with a part cut out.
 * Answer, two ways: rectangle ± ½πr² (or ¼πr²); and the circle part as πd²/8 (or πd²/16 for a quarter) with the
 * rectangle as length × width in tenths.
 */
type CompValues = { level: number; l: number; w: number };
// l and w in whole cm; the semicircle's diameter is w.
export const compositeCircle = examFamily<CompValues>({
  id: "gm6.09-composite-circle",
  version: 2,
  objective: "GM6.09",
  title: "Composite shapes with parts of circles",
  levels: [
    { level: 1, name: "A rectangle and a semicircle", adds: "The area of a rectangle with a semicircle on one end: add the half circle." },
    { level: 2, name: "A part cut out", adds: "A semicircle cut out of a rectangle: take the half circle away." },
    { level: 3, name: "A square and a quarter circle", adds: "A quarter circle on one side of a square, radius the side: square + ¼ of the circle." },
  ],
  draw(r, level) {
    return { level, l: r.int(6, 20), w: level === 3 ? 0 : r.int(4, 14) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level < 3 && v.l <= v.w) out.push("The rectangle is longer than it is wide.");
    if (level === 2 && v.w / 2 > v.l * 0.6) out.push("The cut-out fits well inside.");
    if (nearBoundary(areaOf(v), 1)) out.push("Not close to a rounding boundary.");
    return out;
  },
  answer: (v) => `${oneDp(areaOf(v))}${NB}cm²`,
  check(v) {
    if (v.level === 3) return `${oneDp(v.l * v.l + (Math.PI * (2 * v.l) ** 2) / 16)}${NB}cm²`;
    const rect = v.l * v.w, half = (Math.PI * v.w * v.w) / 8;
    return `${oneDp(v.level === 1 ? rect + half : rect - half)}${NB}cm²`;
  },
  key: (v) => `${v.level}|${v.l}|${v.w}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const pi = " Give your answer correct to 1 decimal place.";
    if (v.level === 1) return { ask: `A shape is made from a rectangle and a semicircle. The rectangle is ${v.l}${NB}cm long and ${v.w}${NB}cm wide. The diameter of the semicircle is the ${v.w}${NB}cm side of the rectangle. Work out the area of the shape.${pi}`, full: [line(oneDp((Math.PI * (v.w / 2) ** 2) / 2), "cm²", "Area of the semicircle:")], answer: line(compositeCircle.answer(v), "", "Area of the shape:") };
    if (v.level === 2) return { ask: `A semicircle is cut out of a rectangle. The rectangle is ${v.l}${NB}cm long and ${v.w}${NB}cm wide. The diameter of the semicircle is the ${v.w}${NB}cm side of the rectangle. Work out the area of the rectangle that is left.${pi}`, full: [line(oneDp((Math.PI * (v.w / 2) ** 2) / 2), "cm²", "Area of the semicircle:")], answer: line(compositeCircle.answer(v), "", "Area left:") };
    return { ask: `A shape is made from a square of side ${v.l}${NB}cm and a quarter circle. The radius of the quarter circle is ${v.l}${NB}cm, along one side of the square. Work out the area of the shape.${pi}`, full: [line(oneDp((Math.PI * v.l * v.l) / 4), "cm²", "Area of the quarter circle:")], answer: line(compositeCircle.answer(v), "", "Area of the shape:") };
  },
});
function areaOf(v: CompValues): number {
  if (v.level === 3) return v.l * v.l + (Math.PI * v.l * v.l) / 4;
  const half = (Math.PI * (v.w / 2) ** 2) / 2;
  return v.level === 1 ? v.l * v.w + half : v.l * v.w - half;
}

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a21.02-quadratic-inequality: A21.02 Solve a quadratic inequality (Year 11). Exam parts: JUN 2017 3H Q19 /
 * MOCK SET 02 3H Q19 (2x² + 3x − 2 > 0: critical values −2 and ½, outer regions), MOCK SET 08 3H Q22 (x² < 25).
 * Answer, two ways: the factorised roots and the shape of the parabola (inside for <, outside for >); and roots found
 * by trying x in thirds and halves, then the sign tested at a point in each region.
 */
type IneqValues = { level: number; a: number; p: number; q: number; r: number; gt: boolean; eq: boolean };
// The quadratic a(x − p/a)(x − q/r)... kept as (a x − p)(x − q): roots p/a and q.
const rootsOf = (v: IneqValues): [Fraction, Fraction] => { const a = frac(v.p, v.a), b = frac(v.q); return value(a) < value(b) ? [a, b] : [b, a]; };
const coeffs = (v: IneqValues) => [v.a, -(v.p + v.a * v.q), v.p * v.q] as const;
const xText = (f: Fraction) => answerText(f).replace(/^-/, "−");
export const quadraticInequality = examFamily<IneqValues>({
  id: "a21.02-quadratic-inequality",
  version: 1,
  objective: "A21.02",
  title: "Solving a quadratic inequality",
  columns: 1,
  levels: [
    { level: 1, name: "x² and a number", adds: "Solve x² < 25 or x² ≥ 16: both square roots, inside or outside." },
    { level: 2, name: "Factorise first", adds: "Solve x² + bx + c < 0 or > 0: factorise, find the critical values, sketch the curve." },
    { level: 3, name: "A coefficient of 2 or 3", adds: "Solve ax² + bx + c > 0 with a = 2 or 3: one critical value is a fraction." },
  ],
  draw(r, level) {
    if (level === 1) { const k = r.int(2, 12); return { level, a: 1, p: k, q: -k, r: 1, gt: r.chance(0.5), eq: r.chance(0.5) }; }
    if (level === 2) return { level, a: 1, p: r.int(-9, 9), q: r.int(-9, 9), r: 1, gt: r.chance(0.5), eq: r.chance(0.3) };
    const a = r.pick([2, 3]);
    return { level, a, p: r.int(-9, 9), q: r.int(-7, 7), r: 1, gt: r.chance(0.6), eq: r.chance(0.3) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.p === v.a * v.q) out.push("Two different critical values.");
    if (level === 2 && (v.p === 0 || v.q === 0 || v.p === -v.q)) out.push("A constant and an x term (not x² − k² or x(x − k)).");
    if (level === 3 && (v.p % v.a === 0 || v.q === 0 || v.p === 0)) out.push("One critical value is a fraction.");
    const [A, B, C] = coeffs(v);
    if (Math.abs(B) > 25 || Math.abs(C) > 70 || (level > 1 && (B === 0))) out.push("Coefficients that fit.");
    void A;
    return out;
  },
  answer(v) {
    const [lo, hi] = rootsOf(v), x = "*x*";
    const lt = v.eq ? "≤" : "<", gt = v.eq ? "≥" : ">";
    return v.gt ? `${x} ${lt} ${xText(lo)} or ${x} ${gt} ${xText(hi)}` : `${xText(lo)} ${lt} ${x} ${lt} ${xText(hi)}`;
  },
  check(v) {
    const [A, B, C] = coeffs(v);
    const f = (x: Fraction) => value(x) * value(x) * A + value(x) * B + C;
    const roots: Fraction[] = [];
    for (let d = 1; d <= 3; d++) for (let n = -40; n <= 40; n++) { const x = frac(n, d); if (Math.abs(f(x)) < 1e-9 && !roots.some((y) => value(y) === value(x))) roots.push(x); }
    roots.sort((a, b) => value(a) - value(b));
    const [lo, hi] = roots;
    const insideNegative = f(frac(lo.n * hi.d + hi.n * lo.d, 2 * lo.d * hi.d)) < 0;
    const wantInside = v.gt ? !insideNegative : insideNegative;
    const lt = v.eq ? "≤" : "<", gt = v.eq ? "≥" : ">", x = "*x*";
    return wantInside ? `${xText(lo)} ${lt} ${x} ${lt} ${xText(hi)}` : `${x} ${lt} ${xText(lo)} or ${x} ${gt} ${xText(hi)}`;
  },
  key: (v) => `${v.level}|${v.a}|${v.p}|${v.q}|${v.gt}|${v.eq}`,
  features: (v): Features => ({ region: v.gt ? "outside" : "inside" }),
  show(v): Shown {
    const [A, B, C] = coeffs(v);
    const sign = v.gt ? (v.eq ? "≥" : ">") : v.eq ? "≤" : "<";
    const lhs = v.level === 1 ? `x^2 ${sign} ${v.p * v.p}` : `${A === 1 ? "" : A}x^2${B ? ` ${B < 0 ? "−" : "+"} ${Math.abs(B) === 1 ? "" : Math.abs(B)}x` : ""}${C ? ` ${C < 0 ? "−" : "+"} ${Math.abs(C)}` : ""} ${sign} 0`;
    const [lo, hi] = rootsOf(v);
    return { ask: `Solve ${alg(lhs).replace(/ /g, NB)}`, full: [line(`${xText(lo)} and ${xText(hi)}`, "", "Critical values:")], answer: line(quadraticInequality.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a18.02-perpendicular-line: A18.02 Identify perpendicular lines using algebraic methods (Year 11). Exam parts: JUN
 * 2019 2H Q16 (rearrange 3y = 4x + 7, then the perpendicular line through (3, −5)), JUN 2018 1H Q19 (3x + 2y = 7),
 * JUN 2017 1H Q18.
 * Answer, two ways: the negative reciprocal of the gradient, then c = y − mx; and the line's direction (run, rise)
 * turned a quarter turn to (rise, −run), then the line through the point written from two of its points.
 */
type PerpValues = { level: number; s: number; t: number; c: number; px: number; py: number };
// The given line's gradient is s/t (t > 0); level 3 writes it as t y = s x + c... or A x + B y = C.
const lineText = (m: Fraction, c: Fraction) => {
  const mt = m.n === 0 ? "" : value(m) === 1 ? "x" : value(m) === -1 ? "−x" : `${value(m) < 0 ? "−" : ""}${m.d === 1 ? Math.abs(m.n) : `{${Math.abs(m.n)}/${m.d}}`}x`;
  const ct = c.n === 0 ? "" : `${mt ? (value(c) < 0 ? " − " : " + ") : value(c) < 0 ? "−" : ""}${c.d === 1 ? Math.abs(c.n) : `{${Math.abs(c.n)}/${c.d}}`}`;
  return alg(`y = ${mt}${ct || (mt ? "" : "0")}`);
};
export const perpendicularLine = examFamily<PerpValues>({
  id: "a18.02-perpendicular-line",
  version: 1,
  objective: "A18.02",
  title: "Perpendicular lines",
  columns: 1,
  levels: [
    { level: 1, name: "The perpendicular gradient", adds: "The gradient of a line perpendicular to y = mx + c: −1 ÷ m." },
    { level: 2, name: "Through a point", adds: "The equation of the line perpendicular to y = mx + c that passes through a given point." },
    { level: 3, name: "Rearrange first", adds: "The given line is ax + by = c: rearrange for its gradient, then the perpendicular line through a point." },
  ],
  draw(r, level) {
    const [s, t] = r.pick([[2, 1], [3, 1], [4, 1], [-2, 1], [-3, 1], [1, 2], [1, 3], [-1, 2], [-1, 3], [2, 3], [-2, 3], [3, 2], [-3, 4], [4, 3]]);
    return { level, s, t, c: r.int(-9, 9), px: r.int(-6, 6), py: r.int(-8, 8) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 1 && v.c === 0) out.push("The given line has a constant.");
    if (level > 1) {
      const m = perpGrad(v), c = sub(frac(v.py), mul(m, frac(v.px)));
      if (c.d !== 1) out.push("A whole-number intercept.");
      if (c.n === 0) out.push("Not through the origin.");
      if (v.px === 0) out.push("The point is not on the y-axis.");
      if (Math.abs(value(c)) > 15) out.push("An intercept up to 15.");
    }
    if (level === 3 && Math.abs(v.s) === 1 && v.t === 1) out.push("A rearrangement with a divide.");
    return out;
  },
  answer(v) {
    const m = perpGrad(v);
    if (v.level === 1) return answerText(m).replace(/^-/, "−");
    return lineText(m, sub(frac(v.py), mul(m, frac(v.px))));
  },
  check(v) {
    // The given direction (t, s) turned a quarter turn is (−s, t)... gradient t/(−s); then two points of the new line.
    const m = frac(v.t, -v.s);
    if (v.level === 1) return answerText(m).replace(/^-/, "−");
    const x2 = v.px + m.d, y2 = v.py + m.n; // one step along the new line
    const grad = div(frac(y2 - v.py), frac(x2 - v.px));
    const c = div(sub(mul(frac(v.py), frac(x2)), mul(frac(y2), frac(v.px))), frac(x2 - v.px));
    return lineText(grad, c);
  },
  key: (v) => `${v.level}|${v.s}|${v.t}|${v.c}|${v.px}|${v.py}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const m = frac(v.s, v.t);
    const given = v.level === 3 ? standardForm(v) : lineText(m, frac(v.c));
    const pt = `(${signed(v.px)}, ${signed(v.py)})`;
    if (v.level === 1) return { ask: `Line **L** has equation ${given.replace(/ /g, NB)}. Write down the gradient of a line that is perpendicular to **L**.`, answer: line(perpendicularLine.answer(v)) };
    return { ask: `Line **L** has equation ${given.replace(/ /g, NB)}. Find an equation of the line that is perpendicular to **L** and passes through the point ${pt}.`, full: [line(answerText(perpGrad(v)).replace(/^-/, "−"), "", "Perpendicular gradient:")], answer: line(perpendicularLine.answer(v)) };
  },
});
const perpGrad = (v: PerpValues) => frac(-v.t, v.s);
/** The given line as a x + b y = c with whole numbers: t y = s x + c, so −s x + t y = c (a made positive). */
function standardForm(v: PerpValues): string {
  let a = -v.s, b = v.t, c = v.c * v.t;
  if (a < 0) { a = -a; b = -b; c = -c; }
  const term = (k: number, x: string, first: boolean) => (k === 0 ? "" : `${first ? (k < 0 ? "−" : "") : k < 0 ? " − " : " + "}${Math.abs(k) === 1 ? "" : Math.abs(k)}${x}`);
  return alg(`${term(a, "x", true)}${term(b, "y", false)} = ${c < 0 ? "−" : ""}${Math.abs(c)}`);
}

export const EXAM4_GEOALG = [vectorScalar, scaleFactors, triangleArea, perimeter, compositeCircle, quadraticInequality, perpendicularLine] as const;
