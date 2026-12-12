/**
 * GM2 families gm2.08 to gm2.10 (Year 7, engine-first GM2, 12 Dec 2026). Drill types and levels:
 * /mnt/project-files/a3-worksheets/GM2/engine/GM2b-DRILL-TYPES.md (the lessons were not built yet, so the levels come
 * from the objectives, the GM2a lessons' style and Edexcel Foundation questions).
 *
 * - gm2.08-triangle-lengths: missing side, perimeter, side from the perimeter, two possible perimeters.
 * - gm2.08-name-triangle: name a triangle from three lengths, mixed units, notation, or cut from a quadrilateral.
 * - gm2.09-polygon-name: name a polygon by counting its sides (5 to 10 sides convex, 6 to 10 concave).
 * - gm2.09-regular-perimeter: perimeter of a regular polygon, its side, its name from the perimeter.
 * - gm2.10-quadrilateral-from-facts: which quadrilateral has these properties (sides, diagonals, both, two names).
 * - gm2.10-true-false: true or false for sentences about a named quadrilateral.
 * - gm2.10-quadrilateral-lengths: perimeter, diagonal lengths through M, a side from the perimeter.
 *
 * Year 7: no angle facts (GM7.07 is Year 8), no symmetry (GM3), no coordinates (GM5). Every picture is drawn by the
 * construction tool (as GM2.01 to GM2.03 draw their shapes): sides, dashes as short segments, right-angle squares and
 * labels. Pictures with lengths say "Diagram NOT accurately drawn"; nothing is measured.
 *
 * Card options, as the A4 families (./a4-helpers.ts): `help` "full" (the GM2 worked-example steps with this
 * question's values), "frame" (the same steps with only their headings, as GM2's Our turn), "none"; `form` "card" or
 * "part" (the instruction sentence left out, for parts a), b), c) under one instruction).
 */
import type { QuestionFamily } from "../engine/family";
import type { Card } from "../schema";
import { checkA4Template, formOf, helpOf } from "./a4-helpers";
import { answerLine, card, diagram, text as plainText, working } from "./gm8-helpers";

type Item = Card["items"][number];
const NB = " ";
const MINUS = "−";
const cm = (n: number | string) => `${n}${NB}cm`;
const it = (s: string) => `*${s}*`;

/* ------------------------------------------------------------------------------------------------------------ */
/* Card pieces                                                                                                    */

/** Keeps the last word on the line before it (P10); a unit already joined by a no-break space counts as one word. */
const keep = (s: string) => s.replace(/ ([^ ]+)$/, `${NB}$1`);
const text = (s: string) => plainText(keep(s));
const steps = (list: readonly string[]): Item => ({ type: "steps", steps: list.map((t, i) => ({ label: String(i + 1), text: keep(t) })) }) as unknown as Item;
const part = (t: string, items: Item[]): Item => ({ type: "part", text: keep(t), items }) as unknown as Item;
const bullets = (items: string[]): Item => ({ type: "bullets", items: items.map(keep) }) as unknown as Item;
/** The help items for the template's `help`: full steps, their headings only, or nothing. */
function helpItems(template: Card | undefined, full: readonly string[], frame: readonly string[]): Item[] {
  const h = helpOf(template);
  return h === "full" ? [steps(full)] : h === "frame" ? [steps(frame)] : [];
}
/** The instruction sentence, left out in part form. */
const ask = (template: Card | undefined, s: string): Item[] => (formOf(template) === "part" ? [] : [text(s)]);
const lineCm = (answer: string | number) => answerLine(String(answer), " cm");

/* ------------------------------------------------------------------------------------------------------------ */
/* Drawing shapes with the construction tool                                                                     */

type Pt = { x: number; y: number };
type Vx = { id: string; label: string; p: Pt };
type ShapeDrawing = {
  /** The outline's vertices in order round the shape. */
  vertices: Vx[];
  /** Dashes on side i (vertices[i] to vertices[i + 1]); 0 or missing for none. */
  ticks?: number[];
  /** A length written beside side i. */
  sideLabels?: (string | undefined)[];
  /** Vertices (by index) with a right-angle square. */
  right?: number[];
  /** Other segments, by vertex or extra point id (diagonals, a line across). */
  lines?: [string, string][];
  /** Extra labelled points (where the diagonals cross). */
  extra?: Vx[];
  notAccurate?: boolean;
};

const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
const len = (a: Pt) => Math.hypot(a.x, a.y);
const dist = (a: Pt, b: Pt) => len(sub(a, b));
const unit = (a: Pt) => mul(a, 1 / len(a));
const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y;
const cross = (a: Pt, b: Pt) => a.x * b.y - a.y * b.x;
const rot = (p: Pt, deg: number): Pt => {
  const t = (deg * Math.PI) / 180;
  return { x: p.x * Math.cos(t) - p.y * Math.sin(t), y: p.x * Math.sin(t) + p.y * Math.cos(t) };
};
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const COMPASS = ["e", "ne", "n", "nw", "w", "sw", "s", "se"] as const;
const compass = (d: Pt) => COMPASS[((Math.round((Math.atan2(d.y, d.x) * 180) / Math.PI / 45) % 8) + 8) % 8];
/** Rough printed width of a label at 11 pt, in cm. */
const labelWidth = (s: string) => 0.2 * s.replace(/\*/g, "").length;

