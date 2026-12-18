/**
 * GM13 Mathematical movement (Year 10 Foundation, engine-first lesson booklets GM13.01 to GM13.04, 17 Dec 2026).
 *
 * - gm13.01-transformations (GM13.01, review of GM5): draw and describe all four transformations on a coordinate grid.
 * - gm13.02-enlarge-fraction (GM13.02): enlarge a shape by a fractional scale factor from a centre.
 * - gm13.03-scale-factor (GM13.03): the (fractional) scale factor of an enlargement.
 * - gm13.04-find-centre (GM13.04): the centre of an enlargement with a fractional scale factor.
 *
 * Later objectives stay out: no sequences of transformations (GM13.05), no negative scale factors (GM13.08/.09).
 *
 * Every picture is the Graph tool's own spec (graph-core): Edexcel axes with 1 cm squares, every line numbered, the
 * origin O; shapes are polygons with every corner on a grid crossing, and a shape pupils draw is the tool's `image`
 * object (the exact transformation) marked `answerOnly`, so the pupil copy shows only shape A and the answers copy
 * draws the image in the answer colour with its working (the mirror line, the centre, the enlargement rays, the
 * translation arrow). Every image lies wholly on the grid. A shape to describe is chosen so that only one
 * transformation of the four kinds (any mirror line of slope 0, 1 or −1 or vertical, any rotation of 90° or 180°, any
 * translation, any positive enlargement) maps it onto its image, so "Describe fully" has one answer.
 *
 * Column vectors print as exam papers print them: "[3;−2]" is the booklet renderer's column vector (text.ts).
 * The cards are big drawings, one across the page (`columns: 1`); there is no starter form (a 12 cm grid fits no slot).
 *
 * 18 Dec 2026 (GM13 lesson reviews; still v1, never live): no shape corner, image corner or marked centre lies on the grid's outer lines
 * (booklet rule P9: an outer line that is an axis is fine, so a centre at O stays). Template options (no new version
 * needed for them: the default card is unchanged):
 * - `size: "compact"`: a smaller grid (7 squares across, 1 cm squares as always) with the question below it, so the
 *   card fits half the page width and four fit on a side, two to a row (B12). The values fit that grid; each family
 *   offers it at the levels whose shapes fit (`forms`), and refuses it at the others with the reason.
 * - gm13.02 `help`: "full" (dashed rays from the centre to each corner of A), "frame" (the first corner's move from the
 *   centre written, and the image's move left blank), "none". Without `help`, level 1 draws the rays and the others
 *   draw nothing, as v1 did.
 */
import type { Card } from "../schema";
import { answerText, div, equals, frac, mul, add, sub, type Fraction } from "../engine/fraction";
import type { CardForm, Features, QuestionFamily } from "../engine/family";
import { enlargementRays, transformVertices, type Transformation } from "../../../graph-core/src/transform";
import { card, diagram, text } from "./gm8-helpers";

type Item = Card["items"][number];
export type Pt = { x: number; y: number };

/** A transformation as the questions state it. Mirror lines: x = at, y = at, y = x + at, y = −x + at. */
export type Move =
  | { kind: "reflect"; line: "x" | "y" | "y=x" | "y=-x"; at: number }
  | { kind: "rotate"; centre: Pt; angle: 90 | 180; dir: "clockwise" | "anticlockwise" }
  | { kind: "translate"; v: Pt }
  | { kind: "enlarge"; centre: Pt; k: Fraction };

/** A grid: the lowest and highest x and y. */
export type Grid = { x0: number; x1: number; y0: number; y1: number };
/** GM13.01's grid: all four quadrants, 10 squares across and 8 up (two cards fit a page). */
export const FOUR_QUADRANTS: Grid = { x0: -5, x1: 5, y0: -4, y1: 4 };
/** GM13.02 to GM13.04's grid: the first quadrant, 12 squares across and 8 up (two cards fit a page). */
export const FIRST_QUADRANT: Grid = { x0: 0, x1: 12, y0: 0, y1: 8 };
/**
 * Compact grids (`size: "compact"`): 7 squares across is the most a half-width booklet card holds (each square 1 cm, the
 * axis numbers beside), and the height keeps the card within a quarter of a page with its question below.
 */
export const COMPACT_FOUR_QUADRANTS: Grid = { x0: -3, x1: 4, y0: -3, y1: 4 };
/** GM13.02's and GM13.03's compact grid: 7 across, 6 up. */
export const COMPACT_QUADRANT: Grid = { x0: 0, x1: 7, y0: 0, y1: 6 };
/** GM13.04's compact grid, and GM13.02's with its frame: 7 across, 5 up (the answer lines take the rest). */
export const COMPACT_LOW: Grid = { x0: 0, x1: 7, y0: 0, y1: 5 };

// ---------------------------------------------------------------------------------------------------------------
// Template options

export type Size = "full" | "compact";
/** The template's `size`, checked: "full" (the default) or "compact". */
export function sizeOf(template?: Card): Size {
  const size = (template as { size?: unknown } | undefined)?.size ?? "full";
  if (size !== "full" && size !== "compact") throw new Error(`size is "full" or "compact", not ${JSON.stringify(size)}.`);
  return size;
}
export type EnlargeHelp = "full" | "frame" | "none";
/** gm13.02's `help`, checked: undefined when the template gives none (the level decides, as in v1). */
export function enlargeHelpOf(template?: Card): EnlargeHelp | undefined {
  const help = (template as { help?: unknown } | undefined)?.help;
  if (help === undefined) return undefined;
  if (help !== "full" && help !== "frame" && help !== "none") throw new Error(`help is "full", "frame" or "none", not ${JSON.stringify(help)}.`);
  return help;
}
/** The compact form's template, as the sign-off samples it. */
const COMPACT_TEMPLATE = { title: "", items: [], size: "compact" } as unknown as Card;
const compactForm = (levels: number[]): CardForm[] => [{ name: "compact", template: COMPACT_TEMPLATE, columns: 2, levels }];
/** Refuses the compact form at a level it cannot hold, with the reason. */
function compactLevel(id: string, levels: readonly number[], level: number, why: string) {
  if (!levels.includes(level)) throw new Error(`${id} has no compact card at level ${level} (compact levels: ${levels.join(", ")}): ${why}`);
}

/**
 * P9: no corner or marked point on the grid's outer lines, unless that line is an axis (the first quadrant's x = 0
 * and y = 0). Points past the outer lines are refused by the on-grid rules.
 */
export const onOuterLine = (p: Pt, g: Grid) => (p.x === g.x1 && g.x1 !== 0) || (p.x === g.x0 && g.x0 !== 0) || (p.y === g.y1 && g.y1 !== 0) || (p.y === g.y0 && g.y0 !== 0);

// ---------------------------------------------------------------------------------------------------------------
// Shapes

/**
 * Shapes with no line or turn symmetry (so a reflection, rotation and enlargement of one never look alike), each from
 * (0, 0). GM13.01 uses these: a describe question must have one answer.
 */
