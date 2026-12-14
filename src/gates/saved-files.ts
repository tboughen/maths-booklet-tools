// Every tool whose editable file the gates load: its examples, validator and file parser, and
// its link codec where it has one. Shared by the teaching-state gate and the saved-file corpus.
import * as graph from "../../packages/graph-core/src/interchange";
import * as ratio from "../../packages/ratio-table-core/src/interchange";
import { graphGallery, ratioGallery, ratioTeachingGallery } from "../examples/galleryCatalogue";
import * as algebraGrid from "../../packages/algebra-grid-core/src/index";
import { exampleNames as algebraGridExamples } from "../../packages/algebra-grid-core/src/interchange";
import * as barModelVersioned from "../../packages/bar-model-core/src/versioned";
import { example, exampleNames, lessonExample, lessonExampleNames } from "../../packages/bar-model-core/src/examples";
import * as cuboid from "../../packages/cuboid-core/src/index";
import { examples as cuboidExamples } from "../../packages/cuboid-core/src/examples";
import * as numberLine from "../../packages/number-line-core/src/index";
import { examples as numberLineExamples, example as numberLineExample } from "../../packages/number-line-core/src/examples";
import * as triangle from "../../packages/triangle-core/src/index";
import { examples as triangleExamples } from "../../packages/triangle-core/src/examples";
import * as venn from "../../packages/venn-core/src/index";
import { examples as vennExamples, teachingExamples as vennTeaching } from "../../packages/venn-core/src/examples";
import * as valueGraph from "../../packages/value-graph-core/src/interchange";
import { quadraticSources, workedQuadraticExample } from "../value-graph/examples";

import * as chart from "../../packages/chart-core/src/index";
import { examples as chartExamples } from "../../packages/chart-core/src/examples";
import * as tree from "../../packages/probability-tree-core/src/index";
import { examples as treeExamples } from "../../packages/probability-tree-core/src/examples";
import * as frequencyTree from "../../packages/frequency-tree-core/src/index";
import { examples as frequencyTreeExamples } from "../../packages/frequency-tree-core/src/examples";
import * as construction from "../../packages/construction-core/src/index";
import { examples as constructionExamples } from "../../packages/construction-core/src/examples";
import * as elevations from "../../packages/elevation-core/src/index";
import { examples as elevationExamples } from "../../packages/elevation-core/src/examples";
import * as twoWayTable from "../../packages/two-way-table-core/src/index";
import { examples as twoWayTableExamples } from "../../packages/two-way-table-core/src/examples";
import * as angles from "../../packages/angle-core/src/index";
import { examples as angleExamples } from "../../packages/angle-core/src/examples";
import * as area from "../../packages/area-core/src/index";
import { examples as areaExamples } from "../../packages/area-core/src/examples";
import * as figures from "../../packages/figure-core/src/index";
import * as solids from "../../packages/solid-core/src/index";
import { examples as solidExamples } from "../../packages/solid-core/src/examples";
import { examples as figureExamples } from "../../packages/figure-core/src/examples";
import * as ft from "../../packages/factor-tree-core/src/index";
import { examples as ftExamples } from "../../packages/factor-tree-core/src/examples";
import * as wm from "../../packages/written-method-core/src/index";
import { examples as wmExamples } from "../../packages/written-method-core/src/examples";
import * as fm from "../../packages/function-machine-core/src/index";
import { examples as fmExamples } from "../../packages/function-machine-core/src/examples";
import * as bm from "../../packages/bubble-method-core/src/index";
import { examples as bmExamples } from "../../packages/bubble-method-core/src/examples";
import * as po from "../../packages/probability-objects-core/src/index";
import { examples as poExamples } from "../../packages/probability-objects-core/src/examples";
import * as money from "../../packages/money-core/src/index";
import { examples as moneyExamples } from "../../packages/money-core/src/examples";
import * as fractions from "../../packages/fraction-core/src/index";
import { examples as fractionExamples } from "../../packages/fraction-core/src/examples";
import * as calculator from "../../packages/calculator-core/src/index";
import { examples as calculatorExamples } from "../../packages/calculator-core/src/examples";
import * as patterns from "../../packages/pattern-core/src/index";
import * as measures from "../../packages/measure-core/src/index";
import { examples as measureExamples } from "../../packages/measure-core/src/examples";
import { examples as patternExamples } from "../../packages/pattern-core/src/examples";
import * as map from "../../packages/map-core/src/index";
import { examples as mapExamples } from "../../packages/map-core/src/examples";
import * as nets from "../../packages/net-core/src/index";
import { examples as netExamples } from "../../packages/net-core/src/examples";
import * as at from "../../packages/algebra-tile-core/src/index";
import { examples as atExamples } from "../../packages/algebra-tile-core/src/examples";
import * as ss from "../../packages/sample-space-core/src/index";
import { examples as ssExamples } from "../../packages/sample-space-core/src/examples";