/** Scales the shape to fit a box (cm) and returns the construction-tool diagram item. */
function drawShape(s: ShapeDrawing, box: { w: number; h: number }): Item {
  const raw = [...s.vertices, ...(s.extra ?? [])];
  const xs = raw.map((v) => v.p.x), ys = raw.map((v) => v.p.y);
  const bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
  const k = Math.min(box.w / Math.max(bw, 1e-6), box.h / Math.max(bh, 1e-6));
  const lo = { x: Math.min(...xs), y: Math.min(...ys) };
  const at = (p: Pt) => mul(sub(p, lo), k);
  const V = s.vertices.map((v) => ({ ...v, p: at(v.p) }));
  const E = (s.extra ?? []).map((v) => ({ ...v, p: at(v.p) }));
  const c = mul(V.reduce((a, v) => add(a, v.p), { x: 0, y: 0 }), 1 / V.length);
  const boxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const keep = (p: Pt, hw = 0, hh = 0) => boxes.push({ x0: p.x - hw, y0: p.y - hh, x1: p.x + hw, y1: p.y + hh });
  const points: Record<string, unknown>[] = [];
  const objects: Record<string, unknown>[] = [];
  for (const v of V) {
    const away = len(sub(v.p, c)) > 1e-6 ? unit(sub(v.p, c)) : { x: 0, y: 1 };
    points.push({ id: v.id, x: v.p.x, y: v.p.y, label: v.label, ...(v.label ? { labelAt: compass(away) } : {}), mark: "none" });
    keep(v.p);
    if (v.label) keep(add(v.p, mul(away, 0.45)), 0.22, 0.22);
  }
  for (const v of E) {
    const near = s.vertices.length >= 2 ? unit(sub(mul(add(V[0].p, V[1].p), 0.5), v.p)) : { x: 1, y: 0 };
    points.push({ id: v.id, x: v.p.x, y: v.p.y, label: v.label, labelAt: compass(near), mark: "none" });
    keep(v.p);
  }
  const n = V.length;
  for (let i = 0; i < n; i++) objects.push({ type: "segment", from: V[i].id, to: V[(i + 1) % n].id });
  for (const [a, b] of s.lines ?? []) objects.push({ type: "segment", from: a, to: b });
  let t = 0;
  for (let i = 0; i < n; i++) {
    const a = V[i].p, b = V[(i + 1) % n].p;
    const u = unit(sub(b, a));
    let nrm = { x: -u.y, y: u.x };
    const mid = mul(add(a, b), 0.5);
    if (dot(nrm, sub(mid, c)) < 0) nrm = mul(nrm, -1);
    const ticks = s.ticks?.[i] ?? 0;
    for (let j = 0; j < ticks; j++) {
      const m = add(mid, mul(u, (j - (ticks - 1) / 2) * 0.14));
      const p1 = add(m, mul(nrm, 0.17)), p2 = add(m, mul(nrm, -0.17));
      t++;
      points.push({ id: `t${t}a`, x: p1.x, y: p1.y, label: "", mark: "none" }, { id: `t${t}b`, x: p2.x, y: p2.y, label: "", mark: "none" });
      objects.push({ type: "segment", from: `t${t}a`, to: `t${t}b` });
      keep(p1);
      keep(p2);
    }
    const lab = s.sideLabels?.[i];
    if (lab) {
      const w = labelWidth(lab);
      const p = add(mid, mul(nrm, 0.3 + (Math.abs(nrm.x) * w) / 2 + Math.abs(nrm.y) * 0.17));
      objects.push({ type: "text", x: p.x, y: p.y, text: lab });
      keep(p, w / 2, 0.2);
    }
  }
  for (const i of s.right ?? []) objects.push({ type: "angle", at: V[i].id, from: V[(i + n - 1) % n].id, to: V[(i + 1) % n].id, style: "right" });
  const x0 = Math.min(...boxes.map((b) => b.x0)) - 0.12, y0 = Math.min(...boxes.map((b) => b.y0)) - 0.12;
  const x1 = Math.max(...boxes.map((b) => b.x1)) + 0.12, y1 = Math.max(...boxes.map((b) => b.y1)) + 0.12;
  const shift = (o: Record<string, unknown>) => (typeof o.x === "number" ? { ...o, x: r3((o.x as number) - x0), y: r3((o.y as number) - y0) } : o);
  return diagram("construction", {
    widthCm: r3(x1 - x0),
    heightCm: r3(y1 - y0),
    grid: "none",
    points: points.map(shift),
    objects: objects.map(shift),
    ...(s.notAccurate ? { notAccurate: true } : {}),
  });
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Shared shape facts                                                                                             */

const LETTER_SETS = [["A", "B", "C"], ["P", "Q", "R"], ["D", "E", "F"], ["L", "M", "N"], ["X", "Y", "Z"], ["J", "K", "L"], ["R", "S", "T"], ["U", "V", "W"]] as const;

const TRIANGLE_NAMES = {
  equi: "equilateral triangle",
  iso: "isosceles triangle",
  scal: "scalene triangle",
  rightIso: "right-angled isosceles triangle",
  rightScal: "right-angled scalene triangle",
} as const;
type TriKind = keyof typeof TRIANGLE_NAMES;
/** The name from side lengths (any unit, same unit) and a right angle: the check's way, by counting equal pairs. */
function nameFromSides(sides: readonly number[], right: boolean): string {
  const eq = (a: number, b: number) => Math.abs(a - b) < 1e-6;
  const pairs = Number(eq(sides[0], sides[1])) + Number(eq(sides[1], sides[2])) + Number(eq(sides[0], sides[2]));
  const kind = pairs === 3 ? "equilateral" : pairs === 1 ? "isosceles" : "scalene";
  return `${right ? "right-angled " : ""}${kind} triangle`;
}

/* ------------------------------------------------------------------------------------------------------------ */
/* gm2.08-triangle-lengths                                                                                        */

/** Vertex 0 is the apex between the two equal sides (any side for equilateral); 1 and 2 the base. */
type TriLenV = {
  level: number;
  kind: "iso" | "equi" | "rightIso";
  /** The equal sides' length. */
  a: number;
  /** The base (iso only; the other sides for equilateral; 0 for right-angled isosceles). */
  b: number;
  letters: readonly string[];
  /** Turn of the picture in degrees. */
  turn: number;
  /** Level 3: the side given beside the perimeter, "leg" or "base". */
  given: "leg" | "base";
  /** Which equal side is labelled: 0 is side 0–1, 1 is side 0–2. */
  legShown: 0 | 1;
};

const TL_LEVELS = [
  { level: 1, name: "Missing side", adds: "Read the dashes: a side with the same dashes as a given side has the same length." },
  { level: 2, name: "Perimeter", adds: "Add all three sides, using the dashes for the side with no length written." },
  { level: 3, name: "Side from the perimeter", adds: "Work backwards from the perimeter: take away the side you know, then share between the equal sides." },
  { level: 4, name: "Two possible perimeters", adds: "No picture: either given length could be the equal sides, so there are two triangles." },
] as const;

/** The three sides as the check sees them: name, dashes, written length (or none). */
function triSides(v: TriLenV) {
  const [p, q, r] = v.letters;
  const base = v.kind === "equi" ? v.a : v.kind === "rightIso" ? Math.SQRT2 * v.a : v.b;
  return [
    { name: `${p}${q}`, ticks: 1, len: v.a },
    { name: `${q}${r}`, ticks: v.kind === "equi" ? 1 : 0, len: base },
    { name: `${r}${p}`, ticks: 1, len: v.a },
  ];
}
/** Index of the side asked for and the sides labelled, by level. */
function triPlan(v: TriLenV): { asked: number; shown: number[] } {
  const leg = v.legShown === 0 ? 0 : 2, other = v.legShown === 0 ? 2 : 0;
  if (v.level === 1) return { asked: other, shown: v.kind === "iso" ? [leg, 1] : [leg] };
  if (v.level === 2) return { asked: -1, shown: v.kind === "iso" ? [leg, 1] : [leg] };
  if (v.kind === "equi") return { asked: other, shown: [] };
  return v.given === "base" ? { asked: other, shown: [1] } : { asked: 1, shown: [leg] };
}
const triPerimeter = (v: TriLenV) => (v.kind === "equi" ? 3 * v.a : 2 * v.a + v.b);

export const triangleLengths: QuestionFamily<TriLenV> = {
  id: "gm2.08-triangle-lengths",
  version: 1,
  objective: "GM2.08",
  title: "Lengths in a triangle from its marks",
  levels: TL_LEVELS,
  draw(r, level) {
    const kind = level === 1 ? r.pick(["iso", "iso", "equi", "rightIso"] as const) : level === 4 ? "iso" : r.pick(["iso", "iso", "equi"] as const);
    const a = r.int(3, 15);
    const b = kind === "iso" ? r.int(2, 15) : 0;
    return {
      level, kind, a, b,
      letters: r.shuffle(r.pick(LETTER_SETS)),
      turn: r.pick([0, 0, 180, 90, 270, 25, -25, 155]),
      given: r.pick(["leg", "base"] as const),
      legShown: r.pick([0, 1] as const),
    };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.kind === "iso") {
      if (v.a === v.b) out.push("An isosceles triangle's base differs from its equal sides.");
      if (v.b >= 2 * v.a) out.push("The base is less than the two equal sides together.");
      if (level === 4 && Math.max(v.a, v.b) >= 2 * Math.min(v.a, v.b)) out.push("Both triangles exist: the longer side is less than twice the shorter.");
      if (level <= 3 && (v.b < 0.45 * v.a || v.b > 1.6 * v.a)) out.push("The triangle looks like its lengths (base 0.45 to 1.6 times a side).");
      if (level === 4 && v.a > v.b) out.push("Level 4 values keep the shorter length first.");
    }
    if (v.kind === "rightIso" && level !== 1) out.push("Right-angled isosceles only at level 1 (its long side is not a whole number).");
    if (level === 3 && triPerimeter(v) > 45) out.push("The perimeter is at most 45 cm.");
    if (level === 2 && triPerimeter(v) > 40) out.push("The perimeter is at most 40 cm.");
    return out;
  },
  answer(v) {
    if (v.level === 1) return String(v.a);
    if (v.level === 2) return String(triPerimeter(v));
    if (v.level === 3) {
      if (v.kind === "equi") return String(triPerimeter(v) / 3);
      return v.given === "base" ? String((triPerimeter(v) - v.b) / 2) : String(triPerimeter(v) - 2 * v.a);
    }
    return `${2 * v.a + v.b} and ${2 * v.b + v.a}`;
  },
  check(v) {
    if (v.level === 4) {
      // Each given length in turn is the pair of equal sides; the other is the third side. Smaller total first.
      const totals = [v.a, v.b].map((eq) => [eq, eq, eq === v.a ? v.b : v.a].reduce((s, x) => s + x, 0)).sort((x, y) => x - y);
      return totals.join(" and ");
    }
    const sides = triSides(v);
    const { asked, shown } = triPlan(v);
    // A side's length is read from the picture: its own label, else a labelled side with the same dashes.
    const read = (i: number): number | null => {
      if (shown.includes(i)) return sides[i].len;
      const twin = shown.find((j) => sides[j].ticks > 0 && sides[j].ticks === sides[i].ticks);
      return twin == null ? null : sides[twin].len;
    };
    if (v.level === 1) return String(read(asked));
    if (v.level === 2) return String(sides.reduce((s, _x, i) => s + (read(i) ?? NaN), 0));
    // Level 3: try each whole length for the unknown sides until the perimeter matches.
    const P = triPerimeter(v);
    for (let x = 1; x <= P; x++) {
      const total = sides.reduce((s, side, i) => {
        const known = read(i);
        if (known != null) return s + known;
        const sameAsAsked = side.ticks > 0 && side.ticks === sides[asked].ticks;
        return s + (i === asked || sameAsAsked ? x : NaN);
      }, 0);
      if (total === P) return String(x);
    }
    return "none";
  },
  key: (v) => `${v.level}|${v.kind}|${v.a}|${v.b}|${v.level === 3 ? v.given : ""}`,
  features: (v) => ({ kind: v.kind, given: v.level === 3 && v.kind === "iso" ? v.given : "-", size: v.a > 9 ? "big" : "small", turn: v.turn % 90 === 0 ? "square" : "tilted" }),
  checkTemplate: checkA4Template,
  card(v, template) {
    const [p, q, r] = v.letters;
    if (v.level === 4) {
      return card([
        text(`An isosceles triangle has a side of ${cm(v.a)} and a side of ${cm(v.b)}.`),
        ...ask(template, "Work out the two possible perimeters."),
        ...helpItems(template, [`Equal sides ${cm(v.a)}: ${v.a} + ${v.a} + ${v.b}`, `Equal sides ${cm(v.b)}: ${v.b} + ${v.b} + ${v.a}`], [`Equal sides ${cm(v.a)}.`, `Equal sides ${cm(v.b)}.`]),
        working(10),
        { type: "answerLine", prefix: "", suffix: "cm", answer: "", inline: false, blanks: [{ before: "", answer: String(2 * v.a + v.b) }, { before: "cm and", answer: String(2 * v.b + v.a) }] } as unknown as Item,
      ]);
    }
    const sides = triSides(v);
    const { asked, shown } = triPlan(v);
    const P = triPerimeter(v);
    // Picture: apex p at the top, base q–r, then turned.
    const baseLen = v.kind === "equi" ? v.a : v.kind === "rightIso" ? Math.SQRT2 * v.a : v.b;
    const h = Math.sqrt(v.a * v.a - (baseLen * baseLen) / 4);
    const raw = [{ x: 0, y: h }, { x: -baseLen / 2, y: 0 }, { x: baseLen / 2, y: 0 }].map((pt) => rot(pt, v.turn));
    const labels = sides.map((s, i) => (shown.includes(i) ? cm(s.len) : undefined));
    const pic = drawShape({
      vertices: [p, q, r].map((id, i) => ({ id, label: id, p: raw[i] })),
      ticks: sides.map((s) => s.ticks),
      sideLabels: labels,
      right: v.kind === "rightIso" ? [0] : [],
      notAccurate: true,
    }, { w: 4.6, h: 3.2 });
    const name = (i: number) => it(sides[i].name);
    const legShown = shown.find((i) => i !== 1) ?? (v.legShown === 0 ? 0 : 2);
    if (v.level === 1) {
      return card([
        pic,
        ...ask(template, `Write down the length of ${name(asked)}.`),
        ...helpItems(template, [`Dashes: ${name(asked)} has the same dashes as ${name(legShown)}.`, `Equal sides: ${name(asked)} = ${name(legShown)}.`, "Write the length."], ["Dashes.", "Equal sides.", "Write the length."]),
        working(8),
        lineCm(v.a),
      ]);
    }
    if (v.level === 2) {
      const full = v.kind === "equi"
        ? [`Dashes: all three sides are equal.`, `Add: ${v.a} + ${v.a} + ${v.a}`]
        : [`Dashes: ${name(asked === -1 ? (legShown === 0 ? 2 : 0) : asked)} = ${name(legShown)} = ${cm(v.a)}.`, `Add: ${v.a} + ${v.a} + ${v.b}`];
      return card([
        pic,
        ...ask(template, `Work out the perimeter of triangle ${it(p + q + r)}.`),
        ...helpItems(template, full, ["Dashes.", "Add the three sides."]),
        working(10),
        lineCm(P),
      ]);
    }
    const full = v.kind === "equi"
      ? ["Dashes: all three sides are equal.", `Share: ${P} ÷ 3`]
      : v.given === "base"
        ? [`Take away ${name(1)}: ${P} ${MINUS} ${v.b} = ${P - v.b}`, `Two equal sides share it: ${P - v.b} ÷ 2`]
        : [`Dashes: ${name(legShown === 0 ? 2 : 0)} = ${name(legShown)} = ${cm(v.a)}.`, `Take away: ${P} ${MINUS} ${v.a} ${MINUS} ${v.a}`];
    return card([
      text(`The perimeter of triangle ${it(p + q + r)} is ${cm(P)}.`),
      pic,
      ...ask(template, `Work out the length of ${name(asked)}.`),
      ...helpItems(template, full, v.kind === "equi" ? ["Dashes.", "Share."] : v.given === "base" ? ["Take away.", "Share."] : ["Dashes.", "Take away."]),
      working(12),
      lineCm(triangleLengths.answer(v)),
    ]);
  },
};

