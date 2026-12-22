/**
 * June 2024 1H Q15: a sector of radius r has arc length kπ (no angle given); find the sector's area exactly in terms
 * of π. Pupils find the angle (180k / r degrees) or the fraction of the circle (kπ / 2rπ), then take that share of πr².
 * Difficulty kept: radius 6, 8 or 12 (squares 36, 64, 144; radius 4 made the arithmetic easier and radius 10 gave
 * angles such as 126° and 162° that are harder to use without a calculator), arc a whole multiple kπ with 3 ≤ k < r,
 * the angle at the centre a whole number of degrees from over 60° to under 180°, the fraction of the circle k / 2r not
 * a unit fraction (even after cancelling), and the area kr/2 a whole multiple of π. Only the radius, arc and letters
 * change (cm always: a lone "m" after π would print as a letter).
 */
import type { Features } from "../../../engine/family";
import { frac, mul, type Fraction } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { r: number; k: number; ends: string };
const RADII = [6, 8, 12];
const ENDS = ["AB", "PQ", "CD", "RS", "XY", "MN"];
const NB = "\u00a0";
/** Is the fraction of the circle a unit fraction once cancelled? */
const unitShare = (r: number, k: number) => (2 * r) % k === 0;
/**
 * Radius and arc multiple pairs that keep every rule: (6, 5) the exam's own, (8, 6) 135°, and radius 12 with arcs
 * 5π, 7π, 9π, 10π, 11π (75°, 105°, 135°, 150°, 165°). The exam's pair is never drawn: six number sets, each with
 * six letter pairs.
 */
const PAIRS: [number, number][] = RADII.flatMap((r) =>
  Array.from({ length: r - 3 }, (_, i) => i + 3)
    .filter((k) => (180 * k) % r === 0 && (180 * k) / r > 60 && !unitShare(r, k) && (k * r) % 2 === 0)
    .map((k): [number, number] => [r, k]),
).filter(([r, k]) => !(r === 6 && k === 5));
const piText = (f: Fraction) => (f.d === 1 ? `${f.n === 1 ? "" : f.n}π` : `{${f.n}/${f.d}}π`);

/** First way: the fraction of the circle (arc over circumference) times the circle's area. */
const areaByProportion = (v: V) => mul(frac(v.k, 2 * v.r), frac(v.r * v.r));
/** Second way: the angle at the centre, then angle / 360 of πr² (also ½ × r × arc as a cross-check of the angle). */
const angleOf = (v: V) => frac(180 * v.k, v.r);
const areaByAngle = (v: V) => mul(frac(angleOf(v).n, angleOf(v).d * 360), frac(v.r * v.r));

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q15",
  version: 2,
  title: "Sector area in terms of π from the arc length",
  // Every (radius, arc) pair equally likely: each radius has a different number of arcs that keep the rules.
  draw: (r) => {
    const [rad, k] = r.pick(PAIRS);
    return { r: rad, k, ends: r.pick(ENDS) };
  },
  problems: (v) => {
    const out: string[] = [];
    if (!RADII.includes(v.r)) out.push("The radius is not 6, 8 or 12.");
    if (!Number.isInteger(v.k) || v.k < 3 || v.k >= v.r) out.push("The arc is not a whole multiple of π from 3π up to under half the circumference.");
    if (unitShare(v.r, v.k)) out.push("The fraction of the circle (arc over circumference) cancels to a unit fraction.");
    if (angleOf(v).d !== 1) out.push("The angle at the centre is not a whole number of degrees.");
    // Also keeps a thin sector (54°, whose area 15π would repeat the exam's) out: the drawing stays a wide fan.
    if (angleOf(v).n <= 60) out.push("The angle at the centre is not over 60°.");
    if ((v.k * v.r) % 2 !== 0) out.push("The area is not a whole multiple of π.");
    if (!ENDS.includes(v.ends)) out.push("The arc's end letters are not from the list.");
    return out;
  },
  answers: (v) => ({ "15": piText(areaByProportion(v)) }),
  checks: (v) => {
    const a = areaByAngle(v);
    // Cross-check: ½ × r × arc (kπ) must give the same multiple of π.
    const half = frac(v.r * v.k, 2);
    return { "15": half.n === a.n && half.d === a.d ? piText(a) : "disagree" };
  },
  key: (v) => `${v.r}|${v.k}|${v.ends}`,
  features: (v): Features => {
    const f = frac(v.k, 2 * v.r), area = areaByProportion(v), ang = angleOf(v);
    return {
      radius: RADII.includes(v.r) ? "6, 8 or 12" : "other",
      fractionOfCircle: f.n > 1 ? "non-unit" : "unit",
      angle: ang.d === 1 && ang.n > 60 && ang.n < 180 ? "whole degrees, 60 to 180" : "other",
      answer: area.d === 1 ? "whole multiple of π" : "fraction of π",
    };
  },
  slots: (v) => {
    const ang = angleOf(v).n;
    const area = areaByProportion(v);
    return {
      A: v.ends[0],
      B: v.ends[1],
      r: v.r,
      rLabel: `${v.r}${NB}cm`,
      arc: `${v.k}π${NB}cm`,
      k: v.k,
      angle: ang,
      circ: `${2 * v.r}π`,
      twoR: 2 * v.r,
      rSq: v.r * v.r,
      fraction: `{${v.k}/${2 * v.r}}`,
      area: piText(area),
    };
  },
};
export default maker;
