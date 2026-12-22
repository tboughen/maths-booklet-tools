/**
 * Patterns: growing pattern sequences ("Pattern number 1, 2, 3 ... draw Pattern number 4") and repeating patterns of
 * shapes ("what comes next?", fill the gap), for Entry Level patterns and sequences (Y8 A5, Y10 A15). Edexcel draws
 * grey and white square tiles (June 2022 1F Q9, Mock Set 1 3F Q5), dots (June 2026 3F Q7), counters (Nov 2017 3F
 * Q18), regular hexagons (Nov 2025 3F Q9) and matchstick squares, each pattern labelled "Pattern number n", and asks
 * pupils to draw the next one on a grid (Mock Set 8 1F Q13).
 *
 * - A growing pattern stores its rule, not its pictures: a core of cells and arms that grow by a fixed number of cells
 *   each time (linear), or a rectangle whose width and height grow (quadratic). Pattern number n is drawn from the
 *   rule, so a question family can ask for any n.
 * - A "draw" pattern is a blank grid, dotty paper or space for pupils; the pattern itself prints only on the answers
 *   copy (in the answer colour). Nothing is ever counted or continued for pupils.
 * - A repeating pattern is a unit of shapes repeated along a row; any place can be a gap (a dashed box) holding a
 *   hidden answer, and boxes can follow for "what comes next".
 */
import { z } from "zod";
import { sha256Hex, toBase64Url } from "../../envelope-core/src/index";
import { aboutShape } from "../../envelope-core/src/about";
import { boldLines, LINE_WEIGHTS } from "../../envelope-core/src/house-style";
import { glyphAdvance } from "../../ratio-table-core/src/font-metrics";

export const RENDERER_VERSION = "patterns-1" as const;
export const ANSWER_COLOUR = "#cc0000";
export const SHADE = "#bdbdbd";
export const FONT = (11 * 25.4) / 72;
export const FAMILY = "STIX Two Text,serif";
export const ROW_MM = 180;
export const PRINT_MM = 270;
export const CELL_MM = { min: 4, max: 15, default: 7 } as const;
export const SHAPE_MM = { min: 8, max: 20, default: 12 } as const;
export const MAX_CELLS = 200;
export const TILES = ["square", "dot", "counter", "hexagon", "matchstick"] as const;
export const SHAPES = ["circle", "square", "triangle", "star", "hexagon", "heart"] as const;
export const FILLS = ["white", "grey", "black"] as const;
export type Tile = (typeof TILES)[number];
export type ShapeKind = (typeof SHAPES)[number];
export type Fill = (typeof FILLS)[number];

const small = z.number().int().min(-12).max(12);
const cell = z.object({ x: small, y: small }).strict();
const shade = z.enum(["white", "grey"]);
/** An arm: cells from `from` (the cell next to the core) in direction (dx, dy); `start` of them in pattern 1, `grow` more each time. */
export const armSchema = z
  .object({
    from: cell,
    dx: z.number().int().min(-1).max(1),
    dy: z.number().int().min(-1).max(1),
    start: z.number().int().min(0).max(12),
    grow: z.number().int().min(0).max(6),
    shade,
  })
  .strict();
export const linearRuleSchema = z
  .object({ type: z.literal("arms"), core: z.array(cell).max(24), coreShade: shade, arms: z.array(armSchema).max(6) })
  .strict();
/** A rectangle of a + b n columns and c + d n rows; quadratic when both grow. */
export const rectangleRuleSchema = z
  .object({
    type: z.literal("rectangle"),
    columns: z.object({ a: z.number().int().min(-4).max(12), b: z.number().int().min(0).max(4) }).strict(),
    rows: z.object({ a: z.number().int().min(-4).max(12), b: z.number().int().min(0).max(4) }).strict(),
    shade,
  })
  .strict();
