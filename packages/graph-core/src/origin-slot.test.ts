// @vitest-environment node
// Edexcel puts the O in the 0's place on the axis that runs both ways (9 Dec 2026):
// Nov 2017 1F Q29 (x from -5, y from 0) and Jun 2024 1H Q22 (y = sin x, x from 0).
import { expect, it } from "vitest";
import { originLabelSlot } from "./axes";
import { createGraph, documentFromEnvelope } from "./interchange";
import { renderDiagramSvg } from "./svg";

const graph = (xNeg: number, yNeg: number) =>
  documentFromEnvelope(
    createGraph({
      originLabel: "O",
      axes: {
        x: { negativeSquares: xNeg, positiveSquares: 6, unitsPerSquare: 1 },
        y: { negativeSquares: yNeg, positiveSquares: 5, unitsPerSquare: 1 },
      },
      objects: [],
    }),
  );

const originText = (svg: string) => {
  const m = svg.match(/axis-number-origin">.*?<text x="([\d.-]+)" y="([\d.-]+)" text-anchor="(\w+)"/);
  if (!m) throw new Error("no origin label");
  return { x: Number(m[1]), y: Number(m[2]), anchor: m[3] };
};

it("keeps the corner O when both axes, or neither, run negative", () => {
  expect(originLabelSlot(graph(3, 3))).toBe("corner");
  expect(originLabelSlot(graph(0, 0))).toBe("corner");
});

it("centres the O under the y-axis among the x numbers when only x runs negative", () => {
  const document = graph(2, 0);
  expect(originLabelSlot(document)).toBe("x");
  const svg = renderDiagramSvg(document);
  const o = originText(svg);
  expect(o.anchor).toBe("middle");
  const axis = svg.match(/<g class="graph-axes"[^>]*>\s*<line[^>]*\/>\s*<line x1="([\d.-]+)"/);
  expect(o.x).toBeCloseTo(Number(axis![1]), 1);
  // Same baseline as the x numbers.
  const one = svg.match(/<text x="[\d.-]+" y="([\d.-]+)" text-anchor="middle">1<\/text>/);
  expect(o.y).toBeCloseTo(Number(one![1]), 1);
});

it("puts the O among the y numbers, level with the x-axis, when only y runs negative", () => {
  const document = graph(0, 3);
  expect(originLabelSlot(document)).toBe("y");
  const svg = renderDiagramSvg(document);
  const o = originText(svg);
  expect(o.anchor).toBe("end");
  const one = svg.match(/<text x="([\d.-]+)" y="[\d.-]+" text-anchor="end">1<\/text>/);
  expect(o.x).toBeCloseTo(Number(one![1]), 1);
});