export const ASYMMETRIC: Record<string, Pt[]> = {
  "right triangle": [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 0, y: 2 }],
  "small triangle": [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 1 }],
  "scalene triangle": [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 2 }],
  trapezium: [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }],
  "L-shape": [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 3 }, { x: 0, y: 3 }],
  "flag shape": [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 3, y: 1 }, { x: 3, y: 2 }, { x: 0, y: 2 }],
};
/** Small shapes for enlargements: the unit an enlargement's object and image are both made from. */
export const SMALL: Record<string, Pt[]> = {
  "right triangle": [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 1 }],
  "isosceles triangle": [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 2 }],
  rectangle: [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 0, y: 1 }],
  trapezium: [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 2, y: 1 }, { x: 0, y: 1 }],
  "L-shape": [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 2 }, { x: 0, y: 2 }],
  "right trapezium": [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 0, y: 2 }],
  square: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }],
  "small triangle": [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }],
};

/** The small shapes whose enlargement still fits in a quadrant beside the shape (GM13.01's described enlargements). */
const QUADRANT_SIZED = ["right triangle", "rectangle", "square", "small triangle"];

/** One of the 8 ways a shape can lie (turned 0 to 3 quarter turns, flipped or not), moved back to start at (0, 0). */
export function orient(shape: Pt[], way: number): Pt[] {
  let pts = shape.map((p) => ({ ...p }));
  if (way >= 4) pts = pts.map((p) => ({ x: -p.x, y: p.y }));
  for (let i = 0; i < way % 4; i++) pts = pts.map((p) => ({ x: -p.y, y: p.x }));
  const mx = Math.min(...pts.map((p) => p.x)), my = Math.min(...pts.map((p) => p.y));
  return pts.map((p) => ({ x: p.x - mx + 0, y: p.y - my + 0 }));
}
const shift = (pts: Pt[], d: Pt) => pts.map((p) => ({ x: p.x + d.x, y: p.y + d.y }));
const scale = (pts: Pt[], s: number) => pts.map((p) => ({ x: p.x * s, y: p.y * s }));

export type Box = { x0: number; x1: number; y0: number; y1: number };
export const box = (pts: Pt[]): Box => ({
  x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)),
  y0: Math.min(...pts.map((p) => p.y)), y1: Math.max(...pts.map((p) => p.y)),
});
/** True when two boxes share some area (touching edges or corners is not overlapping). */
export const overlap = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const onGrid = (pts: Pt[], g: Grid) => pts.every((p) => Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= g.x0 && p.x <= g.x1 && p.y >= g.y0 && p.y <= g.y1);
const key = (p: Pt) => `${p.x},${p.y}`;
const sameSet = (a: Pt[], b: Pt[]) => a.length === b.length && a.map(key).sort().join(" ") === b.map(key).sort().join(" ");

// ---------------------------------------------------------------------------------------------------------------
// Printing

/** A number as exam papers print it: −3, never -3. */
export const signed = (v: number) => (v < 0 ? `−${-v}` : String(v));
export const point = (p: Pt) => `(${signed(p.x)}, ${signed(p.y)})`;
const fracText = (k: Fraction) => (k.d === 1 ? String(k.n) : `{${k.n}/${k.d}}`);
const lineText = (m: Extract<Move, { kind: "reflect" }>) =>
  m.line === "x" ? `x = ${signed(m.at)}` : m.line === "y" ? `y = ${signed(m.at)}` : `y = ${m.line === "y=x" ? "" : "−"}x${m.at ? (m.at > 0 ? ` + ${m.at}` : ` − ${-m.at}`) : ""}`;
/** The mirror's name in a question: the axes by name, as exam papers say them. */
const mirrorWords = (m: Extract<Move, { kind: "reflect" }>) =>
  m.line === "x" && m.at === 0 ? "the y-axis" : m.line === "y" && m.at === 0 ? "the x-axis" : `the line ${lineText(m)}`;

/** "Describe fully" in the words a mark scheme gives: the kind and every detail it needs. */
export function describe(m: Move): string {
  if (m.kind === "reflect") return `Reflection in ${mirrorWords(m)}`;
  if (m.kind === "rotate") return `Rotation, ${m.angle}°${m.angle === 180 ? "" : ` ${m.dir}`}, centre ${point(m.centre)}`;
  if (m.kind === "translate") return `Translation by [${signed(m.v.x)};${signed(m.v.y)}]`;
  return `Enlargement, scale factor ${fracText(m.k)}, centre ${point(m.centre)}`;
}

/** A point in a sentence never breaks across lines; the word before it is kept with it ("the point (0, 0)."). */
const pointInText = (p: Pt) => point(p).replace(" ", NB);
const NB = "\u00a0";

/** The question's instruction for drawing the image. */
export function instruction(m: Move): string {
  if (m.kind === "reflect") return `On the grid, reflect shape A in ${mirrorWords(m)}.`;
  if (m.kind === "rotate") return `On the grid, rotate shape A ${m.angle}°${m.angle === 180 ? "" : ` ${m.dir}`} about the point${NB}${pointInText(m.centre)}.`;
  if (m.kind === "translate") return `On the grid, translate shape A by the vector [${signed(m.v.x)};${signed(m.v.y)}].`;
  return `On the grid, enlarge shape A by scale factor ${fracText(m.k)}, centre${NB}${pointInText(m.centre)}.`;
}

// ---------------------------------------------------------------------------------------------------------------
// The two ways of moving a shape

/** The Graph tool's transformation for a move (what its `image` object draws). */
export function toolMove(m: Move): Transformation {
  if (m.kind === "translate") return { kind: "translate", vector: m.v };
  if (m.kind === "rotate") return { kind: "rotate", centre: m.centre, angle: m.angle, direction: m.dir };
  if (m.kind === "enlarge") return { kind: "enlarge", centre: m.centre, scaleFactor: m.k.n / m.k.d };
  if (m.line === "x") return { kind: "reflect", mirror: { kind: "vertical", x: m.at } };
  return { kind: "reflect", mirror: { kind: "slope", slope: m.line === "y" ? 0 : m.line === "y=x" ? 1 : -1, intercept: m.at } };
}
/** The spec form of a move, as the Graph tool's `image` object takes it (a fractional scale factor as "1/2"). */
function specMove(m: Move): Record<string, unknown> {
  const t = toolMove(m) as Record<string, unknown>;
  return m.kind === "enlarge" ? { ...t, scaleFactor: m.k.d === 1 ? m.k.n : `${m.k.n}/${m.k.d}` } : t;
}
/** First way: the Graph tool's own transformation (graph-core), the one that draws the answer. */
export const imageByTool = (a: Pt[], m: Move): Pt[] => transformVertices(a, toolMove(m)).map((p) => ({ x: p.x + 0, y: p.y + 0 }));

/** Second way: the moves worked by hand, point by point, in exact fractions. */
export function imageByHand(a: Pt[], m: Move): Pt[] {
  return a.map((p) => {
    let x: Fraction, y: Fraction;
    if (m.kind === "translate") [x, y] = [frac(p.x + m.v.x), frac(p.y + m.v.y)];
    else if (m.kind === "reflect") {
      // x = a: across the line and as far again; y = x + c swaps x and y about the line, y = −x + c swaps and negates.
      if (m.line === "x") [x, y] = [frac(2 * m.at - p.x), frac(p.y)];
      else if (m.line === "y") [x, y] = [frac(p.x), frac(2 * m.at - p.y)];
      else if (m.line === "y=x") [x, y] = [frac(p.y - m.at), frac(p.x + m.at)];
      else [x, y] = [frac(m.at - p.y), frac(m.at - p.x)];
    } else if (m.kind === "rotate") {
      const dx = p.x - m.centre.x, dy = p.y - m.centre.y;
      // Clockwise a quarter turn takes (across, up) to (up, −across); anticlockwise to (−up, across).
      const [rx, ry] = m.angle === 180 ? [-dx, -dy] : m.dir === "clockwise" ? [dy, -dx] : [-dy, dx];
      [x, y] = [frac(m.centre.x + rx), frac(m.centre.y + ry)];
    } else {
      x = add(frac(m.centre.x), mul(m.k, frac(p.x - m.centre.x)));
      y = add(frac(m.centre.y), mul(m.k, frac(p.y - m.centre.y)));
    }
    if (x.d !== 1 || y.d !== 1) return { x: NaN, y: NaN };
    return { x: x.n + 0, y: y.n + 0 };
  });
}

