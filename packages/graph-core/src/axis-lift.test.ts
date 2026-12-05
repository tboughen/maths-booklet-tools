import { describe, expect, it } from "vitest";
import { createGraph, documentFromEnvelope } from "./interchange";
import { renderDiagramSvg } from "./svg";

// Tim, 5 December 2026: booklets print in black and white, so a dashed movement step that lies on an axis
// vanished into it. It is now drawn just off the axis, with short end ticks, like a measurement line.
const doc = (objects: unknown[]) =>
  documentFromEnvelope(createGraph({ axes: { x: { negativeSquares: 0, positiveSquares: 4, unitsPerSquare: 1 }, y: { negativeSquares: 0, positiveSquares: 4, unitsPerSquare: 1 } }, objects }));
const seg = (a: [number, number], b: [number, number], strokeStyle = "dashed", extra: Record<string, unknown> = {}) => ({ kind: "segment", start: { x: a[0], y: a[1] }, end: { x: b[0], y: b[1] }, strokeStyle, ...extra });
const baseline = (svg: string, text: string) => Number(new RegExp(`y="([\\d.]+)"[^>]*>${text}<`).exec(svg)?.[1]);

describe("movement steps on an axis (axis lift)", () => {
  it("lifts a dashed step on the x-axis and moves one on the y-axis right, each with two end ticks", () => {
    const svg = renderDiagramSvg(doc([seg([0, 0], [2, 0]), seg([0, 1], [0, 3])]));
    expect(svg.match(/class="graph-axis-lift"/g)?.length).toBe(2);
  });
  it("leaves steps off the axes, solid segments and the plain drawing alone", () => {
    const svg = renderDiagramSvg(doc([seg([1, 1], [3, 1]), seg([0, 0], [2, 0], "solid"), seg([2, 0], [2, 3])]));
    expect(svg).not.toContain("graph-axis-lift");
  });
  it("leaves a vector (its head marks the true end) where it is", () => {
    expect(renderDiagramSvg(doc([seg([0, 0], [2, 0], "dashed", { arrow: "end" })]))).not.toContain("graph-axis-lift");
  });
  it("moves a label on the lifted side with the step and keeps one on the far side clear of the axis", () => {
    const above = (lifted: boolean) => renderDiagramSvg(doc([seg([0, 0], [2, 0], lifted ? "dashed" : "solid", { labels: [{ at: { x: 1, y: 0 }, text: "k", side: "above" }] })]));
    expect(baseline(above(true), "k")).toBeLessThan(baseline(above(false), "k"));
    const below = (lifted: boolean) => renderDiagramSvg(doc([seg([0, 0], [2, 0], lifted ? "dashed" : "solid", { labels: [{ at: { x: 1, y: 0 }, text: "k", side: "below" }] })]));
    expect(baseline(below(true), "k")).toBe(baseline(below(false), "k"));
  });
});
