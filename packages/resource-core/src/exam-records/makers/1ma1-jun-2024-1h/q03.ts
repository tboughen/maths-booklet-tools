/**
 * June 2024 1H Q3: an L-shaped floor plan (a rectangle with its bottom-right corner cut away) has four of its six
 * lengths given. Someone has n tins of paint holding t litres each and thinks 1 litre covers 10 m². (a) Is there enough
 * paint? (find the floor area from two rectangles, then compare it with what the paint covers). (b) A litre actually
 * covers a little more: does that change (a)? (no: more coverage, still enough).
 *
 * Difficulty kept: the same L (notch bottom right, top, left, bottom and right sides given, the two step lengths to
 * work out by subtraction), a floor at most 12 m wide (the big-rectangle product stays in the times tables), a two-digit
 * area that is not a multiple of 10 (so the litres needed have one decimal place), exactly the exam's paint: 3 tins of
 * 2.5 litres (so every route divides cleanly: litres needed ÷ 2.5 terminates, total cover 75 m²), 10 m² per litre,
 * the paint covering 4 to 12 m² more than the floor (the answer is always yes, by a small margin), and in (b) a
 * coverage 1 or 2 m² per litre higher, so the reasoning is always "no effect, still enough". Tins of 1.5 or 3.5 litres
 * were dropped in the fix round: their tins-needed division recurs, which is harder than the exam's ÷ 2.5.
 */
import type { Features } from "../../../engine/family";
import { add, compare, div, frac, mul, type Fraction } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = {
  /** Index into PEOPLE. */
  who: number;
  /** Top (whole width), left (whole height), bottom and right side lengths in metres. */
  W: number;
  H: number;
  b: number;
  r: number;
  /** Number of tins, litres per tin in halves (5 = 2.5 litres), believed and actual m² per litre. */
  n: number;
  t2: number;
  c: number;
  c2: number;
};

const PEOPLE: readonly (readonly [string, string])[] = [
  ["Petra", "she"], ["Amir", "he"], ["Grace", "she"], ["Tomasz", "he"], ["Hana", "she"], ["Leon", "he"],
  ["Maya", "she"], ["Kofi", "he"], ["Isla", "she"], ["Ravi", "he"], ["Zara", "she"], ["Owen", "he"],
];
const NB = "\u00a0";
/** Metres per drawn mm in the plan. */
const MM = 5.5;

/** A terminating decimal as printed: 2.5, 82.5, 6.8, 75. */
function dec(f: Fraction): string {
  for (let places = 0; places <= 3; places++) {
    const scaled = (f.n * 10 ** places) / f.d;
    if (Number.isInteger(scaled)) return (scaled / 10 ** places).toFixed(places);
  }
  throw new Error(`${f.n}/${f.d} is not a short decimal.`);
}
const m2 = (s: string | number) => `${s}${NB}m²`;
const times = (...xs: (string | number)[]) => xs.join(`${NB}×${NB}`);

const area = (v: V) => v.W * v.H - (v.W - v.b) * (v.H - v.r);
const litres = (v: V) => mul(frac(v.n), frac(v.t2, 2));
const cover = (v: V, c: number) => mul(litres(v), frac(c));