/* ------------------------------------------------------------------------------------------------------------ */
/* gm2.08-name-triangle                                                                                           */

type QuadName = "square" | "rectangle" | "rhombus" | "kite";
type NameTriV = {
  level: number;
  kind: TriKind;
  /** Levels 1 to 3: the three side lengths in mm, in printed order (sides PQ, QR, RP at level 3). */
  mm: number[];
  /** Level 2: which lengths print in mm. */
  inMm: boolean[];
  letters: readonly string[];
  /** Level 3: the right angle's vertex (index into letters) or −1. */
  rightAt: number;
  /** Level 3: how the facts are written. */
  style: "lengths" | "equal";
  /** Level 4. */
  quad: QuadName;
  line: "AC" | "BD";
  tri: string;
  turn: number;
};

const NT_LEVELS = [
  { level: 1, name: "Three lengths", adds: "Name the triangle from its three lengths in centimetres." },
  { level: 2, name: "Mixed units", adds: "One or two lengths are in millimetres: change them to centimetres first." },
  { level: 3, name: "From notation", adds: "Facts in notation: equal sides such as PQ = QR, and angle PQR = 90°." },
  { level: 4, name: "From a quadrilateral", adds: "A line cuts a named quadrilateral; use the quadrilateral's properties to name the triangle." },
] as const;

/** Generic quadrilaterals ABCD (anticlockwise from bottom left; the kite has AB = AD with A at the left). */
function quadPoints(shape: Shape6): Pt[] {
  const c65 = Math.cos((65 * Math.PI) / 180), s65 = Math.sin((65 * Math.PI) / 180);
  switch (shape) {
    case "square": return [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }];
    case "rectangle": return [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 3.5 }, { x: 0, y: 3.5 }];
    case "rhombus": return [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4 + 4 * c65, y: 4 * s65 }, { x: 4 * c65, y: 4 * s65 }];
    case "parallelogram": return [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 7.5, y: 3 }, { x: 1.5, y: 3 }];
    case "kite": return [{ x: 0, y: 0 }, { x: 1.0, y: -1.5 }, { x: 5, y: 0 }, { x: 1.0, y: 1.5 }];
    case "trapezium": return [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 4.5, y: 3 }, { x: 1, y: 3 }];
  }
}
const QUAD_TRIS: Record<"AC" | "BD", string[]> = { AC: ["ABC", "ACD", "ADC", "CBA"], BD: ["ABD", "BCD", "CBD", "ADB"] };
const NT_QUAD_ANSWER: Record<QuadName, TriKind> = { square: "rightIso", rectangle: "rightScal", rhombus: "iso", kite: "iso" };

