/**
 * June 2024 3H Q3: a solid prism whose cross-section is an isosceles triangle (two equal sloping sides s, base b) and
 * whose length is L. (a) A pupil drew the side elevation (looking square-on at a sloping face) as an L by s rectangle:
 * explain the mistake (the rectangle's height must be the triangle's vertical height, √(s² − (b/2)²), less than s).
 * (b) Draw the plan on a centimetre grid: an L by b rectangle with the ridge line across the middle.
 *
 * Difficulty kept: whole-centimetre lengths, all three different; an even base, so the ridge line of the plan lies on
 * a grid line; a vertical height that is not a whole number (so it cannot be counted off the picture and is clearly
 * not s); the wrong drawing and the plan both fit the exam's 12 by 8 centimetre grids with a square to spare.
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";
import { shapeLines, type ElevationDocument } from "../../../../../elevation-core/src/index";

type V = { name: string; pron: string; b: number; s: number; L: number };

const NB = "\u00a0";
const NAMES: [string, string][] = [
  ["Rana", "her"], ["Amira", "her"], ["Chloe", "her"], ["Priya", "her"], ["Grace", "her"],
  ["Omar", "his"], ["Jake", "his"], ["Tomasz", "his"], ["Kofi", "his"], ["Ethan", "his"],
];
/** (base, sloping side) pairs that keep the rules: even base 4 or 6, sides different, vertical height not whole. */
const PAIRS: [number, number][] = [[4, 3], [4, 5], [4, 6], [6, 4]];
const LENGTHS = [5, 6, 7, 8, 9, 10];

const h2 = (v: V) => v.s * v.s - (v.b / 2) ** 2;
/** √n as k√m (√7, 4√2). */
function surd(n: number): string {
  let k = 1;
  for (let f = 2; f * f <= n; f++) if (n % (f * f) === 0) k = f;
  const m = n / (k * k);
  return m === 1 ? String(k) : `${k === 1 ? "" : k}√${m}`;
}
const oneDp = (x: number) => (Math.round(x * 10) / 10).toFixed(1);

/** The model reason, in two lines (each fits one answer line). */
const reasonLines = (v: V, root: string, dec: string) => [
  `The rectangle's height should be the prism's vertical height, ${root}${NB}cm (about ${dec}${NB}cm),`,
  `not the ${v.s}${NB}cm sloping side.`,
];
const reason = (v: V, root: string, dec: string) => reasonLines(v, root, dec).join(" ");
const planText = (len: number, wide: number, at: number) =>
  `A rectangle ${len}${NB}cm by ${wide}${NB}cm with a line across it parallel to the ${len}${NB}cm sides, ${at}${NB}cm from each`;

/** The triangular prism for the elevations tool: section (back, up) at the left end, carried L squares to the right. */
const halfUp = (v: V) => Math.max(0.5, Math.round(Math.sqrt(h2(v)) * 2) / 2);
const prismDoc = (v: V): ElevationDocument =>
  ({
    shapes: [{ type: "prism", at: { x: 0, y: 0, z: 0 }, section: [[0, 0], [v.b, 0], [v.b / 2, halfUp(v)]], axis: "x", length: v.L }],
    panels: [],
    unitCm: 1,
    arrows: false,
    isoDots: false,
    maxWidthCm: 26,
  }) as unknown as ElevationDocument;