/**
 * Every move of the four kinds that takes shape a exactly onto shape b. A move keeps the middle of a shape's box with
 * the box, so each kind has one possible move, solved from the two boxes' middles (and sizes), then tried by hand.
 */
export function movesBetween(a: Pt[], b: Pt[]): Move[] {
  const A = box(a), B = box(b);
  const ca = { x: (A.x0 + A.x1) / 2, y: (A.y0 + A.y1) / 2 }, cb = { x: (B.x0 + B.x1) / 2, y: (B.y0 + B.y1) / 2 };
  const out: Move[] = [];
  const tries: Move[] = [
    { kind: "reflect", line: "x", at: (ca.x + cb.x) / 2 },
    { kind: "reflect", line: "y", at: (ca.y + cb.y) / 2 },
    { kind: "reflect", line: "y=x", at: cb.y - ca.x },
    { kind: "reflect", line: "y=-x", at: cb.x + ca.y },
    { kind: "translate", v: { x: B.x0 - A.x0, y: B.y0 - A.y0 } },
  ];
  // Rotations: c = (b − w a) / (1 − w) in complex numbers, w = −i (clockwise), i (anticlockwise) or −1.
  for (const [angle, dir, wr, wi] of [[90, "clockwise", 0, -1], [90, "anticlockwise", 0, 1], [180, "clockwise", -1, 0]] as const) {
    const nx = cb.x - (wr * ca.x - wi * ca.y), ny = cb.y - (wr * ca.y + wi * ca.x);
    const dr = 1 - wr, di = -wi, den = dr * dr + di * di;
    tries.push({ kind: "rotate", angle, dir, centre: { x: (nx * dr + ny * di) / den + 0, y: (ny * dr - nx * di) / den + 0 } });
  }
  // A positive enlargement: k from the widths, then each coordinate of the centre from the boxes' corners.
  const wa = A.x1 - A.x0, wb = B.x1 - B.x0;
  if (wa > 0 && wb !== wa) {
    const k = frac(wb, wa), one = sub(frac(1), k);
    const c = { x: div(sub(frac(B.x0), mul(k, frac(A.x0))), one), y: div(sub(frac(B.y0), mul(k, frac(A.y0))), one) };
    if (c.x.d === 1 && c.y.d === 1) tries.push({ kind: "enlarge", k, centre: { x: c.x.n + 0, y: c.y.n + 0 } });
  }
  for (const m of tries) {
    if ((m.kind === "reflect" && !Number.isInteger(m.at * 2)) || (m.kind === "rotate" && !(Number.isInteger(m.centre.x * 2) && Number.isInteger(m.centre.y * 2)))) continue;
    // Mirrors and centres may be at halves: those are worked in ordinary numbers (halves are exact).
    const img = m.kind === "reflect" || m.kind === "rotate" ? a.map((p) => mapHalf(p, m)) : imageByHand(a, m);
    if (img.every((p) => Number.isInteger(p.x) && Number.isInteger(p.y)) && sameSet(img, b) && !sameSet(a, b)) out.push(m);
  }
  return out;
}
/** A reflection or rotation worked in ordinary numbers (halves are exact), for half-unit mirrors and centres. */
function mapHalf(p: Pt, m: Move): Pt {
  if (m.kind === "reflect") {
    if (m.line === "x") return { x: 2 * m.at - p.x, y: p.y };
    if (m.line === "y") return { x: p.x, y: 2 * m.at - p.y };
    if (m.line === "y=x") return { x: p.y - m.at, y: p.x + m.at };
    return { x: m.at - p.y, y: m.at - p.x };
  }
  if (m.kind === "rotate") {
    const dx = p.x - m.centre.x, dy = p.y - m.centre.y;
    const [rx, ry] = m.angle === 180 ? [-dx, -dy] : m.dir === "clockwise" ? [dy, -dx] : [-dy, dx];
    return { x: m.centre.x + rx, y: m.centre.y + ry };
  }
  return p;
}

// ---------------------------------------------------------------------------------------------------------------
// Cards

const axis = (lo: number, hi: number) => ({ negativeSquares: -lo, positiveSquares: hi, unitsPerSquare: 1 });
/** A Graph tool grid of 1 cm squares with the origin O. */
export const grid = (g: Grid, objects: unknown[]): Item => diagram("graph", { axes: { x: axis(g.x0, g.x1), y: axis(g.y0, g.y1) }, grid: "1cm", originLabel: "O", objects });
/** The question beside its grid, so a card stays about half a page tall (the grid keeps its 1 cm squares). */
const beside = (t: string): Item => ({ ...text(t), beside: true }) as Item;
const shapeObject = (id: string, pts: Pt[], extra: Record<string, unknown> = {}) => ({ id, kind: "polygon", vertices: pts, name: id, ...extra });
/** An answer line on a line of its own. */
const line = (answer: string, prefix = ""): Item => ({ type: "answerLine", prefix, suffix: "", answer, inline: false }) as Item;
/** "( ____ , ____ )": the coordinates frame, as exam papers print it. */
const coordinateLine = (p: Pt): Item => ({ type: "answerLine", prefix: "(", suffix: ")", answer: "", inline: false, blanks: [{ before: "", answer: signed(p.x) }, { before: ",", answer: signed(p.y) }] }) as Item;
const pointsText = (pts: Pt[]) => pts.map(point).join(", ");

/**
 * The answers copy's name for a drawn image: B in its middle, unless the middle is near an axis, where the letter would sit
 * on the axis or its numbers (sign-off round 1); then the image goes unnamed (exam papers never name a pupil's image).
 */
function imageName(pts: Pt[]): { name?: string } {
  const b = box(pts), mean = { x: pts.reduce((t, p) => t + p.x, 0) / pts.length, y: pts.reduce((t, p) => t + p.y, 0) / pts.length };
  const near = [mean, { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }].some((c) => Math.abs(c.x) < 0.75 || Math.abs(c.y) < 0.75);
  return near ? {} : { name: "B" };
}

/** The working the answers copy shows beside a drawn or described image: the mirror, the centre, the rays, the arrow. */
function answerWorking(a: Pt[], m: Move, g: Grid): unknown[] {
  const hidden = { answerOnly: true };
  if (m.kind === "reflect") {
    const eq = m.line === "x" ? { kind: "vertical", x: m.at } : { kind: "slope", slope: m.line === "y" ? 0 : m.line === "y=x" ? 1 : -1, intercept: m.at };
    return [{ kind: "line", equation: eq, strokeStyle: "dashed", ...hidden }];
  }
  if (m.kind === "rotate") return [{ kind: "point", position: m.centre, ...hidden }];
  if (m.kind === "translate") {
    // The arrow from a corner of A to its image, kept on the grid.
    const from = a.find((p) => { const q = { x: p.x + m.v.x, y: p.y + m.v.y }; return q.x >= g.x0 && q.x <= g.x1 && q.y >= g.y0 && q.y <= g.y1; }) ?? a[0];
    return [{ kind: "segment", start: from, end: { x: from.x + m.v.x, y: from.y + m.v.y }, arrow: "end", ...hidden }];
  }
  return [{ kind: "point", position: m.centre, ...hidden }];
}

