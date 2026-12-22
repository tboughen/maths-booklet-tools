/**
 * Connector guidance for each diagram family: the limits, options and operation notes that
 * diagram_capabilities returns on request. Kept out of tools/list so a chat only pays for the
 * families it uses. Only the MCP service imports this module.
 */
import { z } from "zod";
import { DIAGRAM_KINDS, FAMILIES, type DiagramKind } from "./registry";
import { SPEC_FIELD_DOCS } from "./field-docs";
import * as graph from "../../graph-core/src/interchange";
import * as ratio from "../../ratio-table-core/src/interchange";
import * as ci from "../../cuboid-core/src/interchange";
import * as cuboid from "../../cuboid-core/src/index";
import * as valueSchema from "../../value-graph-core/src/schema";
import * as line from "../../number-line-core/src/index";
import * as venn from "../../venn-core/src/index";
import * as vi from "../../venn-core/src/interchange";
import { algebraConfig } from "./guides/algebra";
import { barConfig } from "./guides/bar";
import { chartConfig } from "./guides/chart";
import { treeConfig } from "./guides/probability-tree";
import { frequencyTreeConfig } from "./guides/frequency-tree";
import { twoWayTableConfig } from "./guides/two-way-table";
import { ftConfig } from "./guides/factor-tree";
import { wmConfig } from "./guides/written-method";
import { fmConfig } from "./guides/function-machine";
import { bmConfig } from "./guides/bubble-method";
import { poConfig } from "./guides/probability-objects";
import { moneyConfig } from "./guides/money";
import { earlyNumberConfig } from "./guides/early-number";
import { fractionShapesConfig } from "./guides/fraction-shapes";
import { patternsConfig } from "./guides/patterns";
import { calculatorDisplayConfig } from "./guides/calculator-display";
import { measuresConfig } from "./guides/measures";
import { mapConfig } from "./guides/map";
import { netsConfig } from "./guides/nets";
import { atConfig } from "./guides/algebra-tiles";
import { ssConfig } from "./guides/sample-space";
import { triangleConfig } from "./guides/triangle";
import { constructionConfig } from "./guides/construction";
import { elevationsConfig } from "./guides/elevations";
import { anglesConfig } from "./guides/angles";
import { areaConfig } from "./guides/area";
import { figuresConfig } from "./guides/figures";
import { solidsConfig } from "./guides/solids";

export interface FamilyGuide {
  /** Limits, versions and option lists. */
  capabilities: Record<string, unknown>;
  /** How to write create_diagram's spec for this family. */
  create: string;
  /** The revise_diagram operations and their rules. */
  revise: string;
}

