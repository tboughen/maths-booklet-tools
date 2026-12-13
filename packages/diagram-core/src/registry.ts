/**
 * The one list of MathsDock diagram families. Every family registered here can be drawn in its
 * own editor, placed in a worksheet or booklet, made through the connector's generic tools
 * (diagram_capabilities, create_diagram, revise_diagram) and offered to the in-site AI maker.
 *
 * This module is pure: no Node, browser or raster imports, so the website, resource-core and the
 * MCP service all read it. Long connector guidance lives beside it in guides.ts, which only the
 * service imports, so the website bundle stays small.
 *
 * Adding a family: add its kind to DIAGRAM_KINDS, an entry to FAMILIES (TypeScript refuses a
 * missing one), its guide in guides.ts and its result adapter in services/graph-mcp/families.ts.
 */
import { z } from "zod";
import { tidySvgRoot } from "../../envelope-core/src/svg-root";
import { artworkSizeMm, withWorked, withWorkedPage, workedIssues, workedOf } from "../../envelope-core/src/worked";
import * as graph from "../../graph-core/src/interchange";
import { renderDiagramSvg } from "../../graph-core/src/svg";
import * as ratio from "../../ratio-table-core/src/interchange";
import * as value from "../../value-graph-core/src/interchange";
import * as cuboid from "../../cuboid-core/src/index";
import * as cuboidIo from "../../cuboid-core/src/interchange";
import * as line from "../../number-line-core/src/index";
import * as venn from "../../venn-core/src/index";
import * as vennIo from "../../venn-core/src/interchange";
import * as algebra from "../../algebra-grid-core/src/index";
import * as algebraIo from "../../algebra-grid-core/src/interchange";
import * as bar from "../../bar-model-core/src/versioned";
import * as barIo from "../../bar-model-core/src/versioned-interchange";
import * as chart from "../../chart-core/src/index";
import * as chartIo from "../../chart-core/src/interchange";
import * as tree from "../../probability-tree-core/src/index";
import * as treeIo from "../../probability-tree-core/src/interchange";
import * as ftree from "../../frequency-tree-core/src/index";
import * as ftreeIo from "../../frequency-tree-core/src/interchange";
import * as twt from "../../two-way-table-core/src/index";
import * as twtIo from "../../two-way-table-core/src/interchange";
import * as ft from "../../factor-tree-core/src/index";
import * as ftIo from "../../factor-tree-core/src/interchange";
import * as wm from "../../written-method-core/src/index";
import * as wmIo from "../../written-method-core/src/interchange";
import * as fm from "../../function-machine-core/src/index";
import * as fmIo from "../../function-machine-core/src/interchange";
import * as bm from "../../bubble-method-core/src/index";
import * as bmIo from "../../bubble-method-core/src/interchange";
import * as po from "../../probability-objects-core/src/index";
import * as poIo from "../../probability-objects-core/src/interchange";
import * as money from "../../money-core/src/index";
import * as moneyIo from "../../money-core/src/interchange";
import * as earlyNumber from "../../early-number-core/src/index";
import * as earlyNumberIo from "../../early-number-core/src/interchange";
import * as fractions from "../../fraction-core/src/index";
import * as fractionsIo from "../../fraction-core/src/interchange";
import * as patterns from "../../pattern-core/src/index";
import * as patternsIo from "../../pattern-core/src/interchange";
import * as calculator from "../../calculator-core/src/index";
import * as calculatorIo from "../../calculator-core/src/interchange";
import * as measures from "../../measure-core/src/index";
import * as measuresIo from "../../measure-core/src/interchange";
import * as map from "../../map-core/src/index";
import * as mapIo from "../../map-core/src/interchange";
import * as nets from "../../net-core/src/index";
import * as netsIo from "../../net-core/src/interchange";
import * as at from "../../algebra-tile-core/src/index";
import * as atIo from "../../algebra-tile-core/src/interchange";
import * as ss from "../../sample-space-core/src/index";
import * as ssIo from "../../sample-space-core/src/interchange";
import * as triangle from "../../triangle-core/src/index";
import * as triangleIo from "../../triangle-core/src/interchange";
import * as construction from "../../construction-core/src/index";
import * as constructionIo from "../../construction-core/src/interchange";
import * as elevations from "../../elevation-core/src/index";
import * as elevationsIo from "../../elevation-core/src/interchange";
import * as angles from "../../angle-core/src/index";
import * as anglesIo from "../../angle-core/src/interchange";
import * as area from "../../area-core/src/index";
import * as areaIo from "../../area-core/src/interchange";
import * as figures from "../../figure-core/src/index";
import * as figuresIo from "../../figure-core/src/interchange";
import * as solids from "../../solid-core/src/index";
import * as solidsIo from "../../solid-core/src/interchange";