// ---------------------------------------------------------------------------------------------------------------
// gm13.01-transformations

/** `g` is set only on a compact card (its grid); the full card's values are as in v1. */
export type TransformValues = { level: number; shape: string; a: Pt[]; move: Move; g?: Grid };
const tGrid = (v: { g?: Grid }) => v.g ?? FOUR_QUADRANTS;
/** gm13.01's compact levels: the drawing levels. A describe card's answer line leaves too little height for a grid
 * that shows both shapes, each in a quadrant clear of the axis numbers. */
const T_COMPACT = [1, 2, 3];

const T_LEVELS = [
  { level: 1, name: "Reflect and translate", adds: "Draw a reflection in a line x = a or y = b (the axes by name), or a translation by a column vector." },
  { level: 2, name: "Diagonal mirrors and rotations", adds: "Draw a reflection in y = x or y = −x, or a rotation of 90° or 180° about a point." },
  { level: 3, name: "Enlarge", adds: "Draw an enlargement by a whole-number scale factor, 2 or 3, from a centre." },
  { level: 4, name: "Describe: reflection or translation", adds: "Describe fully the single transformation: the mirror line, or the column vector." },
  { level: 5, name: "Describe: rotation or enlargement", adds: "Describe fully: the angle, direction and centre of a rotation, or the scale factor and centre of an enlargement." },
] as const;

const describes = (level: number) => level >= 4;

/** The kinds of move a level asks for. */
const KINDS: Record<number, Move["kind"][]> = { 1: ["reflect", "translate"], 2: ["reflect", "rotate"], 3: ["enlarge"], 4: ["reflect", "translate"], 5: ["rotate", "enlarge"] };

/** A move of the kind a level asks for. A compact card's moves are drawn on its smaller grid (the full card's as in v1). */
function drawMove(r: Parameters<QuestionFamily<unknown>["draw"]>[0], level: number, kind: Move["kind"], k = 2, compact = false): Move {
  if (kind === "reflect") {
    // Level 4 describes any of the four mirrors; level 1 draws in x = a or y = b, level 2 in y = x or y = −x.
    const line = level === 1 ? r.pick(["x", "y"] as const) : level === 2 ? r.pick(["y=x", "y=-x"] as const) : r.pick(["x", "y", "x", "y", "y=x", "y=-x"] as const);
    return { kind, line, at: line === "x" ? (compact ? r.int(-1, 2) : r.int(-3, 3)) : line === "y" ? (compact ? r.int(-1, 2) : r.int(-2, 2)) : 0 };
  }
  if (kind === "translate") {
    const v = () => r.pick(compact ? [-4, -3, -2, -1, 1, 2, 3, 4] : [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]);
    return { kind, v: { x: v(), y: v() } };
  }
  if (kind === "rotate") {
    const centre = r.chance(0.1) ? { x: 0, y: 0 } : compact ? { x: r.int(-2, 3), y: r.int(-2, 3) } : { x: r.int(-3, 3), y: r.int(-2, 2) };
    const angle = r.chance(0.35) ? 180 : 90;
    return { kind, centre, angle, dir: r.pick(["clockwise", "anticlockwise"] as const) };
  }
  return { kind: "enlarge", k: frac(k), centre: r.chance(0.08) ? { x: 0, y: 0 } : compact ? { x: r.int(-2, 3), y: r.int(-2, 3) } : { x: r.int(-5, 5), y: r.int(-4, 4) } };
}

/** Which side of a mirror a point is: the sign of its distance (0 on the line). */
function side(p: Pt, m: Extract<Move, { kind: "reflect" }>): number {
  if (m.line === "x") return Math.sign(p.x - m.at);
  if (m.line === "y") return Math.sign(p.y - m.at);
  if (m.line === "y=x") return Math.sign(p.y - p.x - m.at);
  return Math.sign(p.y + p.x - m.at);
}