const graphGuide: FamilyGuide = {
  capabilities: {
    rendererVersion: graph.RENDERER_VERSION,
    objects: ["point", "segment", "line", "polygon", "region", "image", "curve", "reading", "circle", "function", "tangent", "strips"],
    transformations: ["translate", "reflect", "rotate", "enlarge"],
    segmentArrows: ["end", "middle"],
    polygonVertices: [3, 12],
    unitsPerSquare: "any positive scale per 1 cm square, such as 0.5, 1, 2, 5, 10, 20, 25, 50; minutes for time axes",
    commonUnitsPerSquare: [0.5, 1, 2, 5, 10, 20, 25, 50],
    axisOptions: ["origin", "labelEvery (1-26)", "numbersHidden: true", "format: number | time", "title (\\n line breaks, *italic*)", "titleAbove: true (y only, title above the axis)", "name (one letter)", "numbers: [{at, text?}] (chosen numbers only)"],
    grids: ["1cm", "5mm", "2mm", "none"],
    axesHidden: "true: a plain grid, no axes",
    originLabels: ["0", "O"],
    originPositions: ["below-left", "below-right", "above-left", "above-right"],
    squareMm: [4, 20],
    fineGrid: "fineMm (fine pitch, 2-10 parts of the square); gridWeights 2 (fine + square lines) or 1 (one weight)",
    lines: ["normal", "bold"],
    objectNames: "A, B, P′, L, L1, L2 (capital letter, optional prime, optional subscript number)",
    squares: { x: [2, 18], y: [2, 26] },
    maximumObjects: 50,
    maximumRequestBytes: graph.MAX_REQUEST_BYTES,
    defaultAxes: {
      x: { negativeSquares: 5, positiveSquares: 5, unitsPerSquare: 1 },
      y: { negativeSquares: 5, positiveSquares: 5, unitsPerSquare: 1 },
    },
    revisionOperations: ["add_object", "replace_object", "remove_object", "set_axes", "set_label", "set_grid", "set_lines", "set_name", "set_texts", "set_caption"],
  },
  create:
    "One-centimetre grid squares with points, segments, straight lines, shapes and their images, vectors, graphs through points (straight pieces or smooth), reading lines, equation curves (quadratic, cubic, k/x, exponential, sin/cos/tan in degrees) and shaded inequality regions (a table of values with its plotted graph is Plotting quadratics). spec is {schemaVersion?:1, axes, grid?, axesHidden?, originLabel?, lines?:normal|bold, objects} (lines bold makes the axes and plotted lines 1.5 times as heavy; the grid keeps its weight): supply exact square counts and scales. Fractions such as 1/2 are supported. Keep equationVisible false unless the user explicitly asks to print, show or label the equation; plotting y = 2x + 1 alone gives an unlabelled line. A point, segment end or line may sit anywhere, including off the grid, for example a deliberate non-perfect point in a spot-the-mistake question: coordinates need not be on grid lines or crossings (e.g. {x:3,y:2.6}); only parts inside the axes are drawn. " +
    "Edexcel style: originLabel \"O\" prints an italic O; name:\"L\" (or \"L1\", \"L2\") prints a bold line name beside the line; a point with name:\"A\" prints an italic A beside its cross. Names never reveal answers, so add them only when the question names the object. " +
    "Hidden answers: answerOnly:true on a point, segment or line draws it in the answer colour only on the answers copy (outputView answer, or a worksheet's answers view); the pupil copy keeps the grid blank. Use it for the line or shape a pupil is asked to draw; ask for outputView answer only when the user wants the answers copy. " +
    "Transformations: {kind:\"polygon\", vertices:[{x,y},...] (3 to 12 corners in order; it closes itself), shaded?:true, name?:\"A\"} draws a closed shape; its name prints upright in the middle of the shape, as exam papers label shapes. For \"Reflect shape A\" give the image with answerOnly:true, so the pupil copy shows only A. An image is drawn only when asked for: {kind:\"image\", of:<earlier polygon id>, transformation} saves the exact image as an ordinary polygon; rays:true on an enlargement adds dashed rays from the centre. Mark a centre as a named point (a cross) and a mirror line as a line. Foundation questions often print the shape on a plain grid: axesHidden:true hides the axes, numbers and origin; axes still set the grid's squares and objects still sit on its crossings. " +
    "Vectors: a segment takes arrow \"middle\" or \"end\", pointing from start to end. " +
    "Gradient: a segment or line takes gradientTriangle {x, run, labels?} - dashed horizontal and vertical legs from the line at x, run squares across (negative runs go left) and up or down to the line again. labels \"values\" prints the run and rise; \"blank\" leaves dotted spaces on the pupil copy and prints the values in pink on the answers copy; omit labels for bare legs. Choose x and run so the rise is a whole number and the triangle stays on the grid (a warning says if not). Not for vertical or horizontal lines. " +
    "Real-life graphs: each axis takes unitsPerSquare (any positive scale per 1 cm square, e.g. 5, 10, 25), origin (value where the axes cross), labelEvery (number every nth 1 cm line), format \"time\" (values are minutes after midnight, printed 12 00) and title (words and unit, e.g. \"Distance from home (km)\", replacing the italic letter; y titleAbove:true prints it above the axis, Edexcel style, so a graph beside a table stays narrow). grid \"2mm\" or \"5mm\" adds a fine grid inside heavier 1 cm lines; points and line ends may sit on fine lines. An axis name such as \"t\" prints that italic letter at the arrow, with the title too. A travel or real-life graph is one {kind:\"curve\", points:[...]} (straight pieces; smooth:true for a curve such as a velocity-time graph). {kind:\"reading\", at, read:\"y\"|\"x\"|\"both\"} draws dashed reading lines to the axes with a head where the value is read; answerOnly:true for a worked answer. {kind:\"tangent\", of:<curve id>, x, run?, gradientTriangle?} adds a tangent segment touching that curve at x (run = x units each side, default 2 squares); {kind:\"strips\", of, from, to, count 1-10, shaded?} adds trapezium strips under it, saved as shapes. {kind:\"function\", equation:{family, ...}, from?, to?} draws an exact equation curve, for graphical solving with lines and readings, tangents, strips or graph transformations (several curves); for trig graphs set the x-axis unitsPerSquare to e.g. 30 or 45. tangent and strips also take an equation curve. {kind:\"circle\", centre, radius} draws x² + y² = r² style circles (radius in x units; dashed allowed). " +
    "Sketch questions: grid \"none\" draws sketch axes (no grid, no axis numbers, just the axes with x, y and, with originLabel \"O\", an italic O). Squares still set the size and scale. A segment or line takes labels: up to 4 {at:{x,y}, text, side?} short texts such as \"3\", \"-2\" (printed −2) or \"(0, 3)\" beside a point, usually where it crosses an axis; side defaults to the free corner left of the y-axis or below the x-axis. Labels follow the line's answerOnly, so a sketch answer is a line with answerOnly:true and its intercept labels, and the pupil copy is blank axes. " +
    "Inequality regions: {kind:\"region\", inequalities:[\"y > 2x - 1\",\"x <= 3\",\"y >= 0\"], shade:\"wanted\"|\"unwanted\", boundaries:true, name:\"R\"} shades the region (light grey) and draws each boundary across the grid, dashed for < and >, solid for <= and >=; ranges like \"-2 < x <= 3\" count as two. shade unwanted shades the rest and leaves the region clear. A \"shade the region\" question is answerOnly:true so the pupil copy stays unshaded; give the boundary lines as separate line objects (with boundaries:false on the region) when the question already draws them. " +
    "Exam layout: squareMm 8 prints 8 mm squares (type keeps its size); axis numbersHidden:true prints no numbers (a histogram with no frequency density scale); titles take \\n and *t* italic (\"Frequency\\ndensity\", \"Time (*t* seconds)\"); originPosition moves the O (below-right, above-left...); halos:false drops the white boxes and outlines behind text; nameStyle bold|italic|upright overrides a name's style; a point takes nameSide and coordinatesSide (name above, coordinates below) and marker:\"none\" (a named grid point, no cross); axis numbers:[{at, text?}] prints only chosen numbers; grid \"2mm\" with squareMm 20, fineMm 2, gridWeights 2 is 2 mm paper in 2 cm squares; grid \"5mm\", gridWeights 1 a plain 5 mm grid; equation {family:\"sum\", terms:[...]} adds 2-4 curves (y = x² + 1/x); texts [{at, text, side?, style?: italic|bold, answerOnly?}] prints free text such as a curve's label (*x* italic, **B** bold); caption prints one line under the graph. Labels and texts may sit past the grid's edge; the artwork widens to hold them. " +
    "Example travel graph 12 00 to 14 30, 0 to 30 km: axes {x:{negativeSquares:0,positiveSquares:15,unitsPerSquare:10,origin:720,labelEvery:3,format:\"time\",title:\"Time of day\"}, y:{negativeSquares:0,positiveSquares:6,unitsPerSquare:5,labelEvery:2,title:\"Distance from home (km)\"}}, grid \"2mm\", segments in minutes and km such as {kind:\"segment\",start:{x:720,y:0},end:{x:765,y:25}}.",
  revise:
    "Operations apply atomically. replace_object keeps the ID (use it to change a line's labels); set_label shows, hides or moves a line equation; set_axes sets both axes (include every axis option you want to keep); set_grid {grid?, axesHidden?, originLabel?} changes the grid, hides or shows the axes, or changes the origin mark; set_lines {lines: normal|bold} sets the line weight; set_grid also takes originPosition, squareMm (null restores the default), fineMm, gridWeights (null removes) and halos; set_texts {texts} replaces every free text ([] removes them); set_caption {caption|null}; set_name {id, name?: string|null, position?: {x,y}|null} names, renames, unnames or moves an object's printed name. add_object with {kind:\"image\", of, transformation} adds the exact image of an existing polygon (and its rays); the image does not follow later edits to the original; replace_object on an image also removes its old rays. Keep label visibility, names, axis settings and unchanged objects unless asked. A human editable JSON with a legacy font converts to the portable print font with a warning.",
};