export const DIAGRAM_KINDS = [
  "graph",
  "ratio-table",
  "value-graph",
  "cuboids",
  "number-line",
  "venn",
  "algebra-grid",
  "bar-model",
  "charts",
  "probability-tree",
  "frequency-tree",
  "two-way-table",
  "factor-tree",
  "function-machine",
  "bubble-method",
  "probability-objects",
  "money",
  "early-number",
  "fraction-shapes",
  "patterns",
  "calculator-display",
  "measures",
  "nets",
  "written-method",
  "algebra-tiles",
  "sample-space",
  "triangle",
  "construction",
  "map",
  "elevations",
  "angles",
  "area",
  "figures",
  "solids",
] as const;
export type DiagramKind = (typeof DIAGRAM_KINDS)[number];
export const diagramKindSchema = z.enum(DIAGRAM_KINDS);
export type View = "pupil" | "answer";

export interface DiagramFamily<E = unknown> {
  kind: DiagramKind;
  /** Lower-case name for sentences: "a <label>". */
  label: string;
  /** One line a model reads before choosing a family. */
  summary: string;
  /** The website editor's path. */
  route: string;
  /** Whether outputView: "answer" draws a different (teacher) copy. */
  answerView: boolean;
  /** The envelope's structural schema. validate() adds the family's deeper checks. */
  envelopeSchema: z.ZodType;
  /** Input of create: { spec?, envelope?, outputView? } for every family. */
  createSchema: z.ZodType;
  /** Input of revise: { envelope, baseHash, operations, outputView? } for every family. */
  revisionSchema: z.ZodType;
  /** Full validation of a saved or supplied envelope, including print checks for the view. */
  validate(raw: unknown, view: View): E;
  create(input: { spec?: unknown; envelope?: unknown }): E;
  revise(input: { envelope: unknown; baseHash: string; operations: unknown[] }): Promise<E>;
  hash(envelope: E): Promise<string>;
  /** Artwork for one view, at its printed size. Never shrunk. */
  svg(envelope: E, view: View): string;
}

// Every family's artwork leaves with tidy root numbers (U38): same print size, readable bytes.
// Worked-solution notes (U116) print in dark pink on the answers copy of every family with one,
// and every saved or supplied envelope is checked so its notes fit inside that copy's artwork.
const family = <E>(f: DiagramFamily<E>) => {
  const svg = (e: E, view: View) => {
    const art = f.svg(e, view);
    return tidySvgRoot(view === "answer" && f.answerView ? withWorked(art, workedOf(e)) : art);
  };
  const validate = (raw: unknown, view: View) => {
    const e = f.validate(raw, view);
    const notes = workedOf(e);
    if (notes.length) {
      if (!f.answerView) throw Error(`A ${f.label} has no answers copy yet, so it cannot hold worked notes. Remove the worked list.`);
      const issue = workedIssues(notes, artworkSizeMm(f.svg(e, "answer")))[0];
      if (issue) throw Error(issue);
    }
    return e;
  };
  return { ...f, svg, validate } as DiagramFamily<unknown>;
};
/** Families whose create input is the flat spec itself rather than { spec, envelope }. */
const flatCreate = (create: (spec: unknown) => unknown, validate: (raw: unknown) => unknown) =>
  (input: { spec?: unknown; envelope?: unknown }) => {
    if (input.spec !== undefined && input.envelope !== undefined) throw Error("Supply spec or envelope, not both.");
    return input.envelope !== undefined ? validate(input.envelope) : create(input.spec ?? {});
  };
const check = (issue: string | null | undefined) => {
  if (issue) throw Error(issue);
};

