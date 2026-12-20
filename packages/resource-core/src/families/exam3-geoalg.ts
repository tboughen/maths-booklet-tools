/**
 * Exam-first geometry, algebra and statistics families, batch 3 (20 Dec 2026; ./exam-helpers.ts). The exam parts each
 * family copies are named on it. Angles and lengths are text unless a tool draws them; answers that need rounding say
 * so on the card, and values close to a rounding boundary are refused.
 */
import type { Features } from "../engine/family";
import { add, answerText, frac, mul } from "../engine/fraction";
import { alg, exprText } from "./a4-helpers";
import { examFamily, NB, line, num, signed, text, decimalOf, sum, type Item, type Shown } from "./exam-helpers";
import { dec } from "./np17-review-helpers";
import { iqrEnvelope, readAt, running, split, type IqrValues } from "./sp-grouped-cumulative";

const DEG = Math.PI / 180;
const oneDp = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
/** Within a twentieth of a unit of a rounding boundary at `dp` decimal places. */
const nearBoundary = (x: number, dp: number) => Math.abs((((x * 10 ** dp) % 1) + 1) % 1 - 0.5) < 0.05;
const cellOf = (t: string, hidden = false) => ({ text: t, state: hidden ? ("hidden" as const) : ("supplied" as const) });

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm3.10-cuboid-volume: GM3.10 Use and apply the formula to calculate the volume of cuboids (Year 8). Exam parts: JUN
 * 2017 1F Q9 (a cuboid 5 cm by 3 cm by 2 cm), NOV 2018 2F Q14 (a box with a decimal edge), JUN 2019 3F Q17 (the height
 * from the volume).
 * Answer, two ways: length × width × height in tenths; and counting layers: the area of the base, added up layer by
 * layer (for the height, layers until the volume is reached).
 */