const ratioGuide: FamilyGuide = {
  capabilities: {
    rendererVersions: [ratio.RATIO_RENDERER_VERSION],
    styleProfile: ratio.RATIO_STYLE_PROFILE,
    /** Defaults, not limits: a bare create gives two columns. */
    columns: 2,
    rendererVersion: ratio.RATIO_RENDERER_VERSION,
    supportedColumns: [1, 2, 3],
    rows: { minimum: 1, maximum: 6 },
    cellKinds: ["number", "empty", "answer-line", "hidden"],
    headingDirections: ["right", "up", "down", "none"],
    compactSpec: { columns: "heading strings up to 16 characters, optionally ending in → ↑ ↓ (no arrow for plain x | y); units such as Time (min), Speed (m/s) or °C widen the column; x^2 or x² and x^3 print a superscript, 1/x and 1/x^2 a stacked fraction", table: "rows of cell strings: 3, -1/2, \"\", _, [3], [3]_", steps: "\"\", × 2, ÷ 2, [÷ 2]; prefix left: or right: for one side only (two columns)" },
    sizes: ["standard", "large"],
    lines: ["normal", "bold"],
    modes: ["simple", "annotated"],
    maximumRequestBytes: ratio.RATIO_MAX_REQUEST_BYTES,
    maximumRevisionOperations: 20,
    numberLimits: ratio.NUMBER_LIMITS,
    revisionOperations: ratio.ratioOperationSchema.options.map((o) => o.shape.op.value),
  },
  create:
    "Lesson-style ratio table with 1-6 rows and 1-3 columns; omit spec for a blank two-column table with two empty rows. Every table is schemaVersion 2 / ratio-2; spec.schemaVersion may be omitted. Each row has one explicit cell per column: {kind:number,value:string}, {kind:empty}, {kind:answer-line} or {kind:hidden,value,line?} (a saved answer: blank, or an answer line with line:true, in the pupil copy; printed in the answer colour only in the answers copy, outputView answer). A transition with hidden:true prints its operation only in the answers copy; pupils get an answer line beside the arrow. Row IDs default to row-1, row-2. A transition between adjacent rows applies one operation to every column. mode annotated shows the curved arrows and factors; simple hides them. Default headings x → and y ↑; direction is right, up, down or none. For a gradient always head the y column y ↑: a line going down has a negative y movement (5 down to 1 is -4), so the table reads 2 | -4, then ÷ 2, giving 1 | -2, the gradient. Never use y ↓ for a gradient. Compact form for booklets and worksheets with many tables, instead of headings/rows/transitions: {columns:[\"x →\",\"y ↑\"], table:[[\"2\",\"-4\"],[\"1\",\"[-2]\"]], steps:[\"[÷ 2]\"]}. A cell is \"3\", \"-1/2\", \"2 1/2\" (a mixed number), \"\" (empty), \"_\" (answer line), \"[3]\" (hidden answer) or \"[3]_\" (hidden answer on an answer line); a step is \"\" (none), \"× 2\" or \"÷ 2\", in brackets to hide it; any step turns the arrows on. Faded tables: \"[x →]\" (hidden:true) hides a heading for pupils; answerOnly:true prints the table on the answers copy only. Numbers (cells, hidden answers and factors) are integers, decimals (up to 6 places), fractions such as 5/2, or mixed numbers such as \"2 1/2\" or \"2½\" (saved as \"2 1/2\"; the fraction part is less than 1). Fractions always print stacked; a mixed number prints the whole number beside a stacked fraction. Write the number in the form pupils should see: 5/2 stays improper and 2 1/2 stays mixed. Keep unanswered cells even when the answer is calculable.",
  revise:
    'Each operation is {op,...}: add_column {heading:{text,italic,direction,hidden?}}; remove_column {column}; set_cell {rowId,column,cell}; add_row {after,row:{id,cells}}; remove_row {rowId}; set_transition {transition:{from,to,operation,factor,hidden?,side?:left|right}} (side prints the step on one side of a two-column table; omit it for both; set_transition replaces the whole step, so repeat side and hidden when revising one; add_column makes every step two-sided); remove_transition {from}; set_headings {headings}; set_size {size}; set_lines {lines:normal|bold} (normal is not saved); set_answer_only {answerOnly}; set_narrow {narrow}; set_annotation_visibility {mode?,showArrows?,showOperations?}; fill_next_row {from,overwrite?}. Example: {"op":"set_transition","transition":{"from":"start","to":"target","operation":"multiply","factor":"4"}}. Column indexes are zero-based; after is a row ID or null. fill_next_row solves only when the user explicitly asks, and overwriting needs overwrite:true.',
};

