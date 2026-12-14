/**
 * gm7.10-polygon-angles: GM7.10 Solve missing-angle problems in polygons with 3 or 4 sides (Year 8, Angles). On 13 of
 * 17 Edexcel Foundation sittings, about 3 marks a sitting, half of grade 4 pupils (GCSE topic value, 29 Nov 2026).
 *
 * Levels: 1 Triangle: two angles given · 2 Quadrilateral: three angles given · 3 Isosceles triangle: the equal sides
 * marked, one angle given (the base angle or the angle between the equal sides).
 * Angles are whole degrees from 35° to 130° (the isosceles apex 30° to 120°), so every label fits inside its corner.
 *
 * The picture is a sketch drawn with the angles it states (construction tool, no points named), marked "Diagram NOT
 * accurately drawn": pupils work the angle out, never measure it. A silent starter draws a triangle at most 2 cm tall (each angle's label sits outside its arc, up to 1.5 cm from the
 * corner); a quadrilateral keeps its booklet size, too tall for a six-question slot.
 *
 * Answer, two ways: the angle sum (180° or 360°) less the angles given; and the angle measured from the drawing's own
 * corners, rounded to a whole degree.
 */
import type { Features, QuestionFamily } from "../engine/family";
import type { Card } from "../schema";
import { checkA4Template, card, helpOf, line, starterOf, text, working, type Item } from "./retrieval-helpers";
import { diagram } from "./gm8-helpers";

export type PolygonValues = {
  level: number;
  /** The interior angles in order round the shape (anticlockwise from the bottom left corner). */
  angles: number[];
  /** Which corner is x. */
  x: number;
};

type P = { x: number; y: number };
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/**
 * The corners of the shape with these interior angles, anticlockwise from (0, 0) along a base of length 4: a triangle
 * from its base angles; a quadrilateral from its first three angles, with the side from the first corner chosen so the
 * last side closes at the angles given (null when it cannot).
 */
export function corners(angles: readonly number[]): P[] | null {
  const A: P = { x: 0, y: 0 }, B: P = { x: 4, y: 0 };
  if (angles.length === 3) {
    const [a, b] = angles;
    // C where the rays from A (at angle a) and from B (at 180° − b) meet.
    const t = (4 * Math.sin(rad(b))) / Math.sin(rad(180 - a - b));
    return [A, B, { x: t * Math.cos(rad(a)), y: t * Math.sin(rad(a)) }];
  }
  const [a, b, c] = angles;
  // D up the ray from A at angle a, length s; C on the ray from B at 180° − b, where the angle at C is c.
  // Directions: AB 0°, BC 180° − b, CD 360° − b − c, DA from D back to A.
  const dirBC = 180 - b, dirCD = 360 - b - c;
  for (const s of [2.2, 2.6, 3, 3.4, 3.8, 4.2]) {
    const D: P = { x: s * Math.cos(rad(a)), y: s * Math.sin(rad(a)) };
    // B + u·(cos dirBC, sin dirBC) + w·(cos dirCD, sin dirCD) = D
    const ux = Math.cos(rad(dirBC)), uy = Math.sin(rad(dirBC)), wx = Math.cos(rad(dirCD)), wy = Math.sin(rad(dirCD));
    const det = ux * wy - uy * wx;
    if (Math.abs(det) < 1e-9) continue;
    const rx = D.x - B.x, ry = D.y - B.y;
    const u = (rx * wy - ry * wx) / det, w = (ux * ry - uy * rx) / det;
    // Every side at least half the base, so the angle labels at its two ends never meet (review, 14 Dec 2026).
    if (u < 2 || w < 2 || u > 6 || w > 6) continue;
    return [A, B, { x: B.x + u * ux, y: B.y + u * uy }, D];
  }
  return null;
}
/** The interior angle at corner i, measured from the corners. */
function measured(ps: readonly P[], i: number): number {
  const p = ps[i], q = ps[(i + ps.length - 1) % ps.length], r = ps[(i + 1) % ps.length];
  const a = Math.atan2(q.y - p.y, q.x - p.x), b = Math.atan2(r.y - p.y, r.x - p.x);
  let d = Math.abs(deg(a - b));
  if (d > 180) d = 360 - d;
  return d;
}
/**
 * Where each angle's label sits on a sketch drawn `size` (cm), in mm from the first corner: as the construction tool
 * places it, along the angle's bisector just outside its arc (arc radius 3 mm ÷ sin(half the angle), 5 to 14 mm).
 */