function answerA(v: V) {
  return `Yes (${m2(area(v))} and ${m2(dec(cover(v, v.c)))})`;
}
function answerB(v: V) {
  return `No effect: ${PEOPLE[v.who][1]} will still have enough paint, as it now covers ${m2(dec(cover(v, v.c2)))}, more than ${m2(area(v))}`;
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q3",
  version: 2,
  title: "Area of an L-shaped floor and tins of paint",
  draw: (r) => {
    const W = r.int(8, 12), H = r.int(6, Math.min(9, W - 2));
    const shape = { W, H, b: r.int(3, W - 2), r: r.int(3, H - 2) };
    const A = W * H - (W - shape.b) * (H - shape.r);
    // The exam's paint (3 tins of 2.5 litres, 75 m²) covers 4 to 12 m² more than the floor.
    if (75 - A < 4 || 75 - A > 12) return null;
    return { who: r.int(0, PEOPLE.length - 1), ...shape, n: 3, t2: 5, c: 10, c2: r.pick([11, 12]) };
  },
  problems(v) {
    const out: string[] = [];
    const ints = [v.W, v.H, v.b, v.r, v.n, v.t2, v.c, v.c2];
    if (!ints.every(Number.isInteger)) return ["Every value must be a whole number."];
    if (v.who < 0 || v.who >= PEOPLE.length) out.push("The person is not one of the list.");
    if (v.W < 8 || v.W > 12 || v.H < 6 || v.H > 9) out.push("The floor is 8 to 12 m wide and 6 to 9 m deep.");
    if (v.W - v.H < 2) out.push("The floor is at least 2 m wider than it is deep, as on the exam.");
    if (v.b < 3 || v.W - v.b < 2 || v.r < 3 || v.H - v.r < 2) out.push("Each given side is at least 3 m and each step at least 2 m.");
    const lengths = [v.W, v.H, v.b, v.r, v.W - v.b, v.H - v.r];
    if (new Set(lengths).size !== 6) out.push("All six side lengths differ, so no side is mistaken for another.");
    const A = area(v);
    if (A < 40 || A > 99) out.push("The area is a two-digit number of square metres.");
    if (A % 10 === 0) out.push("The area is not a multiple of 10 (the litres needed have one decimal place).");
    if (v.n !== 3 || v.t2 !== 5) out.push("The exam's paint: 3 tins of 2.5 litres (other tin sizes make the tins-needed division recur).");
    if (v.c !== 10) out.push("The believed coverage is 10 m² per litre.");
    if (![11, 12].includes(v.c2)) out.push("The actual coverage is 1 or 2 m² per litre more.");
    const margin = v.n * v.t2 * 5 - A;
    if (margin < 4 || margin > 12) out.push("The paint covers 4 to 12 m² more than the floor.");
    if (v.W * MM > 80 || v.H * MM > 50) out.push("The plan fits the drawing space.");
    return out;
  },
  answers: (v) => ({ "3a": answerA(v), "3b": answerB(v) }),
  checks(v) {
    // Second way: the floor as two upright rectangles side by side (left full height, right above the step), and the
    // paint compared as litres needed against litres held; coverage built up tin by tin.
    const A = v.b * v.H + (v.W - v.b) * v.r;
    const held = Array.from({ length: v.n }, () => frac(v.t2, 2)).reduce(add, frac(0));
    const enough = compare(div(frac(A), frac(v.c)), held) < 0;
    const covered = (c: number) => Array.from({ length: v.n }, () => mul(frac(v.t2, 2), frac(c))).reduce(add, frac(0));
    const stillEnough = compare(div(frac(A), frac(v.c2)), held) < 0;
    return {
      "3a": `${enough ? "Yes" : "No"} (${m2(A)} and ${m2(dec(covered(v.c)))})`,
      "3b": stillEnough && v.c2 > v.c
        ? `No effect: ${PEOPLE[v.who][1]} will still have enough paint, as it now covers ${m2(dec(covered(v.c2)))}, more than ${m2(A)}`
        : "It changes the answer",
    };
  },
  key: (v) => `${v.W}|${v.H}|${v.b}|${v.r}|${v.n}|${v.t2}|${v.c2}`,
  features(v): Features {
    const A = area(v);
    const L = litres(v);
    return {
      shape: "L, notch bottom right, 4 sides given, 2 steps found",
      verdict: compare(frac(A), cover(v, v.c)) < 0 ? "yes" : "no",
      areaDigits: String(A).length,
      litresNeeded: A % 10 === 0 ? "whole" : "one decimal place",
      litresHeld: L.d === 2 ? "ends in .5" : "whole",
      coverage: v.c,
      tins: `${v.n} × ${dec(frac(v.t2, 2))} litres`,
      partB: v.c2 > v.c && compare(div(frac(A), frac(v.c2)), L) < 0 ? "more coverage, still enough" : "changes",
    };
  },
  slots(v) {
    const [name, she] = PEOPLE[v.who];
    const A = area(v), sW = v.W - v.b, sH = v.H - v.r;
    return {
      name, she, She: she[0].toUpperCase() + she.slice(1),
      W: v.W, H: v.H, b: v.b, r: v.r, sW, sH,
      Wm: `${v.W}${NB}m`, Hm: `${v.H}${NB}m`, bm: `${v.b}${NB}m`, rm: `${v.r}${NB}m`,
      // The outline in mm: right b, up H − r, right W − b, up r, left W, down H.
      mmB: v.b * MM, mmUp1: sH * MM, mmStep: sW * MM, mmR: v.r * MM, mmW: v.W * MM, mmH: v.H * MM,
      n: v.n, t: dec(frac(v.t2, 2)), c: v.c, c2: v.c2,
      area: A, cover: dec(cover(v, v.c)), cover2: dec(cover(v, v.c2)), held: dec(litres(v)),
      need: dec(div(frac(A), frac(v.c))),
      tinsNeeded: dec(div(div(frac(A), frac(v.c)), frac(v.t2, 2))),
      big: v.W * v.H, notch: sW * sH, left: v.b * v.H, right: sW * v.r,
      bigCalc: times(v.W, v.H), notchCalc: `(${v.W}${NB}−${NB}${v.b})${NB}×${NB}(${v.H}${NB}−${NB}${v.r})`,
      leftCalc: times(v.b, v.H), rightCalc: `(${v.W}${NB}−${NB}${v.b})${NB}×${NB}${v.r}`,
      coverCalc: times(v.n, dec(frac(v.t2, 2)), v.c),
      cover2Calc: times(v.n, dec(frac(v.t2, 2)), v.c2),
      answerA: answerA(v), answerB: answerB(v),
      lineB1: `No effect: ${she} will still have enough paint,`,
      lineB2: `as it now covers ${m2(dec(cover(v, v.c2)))}, more than ${m2(A)}`,
    };
  },
};
export default maker;
