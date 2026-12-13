import { CELL_MM, RENDERER_VERSION, forView, validate, type Arm, type Envelope, type Growing, type Repeating, type Rule } from "./index";

const env = (pattern: Growing | Repeating): Envelope => validate({ kind: "patterns", schemaVersion: 1, rendererVersion: RENDERER_VERSION, document: { pattern } });
const finish = (e: Envelope, worked: boolean) => (worked ? forView(e, "answer") : e);
const arm = (x: number, y: number, dx: number, dy: number, start: number, grow: number, shade: "white" | "grey" = "white"): Arm => ({ from: { x, y }, dx, dy, start, grow, shade });
const steps = (drawn: number[], draw: number[] = []) => [...drawn.map((n) => ({ n, state: "drawn" as const })), ...draw.map((n) => ({ n, state: "draw" as const }))];
function growing(tile: Growing["tile"], rule: Rule, st: Growing["steps"], extra: Partial<Growing> = {}): Growing {
  return { mode: "growing", tile, rule, steps: st, cellMm: CELL_MM.default, paper: "grid", caption: "Pattern number", ...extra };
}

/**
 * Editable starting points, each from a real question: Edexcel GCSE growing patterns (June 2022 1F Q9 grey and white
 * squares; Mock Set 1 3F Q5 and Mock Set 8 1F Q13 draw pattern 4 on a grid; June 2026 3F Q7 dots; Nov 2017 3F Q18
 * counters; Nov 2025 3F Q9 hexagons; June 2017 1F Q11 tiles; matchstick squares) and Entry Level repeating patterns
 * (what comes next, fill the gap). Patterns to draw and gaps stay blank for pupils.
 */
export const examples: { id: string; title: string; note: string; make: (worked: boolean) => Envelope }[] = [
  {
    id: "grey-white-squares",
    title: "Grey and white squares",
    note: "A grey square with white squares growing on both sides (June 2022 1F Q9 form): 3, 5, 7 squares.",
    make: (w) => finish(env(growing("square", { type: "arms", core: [{ x: 0, y: 0 }], coreShade: "grey", arms: [arm(-1, 0, -1, 0, 1, 1), arm(1, 0, 1, 0, 1, 1)] }, steps([1, 2, 3]))), w),
  },
  {
    id: "draw-pattern-4",
    title: "Draw Pattern number 4 on the grid",
    note: "An L of squares growing by one on each arm; pattern 4 is a blank grid for pupils (Mock Set 8 1F Q13 form).",
    make: (w) => finish(env(growing("square", { type: "arms", core: [{ x: 0, y: 0 }], coreShade: "grey", arms: [arm(1, 0, 1, 0, 1, 1), arm(0, 1, 0, 1, 1, 1)] }, steps([1, 2, 3], [4]))), w),
  },
  {
    id: "grey-border-draw",
    title: "Grey squares and white squares, draw the next",
    note: "A row of white squares with a grey square above each end (Mock Set 1 3F Q5 form); pupils draw pattern 4.",
    make: (w) =>
      finish(env(growing("square", { type: "arms", core: [{ x: 0, y: 1 }], coreShade: "grey", arms: [arm(0, 0, 1, 0, 2, 1), arm(1, 1, 1, 0, 0, 0, "grey")] }, steps([1, 2, 3], [4]))), w),
  },
  {
    id: "dot-pattern",
    title: "Dot pattern",
    note: "Dots in a growing T (June 2026 3F Q7 form): 4, 7, 10 dots; pattern 4 to draw on dotty paper.",
    make: (w) => finish(env(growing("dot", { type: "arms", core: [{ x: 0, y: 2 }], coreShade: "white", arms: [arm(-1, 2, -1, 0, 1, 1), arm(1, 2, 1, 0, 1, 1), arm(0, 1, 0, -1, 1, 1)] }, steps([1, 2, 3], [4]), { paper: "dots" })), w),
  },
  {
    id: "counter-pattern",
    title: "Counters",
    note: "Grey and white counters in two rows (Nov 2017 3F Q18 form): 2n + 1 counters.",
    make: (w) => finish(env(growing("counter", { type: "arms", core: [{ x: 0, y: 0 }], coreShade: "grey", arms: [arm(1, 0, 1, 0, 1, 1), arm(1, 1, 1, 0, 1, 1)] }, steps([1, 2, 3]), { cellMm: 8 })), w),
  },
  {
    id: "hexagon-pattern",
    title: "Hexagons",
    note: "Regular hexagons joined side to side in a growing row (Nov 2025 3F Q9 form): 1, 2, 3 hexagons.",
    make: (w) => finish(env(growing("hexagon", { type: "arms", core: [{ x: 0, y: 0 }], coreShade: "white", arms: [arm(1, 0, 1, 0, 0, 1)] }, steps([1, 2, 3]), { cellMm: 9 })), w),
  },
  {
    id: "matchstick-squares",
    title: "Matchstick squares",
    note: "Squares made from sticks in a row: 4, 7, 10 sticks.",
    make: (w) => finish(env(growing("matchstick", { type: "arms", core: [{ x: 0, y: 0 }], coreShade: "white", arms: [arm(1, 0, 1, 0, 0, 1)] }, steps([1, 2, 3]), { cellMm: 10 })), w),
  },
  {
    id: "tile-cross",
    title: "Tile cross",
    note: "A grey tile with white tiles growing on four sides (June 2017 1F Q11 form): 5, 9, 13 tiles.",
    make: (w) =>
      finish(env(growing("square", { type: "arms", core: [{ x: 0, y: 0 }], coreShade: "grey", arms: [arm(1, 0, 1, 0, 1, 1), arm(-1, 0, -1, 0, 1, 1), arm(0, 1, 0, 1, 1, 1), arm(0, -1, 0, -1, 1, 1)] }, steps([1, 2, 3]), { cellMm: 6 })), w),
  },
  {
    id: "rectangle-quadratic",
    title: "Growing rectangles (quadratic)",
    note: "Rectangles n by (n + 1): 2, 6, 12 squares, a quadratic sequence for Y10.",
    make: (w) => finish(env(growing("square", { type: "rectangle", columns: { a: 1, b: 1 }, rows: { a: 0, b: 1 }, shade: "white" }, steps([1, 2, 3]), { cellMm: 6 })), w),
  },
  {
    id: "what-comes-next",
    title: "What comes next? (Entry Level)",
    note: "Circle, square, circle, square ... with two boxes for the next shapes.",
    make: (w) => finish(env({ mode: "repeating", unit: [{ shape: "circle", fill: "white" }, { shape: "square", fill: "grey" }], length: 6, gaps: [], next: 2, sizeMm: 14 }), w),
  },
  {
    id: "fill-the-gap",
    title: "Fill the gap (Entry Level)",
    note: "A three-shape repeat with two gaps to fill.",
    make: (w) =>
      finish(
        env({ mode: "repeating", unit: [{ shape: "star", fill: "black" }, { shape: "heart", fill: "white" }, { shape: "triangle", fill: "grey" }], length: 9, gaps: [4, 7], next: 0, sizeMm: 14 }),
        w,
      ),
  },
];

export const plainSets: { id: string; title: string; note: string; make: () => Envelope }[] = [
  { id: "plain-growing", title: "Growing pattern", note: "Squares growing by one each time; change the tile, the rule and which patterns to draw.", make: () => examples[1].make(false) },
  { id: "plain-repeating", title: "Repeating pattern", note: "A repeat of shapes with a gap and a next box.", make: () => examples[9].make(false) },
];
