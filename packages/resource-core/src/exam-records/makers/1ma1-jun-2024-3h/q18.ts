/**
 * June 2024 3H Q18: a quadrilateral ABCD is split by the diagonal AC into triangles ABC and ACD. Given AB, angle BAC
 * and the area of ABC, and two angles of ACD (at C and at D), find the area of ACD to 3 significant figures.
 * Method: AC from ½ × AB × AC × sin BAC = area; the third angle of ACD; the sine rule for AD or CD; ½ab sin C again.
 * Difficulty kept: the same five givens in the same places (a whole-number side AB of 12 to 24 cm, a whole-number angle
 * BAC of 28° to 42°, a whole-number two-digit area of ABC, whole-number angles ACD and ADC, so angle CAD must be found
 * by angle sum), so always four method steps (area backwards, angle sum, sine rule, area) on a calculator. AC is never a
 * whole number or a tidy decimal; the triangle ACD stays acute with its angle at A the largest (64° to 84°) as in the
 * exam; AC/AB is 0.5 to 0.8 so the picture keeps the exam's shape. The answer is a two-digit area to one decimal place
 * (3 s.f.), its last digit not 0 and never near a rounding boundary. Angle BCD (ACB + ACD) is 135° to 165° (exam about
 * 154°), so the quadrilateral stays convex; BAC is never 30° (an exact sine).
 */
import type { ExamMaker } from "../../maker";

/** ab: AB in cm; bac: angle BAC; area: the area of ABC in cm²; acd, adc: angles ACD and ADC (degrees). */
type V = { ab: number; bac: number; area: number; acd: number; adc: number };

const NB = "\u00a0";
const DEG = Math.PI / 180;
const sin = (d: number) => Math.sin(d * DEG);
const cos = (d: number) => Math.cos(d * DEG);

/** 3 significant figures, keeping trailing zeros. */
function sig3(x: number): string {
  const e = Math.floor(Math.log10(Math.abs(x)));
  const p = 10 ** (e - 2);
  return (Math.round(x / p) * p).toFixed(Math.max(0, 2 - e));
}
/** A working value cut (not rounded) to n significant figures, as the scheme quotes it before "…". */
function cut(x: number, n: number): string {
  const e = Math.floor(Math.log10(Math.abs(x)));
  const dp = Math.max(0, n - 1 - e);
  const f = 10 ** dp;
  return (Math.floor(x * f + 1e-9) / f).toFixed(dp);
}

const cadOf = (v: V) => 180 - v.acd - v.adc;

/** Angle ACB in triangle ABC (degrees): BC by the cosine rule, then the angle at C by the cosine rule again. */
function acbOf(ab: number, ac: number, bac: number): number {
  const bc = Math.sqrt(ab * ab + ac * ac - 2 * ab * ac * cos(bac));
  return Math.acos((ac * ac + bc * bc - ab * ab) / (2 * ac * bc)) / DEG;
}

/** First way: AC from the area, the sine rule for CD, then ½ × AC × CD × sin ACD. */
function byFormula(v: V) {
  const ac = (2 * v.area) / (v.ab * sin(v.bac));
  const cd = (ac * sin(cadOf(v))) / sin(v.adc);
  const ad = (ac * sin(v.acd)) / sin(v.adc);
  return { ac, cd, ad, area: 0.5 * ac * cd * sin(v.acd) };
}

/**
 * Second way: the height of ABC from C to AB is 2 × area ÷ AB, so AC = height ÷ sin BAC. Then A at the origin, C on
 * the x-axis, D where the line from A at angle CAD meets the line from C at angle ACD; the area by the shoelace formula.
 */
function byCoordinates(v: V): number {
  const h = (2 * v.area) / v.ab;
  const ac = h / sin(v.bac);
  const cad = cadOf(v);
  // From A: (t cos cad, t sin cad). From C = (ac, 0): (ac − s cos acd, s sin acd). Solve the two lines.
  const [a1, b1, c1] = [cos(cad), cos(v.acd), ac]; // t·a1 + s·b1 = ac
  const [a2, b2] = [sin(cad), -sin(v.acd)]; // t·a2 + s·b2 = 0
  const det = a1 * b2 - b1 * a2;
  const t = (c1 * b2) / det;
  const D = { x: t * cos(cad), y: t * sin(cad) };
  const P = [{ x: 0, y: 0 }, { x: ac, y: 0 }, D];
  let s2 = 0;
  for (let i = 0; i < 3; i++) s2 += P[i].x * P[(i + 1) % 3].y - P[(i + 1) % 3].x * P[i].y;
  return Math.abs(s2) / 2;
}

/** Is x within 0.1 of a unit in its 3rd significant figure of a rounding boundary? */
function nearBoundary(x: number): boolean {
  const e = Math.floor(Math.log10(Math.abs(x)));
  const scaled = x / 10 ** (e - 2);
  return Math.abs(scaled - Math.floor(scaled) - 0.5) < 0.1;
}