const valueGuide: FamilyGuide = {
  capabilities: {
    rendererVersion: valueSchema.RENDERER_VERSION,
    columns: { minimum: 2, maximum: 13 },
    maximumPoints: 40,
    maximumRevisionOperations: 40,
    numberNotation: "Numeric strings: integers, decimals up to 6 places and fractions. Exact until explicit table-display rounding.",
    print: { axisFontPt: 12, gridPitchMm: [2, 10, 20], gridStrokePt: [0.51, 1.02, 1.417], defaultXUnitsPerCm: "1/2", defaultYUnitsPerCm: "1" },
    cellKinds: ["value", "blank", "answer-line"],
    connections: ["none", "straight-joins"],
    equationFamilies: ["linear", "quadratic", "cubic", "reciprocal", "exponential"],
  },
  create:
    "Table of values and exam graph paper, for partial tables, straight lines (y = mx + c, drawn as one ruled line: a = 0), quadratic and other curves, and deliberate straight-join errors. Omit envelope for the June 2018 scaffold with five blank y cells and nothing plotted; there is no spec. To customise, supply a full schemaVersion 1 / value-graph-1 / exam-v1 envelope. Columns are {id,x,y} with y {kind:blank|answer-line} or {kind:value,value}. A curve is graph.curves {id,equation:{a,b,c},min,max}; straight joins are a series connection, never a curve. Equations are y = ax² + bx + c, with optional extra terms: cubic (the x³ coefficient, e.g. {a:\"0\",b:\"-4\",c:\"0\",cubic:\"1\"} for y = x³ − 4x), reciprocal (k in k/x, with only c beside it: {a:\"0\",b:\"0\",c:\"0\",reciprocal:\"6\"} for y = 6/x) or exponential {coefficient,base} (with only c beside it: y = 3 × 2ˣ is {a:\"0\",b:\"0\",c:\"0\",exponential:{coefficient:\"3\",base:\"2\"}}). A reciprocal table must not have an x = 0 column, and an exponential table needs whole-number x values; set the equation and replace_columns in the same revision. Values stay exact fractions (2⁻² is 1/4).",
  revise:
    "References use stable IDs, not indexes. set_equation {equation:{a,b,c,cubic?,reciprocal?,exponential?}}; set_cell {columnId,x?,y?}; insert_column {afterId,column}; remove_column {columnId}; replace_columns {columns}; calculate_cells {columnIds,overwrite} (the only operation that supplies answers; replacing values needs overwrite:true); set_graph {settings}; plot_series {id,source:table|equation,columnIds,connection}; put_series {series}; remove_series {id}; set_connection {id,connection}; move_point {seriesId,pointId,x,y,linked:update-table|detach}; set_curve {curve|null}; set_reference_lines {lines:[{id,y}]}; set_presentation {settings}; set_print {settings} (settings.lines normal|bold: bold makes the table, axes and plots 1.5 times as heavy; the grid keeps its weight; normal is not saved). plot_series source:table skips blanks and includes zero; source:equation calculates points without filling the table.",
};

const cuboidGuide: FamilyGuide = {
  capabilities: {
    schemaVersions: [2],
    rendererVersions: [cuboid.RENDERER_VERSION],
    defaultRendererVersion: cuboid.RENDERER_VERSION,
    shapes: { minimum: 1, maximum: 3 },
    widthCm: { minimum: 4, maximum: 18 },
    views: ["plain", "cubes", "layers"],
    maximumCubesPerEdge: 40,
    maximumCubesPerShape: 10000,
    maximumLayers: 20,
    minimumPrintedCellMm: 2,
    maximumRevisionOperations: 30,
    operations: ci.operationSchema.options.map((o) => o.shape.op.value),
    cubeLock: "set_cube enabled:true requires referenceAxis unless already locked",
    units: ["cm", "mm", "m"],
  },
  create:
    "One to three cuboids, cubes, cube grids or separated layers; omit spec for one unworked version-2 cuboid. spec.lines: normal|bold (default normal). spec.shapes: [{dimensions:{width,depth,height}, unit, labels, presentation}]; omitted fields take unworked defaults. Only schema 2 (cuboids-2) is read. Artwork is cropped at unchanged scale. Large layer and cube combinations may exceed print limits.",
  revise:
    "add_shape {afterId?,shape}; remove_shape {id}; replace_shape {id,shape} keeps the ID; set_dimension {id,axis:width|depth|height,value}; set_unit {id,unit} converts dimensions; set_cube {id,enabled,referenceAxis?} needs an explicit reference when enabling; set_cube_side {id,value} in the displayed unit; set_view {id,view}; set_projection {id,direction?,projection?,schematic?,proportions?}; set_label {id,key,label}; set_appearance {id,appearance}; set_presentation {id,settings}; set_print {widthCm?,lines?:normal|bold} (normal lines are not saved). Worked calculations stay explicit; custom captions are kept.",
};