export const transformations: QuestionFamily<TransformValues> = {
  id: "gm13.01-transformations",
  version: 1,
  objective: "GM13.01",
  title: "Draw and describe transformations",
  columns: 1,
  levels: T_LEVELS,

  draw(r, level, template) {
    const compact = sizeOf(template) === "compact";
    if (compact) compactLevel(transformations.id, T_COMPACT, level, "a describe card's answer line leaves too little room for both shapes.");
    // The kind stays as drawn, so each kind is as likely as the other; its details, the shape and its place are tried again.
    // An enlargement's scale factor stays as drawn too, so 3 is as likely as 2 (sign-off round 1: 3 hardly came up).
    const kind = r.pick(KINDS[level]);
    // A compact grid holds scale factor 2 only: by 3 the image and A with the centre outside both need 6 squares.
    const drawn = r.pick([2, 3]);
    const k = compact ? 2 : drawn;
    const g = compact ? COMPACT_FOUR_QUADRANTS : FOUR_QUADRANTS;
    for (let i = 0; i < 400; i++) {
      const move = drawMove(r, level, kind, k, compact);
      // An enlargement needs a small shape for its image to fit the grid (its size alone tells it apart from the others):
      // by 3, a shape at most 2 by 1 to draw, 1 by 1 to describe (both shapes then fit in quadrants).
      const pool = move.kind === "enlarge" ? SMALL : ASYMMETRIC;
      const fits = (n: string) => {
        if (move.kind !== "enlarge") return true;
        const b = box(pool[n]), long = Math.max(b.x1, b.y1), short = Math.min(b.x1, b.y1);
        if (describes(level)) return k === 3 ? long === 1 : QUADRANT_SIZED.includes(n);
        // A compact grid's image has 5 squares each way: by 3 a 1 by 1 shape, by 2 one at most 2 by 1.
        if (compact) return k === 3 ? long === 1 : long <= 2 && short <= 1;
        return k === 3 ? long <= 2 && short <= 1 : true;
      };
      const shape = r.pick(Object.keys(pool).filter(fits));
      const base = orient(pool[shape], r.int(0, 7));
      const b = box(base);
      const at = { x: r.int(g.x0, g.x1 - b.x1), y: r.int(g.y0, g.y1 - b.y1) };
      const a = shift(base, at);
      const v: TransformValues = compact ? { level, shape, a, move, g } : { level, shape, a, move };
      if (!transformations.problems(v, level).length) return v;
    }
    return null;
  },

  problems(v, level) {
    const out: string[] = [];
    const g = tGrid(v), m = v.move;
    if (v.g && !T_COMPACT.includes(level)) out.push(`Level ${level} has no compact card.`);
    if (!KINDS[level].includes(m.kind)) out.push(`Level ${level} has no ${m.kind}.`);
    if (m.kind === "reflect" && (level === 1 ? !["x", "y"].includes(m.line) : level === 2 ? !["y=x", "y=-x"].includes(m.line) : false)) out.push("This level has other mirror lines.");
    if (m.kind === "reflect" && (m.line === "y=x" || m.line === "y=-x") && m.at !== 0) out.push("Diagonal mirrors are y = x and y = −x only.");
    if (m.kind === "enlarge" && (m.k.d !== 1 || m.k.n < 2 || m.k.n > 3)) out.push("GM13.01 enlargements have scale factor 2 or 3 (fractions are GM13.02).");
    if (!onGrid(v.a, g)) out.push("Shape A sits on grid crossings on the grid.");
    const img = imageByTool(v.a, m);
    if (!onGrid(img, g)) out.push("The image lies wholly on the grid, its corners on grid crossings.");
    if (sameSet(img, v.a)) out.push("The image is not shape A again.");
    // P9 (18 Dec): no corner of A or its image, and no centre, on the grid's outer lines.
    if (v.a.some((p) => onOuterLine(p, g))) out.push("No corner of shape A lies on the grid's outer lines.");
    if (img.some((p) => onOuterLine(p, g))) out.push("No corner of the image lies on the grid's outer lines.");
    if ((m.kind === "rotate" || m.kind === "enlarge") && onOuterLine(m.centre, g)) out.push("The centre is not on the grid's outer lines.");
    // Shape A (shaded) and a printed shape B never cover the axis numbers or sit their letter on an axis: each stays in
    // one quadrant (its edges may lie on an axis), and never sits just below the x-axis or just left of the y-axis,
    // where the numbers print. An image pupils draw is on the answers copy only, in outline, so it may cross an axis.
    const shown: [string, Pt[]][] = describes(level) ? [["Shape A", v.a], ["Shape B", img]] : [["Shape A", v.a]];
    for (const [name, pts] of shown) {
      const b = box(pts);
      if ((b.x0 < 0 && b.x1 > 0) || (b.y0 < 0 && b.y1 > 0)) out.push(`${name} stays in one quadrant, clear of the axis numbers.`);
      else if ((b.y1 === 0 && b.y0 < 0) || (b.x1 === 0 && b.x0 < 0)) out.push(`${name} does not cover the axis numbers.`);
    }
    if (m.kind === "reflect") {
      const sides = new Set(v.a.map((p) => side(p, m)).filter((s) => s !== 0));
      if (sides.size > 1) out.push("Shape A lies on one side of the mirror.");
    }
    if (m.kind !== "enlarge" && overlap(box(v.a), box(img))) out.push("Shape A and its image do not overlap.");
    if (m.kind === "enlarge") {
      const A = box(v.a);
      if (m.centre.x > A.x0 && m.centre.x < A.x1 && m.centre.y > A.y0 && m.centre.y < A.y1) out.push("The centre is outside shape A.");
      if (v.a.some((p) => p.x === m.centre.x && p.y === m.centre.y)) out.push("The centre is not a corner of shape A.");
      if (overlap(box(v.a), box(img))) out.push("Shape A and its image do not overlap.");
    }
    if (m.kind === "rotate" && v.a.some((p) => p.x === m.centre.x && p.y === m.centre.y)) out.push("The centre is not a corner of shape A.");
    // A describe question has one answer: no other move of the four kinds takes A onto its image.
    if (describes(level)) {
      const all = movesBetween(v.a, img);
      if (all.length !== 1) out.push(`${all.length} transformations take A onto B; a describe question has one.`);
    }
    return out;
  },

  answer: (v) => (describes(v.level) ? describe(v.move) : `B at ${pointsText(imageByTool(v.a, v.move))}`),

  // A second way: drawing by hand point by point; describing by finding every move that takes A onto B.
  check(v) {
    const img = imageByHand(v.a, v.move);
    if (!describes(v.level)) return `B at ${pointsText(img)}`;
    const all = movesBetween(v.a, img);
    return all.length === 1 ? describe(all[0]) : `${all.length} moves`;
  },

  // A half turn has no direction: both draws of dir are one question, so the key reads them as clockwise.
  key: (v) => `${v.level}|${v.a.map(key).join(" ")}|${JSON.stringify(v.move.kind === "rotate" && v.move.angle === 180 ? { ...v.move, dir: "clockwise" } : v.move)}`,

  features: (v): Features => ({
    kind: v.move.kind,
    detail: v.move.kind === "reflect" ? v.move.line : v.move.kind === "rotate" ? `${v.move.angle}${v.move.angle === 90 ? v.move.dir : ""}` : v.move.kind === "enlarge" ? `k${v.move.k.n}` : "vector",
    shape: v.shape,
    centre: v.move.kind === "rotate" || v.move.kind === "enlarge" ? (v.move.centre.x === 0 && v.move.centre.y === 0 ? "O" : "point") : "none",
  }),

  card(v) {
    const g = tGrid(v);
    // A compact card prints its question below the grid (a half-width card has no room beside it).
    const ask = v.g ? (t: string) => text(t) : beside;
    const A = shapeObject("A", v.a, { shaded: true });
    if (describes(v.level)) {
      const img = imageByTool(v.a, v.move);
      const m = v.move;
      const rays = m.kind === "enlarge" ? enlargementRays(v.a, m.centre, m.k.n / m.k.d).map((r) => ({ kind: "segment", start: r.start, end: r.end, strokeStyle: "dashed", answerOnly: true })) : [];
      return card([
        grid(g, [A, shapeObject("B", img), ...rays, ...answerWorking(v.a, v.move, g)]),
        ask("Describe fully the single transformation that maps shape A onto shape B."),
        line(describe(v.move)),
      ]);
    }
    return card([
      grid(g, [A, { id: "B", kind: "image", of: "A", transformation: specMove(v.move), ...imageName(imageByTool(v.a, v.move)), answerOnly: true, ...(v.move.kind === "enlarge" ? { rays: true } : {}) }, ...answerWorking(v.a, v.move, g)]),
      ask(instruction(v.move)),
    ]);
  },

  checkTemplate: (template) => { sizeOf(template); },
  forms: compactForm(T_COMPACT),
};

// ---------------------------------------------------------------------------------------------------------------
// GM13.02 to GM13.04: fractional enlargements

/**
 * An enlargement with a fractional scale factor k = p/q, built so both shapes sit on grid crossings: shape A is the
 * small shape times q and its image the small shape times p, the same distance (in small-shape units) from the centre.
 */
export type EnlargeValues = {
  level: number; shape: string; way: number; centre: Pt; /** Shape A's corner (0, 0) from the centre, in small-shape units. */ off: Pt; k: Fraction;
  /** Set only on a compact card: its grid. The full card's values are as in v1. */
  g?: Grid;
};
const eGrid = (v: { g?: Grid }) => v.g ?? FIRST_QUADRANT;

export const objectOf = (v: EnlargeValues): Pt[] => shift(scale(shift(orient(SMALL[v.shape], v.way), v.off), v.k.d), v.centre);
/** The image by the Graph tool. */
export const enlargedOf = (v: EnlargeValues): Pt[] => imageByTool(objectOf(v), { kind: "enlarge", centre: v.centre, k: v.k });
const enlargeMove = (v: EnlargeValues): Move => ({ kind: "enlarge", centre: v.centre, k: v.k });