/** The figure in mm: A at the top left, AD across the top, C below, B further down to the left (as the exam). */
function figure(v: V) {
  const { ac, ad } = byFormula(v);
  const s = 67 / v.ab; // AB drawn 67 mm long, as on the paper
  const cad = cadOf(v);
  const r1 = (n: number) => Math.round(n * 10) / 10 + 0;
  const B = { x: r1(v.ab * s * cos(-(cad + v.bac))), y: r1(v.ab * s * sin(-(cad + v.bac))) };
  const C = { x: r1(ac * s * cos(-cad)), y: r1(ac * s * sin(-cad)) };
  return { bx: B.x, by: B.y, cx: C.x, cy: C.y, dx: r1(ad * s), dy: 0 };
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q18",
  version: 2,
  title: "Area of a triangle backwards, sine rule, then the area of a second triangle",
  draw(r) {
    for (let i = 0; i < 2000; i++) {
      const v: V = { ab: r.int(12, 24), bac: r.int(28, 42), area: r.int(20, 99), acd: r.int(40, 56), adc: r.int(50, 66) };
      if (!maker.problems(v).length) return v;
    }
    return null;
  },
  problems(v) {
    const out: string[] = [];
    if (![v.ab, v.bac, v.area, v.acd, v.adc].every(Number.isInteger)) out.push("All the givens are whole numbers.");
    if (v.ab < 12 || v.ab > 24) out.push("AB is 12 to 24 cm.");
    if (v.bac < 28 || v.bac > 42) out.push("Angle BAC is 28° to 42°.");
    if (v.bac === 30) out.push("Angle BAC is not 30° (sin 30° = ½ exactly makes the first step easier).");
    if (v.area < 20 || v.area > 99) out.push("The area of ABC is a two-digit whole number.");
    if (v.acd < 40 || v.acd > 56) out.push("Angle ACD is 40° to 56°.");
    if (v.adc < 50 || v.adc > 66) out.push("Angle ADC is 50° to 66°.");
    const cad = cadOf(v);
    if (cad < 64 || cad > 84) out.push("Angle CAD is 64° to 84°, the largest angle of ACD.");
    if (new Set([v.bac, v.acd, v.adc, cad]).size < 4) out.push("The four angles are all different.");
    const { ac, area } = byFormula(v);
    const bcd = acbOf(v.ab, ac, v.bac) + v.acd;
    if (bcd < 135 || bcd > 165) out.push("Angle BCD is 135° to 165° (exam about 154°), so the quadrilateral is convex and B, C, D never look straight.");
    const ratio = ac / v.ab;
    if (ratio < 0.5 || ratio > 0.8) out.push("AC is 0.5 to 0.8 of AB, so the picture keeps the exam's shape.");
    if (Math.abs(ac * 100 - Math.round(ac * 100)) < 1e-6) out.push("AC is not a tidy decimal.");
    if (area < 20 || area >= 99.95) out.push("The answer is a two-digit area.");
    else {
      if (nearBoundary(area)) out.push("The answer is not near a rounding boundary.");
      if (sig3(area).endsWith("0")) out.push("The answer's last digit is not 0.");
    }
    return out;
  },
  answers: (v) => ({ "18": sig3(byFormula(v).area) }),
  checks: (v) => ({ "18": sig3(byCoordinates(v)) }),
  key: (v) => `${v.ab}|${v.bac}|${v.area}|${v.acd}|${v.adc}`,
  features(v) {
    const cad = cadOf(v);
    const { area } = byFormula(v);
    const ans = sig3(area);
    return {
      givens: "AB, angle BAC, area ABC (whole numbers); angles ACD and ADC (whole)",
      steps: "AC from area, angle sum, sine rule, ½ab sin C",
      triangleACD: cad < 90 && v.acd < 90 && v.adc < 90 && cad > v.acd && cad > v.adc ? "acute, largest angle at A" : "other",
      answer: area >= 10 && area < 99.95 && /^\d\d\.\d$/.test(ans) && !ans.endsWith("0") ? "two digits, one decimal place, last digit not 0" : "other",
    };
  },
  slots(v) {
    const { ac, cd, ad, area } = byFormula(v);
    const ans = sig3(area);
    const unit = 10 ** (Math.floor(Math.log10(area)) - 2);
    const dp = Math.max(0, 2 - Math.floor(Math.log10(area)));
    return {
      ab: v.ab,
      bac: v.bac,
      area: v.area,
      acd: v.acd,
      adc: v.adc,
      cad: cadOf(v),
      abLabel: `${v.ab}${NB}cm`,
      bacLabel: `${v.bac}°`,
      acdLabel: `${v.acd}°`,
      adcLabel: `${v.adc}°`,
      ac: cut(ac, 5),
      ad: cut(ad, 3),
      cd: cut(cd, 3),
      answer: ans,
      lo: (Number(ans) - unit).toFixed(dp),
      hi: (Number(ans) + unit / 5).toFixed(dp + 1),
      ...figure(v),
    };
  },
};
export default maker;