export const nameTriangle: QuestionFamily<NameTriV> = {
  id: "gm2.08-name-triangle",
  version: 1,
  objective: "GM2.08",
  title: "Name a triangle from its facts",
  levels: NT_LEVELS,
  draw(r, level) {
    const base = { level, letters: r.pick(LETTER_SETS), rightAt: -1, style: "lengths" as const, quad: "square" as QuadName, line: "AC" as const, tri: "ABC", turn: 0, inMm: [false, false, false] };
    if (level === 4) {
      const kind = r.pick(["rightIso", "rightScal", "iso"] as const);
      const quad = kind === "rightIso" ? "square" : kind === "rightScal" ? "rectangle" : r.pick(["rhombus", "kite"] as const);
      const line = quad === "kite" ? "BD" : r.pick(["AC", "BD"] as const);
      return { ...base, kind: NT_QUAD_ANSWER[quad], mm: [], quad, line, tri: r.pick(QUAD_TRIS[line]), turn: quad === "kite" ? r.pick([0, 90, 180, 270]) : r.pick([0, 0, 180]) };
    }
    if (level === 3) {
      const kind = r.pick(["equi", "iso", "iso", "scal", "rightIso", "rightScal"] as const);
      const at = r.int(0, 2);
      if (kind === "rightScal") {
        const [x, y] = r.shuffle(r.pick([[3, 4], [6, 8], [5, 12], [9, 12], [8, 15], [12, 16]] as const));
        // Legs meet at vertex `at`: sides at+(at−1); the third side is not written.
        const sides = [0, 0, 0];
        sides[at] = x * 10;
        sides[(at + 2) % 3] = y * 10;
        return { ...base, kind, mm: sides, rightAt: at, style: "lengths" as const };
      }
      const a = r.int(3, 12) * 10, b = r.int(2, 12) * 10, c = r.int(2, 12) * 10;
      if (kind === "rightIso") {
        const sides = [0, 0, 0];
        sides[at] = a;
        sides[(at + 2) % 3] = a;
        return { ...base, kind, mm: sides, rightAt: at, style: r.pick(["lengths", "equal"] as const) };
      }
      const mm = kind === "equi" ? [a, a, a] : kind === "iso" ? r.shuffle([a, a, b]) : [a, b, c];
      return { ...base, kind, mm, style: kind === "scal" ? "lengths" as const : r.pick(["lengths", "equal"] as const) };
    }
    const kind = r.pick(["equi", "iso", "iso", "scal", "scal"] as const);
    const a = r.int(3, 12), b = r.int(2, 12), c = r.int(2, 12);
    const cmLens = kind === "equi" ? [a, a, a] : kind === "iso" ? r.shuffle([a, a, b]) : [a, b, c];
    const inMm = level === 2 ? (() => { const k = r.int(0, 2); const m = [false, false, false]; m[k] = true; if (r.chance(0.3)) m[(k + 1) % 3] = true; return m; })() : [false, false, false];
    return { ...base, kind, mm: cmLens.map((x) => x * 10), inMm };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level <= 3) {
      const s = v.mm.filter((x) => x > 0);
      const sorted = [...v.mm].sort((x, y) => x - y);
      if (s.length === 3 && sorted[2] >= sorted[0] + sorted[1]) out.push("The three lengths make a triangle.");
      if (s.length === 3 && sorted[2] > 2.6 * sorted[0]) out.push("No side is very short beside the others.");
      const expect = v.kind === "rightIso" || v.kind === "rightScal" ? v.kind : nameKind(v.mm);
      if (v.kind !== expect) out.push("The lengths fit the triangle's name.");
      // Lengths with a² + b² = c² (such as 3, 4, 5) make a right angle, so "scalene" alone would be incomplete.
      if (s.length === 3 && expect !== "rightScal" && expect !== "rightIso" && sorted[0] ** 2 + sorted[1] ** 2 === sorted[2] ** 2) out.push("The lengths do not make a right angle.");
    }
    if (level <= 2 && (v.kind === "rightIso" || v.kind === "rightScal")) out.push("No right angle at levels 1 and 2.");
    if (level === 2) {
      // The millimetres matter: a length in mm equals a length in cm (or it is scalene with a tempting digit).
      if (v.kind !== "scal" && !v.mm.some((x, i) => v.inMm[i] && v.mm.some((y, j) => j !== i && !v.inMm[j] && y === x))) out.push("A length in mm equals a length in cm.");
      if (v.inMm.every(Boolean)) out.push("Not every length in mm.");
    }
    return out;
  },
  answer: (v) => TRIANGLE_NAMES[v.kind],
  check(v) {
    if (v.level === 4) {
      // Measure the drawn generic quadrilateral's triangle: lengths and a right angle.
      const pts = quadPoints(v.quad);
      const at = (ch: string) => pts["ABCD".indexOf(ch)];
      const [p, q, r] = v.tri.split("").map(at);
      const sides = [dist(p, q), dist(q, r), dist(r, p)].map((x) => Math.round(x * 1000) / 1000);
      const right = [[p, q, r], [q, r, p], [r, p, q]].some(([a, b, c]) => Math.abs(dot(sub(a, b), sub(c, b))) < 1e-6);
      return nameFromSides(sides, right);
    }
    return nameFromSides(v.mm.map((x, i) => (x > 0 ? x : 1000 + i)), v.rightAt >= 0);
  },
  key: (v) => (v.level === 4 ? `4|${v.quad}|${v.line}|${v.tri}` : `${v.level}|${v.mm.join(",")}|${v.inMm.map(Number).join("")}|${v.rightAt}|${v.style}`),
  features: (v) => ({ kind: v.kind, ...(v.level === 4 ? { quad: v.quad } : { mm: v.inMm.filter(Boolean).length }) }),
  checkTemplate: checkA4Template,
  card(v, template) {
    const askName = (what: string) => ask(template, `Write down the mathematical name of ${what}.`);
    const frame = ["Sides.", "Angles.", "Name it."];
    if (v.level === 4) {
      const pts = quadPoints(v.quad).map((p) => rot(p, v.turn));
      const pic = drawShape({ vertices: ["A", "B", "C", "D"].map((id, i) => ({ id, label: id, p: pts[i] })), lines: [[v.line[0], v.line[1]]] }, { w: 4.4, h: 3 });
      const facts: Record<QuadName, [string, string]> = {
        square: ["A square has 4 equal sides.", "A square has 4 right angles."],
        rectangle: ["A rectangle's opposite sides are equal; the others are not.", "A rectangle has 4 right angles."],
        rhombus: ["A rhombus has 4 equal sides.", "A rhombus has no right angles."],
        kite: [`${it("AB")} = ${it("AD")} and ${it("CB")} = ${it("CD")}.`, "No right angle is marked."],
      };
      const intro = v.quad === "kite" ? `${it("ABCD")} is a kite with ${it("AB")} = ${it("AD")}.` : `${it("ABCD")} is a ${v.quad}.`;
      return card([
        text(`${intro} The line ${it(v.line)} is drawn.`),
        pic,
        ...askName(`triangle ${it(v.tri)}`),
        ...helpItems(template, [`Sides: ${facts[v.quad][0]}`, `Angles: ${facts[v.quad][1]}`, "Name it."], frame),
        working(8),
        answerLine(TRIANGLE_NAMES[v.kind]),
      ]);
    }
    if (v.level <= 2) {
      const shown = v.mm.map((x, i) => (v.inMm[i] ? `${x}${NB}mm` : cm(x / 10)));
      const full = [`Lengths in cm: ${v.mm.map((x) => x / 10).join(", ")}.`, "Equal sides: count them.", "Name it."];
      return card([
        text(`A triangle has sides of ${shown[0]}, ${shown[1]} and ${shown[2]}.`),
        ...askName("the triangle"),
        ...helpItems(template, full, ["Lengths in cm.", "Equal sides.", "Name it."]),
        working(8),
        answerLine(TRIANGLE_NAMES[v.kind]),
      ]);
    }
    const [p, q, r] = v.letters;
    const sideName = [it(p + q), it(q + r), it(r + p)];
    const facts: string[] = [];
    const known = v.mm.map((x, i) => ({ i, x })).filter((s) => s.x > 0);
    if (v.style === "equal") {
      const groups = new Map<number, number[]>();
      for (const s of known) groups.set(s.x, [...(groups.get(s.x) ?? []), s.i]);
      for (const [x, idx] of groups) facts.push(idx.length > 1 ? `${idx.map((i) => sideName[i]).join(" = ")}` : `${sideName[idx[0]]} = ${cm(x / 10)}`);
      if (v.kind === "iso") facts.splice(0, facts.length, ...[...groups].map(([x, idx]) => `${idx.map((i) => sideName[i]).join(" = ")} = ${cm(x / 10)}`));
    } else {
      for (const s of known) facts.push(`${sideName[s.i]} = ${cm(s.x / 10)}`);
    }
    if (v.rightAt >= 0) {
      const at = v.letters[v.rightAt], before = v.letters[(v.rightAt + 2) % 3], after = v.letters[(v.rightAt + 1) % 3];
      facts.push(`angle ${it(before + at + after)} = 90°`);
    }
    // A fact never breaks across lines ("ZX = 6 cm" stays together, P10).
    facts.splice(0, facts.length, ...facts.map((f) => f.replace(/ /g, NB)));
    const list = facts.length > 1 ? `${facts.slice(0, -1).join(", ")} and ${facts[facts.length - 1]}` : facts[0];
    const eqWord = { equi: "three equal sides", iso: "two equal sides", scal: "no equal sides", rightIso: "two equal sides", rightScal: "the two sides given are different" }[v.kind];
    return card([
      text(`Triangle ${it(p + q + r)} has ${list}.`),
      ...askName(`triangle ${it(p + q + r)}`),
      ...helpItems(template, [`Sides: ${eqWord}.`, v.rightAt >= 0 ? "Angles: a right angle." : "Angles: no right angle given.", "Name it."], frame),
      working(8),
      answerLine(TRIANGLE_NAMES[v.kind]),
    ]);
  },
};
/** The name from lengths alone (no right angle). */
function nameKind(mm: readonly number[]): TriKind {
  const [a, b, c] = mm;
  if (a === b && b === c) return "equi";
  if (a === b || b === c || a === c) return "iso";
  return "scal";
}

/* ------------------------------------------------------------------------------------------------------------ */
/* gm2.09-polygon-name                                                                                            */

const POLYGON_NAMES: Record<number, string> = { 3: "triangle", 4: "quadrilateral", 5: "pentagon", 6: "hexagon", 7: "heptagon", 8: "octagon", 9: "nonagon", 10: "decagon" };
/** The check's way: the Greek number prefix and "-agon". */
const GREEK = ["pent", "hex", "hept", "oct", "non", "dec"];

type PolyV = { level: number; n: number; pts: Pt[] };
const POLY_BOX = { w: 5.2, h: 3.6 };

