import * as bar from "../../packages/bar-model-core/src/versioned";
import {
  graphExamples,
  ratioExamples,
  sourceQuestionHref,
} from "./sourceExamples";
import { renderDiagramSvg } from "../../packages/graph-core/src/svg";
import {
  renderRatioSvg,
  createRatioTable,
} from "../../packages/ratio-table-core/src/interchange";
import {
  preset,
  renderSvg as quadraticSvg,
} from "../../packages/value-graph-core/src/interchange";
import {
  quadraticSources,
  workedQuadraticExample,
} from "../value-graph/examples";
import { examples as cuboids } from "../../packages/cuboid-core/src/examples";
import {
  layout as cuboidLayout,
} from "../../packages/cuboid-core/src";
import {
  examples as lines,
  example as lineExample,
} from "../../packages/number-line-core/src/examples";
import { renderSvg as lineSvg } from "../../packages/number-line-core/src";
import {
  examples as venn,
  teachingExamples as vennTeaching,
} from "../../packages/venn-core/src/examples";
import { renderSvg as vennSvg } from "../../packages/venn-core/src";
import {
  sourceExamples as triangles,
  teachingExamples as triangleTeaching,
} from "../../packages/triangle-core/src/examples";
import {
  renderSvg as triangleSvg,
  workedCopy as triangleWorked,
  allLabels,
} from "../../packages/triangle-core/src";
import {
  example as algebraExample,
  renderSvg as algebraSvg,
} from "../../packages/algebra-grid-core/src";

