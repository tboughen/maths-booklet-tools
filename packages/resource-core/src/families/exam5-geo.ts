/**
 * Exam-first geometry families, batch 5 (20 Dec 2026; ./exam-helpers.ts): rectilinear area, parts of a circle,
 * angles round a point, sector area, the angle between a line and a plane, and the sine rule for a side. Pictures come
 * only from the diagram tools (area, angles, solids), every one marked "Diagram NOT accurately drawn" where its
 * lengths are not true size.
 */
import type { Features } from "../engine/family";
import { examFamily, line, NB, num, type Item, type Shown } from "./exam-helpers";
import { diagram } from "./gm8-helpers";

const oneDp = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
const nearEdge1dp = (x: number) => Math.abs(((x * 10) % 1) - 0.5) < 0.05;
const RAD = Math.PI / 180;
const gcdOf = (a: number, b: number): number => (b === 0 ? a : gcdOf(b, a % b));

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm3.01-rectilinear-area: GM3.01 Defining area, counting squares, rectilinear area (Year 8). Exam parts: JUN 2017 1F
 * Q5 (a shape on a centimetre grid: its area), NOV 2018 1F Q11 (an L-shape with four lengths given), MOCK SET 03 1F
 * Q13 (an L-shape with a length to work out first).
 * Answer, two ways: two rectangles side by side (cut upright); and the whole bounding rectangle less the missing
 * corner.
 */