export function labelCentres(angles: readonly number[], [tall, wide]: readonly [number, number]): P[] {
  const ps = corners(angles)!;
  const xs = ps.map((p) => p.x), ys = ps.map((p) => p.y);
  const k = 10 * Math.min(tall / (Math.max(...ys) - Math.min(...ys)), wide / (Math.max(...xs) - Math.min(...xs)));
  return ps.map((p, i) => {
    const q = ps[(i + ps.length - 1) % ps.length], r = ps[(i + 1) % ps.length];
    const u = { x: q.x - p.x, y: q.y - p.y }, w = { x: r.x - p.x, y: r.y - p.y };
    const lu = Math.hypot(u.x, u.y), lw = Math.hypot(w.x, w.y);
    const b = { x: u.x / lu + w.x / lw, y: u.y / lu + w.y / lw }, lb = Math.hypot(b.x, b.y);
    const arc = Math.min(14, Math.max(5, 3 / Math.sin(rad(Math.min(angles[i], 120) / 2))));
    const out = arc + 0.8 + 2.5; // to the middle of a label about 5 mm wide
    return { x: p.x * k + (b.x / lb) * out, y: p.y * k + (b.y / lb) * out };
  });
}
/** Labels this close (mm, centre to centre) touch or read as one corner's: "40°" and "35°" printed into each other
 * (14 Dec 2026). A quadrilateral's four labels are packed tighter, so it is drawn nearer a rectangle instead. */
const LABEL_GAP_MM = { 3: 10, 4: 9.5 } as Record<number, number>;

/** The equal sides of an isosceles triangle: the two sides meeting at the apex (corner 2). */
const isoApex = 2;

/** Sketch sizes, cm: [tallest, widest] for a booklet card and a starter slot. */
const SIZE = { plain: [3.2, 7], starter: [2, 5.2] } as const;
/**
 * The size a sketch is drawn. A quadrilateral keeps the booklet size in a starter too: at 2 cm tall its four labels
 * crowd into the middle (half of them closer than 5 mm), so a quadrilateral does not fit a six-question starter slot.
 */
const sizeFor = (v: PolygonValues, starter: boolean) => (starter && v.angles.length === 3 ? SIZE.starter : SIZE.plain);
/** The construction spec of the sketch, the tallest side scaled to `tall` cm, centred with room for the labels. */
function sketch(v: PolygonValues, [tall, wide]: readonly [number, number]) {
  const ps = corners(v.angles)!;
  const xs = ps.map((p) => p.x), ys = ps.map((p) => p.y);
  const w0 = Math.max(...xs) - Math.min(...xs), h0 = Math.max(...ys) - Math.min(...ys);
  const k = Math.min(tall / h0, wide / w0);
  const margin = 0.2;
  const widthCm = Math.max(2, Math.ceil((w0 * k + 2 * margin) * 10) / 10), heightCm = Math.max(2, Math.ceil((h0 * k + 2 * margin) * 10) / 10);
  const ox = (widthCm - w0 * k) / 2 - Math.min(...xs) * k, oy = (heightCm - h0 * k) / 2 - Math.min(...ys) * k;
  const ids = ps.map((_, i) => `P${i + 1}`);
  const r3 = (n: number) => Math.round(n * 1000) / 1000;
  const points: Record<string, unknown>[] = ps.map((p, i) => ({ id: ids[i], x: r3(p.x * k + ox), y: r3(p.y * k + oy), label: "", mark: "none" }));
  const objects: Record<string, unknown>[] = ps.map((_, i) => ({ type: "segment", from: ids[i], to: ids[(i + 1) % ps.length] }));
  // Isosceles: one tick on each equal side, at its middle.
  if (v.level === 3) {
    let m = 0;
    for (const [i, j] of [[isoApex, 0], [1, isoApex]] as const) {
      const p = ps[i], q = ps[j];
      const mx = ((p.x + q.x) / 2) * k + ox, my = ((p.y + q.y) / 2) * k + oy;
      const len = Math.hypot(q.x - p.x, q.y - p.y), ux = (q.x - p.x) / len, uy = (q.y - p.y) / len;
      const a = `T${++m}`, b = `T${++m}`;
      points.push({ id: a, x: r3(mx - uy * 0.15), y: r3(my + ux * 0.15), label: "", mark: "none" }, { id: b, x: r3(mx + uy * 0.15), y: r3(my - ux * 0.15), label: "", mark: "none" });
      objects.push({ type: "segment", from: a, to: b });
    }
  }
  // An angle marked at every corner that is given or asked; the isosceles triangle leaves the other equal angle bare.
  ps.forEach((_, i) => {
    if (v.level === 3 && i !== v.x && !shownIso(v, i)) return;
    const label = i === v.x ? "x" : `${v.angles[i]}°`;
    objects.push({ type: "angle", at: ids[i], from: ids[(i + 1) % ps.length], to: ids[(i + ps.length - 1) % ps.length], label });
  });
  return { widthCm, heightCm, grid: "none" as const, border: false, notAccurate: true, points, objects };
}
/** Level 3: the one angle given. x at a base corner: the apex is given; x at the apex: one base angle is given (corner 0). */
const shownIso = (v: PolygonValues, i: number) => (v.x === isoApex ? i === 0 : i === isoApex);

