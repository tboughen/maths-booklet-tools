/**
 * NP4.01 "Understand the concept of a fraction - multiple visual representations - shading shapes, bar models, placing
 * on a number line" (Year 7, engine-first NP4, 19 Dec 2026). Card form and number text: ./np4-helpers.ts.
 *
 * np4.01-fraction-shaded  What fraction of the shape is shaded? A circle, polygon or bar cut into equal parts, then a
 *                         grid shaded anywhere, then a grid whose fraction is asked in its simplest form (June 2023 1F
 *                         Q2 decagon, Nov 2023 3F Q4 grid, Nov 2020 3F Q7 simplest form).
 * np4.01-shade-fraction   Shade a fraction of a shape: the shape has as many parts as the denominator, then a grid
 *                         with a multiple of it (Mock Set 6 2F Q3 "Shade {1/5} of this shape", Mock Set 8 2F Q3).
 * np4.01-number-line      A fraction on a 0 to 1 number line: read the arrow, then a line with more parts, then mark
 *                         a fraction with a dot.
 *
 * Every picture is the Fraction shapes tool's or the Number line tool's. The check reads the picture the card really
 * draws (the tool's built envelope: shaded parts and part count; the line's tick under the arrow), never the values.
 * Up to NP4.01 nothing is simplified unless the question asks for its simplest form (level 3 of the first family:
 * cancelling is NP4.03, the same unit, taught after); levels 1 and 2 shade a fraction already in its simplest form, so
 * the answer a pupil writes is the only one.
 */