export const FAMILIES: Record<DiagramKind, DiagramFamily> = {
  graph: family<graph.GraphEnvelope>({
    kind: "graph",
    label: "coordinate graph",
    summary: "Coordinate grid with points, segments and straight lines (no curves).",
    route: "/tools/graph",
    answerView: true,
    envelopeSchema: graph.envelopeSchema,
    createSchema: z.object({ spec: graph.graphSpecSchema.optional(), envelope: graph.envelopeSchema.optional() }).strict(),
    revisionSchema: graph.revisionSchema,
    validate: (raw) => graph.validateEnvelope(raw, true),
    create: flatCreate(graph.createGraph, (raw) => graph.validateEnvelope(raw, true)) as (i: object) => graph.GraphEnvelope,
    revise: (input) => graph.reviseGraph(input),
    hash: graph.graphHash,
    svg: (e, view) => renderDiagramSvg(graph.documentFromEnvelope(e), view),
  }),
  "ratio-table": family<ratio.RatioEnvelope>({
    kind: "ratio-table",
    label: "ratio table",
    summary: "Lesson-style ratio table, 1 to 3 columns and up to 6 rows, with blanks, hidden answers and curved scaling arrows.",
    route: "/tools/ratio-table",
    answerView: true,
    envelopeSchema: ratio.ratioEnvelopeSchema,
    createSchema: z.object({ spec: ratio.ratioSpecSchema.optional(), envelope: ratio.ratioEnvelopeSchema.optional() }).strict(),
    revisionSchema: ratio.ratioRevisionSchema,
    validate: (raw) => {
      const e = ratio.validateRatioEnvelope(raw);
      ratio.ratioMetrics(e.document);
      return e;
    },
    create: flatCreate(ratio.createRatioTable, ratio.validateRatioEnvelope) as (i: object) => ratio.RatioEnvelope,
    revise: (input) => ratio.reviseRatioTable(input),
    hash: ratio.ratioHash,
    svg: (e, view) => ratio.renderRatioSvg(e.document, view),
  }),
  "value-graph": family<value.ValueEnvelope>({
    kind: "value-graph",
    label: "table of values and graph",
    summary: "Exam table of values with graph paper, plotted points and an optional quadratic, cubic, reciprocal or exponential curve.",
    route: "/tools/value-table-graph",
    answerView: false,
    envelopeSchema: value.envelopeSchema,
    createSchema: z.object({ envelope: value.envelopeSchema.optional() }).strict(),
    revisionSchema: value.revisionSchema,
    validate: (raw) => value.validate(raw),
    create: (input) => {
      const empty = input.spec === undefined || (typeof input.spec === "object" && input.spec !== null && Object.keys(input.spec).length === 0);
      if (!empty) throw Error("value-graph has no spec settings: leave spec empty for the blank scaffold or supply a full envelope.");
      return value.create(input.envelope);
    },
    revise: (input) => value.revise(input),
    hash: value.contentHash,
    svg: (e) => value.renderSvg(e),
  }),
  cuboids: family<cuboid.Envelope>({
    kind: "cuboids",
    label: "cuboid diagram",
    summary: "One to three cuboids, cubes, cube grids or separated layers with labelled edges.",
    route: "/tools/cuboids",
    answerView: false,
    envelopeSchema: cuboid.envelopeSchema,
    createSchema: cuboidIo.createSchema,
    revisionSchema: cuboidIo.revisionSchema,
    validate: (raw) => {
      const e = cuboid.validate(raw);
      cuboid.renderSvg(e);
      return e;
    },
    create: (input) => cuboidIo.createCuboid(input),
    revise: (input) => cuboidIo.reviseCuboid(input),
    hash: cuboidIo.hash,
    svg: (e) => cuboid.renderSvg(e),
  }),
  "number-line": family<line.Envelope>({
    kind: "number-line",
    label: "number line",
    summary: "Exam number line with intervals, rays or points, open/closed ends and answer-line ticks.",
    route: "/tools/number-line",
    answerView: true,
    envelopeSchema: line.envelopeSchema,
    createSchema: z.object({ spec: line.specSchema.optional(), envelope: line.envelopeSchema.optional() }).strict(),
    revisionSchema: line.revisionSchema,
    validate: (raw) => line.validate(raw),
    create: (input) => {
      if (input.spec !== undefined && input.envelope !== undefined) throw Error("Supply spec or envelope, not both.");
      return input.envelope !== undefined ? line.validate(input.envelope) : line.create(input.spec);
    },
    revise: (input) => line.revise(input),
    hash: line.hash,
    svg: (e, view) => line.renderSvg(e, view === "answer"),
  }),
  venn: family<venn.Envelope>({
    kind: "venn",
    label: "Venn diagram",
    summary: "One, two or three set Venn diagram with members, counts, shading and hidden answers.",
    route: "/tools/venn",
    answerView: true,
    envelopeSchema: venn.envelopeSchema,
    createSchema: vennIo.createSchema,
    revisionSchema: vennIo.revisionSchema,
    validate: (raw, view) => {
      const e = venn.validate(raw);
      vennIo.assertPrintable(venn.forView(e, view));
      return e;
    },
    create: (input) => vennIo.createVenn(input),
    revise: (input) => vennIo.reviseVenn(input),
    hash: vennIo.hash,
    svg: (e, view) => venn.renderSvg(venn.forView(e, view, true)),
  }),
  "algebra-grid": family<algebra.Envelope>({
    kind: "algebra-grid",
    label: "expanding and factorising grid",
    summary: "Multiplication grid for expanding brackets or factorising, with blank pupil cells.",
    route: "/tools/expanding-factorising",
    answerView: true,
    envelopeSchema: algebra.schema,
    createSchema: algebraIo.createSchema,
    revisionSchema: algebraIo.revisionSchema,
    validate: (raw) => {
      const e = algebra.validate(raw);
      check(algebra.exportIssue(e));
      return e;
    },
    create: (input) => algebraIo.create(input),
    revise: (input) => algebraIo.revise(input),
    hash: algebraIo.hash,
    svg: (e, view) => algebra.renderSvg(e, view === "answer"),
  }),
  "bar-model": family<bar.Envelope>({
    kind: "bar-model",
    label: "bar model",
    summary: "Bar models with one shared unit width, equal sections, braces and answer lines.",
    route: "/tools/bar-model",
    answerView: true,
    envelopeSchema: bar.schema,
    createSchema: barIo.createSchema,
    revisionSchema: barIo.revisionSchema,
    validate: (raw) => {
      const e = bar.validate(raw);
      check(bar.exportIssue(e));
      return e;
    },
    create: (input) => barIo.create(input),
    revise: (input) => barIo.revise(input),
    hash: bar.hash,
    svg: (e, view) => bar.renderSvg(bar.forView(e, view, true)),
  }),
  charts: family<chart.Envelope>({
    kind: "charts",
    label: "statistical chart",
    summary: "Bar, dual, composite and vertical line charts on exam axes, pie charts at true size, pictograms, scatter graphs, histograms, frequency polygons, cumulative frequency graphs, box plots, stem-and-leaf diagrams and time series graphs, with bars, sectors, rows, points, curves, plots or leaves left for pupils.",
    route: "/tools/charts",
    answerView: true,
    envelopeSchema: chart.envelopeSchema,
    createSchema: chartIo.createSchema,
    revisionSchema: chartIo.revisionSchema,
    validate: (raw, view) => {
      const e = chart.validate(raw);
      check(chart.exportIssue(chart.forView(e, view)));
      return e;
    },
    create: (input) => chartIo.create(input),
    revise: (input) => chartIo.revise(input),
    hash: chartIo.hash,
    svg: (e, view) => chart.renderSvg(chart.forView(e, view, true)),
  }),
  "probability-tree": family<tree.Envelope>({
    kind: "probability-tree",
    label: "probability tree",
    summary: "Exam probability tree, equal or unequal, with blank or hidden branch probabilities.",
    route: "/tools/probability-tree",
    answerView: true,
    envelopeSchema: tree.envelopeSchema,
    createSchema: treeIo.createSchema,
    revisionSchema: treeIo.revisionSchema,
    validate: (raw, view) => {
      const e = tree.validate(raw);
      check(tree.exportIssue(tree.forView(e, view)));
      return e;
    },
    create: (input) => treeIo.create(input),
    revise: (input) => treeIo.revise(input),
    hash: tree.hash,
    svg: (e, view) => tree.renderSvg(tree.forView(e, view, true)),
  }),
  "frequency-tree": family<ftree.Envelope>({
    kind: "frequency-tree",
    label: "frequency tree",
    summary: "Exam frequency tree: a total split into groups (2-3 branches, up to 2 levels) with counts in ovals, blank or hidden for pupils.",
    route: "/tools/frequency-tree",
    answerView: true,
    envelopeSchema: ftree.envelopeSchema,
    createSchema: ftreeIo.createSchema,
    revisionSchema: ftreeIo.revisionSchema,
    validate: (raw, view) => {
      const e = ftree.validate(raw);
      check(ftree.exportIssue(ftree.forView(e, view)));
      return e;
    },
    create: (input) => ftreeIo.create(input),
    revise: (input) => ftreeIo.revise(input),
    hash: ftree.hash,
    svg: (e, view) => ftree.renderSvg(ftree.forView(e, view, true)),
  }),
  "two-way-table": family<twt.Envelope>({
    kind: "two-way-table",
    label: "two-way table",
    summary: "Exam two-way table: up to 5 column and 5 row categories with optional totals; cells are numbers, decimals or stacked fractions, blank or hidden for pupils.",
    route: "/tools/two-way-table",
    answerView: true,
    envelopeSchema: twt.envelopeSchema,
    createSchema: twtIo.createSchema,
    revisionSchema: twtIo.revisionSchema,
    validate: (raw, view) => {
      const e = twt.validate(raw);
      check(twt.exportIssue(twt.forView(e, view)));
      return e;
    },
    create: (input) => twtIo.create(input),
    revise: (input) => twtIo.revise(input),
    hash: twt.hash,
    svg: (e, view) => twt.renderSvg(twt.forView(e, view, true)),
  }),
  "sample-space": family<ss.Envelope>({
    kind: "sample-space",
    label: "sample space diagram",
    summary: "Sample space diagram: the outcomes of two events (dice, spinners, coins) across and down, up to 10 each, with one cell per pair; cells blank, hidden for pupils or circled, filled with sums, products, differences or pairs only on request.",
    route: "/tools/sample-space",
    answerView: true,
    envelopeSchema: ss.envelopeSchema,
    createSchema: ssIo.createSchema,
    revisionSchema: ssIo.revisionSchema,
    validate: (raw, view) => {
      const e = ss.validate(raw);
      check(ss.exportIssue(ss.forView(e, view)));
      return e;
    },
    create: (input) => ssIo.create(input),
    revise: (input) => ssIo.revise(input),
    hash: ss.hash,
    svg: (e, view) => ss.renderSvg(ss.forView(e, view, true)),
  }),
  "factor-tree": family<ft.Envelope>({
    kind: "factor-tree",
    label: "factor tree",
    summary: "Factor trees: up to three trees of a number split into pairs of factors down to circled primes, with an index-form answer line; numbers blank or hidden for pupils; completed only on request.",
    route: "/tools/factor-tree",
    answerView: true,
    envelopeSchema: ft.envelopeSchema,
    createSchema: ftIo.createSchema,
    revisionSchema: ftIo.revisionSchema,
    validate: (raw, view) => {
      const e = ft.validate(raw);
      check(ft.exportIssue(ft.forView(e, view)));
      return e;
    },
    create: (input) => ftIo.create(input),
    revise: (input) => ftIo.revise(input),
    hash: ft.hash,
    svg: (e, view) => ft.renderSvg(ft.forView(e, view, true)),
  }),
  "written-method": family<wm.Envelope>({
    kind: "written-method",
    label: "written method",
    summary: "Written methods: column addition and subtraction, long multiplication, short (bus stop) and long division, with digits, carries and rows blank or hidden for pupils; worked out only on request.",
    route: "/tools/written-method",
    answerView: true,
    envelopeSchema: wm.envelopeSchema,
    createSchema: wmIo.createSchema,
    revisionSchema: wmIo.revisionSchema,
    validate: (raw, view) => {
      const e = wm.validate(raw);
      check(wm.exportIssue(wm.forView(e, view)));
      return e;
    },
    create: (input) => wmIo.create(input),
    revise: (input) => wmIo.revise(input),
    hash: wm.hash,
    svg: (e, view) => wm.renderSvg(wm.forView(e, view, true)),
  }),
  "function-machine": family<fm.Envelope>({
    kind: "function-machine",
    label: "function machine",
    summary: "Function machines: up to three machines of input, operation boxes and output, forwards or backwards (inverse machines), with items blank or hidden for pupils; worked out only on request.",
    route: "/tools/function-machine",
    answerView: true,
    envelopeSchema: fm.envelopeSchema,
    createSchema: fmIo.createSchema,
    revisionSchema: fmIo.revisionSchema,
    validate: (raw, view) => {
      const e = fm.validate(raw);
      check(fm.exportIssue(fm.forView(e, view)));
      return e;
    },
    create: (input) => fmIo.create(input),
    revise: (input) => fmIo.revise(input),
    hash: fm.hash,
    svg: (e, view) => fm.renderSvg(fm.forView(e, view, true)),
  }),
  "bubble-method": family<bm.Envelope>({
    kind: "bubble-method",
    label: "bubble method working",
    summary: "Bubble method (balancing) for equations, inequalities and changing the subject: operations in bubbles under each side; sides and bubbles blank or hidden; never solved for you.",
    route: "/tools/bubble-method",
    answerView: true,
    envelopeSchema: bm.envelopeSchema,
    createSchema: bmIo.createSchema,
    revisionSchema: bmIo.revisionSchema,
    validate: (raw, view) => {
      const e = bm.validate(raw);
      check(bm.exportIssue(bm.forView(e, view)));
      return e;
    },
    create: (input) => bmIo.create(input),
    revise: (input) => bmIo.revise(input),
    hash: bm.hash,
    svg: (e, view) => bm.renderSvg(bm.forView(e, view, true)),
  }),
  "probability-objects": family<po.Envelope>({
    kind: "probability-objects",
    label: "spinners, dice and bags diagram",
    summary: "Spinners (circles or regular polygons, equal or given angles, arrow or stick), dice (a cube or a row of faces, pips or numbers) and bags of counters, up to four side by side, with labels blank or hidden for pupils.",
    route: "/tools/probability-objects",
    answerView: true,
    envelopeSchema: po.envelopeSchema,
    createSchema: poIo.createSchema,
    revisionSchema: poIo.revisionSchema,
    validate: (raw, view) => {
      const e = po.validate(raw);
      check(po.exportIssue(po.forView(e, view)));
      return e;
    },
    create: (input) => poIo.create(input),
    revise: (input) => poIo.revise(input),
    hash: po.hash,
    svg: (e, view) => po.renderSvg(po.forView(e, view, true)),
  }),
  money: family<money.Envelope>({
    kind: "money",
    label: "coins and notes diagram",
    summary: "UK coins at true size (value side or heads) and notes £5-£50 in a plain design, in rows with labels blank or hidden for pupils, a coin space to draw in and a typed total line.",
    route: "/tools/money",
    answerView: true,
    envelopeSchema: money.envelopeSchema,
    createSchema: moneyIo.createSchema,
    revisionSchema: moneyIo.revisionSchema,
    validate: (raw, view) => {
      const e = money.validate(raw);
      check(money.exportIssue(money.forView(e, view)));
      return e;
    },
    create: (input) => moneyIo.create(input),
    revise: (input) => moneyIo.revise(input),
    hash: money.hash,
    svg: (e, view) => money.renderSvg(money.forView(e, view, true)),
  }),
  "fraction-shapes": family<fractions.Envelope>({
    kind: "fraction-shapes",
    label: "fraction shapes diagram",
    summary: "Shapes cut into equal parts for shading fractions: circles (2-24 sectors), regular polygons cut from the centre, rectangles and grids (hundred squares) and groups of objects, with shading, hidden shading for the answers copy and stacked fraction labels blank or hidden.",
    route: "/tools/fraction-shapes",
    answerView: true,
    envelopeSchema: fractions.envelopeSchema,
    createSchema: fractionsIo.createSchema,
    revisionSchema: fractionsIo.revisionSchema,
    validate: (raw, view) => {
      const e = fractions.validate(raw);
      check(fractions.exportIssue(fractions.forView(e, view)));
      return e;
    },
    create: (input) => fractionsIo.create(input),
    revise: (input) => fractionsIo.revise(input),
    hash: fractions.hash,
    svg: (e, view) => fractions.renderSvg(fractions.forView(e, view, true)),
  }),
  patterns: family<patterns.Envelope>({
    kind: "patterns",
    label: "patterns diagram",
    summary: "Growing patterns of squares, dots, counters, hexagons or matchsticks labelled Pattern number 1, 2, 3 (drawn from a linear or quadratic rule), with patterns for pupils to draw on a grid or dotty paper; and repeating patterns of shapes with gaps and next boxes.",
    route: "/tools/patterns",
    answerView: true,
    envelopeSchema: patterns.envelopeSchema,
    createSchema: patternsIo.createSchema,
    revisionSchema: patternsIo.revisionSchema,
    validate: (raw, view) => {
      const e = patterns.validate(raw);
      check(patterns.exportIssue(patterns.forView(e, view)));
      return e;
    },
    create: (input) => patternsIo.create(input),
    revise: (input) => patternsIo.revise(input),
    hash: patterns.hash,
    svg: (e, view) => patterns.renderSvg(patterns.forView(e, view, true)),
  }),
  "calculator-display": family<calculator.Envelope>({
    kind: "calculator-display",
    label: "calculator display",
    summary: "A scientific calculator's display panel (input line in natural display, result in standard form, as a decimal or in E notation) and true-size key strips for key sequences, with any line, number, power or key left blank or hidden for pupils.",
    route: "/tools/calculator-display",
    answerView: true,
    envelopeSchema: calculator.envelopeSchema,
    createSchema: calculatorIo.createSchema,
    revisionSchema: calculatorIo.revisionSchema,
    validate: (raw, view) => {
      const e = calculator.validate(raw);
      check(calculator.exportIssue(calculator.forView(e, view, true)));
      return e;
    },
    create: (input) => calculatorIo.create(input),
    revise: (input) => calculatorIo.revise(input),
    hash: calculator.hash,
    svg: (e, view) => calculator.renderSvg(calculator.forView(e, view, true)),
  }),
  measures: family<measures.Envelope>({
    kind: "measures",
    label: "measures diagram",
    summary: "Reading lengths and scales (Entry Level): a true-size cm ruler under a line, pencil, crayon, worm or ribbon (from 0 or not), a line to measure with a ruler, objects or cube towers lettered A, B, C to compare, a kg or g scale dial with a pointer, and a two-pan balance; readings blank or hidden, letters ringed on the answers copy.",
    route: "/tools/measures",
    answerView: true,
    envelopeSchema: measures.envelopeSchema,
    createSchema: measuresIo.createSchema,
    revisionSchema: measuresIo.revisionSchema,
    validate: (raw, view) => {
      const e = measures.validate(raw);
      check(measures.exportIssue(measures.forView(e, view)));
      return e;
    },
    create: (input) => measuresIo.create(input),
    revise: (input) => measuresIo.revise(input),
    hash: measures.hash,
    svg: (e, view) => measures.renderSvg(measures.forView(e, view, true)),
  }),
  "early-number": family<earlyNumber.Envelope>({
    kind: "early-number",
    label: "early number diagram",
    summary: "Ten frames (five, ten, double ten) with two-colour counters, up to 20 counters or objects in rows, fives or scattered, part-whole models, number tracks to 30 and number cards (digit and word), each blank or hidden for pupils.",
    route: "/tools/early-number",
    answerView: true,
    envelopeSchema: earlyNumber.envelopeSchema,
    createSchema: earlyNumberIo.createSchema,
    revisionSchema: earlyNumberIo.revisionSchema,
    validate: (raw, view) => {
      const e = earlyNumber.validate(raw);
      check(earlyNumber.exportIssue(earlyNumber.forView(e, view)));
      return e;
    },
    create: (input) => earlyNumberIo.create(input),
    revise: (input) => earlyNumberIo.revise(input),
    hash: earlyNumber.hash,
    svg: (e, view) => earlyNumber.renderSvg(earlyNumber.forView(e, view, true)),
  }),
  nets: family<nets.Envelope>({
    kind: "nets",
    label: "nets of 3D shapes",
    summary: "Nets of cubes, cuboids, prisms and pyramids on squared paper: letters, dots and lengths, hidden for pupils.",
    route: "/tools/nets",
    answerView: true,
    envelopeSchema: nets.envelopeSchema,
    createSchema: netsIo.createSchema,
    revisionSchema: netsIo.revisionSchema,
    validate: (raw, view) => {
      const e = nets.validate(raw);
      check(nets.exportIssue(nets.forView(e, view)));
      return e;
    },
    create: (input) => netsIo.create(input),
    revise: (input) => netsIo.revise(input),
    hash: nets.hash,
    svg: (e, view) => nets.renderSvg(nets.forView(e, view, true)),
  }),
  "algebra-tiles": family<at.Envelope>({
    kind: "algebra-tiles",
    label: "algebra tiles diagram",
    summary: "Algebra tiles for collecting like terms: 1, letter, squared, product and three-letter (a²b, ab²) tiles in two letters, positive and negative (zero pairs), as written or grouped, with the expression and answer blank or hidden for pupils; collected only on request.",
    route: "/tools/algebra-tiles",
    answerView: true,
    envelopeSchema: at.envelopeSchema,
    createSchema: atIo.createSchema,
    revisionSchema: atIo.revisionSchema,
    validate: (raw, view) => {
      const e = at.validate(raw);
      check(at.exportIssue(at.forView(e, view)));
      return e;
    },
    create: (input) => atIo.create(input),
    revise: (input) => atIo.revise(input),
    hash: at.hash,
    svg: (e, view) => at.renderSvg(at.forView(e, view, true)),
  }),
  triangle: family<triangle.Envelope>({
    kind: "triangle",
    label: "triangle diagram",
    summary: "Triangle diagrams for Pythagoras, trigonometry, sine/cosine rule and area, with answer lines.",
    route: "/tools/triangle",
    answerView: true,
    envelopeSchema: triangleIo.wireEnvelopeSchema,
    createSchema: triangleIo.createSchema,
    revisionSchema: triangleIo.revisionSchema,
    validate: (raw) => {
      const e = triangle.validate(raw);
      triangleIo.assertPrintable(e);
      return e;
    },
    create: (input) => triangleIo.create(input),
    revise: (input) => triangleIo.revise(input),
    hash: triangleIo.hash,
    svg: (e, view) => triangle.renderSvg(e, view === "answer"),
  }),
  construction: family<construction.Envelope>({
    kind: "construction",
    label: "construction drawing",
    summary: "True-size constructions, loci, scale drawings, maps and bearings: points, lines, compass arcs, bisectors, shaded regions and north lines; constructions saved as hidden answers.",
    route: "/tools/construction",
    answerView: true,
    envelopeSchema: construction.envelopeSchema,
    createSchema: constructionIo.createSchema,
    revisionSchema: constructionIo.revisionSchema,
    validate: (raw, view) => {
      const e = construction.validate(raw);
      check(construction.exportIssue(e, view));
      return e;
    },
    create: (input) => constructionIo.create(input),
    revise: (input) => constructionIo.revise(input),
    hash: construction.hash,
    svg: (e, view) => construction.renderSvg(e, view),
  }),
  map: family<map.Envelope>({
    kind: "map",
    label: "map",
    summary: "Exam-style maps at true size: coastlines, islands, lakes, rivers, roads and paths round places with crosses and north lines, an Edexcel scale or scale bar, with bearings, loci and shaded regions saved as hidden answers.",
    route: "/tools/map",
    answerView: true,
    envelopeSchema: map.envelopeSchema,
    createSchema: mapIo.createSchema,
    revisionSchema: mapIo.revisionSchema,
    validate: (raw, view) => {
      const e = map.validate(raw);
      check(map.exportIssue(e, view));
      return e;
    },
    create: (input) => mapIo.create(input),
    revise: (input) => mapIo.revise(input),
    hash: map.hash,
    svg: (e, view) => map.renderSvg(e, view),
  }),
  elevations: family<elevations.Envelope>({
    kind: "elevations",
    label: "plans and elevations diagram",
    summary: "Solids made of cubes: isometric drawing, plan, front and side elevations on cm squares, each drawn, blank or a hidden answer.",
    route: "/tools/elevations",
    answerView: true,
    envelopeSchema: elevations.envelopeSchema,
    createSchema: elevationsIo.createSchema,
    revisionSchema: elevationsIo.revisionSchema,
    validate: (raw, view) => {
      const e = elevations.validate(raw);
      check(elevations.exportIssue(e, view));
      return e;
    },
    create: (input) => elevationsIo.create(input),
    revise: (input) => elevationsIo.revise(input),
    hash: elevations.hash,
    svg: (e, view) => elevations.renderSvg(e, view),
  }),
  angles: family<angles.Envelope>({
    kind: "angles",
    label: "angle diagram",
    summary: "Angle facts: straight lines, round a point, crossing lines, parallel lines with a transversal, polygons (interior and exterior); sizes given, letters, blanks or hidden answers.",
    route: "/tools/angles",
    answerView: true,
    envelopeSchema: angles.envelopeSchema,
    createSchema: anglesIo.createSchema,
    revisionSchema: anglesIo.revisionSchema,
    validate: (raw) => {
      const e = angles.validate(raw);
      check(angles.exportIssue(e));
      return e;
    },
    create: (input) => anglesIo.create(input),
    revise: (input) => anglesIo.revise(input),
    hash: angles.hash,
    svg: (e, view) => angles.renderSvg(e, view),
  }),
  area: family<area.Envelope>({
    kind: "area",
    label: "area and perimeter diagram",
    summary: "Area and perimeter: compound rectilinear shapes, triangles, trapeziums, semicircles added or cut out, shapes with holes, circles, semicircles, quarter circles and sectors; lengths given, letters, blanks or hidden answers.",
    route: "/tools/area",
    answerView: true,
    envelopeSchema: area.envelopeSchema,
    createSchema: areaIo.createSchema,
    revisionSchema: areaIo.revisionSchema,
    validate: (raw) => {
      const e = area.validate(raw);
      check(area.exportIssue(e));
      return e;
    },
    create: (input) => areaIo.create(input),
    revise: (input) => areaIo.revise(input),
    hash: area.hash,
    svg: (e, view) => area.renderSvg(e, view),
  }),
  figures: family<figures.Envelope>({
    kind: "figures",
    label: "geometry figure",
    summary: "Geometry figures: circles with chords, tangents and radii (circle theorems), similar and congruent triangles and shapes, parallel lines and proofs; named points, side lengths and angles given, letters, blanks or hidden answers.",
    route: "/tools/figures",
    answerView: true,
    envelopeSchema: figures.envelopeSchema,
    createSchema: figuresIo.createSchema,
    revisionSchema: figuresIo.revisionSchema,
    validate: (raw) => {
      const e = figures.validate(raw);
      check(figures.exportIssue(e));
      return e;
    },
    create: (input) => figuresIo.create(input),
    revise: (input) => figuresIo.revise(input),
    hash: figures.hash,
    svg: (e, view) => figures.renderSvg(e, view),
  }),
  solids: family<solids.Envelope>({
    kind: "solids",
    label: "3D solid",
    summary: "3D solids drawn as Edexcel does, hidden edges dashed: cuboids and prisms, pyramids and frustums, cylinders, cones, spheres and hemispheres, alone or joined; named corners, lengths and angles given, letters, blanks or hidden answers.",
    route: "/tools/solids",
    answerView: true,
    envelopeSchema: solids.envelopeSchema,
    createSchema: solidsIo.createSchema,
    revisionSchema: solidsIo.revisionSchema,
    validate: (raw) => {
      const e = solids.validate(raw);
      check(solids.exportIssue(e));
      return e;
    },
    create: (input) => solidsIo.create(input),
    revise: (input) => solidsIo.revise(input),
    hash: solids.hash,
    svg: (e, view) => solids.renderSvg(e, view),
  }),
};