export const ruleSchema = z.discriminatedUnion("type", [linearRuleSchema, rectangleRuleSchema]);
/** One pattern in the row: drawn, or "draw" (a blank grid or space for pupils, the pattern only on the answers copy). */
export const stepSchema = z.object({ n: z.number().int().min(1).max(12), state: z.enum(["drawn", "draw"]) }).strict();
export const growingSchema = z
  .object({
    mode: z.literal("growing"),
    tile: z.enum(TILES),
    rule: ruleSchema,
    steps: z.array(stepSchema).min(1).max(6),
    cellMm: z.number().min(CELL_MM.min).max(CELL_MM.max),
    /** The paper under a "draw" pattern: centimetre-style squares, dots, or plain space. */
    paper: z.enum(["grid", "dots", "none"]),
    /** "Pattern number" (the default, as Edexcel), or another word, or nothing. */
    caption: z.string().max(24),
    /** Every "draw" pattern's paper as a fixed grid of columns × rows cells, as exam papers print a 12 × 7 grid for
     * "draw pattern number 4" (Mock Set 8, Jun 2022). The answer sits in the middle of it. Omitted: the answer's own
     * size plus a cell all round. */
    drawGrid: z.object({ columns: z.number().int().min(2).max(40), rows: z.number().int().min(2).max(30) }).strict().optional(),
    /** The space between neighbouring patterns in a row, in mm (Nov 2017 3F Q18 spaces a growing row widely).
     * Omitted: 10 mm. */
    gapMm: z.number().min(2).max(60).optional(),
    /** Hexagons with flat tops in columns sharing their sloping sides; odd columns sit half a hexagon lower
     * (Nov 2025 3F Q9). Cell x is the column, y the place in it. Omitted: pointed tops in rows. */
    hexagons: z.literal("flat").optional(),
  })
  .strict();
export const shapeSchema = z.object({ shape: z.enum(SHAPES), fill: z.enum(FILLS) }).strict();
export const repeatingSchema = z
  .object({
    mode: z.literal("repeating"),
    unit: z.array(shapeSchema).min(1).max(6),
    /** Places shown, unit after unit. */
    length: z.number().int().min(2).max(16),
    /** Places (from 0) printed as a dashed box; the shape is the hidden answer. */
    gaps: z.array(z.number().int().min(0).max(15)).max(16),
    /** Dashed boxes after the row for "what comes next?", their shapes hidden answers. */
    next: z.number().int().min(0).max(4),
    sizeMm: z.number().min(SHAPE_MM.min).max(SHAPE_MM.max),
  })
  .strict();
export const documentSchema = z
  .object({
    pattern: z.discriminatedUnion("mode", [growingSchema, repeatingSchema]),
    lines: z
      .enum(LINE_WEIGHTS)
      .transform((v) => (v === "bold" ? v : undefined))
      .optional(),
  })
  .strict();
export const envelopeSchema = z
  .object({ kind: z.literal("patterns"), schemaVersion: z.literal(1), rendererVersion: z.literal(RENDERER_VERSION), document: documentSchema, ...aboutShape })
  .strict();
export type Envelope = z.infer<typeof envelopeSchema>;
export type PatternDocument = Envelope["document"];
export type Growing = z.infer<typeof growingSchema>;
export type Repeating = z.infer<typeof repeatingSchema>;
export type Rule = z.infer<typeof ruleSchema>;
export type Cell = z.infer<typeof cell>;
export type Arm = z.infer<typeof armSchema>;

/* ---------- The rule ---------- */

type Shaded = Cell & { shade: "white" | "grey" };
/** The cells of pattern number n, from the rule. */
export function cellsOf(rule: Rule, n: number): Shaded[] {
  const out = new Map<string, Shaded>();
  const put = (x: number, y: number, s: "white" | "grey") => {
    const k = `${x},${y}`;
    if (!out.has(k)) out.set(k, { x, y, shade: s });
  };
  if (rule.type === "rectangle") {
    const c = rule.columns.a + rule.columns.b * n,
      r = rule.rows.a + rule.rows.b * n;
    for (let y = 0; y < r; y++) for (let x = 0; x < c; x++) put(x, y, rule.shade);
  } else {
    for (const c of rule.core) put(c.x, c.y, rule.coreShade);
    for (const a of rule.arms) {
      const len = a.start + a.grow * (n - 1);
      for (let j = 0; j < len; j++) put(a.from.x + a.dx * j, a.from.y + a.dy * j, a.shade);
    }
  }
  return [...out.values()];
}
/** How many tiles (or matchsticks, or dots) pattern number n has: what a pupil counts. */
export function countOf(p: Growing, n: number): number {
  const cells = cellsOf(p.rule, n);
  return p.tile === "matchstick" ? stickEdges(cells).length : cells.length;
}
/** The unique unit edges round a set of cells: a matchstick each. */
function stickEdges(cells: Cell[]): [number, number, number, number][] {
  const seen = new Set<string>(),
    out: [number, number, number, number][] = [];
  const add = (x1: number, y1: number, x2: number, y2: number) => {
    const k = `${x1},${y1},${x2},${y2}`;
    if (!seen.has(k)) {
      seen.add(k);
      out.push([x1, y1, x2, y2]);
    }
  };
  for (const c of cells) {
    add(c.x, c.y, c.x + 1, c.y);
    add(c.x, c.y + 1, c.x + 1, c.y + 1);
    add(c.x, c.y, c.x, c.y + 1);
    add(c.x + 1, c.y, c.x + 1, c.y + 1);
  }
  return out;
}

