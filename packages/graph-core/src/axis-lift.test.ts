import { describe, expect, it } from "vitest";
import { createGraph, documentFromEnvelope } from "./interchange";
import { renderDiagramSvg } from "./svg";

// Tim, 5 December 2026: booklets print in black and white, so a dashed movement step that lies on an axis
// vanished into it. It is now drawn just off the axis, with short end ticks, like a measurement line.
const doc = (objects: unknown[]) =>
  documentFromEnvelope(createGraph({ axes: { x: { negativeSquares: 0, positiveSquares: 4, unitsPerSquare: 1 }, y: { negativeSquares: 0, positiveSquares: 4, unitsPerSquare: 1 } }, objects }));
const seg = (a: [number, number], b: [number, number], strokeStyle = "dashed") => ({ kind: "segment", start: { x: a[0], y: a[1] }, end: { x: b[0], y: b[1] }, strokeStyle });

describe("movement steps on an axis (axis lift)", () => {
  it("lifts a dashed step on the x-axis and moves one on the y-axis right, each with two end ticks", () => {
    const svg = renderDiagramSvg(doc([seg([0, 0], [2, 0]), seg([0, 1], [0, 3])]));
    expect(svg.match(/class="graph-axis-lift"/g)?.length).toBe(2);
  });
  it("leaves steps off the axes, solid segments and the plain drawing alone", () => {
    const svg = renderDiagramSvg(doc([seg([1, 1], [3, 1]), seg([0, 0], [2, 0], "solid"), seg([2, 0], [2, 3])]));
    expect(svg).not.toContain("graph-axis-lift");
  });
});
