import * as m from "../../../pattern-core/src/index";
import * as mi from "../../../pattern-core/src/interchange";
export const patternsConfig = {
  kind: "patterns" as const,
  name: "patterns",
  schema: m.envelopeSchema,
  createInput: mi.createSchema,
  revision: mi.revisionSchema,
  capabilities: {
    schemaVersions: [1],
    rendererVersions: [m.RENDERER_VERSION],
    modes: ["growing", "repeating"],
    tiles: m.TILES,
    shapes: m.SHAPES,
    fills: m.FILLS,
    rules: ["arms (a core of cells plus arms that grow by a fixed number each pattern: linear)", "rectangle (columns a + b n by rows c + d n: quadratic when both grow)"],
    patternsShown: [1, 6],
    patternNumbers: [1, 12],
    maximumTiles: m.MAX_CELLS,
    tileMm: m.CELL_MM,
    shapeMm: m.SHAPE_MM,
    papers: ["grid", "dots", "none"],
    examples: mi.exampleIds,
    maximumRevisionOperations: 40,
    revisionOperations: mi.operationSchema.options.map((o) => o.shape.op.value),
    outputView: "pupil (default) or explicitly requested answer; source JSON and hash keep saved pupil visibility",
    hiddenAnswers: 'A step with state "draw" prints blank paper (grid, dots or space) for pupils and the pattern only on the answers copy (red). Repeating-pattern gaps and next boxes print as dashed boxes; their shapes show only on the answers copy.',
    creation: "spec or envelope; omit both for an L of squares, patterns 1 to 3 and pattern 4 to draw on a grid",
  },
  createDescription:
    'Create growing patterns ("Pattern number 1, 2, 3 ... draw Pattern number 4") and repeating patterns of shapes, as Edexcel draws them (June 2022 1F Q9 grey and white squares, June 2026 3F Q7 dots, Nov 2017 3F Q18 counters, Nov 2025 3F Q9 hexagons, matchsticks) and Entry Level repeating patterns. Supply exact envelope OR spec:{example?|pattern?, lines?, worked?}. example: grey-white-squares, draw-pattern-4, grey-border-draw, dot-pattern, counter-pattern, hexagon-pattern, matchstick-squares, tile-cross, rectangle-quadratic, what-comes-next, fill-the-gap. pattern: {mode:"growing", tile: square|dot|counter|hexagon|matchstick, rule:{type:"arms", core:[{x,y}], coreShade: white|grey, arms:[{from:{x,y}, dx -1..1, dy -1..1, start, grow, shade}]} | {type:"rectangle", columns:{a,b}, rows:{a,b}, shade}, steps:[{n, state: drawn|draw}] (1-6), cellMm?, paper?: grid|dots|none, caption? (default "Pattern number"), drawGrid?:{columns,rows} (fixed paper for every draw pattern, e.g. 12 × 7), gapMm? (space between patterns, default 10), hexagons?: "flat" (flat tops in columns)} | {mode:"repeating", unit:[{shape, fill}] (1-6), length 2-16, gaps?:[places from 0], next? 0-4, sizeMm?}. y grows upward (y = 0 is the bottom row). outputView pupil (default) or answer. Never count, continue or draw for pupils.',
  reviseDescription:
    "Revise patterns atomically using envelope, baseHash:contentHash and max 40 operations. set_pattern {pattern} (replaces the whole pattern, as in create); set_steps {steps} (growing); set_gaps {gaps, next?} (repeating); set_settings {settings:{lines?}}. outputView pupil|answer affects artwork only.",
};