/** Draws an enlargement for a scale factor: the shape, the way it lies and where it is, so both shapes fit the grid. */
function drawEnlargement(r: Parameters<QuestionFamily<unknown>["draw"]>[0], level: number, k: Fraction, centreAtO: boolean, family: QuestionFamily<EnlargeValues>, centreAnywhere = false, compact?: Grid, separate = false): EnlargeValues | null {
  const g = compact ?? FIRST_QUADRANT;
  const big = Math.max(k.n, k.d);
  // The scale factor stays as drawn (so each is as likely as the others); the shape and its place are tried again.
  // Shapes whose bigger copy would hardly ever fit (a 3-wide trapezium times 4) are left out.
  const room = compact ? Math.min(g.x1 - 1, g.y1 - 1) : 10;
  // A compact card with two shapes a clear square apart (GM13.03, GM13.04) offers only shapes whose two copies and the
  // gap fit side by side across or up the grid, so no shape hardly ever comes up (sign-off variety).
  const across = g.x1 - 1 - g.x0, up = g.y1 - 1 - g.y0;
  const sideBySide = (w: number, h: number) => (k.n + k.d) * w + 1 <= across && big * h <= up;
  const shapes = Object.keys(SMALL).filter((n) => {
    const b = box(SMALL[n]);
    if (Math.max(b.x1, b.y1) * big > room) return false;
    return !(compact && separate) || sideBySide(b.x1, b.y1) || sideBySide(b.y1, b.x1) || ((k.n + k.d) * b.y1 + 1 <= up && big * b.x1 <= across) || ((k.n + k.d) * b.x1 + 1 <= up && big * b.y1 <= across);
  });
  if (!shapes.length) return null;
  for (let i = 0; i < 200; i++) {
    const shape = r.pick(shapes);
    const way = r.int(0, 7);
    const b = box(orient(SMALL[shape], way));
    // GM13.03 never asks for the centre, so it may lie off the grid (a 3/4 enlargement's centre is far away).
    // A compact grid's centre and corners are drawn clear of the outer lines (P9); the full grid's as in v1, and the rule refuses.
    const top = compact ? { x: g.x1 - 1, y: g.y1 - 1 } : { x: g.x1, y: g.y1 };
    const centre = centreAtO ? { x: 0, y: 0 } : centreAnywhere ? { x: r.int(g.x0 - 12, g.x1 + 12), y: r.int(g.y0 - 10, g.y1 + 10) } : { x: r.int(g.x0, top.x), y: r.int(g.y0, top.y) };
    // The bigger shape's corner is centre + big × off; keep its box on the grid.
    const lo = (c: number, gl: number) => Math.ceil((gl - c) / big), hi = (c: number, gh: number, w: number) => Math.floor((gh - c) / big - w);
    const xl = lo(centre.x, g.x0), xh = hi(centre.x, top.x, b.x1), yl = lo(centre.y, g.y0), yh = hi(centre.y, top.y, b.y1);
    if (xl > xh || yl > yh) continue;
    const off = { x: r.int(xl, xh), y: r.int(yl, yh) };
    const v: EnlargeValues = compact ? { level, shape, way, centre, off, k, g } : { level, shape, way, centre, off, k };
    if (!family.problems(v, level).length) return v;
  }
  return null;
}