export const polygonAngles: QuestionFamily<PolygonValues> = {
  id: "gm7.10-polygon-angles",
  version: 1,
  objective: "GM7.10",
  title: "Missing angles in triangles and quadrilaterals",
  starterForm: true,
  levels: [
    { level: 1, name: "Triangle", adds: "Two angles of a triangle given: the angles add to 180°." },
    { level: 2, name: "Quadrilateral", adds: "Three angles of a quadrilateral given: the angles add to 360°." },
    { level: 3, name: "Isosceles triangle", adds: "The equal sides are marked and one angle is given: the base angles are equal." },
  ],
  draw(r, level) {
    if (level === 1) {
      const a = r.int(35, 110), b = r.int(35, 110);
      return { level, angles: [a, b, 180 - a - b], x: r.int(0, 2) };
    }
    if (level === 2) {
      const a = r.int(66, 118), b = r.int(66, 118), c = r.int(66, 118);
      return { level, angles: [a, b, c, 360 - a - b - c], x: r.int(0, 3) };
    }
    const apex = r.int(15, 60) * 2;
    const base = (180 - apex) / 2;
    return { level, angles: [base, base, apex], x: r.chance(0.5) ? isoApex : 0 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const n = level === 2 ? 4 : 3;
    if (v.angles.length !== n) out.push(`Level ${level} has ${n} corners.`);
    if (sum(v.angles) !== (n === 3 ? 180 : 360)) out.push("The angles add to 180° or 360°.");
    if (v.angles.some((a) => !Number.isInteger(a))) out.push("Whole degrees.");
    const lo = level === 3 ? 30 : 35, hi = level === 2 ? 140 : 130;
    if (v.angles.some((a) => a < lo || a > hi)) out.push(`Every angle from ${lo}° to ${hi}°.`);
    if (level === 3 && (v.angles[0] !== v.angles[1] || v.angles[2] % 2)) out.push("Level 3: equal base angles, an even apex angle.");
    if (level === 3 && Math.abs(v.angles[2] - v.angles[0]) < 8) out.push("Level 3: not nearly equilateral.");
    if (v.angles.some((a) => a === 90)) out.push("No right angle (it would need its own mark).");
    if (level === 1 && new Set(v.angles).size < 3) out.push("Level 1: three different angles (two equal ones look isosceles).");
    if (v.x < 0 || v.x >= n) out.push("x is one of the corners.");
    if (level === 3 && v.x !== 0 && v.x !== isoApex) out.push("Level 3: x is the first base angle or the apex.");
    const ps = corners(v.angles);
    if (!ps) out.push("The quadrilateral can be drawn with sensible sides.");
    else if (ps.some((p, i) => Math.abs(measured(ps, i) - v.angles[i]) > 0.01)) out.push("The sketch has the angles it states.");
    else {
      // Checked at the smallest size the sketch is drawn: labels never touch.
      const at = labelCentres(v.angles, sizeFor(v, true));
      const shown = (i: number) => v.level !== 3 || i === v.x || shownIso(v, i);
      for (let i = 0; i < at.length; i++)
        for (let j = i + 1; j < at.length; j++)
          if (shown(i) && shown(j) && Math.hypot(at[i].x - at[j].x, at[i].y - at[j].y) < LABEL_GAP_MM[at.length]) out.push("Two angle labels would touch on the sketch.");
    }
    return out;
  },
  // Method 1: the angle sum less the angles given (level 3: the base angles are equal).
  answer(v) {
    const total = v.angles.length === 3 ? 180 : 360;
    if (v.level === 3) return String(v.x === isoApex ? total - 2 * v.angles[0] : (total - v.angles[isoApex]) / 2);
    return String(total - sum(v.angles.filter((_, i) => i !== v.x)));
  },
  // Method 2: the angle at x measured from the sketch's corners.
  check(v) {
    const ps = corners(v.angles);
    return ps ? String(Math.round(measured(ps, v.x))) : "none";
  },
  key: (v) => `${v.level}|${v.angles.join(",")}|${v.x}`,
  features(v): Features {
    return { corners: v.angles.length, xAt: v.level === 3 ? (v.x === isoApex ? "apex" : "base") : v.x, obtuse: v.angles.some((a) => a > 90) ? 1 : 0 };
  },
  card(v, template) {
    const starter = starterOf(template);
    const pic = diagram("construction", sketch(v, sizeFor(v, starter)));
    const ans = line(polygonAngles.answer(v), "°", "*x* =");
    // A starter: the question in the header strip, the sketch, the answer line.
    if (starter) return { title: "Work out angle *x*.", items: [pic, ans] } as Card;
    const help = helpOf(template);
    const total = v.angles.length === 3 ? 180 : 360;
    const helpItems: Item[] = help === "none" ? [] : help === "full"
      ? [text(v.level === 2 ? "Angles in a quadrilateral add up to 360°." : "Angles in a triangle add up to 180°."), ...(v.level === 3 ? [text("The marked sides are equal, so the angles at the base are equal.")] : [])]
      : [line(String(total), "°", "The angles add up to")];
    return card([text("Work out the size of angle *x*."), pic, ...helpItems, working(helpItems.length ? 8 : 10), ans]);
  },
  checkTemplate: checkA4Template,
};

export const GM7_ANGLES = [polygonAngles] as unknown as QuestionFamily<never>[];