export function familyOf(kind: string): DiagramFamily {
  const f = (FAMILIES as Record<string, DiagramFamily | undefined>)[kind];
  if (!f) throw Error(`Unknown diagram kind "${kind}". Use one of: ${DIAGRAM_KINDS.join(", ")}.`);
  return f;
}

/** Printed size of an SVG root in millimetres, whatever unit (mm, cm, in, pt) it states. */
export function svgSizeMm(svg: string): { width: number; height: number } {
  const tag = svg.match(/<svg\b[^>]*>/)?.[0] ?? "";
  const read = (name: string) => {
    const m = tag.match(new RegExp(`\\s${name}="([\\d.]+)(mm|cm|in|pt)?"`));
    if (!m) return NaN;
    const k = { mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72 }[(m[2] ?? "mm") as "mm"];
    return Number(m[1]) * k;
  };
  return { width: read("width"), height: read("height") };
}

/** Short alt text: the artwork's own aria-label when it has one, else the family name. */
export function altText(kind: DiagramKind, svg: string): string {
  const label = svg.match(/<svg\b[^>]*\saria-label="([^"]*)"/)?.[1] ?? svg.match(/<title\b[^>]*>([^<]*)<\/title>/)?.[1];
  const text = label?.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&apos;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const name = FAMILIES[kind].label;
  return text ? text : `${name[0].toUpperCase()}${name.slice(1)}`;
}