const lineGuide: FamilyGuide = {
  capabilities: {
    schemaVersions: [1],
    rendererVersions: [line.RENDERER_VERSION],
    styleProfile: "examination-v1",
    widthCm: { minimum: 8, maximum: 18 },
    tickIntervals: { minimum: 2, maximum: line.MAX_INTERVALS },
    maximumPoints: line.MAX_INTERVALS + 1,
    maximumConnections: line.MAX_INTERVALS,
    maximumMarkers: line.MAX_MARKERS,
    maximumWords: line.MAX_WORDS,
    ends: ["arrow", "plain"],
    maximumRevisionOperations: 30,
    solutionKinds: ["interval", "ray", "points"],
    labelStates: ["value", "hidden", "answer-line"],
    secondScale: "Optional: a double number line (style line) or a percentage bar (style bar), with units and its own label states.",
    operations: line.operationSchema.options.map((o) => o.shape.op.value),
  },
  create:
    "Examination number line; omit spec for a blank -5 to 5 axis. spec:{axis?,solution?,teaching?,widthCm?,lines?:normal|bold,markers?,words?,secondary?}. axis has minimum, maximum and step as numeric strings (integers, decimals, fractions such as 3/2, or mixed numbers such as \"1 1/2\" or \"1½\", saved as 3/2); axis.numberFormat is decimal (decimals where exact), fraction (stacked, improper: 3/2) or mixed (stacked, mixed: 1 and a half); fractions always print stacked; solution is null, interval, ray or points with stable IDs. For \"what number is the arrow pointing to?\" use markers:[{id,value,label?}] (up to 10 down arrows; label up to 12 chars: A, Even chance, 3.47 or 1/3 stacked; not with a solution). Probability scale: axis.ends plain (no arrow, stops at the end ticks, no rays) and words:[{value,text}] under the line (Impossible, Even chance, Certain). Up to 100 tick intervals and axis.minorTicks:true for exam-style long labelled and short unlabelled ticks (for example step 0.1, labelEvery 10). The marker value is the answer the pupil reads: give it only in teaching.answer, kept hidden. Keep solutionVisible, tick-label answer lines, prompt and answer visibility. A second scale (double number line or percentage bar) is spec.secondary:{minimum,maximum,unit (at most 4 characters, such as \"%\" or \"£\"),unitPlace:before|after,style:line|bar,labels:{exactValue:value|hidden|answer-line}}: its values run evenly, one per main tick, printed above the line; style bar draws a closed bar from the first tick to the last, for percentages of an amount. It cannot be combined with a solution or with markers. Counting on and back: jumps:[{id,from,to,label?,state?:answer-line|hidden}] (up to 12 hops above the line, label up to 8 chars such as +3 or −2; not with markers, a solution or a second scale). Exam layout: a marker with style:\"cross\" prints a × on the line with its label above; axis.ticksAbove:true puts ticks above the line, clear of stacked fractions; shade:{from,to} draws the line as a closed bar shaded grey between two values (a gauge; not with markers, jumps or a solution). Use answer-line labels for the values pupils find; never fill them in.",
  revise:
    "set_axis {axis}; set_solution {solution}; set_endpoint {id,endpoint:lower|upper|value,value?,included?}; add_point {point}; set_point {id,value?,included?}; connect_points {interval:{id,from,to}}; remove_interval {id}; remove_point {id} (also removes its joins and ray); add_point_ray {ray:{id,from,direction:left|right}} (a ray from a point to the end of the line, for sets such as x < −1 or x ≥ 2; at most one each way); remove_point_ray {id}; set_tick_label {value,state:value|hidden|answer-line}; set_presentation {teaching}; set_print {widthCm?,lines?:normal|bold} (normal lines are not saved); add_marker {marker:{id,value,label?}}; set_marker {id,value?,label?,style?:arrow|cross} (an empty label removes it); set_shade {shade|null}; set_words {words|null}; remove_marker {id}; set_secondary {secondary|null}; set_secondary_label {value,state:value|hidden|answer-line} by the exact second-scale value. add_jump {jump}; set_jump {id,from?,to?,label?,state?:show|answer-line|hidden}; remove_jump {id}. Axis changes never silently discard solutions; a truncated ray needs intentional:true.",
};