type RectValues = { level: number; W: number; H: number; w2: number; h1: number; ctx: number };
// The L: bottom W wide, right side h1 high, a step in of w2, up to the full height H on the left.
const lOutline = (v: RectValues, mm: number) => [
  { dir: "right", length: v.W * mm }, { dir: "up", length: v.h1 * mm }, { dir: "left", length: v.w2 * mm },
  { dir: "up", length: (v.H - v.h1) * mm }, { dir: "left", length: (v.W - v.w2) * mm }, { dir: "down", length: v.H * mm },
];
const cm = (n: number) => `${n}${NB}cm`;
export const rectilinearArea = examFamily<RectValues>({
  id: "gm3.01-rectilinear-area",
  version: 1,
  objective: "GM3.01",
  title: "Area of rectilinear shapes",
  columns: 1,
  levels: [
    { level: 1, name: "Count squares", adds: "A shape drawn on a centimetre grid: count the squares to find its area in cm²." },
    { level: 2, name: "An L-shape", adds: "An L-shape with its lengths given: split it into two rectangles and add their areas." },
    { level: 3, name: "A missing length", adds: "An L-shape where one length must be worked out first from the others." },
  ],
  draw(r, level) {
    if (level === 1) { const W = r.int(4, 7), H = r.int(3, 5); return { level, W, H, w2: r.int(1, W - 1), h1: r.int(1, H - 1), ctx: 0 }; }
    const W = r.int(6, 15), H = r.int(5, 12);
    return { level, W, H, w2: r.int(2, W - 2), h1: r.int(2, H - 2), ctx: 0 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level > 1 && v.W === v.H) out.push("Not square overall.");
    if (level > 1 && (v.w2 * 2 === v.W && v.h1 * 2 === v.H)) out.push("Not a symmetric L.");
    if (level > 1 && (v.H - v.h1 === v.w2 || v.W - v.w2 === v.h1)) out.push("Different lengths, so no length is mistaken for another.");
    return out;
  },
  answer: (v) => `${num(v.W * v.h1 + (v.W - v.w2) * (v.H - v.h1))}${NB}cm²`,
  check: (v) => `${num(v.W * v.H - v.w2 * (v.H - v.h1))}${NB}cm²`,
  key: (v) => `${v.level}|${v.W}|${v.H}|${v.w2}|${v.h1}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 1) {
      const pic = diagram("area", { shape: { type: "polygon", outline: lOutline(v, 10) }, labels: [], settings: { grid: true, notToScale: false, shaded: "shape" } });
      return { before: [pic], ask: "The shape is drawn on a centimetre grid. Find the area of the shape.", answer: line(rectilinearArea.answer(v)) };
    }
    // Sides: e1 bottom W, e2 right h1, e3 step w2, e4 upper H − h1, e5 top W − w2, e6 left H.
    const labels = v.level === 2
      ? [{ id: "e1", text: cm(v.W) }, { id: "e2", text: cm(v.h1) }, { id: "e4", text: cm(v.H - v.h1) }, { id: "e5", text: cm(v.W - v.w2) }]
      : [{ id: "e1", text: cm(v.W) }, { id: "e2", text: cm(v.h1) }, { id: "e3", text: cm(v.w2) }, { id: "e6", text: cm(v.H) }];
    const pic = diagram("area", { shape: { type: "polygon", outline: lOutline(v, 5) }, labels, settings: { notToScale: true } });
    return { before: [pic], ask: "The diagram shows an L-shape. All the corners are right angles. Work out the area of the shape.", answer: line(rectilinearArea.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm6.01-circle-parts: GM6.01 Know circle definitions and properties: centre, radius, chord, diameter, circumference
 * (Year 8). Exam parts: JUN 2018 1F Q2 (write down the mathematical name of the line), NOV 2017 1F Q3, MOCK SET 06 1F
 * Q2 (the radius from the diameter).
 * Answer, two ways: the name from the description; and the description looked up from the list of names.
 */
type PartsValues = { level: number; which: number; d: number };
// GM6.01's words only (tangent, arc, sector and segment are GM10.01).
const PARTS: readonly [string, string][] = [
  ["The point in the middle of a circle that is the same distance from every point on the circumference.", "centre"],
  ["A straight line from the centre of a circle to its circumference.", "radius"],
  ["A chord that passes through the centre of a circle.", "diameter"],
  ["The distance all the way round a circle.", "circumference"],
  ["A straight line joining two points on the circumference of a circle.", "chord"],
];
export const circleParts = examFamily<PartsValues>({
  id: "gm6.01-circle-parts",
  version: 1,
  objective: "GM6.01",
  title: "Parts of a circle",
  starterForm: true,
  levels: [
    { level: 1, name: "Name the part", adds: "Name a part of a circle from its description: centre, radius, diameter, circumference or chord." },
    { level: 2, name: "Radius and diameter", adds: "The diameter is twice the radius: find one from the other." },
  ],
  draw(r, level) {
    if (level === 1) return { level, which: r.int(0, PARTS.length - 1), d: 0 };
    return { level, which: r.int(0, 1), d: r.int(3, 40) };
  },
  problems: () => [],
  answer(v) {
    if (v.level === 2) return v.which === 0 ? `${num(v.d / 2)}${NB}cm` : `${num(v.d * 2)}${NB}cm`;
    return PARTS[v.which][1];
  },
  check(v) {
    if (v.level === 2) {
      if (v.which === 0) { let r = 0; while (r + r < v.d) r += 0.5; return `${num(r)}${NB}cm`; }
      return `${num(v.d + v.d)}${NB}cm`;
    }
    // Read the description's own words.
    const t = PARTS[v.which][0];
    if (t.startsWith("The point")) return "centre";
    if (t.startsWith("The distance")) return "circumference";
    if (t.startsWith("A chord")) return "diameter";
    if (t.includes("joining two points")) return "chord";
    return t.includes("from the centre") ? "radius" : "unknown";
  },
  key: (v) => `${v.level}|${v.which}|${v.level === 2 ? v.d : ""}`,
  features: (v): Features => ({ which: String(v.which) }),
  show(v): Shown {
    if (v.level === 2 && v.which === 0) return { ask: `The diameter of a circle is ${num(v.d)}${NB}cm. Write down the radius of the circle.`, answer: line(circleParts.answer(v)) };
    if (v.level === 2) return { ask: `The radius of a circle is ${num(v.d)}${NB}cm. Write down the diameter of the circle.`, answer: line(circleParts.answer(v)) };
    return { ask: `Write down the mathematical name for this part of a circle: ${PARTS[v.which][0]}`, answer: line(circleParts.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm7.01-angles-at-point: GM7.01 Identify angles that meet at a point (Year 8). Exam parts: JUN 2019 1F Q8 (three
 * angles round a point, x to find), NOV 2018 2F Q10 (two equal angles x), MOCK SET 05 1F Q18 (angles 2x, 3x and 120°).
 * Answer, two ways: 360 take away the given angles (then divided by the number of x's); and turning round the point
 * one angle at a time until the full turn.
 */
type PointValues = { level: number; given: number[]; xs: number[]; x: number };
// given: the given angles in degrees; xs: multiples of x for the unknown angles (level 1: [1]; 2: [1, 1]; 3: [2, 3] or similar).
export const anglesAtPoint = examFamily<PointValues>({
  id: "gm7.01-angles-at-point",
  version: 1,
  objective: "GM7.01",
  title: "Angles round a point",
  starterForm: true,
  levels: [
    { level: 1, name: "One angle to find", adds: "Angles round a point add up to 360°: take the given angles away from 360°." },
    { level: 2, name: "Two equal angles", adds: "Two angles marked x: take the given angles from 360°, then halve." },
    { level: 3, name: "Angles in x", adds: "Angles such as 2x and 3x with one given: solve 5x + 120 = 360." },
  ],
  draw(r, level) {
    const x = level === 3 ? r.int(15, 100) : r.int(25, 170);
    const xs = level === 1 ? [1] : level === 2 ? [1, 1] : r.pick([[2, 3], [1, 3], [2, 5], [1, 4], [3, 4]]);
    const used = x * xs.reduce((a, b) => a + b, 0);
    const n = level === 1 ? r.int(2, 3) : 1;
    const g: number[] = [];
    let left = 360 - used;
    for (let i = 0; i < n - 1; i++) { const a = r.int(30, Math.max(30, left - 30 * (n - 1 - i))); g.push(a); left -= a; }
    g.push(left);
    return { level, given: g, xs, x };
  },
  problems(v) {
    const out: string[] = [];
    const all = [...v.given, ...v.xs.map((k) => k * v.x)];
    if (all.some((a) => a < 25 || a > 200)) out.push("Every angle from 25° to 200°.");
    if (all.includes(90) || all.includes(180)) out.push("No right angle or straight line.");
    if (new Set(all).size < all.length - (v.level === 2 ? 1 : 0)) out.push("Different given angles.");
    return out;
  },
  answer: (v) => (v.level === 3 ? String(v.x) : `${v.x}°`),
  check(v) {
    // Turn round the point: the given angles first, then the x's.
    let turned = 0;
    for (const a of v.given) turned += a;
    const parts = v.xs.reduce((a, b) => a + b, 0);
    let x = 0;
    while (turned + parts * x < 360) x++;
    return v.level === 3 ? String(x) : `${x}°`;
  },
  key: (v) => `${v.level}|${v.given.join(",")}|${v.xs.join(",")}|${v.x}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    // Rays at the running total of the angles, in the drawing's order: given, then the x's.
    const sizes = [...v.given, ...v.xs.map((k) => k * v.x)];
    const rays: number[] = [];
    let at = 20;
    for (const s of sizes) { rays.push(at % 360); at += s; }
    const labels = [...v.given.map((g) => ({ text: String(g) })), ...v.xs.map((k) => ({ text: k === 1 ? "x" : `${k}x` }))];
    const angles = labels.map((l, i) => ({ id: `s${i + 1}`, text: l.text, ...(l.text.includes("x") ? { state: "symbol" } : {}) }));
    const pic = diagram("angles", { figure: { type: "point", rays }, angles, settings: { notToScale: true, sizeMm: 50 } });
    const ask = v.level === 3 ? "Work out the value of *x*." : v.level === 2 ? "Work out the size of the angle marked *x*." : "Work out the size of the angle marked *x*.";
    return { before: [pic], ask, answer: v.level === 3 ? line(String(v.x), "", "*x* =") : line(`${v.x}°`) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm10.03-sector-area: GM10.03 Calculate the area of a sector, including exactly with multiples of π (Year 9). Exam
 * parts: JUN 2019 3H Q11 (a sector of radius 8 cm and angle 72°: area to 1 decimal place), NOV 2017 1H Q14 (the area in
 * terms of π), MOCK SET 06 3H Q9 (the angle from the area).
 * Answer, two ways: angle/360 × πr²; and the area of the whole circle shared by the number of such sectors in a turn.
 */
type SectorValues = { level: number; r: number; angle: number };
const piFraction = (n: number, d: number) => { const g = gcdOf(n, d); const a = n / g, b = d / g; return b === 1 ? `${a === 1 ? "" : a}π` : `{${a}/${b}}π`; };
export const sectorArea = examFamily<SectorValues>({
  id: "gm10.03-sector-area",
  version: 1,
  objective: "GM10.03",
  title: "Area of a sector",
  levels: [
    { level: 1, name: "To 1 decimal place", adds: "The area of a sector from its radius and angle: angle/360 × πr², to 1 decimal place." },
    { level: 2, name: "In terms of π", adds: "The same, written exactly as a multiple of π." },
    { level: 3, name: "The angle", adds: "The area is given as a multiple of π: work out the angle of the sector." },
  ],
  draw(r, level) {
    // Mostly sectors under a half turn, as Edexcel draws them; now and then a reflex one.
    const reflex = r.chance(0.2);
    return { level, r: r.int(3, 15), angle: level === 1 ? (reflex ? r.int(190, 330) : r.int(25, 170)) : r.pick(reflex ? [210, 240, 270, 300] : [30, 40, 45, 60, 72, 80, 90, 120, 135, 150]) };
  },
  problems(v, level) {
    const out: string[] = [];
    if ([90, 180].includes(v.angle) && level === 1) out.push("Not a quarter or a half circle.");
    if (level === 1 && nearEdge1dp((v.angle / 360) * Math.PI * v.r * v.r)) out.push("Not close to a rounding edge.");
    if (level > 1 && ((v.angle * v.r * v.r) % 360) !== 0 && level === 3) out.push("A whole multiple of π at level 3.");
    if (level === 2 && v.angle === 90) out.push("Not a quarter circle.");
    return out;
  },
  answer(v) {
    if (v.level === 1) return `${oneDp((v.angle / 360) * Math.PI * v.r * v.r)}${NB}cm²`;
    if (v.level === 2) return `${piFraction(v.angle * v.r * v.r, 360)}${NB}cm²`;
    return `${v.angle}°`;
  },
  check(v) {
    // Half the radius times the arc length (arc = angle/360 × 2πr), with its own cancelling and writing.
    if (v.level === 1) { const arc = (v.angle / 360) * 2 * Math.PI * v.r; return `${oneDp(0.5 * v.r * arc)}${NB}cm²`; }
    if (v.level === 2) {
      // Area = r × (2 r × angle) / 720 lots of π: cancel by trying every common divisor.
      let n = v.r * 2 * v.r * v.angle, d = 720;
      for (let k = Math.min(n, d); k > 1; k--) if (n % k === 0 && d % k === 0) { n /= k; d /= k; }
      const coeff = d === 1 ? (n === 1 ? "" : String(n)) : `{${n}/${d}}`;
      return `${coeff}π${NB}cm²`;
    }
    // The angle whose sector has this many π: try every whole degree.
    const k = (v.angle * v.r * v.r) / 360;
    for (let a = 1; a < 360; a++) if (a * v.r * v.r === k * 360) return `${a}°`;
    return "none";
  },
  key: (v) => `${v.level}|${v.r}|${v.angle}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const shape = { type: "circle", part: "sector", radiusMm: 30, angleDeg: v.angle };
    const labels = v.level === 3 ? [{ id: "r", text: cm(v.r) }, { id: "angle", text: "x" }] : [{ id: "r", text: cm(v.r) }, { id: "angle", text: `${v.angle}°` }];
    const pic = diagram("area", { shape, labels, settings: { notToScale: true } });
    if (v.level === 3) return { before: [pic], ask: `The diagram shows a sector of a circle of radius ${cm(v.r)}. The area of the sector is ${piFraction(v.angle * v.r * v.r, 360)}${NB}cm². Work out the angle *x* of the sector.`, answer: line(sectorArea.answer(v)) };
    const tail = v.level === 1 ? " Give your answer correct to 1 decimal place." : " Give your answer in terms of π.";
    return { before: [pic], ask: `The diagram shows a sector of a circle of radius ${cm(v.r)}. The angle of the sector is ${v.angle}°. Work out the area of the sector.${tail}`, answer: line(sectorArea.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm17.05-line-plane-angle: GM17.05 Use trigonometry to find the angle between a line and a plane (Year 11, Higher).
 * Exam parts: JUN 2018 2H Q18 (cuboid ABCDEFGH: the angle between AH and the plane ABCD), NOV 2019 3H Q19, MOCK SET 04
 * 3H Q20.
 * Answer, two ways: the base diagonal by Pythagoras, then tan = height ÷ diagonal; and the space diagonal by 3D
 * Pythagoras, then sin = height ÷ space diagonal.
 */
type PlaneValues = { level: number; L: number; W: number; H: number };
export const linePlaneAngle = examFamily<PlaneValues>({
  id: "gm17.05-line-plane-angle",
  version: 1,
  objective: "GM17.05",
  title: "The angle between a line and a plane",
  columns: 1,
  levels: [
    { level: 1, name: "A whole-number diagonal", adds: "The base diagonal comes out whole (such as 3, 4, 5): then tan of the angle is height ÷ diagonal." },
    { level: 2, name: "Any cuboid", adds: "The base diagonal is a surd or a decimal: keep it on the calculator, then use tan." },
  ],
  draw(r, level) {
    if (level === 1) { const [a, b] = r.pick([[3, 4], [6, 8], [5, 12], [8, 6], [4, 3], [12, 5], [9, 12], [8, 15]]); return { level, L: a, W: b, H: r.int(3, 14) }; }
    return { level, L: r.int(4, 16), W: r.int(3, 12), H: r.int(3, 12) };
  },
  problems(v, level) {
    const out: string[] = [];
    const diag = Math.hypot(v.L, v.W), deg = Math.atan(v.H / diag) / RAD;
    if (level === 2 && Number.isInteger(diag)) out.push("A diagonal that is not whole.");
    if (v.L === v.W || v.W === v.H || v.L === v.H) out.push("Three different lengths.");
    if (nearEdge1dp(deg)) out.push("Not close to a rounding edge.");
    if (deg < 15 || deg > 70) out.push("An angle from 15° to 70°.");
    return out;
  },
  answer: (v) => `${oneDp(Math.atan(v.H / Math.hypot(v.L, v.W)) / RAD)}°`,
  check: (v) => `${oneDp(Math.asin(v.H / Math.sqrt(v.L * v.L + v.W * v.W + v.H * v.H)) / RAD)}°`,
  key: (v) => `${v.level}|${v.L}|${v.W}|${v.H}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    // The solids tool's cuboid ABCDEFGH (its own example's lettering): ABCD the base, AB along the depth, H above C.
    const k = 40 / Math.max(v.L, v.W, v.H);
    const spec = {
      solids: [{ id: "p", type: "prism", at: { x: 0, y: 0, z: 0 }, section: [{ x: 0, y: 0 }, { x: v.W * k, y: 0 }, { x: v.W * k, y: v.H * k }, { x: 0, y: v.H * k }], length: v.L * k, axis: "z" }],
      names: [["p1", "D"], ["p2", "C"], ["p3", "H"], ["p4", "E"], ["pb1", "A"], ["pb2", "B"], ["pb3", "G"], ["pb4", "F"]].map(([id, text]) => ({ id, text })),
      lines: [{ id: "ah", a: "pb1", b: "p3", style: "solid" }],
      settings: { view: { type: "oblique", angle: 158, scale: 0.55 }, notToScale: true },
    };
    const pic = diagram("solids", spec);
    return { before: [pic], ask: `*ABCDEFGH* is a cuboid. *AB* = ${cm(v.L)}, *BC* = ${cm(v.W)} and *CH* = ${cm(v.H)}. Work out the size of the angle between the line *AH* and the plane *ABCD*. Give your answer correct to 1 decimal place.`, answer: line(linePlaneAngle.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm17.09-sine-rule-side: GM17.09 Use the sine rule to find a missing side in a non-right-angled triangle (Year 11,
 * Higher). Exam parts: JUN 2017 2H Q16 (two angles and a side: the side opposite a given angle), NOV 2018 3H Q16 (the
 * third angle needed first), MOCK SET 03 2H Q18.
 * Answer, two ways: the sine rule; and building the triangle on coordinates (the given side along the x-axis, the two
 * lines at their angles meeting) and measuring the side.
 */
type SineValues = { level: number; B: number; C: number; b10: number };
// Triangle ABC with angles B and C given and side b = AC (opposite B) given in tenths of a cm.
const sides = (v: SineValues) => { const A = 180 - v.B - v.C, b = v.b10 / 10, k = b / Math.sin(v.B * RAD); return { A, a: k * Math.sin(A * RAD), b, c: k * Math.sin(v.C * RAD) }; };
export const sineRuleSide = examFamily<SineValues>({
  id: "gm17.09-sine-rule-side",
  version: 1,
  objective: "GM17.09",
  title: "The sine rule: a missing side",
  levels: [
    { level: 1, name: "Side opposite a given angle", adds: "Two angles and a side: the side wanted is opposite a given angle, so a/sin A = b/sin B straight away." },
    { level: 2, name: "Third angle first", adds: "The side wanted is opposite the angle not given: work out the third angle (180° take away), then use the sine rule." },
  ],
  draw(r) {
    return { level: 0, B: r.int(25, 110), C: r.int(25, 110), b10: r.int(40, 160) };
  },
  problems(v) {
    const out: string[] = [];
    const s = sides(v), want = v.level === 1 ? s.c : s.a;
    if (s.A < 20) out.push("Every angle at least 20°.");
    if (v.B === v.C || s.A === v.B || s.A === v.C) out.push("A scalene triangle.");
    if ([v.B, v.C, s.A].includes(90)) out.push("Not right-angled.");
    if (nearEdge1dp(want)) out.push("Not close to a rounding edge.");
    if (want < 2 || want > 30) out.push("A side from 2 to 30 cm.");
    return out;
  },
  answer(v) {
    const s = sides(v);
    return `${oneDp(v.level === 1 ? s.c : s.a)}${NB}cm`;
  },
  check(v) {
    // C at the origin, A at (b, 0) along CA; B where the line from C at angle C meets the line from A at angle (180 − A).
    const s = sides(v), b = v.b10 / 10;
    const tc = Math.tan(v.C * RAD), ta = Math.tan((180 - s.A) * RAD);
    const x = (ta * b) / (ta - tc), y = tc * x;
    const AB = Math.hypot(x - b, y), BC = Math.hypot(x, y);
    return `${oneDp(v.level === 1 ? AB : BC)}${NB}cm`;
  },
  key: (v) => `${v.level}|${v.B}|${v.C}|${v.b10}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const b = (v.b10 / 10).toFixed(1);
    const want = v.level === 1 ? "*AB*" : "*BC*";
    return { ask: `In triangle *ABC*, angle *ABC* = ${v.B}°, angle *ACB* = ${v.C}° and *AC* = ${b}${NB}cm. Work out the length of ${want}. Give your answer correct to 1 decimal place.`, answer: line(sineRuleSide.answer(v)) };
  },
});
// The levels share a draw: the level is set after drawing.
const sineDraw = sineRuleSide.draw;
sineRuleSide.draw = (r, level) => { const v = sineDraw(r, level); return v ? { ...v, level } : v; };

export const EXAM5_GEO = [rectilinearArea, circleParts, anglesAtPoint, sectorArea, linePlaneAngle, sineRuleSide] as const;
void ({} as Item);