/** Angle at each vertex inside the polygon (degrees), for an anticlockwise polygon. */
function interiorAngles(pts: readonly Pt[]): number[] {
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const u = sub(a, p), w = sub(b, p);
    let ang = (Math.atan2(cross(w, u), dot(w, u)) * 180) / Math.PI;
    if (ang < 0) ang += 360;
    return ang;
  });
}
function segDist(p: Pt, a: Pt, b: Pt): number {
  const ab = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab)));
  return dist(p, add(a, mul(ab, t)));
}
/** Fits points to the polygon box, rounded to 0.01 cm. */
function fitPoints(pts: Pt[], box: { w: number; h: number }): Pt[] {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const k = Math.min(box.w / (Math.max(...xs) - Math.min(...xs)), box.h / (Math.max(...ys) - Math.min(...ys)));
  return pts.map((p) => ({ x: Math.round((p.x - Math.min(...xs)) * k * 100) / 100, y: Math.round((p.y - Math.min(...ys)) * k * 100) / 100 }));
}

export const polygonName: QuestionFamily<PolyV> = {
  id: "gm2.09-polygon-name",
  version: 1,
  objective: "GM2.09",
  title: "Name a polygon by its sides",
  levels: [
    { level: 1, name: "Five, six or eight sides", adds: "Count the sides of an irregular polygon: pentagon, hexagon or octagon." },
    { level: 2, name: "Seven, nine or ten sides", adds: "Heptagon, nonagon and decagon as well, with more sides to count." },
    { level: 3, name: "Concave polygons", adds: "A vertex points inwards, so the shape does not look like the usual picture; 6 to 10 sides." },
  ],
  draw(r, level) {
    // The number of sides first, then shapes until one keeps the rules, so every name comes up as often.
    const n = level === 1 ? r.pick([5, 6, 8]) : level === 2 ? r.pick([7, 9, 10]) : r.int(6, 10);
    const jitter = n >= 9 ? 0.25 : 0.45;
    for (let tries = 0; tries < 200; tries++) {
      const inward = level === 3 ? new Set(r.shuffle(Array.from({ length: n }, (_x, i) => i)).slice(0, n >= 8 ? r.int(1, 2) : 1)) : new Set<number>();
      const start = r.next() * 360;
      const raw = Array.from({ length: n }, (_x, i) => {
        const ang = start + (360 / n) * (i + (r.next() - 0.5) * jitter);
        const rad = inward.has(i) ? 0.4 + r.next() * 0.2 : (n >= 9 ? 0.88 : 0.78) + r.next() * (n >= 9 ? 0.12 : 0.22);
        return rot({ x: rad, y: 0 }, ang);
      });
      const v = { level, n, pts: fitPoints(raw, POLY_BOX) };
      if (!polyProblems(v, level).length) return v;
    }
    return null;
  },
  problems(v, level) {
    const out = polyProblems(v, level);
    if (v.level !== level) out.push("The values are for another level.");
    return out;
  },
  answer: (v) => POLYGON_NAMES[v.n],
  check: (v) => `${GREEK[v.pts.length - 5]}agon`,
  key: (v) => `${v.level}|${v.n}|${v.pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(";")}`,
  features: (v) => ({ n: v.n, concave: interiorAngles(v.pts).some((a) => a > 180) ? 1 : 0 }),
  checkTemplate: checkA4Template,
  card(v, template, level) {
    const lv = level ?? v.level;
    const names = lv === 1 ? "5 pentagon, 6 hexagon, 8 octagon" : "5 pentagon, 6 hexagon, 7 heptagon, 8 octagon, 9 nonagon, 10 decagon";
    return card([
      ...ask(template, "Write down the mathematical name of this polygon."),
      drawShape({ vertices: v.pts.map((p, i) => ({ id: `v${i + 1}`, label: "", p })) }, POLY_BOX),
      ...helpItems(template, ["Mark one vertex to start from.", "Count the sides round the shape.", `Name it: ${names}.`], ["Start.", "Count the sides.", "Name it."]),
      working(8),
      answerLine(POLYGON_NAMES[v.n]),
    ]);
  },
};

/** The picture rules for a polygon: clear corners, sides long enough to see, convex or not by level. */
function polyProblems(v: PolyV, level: number): string[] {
    const out: string[] = [];
    const n = v.pts.length;
    if (n !== v.n) out.push("The picture has n vertices.");
    const area = v.pts.reduce((s, p, i) => s + cross(p, v.pts[(i + 1) % n]), 0) / 2;
    if (area <= 0) out.push("The vertices go anticlockwise.");
    const angles = interiorAngles(v.pts);
    if (angles.some((a) => Math.abs(a - 180) < 22)) out.push("Every vertex is a clear corner (not within 22° of a straight line).");
    if (angles.some((a) => a < 30 || a > 330)) out.push("No spike sharper than 30°.");
    const reflex = angles.filter((a) => a > 180).length;
    if (level < 3 && reflex) out.push("Levels 1 and 2 are convex.");
    if (level === 3 && !reflex) out.push("Level 3 has a vertex pointing inwards.");
    if (v.pts.some((p, i) => dist(p, v.pts[(i + 1) % n]) < 0.8)) out.push("Every side is at least 8 mm.");
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (j === i || (j + 1) % n === i) continue;
      if (segDist(v.pts[i], v.pts[j], v.pts[(j + 1) % n]) < 0.5) { out.push("No vertex is within 5 mm of another side."); i = n; break; }
    }
    return out;
}

/* ------------------------------------------------------------------------------------------------------------ */
/* gm2.09-regular-perimeter                                                                                       */

type RegV = { level: number; n: number; s: number; turn: number };
/** A regular polygon's name in a question ("regular hexagon", "square", "equilateral triangle"). */
const regularName = (n: number) => (n === 3 ? "equilateral triangle" : n === 4 ? "square" : `regular ${POLYGON_NAMES[n]}`);
const regularAnswer = (n: number) => (n === 3 ? "equilateral triangle" : n === 4 ? "square" : POLYGON_NAMES[n]);

export const regularPerimeter: QuestionFamily<RegV> = {
  id: "gm2.09-regular-perimeter",
  version: 1,
  objective: "GM2.09",
  title: "Perimeter of a regular polygon",
  levels: [
    { level: 1, name: "Perimeter", adds: "Every side of a regular polygon is the same: number of sides × the length." },
    { level: 2, name: "Side from the perimeter", adds: "Work backwards: share the perimeter between the equal sides." },
    { level: 3, name: "Name from the perimeter", adds: "No picture: find the number of sides from the perimeter and the side, then name the polygon." },
  ],
  draw(r, level) {
    const n = level === 3 ? r.int(3, 10) : r.pick([3, 4, 5, 6, 8]);
    return { level, n, s: r.int(2, level === 1 ? 15 : 12), turn: r.int(0, 3) * 7 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.n * v.s > 100) out.push("The perimeter is at most 100 cm.");
    return out;
  },
  answer: (v) => (v.level === 1 ? String(v.n * v.s) : v.level === 2 ? String(v.s) : regularAnswer(v.n)),
  check(v) {
    const P = v.n * v.s;
    if (v.level === 1) { let t = 0; for (let i = 0; i < v.n; i++) t += v.s; return String(t); }
    if (v.level === 2) { for (let x = 1; x <= P; x++) if (x * v.n === P) return String(x); return "none"; }
    let left = P, count = 0;
    while (left > 0) { left -= v.s; count++; }
    return count === 3 ? "equilateral triangle" : count === 4 ? "square" : `${GREEK[count - 5]}agon`;
  },
  key: (v) => `${v.level}|${v.n}|${v.s}`,
  features: (v) => ({ n: v.n, size: v.s > 8 ? "big" : "small" }),
  checkTemplate: checkA4Template,
  card(v, template) {
    const P = v.n * v.s;
    if (v.level === 3) {
      return card([
        text(`A regular polygon has sides of ${cm(v.s)}. Its perimeter is ${cm(P)}.`),
        ...ask(template, "Write down the mathematical name of the polygon."),
        ...helpItems(template, [`Number of sides: ${P} ÷ ${v.s}`, "Name it from the number of sides."], ["Number of sides.", "Name it."]),
        working(10),
        answerLine(regularAnswer(v.n)),
      ]);
    }
    const pts = Array.from({ length: v.n }, (_x, i) => rot({ x: 0, y: -1 }, (360 / v.n) * (i + 0.5) + (v.n === 4 ? 0 : v.turn)));
    const name = regularName(v.n);
    const pic = drawShape({
      vertices: pts.map((p, i) => ({ id: `v${i + 1}`, label: "", p })),
      sideLabels: v.level === 1 ? [cm(v.s)] : [],
      notAccurate: true,
    }, { w: 3.4, h: 3 });
    const short = v.n === 3 ? "triangle" : v.n === 4 ? "square" : POLYGON_NAMES[v.n];
    const aName = `${v.n === 3 ? "an" : "a"} ${name}`;
    if (v.level === 1) {
      return card([
        text(`This is ${aName}. Each side is ${cm(v.s)}.`),
        pic,
        ...ask(template, `Work out the perimeter of the ${short}.`),
        ...helpItems(template, [`Equal sides: ${aName} has ${v.n} equal sides.`, `Perimeter: ${v.n} × ${v.s}`], ["Equal sides.", "Perimeter."]),
        working(8),
        lineCm(P),
      ]);
    }
    return card([
      text(`This is ${aName}. Its perimeter is ${cm(P)}.`),
      pic,
      ...ask(template, "Work out the length of each side."),
      ...helpItems(template, [`Equal sides: ${aName} has ${v.n} equal sides.`, `Share: ${P} ÷ ${v.n}`], ["Equal sides.", "Share."]),
      working(8),
      lineCm(v.s),
    ]);
  },
};