import type { Features, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import type { Card } from "../schema";
import { create as createShapes } from "../../../fraction-core/src/interchange";
import { partCount } from "../../../fraction-core/src/index";
import { create as createLine, position, ticks, valueOf } from "../../../number-line-core/src/index";
import {
  ask, byHelp, card, checkA4Template, frame, fractionLine, ft, gcd, helpOf, line, shapes, starterOf, text, type Item, type ShapeItem,
} from "./np4-helpers";

type DiagramItem = { type: "diagram"; diagram: { tool: string; spec: unknown } };
const diagramOf = (c: Card, tool: string) => {
  const d = c.items.find((i) => i.type === "diagram" && (i as unknown as DiagramItem).diagram.tool === tool) as unknown as DiagramItem | undefined;
  if (!d) throw new Error(`The card has no ${tool} diagram.`);
  return d.diagram.spec;
};
/** The second way: the shaded (or answer-shaded) parts and the part count of the shape the card really draws. */
function countDrawn(c: Card, which: "shaded" | "answer"): [number, number] {
  const e = createShapes({ spec: diagramOf(c, "fraction-shapes") });
  const item = e.document.items[0];
  return [item[which].length, partCount(item)];
}
/** The smallest-denominator fraction equal to top/bottom, found by trying each denominator in turn (no HCF). */
function bySearch(top: number, bottom: number): string {
  for (let d = 1; d <= bottom; d++) if ((top * d) % bottom === 0) return ft((top * d) / bottom, d);
  return ft(top, bottom);
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Shapes                                                                                                       */

/** A shape cut into n equal parts: circle, regular polygon (cut from its centre) or a bar (one row). */
type Shape = { kind: "circle" | "polygon" | "bar" | "grid"; rows: number; cols: number };
const partsOf = (s: Shape) => s.rows * s.cols;
const SHAPE_NAME: Record<Shape["kind"], string> = { circle: "shape", polygon: "shape", bar: "bar", grid: "grid" };
/** Bars print 10 mm cells (up to 8 cells: 80 mm); grids 8 mm squares (up to 8 across: 64 mm). */
function shapeItem(s: Shape, shaded: number[], answer: number[], small = false): ShapeItem {
  if (s.kind === "circle") return { type: "circle", parts: s.cols, sizeMm: small ? 24 : 30, shaded, answer };
  if (s.kind === "polygon") return { type: "polygon", sides: s.cols, sizeMm: small ? 26 : 32, shaded, answer };
  if (s.kind === "bar") return { type: "rectangle", columns: s.cols, rows: 1, cellMm: small ? { w: 7, h: 7 } : { w: s.cols > 6 ? 9 : 11, h: 10 }, shaded, answer };
  return { type: "rectangle", columns: s.cols, rows: s.rows, cellMm: small ? { w: 6, h: 6 } : { w: 8, h: 8 }, shaded, answer };
}
function roundShape(r: Random): Shape {
  const kind = r.pick(["circle", "polygon", "bar"] as const);
  const n = kind === "polygon" ? r.int(3, 10) : kind === "circle" ? r.pick([2, 3, 4, 5, 6, 8, 10, 12]) : r.int(2, 8);
  return { kind, rows: 1, cols: n };
}
/** `k` parts next to each other, from a random start (round shapes wrap round). */
function adjacent(r: Random, n: number, k: number, wrap: boolean): number[] {
  const start = wrap ? r.int(0, n - 1) : r.int(0, n - k);
  return Array.from({ length: k }, (_, i) => (start + i) % n);
}
/** `k` cells of a grid, anywhere. */
const scattered = (r: Random, n: number, k: number) => r.shuffle(Array.from({ length: n }, (_, i) => i)).slice(0, k);

/* ------------------------------------------------------------------------------------------------------------ */
/* np4.01-fraction-shaded                                                                                       */

export type ShadedV = { level: number; shape: Shape; shaded: number[] };

export const fractionShaded: QuestionFamily<ShadedV> = {
  id: "np4.01-fraction-shaded",
  version: 1,
  objective: "NP4.01",
  title: "What fraction is shaded?",
  starterForm: true,
  levels: [
    { level: 1, name: "Count the equal parts", adds: "A circle, a regular polygon or a bar cut into 2 to 12 equal parts, the shaded parts next to each other." },
    { level: 2, name: "A grid shaded anywhere", adds: "A grid of 6 to 30 squares with the shaded squares spread out: count both." },
    { level: 3, name: "In its simplest form", adds: "A grid whose shaded fraction cancels: give it in its simplest form (NP4.03)." },
  ],
  draw(r, level) {
    if (level === 1) {
      const shape = roundShape(r);
      const n = partsOf(shape);
      return { level, shape, shaded: adjacent(r, n, r.int(1, n - 1), shape.kind !== "bar") };
    }
    const rows = r.int(2, 5), cols = r.int(3, 6);
    const n = rows * cols, k = r.int(1, n - 1);
    // A half comes up from every even grid: keep it to its fair share.
    if (2 * k === n && r.chance(0.7)) return null;
    return { level, shape: { kind: "grid", rows, cols }, shaded: scattered(r, n, k) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const n = partsOf(v.shape), k = v.shaded.length;
    if (k < 1 || k >= n) out.push("Some parts shaded and some not.");
    if (new Set(v.shaded).size !== k || v.shaded.some((p) => p < 0 || p >= n)) out.push("Each shaded part is a part of the shape.");
    if (level < 3 && gcd(k, n) !== 1) out.push("The shaded fraction is already in its simplest form (simplifying is NP4.03).");
    if (level === 3 && gcd(k, n) === 1) out.push("The shaded fraction cancels.");
    if (level >= 2 && (n < 6 || n > 30)) out.push("A grid of 6 to 30 squares.");
    if (level >= 2 && v.shape.rows > v.shape.cols) out.push("Grids are wider than they are tall (fits a column).");
    return out;
  },
  answer: (v) => (v.level === 3 ? ft(v.shaded.length / gcd(v.shaded.length, partsOf(v.shape)), partsOf(v.shape) / gcd(v.shaded.length, partsOf(v.shape))) : ft(v.shaded.length, partsOf(v.shape))),
  check(v) {
    const [k, n] = countDrawn(fractionShaded.card(v), "shaded");
    return v.level === 3 ? bySearch(k, n) : ft(k, n);
  },
  key: (v) => `${v.level}|${v.shape.kind}|${v.shape.rows}x${v.shape.cols}|${[...v.shaded].sort((a, b) => a - b).join(",")}`,
  features: (v): Features => ({ shape: v.shape.kind, parts: partsOf(v.shape) <= 6 ? "up to 6" : partsOf(v.shape) <= 12 ? "7 to 12" : "13 or more" }),
  card(v, template) {
    const help = helpOf(template);
    const n = partsOf(v.shape), k = v.shaded.length;
    const name = SHAPE_NAME[v.shape.kind];
    const words = v.level === 1 ? `What fraction of this ${name} is shaded?` : "What fraction of the grid is shaded?";
    // Edexcel asks a shape's question above it (June 2023 1F Q2) and a grid's below "Here is a grid of squares."
    // (Nov 2023 3F Q4).
    // A silent starter's slot draws the shape smaller: pupils count its parts, never measure (Tim, 13 Dec 2026).
    const small = starterOf(template);
    const picture = shapes([shapeItem(v.shape, v.shaded, [], small)]);
    const items: Item[] = [
      ...(v.level >= 2 ? [...(starterOf(template) ? [] : [text("Here is a grid of squares.")]), picture, ...ask(template, words)] : [...ask(template, words), picture]),
      ...(v.level === 3 && !small ? [text("Give your answer in its simplest form.")] : []),
      ...byHelp(
        help,
        [frame("Shaded:", [{ answer: String(k) }, { before: "out of", answer: String(n) }]), ...(v.level === 3 ? [text("Divide the top and the bottom by the same number.")] : [])],
        [text(v.level === 3 ? "Count the shaded parts and all the parts, then simplify." : "Count the shaded parts and all the equal parts.")],
      ),
      small && v.level === 3 ? line(this.answer(v), "Simplest form:") : line(this.answer(v)),
    ];
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np4.01-shade-fraction                                                                                        */

/** Shade p/q of a shape of n parts (n a multiple of q). */
export type ShadeV = { level: number; shape: Shape; p: number; q: number };
const toShade = (v: ShadeV) => (partsOf(v.shape) / v.q) * v.p;
const unitWord = (v: ShadeV) => (v.shape.kind === "grid" ? "squares" : "parts");
/** "3 of the 8 parts": what the answers copy shades. */
const shadeAnswer = (v: ShadeV, k: number) => `${k} of the ${partsOf(v.shape)} ${unitWord(v)}`;

export const shadeFraction: QuestionFamily<ShadeV> = {
  id: "np4.01-shade-fraction",
  version: 1,
  objective: "NP4.01",
  title: "Shade a fraction of a shape",
  levels: [
    { level: 1, name: "As many parts as the bottom", adds: "The shape has as many equal parts as the denominator: shade the top number of them." },
    { level: 2, name: "A unit fraction of a grid", adds: "Shade {1/5} of a grid of 20 squares: the grid holds several of each fifth." },
    { level: 3, name: "Any fraction of a grid", adds: "Shade {3/4} of a grid of 12 squares: find one quarter, then three of them." },
  ],
  draw(r, level) {
    if (level === 1) {
      const shape = roundShape(r);
      const q = partsOf(shape);
      return { level, shape, p: r.int(1, q - 1), q };
    }
    const q = r.int(2, 6);
    const per = r.int(2, 6);
    const n = q * per;
    const options: [number, number][] = [];
    for (let rows = 2; rows <= 5; rows++) if (n % rows === 0 && n / rows >= rows && n / rows <= 8) options.push([rows, n / rows]);
    if (!options.length) return null;
    const [rows, cols] = r.pick(options);
    return { level, shape: { kind: "grid", rows, cols }, p: level === 2 ? 1 : r.int(2, q - 1), q };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const n = partsOf(v.shape);
    if (n % v.q !== 0) out.push("The shape holds a whole number of each part.");
    if (v.p < 1 || v.p >= v.q || gcd(v.p, v.q) !== 1) out.push("A proper fraction in its simplest form.");
    if (level === 1 && n !== v.q) out.push("Level 1 shapes have as many parts as the denominator.");
    if (level === 2 && v.p !== 1) out.push("A unit fraction at level 2.");
    if (level === 3 && v.p === 1) out.push("Not a unit fraction at level 3.");
    if (level >= 2 && (n === v.q || n > 30)) out.push("A grid of more parts than the denominator, at most 30.");
    return out;
  },
  answer: (v) => shadeAnswer(v, toShade(v)),
  // Second way: the hidden shading the card's picture draws on the answers copy, counted.
  check(v) {
    const [k] = countDrawn(shadeFraction.card(v), "answer");
    return shadeAnswer(v, k);
  },
  key: (v) => `${v.level}|${v.shape.kind}|${v.shape.rows}x${v.shape.cols}|${v.p}/${v.q}`,
  features: (v): Features => ({ shape: v.shape.kind, bottom: v.q }),
  card(v, template) {
    const help = helpOf(template);
    const n = partsOf(v.shape), k = toShade(v);
    // The answers copy shades whole rows first: easy to count.
    const answer = Array.from({ length: k }, (_, i) => i);
    const what = v.shape.kind === "grid" ? "this grid" : v.shape.kind === "bar" ? "this bar" : "this shape";
    const items: Item[] = [
      text(`Shade ${ft(v.p, v.q)} of ${what}.`),
      shapes([shapeItem(v.shape, [], answer)]),
      ...byHelp(
        help,
        v.level === 1
          ? [frame("Equal parts:", [{ answer: String(n) }, { before: "Shade", answer: String(k) }])]
          : [frame(`${v.shape.kind === "grid" ? "Squares" : "Parts"}:`, [{ answer: String(n) }, { before: `${ft(1, v.q)} is`, answer: String(n / v.q) }]), ...(v.level === 3 ? [line(String(k), "Shade", unitWord(v))] : [])],
        [text(v.level === 1 ? "Count the equal parts first." : `Split the ${n} ${unitWord(v)} into ${v.q} equal groups.`)],
      ),
    ];
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np4.01-number-line                                                                                           */

/** The fraction k/d on a 0 to 1 line in steps of 1/d. */
export type LineV = { level: number; d: number; k: number };
/** The check: the tick under the arrow (or dot) on the line the card draws, read by its position, in steps of 1/d. */
function readLine(c: Card, d: number): number {
  const doc = createLine(diagramOf(c, "number-line")).document;
  const at = doc.markers?.[0]?.value ?? (doc.solution?.kind === "points" ? doc.solution.points[0].value : undefined);
  if (at === undefined) return NaN;
  const x = position(doc, at);
  const tick = ticks(doc).find((t) => Math.abs(position(doc, t) - x) < 0.01);
  return tick === undefined ? NaN : Math.round(valueOf(tick) * d);
}

export const fractionNumberLine: QuestionFamily<LineV> = {
  id: "np4.01-number-line",
  version: 1,
  objective: "NP4.01",
  title: "Fractions on a number line",
  starterForm: true,
  levels: [
    { level: 1, name: "Read the arrow", adds: "A 0 to 1 line cut into 2 to 8 equal parts: count the parts to the arrow." },
    { level: 2, name: "More parts", adds: "A 0 to 1 line cut into 9 to 12 equal parts: count carefully, the bottom is the number of parts." },
    { level: 3, name: "Mark a fraction", adds: "Mark a fraction on a 0 to 1 line cut into 3 to 10 equal parts with a dot." },
  ],
  draw(r, level) {
    // Each fraction as likely as any other (not each bottom), so {1/2} is not one answer in seven.
    const [lo, hi] = level === 1 ? [2, 8] : level === 2 ? [9, 12] : [3, 10];
    const all: [number, number][] = [];
    for (let d = lo; d <= hi; d++) for (let k = 1; k < d; k++) if (gcd(k, d) === 1) all.push([k, d]);
    const [k, d] = r.pick(all);
    return { level, d, k };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.k < 1 || v.k >= v.d) out.push("A fraction between 0 and 1.");
    if (gcd(v.k, v.d) !== 1) out.push("The fraction is in its simplest form, so the line's parts give the only answer.");
    return out;
  },
  answer: (v) => ft(v.k, v.d),
  check: (v) => ft(readLine(fractionNumberLine.card(v), v.d), v.d),
  key: (v) => `${v.level}|${v.k}/${v.d}`,
  features: (v): Features => ({ bottom: v.d, half: 2 * v.k < v.d ? "below a half" : "above a half" }),
  card(v, template) {
    const help = helpOf(template);
    const full = [frame("Parts:", [{ answer: String(v.d) }, { before: "each is", answer: ft(1, v.d) }])];
    const frameHelp = [text("Count the equal parts from 0 to 1.")];
    // A silent starter's slot: the line 6 cm long (at most 12 parts: still 5 mm a part; pupils count the parts, and a
    // dot is marked on a tick, never measured), and the question beside its answer line.
    const starter = starterOf(template);
    const widthCm = starter ? 6 : 8.5;
    if (v.level === 3) {
      return card([text(`Mark ${ft(v.k, v.d)} on the number line with a dot.`), ...byHelp(help, full, frameHelp), fractionLine(v.d, { mark: v.k, widthCm })]);
    }
    if (starter) return card([fractionLine(v.d, { arrow: v.k, widthCm }), line(this.answer(v), "At the arrow:")]);
    return card([...ask(template, "What fraction is the arrow pointing to?"), ...byHelp(help, full, frameHelp), fractionLine(v.d, { arrow: v.k, widthCm }), line(this.answer(v))]);
  },
  checkTemplate: checkA4Template,
};

export const NP4_PICTURES = [fractionShaded, shadeFraction, fractionNumberLine] as unknown as QuestionFamily<never>[];
