import { describe, expect, it } from "vitest";
import { createGraph, documentFromEnvelope } from "./interchange";
import { renderDiagramSvg } from "./svg";

// Tim, 5 December 2026: booklets print in black and white, so a dashed movement step that lies on an axis
// vanished into it. The step stays in its true place, from perfect point to perfect point, and the axis is
// broken (cut away in white) under it so its dashes show.
const doc = (objects: unknown[]) =>
  documentFromEnvelope(createGraph({ axes: { x: { negativeSquares: 0, positiveSquares: 4, unitsPerSquare: 1 }, y: { negativeSquares: 0, positiveSquares: 4, unitsPerSquare: 1 } }, objects }));
const seg = (a: [number, number], b: [number, number], strokeStyle = "dashed", extra: Record<string, unknown> = {}) => ({ kind: "segment", start: { x: a[0], y: a[1] }, end: { x: b[0], y: b[1] }, strokeStyle, ...extra });
const lines = (svg: string) => [...svg.matchAll(/<line ([^>]*)\/>/g)].map((m) => m[1]);

describe("movement steps on an axis (axis break)", () => {
  it("breaks the axis under a dashed step on either axis and keeps the step exactly on the axis", () => {
    const svg = renderDiagramSvg(doc([seg([0, 0], [2, 0]), seg([0, 1], [0, 3])]));
    const cuts = lines(svg).filter((l) => l.includes("graph-axis-break"));
    expect(cuts).toHaveLength(2);
    // Each cut runs along its step's axis (same y for the x-axis step, same x for the y-axis step).
    const num = (l: string, k: string) => Number(new RegExp(`${k}="([-\\d.]+)"`).exec(l)?.[1]);
    expect(num(cuts[0], "y1")).toBe(num(cuts[0], "y2"));
    expect(num(cuts[1], "x1")).toBe(num(cuts[1], "x2"));
  });
  it("puts every break before the plotted lines, so a cut never covers another line", () => {
    const svg = renderDiagramSvg(doc([{ kind: "line", start: { x: 0, y: 0 }, end: { x: 2, y: 4 } }, seg([0, 0], [2, 0])]));
    expect(svg.indexOf("graph-axis-break")).toBeLessThan(svg.indexOf("stroke-dasharray"));
  });
  it("in the answers copy, an answer-only step's break still sits under the pupil lines", () => {
    const svg = renderDiagramSvg(doc([{ kind: "segment", start: { x: 1, y: 0 }, end: { x: 2, y: 2 }, strokeStyle: "solid" }, seg([0, 0], [3, 0], "dashed", { answerOnly: true })]), "answer");
    expect(svg.indexOf("graph-axis-break")).toBeGreaterThan(-1);
    // It is drawn first in the pupil group, so the pupil segment that meets the axis is painted over it.
    expect(svg.indexOf("graph-axis-break")).toBeLessThan(svg.indexOf("graph-answers"));
  });
  it("leaves steps off the axes, solid segments and vectors alone", () => {
    const svg = renderDiagramSvg(doc([seg([1, 1], [3, 1]), seg([0, 0], [2, 0], "solid"), seg([2, 0], [2, 3]), seg([0, 0], [2, 0], "dashed", { arrow: "end" })]));
    expect(svg).not.toContain("graph-axis-break");
  });
});