const vennGuide: FamilyGuide = {
  capabilities: {
    schemaVersions: [2],
    rendererVersions: [venn.RENDERER_VERSION],
    defaultRendererVersion: venn.RENDERER_VERSION,
    setCounts: [1, 2, 3],
    arrangements: venn.arrangements,
    shapes: ["circles", "ovals"],
    maximumMembers: 40,
    maximumMembersPerRegion: 20,
    widthCm: { minimum: 8, maximum: 16 },
    fontPt: { minimum: 10, maximum: 14 },
    lines: ["normal", "bold"],
    maximumRevisionOperations: 30,
    regionMasks: "0=outside; A=bit1, B=bit2, C=bit4; use only active masks for the layout",
    visibility: venn.visibility,
    regionKinds: venn.kinds,
    operations: vi.operationSchema.options.map((o) => o.shape.op.value),
    pictureObjects: venn.pictureSchema.shape.object.options,
    maximumPictures: venn.MAX_PICTURES,
    examPlacement: "optional: boxAspect 1-2.5 (box width ÷ height; loops keep size, centred); outsidePlace bottom|bottom-left|bottom-right|top-right|left|right (where mask 0 sits); thirdLabel side|bottom (3 sets: C's label centred under its loop, outside number moves bottom right)",
  },
  create:
    "One, two or three set Venn diagrams; omit spec for a blank two-set version-2 overlap. spec: {sets, shape, arrangement, widthCm, fontPt (10-14), lines (normal|bold; bold prints every stroke 1.5 times as thick), labels:[{set,label}], definitions:[{set,text}], regions:[{mask,region}], showDefinitions, caption}. Region mask 0 is outside; bits A=1 B=2 C=4. Arrangements overlap, separate, b-inside-a, a-inside-b (non-overlap only with two sets). Region kind and show/hidden/line visibility are explicit; zero is not blank. outputView answer must be explicitly requested. Sorting with pictures (ELC sorting): pictures:[{object,tone:dark|light,mask,place,label?}], pictureColours grey|colour; place region draws it in its region, sort puts it in a row under the diagram for pupils to sort and the answer view also draws it in its region (mask is the correct region). A region with pictures holds no text.",
  revise:
    "set_region {mask,region}; set_label {set:universe|A|B|C,label}; set_definition {set,text}; set_definitions_visible {visible}; set_layout {sets?,shape?,arrangement?,caption?,outsidePlace?,thirdLabel? (null = standard),discardIncompatible?}; shade_regions {masks,style:none|grey|hatch,mode:replace|add}; shade_expression {expression,style,mode}; clear_shading {}; set_pictures {pictures,pictureColours?} replaces the whole picture list; set_print {widthCm?,fontPt?,lines?,boxAspect? (null = standard)}. Expressions use A/B/C, union, intersection, complement and brackets. Lossy layout changes need the user's explicit discard request and discardIncompatible:true; never merge values.",
};

const fromConfig = (c: { capabilities: Record<string, unknown>; createDescription: string; reviseDescription: string }): FamilyGuide => ({
  capabilities: c.capabilities,
  create: c.createDescription,
  revise: c.reviseDescription,
});

export const GUIDES: Record<DiagramKind, FamilyGuide> = {
  graph: graphGuide,
  "ratio-table": ratioGuide,
  "value-graph": valueGuide,
  cuboids: cuboidGuide,
  "number-line": lineGuide,
  venn: vennGuide,
  "algebra-grid": fromConfig(algebraConfig),
  "bar-model": {
    capabilities: { ...barConfig.capabilities, maximumRequestBytes: 32768 },
    create: barConfig.createDescription,
    revise: barConfig.reviseDescription,
  },
  charts: fromConfig(chartConfig),
  "probability-tree": fromConfig(treeConfig),
  "frequency-tree": fromConfig(frequencyTreeConfig),
  "two-way-table": fromConfig(twoWayTableConfig),
  "factor-tree": fromConfig(ftConfig),
  "written-method": fromConfig(wmConfig),
  "function-machine": fromConfig(fmConfig),
  "bubble-method": fromConfig(bmConfig),
  "probability-objects": fromConfig(poConfig),
  money: fromConfig(moneyConfig),
  "early-number": fromConfig(earlyNumberConfig),
  "fraction-shapes": fromConfig(fractionShapesConfig),
  patterns: fromConfig(patternsConfig),
  "calculator-display": fromConfig(calculatorDisplayConfig),
  measures: fromConfig(measuresConfig),
  nets: fromConfig(netsConfig),
  "algebra-tiles": fromConfig(atConfig),
  "sample-space": fromConfig(ssConfig),
  triangle: {
    ...fromConfig(triangleConfig),
    create: "Triangle keeps explicit labels, topology and saved answers; calculate only when the user asks, and never measure drawn proportions. " + triangleConfig.createDescription,
  },
  construction: fromConfig(constructionConfig),
  map: fromConfig(mapConfig),
  elevations: fromConfig(elevationsConfig),
  angles: fromConfig(anglesConfig),
  area: fromConfig(areaConfig),
  figures: fromConfig(figuresConfig),
  solids: fromConfig(solidsConfig),
};

const jsonSchema = (schema: z.ZodType, reused: "inline" | "ref" = "inline") => {
  const s = z.toJSONSchema(schema, { io: "input", unrepresentable: "any", reused }) as Record<string, unknown>;
  delete s.$schema;
  return s;
};
/** M10: the family's top-level spec fields get their short description, unless the core gave one. */
export function withFieldDocs(spec: unknown, docs: Readonly<Record<string, string>>) {
  const properties = (spec as { properties?: Record<string, Record<string, unknown>> } | null)?.properties;
  if (properties) for (const [key, field] of Object.entries(properties)) if (!field.description && docs[key]) field.description = docs[key];
  return spec;
}
/**
 * M1/M14: a family's spec or operations schema, written once. Shapes the schema reuses (a label,
 * an annotation, a point) can go in its own $defs and be referred to with $ref; that form is used
 * only when it is smaller, because hoisting a tiny shape costs more than repeating it.
 */
const leanSchema = (schema: z.ZodType | undefined) => {
  if (!schema) return null;
  const inline = jsonSchema(schema),
    shared = readableDefs(jsonSchema(schema, "ref"));
  return JSON.stringify(shared).length < JSON.stringify(inline).length ? shared : inline;
};
/**
 * Puts small or single-use shapes back inline (a $ref to an id string reads worse than the
 * string) and names the rest after what they hold, e.g. "text-state" for a label.
 */