/* ------------------------------------------------------------------------------------------------------------ */
/* GM2.10: facts about the six special quadrilaterals                                                            */

const SHAPES = ["square", "rectangle", "rhombus", "parallelogram", "kite", "trapezium"] as const;
type Shape6 = (typeof SHAPES)[number];
type Truth = "T" | "F" | "M";
/**
 * One fact and whether it is true (T), false (F) or can be either (M) for each shape, in SHAPES order. Year 7
 * names exclude the special cases (GM2.02): a rhombus has no right angles, a kite no parallel sides. A kite or a
 * trapezium can have equal diagonals, a right angle; a trapezium can have diagonals at right angles: "M".
 */
type Fact = { id: string; text: string; group: "side" | "diag"; truth: string };
const FACTS: Fact[] = [
  { id: "s4", group: "side", truth: "TFTFFF", text: "All four sides are equal." },
  { id: "sOpp", group: "side", truth: "FTFTFF", text: "Both pairs of opposite sides are equal, but not all four sides are equal." },
  { id: "sKite", group: "side", truth: "FFFFTF", text: "Two pairs of sides next to each other are equal, but opposite sides are not." },
  { id: "p2", group: "side", truth: "TTTTFF", text: "It has two pairs of parallel sides." },
  { id: "p1", group: "side", truth: "FFFFFT", text: "It has exactly one pair of parallel sides." },
  { id: "p0", group: "side", truth: "FFFFTF", text: "It has no parallel sides." },
  { id: "r4", group: "side", truth: "TTFFFF", text: "It has four right angles." },
  { id: "r0", group: "side", truth: "FFTTMM", text: "It has no right angles." },
  { id: "dEq", group: "diag", truth: "TTFFMM", text: "Its diagonals are equal in length." },
  { id: "dNeq", group: "diag", truth: "FFTTMM", text: "Its diagonals are not equal in length." },
  { id: "dPerp", group: "diag", truth: "TFTFTM", text: "Its diagonals cross at right angles." },
  { id: "dNotPerp", group: "diag", truth: "FTFTFM", text: "Its diagonals do not cross at right angles." },
  { id: "dBis", group: "diag", truth: "TTTTFF", text: "Its diagonals cut each other in half." },
  { id: "dNotBis", group: "diag", truth: "FFFFTT", text: "Its diagonals do not cut each other in half." },
];
const FACT = new Map(FACTS.map((f) => [f.id, f]));
const truthOf = (id: string, shape: Shape6): Truth => FACT.get(id)!.truth[SHAPES.indexOf(shape)] as Truth;
/** Shapes no fact rules out (a fact that can be either does not rule a shape out). */
const fits = (ids: readonly string[]) => SHAPES.filter((s) => ids.every((id) => truthOf(id, s) !== "F"));
const sure = (ids: readonly string[], s: Shape6) => ids.every((id) => truthOf(id, s) === "T");

/**
 * The second way: test each fact on a drawn example of every shape (quadPoints), measuring sides, parallel sides,
 * right angles and diagonals. Returns, for a fact, whether the example has it.
 */
function measuredFact(id: string, shape: Shape6): boolean {
  const [A, B, C, D] = quadPoints(shape);
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
  const sides = [dist(A, B), dist(B, C), dist(C, D), dist(D, A)];
  const vec = [sub(B, A), sub(C, B), sub(D, C), sub(A, D)];
  const par = (i: number) => near(cross(vec[i], vec[i + 2]), 0);
  const pairsParallel = Number(par(0)) + Number(par(1));
  const rights = [[D, A, B], [A, B, C], [B, C, D], [C, D, A]].filter(([p, q, r]) => near(dot(sub(p, q), sub(r, q)), 0)).length;
  const oppEq = near(sides[0], sides[2]) && near(sides[1], sides[3]);
  const allEq = sides.every((s) => near(s, sides[0]));
  const adjPairs = (near(sides[0], sides[1]) && near(sides[2], sides[3])) || (near(sides[1], sides[2]) && near(sides[3], sides[0]));
  // Diagonals AC and BD meet at A + t(C − A) = B + u(D − B).
  const ac = sub(C, A), bd = sub(D, B);
  const den = cross(ac, bd);
  const t = cross(sub(B, A), bd) / den, u = cross(sub(B, A), ac) / den;
  const halves = Number(near(t, 0.5)) + Number(near(u, 0.5));
  const facts: Record<string, boolean> = {
    s4: allEq, sOpp: oppEq && !allEq, sKite: adjPairs && !oppEq, sOppAll: oppEq,
    p2: pairsParallel === 2, p1: pairsParallel === 1, p0: pairsParallel === 0, pOpp: pairsParallel === 2,
    r4: rights === 4, r0: rights === 0,
    dEq: near(len(ac), len(bd)), dNeq: !near(len(ac), len(bd)),
    dPerp: near(dot(ac, bd), 0), dNotPerp: !near(dot(ac, bd), 0),
    dBis: halves === 2, dNotBis: halves < 2,
  };
  if (!(id in facts)) throw new Error(`No measured fact ${id}.`);
  return facts[id];
}

/** Every question for a level: facts that fix the answer (one shape, or two at level 4), at most one more than needed. */
type FactSet = { answer: Shape6[]; ids: string[] };
function subsets<T>(xs: readonly T[], maxSize: number): T[][] {
  const out: T[][] = [];
  const go = (start: number, cur: T[]) => {
    if (cur.length) out.push([...cur]);
    if (cur.length === maxSize) return;
    for (let i = start; i < xs.length; i++) go(i + 1, [...cur, xs[i]]);
  };
  go(0, []);
  return out;
}
function factSets(level: number): FactSet[] {
  const pool = FACTS.filter((f) => (level === 1 ? f.group === "side" : level === 2 ? f.group === "diag" : true)).map((f) => f.id);
  const out: FactSet[] = [];
  const isAnswer = (ids: string[]): Shape6[] | null => {
    const left = fits(ids);
    if (level === 4) return left.length === 2 && left.every((s) => sure(ids, s)) ? left : null;
    return left.length === 1 && sure(ids, left[0]) ? left : null;
  };
  for (const ids of subsets(pool, level === 4 ? 2 : 3)) {
    if (level === 3 && !(ids.some((id) => FACT.get(id)!.group === "side") && ids.some((id) => FACT.get(id)!.group === "diag"))) continue;
    if (level === 2 && ids.length < 2) continue;
    const answer = isAnswer(ids);
    if (!answer) continue;
    // At most one fact more than needed (Edexcel lists properties, some of them more than the fewest).
    const smaller = subsets(ids, ids.length - 1).filter((s) => s.length < ids.length - 1);
    if (smaller.some((s) => { const a = isAnswer(s); return a != null && a.join() === answer.join(); })) continue;
    // Two facts that say the same about every shape are one fact said twice.
    if (ids.some((a, i) => ids.some((b, j) => j > i && FACT.get(a)!.truth === FACT.get(b)!.truth))) continue;
    // Level 3 mixes kinds: no single kind's facts are enough alone.
    if (level === 3) {
      const side = ids.filter((id) => FACT.get(id)!.group === "side"), diag = ids.filter((id) => FACT.get(id)!.group === "diag");
      if (fits(side).length === 1 || fits(diag).length === 1) continue;
    }
    out.push({ answer, ids });
  }
  return out;
}
const FACT_SETS = new Map([1, 2, 3, 4].map((l) => [l, factSets(l)]));

type FromFactsV = { level: number; answer: Shape6[]; ids: string[] };
const andJoin = (xs: readonly string[]) => xs.join(" and ");