/* ---------- Validation ---------- */

export function validate(input: unknown): Envelope {
  const parsed = envelopeSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0],
      path = issue?.path ?? [];
    const leaf = path.at(-1);
    if (leaf === "tile") throw Error(`A growing pattern is made of ${TILES.join(", ")}.`);
    if (leaf === "shape") throw Error(`A repeating pattern uses ${SHAPES.join(", ")}.`);
    if (leaf === "cellMm") throw Error(`A tile is ${CELL_MM.min} to ${CELL_MM.max} mm.`);
    if (leaf === "sizeMm") throw Error(`A shape is ${SHAPE_MM.min} to ${SHAPE_MM.max} mm.`);
    if (path.includes("steps")) throw Error("Show 1 to 6 patterns, numbered 1 to 12.");
    if (leaf === "length") throw Error("A repeating pattern shows 2 to 16 places.");
    if (leaf === "caption") throw Error("The caption has at most 24 characters.");
    throw Error("This is not a supported patterns file (version 1 is supported).");
  }
  const e = parsed.data,
    p = e.document.pattern;
  if (p.mode === "growing") {
    const ns = p.steps.map((s) => s.n);
    if (new Set(ns).size !== ns.length) throw Error("Each pattern number appears once.");
    for (const s of p.steps) {
      const c = cellsOf(p.rule, s.n);
      if (!c.length) throw Error(`Pattern number ${s.n} has no tiles: change the rule.`);
      if (c.length > MAX_CELLS) throw Error(`Pattern number ${s.n} has ${c.length} tiles; at most ${MAX_CELLS} print.`);
    }
    p.caption = p.caption.trim();
    if (p.hexagons && p.tile !== "hexagon") throw Error("Flat hexagons need the hexagon tile.");
    if (p.drawGrid) {
      const W = p.drawGrid.columns * p.cellMm,
        H = p.drawGrid.rows * p.cellMm;
      for (const st of p.steps) {
        if (st.state !== "draw") continue;
        const z = patternSize(p, st.n);
        if (z.w > W + 1e-6 || z.h > H + 1e-6)
          throw Error(`Pattern number ${st.n} does not fit a ${p.drawGrid.columns} × ${p.drawGrid.rows} grid: use a larger grid.`);
      }
    }
  } else {
    if (new Set(p.gaps).size !== p.gaps.length) throw Error("Each gap appears once.");
    if (p.gaps.some((g) => g >= p.length)) throw Error(`Gaps are places 0 to ${p.length - 1}.`);
    p.gaps.sort((a, b) => a - b);
  }
  return e;
}
export const canonical = (e: Envelope) => JSON.stringify(validate(e));
export function parseFile(text: string) {
  if (text.length > 40000) throw Error("This editable file is too large.");
  return validate(JSON.parse(text));
}
export async function hash(e: Envelope) {
  return sha256Hex(canonical(e));
}
export const hasHidden = (e: Envelope) => {
  const p = e.document.pattern;
  return p.mode === "growing" ? p.steps.some((s) => s.state === "draw") : p.gaps.length > 0 || p.next > 0;
};

/* ---------- Building ---------- */