function readableDefs(root: Record<string, unknown>): Record<string, unknown> {
  const defs = { ...((root.$defs as Record<string, unknown>) ?? {}) };
  type Visit = (name: string, siblings: Record<string, unknown>) => unknown;
  // A reference may carry its own keys beside $ref (a description, say); they are kept.
  const walk = (v: unknown, visit: Visit): unknown => {
    if (Array.isArray(v)) return v.map((x) => walk(x, visit));
    if (!v || typeof v !== "object") return v;
    const { $ref, ...rest } = v as Record<string, unknown>;
    const siblings = Object.fromEntries(Object.entries(rest).map(([k, x]) => [k, walk(x, visit)]));
    const name = typeof $ref === "string" ? ($ref.split("/").pop() as string) : null;
    if (name !== null && Object.hasOwn(defs, name)) return visit(name, siblings);
    return $ref === undefined ? siblings : { $ref, ...siblings };
  };
  const keep: Visit = (n, siblings) => ({ $ref: `#/$defs/${n}`, ...siblings });
  const body = Object.fromEntries(Object.entries(root).filter(([k]) => k !== "$defs"));
  // Inline until stable: a def used once, or short enough that a reference saves nothing.
  for (let changed = true; changed; ) {
    changed = false;
    const uses = new Map<string, number>();
    walk({ body, defs }, (n, siblings) => (uses.set(n, (uses.get(n) ?? 0) + 1), keep(n, siblings)));
    for (const [name, def] of Object.entries(defs)) {
      if ((uses.get(name) ?? 0) > 1 && JSON.stringify(def).length > 60) continue;
      if (JSON.stringify(def).includes(`/${name}"`)) continue; // recursive: must stay a reference
      const swap = (v: unknown): unknown =>
        walk(v, (n, siblings) => (n === name ? { ...(swap(def) as object), ...siblings } : keep(n, siblings)));
      for (const [k, d] of Object.entries(defs)) if (k !== name) defs[k] = swap(d);
      Object.assign(body, swap(body));
      delete defs[name];
      changed = true;
      break;
    }
  }
  // A shape that is not an object is named after the first property that uses it ("hidden").
  const usedAs = new Map<string, string>();
  const findUses = (v: unknown, key: string) => {
    if (Array.isArray(v)) return v.forEach((x) => findUses(x, key));
    if (!v || typeof v !== "object") return;
    const ref = (v as { $ref?: unknown }).$ref;
    if (typeof ref === "string") {
      const n = ref.split("/").pop() as string;
      if (!usedAs.has(n) && /^[A-Za-z][A-Za-z0-9]*$/.test(key)) usedAs.set(n, key);
    }
    for (const [k, x] of Object.entries(v)) findUses(x, k === "items" || k === "anyOf" || k === "oneOf" || k === "properties" ? key : k);
  };
  findUses({ body, defs }, "");
  const names = new Map<string, string>(),
    taken = new Set<string>();
  for (const [name, def] of Object.entries(defs)) {
    const d = def as { properties?: Record<string, unknown> };
    const keys = d.properties ? Object.keys(d.properties).filter((k) => /^[A-Za-z][A-Za-z0-9]*$/.test(k)).slice(0, 3) : [];
    let base = keys.length ? keys.join("-") : (usedAs.get(name) ?? "shape");
    if (taken.has(base)) for (let i = 2; ; i++) if (!taken.has(`${base}${i}`)) { base = `${base}${i}`; break; }
    taken.add(base);
    names.set(name, base);
  }
  const rename = (v: unknown): unknown => walk(v, (n, siblings) => ({ $ref: `#/$defs/${names.get(n)}`, ...siblings }));
  const out = rename(body) as Record<string, unknown>;
  if (names.size) out.$defs = Object.fromEntries([...names].map(([old, next]) => [next, rename(defs[old])]));
  return out;
}
const field = (schema: z.ZodType, name: string) => (schema as unknown as { shape?: Record<string, z.ZodType> }).shape?.[name];
const cache = new Map<DiagramKind, Record<string, unknown>>();
/** Everything diagram_capabilities returns for one family, built once per process. */
export function familyCapabilities(kind: DiagramKind): Record<string, unknown> {
  let v = cache.get(kind);
  if (!v) {
    const f = FAMILIES[kind],
      g = GUIDES[kind];
    v = {
      kind,
      label: f.label,
      summary: f.summary,
      editor: `https://mathsdock.co.uk${f.route}`,
      answerView: f.answerView,
      printDpi: 600,
      ...g.capabilities,
      createGuide: g.create,
      reviseGuide: g.revise,
      // The envelope is copied back from a previous result, so only the parts a model writes are listed.
      specSchema: withFieldDocs(leanSchema(field(f.createSchema, "spec")), SPEC_FIELD_DOCS[kind]),
      operationsSchema: leanSchema(field(f.revisionSchema, "operations")),
    };
    cache.set(kind, v);
  }
  return v;
}

/** The short family list diagram_capabilities returns without a kind. */
/**
 * M89: KS3 and GCSE topics each family draws, so an assistant picks the right family first time
 * and can answer "what can MathsDock draw?". Topics name lessons, not schema fields.
 */
