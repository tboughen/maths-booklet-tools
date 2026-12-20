/**
 * The Diagram Builder's renderers that draw the board's maths objects (src/bank/mathsKinds.ts), loaded on their own
 * the first time a board needs one, so pages without maths objects stay light.
 */
export { renderDiagramSvg, getExportMetrics } from "../../packages/graph-core/src/svg";
export { coordinateToSvg } from "../../packages/graph-core/src/diagram";
export * as numberLine from "../../packages/number-line-core/src/index";
export * as venn from "../../packages/venn-core/src/index";
export * as barModel from "../../packages/bar-model-core/src/v3";
export * as twoWayTable from "../../packages/two-way-table-core/src/index";