/** The plan read off the elevations tool's own drawing: the outer rectangle and the lines across it. */
function planFromTool(v: V): string {
  const l = shapeLines(prismDoc(v), "plan");
  const r = (x: number) => Math.round(x * 1000) / 1000;
  const W = r(l.max.x - l.min.x), H = r(l.max.y - l.min.y);
  const inner = new Set<number>();
  for (const st of l.strokes.filter((s) => !s.hidden))
    for (let i = 1; i < st.pts.length; i++) {
      const y1 = r(st.pts[i - 1].y - l.min.y), y2 = r(st.pts[i].y - l.min.y);
      if (y1 === y2 && y1 > 0 && y1 < H) inner.add(y1);
    }
  if (inner.size !== 1) return `a plan with ${inner.size} lines across`;
  const at = [...inner][0];
  // The tool's own axes: across (x) is the prism's length L, up (y) its width b; never reorder by size.
  return planText(W, H, at);
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q3",
  version: 2,
  title: "Side elevation mistake and plan of a triangular prism",
  // Four (base, side) pairs and six lengths keep every rule: 20 variants besides the exam's own.
  minVariants: 20,
  draw(r) {
    const [b, s] = r.pick(PAIRS);
    const [name, pron] = r.pick(NAMES);
    return { name, pron, b, s, L: r.pick(LENGTHS) };
  },
  problems(v) {
    const out: string[] = [];
    if (!NAMES.some(([n, p]) => n === v.name && p === v.pron)) out.push("The name is not one of the list.");
    if (![4, 6].includes(v.b)) out.push("The base is 4 or 6 cm (even, so the ridge line is on a grid line, and the plan fits the grid).");
    if (!Number.isInteger(v.s) || v.s * 2 <= v.b + 1 || v.s > 6) out.push("The sloping side is whole, at least 1 cm more than half the base, and at most 6 cm (the wrong drawing fits the grid).");
    if (!LENGTHS.includes(v.L)) out.push("The length is 5 to 10 cm (fits the 12-square grid with room to spare).");
    if (new Set([v.b, v.s, v.L]).size !== 3) out.push("The base, sloping side and length are all different.");
    if (Number.isInteger(Math.sqrt(h2(v)))) out.push("The vertical height is not a whole number of centimetres.");
    return out;
  },
  answers: (v) => {
    const h = Math.sqrt(h2(v));
    return { "3a": reason(v, surd(h2(v)), oneDp(h)), "3b": planText(v.L, v.b, v.b / 2) };
  },
  // Second ways: (a) the height from the triangle's area by Heron's formula, h = 2 × area ÷ base; (b) the plan read
  // off the elevations tool's own drawing of the prism.
  checks: (v) => {
    const p = (2 * v.s + v.b) / 2;
    const area = Math.sqrt(p * (p - v.s) * (p - v.s) * (p - v.b));
    const h = (2 * area) / v.b;
    return { "3a": reason(v, surd(Math.round(h * h)), oneDp(h)), "3b": planFromTool(v) };
  },
  key: (v) => `${v.b}|${v.s}|${v.L}`,
  features: (v): Features => ({
    base: v.b % 2 === 0 ? "even" : "odd",
    height: Number.isInteger(Math.sqrt(h2(v))) ? "whole" : "not whole",
    lengths: new Set([v.b, v.s, v.L]).size === 3 ? "all different" : "repeat",
  }),
  slots(v) {
    const h = Math.sqrt(h2(v));
    // The 3D sketch (solids tool, mm): 6.2 mm a centimetre across, the height drawn 1.5 times as tall (as the
    // exam's sketch exaggerates it) but never over 46 mm, the length back at 24° and scale 0.8.
    const k = 6.2, rd = (x: number) => Math.round(x * 10) / 10;
    const B = rd(v.b * k), H = rd(Math.min(1.5 * h * k, 46)), D = rd(v.L * k);
    const ang = (24 * Math.PI) / 180, dx = D * 0.8 * Math.cos(ang), dy = D * 0.8 * Math.sin(ang);
    // The arrow points at the sloping face from below right: tip beside the middle of the near bottom edge.
    const tipX = rd(B + dx / 2 + 19), tipY = rd(dy / 2 - 2.5);
    const ux = 0.958, uy = -0.287; // from tip towards tail
    const head = (deg: number) => {
      const a = (deg * Math.PI) / 180;
      return [rd(tipX + 3 * (ux * Math.cos(a) - uy * Math.sin(a))), rd(tipY + 3 * (ux * Math.sin(a) + uy * Math.cos(a)))];
    };
    const [h1x, h1y] = head(25), [h2x, h2y] = head(-25);
    return {
      name: v.name,
      pron: v.pron,
      b: v.b,
      s: v.s,
      L: v.L,
      half: v.b / 2,
      hUp: halfUp(v),
      B, H, D,
      Bh: rd(B / 2),
      tipX, tipY,
      tailX: rd(tipX + 20 * ux), tailY: rd(tipY + 20 * uy),
      h1x, h1y, h2x, h2y,
      h2: h2(v),
      root: surd(h2(v)),
      hDec: oneDp(h),
      a1: reasonLines(v, surd(h2(v)), oneDp(h))[0],
      a2: reasonLines(v, surd(h2(v)), oneDp(h))[1],
      bAns: planText(v.L, v.b, v.b / 2),
    };
  },
};
export default maker;