export const FAMILY_TOPICS: Record<DiagramKind, string[]> = {
  graph: ["coordinates", "straight-line graphs y = mx + c", "gradient and intercept", "parallel and perpendicular lines", "graphical inequalities and regions", "simultaneous equations by graph", "midpoints and line segments", "transformations of shapes", "real-life, conversion and distance-time graphs", "scatter graphs and lines of best fit"],
  "ratio-table": ["ratio and proportion", "sharing in a ratio", "scaling recipes", "direct proportion", "unit conversions"],
  "value-graph": ["tables of values", "straight-line graphs from a table of values", "plotting quadratic graphs", "cubic, reciprocal and exponential graphs", "roots and turning points from a graph"],
  cuboids: ["volume of cuboids and cubes", "surface area", "counting unit cubes", "areas of faces"],
  "number-line": ["inequalities on a number line", "integer solutions", "ordering numbers", "negative numbers"],
  venn: ["sets and set notation", "Venn diagram probability", "HCF and LCM by prime factors", "union, intersection and complement"],
  "algebra-grid": ["expanding single and double brackets", "factorising quadratics", "grid method multiplication"],
  "bar-model": ["fractions of amounts", "percentages", "ratio problems", "part-whole and comparison problems", "equations from word problems"],
  charts: ["bar charts", "dual and composite bar charts", "vertical line charts", "line graphs", "pie charts", "pictograms", "scatter graphs, outliers and lines of best fit", "histograms with unequal class widths", "frequency polygons", "cumulative frequency graphs, medians and quartiles", "box plots", "stem-and-leaf diagrams", "time series graphs", "reading and drawing charts"],
  "probability-tree": ["tree diagrams", "independent and dependent events", "with and without replacement"],
  "frequency-tree": ["frequency trees", "probability from frequencies"],
  "sample-space": ["sample space diagrams", "two dice", "listing outcomes", "probability from a sample space"],
  "factor-tree": ["factor trees", "prime factor decomposition", "writing a number as a product of primes", "index form"],
  nets: ["nets of 3D shapes", "where does the dot end up", "opposite faces"],
  "written-method": ["column addition and subtraction", "long multiplication", "short division (bus stop)", "long division", "decimal calculations without a calculator"],
  "function-machine": ["function machines", "number machines", "inputs and outputs", "inverse operations", "forming expressions"],
  "bubble-method": ["bubble method", "balancing", "solving linear equations", "solving inequalities", "changing the subject"],
  "probability-objects": ["spinners", "dice", "bags of counters", "probability of a single event", "equally likely outcomes", "expected outcomes"],
  "early-number": ["ten frames", "five frames", "counting to 20", "number bonds to 10", "part-whole models", "one more and one less", "number tracks", "reading and writing numbers in words", "counters", "position words (on, in, under, behind, between)"],
  "fraction-shapes": ["shading fractions of shapes", "what fraction is shaded", "halves and quarters", "fractions of a set of objects", "equivalent fractions and simplest form", "percentages of a hundred square", "ratio of shaded to unshaded"],
  "calculator-display": ["scientific calculator display", "standard form on a calculator", "E notation", "reading the display", "key sequences", "×10ˣ key", "significant figures from a display"],
  patterns: ["growing patterns", "pattern number n", "draw the next pattern", "sequences from patterns", "nth term from patterns", "quadratic sequences from patterns", "repeating patterns", "what comes next"],
  measures: ["measuring lines with a ruler", "reading a ruler", "comparing lengths and heights", "longest and shortest", "reading scales", "kg and g dials", "heavier and lighter"],
  money: ["recognising coins and notes", "true-size coins", "heads and tails", "counting money", "totals and change", "making amounts", "pounds and pence"],
  "algebra-tiles": ["algebra tiles", "collecting like terms", "simplifying expressions", "like and unlike terms (a²b and ab²)", "zero pairs", "writing expressions from tiles"],
  "two-way-table": ["two-way tables", "probability from tables", "missing totals"],
  triangle: ["Pythagoras' theorem", "right-angled trigonometry (SOHCAHTOA)", "sine and cosine rules", "area of a triangle (½ab sin C)", "angles in triangles"],
  map: ["map scales", "maps with coastlines, islands, lakes, rivers and roads", "scale drawings and maps", "loci on maps", "bearings on maps", "scale bars"],
  construction: ["ruler and compass constructions", "perpendicular and angle bisectors", "loci", "constructing triangles", "circles, polygons and angles", "scale drawings and maps", "bearings"],
  elevations: ["plans and elevations", "isometric drawings of cube solids"],
  angles: ["angles on a line and round a point", "vertically opposite angles", "angles in parallel lines", "polygon interior and exterior angles"],
  area: ["area and perimeter of compound shapes", "area of triangles, parallelograms and trapeziums", "circles: area and circumference", "semicircles, quarter circles and sectors", "arc length and sector area", "shaded areas", "counting squares"],
  figures: ["circle theorems", "tangents and chords", "cyclic quadrilaterals", "similar triangles and shapes", "congruent triangles", "geometric proof", "parallel lines in triangles"],
  solids: ["volume and surface area of prisms and cylinders", "cones, spheres, hemispheres and pyramids", "frustums", "compound solids", "3D Pythagoras and trigonometry", "angle between a line and a plane"],
};
/** Common requests no family draws, so an assistant says so instead of improvising. */
export const NOT_DRAWN = ["back-to-back stem-and-leaf diagrams"];
export const FAMILY_LIST = DIAGRAM_KINDS.map((kind) => ({ kind, summary: FAMILIES[kind].summary, topics: FAMILY_TOPICS[kind], answerView: FAMILIES[kind].answerView }));