const envelopeOf = (pattern: PatternDocument["pattern"]): Envelope => validate({ kind: "patterns", schemaVersion: 1, rendererVersion: RENDERER_VERSION, document: { pattern } });
/** An L of squares growing by one on each arm (3, 5, 7 ...), patterns 1 to 3, and pattern 4 for pupils to draw. */
export function newGrowing(): Growing {
  return {
    mode: "growing",
    tile: "square",
    rule: {
      type: "arms",
      core: [{ x: 0, y: 0 }],
      coreShade: "grey",
      arms: [
        { from: { x: 1, y: 0 }, dx: 1, dy: 0, start: 1, grow: 1, shade: "white" },
        { from: { x: 0, y: 1 }, dx: 0, dy: 1, start: 1, grow: 1, shade: "white" },
      ],
    },
    steps: [...[1, 2, 3].map((n) => ({ n, state: "drawn" as const })), { n: 4, state: "draw" as const }],
    cellMm: CELL_MM.default,
    paper: "grid",
    caption: "Pattern number",
  };
}
export function newRepeating(): Repeating {
  return {
    mode: "repeating",
    unit: [
      { shape: "circle", fill: "white" },
      { shape: "square", fill: "grey" },
      { shape: "triangle", fill: "white" },
    ],
    length: 8,
    gaps: [4],
    next: 1,
    sizeMm: SHAPE_MM.default,
  };
}
export const create = () => envelopeOf(newGrowing());
export const createRepeating = () => envelopeOf(newRepeating());
export function setPattern(e: Envelope, update: (p: PatternDocument["pattern"]) => PatternDocument["pattern"] | void): Envelope {
  const n = structuredClone(e);
  const got = update(n.document.pattern);
  if (got) n.document.pattern = got;
  return validate(n);
}
export function setLines(e: Envelope, lines: "normal" | "bold"): Envelope {
  const n = structuredClone(e);
  if (lines === "bold") n.document.lines = "bold";
  else delete n.document.lines;
  return validate(n);
}

/* ---------- Views ---------- */

const REVEALED = new WeakSet<object>();
/**
 * The answers copy draws each "draw" pattern and fills each gap; with `mark` in the answer colour. Without `mark`
 * (a worked copy the teacher edits on) "draw" patterns become ordinary drawn patterns and gaps are filled.
 */
export function forView(e: Envelope, view: "pupil" | "answer", mark = false): Envelope {
  if (view === "pupil") return e;
  const n = structuredClone(e),
    p = n.document.pattern;
  if (mark) {
    REVEALED.add(p);
    return n;
  }
  if (p.mode === "growing") for (const s of p.steps) s.state = "drawn";
  else {
    p.length += p.next;
    p.gaps = [];
    p.next = 0;
  }
  return n;
}

/* ---------- Drawing ---------- */

const num = (v: number) => String(Math.round(v * 1000) / 1000);
const escText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const textWidth = (t: string, size = FONT) => [...t].reduce((a, c) => a + glyphAdvance(c), 0) * size;
const LINE = 0.35;
/** A repeating pattern's answer shapes: outlined in the answer colour, heavy enough to show round a black shape. */
const ANSWER_LINE = 0.7;
const MARGIN = 1;
const DEFAULT_GAP = 10;
const CAPTION_ROW = FONT * 2;
type Pt = [number, number];
const path = (pts: Pt[]) => `M${pts.map((p) => `${num(p[0])} ${num(p[1])}`).join("L")}Z`;

/** A pattern's bounding box in cells (hexagons sit in offset columns, a cell wide and HEX tall... see hexCentre). */
function bounds(cells: Cell[]) {
  const xs = cells.map((c) => c.x),
    ys = cells.map((c) => c.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs) + 1, y1: Math.max(...ys) + 1 };
}
/**
 * Hexagons (pointed top) sit in rows sharing their upright sides: a cell is a hexagon s wide (side to side), rows are
 * 1.5 R apart (R = s / sqrt 3) and odd rows sit half a hexagon to the right, so rows nest like a honeycomb.
 */
