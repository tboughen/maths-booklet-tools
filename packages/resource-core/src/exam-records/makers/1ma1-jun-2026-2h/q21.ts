/**
 * June 2026 2H Q21 (calculator): a cuboid ABCDEFGH stands on a square base (two base edges given, the same length in
 * cm) with E vertically above D. The angle AED is given. Pupils find the base diagonal AC by Pythagoras, the slant
 * edges AE and CE (equal) by trigonometry with the unknown in the denominator (side ÷ sin), then angle AEC by the
 * cosine rule (or by halving the isosceles triangle), giving the angle to 1 decimal place.
 * Difficulty kept: the same five-step chain (Pythagoras, side ÷ sin, cosine rule, rearrange, inverse cosine) on the
 * same square-based, taller-than-wide cuboid; the base edge is a whole number of cm (4 to 12) and angle AED a whole
 * number of degrees from 24° to 40° (never 30°, so the exam's answer never returns), so the cuboid stays taller than
 * its base as drawn. The answer is never borderline at 1 d.p. The exam's 30° makes AE a whole number (12); a variant's
 * AE is a decimal kept in the calculator (noted in the record).
 */
import type { ExamMaker } from "../../maker";

/** Base edge s cm (AB = BC), angle AED = t degrees. */
type V = { s: number; t: number };

const RAD = Math.PI / 180;
const deg = (x: number) => x / RAD;
const ac = (v: V) => Math.SQRT2 * v.s;
const ae = (v: V) => v.s / Math.sin(v.t * RAD);
/** Angle AEC from the cosine rule in triangle AEC, given AC and AE (= CE). */
const cosRule = (acLen: number, aeLen: number) => deg(Math.acos((2 * aeLen * aeLen - acLen * acLen) / (2 * aeLen * aeLen)));
const exact = (v: V) => cosRule(ac(v), ae(v));
const trunc = (x: number, dp: number) => Math.floor(x * 10 ** dp + 1e-9) / 10 ** dp;
/** A decimal as working prints it: exact when it ends within 4 places, otherwise cut with "…". */
const dec = (x: number, dp: number) => {
  const r = Math.round(x * 10 ** dp) / 10 ** dp;
  if (Math.abs(r - x) < 1e-9) return String(r);
  return `${trunc(x, dp).toFixed(dp)}…`;
};
const oneDp = (x: number) => x.toFixed(1);

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q21",
  version: 1,
  title: "Angle between two face diagonals of a cuboid (Pythagoras, trigonometry, cosine rule)",
  draw: (r) => {
    const v = { s: r.int(4, 12), t: r.int(24, 40) };
    return maker.problems(v).length ? null : v;
  },
  problems: (v) => {
    const out: string[] = [];
    if (!Number.isInteger(v.s) || v.s < 4 || v.s > 12) out.push("The base edge is not a whole number from 4 to 12 cm.");
    if (!Number.isInteger(v.t) || v.t < 24 || v.t > 40) out.push("Angle AED is not a whole number of degrees from 24 to 40.");
    if (v.t === 30 && v.s !== 6) out.push("A 30° angle gives the exam's own answer.");
    const f = exact(v) * 10 - Math.floor(exact(v) * 10);
    if (Math.abs(f - 0.5) < 0.1) out.push("The angle is too close to a rounding boundary at 1 d.p.");
    return out;
  },
  answers: (v) => ({ "21": oneDp(exact(v)) }),
  // Second way: split the isosceles triangle AEC in half: sin(AEC ÷ 2) = (AC ÷ 2) ÷ AE = sin t ÷ √2, from the angle alone.
  checks: (v) => ({ "21": oneDp(2 * deg(Math.asin(Math.sin(v.t * RAD) / Math.SQRT2))) }),
  key: (v) => `${v.s}|${v.t}`,
  features: (v) => ({
    base: Number.isInteger(v.s) && v.s >= 4 && v.s <= 12 ? "square, whole cm" : "other",
    angle: Number.isInteger(v.t) && v.t >= 24 && v.t <= 40 ? "whole degrees, 24 to 40 (cuboid taller than wide)" : "other",
    steps: "Pythagoras, side ÷ sin, cosine rule",
    answer: "angle to 1 d.p.",
  }),
  slots: (v) => {
    const AC = ac(v), AE = ae(v), x = exact(v);
    const lo = trunc(cosRule(trunc(AC, 1), AE), 1);
    const hi = Math.round(x * 10) / 10 + 0.1;
    // The picture: 29 mm front edge, 17.3 by 15.2 mm receding edges, height in proportion to the true height.
    const hPic = Math.round(((29 * 0.93) / Math.tan(v.t * RAD)) * 10) / 10;
    return {
      s: v.s,
      t: v.t,
      sq: v.s * v.s,
      AC2: 2 * v.s * v.s,
      AC: dec(AC, 3),
      AE: dec(AE, 3),
      AE2: dec(AE * AE, 3),
      cos: dec((2 * AE * AE - AC * AC) / (2 * AE * AE), 4),
      halfAC: dec(AC / 2, 3),
      ans: oneDp(x),
      lo: oneDp(lo),
      hi: oneDp(hi),
      hPic,
      hBack: Math.round((hPic + 15.2) * 10) / 10,
    };
  },
};
export default maker;