import { examples as charts } from "../../packages/chart-core/src/examples";
import { renderSvg as chartSvg } from "../../packages/chart-core/src";
import { examples as trees } from "../../packages/probability-tree-core/src/examples";
import { renderSvg as treeSvg } from "../../packages/probability-tree-core/src";
import { examples as frequencyTrees } from "../../packages/frequency-tree-core/src/examples";
import { renderSvg as frequencyTreeSvg } from "../../packages/frequency-tree-core/src";
import { examples as constructions } from "../../packages/construction-core/src/examples";
import { renderSvg as constructionSvg } from "../../packages/construction-core/src";
import { examples as mapExamples, plainMaps } from "../../packages/map-core/src/examples";
import { renderSvg as mapSvg } from "../../packages/map-core/src";
import { examples as elevationExamples } from "../../packages/elevation-core/src/examples";
import { renderSvg as elevationSvg } from "../../packages/elevation-core/src";
import { examples as twoWayTables } from "../../packages/two-way-table-core/src/examples";
import { renderSvg as twoWayTableSvg } from "../../packages/two-way-table-core/src";
import { examples as angleExamples } from "../../packages/angle-core/src/examples";
import { renderSvg as angleSvg } from "../../packages/angle-core/src";
import { examples as areaExamples } from "../../packages/area-core/src/examples";
import { renderSvg as areaSvg } from "../../packages/area-core/src";
import { examples as figureExamples } from "../../packages/figure-core/src/examples";
import { renderSvg as figureSvg } from "../../packages/figure-core/src";
import { examples as solidExamples } from "../../packages/solid-core/src/examples";
import { plainShapes as plainSolids } from "../../packages/solid-core/src/plain";
import { renderSvg as solidSvg } from "../../packages/solid-core/src";
import { examples as factorTrees } from "../../packages/factor-tree-core/src/examples";
import { renderSvg as factorTreeSvg } from "../../packages/factor-tree-core/src";
import { examples as writtenMethods } from "../../packages/written-method-core/src/examples";
import { renderSvg as writtenMethodSvg } from "../../packages/written-method-core/src";
import { examples as functionMachines } from "../../packages/function-machine-core/src/examples";
import { examples as netExamples } from "../../packages/net-core/src/examples";
import { renderSvg as netsSvg } from "../../packages/net-core/src";
import { renderSvg as functionMachineSvg } from "../../packages/function-machine-core/src";
import { examples as bubbleMethods } from "../../packages/bubble-method-core/src/examples";
import { renderSvg as bubbleMethodSvg } from "../../packages/bubble-method-core/src";
import { examples as probabilityObjects } from "../../packages/probability-objects-core/src/examples";
import { renderSvg as probabilityObjectsSvg } from "../../packages/probability-objects-core/src";
import { examples as algebraTiles } from "../../packages/algebra-tile-core/src/examples";
import { renderSvg as algebraTilesSvg } from "../../packages/algebra-tile-core/src";
import { examples as sampleSpaces } from "../../packages/sample-space-core/src/examples";
import { renderSvg as sampleSpaceSvg } from "../../packages/sample-space-core/src";
import { plainShapes as plainCharts } from "../../packages/chart-core/src/examples";
import { plainShapes as plainVenn } from "../../packages/venn-core/src/examples";
import { plainShapes as plainTrees } from "../../packages/probability-tree-core/src/examples";
import { plainShapes as plainFrequencyTrees } from "../../packages/frequency-tree-core/src/examples";
import { plainShapes as plainTwoWay } from "../../packages/two-way-table-core/src/examples";
import { plainShapes as plainSampleSpaces } from "../../packages/sample-space-core/src/examples";
import { plainShapes as plainProbabilityObjects } from "../../packages/probability-objects-core/src/examples";
import { examples as moneyExamples, plainSets as plainMoney } from "../../packages/money-core/src/examples";
import { renderSvg as moneySvg } from "../../packages/money-core/src";
import { examples as fractionExamples, plainSets as plainFractions } from "../../packages/fraction-core/src/examples";
import { renderSvg as fractionSvg } from "../../packages/fraction-core/src";
import { examples as patternExamples, plainSets as plainPatterns } from "../../packages/pattern-core/src/examples";
import { renderSvg as patternSvg } from "../../packages/pattern-core/src";
import { examples as calculatorExamples, plainSets as plainCalculators } from "../../packages/calculator-core/src/examples";
import { renderSvg as calculatorSvg } from "../../packages/calculator-core/src";
import { examples as measureExamples, plainSets as plainMeasures } from "../../packages/measure-core/src/examples";
import { renderSvg as measureSvg } from "../../packages/measure-core/src";
import { examples as earlyNumberExamples, plainSets as plainEarlyNumber } from "../../packages/early-number-core/src/examples";
import { renderSvg as earlyNumberSvg } from "../../packages/early-number-core/src";
import { plainShapes as plainAreas } from "../../packages/area-core/src/examples";
import { plainShapes as plainAngles } from "../../packages/angle-core/src/examples";
import { plainShapes as plainTriangles } from "../../packages/triangle-core/src/examples";
import { plainShapes as plainFigures } from "../../packages/figure-core/src/examples";
import { plainShapes as plainCuboids } from "../../packages/cuboid-core/src/examples";
import { plainShapes as plainNets } from "../../packages/net-core/src/examples";
import { plainShapes as plainElevations } from "../../packages/elevation-core/src/examples";
import { plainShapes as plainConstructions } from "../../packages/construction-core/src/examples";
import { plainShapes as plainNumberLines } from "../../packages/number-line-core/src/examples";
import { plainShapes as plainFactorTrees } from "../../packages/factor-tree-core/src/examples";
import { plainShapes as plainFunctionMachines } from "../../packages/function-machine-core/src/examples";
import { plainShapes as plainWrittenMethods } from "../../packages/written-method-core/src/examples";
import { plainShapes as plainBubbles } from "../../packages/bubble-method-core/src/examples";
import { plainShapes as plainTiles } from "../../packages/algebra-tile-core/src/examples";
import { plainAlgebraGrids, plainGraphs, plainQuadratics, plainRatioTables } from "./plainShapes";

export interface GalleryExample<T> {
  id: string;
  title: string;
  description: string;
  alt?: string;
  sourceHref?: string;
  make: (worked: boolean) => T;
  render: (resource: T) => string;
  worked?: boolean;
  workedReason?: string;
  workedLabel?: string;
  /** A plain, common version of the diagram (a triangular prism, a cylinder): shown first, under "Plain shapes". */
  plain?: boolean;
}
/** A tool's plain shapes: simple, common versions with every value given, before its exam-style examples. */
export interface PlainShape<T> {
  id: string;
  title: string;
  note: string;
  make: () => T;
}
function withPlain<T>(prefix: string, plain: PlainShape<T>[], exam: GalleryExample<T>[]): GalleryExample<T>[] {
  const render = exam[0].render;
  return [
    ...plain.map((shape) => ({ id: `${prefix}-plain-${shape.id}`, title: shape.title, description: shape.note, make: shape.make, render, worked: false, plain: true })),
    ...exam,
  ];
}
const source = (id: string) =>
  `https://mathsdock.co.uk/question-bank?question=${id}`;