const hexR = (s: number) => s / Math.sqrt(3);
/** True when a flat-topped pattern mixes odd and even columns, so odd columns drop half a hexagon. */
const mixedColumns = (cells: Cell[]) => cells.some((c) => Math.abs(c.x) % 2 === 1) && cells.some((c) => Math.abs(c.x) % 2 === 0);
function patternSize(p: Growing, n: number) {
  const cells = cellsOf(p.rule, n),
    b = bounds(cells),
    s = p.cellMm;
  if (p.tile === "hexagon" && p.hexagons === "flat") {
    // Flat tops: a hexagon is s tall (side to side) and 2R wide; columns are 1.5 R apart.
    const w = (b.x1 - b.x0 - 1) * 1.5 * hexR(s) + 2 * hexR(s),
      h = (b.y1 - b.y0) * s + (mixedColumns(cells) ? s / 2 : 0);
    return { w, h, cells, b };
  }
  if (p.tile === "hexagon") {
    const odd = cells.some((c) => Math.abs(c.y) % 2 === 1) && cells.some((c) => Math.abs(c.y) % 2 === 0);
    const w = (b.x1 - b.x0) * s + (odd ? s / 2 : 0),
      h = (b.y1 - b.y0 - 1) * 1.5 * hexR(s) + 2 * hexR(s);
    return { w, h, cells, b };
  }
  return { w: (b.x1 - b.x0) * s, h: (b.y1 - b.y0) * s, cells, b };
}
function patternSvg(p: Growing, n: number, ink: string, answer: boolean): string {
  const { cells, b } = patternSize(p, n),
    s = p.cellMm,
    out: string[] = [];
  const fill = (sh: "white" | "grey") => (answer ? (sh === "grey" ? ANSWER_COLOUR : "white") : sh === "grey" ? SHADE : "white");
  const op = (sh: "white" | "grey") => (answer && sh === "grey" ? ' fill-opacity="0.45"' : "");
  // Rows go down the page as y grows upward in the rule: y = 0 is the bottom row.
  const X = (x: number) => (x - b.x0) * s,
    Y = (y: number) => (b.y1 - y - 1) * s;
  if (p.tile === "matchstick") {
    for (const [x1, y1, x2, y2] of stickEdges(cells)) {
      const ax = (x1 - b.x0) * s,
        ay = (b.y1 - y1) * s,
        bx = (x2 - b.x0) * s,
        by = (b.y1 - y2) * s,
        inset = s * 0.08;
      const ux = Math.sign(bx - ax),
        uy = Math.sign(by - ay);
      out.push(`<line x1="${num(ax + ux * inset)}" y1="${num(ay + uy * inset)}" x2="${num(bx - ux * inset)}" y2="${num(by - uy * inset)}" stroke="${ink}" stroke-width="${num(Math.max(0.6, s * 0.09))}" stroke-linecap="round"/>`);
      out.push(`<circle cx="${num(bx - ux * inset)}" cy="${num(by - uy * inset)}" r="${num(Math.max(0.5, s * 0.07))}" fill="${ink}"/>`);
    }
    return out.join("");
  }
  for (const c of cells) {
    if (p.tile === "square") out.push(`<rect x="${num(X(c.x))}" y="${num(Y(c.y))}" width="${num(s)}" height="${num(s)}" fill="${fill(c.shade)}"${op(c.shade)} stroke="${ink}" stroke-width="${LINE}"/>`);
    else if (p.tile === "dot") out.push(`<circle cx="${num(X(c.x) + s / 2)}" cy="${num(Y(c.y) + s / 2)}" r="${num(s * 0.18)}" fill="${ink}"/>`);
    else if (p.tile === "counter") out.push(`<circle cx="${num(X(c.x) + s / 2)}" cy="${num(Y(c.y) + s / 2)}" r="${num(s * 0.42)}" fill="${fill(c.shade)}"${op(c.shade)} stroke="${ink}" stroke-width="${LINE}"/>`);
    else if (p.hexagons === "flat") {
      const drop = mixedColumns(cells) && Math.abs(c.x) % 2 === 1 ? s / 2 : 0;
      const cx = (c.x - b.x0) * 1.5 * hexR(s) + hexR(s),
        cy = (b.y1 - 1 - c.y) * s + drop + s / 2;
      const pts: Pt[] = Array.from({ length: 6 }, (_, k) => [cx + hexR(s) * Math.cos((Math.PI / 3) * k), cy + hexR(s) * Math.sin((Math.PI / 3) * k)]);
      out.push(`<path d="${path(pts)}" fill="${fill(c.shade)}"${op(c.shade)} stroke="${ink}" stroke-width="${LINE}" stroke-linejoin="round"/>`);
    } else {
      // Odd rows sit half a hexagon right, only when the pattern mixes odd and even rows.
      const mixed = cells.some((d) => Math.abs(d.y) % 2 === 1) && cells.some((d) => Math.abs(d.y) % 2 === 0);
      const cx = (c.x - b.x0) * s + (mixed && Math.abs(c.y) % 2 === 1 ? s / 2 : 0) + s / 2,
        cy = (b.y1 - 1 - c.y) * 1.5 * hexR(s) + hexR(s);
      const pts: Pt[] = Array.from({ length: 6 }, (_, k) => [cx + hexR(s) * Math.cos((Math.PI / 3) * k - Math.PI / 2), cy + hexR(s) * Math.sin((Math.PI / 3) * k - Math.PI / 2)]);
      out.push(`<path d="${path(pts)}" fill="${fill(c.shade)}"${op(c.shade)} stroke="${ink}" stroke-width="${LINE}" stroke-linejoin="round"/>`);
    }
  }
  return out.join("");
}
/** The paper under a "draw" pattern: the answer's own size plus a cell all round (both copies the same size). */
function paperSvg(p: Growing, w: number, h: number): string {
  const s = p.cellMm,
    out: string[] = [];
  if (p.paper === "grid") {
    const lines: string[] = [];
    for (let x = 0; x <= w + 1e-6; x += s) lines.push(`M${num(x)} 0V${num(h)}`);
    for (let y = 0; y <= h + 1e-6; y += s) lines.push(`M0 ${num(y)}H${num(w)}`);
    out.push(`<path d="${lines.join("")}" fill="none" stroke="#9a9a9a" stroke-width="0.2"/>`);
  } else if (p.paper === "dots") {
    // Dots sit where a pattern's dots go: at cell centres.
    for (let x = s / 2; x < w; x += s) for (let y = s / 2; y < h; y += s) out.push(`<circle cx="${num(x)}" cy="${num(y)}" r="0.45" fill="#6b6b6b"/>`);
  }
  return out.join("");
}