type CuboidValues = { level: number; l: number; w: number; h: number; ctx: number };
// l, w, h in tenths of a cm.
const BOX = ["cuboid", "box", "fish tank", "brick"] as const;
/** Each thing's believable edges in whole cm: [length, width, height] ranges. */
const BOX_CM: Record<number, [number, number][]> = { 0: [[3, 15], [2, 12], [2, 12]], 1: [[10, 40], [6, 30], [4, 25]], 2: [[40, 80], [20, 40], [25, 50]], 3: [[20, 24], [9, 12], [5, 8]] };
export const cuboidVolume = examFamily<CuboidValues>({
  id: "gm3.10-cuboid-volume",
  version: 2,
  objective: "GM3.10",
  title: "Volume of a cuboid",
  starterForm: true,
  levels: [
    { level: 1, name: "Whole lengths", adds: "The volume of a cuboid with whole-number edges in cm." },
    { level: 2, name: "A decimal edge", adds: "The volume of a cuboid with one edge such as 2.5 cm." },
    { level: 3, name: "A missing edge", adds: "The height of a cuboid from its volume, length and width." },
  ],
  draw(r, level) {
    const ctx = level === 3 ? 0 : r.int(0, BOX.length - 1);
    const [L, W, H] = BOX_CM[ctx].map(([a, b]) => r.int(a, b) * 10);
    // Level 2: one edge (the height) ends in .5.
    return { level, l: L, w: W, h: level === 2 ? H + 5 : H, ctx };
  },
  problems(v) {
    const out: string[] = [];
    if (v.l === v.w || v.w === v.h || v.l === v.h) out.push("Three different edges.");
    if (v.l < v.w) out.push("The length is the longest base edge.");
    const [L, W, H] = BOX_CM[v.ctx] ?? BOX_CM[0];
    const inside = (x: number, [a, b]: [number, number], half: boolean) => x >= a * 10 && x <= b * 10 + (half ? 5 : 0);
    if (!inside(v.l, L, false) || !inside(v.w, W, false) || !inside(v.h, H, v.level === 2)) out.push("Believable edges for the thing (BOX_CM, edges in tenths of a cm).");
    if ((v.h % 10 === 5) !== (v.level === 2) || v.l % 10 || v.w % 10) out.push("Only level 2 has a .5 edge (the height).");
    return out;
  },
  answer(v) {
    const vol = (v.l * v.w * v.h) / 1000;
    return v.level === 3 ? `${num(v.h / 10)}${NB}cm` : `${num(vol)}${NB}cm³`;
  },
  check(v) {
    const base = (v.l / 10) * (v.w / 10);
    if (v.level === 3) {
      const vol = (v.l * v.w * v.h) / 1000;
      let layers = 0;
      while ((layers + 1) * base <= vol + 1e-9) layers++;
      return `${num(layers)}${NB}cm`;
    }
    // Layers of the base, one tenth of a cm at a time.
    let total = 0;
    for (let i = 0; i < v.h; i++) total += base / 10;
    return `${num(Math.round(total * 100) / 100)}${NB}cm³`;
  },
  key: (v) => `${v.level}|${v.l}|${v.w}|${v.h}|${v.ctx}`,
  features: (v): Features => ({ thing: BOX[v.ctx] }),
  show(v): Shown {
    const d = (n: number) => `${decimalOf(n, 1)}${NB}cm`;
    if (v.level === 3)
      return {
        ask: `A cuboid has a volume of ${num((v.l * v.w * v.h) / 1000)}${NB}cm³. The cuboid is ${d(v.l)} long and ${d(v.w)} wide. Work out the height of the cuboid.`,
        full: [line(`${num((v.l * v.w) / 100)}`, "cm²", "Area of the base:")],
        answer: line(cuboidVolume.answer(v)),
      };
    const thing = BOX[v.ctx];
    return { ask: `A ${thing} is ${d(v.l)} long, ${d(v.w)} wide and ${d(v.h)} high. Work out the volume of the ${thing}.`, answer: line(cuboidVolume.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm11.08-trig-side and gm11.10-trig-angle: GM11.08 / GM11.10 Set up and solve a trigonometric equation to find a
 * missing side or angle in a right-angled triangle (Year 9). Exam parts: JUN 2017 3F Q24 / 3H Q6 (a side with sin), NOV
 * 2018 2H Q5 (an angle with tan), JUN 2019 2F Q25 (a side with cos), MOCK SET 05 3H Q7 (the hypotenuse), JUN 2022 3H Q4
 * (the angle a ladder makes with the ground).
 * Triangle ABC has the right angle at B; the angle used is at A. Lengths in tenths of a cm.
 * Answer, two ways: the trig ratio; and building the whole triangle another way (the third side by Pythagoras, then a
 * different ratio, or atan2 of the two legs).
 */
type TrigValues = { level: number; angle: number; len: number; kind: number };
// kind for sides: 0 opposite from hypotenuse (sin), 1 adjacent from hypotenuse (cos), 2 opposite from adjacent (tan),
// 3 hypotenuse from opposite (÷ sin), 4 hypotenuse from adjacent (÷ cos), 5 adjacent from opposite (÷ tan).
const SIDE_KINDS = [[0], [1, 2], [3, 4, 5]] as const;
/** All three sides from the angle and the given side: [opposite BC, adjacent AB, hypotenuse AC]. */
function triangle(v: TrigValues): [number, number, number] {
  const a = v.angle * DEG, L = v.len / 10;
  if (v.kind === 0 || v.kind === 1) return [L * Math.sin(a), L * Math.cos(a), L];
  if (v.kind === 2 || v.kind === 4) return [L * Math.tan(a), L, L / Math.cos(a)];
  return [L, L / Math.tan(a), L / Math.sin(a)];
}
const SIDE_NAMES = ["*BC*", "*AB*", "*AC*"] as const;
const sideGiven = (k: number) => (k === 0 || k === 1 ? 2 : k === 2 || k === 4 ? 1 : 0);
const sideWanted = (k: number) => [0, 1, 0, 2, 2, 1][k];
export const trigSide = examFamily<TrigValues>({
  id: "gm11.08-trig-side",
  version: 1,
  objective: "GM11.08",
  title: "Trigonometry: a missing side",
  columns: 2,
  levels: [
    { level: 1, name: "Opposite from hypotenuse", adds: "Use sin to find the side opposite the angle from the hypotenuse." },
    { level: 2, name: "Cos or tan", adds: "Use cos (adjacent from hypotenuse) or tan (opposite from adjacent)." },
    { level: 3, name: "The side is on the bottom", adds: "The missing side divides: the hypotenuse from a shorter side, or the adjacent from the opposite." },
  ],
  draw(r, level) {
    return { level, angle: r.int(15, 75), len: r.int(30, 250), kind: r.pick([...SIDE_KINDS[level - 1]]) };
  },
  problems(v) {
    const x = triangle(v)[sideWanted(v.kind)];
    const out: string[] = [];
    if (nearBoundary(x, 1)) out.push("The answer is not close to a rounding boundary.");
    if (x < 1 || x > 40) out.push("A believable length (1 to 40 cm).");
    return out;
  },
  answer: (v) => `${oneDp(triangle(v)[sideWanted(v.kind)])}${NB}cm`,
  check(v) {
    // The given side and the angle make one of the other two sides by a different ratio; Pythagoras gives the third.
    const L = v.len / 10, g = sideGiven(v.kind), w = sideWanted(v.kind);
    let opp: number, adj: number, hyp: number;
    if (g === 2) { opp = L * Math.cos((90 - v.angle) * DEG); adj = Math.sqrt(L * L - opp * opp); hyp = L; }
    else if (g === 1) { adj = L; hyp = L / Math.sin((90 - v.angle) * DEG); opp = Math.sqrt(hyp * hyp - adj * adj); }
    else { opp = L; adj = L * Math.tan((90 - v.angle) * DEG); hyp = Math.sqrt(opp * opp + adj * adj); }
    return `${oneDp([opp, adj, hyp][w])}${NB}cm`;
  },
  key: (v) => `${v.level}|${v.angle}|${v.len}|${v.kind}`,
  features: (v): Features => ({ kind: v.kind }),
  show(v): Shown {
    return {
      ask: `*ABC* is a right-angled triangle. Angle *ABC* = 90°. Angle *BAC* = ${v.angle}°. ${SIDE_NAMES[sideGiven(v.kind)]} = ${decimalOf(v.len, 1)}${NB}cm. Work out the length of ${SIDE_NAMES[sideWanted(v.kind)]}. Give your answer correct to 1 decimal place.`,
      answer: line(trigSide.answer(v)),
    };
  },
});

type AngleValues = { level: number; p: number; q: number; pair: number; ctx: number };
// pair: 0 opposite and hypotenuse (sin), 1 adjacent and hypotenuse (cos), 2 opposite and adjacent (tan). p, q tenths.
const angleOf = (v: AngleValues) => {
  const p = v.p / 10, q = v.q / 10;
  return (v.pair === 0 ? Math.asin(p / q) : v.pair === 1 ? Math.acos(p / q) : Math.atan(p / q)) / DEG;
};
export const trigAngle = examFamily<AngleValues>({
  id: "gm11.10-trig-angle",
  version: 2,
  objective: "GM11.10",
  title: "Trigonometry: a missing angle",
  columns: 2,
  levels: [
    { level: 1, name: "Tan", adds: "Find an angle from the two shorter sides." },
    { level: 2, name: "Sin, cos or tan", adds: "Choose the ratio from the two sides given (hypotenuse or not), then find the angle." },
    { level: 3, name: "In context", adds: "The angle a ladder makes with the ground, or a ramp makes with the floor." },
  ],
  draw(r, level) {
    if (level === 1 || (level === 2 && r.chance(1 / 3))) return { level, p: r.int(20, 150), q: r.int(20, 150), pair: 2, ctx: 0 };
    if (level === 3) {
      // A ladder 3 to 8 m long with its foot 0.8 to 2.5 m out (cos), or a ramp rising 0.2 to 1 m over 2 to 8 m (tan).
      return r.chance(0.5) ? { level, p: r.int(8, 25), q: r.int(30, 80), pair: 1, ctx: 1 } : { level, p: r.int(2, 10), q: r.int(20, 80), pair: 2, ctx: 2 };
    }
    const q = r.int(40, 200);
    return { level, p: r.int(15, q - 10), q, pair: r.int(0, 1), ctx: 0 };
  },
  problems(v, level) {
    const out: string[] = [];
    const x = angleOf(v);
    if (!Number.isFinite(x) || x < 5 || x > 85) out.push("An angle from 5° to 85°.");
    if (nearBoundary(x, 1)) out.push("The answer is not close to a rounding boundary.");
    if (v.pair === 2 && v.p === v.q) out.push("Two different sides.");
    if (level === 1 && v.pair !== 2) out.push("Level 1 uses tan.");
    if (level === 3 && v.ctx === 1 && 3 * v.p > v.q) out.push("The ladder's foot is at most a third of its length out.");
    return out;
  },
  answer: (v) => `${oneDp(angleOf(v))}°`,
  check(v) {
    // Both legs of the triangle, then atan2.
    const p = v.p / 10, q = v.q / 10;
    const [opp, adj] = v.pair === 0 ? [p, Math.sqrt(q * q - p * p)] : v.pair === 1 ? [Math.sqrt(q * q - p * p), p] : [p, q];
    return `${oneDp(Math.atan2(opp, adj) / DEG)}°`;
  },
  key: (v) => `${v.level}|${v.p}|${v.q}|${v.pair}|${v.ctx}`,
  features: (v): Features => ({ ratio: ["sin", "cos", "tan"][v.pair] }),
  show(v): Shown {
    const a = decimalOf(v.p, 1), b = decimalOf(v.q, 1);
    if (v.ctx === 1) return { ask: `A ladder ${b}${NB}m long leans against a vertical wall. The foot of the ladder is on horizontal ground, ${a}${NB}m from the wall. Work out the size of the angle the ladder makes with the ground. Give your answer correct to 1 decimal place.`, answer: line(trigAngle.answer(v)) };
    if (v.ctx === 2) return { ask: `A ramp rises ${a}${NB}m over a horizontal distance of ${b}${NB}m. Work out the size of the angle the ramp makes with the horizontal. Give your answer correct to 1 decimal place.`, answer: line(trigAngle.answer(v)) };
    const given = v.pair === 0 ? `*BC* = ${a}${NB}cm and *AC* = ${b}${NB}cm` : v.pair === 1 ? `*AB* = ${a}${NB}cm and *AC* = ${b}${NB}cm` : `*BC* = ${a}${NB}cm and *AB* = ${b}${NB}cm`;
    return { ask: `*ABC* is a right-angled triangle. Angle *ABC* = 90°. ${given}. Work out the size of angle *BAC*. Give your answer correct to 1 decimal place.`, answer: line(trigAngle.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm5.04-midpoint: GM5.04 Solve geometrical problems on coordinate axes, including the midpoint of a line segment
 * (Year 8). Exam parts: JUN 2018 1F Q17 (the midpoint of AB), NOV 2019 1F Q20 (negative coordinates), JUN 2017 2F Q21
 * (M is the midpoint of AB: find B).
 * Answer, two ways: the mean of the coordinates; and stepping half the way from A to B (or the same step again from M).
 */
type MidValues = { level: number; ax: number; ay: number; bx: number; by: number };
const pt = (x: number, y: number) => `(${signed2(x)}, ${signed2(y)})`;
const signed2 = (n: number) => (n < 0 ? `−${num(-n)}` : num(n));
export const midpoint = examFamily<MidValues>({
  id: "gm5.04-midpoint",
  version: 2,
  objective: "GM5.04",
  title: "The midpoint of a line segment",
  starterForm: true,
  levels: [
    { level: 1, name: "Positive coordinates", adds: "The midpoint of AB with positive whole-number coordinates." },
    { level: 2, name: "Negatives and halves", adds: "Negative coordinates, and a midpoint that may have a half." },
    { level: 3, name: "Find the other end", adds: "M is the midpoint of AB: from A and M, find B." },
  ],
  draw(r, level) {
    const c = () => (level === 1 ? r.int(1, 12) : r.int(-9, 9));
    return { level, ax: c(), ay: c(), bx: c(), by: c() };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.ax === v.bx || v.ay === v.by) out.push("AB is not horizontal or vertical.");
    if (level === 1 && [v.ax, v.ay, v.bx, v.by].some((n) => n < 1)) out.push("Level 1 coordinates are positive (from 1).");
    if (level === 1 && ((v.ax + v.bx) % 2 !== 0 || (v.ay + v.by) % 2 !== 0)) out.push("Level 1 midpoints are whole.");
    if (level === 2 && ![v.ax, v.ay, v.bx, v.by].some((n) => n < 0)) out.push("Level 2 has a negative coordinate.");
    if (level === 3 && ((v.ax + v.bx) % 2 !== 0 || (v.ay + v.by) % 2 !== 0)) out.push("M has whole coordinates.");
    return out;
  },
  answer(v) {
    return v.level === 3 ? pt(v.bx, v.by) : pt((v.ax + v.bx) / 2, (v.ay + v.by) / 2);
  },
  check(v) {
    if (v.level === 3) {
      const mx = (v.ax + v.bx) / 2, my = (v.ay + v.by) / 2;
      return pt(mx + (mx - v.ax), my + (my - v.ay));
    }
    return pt(v.ax + (v.bx - v.ax) / 2, v.ay + (v.by - v.ay) / 2);
  },
  key: (v) => `${v.level}|${v.ax}|${v.ay}|${v.bx}|${v.by}`,
  features: (v): Features => ({ half: (v.ax + v.bx) % 2 || (v.ay + v.by) % 2 ? "yes" : "no" }),
  show(v): Shown {
    if (v.level === 3) {
      const m = pt((v.ax + v.bx) / 2, (v.ay + v.by) / 2);
      return { ask: `*A* is the point ${pt(v.ax, v.ay)}. *M* is the point ${m}. *M* is the midpoint of the line segment *AB*. Find the coordinates of *B*.`, answer: line(midpoint.answer(v)) };
    }
    return { ask: `*A* is the point ${pt(v.ax, v.ay)}. *B* is the point ${pt(v.bx, v.by)}. Find the coordinates of the midpoint of *AB*.`, answer: line(midpoint.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm17.15-area-sine: GM17.15 Know and use area = ½ab sin C to calculate the area of any triangle (Year 11). Exam parts:
 * JUN 2017 3H Q15 (two sides and the included angle), NOV 2018 1H Q17, JUN 2019 2H Q12 (an obtuse included angle),
 * MOCK SET 02 3H Q16 (find the angle from the area).
 * Answer, two ways: ½ab sin C; and the third side by the cosine rule, then Heron's formula (level 3: the angle back
 * from the area by atan2 of sin and cos).
 */
type AreaValues = { level: number; a: number; b: number; C: number };
// a, b in tenths of a cm; C in degrees (level 3: the area in tenths of a cm², the acute angle to find).
export const areaSine = examFamily<AreaValues>({
  id: "gm17.15-area-sine",
  version: 1,
  objective: "GM17.15",
  title: "Area of a triangle: ½ab sin C",
  columns: 2,
  levels: [
    { level: 1, name: "An acute angle", adds: "The area of a triangle from two sides and the acute angle between them, to 3 significant figures." },
    { level: 2, name: "An obtuse angle", adds: "The angle between the two sides is obtuse." },
    { level: 3, name: "Find the angle", adds: "From the area and two sides, the acute angle between them, to 1 decimal place." },
  ],
  draw(r, level) {
    return { level, a: r.int(40, 150), b: r.int(40, 150), C: level === 2 ? r.int(95, 160) : level === 3 ? r.int(200, 850) / 10 : r.int(20, 85) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.a === v.b) out.push("Two different sides.");
    if (level < 3) {
      const x = triArea(v);
      if (nearBoundary(x / 10 ** (Math.floor(Math.log10(x)) - 2), 0)) out.push("The answer is not close to a rounding boundary.");
    } else if (nearBoundary(angleFromArea(v), 1)) out.push("The angle is not close to a rounding boundary.");
    return out;
  },
  answer(v) {
    if (v.level === 3) return `${oneDp(angleFromArea(v))}°`;
    return `${sig3(triArea(v))}${NB}cm²`;
  },
  check(v) {
    const a = v.a / 10, b = v.b / 10;
    if (v.level === 3) {
      // The printed area (3 significant figures would move the angle, so the card prints it to 2 decimal places).
      const area = Number(areaText(v));
      const s = (2 * area) / (a * b), c = Math.sqrt(1 - s * s);
      return `${oneDp(Math.atan2(s, c) / DEG)}°`;
    }
    // Cosine rule for the third side, then Heron.
    const c = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(v.C * DEG)), s = (a + b + c) / 2;
    return `${sig3(Math.sqrt(s * (s - a) * (s - b) * (s - c)))}${NB}cm²`;
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.C}`,
  features: (v): Features => ({ obtuse: v.C > 90 ? "yes" : "no" }),
  show(v): Shown {
    const a = decimalOf(v.a, 1), b = decimalOf(v.b, 1);
    if (v.level === 3)
      return { ask: `In triangle *ABC*, *AB* = ${a}${NB}cm, *AC* = ${b}${NB}cm and angle *BAC* is acute. The area of the triangle is ${areaText(v)}${NB}cm². Work out the size of angle *BAC*. Give your answer correct to 1 decimal place.`, answer: line(areaSine.answer(v)) };
    return { ask: `In triangle *ABC*, *AB* = ${a}${NB}cm, *AC* = ${b}${NB}cm and angle *BAC* = ${v.C}°. Work out the area of the triangle. Give your answer correct to 3 significant figures.`, answer: line(areaSine.answer(v)) };
  },
});
const triArea = (v: AreaValues) => 0.5 * (v.a / 10) * (v.b / 10) * Math.sin(v.C * DEG);
/** Level 3's answer from the printed area: sin C = 2 × area ÷ ab. */
const angleFromArea = (v: AreaValues) => Math.asin((2 * Number(areaText(v))) / ((v.a / 10) * (v.b / 10))) / DEG;
const areaText = (v: AreaValues) => (Math.round(triArea(v) * 100) / 100).toFixed(2);
/** 3 significant figures as printed, keeping a trailing zero (27.0, not 27). Areas here are under 1000. */
function sig3(x: number): string {
  const e = Math.floor(Math.log10(Math.abs(x)));
  const p = 10 ** (e - 2);
  return (Math.round(x / p) * p).toFixed(Math.max(0, 2 - e));
}

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a19.05-turning-point: A19.05 Deduce the turning point of a quadratic function by completing the square (Year 11).
 * Exam parts: JUN 2017 1H Q20 (write x² + 6x + 2 in the form (x + a)² + b), NOV 2018 3H Q19 (hence the turning point),
 * JUN 2019 1H Q21 (an odd x coefficient: halves).
 * Answer, two ways: completing the square (half the x coefficient); and the vertex x = −b ÷ 2, y = f(−b ÷ 2), as exact
 * fractions.
 */
type TurnValues = { level: number; b: number; c: number };
const sq = (h: ReturnType<typeof frac>, k: ReturnType<typeof frac>) => {
  const hs = h.n < 0 ? `*x* − ${answerText(frac(-h.n, h.d))}` : `*x* + ${answerText(h)}`;
  return `(${hs})^2 ${k.n < 0 ? "−" : "+"} ${answerText(frac(Math.abs(k.n), k.d))}`;
};
const ptFrac = (x: ReturnType<typeof frac>, y: ReturnType<typeof frac>) => `(${x.n < 0 ? "−" : ""}${answerText(frac(Math.abs(x.n), x.d))}, ${y.n < 0 ? "−" : ""}${answerText(frac(Math.abs(y.n), y.d))})`;
export const turningPoint = examFamily<TurnValues>({
  id: "a19.05-turning-point",
  version: 1,
  objective: "A19.05",
  title: "Completing the square and turning points",
  starterForm: true,
  levels: [
    { level: 1, name: "Complete the square", adds: "Write *x*^2 + *bx* + *c* in the form (*x* + *p*)^2 + *q*, with *b* even." },
    { level: 2, name: "The turning point", adds: "Write down the coordinates of the turning point of *y* = *x*^2 + *bx* + *c* (by completing the square)." },
    { level: 3, name: "An odd coefficient", adds: "Complete the square when *b* is odd, so *p* and *q* are fractions." },
  ],
  draw(r, level) {
    return { level, b: level === 3 ? 2 * r.int(-6, 5) + 1 : 2 * r.int(-7, 7), c: r.int(-15, 15) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.b === 0 || v.c === 0) out.push("Both an x term and a number.");
    if (v.c === (v.b / 2) ** 2) out.push("Not already a perfect square.");
    return out;
  },
  answer(v) {
    const h = frac(v.b, 2), k = add(frac(v.c), mul(mul(h, h), frac(-1)));
    if (v.level === 2) return ptFrac(mul(h, frac(-1)), k);
    return alg(sq(h, k));
  },
  check(v) {
    // Vertex: x = −b/2; y = f(x) = x² + bx + c.
    const x = frac(-v.b, 2), y = add(add(mul(x, x), mul(frac(v.b), x)), frac(v.c));
    if (v.level === 2) return ptFrac(x, y);
    return alg(sq(mul(x, frac(-1)), y));
  },
  key: (v) => `${v.level}|${v.b}|${v.c}`,
  features: (v): Features => ({ sign: v.b < 0 ? "minus" : "plus" }),
  show(v): Shown {
    const e = alg(exprText([{ c: 1, v: "x^2" }, { c: v.b, v: "x" }, { c: v.c, v: "" }]));
    if (v.level === 2) return { ask: `Write down the coordinates of the turning point of the graph of ${alg("y")} = ${e}`, full: [line(turningPoint.answer({ ...v, level: 1 }), "", "Completed square:")], answer: line(turningPoint.answer(v)) };
    return { ask: `Write ${e} in the form (${alg("x")} + ${alg("p")})^2 + ${alg("q")}, where ${alg("p")} and ${alg("q")} are numbers.`, part: e, answer: line(turningPoint.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a12.12-cubic-table and a12.13-reciprocal-table: A12.12 Plot graphs of cubic functions and A12.13 Plot and interpret
 * graphs of reciprocal functions (Year 9). Exam parts: JUN 2018 2H Q9a (complete the table for y = x³ − 3x), NOV 2019
 * 1H Q11a (y = x³ + 2), JUN 2017 3H Q12a (y = 4/x), MOCK SET 04 2H Q8a (y = 6/x for x from 0.5). The family asks the
 * table only: drawing the graph is its own skill.
 * Answer, two ways: substituting each x; and (cubic) the first three values by nested multiplication, then the rest
 * from the constant third difference (6 for x³ in steps of 1); (reciprocal) the decimal y whose product with x is k,
 * found by trying y in steps of 0.001 (0.1 when rounding), never by dividing.
 */
type CurveValues = { level: number; k: number; c: number; xs: number[]; hide: number[] };
const curveTable = (xs: readonly string[], ys: readonly string[], hide: readonly boolean[]): Item =>
  ({ type: "table", rows: [[cellOf(alg("x")), ...xs.map((x) => cellOf(x))], [cellOf(alg("y")), ...ys.map((y, i) => cellOf(y, hide[i]))]] }) as unknown as Item;
const fracText = (n: number, d: number) => dec(frac(n, d));
export const cubicTable = examFamily<CurveValues>({
  id: "a12.12-cubic-table",
  version: 2,
  objective: "A12.12",
  title: "Table of values for a cubic",
  columns: 1,
  levels: [
    { level: 1, name: "x³ + c", adds: "Complete a table for *y* = *x*^3 + *c* from *x* = −2 to 2." },
    { level: 2, name: "x³ − kx", adds: "Complete a table for *y* = *x*^3 − *kx* (+ *c*)." },
    { level: 3, name: "Out to ±3", adds: "Complete a table for *y* = *x*^3 − *kx* + *c* from *x* = −3 to 1 or −1 to 3 (a card table holds five *x* values), with large values." },
  ],
  draw(r, level) {
    const hide = r.shuffle([0, 1, 2, 3, 4]).slice(0, 3).sort((a, b) => a - b);
    const x0 = level === 3 ? r.pick([-3, -1]) : -2;
    return { level, k: level === 1 ? 0 : r.int(1, 6), c: level === 2 && r.chance(0.5) ? 0 : r.int(-8, 8), xs: Array.from({ length: 5 }, (_, i) => x0 + i), hide };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 1 && v.c === 0) out.push("A number is added.");
    if (level === 3 && v.c === 0) out.push("A number is added.");
    if (level === 3 && !v.hide.includes(v.xs[0] === -3 ? 0 : 4)) out.push("The value at x = −3 or 3 is one of the hidden cells.");
    if (v.xs.some((x) => Math.abs(cubicY(v, x)) > 40)) out.push("Values fit the graph (at most 40).");
    return out;
  },
  answer: (v) => v.hide.map((i) => signed(cubicY(v, v.xs[i]))).join(", "),
  check(v) {
    // The first three values by nested multiplication ((x × x − k) × x + c), then each next value from the differences:
    // the third difference of x³ − kx + c in steps of 1 is always 6.
    const ys = v.xs.slice(0, 3).map((x) => (x * x - v.k) * x + v.c);
    let d1 = ys[2] - ys[1], d2 = ys[2] - 2 * ys[1] + ys[0];
    while (ys.length < v.xs.length) { d2 += 6; d1 += d2; ys.push(ys[ys.length - 1] + d1); }
    return v.hide.map((i) => signed(ys[i])).join(", ");
  },
  key: (v) => `${v.level}|${v.k}|${v.c}|${v.xs.join(",")}|${v.hide.join(",")}`,
  features: (v): Features => ({ k: v.k }),
  show(v): Shown {
    const eq = alg(`y = ${exprText([{ c: 1, v: "x^3" }, { c: -v.k, v: "x" }, { c: v.c, v: "" }])}`);
    return { ask: `Complete the table of values for ${eq.replace(/ /g, NB)}`, answer: curveTable(v.xs.map(signed), v.xs.map((x) => signed(cubicY(v, x))), v.xs.map((_, i) => v.hide.includes(i))) };
  },
});
const cubicY = (v: CurveValues, x: number) => x ** 3 - v.k * x + v.c;

// Reciprocal: xs in tenths (0.5 is 5); level 3 adds c (y = k/x + c).
export const reciprocalTable = examFamily<CurveValues>({
  id: "a12.13-reciprocal-table",
  version: 3,
  objective: "A12.13",
  title: "Table of values for a reciprocal graph",
  columns: 1,
  levels: [
    { level: 1, name: "Exact values", adds: "Complete a table for *y* = {*k*/*x*} where each *y* is a whole number or a short exact decimal." },
    { level: 2, name: "Round to 1 dp", adds: "Complete a table for *y* = {*k*/*x*}, giving values correct to 1 decimal place." },
    { level: 3, name: "Plus a number", adds: "Complete a table for *y* = {*k*/*x*} + *c*." },
  ],
  draw(r, level) {
    const hide = r.shuffle([1, 2, 3, 4, 5]).slice(0, 3).sort();
    const xs = r.pick([[5, 10, 20, 30, 40, 50], [5, 10, 20, 40, 50, 80], [5, 10, 15, 20, 30, 60]]);
    return { level, k: r.int(2, 12), c: level === 3 ? r.pick([-3, -2, -1, 1, 2, 3]) : 0, xs: xs.slice(0, 5), hide: hide.map((i) => i - 1) };
  },
  problems(v, level) {
    const out: string[] = [];
    const exact = v.xs.every((x) => isShortDec(frac(10 * v.k, x)));
    if (level !== 2 && !exact) out.push("Every value is whole or a short decimal.");
    if (level === 2) {
      if (!v.hide.some((i) => 10 % frac(10 * v.k, v.xs[i]).d !== 0)) out.push("A hidden value needs rounding (not already a whole number of tenths).");
      if (v.hide.some((i) => nearBoundary((10 * v.k) / v.xs[i], 1))) out.push("No value is close to a rounding boundary.");
    }
    return out;
  },
  answer: (v) => v.hide.map((i) => recipY(v, i)).join(", "),
  check(v) {
    // x × y = k: x is X tenths. Exact: try y = m thousandths until X × m reaches 10000k. Rounding: the y in tenths
    // (t) whose product X × t is nearest 100k.
    return v.hide.map((i) => {
      const X = v.xs[i];
      if (v.level === 2) {
        let t = 0;
        while (Math.abs(X * (t + 1) - 100 * v.k) < Math.abs(X * t - 100 * v.k)) t++;
        return minus((t / 10).toFixed(1));
      }
      let m = 0;
      while (X * m < 10000 * v.k) m++;
      return X * m === 10000 * v.k ? minus(dec(add(frac(m, 1000), frac(v.c)))) : "none";
    }).join(", ");
  },
  key: (v) => `${v.level}|${v.k}|${v.c}|${v.xs.join(",")}|${v.hide.join(",")}`,
  features: (v): Features => ({ k: v.k }),
  show(v): Shown {
    const eq = `${alg("y")} = {${v.k}/${alg("x")}}${v.c ? ` ${v.c < 0 ? "−" : "+"} ${Math.abs(v.c)}` : ""}`;
    const ask = `Complete the table of values for ${eq.replace(/ /g, NB)}${v.level === 2 ? ". Give your values correct to 1 decimal place." : ""}`;
    return { ask, answer: curveTable(v.xs.map((x) => fracText(x, 10)), v.xs.map((_, i) => recipY(v, i)), v.xs.map((_, i) => v.hide.includes(i))) };
  },
});
const isShortDec = (f: ReturnType<typeof frac>) => { let d = f.d; while (d % 2 === 0) d /= 2; while (d % 5 === 0) d /= 5; return d === 1 && f.d <= 100; };
function recipY(v: CurveValues, i: number): string {
  const y = (10 * v.k) / v.xs[i] + v.c;
  return minus(v.level === 2 ? oneDp(y) : num(Math.round(y * 1e6) / 1e6));
}
const minus = (t: string) => t.replace(/^-/, "−");

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp10.10-cf-quartiles: SP10.10 Use a cumulative frequency curve to estimate the quartiles for grouped continuous data
 * (Year 11). Exam parts: JUN 2018 3H Q10 (an estimate for the median), NOV 2019 2H Q11 (the lower quartile), MOCK SET
 * 06 3H Q9. The curve is the Charts tool's, as sp10.11-cf-iqr draws it; the running totals asked for land on class ends.
 * Answer, two ways: the class end where the running total reaches n/2 (or n/4, 3n/4); and walking along the plotted
 * points to that running total.
 */
type QuartileValues = IqrValues & { which: number };
// which: 0 median, 1 lower quartile, 2 upper quartile.
const WHICH = ["the median", "the lower quartile", "the upper quartile"] as const;
const target = (v: QuartileValues) => (sum(v.f) * [2, 1, 3][v.which]) / 4;
export const cfQuartiles = examFamily<QuartileValues>({
  id: "sp10.10-cf-quartiles",
  version: 1,
  objective: "SP10.10",
  title: "Median and quartiles from a cumulative frequency graph",
  columns: 1,
  levels: [
    { level: 1, name: "The median", adds: "Read across at *n*/2 and down: an estimate for the median." },
    { level: 2, name: "A quartile", adds: "Read across at *n*/4 or 3*n*/4: an estimate for the lower or upper quartile." },
  ],
  draw(r, level) {
    // Each quarter of the people fills a whole number of classes, so n/4, n/2 and 3n/4 all land on class ends.
    const n = r.pick([40, 60, 80, 120]), K = r.int(5, 7);
    const per = split(r, K, 4, 1);
    if (!per) return null;
    const parts = per.map((k) => split(r, n / 4, k, 1));
    if (parts.some((p) => !p)) return null;
    const f = parts.flatMap((p) => p as number[]);
    return { level, start: r.pick([0, 10, 20, 40]), width: r.pick([1, 2, 5, 10, 20, 25]), f, which: level === 1 ? 0 : r.int(1, 2) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.f.some((x) => x < 1)) out.push("Every class has someone in it.");
    if (Math.max(...v.f) > sum(v.f) / 2) out.push("No class holds more than half.");
    if (!running(v.f).includes(target(v))) out.push("The running total asked for lands on a class end.");
    if (v.f.some((x, i) => i > 0 && i < v.f.length - 1 && 2 * x < Math.min(v.f[i - 1], v.f[i + 1]))) out.push("No flat step between two steep parts.");
    // The same readable scales as sp10.11: 20 mm a class, 10 mm for seven classes or classes 25 wide.
    const mm = v.f.length > 6 || v.width === 25 ? 10 : 20;
    if (![1, 2, 5, 10, 20, 50].includes((v.width * 2 * 10) / mm)) out.push("Each small square across is a readable amount.");
    return out;
  },
  answer(v) {
    const i = running(v.f).indexOf(target(v));
    return i < 0 ? "none" : num(v.start + (i + 1) * v.width);
  },
  check: (v) => dec(readAt(v, frac(target(v)))),
  key: (v) => `${v.level}|${v.start}|${v.width}|${v.f.join(",")}|${v.which}`,
  features: (v): Features => ({ which: WHICH[v.which] }),
  show(v): Shown {
    return {
      before: [text(`The cumulative frequency graph shows the times, *t* minutes, ${sum(v.f)} people took to finish a puzzle.`), { type: "diagram", diagram: { tool: "charts", envelope: iqrEnvelope(v) } } as unknown as Item],
      ask: `Use the graph to find an estimate for ${WHICH[v.which]}.`,
      answer: line(cfQuartiles.answer(v), "minutes"),
    };
  },
});

export const EXAM3_GEOALG = [cuboidVolume, trigSide, trigAngle, midpoint, areaSine, turningPoint, cubicTable, reciprocalTable, cfQuartiles] as const;
