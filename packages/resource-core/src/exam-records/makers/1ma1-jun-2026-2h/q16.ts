/**
 * June 2026 2H Q16: a sector of a circle with its angle at the centre marked on the diagram (a unit fraction of 360°)
 * and its arc length given exactly as a stacked fraction of π; find the area of the WHOLE circle to 3 significant
 * figures. Pupils scale the arc up to the circumference (or solve angle/360 × 2πr = arc), find the radius, then πr².
 * Difficulty kept: the angle is 360/m for m = 5, 6 or 8 (72°, 60°, 45°: one share of the circle a pupil
 * meets often; 40° and 36° are left out because the drawing tool moves their angle label outside the sector), the radius is n/4 with n odd (a 2-decimal-place radius ending .25 or .75, as the exam's 3.25), so the
 * arc is nπ/(2m) as a stacked fraction that does not cancel and never a whole multiple of π, and the area πn²/16 is
 * a two-digit number written to 1 decimal place at 3 s.f., never close to a rounding edge. The exam's n = 13 is never
 * drawn (it would repeat the exam's answer 33.2); only n, the angle and the arc's end letters change (cm always).
 */
import type { Features } from "../../../engine/family";
import { div, frac, mul, type Fraction } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { n: number; m: number; ends: string };
const MS = [5, 6, 8];
const NS = [9, 11, 13, 15, 17, 19, 21];
const ENDS = ["PQ", "AB", "CD", "RS", "XY", "MN"];
const NB = "\u00a0";
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** Every (n, m) that keeps the rules, except the exam's radius (n = 13, whose answer would be the exam's). */
const PAIRS: [number, number][] = NS.filter((n) => n !== 13).flatMap((n) => MS.filter((m) => gcd(n, 2 * m) === 1).map((m): [number, number] => [n, m]));

const angleOf = (v: V) => 360 / v.m;
/** The arc as a fraction of π: angle/360 × 2r = 2r/m = n/(2m). */
const arcOverPi = (v: V): Fraction => mul(frac(1, v.m), frac(2 * v.n, 4));
/** First way: radius from the equation angle/360 × 2πr = arc (decimals), then πr². */
const radiusByEquation = (v: V) => (arcOverPi(v).n / arcOverPi(v).d) * Math.PI / ((angleOf(v) / 360) * 2 * Math.PI);
const areaByEquation = (v: V) => Math.PI * radiusByEquation(v) ** 2;
/** Second way, exactly: circumference = m lots of the arc, diameter = circumference ÷ π, area = π × d² / 4. */
const areaOverPiExact = (v: V): Fraction => {
  const circOverPi = mul(arcOverPi(v), frac(v.m));
  const d = circOverPi; // circumference ÷ π
  return div(mul(d, d), frac(4));
};
const sf3 = (x: number) => x.toPrecision(3);
/** How far the area sits from the 3 s.f. rounding edge, in units of the last kept digit (0.5 = as far as can be). */
const edgeGap = (x: number) => {
  const scaled = x * 10 ** (2 - Math.floor(Math.log10(x)));
  return Math.abs((scaled - Math.floor(scaled)) - 0.5);
};

const range = (x: number) => {
  const cut = (Math.floor(x * 10) / 10).toFixed(1), round = sf3(x);
  return cut === round ? round : `${cut} to ${round}`;
};

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q16",
  version: 1,
  title: "Area of a circle from a sector's exact arc length",
  minVariants: 20,
  // Six possible answers (one a radius), each drawn equally often: a sixth each.
  maxAnswerShare: 0.25,
  draw: (r) => {
    const n = r.pick([...new Set(PAIRS.map(([a]) => a))]);
    const m = r.pick(PAIRS.filter(([a]) => a === n).map(([, b]) => b));
    return { n, m, ends: r.pick(ENDS) };
  },
  problems: (v) => {
    const out: string[] = [];
    if (!MS.includes(v.m)) out.push("The angle is not 72°, 60° or 45°.");
    if (!NS.includes(v.n) || v.n % 2 === 0) out.push("The radius is not an odd number of quarters from 2.25 to 5.25.");
    const a = arcOverPi(v);
    if (a.d === 1 || a.n !== v.n || a.d !== 2 * v.m) out.push("The arc's fraction of π cancels or is whole.");
    const area = areaByEquation(v);
    if (area < 10 || area >= 99.95) out.push("The area is not a two-digit number to 1 decimal place.");
    if (edgeGap(area) < 0.03) out.push("The area is too close to a 3 s.f. rounding edge.");
    if (!ENDS.includes(v.ends)) out.push("The arc's end letters are not from the list.");
    return out;
  },
  answers: (v) => ({ "16": sf3(areaByEquation(v)) }),
  checks: (v) => {
    const f = areaOverPiExact(v);
    return { "16": sf3((f.n * Math.PI) / f.d) };
  },
  key: (v) => `${v.n}|${v.m}|${v.ends}`,
  features: (v): Features => {
    const a = arcOverPi(v), area = areaByEquation(v), rad = v.n / 4;
    return {
      angle: MS.includes(v.m) && 360 % v.m === 0 ? "360/m, m 5, 6 or 8" : "other",
      arc: a.d !== 1 && gcd(a.n, a.d) === 1 && a.n > 1 ? "non-unit stacked fraction of π" : "other",
      radius: Math.round(rad * 100) % 50 !== 0 && Number.isInteger(rad * 4) ? "2 dp (.25 or .75)" : "other",
      answer: area >= 10 && area < 99.95 ? "two digits, 1 dp at 3 s.f." : "other",
    };
  },
  slots: (v) => {
    const a = arcOverPi(v), circ = mul(a, frac(v.m)), exact = areaOverPiExact(v);
    const rad = v.n / 4;
    return {
      P: v.ends[0],
      Q: v.ends[1],
      angle: angleOf(v),
      angleLabel: `${angleOf(v)}°`,
      arc: `{${a.n}π/${a.d}}`,
      m: v.m,
      fraction: `{${angleOf(v)}/360}`,
      circ: `{${circ.n}π/${circ.d}}`,
      circDec: (circ.n / circ.d * Math.PI).toFixed(1),
      r: `${rad}`,
      d: `${rad * 2}`,
      sectorArea: sf3(Math.PI * rad * rad / v.m),
      exactArea: `{${exact.n}/${exact.d}}π`,
      area: sf3(areaByEquation(v)),
      // The 3 s.f. answer and the value cut (not rounded) to 1 dp: either is accepted, as the official range is.
      range: range(areaByEquation(v)),
    };
  },
};
export default maker;