function shapePath(kind: ShapeKind, x: number, y: number, s: number): string {
  const cx = x + s / 2,
    cy = y + s / 2,
    r = s / 2;
  const polar = (rr: number, deg: number): Pt => [cx + rr * Math.cos((deg * Math.PI) / 180), cy + rr * Math.sin((deg * Math.PI) / 180)];
  if (kind === "square") return path([[x + s * 0.06, y + s * 0.06], [x + s * 0.94, y + s * 0.06], [x + s * 0.94, y + s * 0.94], [x + s * 0.06, y + s * 0.94]]);
  if (kind === "triangle") return path([[cx, y + s * 0.04], [x + s * 0.98, y + s * 0.9], [x + s * 0.02, y + s * 0.9]]);
  if (kind === "star") return path(Array.from({ length: 10 }, (_, k) => polar(k % 2 ? r * 0.42 : r, -90 + 36 * k)));
  if (kind === "hexagon") return path(Array.from({ length: 6 }, (_, k) => polar(r, 60 * k)));
  if (kind === "heart")
    return `M${num(cx)} ${num(y + s * 0.92)}C${num(x - s * 0.15)} ${num(y + s * 0.45)} ${num(x + s * 0.18)} ${num(y - s * 0.05)} ${num(cx)} ${num(y + s * 0.28)}C${num(x + s * 0.82)} ${num(y - s * 0.05)} ${num(x + s * 1.15)} ${num(y + s * 0.45)} ${num(cx)} ${num(y + s * 0.92)}Z`;
  return `M${num(cx - r * 0.95)} ${num(cy)}A${num(r * 0.95)} ${num(r * 0.95)} 0 1 0 ${num(cx + r * 0.95)} ${num(cy)}A${num(r * 0.95)} ${num(r * 0.95)} 0 1 0 ${num(cx - r * 0.95)} ${num(cy)}Z`;
}
const FILL: Record<Fill, string> = { white: "white", grey: SHADE, black: "#1a1a1a" };

export type Placed = { n: number; state: "drawn" | "draw"; x: number; y: number; w: number; h: number; captionY: number };
export type Hit = { slot: "step" | "place"; index: number; x: number; y: number; width: number; height: number };