export const quadrilateralFromFacts: QuestionFamily<FromFactsV> = {
  id: "gm2.10-quadrilateral-from-facts",
  version: 1,
  objective: "GM2.10",
  title: "Which quadrilateral has these properties?",
  levels: [
    { level: 1, name: "Sides and angles", adds: "Equal sides, parallel sides and right angles fix the quadrilateral." },
    { level: 2, name: "Diagonals", adds: "Only facts about the diagonals: equal, crossing at right angles, cutting each other in half." },
    { level: 3, name: "Sides and diagonals", adds: "Facts of both kinds, none of them enough alone." },
    { level: 4, name: "Two possible shapes", adds: "Two quadrilaterals fit the facts: write down both names." },
  ],
  draw(r, level) {
    const sets = FACT_SETS.get(level)!;
    // Choose the answer first, so no shape comes up more just because it has more fact sets.
    const answers = [...new Set(sets.map((s) => s.answer.join("|")))];
    const want = r.pick(answers);
    const set = r.pick(sets.filter((s) => s.answer.join("|") === want));
    return { level, answer: [...set.answer], ids: r.shuffle(set.ids) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const left = fits(v.ids);
    if (left.length !== (level === 4 ? 2 : 1)) out.push("The facts fit exactly the number of shapes asked for.");
    if (!left.every((s) => sure(v.ids, s))) out.push("Every fact is certainly true of the answer.");
    return out;
  },
  answer: (v) => andJoin(v.answer),
  // Measure the facts on a drawn example of each shape; the shapes whose examples have every fact.
  check: (v) => andJoin(SHAPES.filter((s) => v.ids.every((id) => measuredFact(id, s)))),
  key: (v) => `${v.level}|${[...v.ids].sort().join(",")}`,
  features: (v) => ({ answer: v.answer.join("|"), facts: v.ids.length }),
  checkTemplate: checkA4Template,
  card(v, template) {
    const two = v.level === 4;
    const names = SHAPES.join(", ");
    return card([
      text("A quadrilateral has these properties."),
      bullets(v.ids.map((id) => FACT.get(id)!.text)),
      ...ask(template, two ? "Write down the names of two quadrilaterals that could have these properties." : "Write down the mathematical name of the quadrilateral."),
      ...helpItems(template, [`Names: ${names}.`, "Cross out each name that breaks a fact.", two ? "Two names are left." : "One name is left."], ["Names.", "Cross out.", "Name it."]),
      working(8),
      ...(two ? [answerLine(v.answer[0]), answerLine(v.answer[1])] : [answerLine(v.answer[0])]),
    ]);
  },
};

/* ------------------------------------------------------------------------------------------------------------ */
/* gm2.10-true-false                                                                                              */

const TF_FACTS: Fact[] = [
  FACT.get("s4")!,
  { id: "sOppAll", group: "side", truth: "TTTTFF", text: "Both pairs of opposite sides are equal." },
  { id: "pOpp", group: "side", truth: "TTTTFF", text: "Both pairs of opposite sides are parallel." },
  FACT.get("r4")!,
  FACT.get("p1")!,
  FACT.get("p0")!,
  FACT.get("dEq")!,
  FACT.get("dPerp")!,
  FACT.get("dBis")!,
];
const TF = new Map(TF_FACTS.map((f) => [f.id, f]));
const tfTruth = (id: string, s: Shape6) => TF.get(id)!.truth[SHAPES.indexOf(s)] as Truth;
type TrueFalseV = { level: number; shape: Shape6; ids: string[] };
const word = (b: boolean) => (b ? "true" : "false");

export const quadrilateralTrueFalse: QuestionFamily<TrueFalseV> = {
  id: "gm2.10-true-false",
  version: 1,
  objective: "GM2.10",
  title: "True or false: properties of a quadrilateral",
  levels: [
    { level: 1, name: "Sides and angles", adds: "Three sentences about equal sides, parallel sides and right angles of a named quadrilateral." },
    { level: 2, name: "Diagonals", adds: "The diagonal sentences (equal, at right angles, cut in half) with one more about sides." },
  ],
  draw(r, level) {
    const shape = r.pick(SHAPES);
    const sides = r.shuffle(TF_FACTS.filter((f) => f.group === "side" && tfTruth(f.id, shape) !== "M").map((f) => f.id));
    if (level === 1) return { level, shape, ids: sides.slice(0, 3) };
    const diags = TF_FACTS.filter((f) => f.group === "diag" && tfTruth(f.id, shape) !== "M").map((f) => f.id);
    return { level, shape, ids: [...diags, ...sides.slice(0, 4 - diags.length)] };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.ids.some((id) => tfTruth(id, v.shape) === "M")) out.push("No sentence can go either way for this shape.");
    if (new Set(v.ids).size !== v.ids.length) out.push("No sentence twice.");
    const answers = v.ids.map((id) => tfTruth(id, v.shape));
    if (answers.every((a) => a === answers[0])) out.push("The sentences are not all true or all false.");
    return out;
  },
  answer: (v) => v.ids.map((id) => word(tfTruth(id, v.shape) === "T")).join(", "),
  check: (v) => v.ids.map((id) => word(measuredFact(id, v.shape))).join(", "),
  key: (v) => `${v.level}|${v.shape}|${v.ids.join(",")}`,
  features: (v) => ({ shape: v.shape, trues: v.ids.filter((id) => tfTruth(id, v.shape) === "T").length }),
  checkTemplate: checkA4Template,
  card(v, template) {
    const help = helpOf(template);
    const pts = quadPoints(v.shape);
    const sketch = drawShape({ vertices: ["A", "B", "C", "D"].map((id, i) => ({ id, label: id, p: pts[i] })), lines: v.level === 2 ? [["A", "C"], ["B", "D"]] : [] }, { w: 3.6, h: 2.2 });
    const an = /^[aeiou]/.test(v.shape) ? "an" : "a";
    return card([
      text(`${it("ABCD")} is ${an} ${v.shape}.`),
      ...ask(template, "Write true or false for each sentence."),
      ...(help === "full" ? [sketch] : help === "frame" ? [steps([v.level === 2 ? "Sketch the shape and its diagonals." : "Sketch the shape.", "Check each sentence on the sketch."])] : []),
      ...v.ids.map((id) => part(TF.get(id)!.text, [answerLine(word(tfTruth(id, v.shape) === "T"))])),
    ]);
  },
};

/* ------------------------------------------------------------------------------------------------------------ */
/* gm2.10-quadrilateral-lengths                                                                                   */

type LenShape = "square" | "rectangle" | "rhombus" | "parallelogram" | "kite";
type QuadLenV = {
  level: number;
  shape: LenShape;
  /** AB and BC (BC = AB for a square or rhombus). The kite has AB = AD, CB = CD. */
  a: number;
  b: number;
  /** Level 2: the segment given and its length, and the segment asked. */
  given: string;
  g: number;
  asked: string;
};
const DIAG_GROUPS: Record<LenShape, string[][]> = {
  square: [["AC", "BD", "AM", "BM", "CM", "DM"]],
  rectangle: [["AC", "BD", "AM", "BM", "CM", "DM"]],
  rhombus: [["AC", "AM", "CM"], ["BD", "BM", "DM"]],
  parallelogram: [["AC", "AM", "CM"], ["BD", "BM", "DM"]],
  kite: [["BD", "BM", "DM"]],
};
const isWhole = (seg: string) => !seg.includes("M");
/** The picture's points for these values: ABCD (anticlockwise) and M where the diagonals cross. */
function lengthPoints(v: QuadLenV): Pt[] {
  const c65 = Math.cos((65 * Math.PI) / 180), s65 = Math.sin((65 * Math.PI) / 180);
  const { a, b } = v.level === 2 ? { a: v.shape === "rectangle" ? 6 : v.shape === "parallelogram" ? 6 : 4, b: v.shape === "rectangle" ? 3.5 : v.shape === "parallelogram" ? 3.4 : v.shape === "kite" ? 5 : 4 } : v;
  switch (v.shape) {
    case "square": return [{ x: 0, y: 0 }, { x: a, y: 0 }, { x: a, y: a }, { x: 0, y: a }];
    case "rectangle": return [{ x: 0, y: 0 }, { x: a, y: 0 }, { x: a, y: b }, { x: 0, y: b }];
    case "rhombus": return [{ x: 0, y: 0 }, { x: a, y: 0 }, { x: a + a * c65, y: a * s65 }, { x: a * c65, y: a * s65 }];
    case "parallelogram": return [{ x: 0, y: 0 }, { x: a, y: 0 }, { x: a + b * c65, y: b * s65 }, { x: b * c65, y: b * s65 }];
    case "kite": {
      // A at the top, C at the bottom; B and D level, BD across. AB = AD = a, CB = CD = b.
      const h = (v.level === 2 ? 0.75 : 0.6) * Math.min(a, b);
      return [{ x: 0, y: Math.sqrt(a * a - h * h) }, { x: -h, y: 0 }, { x: 0, y: -Math.sqrt(b * b - h * h) }, { x: h, y: 0 }];
    }
  }
}
function segLength(pts: Pt[], seg: string): number {
  const [A, B, C, D] = pts;
  const ac = sub(C, A), bd = sub(D, B);
  const t = cross(sub(B, A), bd) / cross(ac, bd);
  const M = add(A, mul(ac, t));
  const P: Record<string, Pt> = { A, B, C, D, M };
  return dist(P[seg[0]], P[seg[1]]);
}
const quadPerimeter = (v: QuadLenV) => 2 * v.a + 2 * v.b;