/** The shortest distance between two segments (0 when they cross). */
function segmentGap(p: Pt, q: Pt, r: Pt, s: Pt): number {
  const cross = (a: Pt, b: Pt, c: Pt) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const d1 = cross(p, q, r), d2 = cross(p, q, s), d3 = cross(r, s, p), d4 = cross(r, s, q);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
  const toSeg = (o: Pt, a: Pt, b: Pt) => {
    const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((o.x - a.x) * dx + (o.y - a.y) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(o.x - a.x - t * dx, o.y - a.y - t * dy);
  };
  return Math.min(toSeg(p, r, s), toSeg(q, r, s), toSeg(r, p, q), toSeg(s, p, q));
}
/** True when point o is inside the polygon (ray casting). */
function insidePolygon(o: Pt, pts: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if (a.y > o.y !== b.y > o.y && o.x < ((b.x - a.x) * (o.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
/** The gap between two shapes: the shortest distance between their edges, 0 when they touch, cross or one holds the other. */
export function shapeGap(a: Pt[], b: Pt[]): number {
  if (insidePolygon(a[0], b) || insidePolygon(b[0], a)) return 0;
  let gap = Infinity;
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++) gap = Math.min(gap, segmentGap(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length]));
  return gap;
}

/** Rules every fractional enlargement keeps. */
function enlargementProblems(v: EnlargeValues, separate: boolean, centreOnGrid = true): string[] {
  const out: string[] = [];
  const g = eGrid(v), a = objectOf(v), img = enlargedOf(v);
  if (!onGrid(a, g)) out.push("Shape A lies wholly on the grid, its corners on grid crossings.");
  if (!onGrid(img, g)) out.push("The image lies wholly on the grid, its corners on grid crossings.");
  if (centreOnGrid && !onGrid([v.centre], g)) out.push("The centre is a grid crossing on the grid.");
  // P9 (18 Dec): no corner of either shape on the grid's outer lines, nor a centre the card marks.
  if (a.some((p) => onOuterLine(p, g))) out.push("No corner of shape A lies on the grid's outer lines.");
  if (img.some((p) => onOuterLine(p, g))) out.push("No corner of the image lies on the grid's outer lines.");
  if (centreOnGrid && onOuterLine(v.centre, g)) out.push("The centre is not on the grid's outer lines.");
  const A = box(a), B = box(img);
  const inside = (bx: Box) => v.centre.x >= bx.x0 && v.centre.x <= bx.x1 && v.centre.y >= bx.y0 && v.centre.y <= bx.y1;
  if (inside(A) || inside(B)) out.push("The centre is outside both shapes, so the rays are clear.");
  // Shapes pupils compare stand apart: at least one clear grid square between them, no shared edge or corner (round 1).
  if (separate && (overlap(A, B) || shapeGap(a, img) < 1)) out.push("At least one clear square lies between the two shapes.");
  if (Math.min(B.x1 - B.x0, B.y1 - B.y0, A.x1 - A.x0, A.y1 - A.y0) < 1) out.push("Both shapes are at least 1 square across and up.");
  return out;
}

const KS = (list: [number, number][]) => list.map(([n, d]) => frac(n, d));

// gm13.02-enlarge-fraction ----------------------------------------------------------------------------------------

const E_LEVELS = [
  { level: 1, name: "Centre (0, 0), rays drawn", adds: "Scale factor a half or a third from the origin; dashed rays from O to each corner are drawn." },
  { level: 2, name: "Centre (0, 0)", adds: "The same, with no rays: pupils draw their own or count from O." },
  { level: 3, name: "Centre not at O", adds: "Scale factor a half or a third from another grid point: pupils count from the centre to each corner." },
  { level: 4, name: "Other scale factors", adds: "Scale factor a quarter (a quarter of each distance) or 3 over 2 (the image is bigger)." },
] as const;
const E_KS: Record<number, Fraction[]> = { 1: KS([[1, 2], [1, 3]]), 2: KS([[1, 2], [1, 3]]), 3: KS([[1, 2], [1, 3]]), 4: KS([[1, 4], [3, 2]]) };
/** A compact card's scale factors: a quarter needs a shape 4 squares across with its image beside it, too wide. */
const E_KS_COMPACT: Record<number, Fraction[]> = { ...E_KS, 4: KS([[3, 2]]) };

/** gm13.02's compact levels: every level (level 4 with 3/2 only: a quarter does not fit). */
const E_COMPACT = [1, 2, 3, 4];

/** "6 right and 3 up": a move on the grid in words (a zero part left out). */
function moveWords(d: Pt): string {
  const parts = [d.x ? `${Math.abs(d.x)} ${d.x > 0 ? "right" : "left"}` : "", d.y ? `${Math.abs(d.y)} ${d.y > 0 ? "up" : "down"}` : ""].filter(Boolean);
  return parts.join(" and ");
}
/**
 * gm13.02's frame: the first corner of A and its move from the centre, written; the image corner's move from the
 * centre to fill in (blanks, answers hidden): "Its image: ___ right, ___ up."
 */
function enlargeFrame(v: EnlargeValues, a: Pt[]): { sentence: string; line: Item } {
  const p = a[0], d = { x: p.x - v.centre.x, y: p.y - v.centre.y };
  const e = { x: (d.x * v.k.n) / v.k.d, y: (d.y * v.k.n) / v.k.d };
  const parts: { word: string; n: number }[] = [];
  if (d.x) parts.push({ word: e.x > 0 ? "right" : "left", n: Math.abs(e.x) });
  if (d.y) parts.push({ word: e.y > 0 ? "up" : "down", n: Math.abs(e.y) });
  const suffix = `${parts[parts.length - 1].word}.`;
  // Two parts are two blanks ("___ right, ___ up."); one part is the line's own answer ("___ up.").
  const line = parts.length === 2
    ? { type: "answerLine", prefix: "Its image:", suffix, answer: "", inline: false, blanks: parts.map((q, i) => ({ before: i ? `${parts[0].word},` : "", answer: String(q.n) })) }
    : { type: "answerLine", prefix: "Its image:", suffix, answer: String(parts[0].n), inline: false };
  return { sentence: `The corner${NB}${pointInText(p)} of shape A is ${moveWords(d)} from the centre.`, line: line as Item };
}

export const enlargeFraction: QuestionFamily<EnlargeValues> = {
  id: "gm13.02-enlarge-fraction",
  version: 1,
  objective: "GM13.02",
  title: "Enlarge by a fractional scale factor",
  columns: 1,
  levels: E_LEVELS,
  draw(r, level, template) {
    const compact = sizeOf(template) === "compact";
    if (compact) compactLevel(enlargeFraction.id, E_COMPACT, level, "");
    const g = compact ? (enlargeHelpOf(template) === "frame" ? COMPACT_LOW : COMPACT_QUADRANT) : undefined;
    return drawEnlargement(r, level, r.pick((compact ? E_KS_COMPACT : E_KS)[level]), level <= 2, enlargeFraction, false, g);
  },
  problems(v, level) {
    const out = enlargementProblems(v, false);
    if (!E_KS[level].some((k) => equals(k, v.k))) out.push(`Level ${level} has other scale factors.`);
    if ((level <= 2) !== (v.centre.x === 0 && v.centre.y === 0)) out.push(level <= 2 ? "Levels 1 and 2 enlarge from (0, 0)." : "Levels 3 and 4 enlarge from another point.");
    return out;
  },
  answer: (v) => `Image at ${pointsText(enlargedOf(v))}`,
  check: (v) => `Image at ${pointsText(imageByHand(objectOf(v), enlargeMove(v)))}`,
  key: (v) => `${v.level}|${objectOf(v).map(key).join(" ")}|${v.centre.x},${v.centre.y}|${v.k.n}/${v.k.d}`,
  features: (v): Features => ({ k: `${v.k.n}/${v.k.d}`, shape: v.shape, centre: v.centre.x === 0 && v.centre.y === 0 ? "O" : "point" }),
  card(v, template) {
    const a = objectOf(v), g = eGrid(v);
    // The help: dashed rays from the centre to each corner of A (the image's corners lie on them). Without a `help`
    // option, level 1 has them (as in v1); "frame" writes the first corner's move instead.
    const help = enlargeHelpOf(template) ?? (v.level === 1 ? "full" : "none");
    // A compact card's frame takes height: its values are drawn on the lower grid (draw reads the same template).
    if (help === "frame" && v.g && v.g.y1 !== COMPACT_LOW.y1) throw new Error("A compact card with the frame is drawn on the lower grid.");
    const rays = help === "full" ? a.map((p) => ({ kind: "segment", start: v.centre, end: p, strokeStyle: "dashed" })) : [];
    return card([
      grid(g, [
        shapeObject("A", a, { shaded: true }),
        ...rays,
        { id: "B", kind: "image", of: "A", transformation: specMove(enlargeMove(v)), name: "B", answerOnly: true, ...(help === "full" ? {} : { rays: true }) },
        ...answerWorking(a, enlargeMove(v), g),
      ]),
      // The frame's sentence follows the instruction (beside the grid on a full card), its answer line below.
      ...(help === "frame"
        ? (() => { const f = enlargeFrame(v, a), q = `${instruction(enlargeMove(v))} ${f.sentence}`; return [v.g ? text(q) : beside(q), f.line]; })()
        : [v.g ? text(instruction(enlargeMove(v))) : beside(instruction(enlargeMove(v)))]),
    ]);
  },

  checkTemplate: (template) => { sizeOf(template); enlargeHelpOf(template); },
  forms: [...compactForm(E_COMPACT), { name: "frame", template: { title: "", items: [], help: "frame" } as unknown as Card, columns: 1, levels: [1, 2, 3, 4] }],
};

// gm13.03-scale-factor ---------------------------------------------------------------------------------------------

const S_LEVELS = [
  { level: 1, name: "Unit fractions", adds: "Shape B is a half, a third or a quarter the size: compare one pair of matching sides." },
  { level: 2, name: "Other fractions", adds: "Scale factor two thirds or three quarters: neither length divides the other, so write image ÷ object as a fraction." },
  { level: 3, name: "Bigger than 1", adds: "Shape B is bigger by a fraction (3 over 2, 4 over 3, 5 over 2): image ÷ object is a top-heavy fraction." },
] as const;
const S_KS: Record<number, Fraction[]> = { 1: KS([[1, 2], [1, 3], [1, 4]]), 2: KS([[2, 3], [3, 4]]), 3: KS([[3, 2], [4, 3], [5, 2]]) };
/** A compact card's scale factors: a quarter's shapes with a clear square between them are 7 squares across, too wide. */
const S_KS_COMPACT: Record<number, Fraction[]> = { 1: KS([[1, 2], [1, 3]]) };

const ratioOf = (a: Pt[], b: Pt[], dim: "x" | "y") => {
  const A = box(a), B = box(b);
  return dim === "x" ? frac(B.x1 - B.x0, A.x1 - A.x0) : frac(B.y1 - B.y0, A.y1 - A.y0);
};

/**
 * gm13.03's compact level: level 1, with a half or a third (a quarter does not fit). Two shapes with a clear square between them on a 7 by 6 grid hold 2/3 and 3/2 at
 * most, so levels 2 and 3 would each have one answer every time.
 */
const S_COMPACT = [1];

export const scaleFactor: QuestionFamily<EnlargeValues> = {
  id: "gm13.03-scale-factor",
  version: 1,
  objective: "GM13.03",
  title: "Find a fractional scale factor",
  columns: 1,
  levels: S_LEVELS,
  draw(r, level, template) {
    const compact = sizeOf(template) === "compact";
    if (compact) compactLevel(scaleFactor.id, S_COMPACT, level, "the two shapes with a clear square between them fit a compact grid only for one scale factor (2/3 at level 2, 3/2 at level 3), so every card would have the same answer.");
    return drawEnlargement(r, level, r.pick((compact ? S_KS_COMPACT : S_KS)[level]), false, scaleFactor, true, compact ? COMPACT_QUADRANT : undefined, true);
  },
  problems(v, level) {
    const out = enlargementProblems(v, true, false);
    if (!S_KS[level].some((k) => equals(k, v.k))) out.push(`Level ${level} has other scale factors.`);
    return out;
  },
  // From the drawn shapes: image width ÷ object width; checked with the heights.
  answer: (v) => answerText(ratioOf(objectOf(v), enlargedOf(v), "x")),
  check: (v) => answerText(ratioOf(objectOf(v), imageByHand(objectOf(v), enlargeMove(v)), "y")),
  key: (v) => `${v.level}|${objectOf(v).map(key).join(" ")}|${v.centre.x},${v.centre.y}|${v.k.n}/${v.k.d}`,
  features: (v): Features => ({ k: `${v.k.n}/${v.k.d}`, shape: v.shape }),
  card(v) {
    const q = "Shape B is an enlargement of shape A. Write down the scale factor of the enlargement.";
    return card([
      grid(eGrid(v), [shapeObject("A", objectOf(v), { shaded: true }), shapeObject("B", enlargedOf(v), { shaded: true })]),
      v.g ? text(q) : beside(q),
      { type: "answerLine", prefix: "", suffix: "", answer: answerText(v.k), inline: true } as Item,
    ]);
  },

  checkTemplate: (template) => { sizeOf(template); },
  forms: compactForm(S_COMPACT),
};

// gm13.04-find-centre ----------------------------------------------------------------------------------------------

const C_LEVELS = [
  { level: 1, name: "One line drawn", adds: "Scale factor a half or a third; one line through a pair of matching corners is drawn: pupils draw a second." },
  { level: 2, name: "Draw the lines", adds: "The same scale factors with no line drawn: pupils join two pairs of matching corners and extend the lines." },
  { level: 3, name: "Other scale factors", adds: "Scale factor a quarter, two thirds or 3 over 2: the lines still meet at the centre." },
] as const;
const C_KS: Record<number, Fraction[]> = { 1: KS([[1, 2], [1, 3]]), 2: KS([[1, 2], [1, 3]]), 3: KS([[1, 4], [2, 3], [3, 2]]) };

/** Where the lines through two pairs of matching corners meet, worked in exact fractions. */
export function raysMeet(a: Pt[], b: Pt[]): Pt | null {
  for (let i = 0; i < a.length; i++)
    for (let j = i + 1; j < a.length; j++) {
      // Line i: a_i + s (b_i − a_i); line j: a_j + t (b_j − a_j). Solve with Cramer's rule.
      const d1 = { x: b[i].x - a[i].x, y: b[i].y - a[i].y }, d2 = { x: b[j].x - a[j].x, y: b[j].y - a[j].y };
      const den = d1.x * d2.y - d1.y * d2.x;
      if (den === 0) continue;
      const s = frac((a[j].x - a[i].x) * d2.y - (a[j].y - a[i].y) * d2.x, den);
      const x = add(frac(a[i].x), mul(s, frac(d1.x))), y = add(frac(a[i].y), mul(s, frac(d1.y)));
      if (x.d !== 1 || y.d !== 1) return null;
      return { x: x.n + 0, y: y.n + 0 };
    }
  return null;
}
/** The pair of matching corners level 1 draws a line through: the pair farthest apart, so the line is long and clear. */
const helpPair = (a: Pt[], b: Pt[]) => a.map((p, i) => i).sort((i, j) => Math.hypot(b[j].x - a[j].x, b[j].y - a[j].y) - Math.hypot(b[i].x - a[i].x, b[i].y - a[i].y))[0];

/**
 * gm13.04's compact levels: 1 and 2. On a 7 by 5 grid a quarter, two thirds or 3/2 leave no clear square between the
 * shapes with the centre outside both, so level 3 has no compact card.
 */
const C_COMPACT = [1, 2];

export const findCentre: QuestionFamily<EnlargeValues> = {
  id: "gm13.04-find-centre",
  version: 1,
  objective: "GM13.04",
  title: "Find the centre of a fractional enlargement",
  columns: 1,
  levels: C_LEVELS,
  draw(r, level, template) {
    const compact = sizeOf(template) === "compact";
    if (compact) compactLevel(findCentre.id, C_COMPACT, level, "with a quarter, two thirds or 3/2 the two shapes and a centre outside both do not fit a compact grid with a clear square between the shapes.");
    return drawEnlargement(r, level, r.pick(C_KS[level]), false, findCentre, false, compact ? COMPACT_LOW : undefined, true);
  },
  problems(v, level) {
    const out = enlargementProblems(v, true);
    if (!C_KS[level].some((k) => equals(k, v.k))) out.push(`Level ${level} has other scale factors.`);
    // The centre must be one pupils can find: the lines through matching corners meet there, at a grid crossing.
    const met = raysMeet(objectOf(v), enlargedOf(v));
    if (!met || met.x !== v.centre.x || met.y !== v.centre.y) out.push("The lines through matching corners meet at the centre.");
    return out;
  },
  answer: (v) => point(v.centre),
  check: (v) => { const p = raysMeet(objectOf(v), imageByHand(objectOf(v), enlargeMove(v))); return p ? point(p) : "no centre"; },
  key: (v) => `${v.level}|${objectOf(v).map(key).join(" ")}|${v.centre.x},${v.centre.y}|${v.k.n}/${v.k.d}`,
  features: (v): Features => ({ k: `${v.k.n}/${v.k.d}`, shape: v.shape, side: v.centre.x < box(objectOf(v)).x0 ? "left" : v.centre.x > box(objectOf(v)).x1 ? "right" : "above or below" }),
  card(v) {
    const a = objectOf(v), b = enlargedOf(v);
    const i = helpPair(a, b);
    const help = v.level === 1 ? [{ kind: "line", start: a[i], end: b[i], strokeStyle: "dashed" }] : [];
    // The answers copy: a line through each pair of matching corners (the rays), and the centre.
    const rays = enlargementRays(a, v.centre, v.k.n / v.k.d)
      .filter((_, j) => v.level !== 1 || j !== i)
      .slice(0, 3)
      .map((r) => ({ kind: "segment", start: r.start, end: r.end, strokeStyle: "dashed", answerOnly: true }));
    const q = `Shape B is an enlargement of shape A with scale factor ${fracText(v.k)}. Find the coordinates of the centre of the enlargement.`;
    return card([
      grid(eGrid(v), [shapeObject("A", a, { shaded: true }), shapeObject("B", b, { shaded: true }), ...help, ...rays, { kind: "point", position: v.centre, answerOnly: true }]),
      v.g ? text(q) : beside(q),
      coordinateLine(v.centre),
    ]);
  },

  checkTemplate: (template) => { sizeOf(template); },
  forms: compactForm(C_COMPACT),
};

export const GM13_MOVEMENT = [transformations, enlargeFraction, scaleFactor, findCentre] as unknown as QuestionFamily<never>[];