export function layout(e: Envelope) {
  const p = e.document.pattern,
    placed: Placed[] = [],
    hits: Hit[] = [],
    issues: string[] = [];
  if (p.mode === "repeating") {
    const s = p.sizeMm,
      gap = s * 0.35,
      count = p.length + p.next,
      w = count * s + (count - 1) * gap + (p.next ? gap : 0);
    for (let k = 0; k < count; k++) {
      const x = MARGIN + k * (s + gap) + (k >= p.length ? gap : 0);
      hits.push({ slot: "place", index: k, x, y: MARGIN, width: s, height: s });
    }
    if (w > PRINT_MM) issues.push(`The row is ${Math.round(w)} mm wide, over the ${PRINT_MM} mm print width. Show fewer places or use smaller shapes.`);
    return { width: w + MARGIN * 2, height: s + MARGIN * 2, placed, hits, issues, inner: w };
  }
  const sizes = p.steps.map((st) => {
    const z = patternSize(p, st.n);
    // A "draw" pattern's paper is its answer plus a cell all round, so pupils have room and both copies match.
    if (st.state === "draw" && p.drawGrid) return { w: p.drawGrid.columns * p.cellMm, h: p.drawGrid.rows * p.cellMm };
    return st.state === "draw" ? { w: z.w + 2 * p.cellMm, h: z.h + 2 * p.cellMm } : { w: z.w, h: z.h };
  });
  const captioned = !!p.caption,
    GAP = p.gapMm ?? DEFAULT_GAP;
  // Rows wrap at the page width; patterns in a row stand on one base line, as on the paper.
  const rows: number[][] = [];
  let row: number[] = [],
    w = 0;
  sizes.forEach((z, k) => {
    const cw = Math.max(z.w, captioned ? textWidth(`${p.caption} ${p.steps[k].n}`) : 0);
    if (row.length && w + GAP + cw > ROW_MM) {
      rows.push(row);
      row = [];
      w = 0;
    }
    w += (row.length ? GAP : 0) + cw;
    row.push(k);
  });
  rows.push(row);
  const cellW = (k: number) => Math.max(sizes[k].w, captioned ? textWidth(`${p.caption} ${p.steps[k].n}`) : 0);
  const widths = rows.map((r) => r.reduce((a, k, j) => a + cellW(k) + (j ? GAP : 0), 0));
  const inner = Math.max(...widths);
  let y = MARGIN;
  rows.forEach((r, ri) => {
    const tall = Math.max(...r.map((k) => sizes[k].h));
    let x = MARGIN + (inner - widths[ri]) / 2;
    for (const k of r) {
      const cw = cellW(k),
        z = sizes[k],
        px = x + (cw - z.w) / 2,
        py = y + tall - z.h;
      placed.push({ n: p.steps[k].n, state: p.steps[k].state, x: px, y: py, w: z.w, h: z.h, captionY: y + tall + CAPTION_ROW * 0.72 });
      hits.push({ slot: "step", index: k, x: px, y: py, width: z.w, height: z.h });
      x += cw + GAP;
    }
    y += tall + (captioned ? CAPTION_ROW : 2) + (ri < rows.length - 1 ? 6 : 0);
  });
  if (inner > PRINT_MM) issues.push(`The patterns are ${Math.round(inner)} mm wide, over the ${PRINT_MM} mm print width. Use smaller tiles.`);
  return { width: inner + MARGIN * 2, height: y + MARGIN, placed, hits, issues, inner };
}
export const exportIssue = (e: Envelope) => layout(e).issues[0] ?? null;
export function warnings(e: Envelope): string[] {
  const out: string[] = [];
  const g = layout(e),
    p = e.document.pattern;
  if (g.inner > ROW_MM) out.push(`The row is ${Math.round(g.inner)} mm wide, wider than an A4 page's ${ROW_MM} mm. Nothing is shrunk: use smaller tiles or fewer patterns.`);
  if (p.mode === "growing" && p.tile === "dot" && p.steps.some((s) => s.state === "draw") && p.paper === "grid") out.push("Dots are usually drawn on dotty paper: set Paper to dots.");
  if (p.mode === "repeating" && p.length < p.unit.length * 2) out.push("Show the unit at least twice, so pupils can see it repeat.");
  return out;
}

/** Where a "draw" pattern's answer sits on its paper: a cell in from the corner, or in the middle of a fixed grid,
 * moved to whole cells so square tiles land on the grid lines. */