const graphGalleryExam = graphExamples.map((example) => ({
  id: `graph-${example.id}`,
  title: example.title,
  description: example.description,
  sourceHref: sourceQuestionHref(example.id),
  make: example.create,
  render: renderDiagramSvg,
}));
export const graphGallery = withPlain("graph", plainGraphs, graphGalleryExam);
export const ratioGallery = ratioExamples.map((example) => ({
  id: `ratio-${example.id}`,
  title: example.title,
  description: example.description,
  sourceHref: sourceQuestionHref(example.id),
  make: example.create,
  render: (resource: ReturnType<typeof example.create>) =>
    renderRatioSvg(resource.document),
}));
// Retain the three original generic examples as well as the verified source cards.
export function ratioTeachingExample(kind: "simple" | "worked" | "fraction") {
  const values =
    kind === "simple"
      ? [
          ["4", "8"],
          ["1", null],
        ]
      : kind === "worked"
        ? [
            ["2", "4"],
            ["1", "2"],
          ]
        : [
            ["3", "2"],
            ["1", null],
          ];
  return createRatioTable({
    rows: values.map((pair, i) => ({
      id: `row-${i + 1}`,
      cells: pair.map((value) =>
        value === null
          ? { kind: "answer-line" as const }
          : { kind: "number" as const, value },
      ),
    })),
    mode: kind === "simple" ? "simple" : "annotated",
    transitions:
      kind === "simple"
        ? []
        : [
            {
              from: "row-1",
              to: "row-2",
              operation: "divide",
              factor: kind === "worked" ? "2" : "3",
            },
          ],
  });
}
const ratioTeachingGalleryExam = (
  ["simple", "worked", "fraction"] as const
).map((kind) => ({
  id: `ratio-${kind}`,
  title:
    kind === "simple"
      ? "Simple table"
      : kind === "worked"
        ? "Worked scaling step"
        : "Fraction scaffold",
  description:
    "Editable lesson table. Change values and scaling annotations independently.",
  make: () => ratioTeachingExample(kind),
  render: (resource: ReturnType<typeof ratioTeachingExample>) =>
    renderRatioSvg(resource.document),
  // The worked table already shows its step, so it has one button; the others have no worked copy.
  worked: false,
  workedReason:
    kind === "worked"
      ? "This table already shows its scaling step."
      : undefined,
}));
export const ratioTeachingGallery = withPlain("ratio", plainRatioTables, ratioTeachingGalleryExam);
const quadraticGalleryExam = [
  ...quadraticSources.map((example) => ({
    id: `quadratic-${example.id}`,
    title: example.source,
    description: example.description,
    sourceHref: source(example.id),
    make: (worked: boolean) =>
      worked ? workedQuadraticExample(example.name) : preset(example.name),
    render: quadraticSvg,
  })),
  {
    id: "quadratic-fractions",
    title: "Fractions",
    description:
      "Exact-fraction teaching example. The supplied value stays visible and other cells remain blank.",
    make: (worked: boolean) =>
      worked ? workedQuadraticExample("Fractions") : preset("Fractions"),
    render: quadraticSvg,
  },
];
export const quadraticGallery = withPlain("quadratic", plainQuadratics, quadraticGalleryExam);
const cuboidGalleryExam = cuboids.map((example) => ({
  id: `cuboid-${example.id}`,
  title: example.title,
  description: example.description,
  sourceHref: example.source ? source(example.id) : undefined,
  make: (worked: boolean) => example.create(worked),
  render: (resource: ReturnType<typeof example.create>) =>
    cuboidLayout(resource).svg,
}));
export const cuboidGallery = withPlain("cuboid", plainCuboids, cuboidGalleryExam);
const numberLineGalleryExam = lines.map((example, i) => ({
  id: `number-line-${i}`,
  title: example.title,
  description:
    `${i === 8 ? "Intentional teaching error: " : ""}${example.prompt} ${example.adaptation ?? ""}`.trim(),
  sourceHref: source(example.id),
  make: (worked: boolean) => lineExample(i, worked),
  render: lineSvg,
}));
export const numberLineGallery = withPlain("number-line", plainNumberLines, numberLineGalleryExam);
const vennGalleryExam = [
  ...vennTeaching.filter((example) => example.id !== "reverse-nested"),
  ...venn,
].map((example) => ({
  id: `venn-${example.id}`,
  title: example.title,
  description: example.note,
  sourceHref: example.url,
  make: example.make,
  render: vennSvg,
}));
export const vennGallery = withPlain("venn", plainVenn, vennGalleryExam);
const triangleGalleryExam = [...triangleTeaching, ...triangles].map(
  (example) => {
    const worked = allLabels(example.build()).some((item) => item.label.answer);
    return {
      id: `triangle-${example.key}`,
      title: example.title,
      description: example.description,
      sourceHref: example.sourceId ? source(example.sourceId) : undefined,
      make: (show: boolean) =>
        show ? triangleWorked(example.build()) : example.build(),
      render: triangleSvg,
      worked,
    };
  },
);
export const triangleGallery = withPlain("triangle", plainTriangles, triangleGalleryExam);
const algebraNames = [
  ["single", "Single bracket"],
  ["double", "Double brackets"],
  ["signed", "Negative terms"],
  ["cubic", "Three terms × two terms"],
  ["factor", "Factorise x²+5x+6"],
  ["negative", "Factorise x²+3x−10"],
  ["common", "Common factor"],
  ["numeric", "Grid method 23 × 47"],
  ["decimal", "Grid method 3.4 × 2.6"],
  ["source-expand", "Q26(a): expand"],
  ["source-factor", "Q26(b): factorise"],
];
const algebraGalleryExam = algebraNames.map(([name, title]) => ({
  id: `algebra-${name}`,
  title,
  description: name.startsWith("source-")
    ? "Adapted grid step from November 2018 2F Q26. The original question has no grid."
    : "Pupil writing cells stay blank until an explicit calculation. Choose a worked version to reveal the completed resource.",
  sourceHref: name.startsWith("source-")
    ? source("1MA1_NOV_2018_2F_Q26")
    : undefined,
  make: (worked: boolean) => algebraExample(name, worked),
  render: algebraSvg,
}));
export const algebraGallery = withPlain("algebra", plainAlgebraGrids, algebraGalleryExam);
const barCards: Record<(typeof bar.exampleNames)[number], { title: string; purpose: string }> = {
  BM01: { title: "Known total 64, ratio 3 : 5", purpose: "Share a known total in a ratio by finding one unit first." },
  BM02: { title: "Known share 24, ratio 3 : 5", purpose: "Work back from one known share to the other share and the total." },
  BM03: { title: "Known difference 16", purpose: "Use the difference between two shares to find one unit." },
  BM04: { title: "Three shares 2 : 3 : 4", purpose: "Share an amount three ways and label each part." },
  BM05: { title: "Three eighths of 400", purpose: "Find a fraction of an amount by splitting the whole into equal parts." },
  BM06: { title: "Five units and three units", purpose: "Compare two quantities in units before any numbers are known." },
  BM07: { title: "Algebra: three units are x", purpose: "A bridge to algebra: three equal units together make x." },
  BM08: { title: "Fractions, zero and hidden answers", purpose: "Check how fractions, zero and hidden answers print before using them with a class." },
  BM09: { title: "Maximum parts and useful print size", purpose: "The most parts a bar holds while staying a usable print size." },
  H07: { title: "Summer 2024 1H Q7: jars", purpose: "The sharing stage only: 15 units stand for 150 jars in 3 : 4 : 8." },
  H18: { title: "Summer 2024 3H Q10: algebra shares", purpose: "x stands for a whole three-unit share." },
  "source-sharing": { title: "Mock set 7 1H Q1: £60 in 3 : 2 : 5", purpose: "Share £60 in the ratio 3 : 2 : 5, straight from the exam question." },
};
const barDetails: Partial<Record<(typeof bar.exampleNames)[number], string>> = {
  H07: "Use BM05 for the preceding fraction stage. The final percentage uses a ratio table. This 2024 source is retained locally and is not in the published bank.",
  H18: "Adapted from bag A only. The eight-unit bag is 8x/3. This 2024 source is retained locally and is not in the published bank.",
};
export const barGallery: GalleryExample<bar.Envelope>[] = bar.exampleNames.map((id) => ({
  id: "bar-" + id,
  title: (id === "source-sharing" ? "" : id + " ") + barCards[id].title,
  description: `${barCards[id].purpose} ${barDetails[id] ?? (["BM06", "BM08", "BM09"].includes(id) ? "Saved answers stay hidden on the pupil resource." : "Saved answers stay hidden until you choose the worked version.")}`,
  sourceHref: id === "source-sharing" ? source("1MA1_MOCK_SET_07_1H_Q1") : undefined,
  make: (worked) => bar.example(id, worked),
  render: bar.renderSvg,
  worked: !["BM06", "BM08", "BM09"].includes(id),
}));
const chartGalleryExam = charts.map((example) => ({
  id: `chart-${example.id}`,
  title: example.title,
  description: example.note,
  sourceHref: example.sourceId ? source(example.sourceId) : undefined,
  make: example.make,
  render: chartSvg,
  worked: example.worked,
}));
export const chartGallery = withPlain("chart", plainCharts, chartGalleryExam);
const treeGalleryExam = trees.map((example) => ({
  id: `tree-${example.id}`,
  title: example.title,
  description: example.note,
  sourceHref: example.sourceId ? source(example.sourceId) : undefined,
  make: example.make,
  render: treeSvg,
  worked: example.worked,
}));
export const treeGallery = withPlain("tree", plainTrees, treeGalleryExam);
const constructionGalleryExam = constructions.map((example) => ({
  id: `construction-${example.id}`,
  title: example.title,
  description: example.note,
  sourceHref: example.sourceId ? source(example.sourceId) : undefined,
  make: example.make,
  render: (e: Parameters<typeof constructionSvg>[0]) => constructionSvg(e),
  worked: example.worked,
}));
export const constructionGallery = withPlain("construction", plainConstructions, constructionGalleryExam);
const mapGalleryExam = mapExamples.map((example) => ({
  id: `map-${example.id}`,
  title: example.title,
  description: example.note,
  sourceHref: example.sourceId ? source(example.sourceId) : undefined,
  make: example.make,
  render: (e: Parameters<typeof mapSvg>[0]) => mapSvg(e),
  worked: example.worked,
}));
export const mapGallery = withPlain("map", plainMaps, mapGalleryExam);
const elevationsGalleryExam = elevationExamples.map((example) => ({
  id: `elevations-${example.id}`,
  title: example.title,
  description: example.note,
  sourceHref: example.sourceId ? source(example.sourceId) : undefined,
  make: example.make,
  render: (e: Parameters<typeof elevationSvg>[0]) => elevationSvg(e),
  worked: example.worked,
}));
export const elevationsGallery = withPlain("elevations", plainElevations, elevationsGalleryExam);
const frequencyTreeGalleryExam = frequencyTrees.map((example) => ({
  id: `ftree-${example.id}`,
  title: example.title,
  description: example.note,
  sourceHref: example.sourceId ? source(example.sourceId) : undefined,
  make: example.make,
  render: frequencyTreeSvg,
  worked: example.worked,
}));
export const frequencyTreeGallery = withPlain("ftree", plainFrequencyTrees, frequencyTreeGalleryExam);
const twoWayTableGalleryExam = twoWayTables.map((example) => ({
  id: `twt-${example.id}`,
  title: example.title,
  description: example.note,
  make: example.make,
  render: twoWayTableSvg,
  worked: true,
}));
export const twoWayTableGallery = withPlain("twt", plainTwoWay, twoWayTableGalleryExam);
const anglesGalleryExam = angleExamples.map((example) => ({
  id: `angles-${example.id}`,
  title: example.title,
  description: example.note,
  make: example.make,
  render: (e: Parameters<typeof angleSvg>[0]) => angleSvg(e),
  worked: example.worked,
}));
export const anglesGallery = withPlain("angles", plainAngles, anglesGalleryExam);
const areaGalleryExam = areaExamples.map((example) => ({
  id: `area-${example.id}`,
  title: example.title,
  description: example.note,
  make: example.make,
  render: (e: Parameters<typeof areaSvg>[0]) => areaSvg(e),
  worked: example.worked,
}));
export const areaGallery = withPlain("area", plainAreas, areaGalleryExam);
const figuresGalleryExam = figureExamples.map((example) => ({
  id: `figures-${example.id}`,
  title: example.title,
  description: example.note,
  make: example.make,
  render: (e: Parameters<typeof figureSvg>[0]) => figureSvg(e),
  worked: example.worked,
}));
export const figuresGallery = withPlain("figures", plainFigures, figuresGalleryExam);
export const solidsGallery = [
  ...plainSolids.map((shape) => ({
    id: `solids-plain-${shape.id}`,
    title: shape.title,
    description: shape.note,
    make: shape.make,
    render: (e: Parameters<typeof solidSvg>[0]) => solidSvg(e),
    worked: false,
    plain: true,
  })),
  ...solidExamples.map((example) => ({
  id: `solids-${example.id}`,
  title: example.title,
  description: example.note,
  make: example.make,
  render: (e: Parameters<typeof solidSvg>[0]) => solidSvg(e),
  worked: example.worked,
})),
];
const sampleSpaceGalleryExam = sampleSpaces.map((example) => ({
  id: `ss-${example.id}`,
  title: example.title,
  description: example.note,
  make: example.make,
  render: sampleSpaceSvg,
  worked: true,
}));
export const sampleSpaceGallery = withPlain("ss", plainSampleSpaces, sampleSpaceGalleryExam);
const factorTreeGalleryExam = factorTrees.map((example) => ({
  id: `ft-${example.id}`,
  title: example.title,
  description: example.note,
  make: example.make,
  render: factorTreeSvg,
  worked: true,
}));
export const factorTreeGallery = withPlain("ft", plainFactorTrees, factorTreeGalleryExam);
const functionMachineGalleryExam = functionMachines.map((example) => ({
  id: `fm-${example.id}`,
  title: example.title,
  description: example.note,
  make: example.make,
  render: functionMachineSvg,
  worked: true,
}));
export const functionMachineGallery = withPlain("fm", plainFunctionMachines, functionMachineGalleryExam);
const netsGalleryExam = netExamples.map((example) => ({
  id: `nets-${example.id}`,
  title: example.title,
  description: example.note,
  make: example.make,
  render: netsSvg,
  worked: true,
}));
export const netsGallery = withPlain("nets", plainNets, netsGalleryExam);
const writtenMethodGalleryExam = writtenMethods.map((example) => ({
  id: `wm-${example.id}`,
  title: example.title,
  description: example.note,
  make: example.make,
  render: writtenMethodSvg,
  worked: true,
}));
export const writtenMethodGallery = withPlain("wm", plainWrittenMethods, writtenMethodGalleryExam);
const probabilityObjectsGalleryExam = probabilityObjects.map((example) => ({
  id: `po-${example.id}`,
  title: example.title,
  description: example.note,
  make: example.make,
  render: probabilityObjectsSvg,
  worked: true,
}));
export const probabilityObjectsGallery = withPlain("po", plainProbabilityObjects, probabilityObjectsGalleryExam);
const moneyGalleryExam = moneyExamples.map((example) => ({
  id: `money-${example.id}`,
  title: example.title,
  description: example.note,
  make: example.make,
  render: moneySvg,
  worked: true,
}));
export const moneyGallery = withPlain("money", plainMoney, moneyGalleryExam);
const fractionGalleryExam = fractionExamples.map((example) => ({ id: `fraction-shapes-${example.id}`, title: example.title, description: example.note, make: example.make, render: fractionSvg, worked: true }));
export const fractionShapesGallery = withPlain("fraction-shapes", plainFractions, fractionGalleryExam);
const patternGalleryExam = patternExamples.map((example) => ({ id: `patterns-${example.id}`, title: example.title, description: example.note, make: example.make, render: patternSvg, worked: true }));
export const patternsGallery = withPlain("patterns", plainPatterns, patternGalleryExam);
const calculatorGalleryExam = calculatorExamples.map((example) => ({ id: `calculator-display-${example.id}`, title: example.title, description: example.note, sourceHref: example.source ? source(example.source) : undefined, make: example.make, render: calculatorSvg, worked: true }));
export const calculatorGallery = withPlain("calculator-display", plainCalculators, calculatorGalleryExam);
const measureGalleryExam = measureExamples.map((example) => ({ id: `measures-${example.id}`, title: example.title, description: example.note, make: example.make, render: measureSvg, worked: true }));
export const measuresGallery = withPlain("measures", plainMeasures, measureGalleryExam);
const earlyNumberGalleryExam = earlyNumberExamples.map((example) => ({
  id: `early-number-${example.id}`,
  title: example.title,
  description: example.note,
  make: example.make,
  render: earlyNumberSvg,
  worked: true,
}));
export const earlyNumberGallery = withPlain("early-number", plainEarlyNumber, earlyNumberGalleryExam);
const bubbleMethodGalleryExam = bubbleMethods.map((example) => ({
  id: `bm-${example.id}`,
  title: example.title,
  description: example.note,
  make: example.make,
  render: bubbleMethodSvg,
  worked: true,
}));
export const bubbleMethodGallery = withPlain("bm", plainBubbles, bubbleMethodGalleryExam);
const algebraTilesGalleryExam = algebraTiles.map((example) => ({
  id: `at-${example.id}`,
  title: example.title,
  description: example.note,
  make: example.make,
  render: algebraTilesSvg,
  worked: true,
}));
export const algebraTilesGallery = withPlain("at", plainTiles, algebraTilesGalleryExam);