/**
 * Artwork for a worksheet or booklet: the family's own SVG at its printed size, with the larger
 * of the pupil and answer sizes so both copies share one layout. When worked notes sit in the
 * margin, the pupil copy takes the answers copy's grown page with the margin left blank, so the two
 * copies take the same space and their artwork lines up.
 */
export function drawDiagram(kind: DiagramKind, envelope: unknown, view: View) {
  const f = FAMILIES[kind];
  // Embedded artwork starts at its <svg> element: no XML declaration inside a page.
  const bare = (svg: string) => svg.replace(/^\s*<\?xml[^>]*\?>\s*/, "").trimStart();
  const notes = f.answerView ? workedOf(envelope) : [];
  const plain = f.svg(envelope, "pupil");
  // The answers artwork without its notes: the notes are placed against it.
  const unnoted = notes.length ? svgSizeMm(f.svg({ ...(envelope as object), worked: undefined }, "answer")) : undefined;
  const pupil = bare(withWorkedPage(plain, notes, unnoted));
  const answer = f.answerView ? bare(f.svg(envelope, "answer")) : pupil;
  const a = svgSizeMm(pupil),
    b = svgSizeMm(answer),
    own = svgSizeMm(plain);
  return {
    svg: view === "answer" ? answer : pupil,
    widthMm: Math.max(a.width, b.width),
    heightMm: Math.max(a.height, b.height),
    altText: altText(kind, pupil),
    /** The width without worked notes in the margin, to tell when only those notes make it too wide. */
    artworkWidthMm: Math.max(own.width, unnoted?.width ?? b.width),
  };
}

/** Readable field-named problems from a zod error, e.g. "spec.series.0.values: Expected array". */
export function describeIssues(error: unknown, limit = 6): string | null {
  if (!(error instanceof z.ZodError)) return null;
  const lines = error.issues.slice(0, limit).map((i) => `${i.path.length ? i.path.join(".") : "input"}: ${i.message}`);
  if (error.issues.length > limit) lines.push(`(${error.issues.length - limit} more)`);
  return lines.join("; ");
}

/** The families whose outputView "answer" draws a teacher copy, for error messages. */
export const ANSWER_VIEW_KINDS = DIAGRAM_KINDS.filter((k) => FAMILIES[k].answerView).join(", ");
