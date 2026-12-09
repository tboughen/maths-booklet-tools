// @vitest-environment node
// Equation labels print letters italic and digits and signs upright, as on exam papers (Tim, 9 Dec 2026).
import { expect, it } from "vitest";
import { equationRuns } from "./equations";
import { renderDiagramSvg } from "./svg";
import type { DiagramDocumentV1 } from "./types";

it("splits an equation into italic letters and upright digits and signs", () => {
  expect(equationRuns("y = 3x − 1")).toEqual([
    { text: "y", italic: true },
    { text: " = 3", italic: false },
    { text: "x", italic: true },
    { text: " − 1", italic: false },
  ]);
});

it("prints the digits of an equation label upright inside the italic label group", () => {
  const document = {
    version: 1,
    styleProfile: "portable-v1",
    axes: { x: { negativeSquares: 1, positiveSquares: 3, unitsPerSquare: 1 }, y: { negativeSquares: 1, positiveSquares: 5, unitsPerSquare: 1 } },
    objects: [{ id: "l", kind: "straight", display: "line", start: { x: 0, y: -1 }, end: { x: 2, y: 5 }, equationVisible: true }],
  } as unknown as DiagramDocumentV1;
  const svg = renderDiagramSvg(document);
  const label = svg.match(/<g class="equation-label">.*?<\/g>|<text[^>]*>[^<]*<tspan font-style="normal">[^<]*<\/tspan>.*?<\/text>/s)?.[0] ?? "";
  expect(label).toContain('<tspan font-style="normal"> = 3</tspan>');
  expect(label).toContain('<tspan font-style="normal"> − 1</tspan>');
});