export const quadrilateralLengths: QuestionFamily<QuadLenV> = {
  id: "gm2.10-quadrilateral-lengths",
  version: 1,
  objective: "GM2.10",
  title: "Lengths in special quadrilaterals",
  levels: [
    { level: 1, name: "Perimeter from the name", adds: "The picture has no marks: use the shape's equal sides to find the perimeter." },
    { level: 2, name: "Diagonals", adds: "The diagonals cross at M: use which diagonals are equal and which cut each other in half." },
    { level: 3, name: "Side from the perimeter", adds: "Work backwards from the perimeter to a side." },
  ],
  draw(r, level) {
    const shape = r.pick(["square", "rectangle", "rhombus", "parallelogram", "kite"] as const);
    const same = shape === "square" || shape === "rhombus";
    const a = r.int(2, 15), b = same ? a : r.int(2, 15);
    if (level !== 2) return { level, shape, a, b, given: "", g: 0, asked: "" };
    const group = r.pick(DIAG_GROUPS[shape]);
    const [given, asked] = r.shuffle(group).slice(0, 2);
    return { level, shape, a: 0, b: 0, given, g: r.int(2, 12) * 2, asked };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level !== 2) {
      if ((v.shape === "square" || v.shape === "rhombus") !== (v.a === v.b)) out.push("Only a square or a rhombus has AB = BC.");
      if (v.a !== v.b && Math.max(v.a, v.b) / Math.min(v.a, v.b) > 2.5) out.push("The picture looks like its lengths (sides at most 2.5 times each other).");
      if (v.a !== v.b && Math.max(v.a, v.b) / Math.min(v.a, v.b) < 1.25) out.push("Unequal sides look unequal (at least 1.25 times).");
      if (quadPerimeter(v) > 60) out.push("The perimeter is at most 60 cm.");
    } else {
      if (v.given === v.asked) out.push("The length asked is not the one given.");
      if (isWhole(v.given) && isWhole(v.asked) && v.shape !== "square" && v.shape !== "rectangle") out.push("Two whole diagonals are equal only in a square or a rectangle.");
    }
    return out;
  },
  answer(v) {
    if (v.level === 1) return String(quadPerimeter(v));
    if (v.level === 3) return String(v.b);
    const k = isWhole(v.given) === isWhole(v.asked) ? 1 : isWhole(v.given) ? 0.5 : 2;
    return String(v.g * k);
  },
  check(v) {
    if (v.level === 1) {
      // Go round the shape: each side's length from the shape's equal sides.
      const pts = lengthPoints(v);
      return String(Math.round([0, 1, 2, 3].reduce((s, i) => s + dist(pts[i], pts[(i + 1) % 4]), 0) * 100) / 100);
    }
    if (v.level === 3) {
      const P = quadPerimeter(v);
      for (let x = 1; x <= P; x++) {
        const total = v.shape === "square" || v.shape === "rhombus" ? 4 * x : 2 * v.a + 2 * x;
        if (total === P) return String(x);
      }
      return "none";
    }
    // Measure the drawn shape and scale it to the given length.
    const pts = lengthPoints(v);
    const k = v.g / segLength(pts, v.given);
    return String(Math.round(segLength(pts, v.asked) * k * 100) / 100);
  },
  key: (v) => `${v.level}|${v.shape}|${v.a}|${v.b}|${v.given}|${v.g}|${v.asked}`,
  features: (v) => ({ shape: v.shape, ...(v.level === 2 ? { way: isWhole(v.given) === isWhole(v.asked) ? "same" : isWhole(v.given) ? "half" : "double" } : {}) }),
  checkTemplate: checkA4Template,
  card(v, template) {
    const pts = lengthPoints(v);
    const an = /^[aeiou]/.test(v.shape) ? "an" : "a";
    const ids = ["A", "B", "C", "D"];
    const intro = v.shape === "kite" ? `${it("ABCD")} is a kite with ${it("AB")} = ${it("AD")}.` : `${it("ABCD")} is ${an} ${v.shape}.`;
    if (v.level === 2) {
      const [A, B, C, D] = pts;
      const ac = sub(C, A), bd = sub(D, B);
      const M = add(A, mul(ac, cross(sub(B, A), bd) / cross(ac, bd)));
      const pic = drawShape({ vertices: ids.map((id, i) => ({ id, label: id, p: pts[i] })), extra: [{ id: "M", label: "M", p: M }], lines: [["A", "C"], ["B", "D"]], notAccurate: true }, { w: 4.4, h: 3 });
      const facts: Record<LenShape, string> = {
        square: "A square's diagonals are equal and cut each other in half.",
        rectangle: "A rectangle's diagonals are equal and cut each other in half.",
        rhombus: "A rhombus's diagonals cut each other in half.",
        parallelogram: "A parallelogram's diagonals cut each other in half.",
        kite: `A kite's diagonal ${it("AC")} cuts ${it("BD")} in half.`,
      };
      const how = isWhole(v.given) === isWhole(v.asked) ? `${it(v.asked)} = ${it(v.given)}` : isWhole(v.given) ? `${it(v.asked)} = ${v.g} ÷ 2` : `${it(v.asked)} = ${v.g} × 2`;
      return card([
        text(`${intro} Its diagonals cross at ${it("M")}. ${it(v.given)} = ${cm(v.g)}.`),
        pic,
        ...ask(template, `Work out the length of ${it(v.asked)}.`),
        ...helpItems(template, [`Diagonals: ${facts[v.shape]}`, how], ["Diagonals.", "Work it out."]),
        working(8),
        lineCm(quadrilateralLengths.answer(v)),
      ]);
    }
    const labels = v.level === 1 ? [cm(v.a), v.a === v.b ? undefined : cm(v.b)] : [cm(v.a)];
    if (v.level === 3 && v.a === v.b) labels.splice(0, 1);
    const pic = drawShape({ vertices: ids.map((id, i) => ({ id, label: id, p: pts[i] })), sideLabels: labels, notAccurate: true }, { w: 4.4, h: 3 });
    const sideFact: Record<LenShape, string> = {
      square: "all four sides are equal",
      rhombus: "all four sides are equal",
      rectangle: `opposite sides are equal: ${it("CD")} = ${it("AB")}, ${it("DA")} = ${it("BC")}`,
      parallelogram: `opposite sides are equal: ${it("CD")} = ${it("AB")}, ${it("DA")} = ${it("BC")}`,
      kite: `${it("AD")} = ${it("AB")} and ${it("CD")} = ${it("CB")}`,
    };
    const P = quadPerimeter(v);
    if (v.level === 1) {
      return card([
        text(intro),
        pic,
        ...ask(template, `Work out the perimeter of ${it("ABCD")}.`),
        ...helpItems(template, [`Sides: ${sideFact[v.shape]}.`, v.a === v.b ? `Add: 4 × ${v.a}` : `Add: ${v.a} + ${v.b} + ${v.a} + ${v.b}`], ["Sides.", "Add the four sides."]),
        working(8),
        lineCm(P),
      ]);
    }
    const askSeg = v.a === v.b ? "AB" : "BC";
    const full = v.a === v.b
      ? [`Sides: ${sideFact[v.shape]}.`, `Share: ${P} ÷ 4`]
      : [`Sides: ${sideFact[v.shape]}.`, `Take away: ${P} ${MINUS} ${v.a} ${MINUS} ${v.a} = ${P - 2 * v.a}`, `Share: ${P - 2 * v.a} ÷ 2`];
    return card([
      text(`${intro} Its perimeter is ${cm(P)}.`),
      pic,
      ...ask(template, `Work out the length of ${it(askSeg)}.`),
      ...helpItems(template, full, v.a === v.b ? ["Sides.", "Share."] : ["Sides.", "Take away.", "Share."]),
      working(10),
      lineCm(v.b),
    ]);
  },
};

/** This file's families, registered in ./index.ts. */
export const GM2_PROPERTIES: QuestionFamily<never>[] = [
  triangleLengths,
  nameTriangle,
  polygonName,
  regularPerimeter,
  quadrilateralFromFacts,
  quadrilateralTrueFalse,
  quadrilateralLengths,
] as unknown as QuestionFamily<never>[];

/** For tests: every fact set a level of gm2.10-quadrilateral-from-facts can ask, and the measured facts. */
export const _gm2Testing = { FACT_SETS, FACTS, TF_FACTS, SHAPES, measuredFact, truthOf, tfTruth };