export type Tool = {
  name: string;
  envelopes: () => unknown[];
  validate: (raw: unknown) => unknown;
  parseFile: (text: string) => unknown;
  link?: { encode: (e: never) => string; decode: (s: string) => unknown };
  /** False for a tool whose saved files hold no teaching slots (blanks, hidden answers, lines). */
  teachingSlots?: false;
};

export const tools: Tool[] = [
  { name: "graph", envelopes: () => graphGallery.flatMap(x => [x.make(false), x.make(true)]).map(d => graph.createEnvelope(d as never)), validate: (raw: unknown) => graph.validateEnvelope(raw), parseFile: graph.parseGraphFile, link: { encode: graph.encodeEnvelope, decode: graph.decodeEnvelope }, teachingSlots: false },
  { name: "ratio table", envelopes: () => [...ratioGallery, ...ratioTeachingGallery].flatMap(x => [x.make(false), x.make(true)]), validate: ratio.validateRatioEnvelope, parseFile: ratio.parseRatioFile, link: { encode: ratio.encodeRatio, decode: ratio.decodeRatio } },
  { name: "algebra grid", envelopes: () => algebraGridExamples.flatMap(n => [algebraGrid.example(n), algebraGrid.example(n, true)]), validate: algebraGrid.validate, parseFile: algebraGrid.parseFile },
  { name: "bar model v3", envelopes: () => [...lessonExampleNames.flatMap(n => [lessonExample(n), lessonExample(n, true)]), ...exampleNames.flatMap(n => [example(n), example(n, true)])], validate: (raw: unknown) => barModelVersioned.parseFile(JSON.stringify(raw)), parseFile: barModelVersioned.parseFile },
  { name: "charts", envelopes: () => chartExamples.flatMap(x => [x.make(false), x.make(true)]), validate: chart.validate, parseFile: chart.parseFile },
  { name: "cuboids", envelopes: () => cuboidExamples.flatMap(x => [x.create(false), x.create(true)]), validate: cuboid.validate, parseFile: cuboid.parseFile, link: { encode: cuboid.encode, decode: cuboid.decode } },
  { name: "number line", envelopes: () => numberLineExamples.flatMap((_, i) => [numberLineExample(i), numberLineExample(i, true)]), validate: numberLine.validate, parseFile: numberLine.parseFile, link: { encode: numberLine.encode, decode: numberLine.decode } },
  { name: "probability trees", envelopes: () => treeExamples.flatMap(x => [x.make(false), x.make(true)]), validate: tree.validate, parseFile: tree.parseFile },
  { name: "frequency trees", envelopes: () => frequencyTreeExamples.flatMap(x => [x.make(false), x.make(true)]), validate: frequencyTree.validate, parseFile: frequencyTree.parseFile, link: { encode: frequencyTree.linkHash, decode: frequencyTree.decodeLinkHash } },
  { name: "constructions", envelopes: () => constructionExamples.flatMap(x => [x.make(false), x.make(true)]), validate: construction.validate, parseFile: construction.parseFile, link: { encode: construction.linkHash, decode: construction.decodeLinkHash } },
  { name: "plans and elevations", envelopes: () => elevationExamples.flatMap(x => [x.make(false), x.make(true)]), validate: elevations.validate, parseFile: elevations.parseFile, link: { encode: elevations.linkHash, decode: elevations.decodeLinkHash } },
  { name: "sample space diagrams", envelopes: () => ssExamples.flatMap(x => [x.make(false), x.make(true)]), validate: ss.validate, parseFile: ss.parseFile, link: { encode: ss.linkHash, decode: ss.decodeLinkHash } },
  { name: "factor trees", envelopes: () => ftExamples.flatMap(x => [x.make(false), x.make(true)]), validate: ft.validate, parseFile: ft.parseFile, link: { encode: ft.linkHash, decode: ft.decodeLinkHash } },
  { name: "written methods", envelopes: () => wmExamples.flatMap(x => [x.make(false), x.make(true)]), validate: wm.validate, parseFile: wm.parseFile, link: { encode: wm.linkHash, decode: wm.decodeLinkHash } },
  { name: "function machines", envelopes: () => fmExamples.flatMap(x => [x.make(false), x.make(true)]), validate: fm.validate, parseFile: fm.parseFile, link: { encode: fm.linkHash, decode: fm.decodeLinkHash } },
  { name: "bubble method", envelopes: () => bmExamples.flatMap(x => [x.make(false), x.make(true)]), validate: bm.validate, parseFile: bm.parseFile, link: { encode: bm.linkHash, decode: bm.decodeLinkHash } },
  { name: "spinners, dice and bags", envelopes: () => poExamples.flatMap(x => [x.make(false), x.make(true)]), validate: po.validate, parseFile: po.parseFile, link: { encode: po.linkHash, decode: po.decodeLinkHash } },
  { name: "coins and notes", envelopes: () => moneyExamples.flatMap(x => [x.make(false), x.make(true)]), validate: money.validate, parseFile: money.parseFile, link: { encode: money.linkHash, decode: money.decodeLinkHash } },
  { name: "calculator displays", envelopes: () => calculatorExamples.flatMap(x => [x.make(false), x.make(true)]), validate: calculator.validate, parseFile: calculator.parseFile, link: { encode: calculator.linkHash, decode: calculator.decodeLinkHash } },
  { name: "fraction shapes", envelopes: () => fractionExamples.flatMap(x => [x.make(false), x.make(true)]), validate: fractions.validate, parseFile: fractions.parseFile, link: { encode: fractions.linkHash, decode: fractions.decodeLinkHash } },
  { name: "patterns", envelopes: () => patternExamples.flatMap(x => [x.make(false), x.make(true)]), validate: patterns.validate, parseFile: patterns.parseFile, link: { encode: patterns.linkHash, decode: patterns.decodeLinkHash }, teachingSlots: false },
  { name: "measures", envelopes: () => measureExamples.flatMap(x => [x.make(false), x.make(true)]), validate: measures.validate, parseFile: measures.parseFile, link: { encode: measures.linkHash, decode: measures.decodeLinkHash } },
  { name: "maps", envelopes: () => mapExamples.flatMap(x => [x.make(false), x.make(true)]), validate: map.validate, parseFile: map.parseFile, link: { encode: map.linkHash, decode: map.decodeLinkHash } },
  { name: "nets", envelopes: () => netExamples.flatMap(x => [x.make(false), x.make(true)]), validate: nets.validate, parseFile: nets.parseFile, link: { encode: nets.linkHash, decode: nets.decodeLinkHash } },
  { name: "algebra tiles", envelopes: () => atExamples.flatMap(x => [x.make(false), x.make(true)]), validate: at.validate, parseFile: at.parseFile, link: { encode: at.linkHash, decode: at.decodeLinkHash } },
  { name: "two-way tables", envelopes: () => twoWayTableExamples.flatMap(x => [x.make(false), x.make(true)]), validate: twoWayTable.validate, parseFile: twoWayTable.parseFile, link: { encode: twoWayTable.linkHash, decode: twoWayTable.decodeLinkHash } },
  { name: "angle diagrams", envelopes: () => angleExamples.flatMap(x => [x.make(false), x.make(true)]), validate: angles.validate, parseFile: angles.parseFile, link: { encode: angles.linkHash, decode: angles.decodeLinkHash } },
  { name: "area and perimeter", envelopes: () => areaExamples.flatMap(x => [x.make(false), x.make(true)]), validate: area.validate, parseFile: area.parseFile, link: { encode: area.linkHash, decode: area.decodeLinkHash } },
  { name: "geometry figures", envelopes: () => figureExamples.flatMap(x => [x.make(false), x.make(true)]), validate: figures.validate, parseFile: figures.parseFile, link: { encode: figures.linkHash, decode: figures.decodeLinkHash } },
  { name: "3D solids", envelopes: () => solidExamples.flatMap(x => [x.make(false), x.make(true)]), validate: solids.validate, parseFile: solids.parseFile, link: { encode: solids.linkHash, decode: solids.decodeLinkHash } },
  { name: "triangles", envelopes: () => triangleExamples.map(x => x.build()), validate: triangle.validate, parseFile: triangle.parseFile },
  { name: "venn", envelopes: () => [...vennExamples, ...vennTeaching].flatMap(x => [x.make(false), x.make(true)]), validate: venn.validate, parseFile: venn.parseFile },
  { name: "plotting quadratics", envelopes: () => quadraticSources.flatMap(x => [valueGraph.preset(x.name), workedQuadraticExample(x.name)]), validate: (raw: unknown) => valueGraph.parseFile(JSON.stringify(raw)), parseFile: valueGraph.parseFile, link: { encode: valueGraph.encode, decode: valueGraph.decode } },
];