function answerOffset(p: Growing, pl: Placed) {
  if (!p.drawGrid) return { x: p.cellMm, y: p.cellMm };
  const z = patternSize(p, pl.n),
    s = p.cellMm;
  return { x: Math.floor((pl.w - z.w) / 2 / s + 1e-9) * s, y: Math.floor((pl.h - z.h) / 2 / s + 1e-9) * s };
}
export function renderSvg(e: Envelope): string {
  const p = e.document.pattern,
    g = layout(e),
    marked = REVEALED.has(p),
    out: string[] = [`<rect width="${num(g.width)}" height="${num(g.height)}" fill="white"/>`];
  let label: string;
  if (p.mode === "repeating") {
    const s = p.sizeMm;
    g.hits.forEach((h) => {
      const k = h.index,
        u = p.unit[k % p.unit.length],
        hidden = p.gaps.includes(k) || k >= p.length;
      if (hidden) {
        out.push(`<rect x="${num(h.x)}" y="${num(h.y)}" width="${num(s)}" height="${num(s)}" fill="none" stroke="black" stroke-width="0.3" stroke-dasharray="1.2 0.8"/>`);
        // The answer keeps its real shade (white, grey or black), so a pattern that changes only by shade still has
        // one answer; the answer-colour outline, a little heavier than the row's, shows it is the answer.
        if (marked) out.push(`<path d="${shapePath(u.shape, h.x + s * 0.12, h.y + s * 0.12, s * 0.76)}" fill="${FILL[u.fill]}" stroke="${ANSWER_COLOUR}" stroke-width="${ANSWER_LINE}" stroke-linejoin="round"/>`);
      } else out.push(`<path d="${shapePath(u.shape, h.x, h.y, s)}" fill="${FILL[u.fill]}" stroke="black" stroke-width="${LINE}" stroke-linejoin="round"/>`);
    });
    label = `Repeating pattern of ${p.unit.map((u) => `${u.fill} ${u.shape}`).join(", ")}; ${p.length} places shown, ${p.gaps.length} gaps, ${p.next} to continue`;
  } else {
    for (const pl of g.placed) {
      const cx = pl.x + pl.w / 2;
      if (pl.state === "draw") {
        out.push(`<g transform="translate(${num(pl.x)} ${num(pl.y)})">${paperSvg(p, pl.w, pl.h)}</g>`);
        const at = answerOffset(p, pl);
        if (marked) out.push(`<g transform="translate(${num(pl.x + at.x)} ${num(pl.y + at.y)})">${patternSvg(p, pl.n, ANSWER_COLOUR, true)}</g>`);
      } else out.push(`<g transform="translate(${num(pl.x)} ${num(pl.y)})">${patternSvg(p, pl.n, "black", false)}</g>`);
      if (p.caption) out.push(`<text x="${num(cx)}" y="${num(pl.captionY)}" font-family="${FAMILY}" font-size="${num(FONT)}" text-anchor="middle" fill="black">${escText(`${p.caption} ${pl.n}`)}</text>`);
    }
    label = `Growing pattern of ${p.tile}s: ${p.steps.map((s) => (s.state === "draw" ? `pattern ${s.n} to draw` : `pattern ${s.n}`)).join(", ")}`;
  }
  return boldLines(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${num(g.width)}mm" height="${num(g.height)}mm" viewBox="0 0 ${num(g.width)} ${num(g.height)}" role="img" aria-label="${escText(label)}">${out.join("")}</svg>`,
    e.document.lines,
  );
}

/* ---------- Editor links ---------- */

export const MAX_LINK_LENGTH = 16_000;
export const LINK_PREFIX = "#patterns=";
export const linkHash = (e: Envelope) => LINK_PREFIX + toBase64Url(canonical(e));
export function editorLink(e: Envelope, base: string): string | null {
  const url = new URL(base);
  url.pathname = url.pathname.replace(/(\/tools(\/[^/]*)?)?\/?$/, "/") + "tools/patterns";
  url.search = "";
  url.hash = linkHash(e);
  return url.href.length <= MAX_LINK_LENGTH ? url.href : null;
}
export function decodeLinkHash(hashText: string): Envelope {
  if (!hashText.startsWith(LINK_PREFIX) || !/^[A-Za-z0-9_-]+$/.test(hashText.slice(LINK_PREFIX.length)) || hashText.length > MAX_LINK_LENGTH)
    throw Error("This is not a supported patterns link. Open an editable file instead.");
  try {
    const binary = atob(hashText.slice(LINK_PREFIX.length).replaceAll("-", "+").replaceAll("_", "/"));
    return parseFile(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
  } catch {
    throw Error("This patterns link could not be read. Open an editable file instead.");
  }
}
