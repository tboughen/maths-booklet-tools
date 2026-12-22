// @vitest-environment node
// Exam diagram options, batch 2 (Dec 2026): unmarked named points, chosen axis numbers, fine
// grids with a chosen pitch and two weights, and sums of equation curves. Each is optional;
// graphs without them print as before (src/gates/goldens.test.ts).
import { describe, expect, it } from "vitest";
import { createGraph, describeGraph, documentFromEnvelope, graphHash, reviseGraph, validateEnvelope, canonicalEnvelope } from "./interchange";
import { graphPrintFacts, renderDiagramSvg } from "./svg";
import { axisTicks } from "./axes";
import { isDiagramDocument } from "./legacy-validation";
import { withGrid } from "./diagram";
import { formatFunction, functionValue, asymptotes } from "./function";
import type { FunctionEquation } from "./types";

const axis = (negativeSquares: number, positiveSquares: number, extra: Record<string, unknown> = {}) => ({ negativeSquares, positiveSquares, unitsPerSquare: 1, ...extra });
const spec = (extra: Record<string, unknown>) => ({ axes: { x: axis(0, 8), y: axis(0, 6) }, objects: [], ...extra });
const make = (extra: Record<string, unknown>) => documentFromEnvelope(createGraph(spec(extra)));
const roundTrip = (extra: Record<string, unknown>) => {
  const e = createGraph(spec(extra));
  const again = validateEnvelope(JSON.parse(canonicalEnvelope(e)));
  expect(isDiagramDocument(again.document)).toBe(true);
  return again;
};

describe("unmarked named points", () => {
  it("prints the name without the cross", () => {
    const marked = renderDiagramSvg(make({ objects: [{ kind: "point", position: { x: 2, y: 3 }, name: "A" }] }));
    const bare = renderDiagramSvg(make({ objects: [{ kind: "point", position: { x: 2, y: 3 }, name: "A", marker: "none" }] }));
    const cross = (svg: string) => (svg.match(/<path d="M [\d.]+ [\d.]+ L [\d.]+ [\d.]+ M /g) ?? []).length;
    expect(cross(marked)).toBe(1);
    expect(cross(bare)).toBe(0);
    expect(bare).toContain("𝐴");
  });
  it("keeps marker through saving, and refuses other markers", () => {
    const d = roundTrip({ objects: [{ kind: "point", position: { x: 2, y: 3 }, name: "A", marker: "none" }] });
    expect(d.document.objects[0]).toMatchObject({ marker: "none" });
    expect(describeGraph(d)).toContain("unmarked point");
    expect(() => make({ objects: [{ kind: "point", position: { x: 2, y: 3 }, marker: "dot" }] })).toThrow();
  });
});

describe("chosen axis numbers", () => {
  it("numbers only the chosen values, with text where given, off the 1 cm lines too", () => {
    const d = make({ axes: { x: axis(0, 8, { numbers: [{ at: 7.5 }, { at: 3, text: "three" }, { at: 0 }] }), y: axis(0, 4) } });
    expect(axisTicks(d, "x")).toEqual([
      { index: 3, value: 3, label: "three" },
      { index: 7.5, value: 7.5, label: "7.5" },
    ]);
    const svg = renderDiagramSvg(d);
    expect(svg).toContain(">three</text>");
    expect(svg).not.toContain(">5</text>");
  });
  it("prints negative values with a minus sign and keeps numbers through saving", () => {
    const d = roundTrip({ axes: { x: axis(4, 4, { numbers: [{ at: -2 }, { at: 4 }] }), y: axis(0, 6) } });
    expect(axisTicks(d.document, "x").map((t) => t.label)).toEqual(["−2", "4"]);
    expect(describeGraph(d)).toContain("x-axis numbered at -2, 4");
  });
  it("refuses numbers off the axis, twice, or with numbersHidden", () => {
    expect(() => make({ axes: { x: axis(0, 8, { numbers: [{ at: 9 }] }), y: axis(0, 6) } })).toThrow(/off it/);
    expect(() => make({ axes: { x: axis(0, 8, { numbers: [{ at: 2 }, { at: 2 }] }), y: axis(0, 6) } })).toThrow(/twice/);
    expect(() => make({ axes: { x: axis(0, 8, { numbers: [{ at: 2 }], numbersHidden: true }), y: axis(0, 6) } })).toThrow(/not both/);
  });
  it("labelEvery 5 numbers every 5th line (already possible)", () => {
    const d = make({ axes: { x: axis(0, 15, { labelEvery: 5 }), y: axis(0, 6) } });
    expect(axisTicks(d, "x").map((t) => t.value)).toEqual([5, 10, 15]);
  });
});

describe("fine grid pitch and weights", () => {
  it("draws 2 mm lines in 2 cm squares with every square line heavy", () => {
    const d = make({ squareMm: 20, grid: "2mm", fineMm: 2, gridWeights: 2, axes: { x: axis(0, 4), y: axis(0, 3) } });
    const svg = renderDiagramSvg(d);
    const fine = svg.match(/<g class="grid-lines grid-lines-fine"[^>]*>(.*?)<\/g>/)![1];
    expect((fine.match(/<line/g) ?? []).length).toBe(4 * 9 + 1 * 0 + (5 * 0) + 3 * 9);
    expect(svg).not.toContain('<g class="grid-lines" ');
    expect(svg).toContain("grid-lines-heavy");
    expect(graphPrintFacts(d).referenceFeatures.gridPitchMm).toEqual([2, 20]);
  });
  it("keeps three weights without gridWeights", () => {
    const svg = renderDiagramSvg(make({ grid: "2mm", axes: { x: axis(0, 4), y: axis(0, 3) } }));
    expect(svg).toContain('<g class="grid-lines" ');
  });
  it("refuses a pitch that does not split the square, or a fine pitch without a fine grid", () => {
    expect(() => make({ squareMm: 20, grid: "2mm", fineMm: 3 })).toThrow(/equal parts/);
    expect(() => make({ fineMm: 2 })).toThrow(/needs grid/);
    expect(() => make({ gridWeights: 2 })).toThrow(/needs grid/);
    expect(() => make({ grid: "5mm", gridWeights: 3 })).toThrow();
  });
  it("keeps the options through saving and revisions", async () => {
    const d = roundTrip({ squareMm: 20, grid: "2mm", fineMm: 2, gridWeights: 2 });
    expect(d.document).toMatchObject({ fineMm: 2, gridWeights: 2 });
    const e = createGraph(spec({ squareMm: 20, grid: "2mm", fineMm: 2, gridWeights: 2 }));
    const revised = await reviseGraph({ envelope: e, baseHash: await graphHash(e), operations: [{ op: "set_grid", fineMm: null, gridWeights: null }] });
    expect(revised.document.fineMm).toBeUndefined();
    expect(revised.document.gridWeights).toBeUndefined();
  });
  it("drops fineMm and gridWeights when the grid becomes 1 cm or none, in revisions and the editor", async () => {
    const e = createGraph(spec({ squareMm: 20, grid: "2mm", fineMm: 2, gridWeights: 2 }));
    for (const grid of ["1cm", "none"] as const) {
      const revised = await reviseGraph({ envelope: e, baseHash: await graphHash(e), operations: [{ op: "set_grid", grid }] });
      expect(revised.document.fineMm).toBeUndefined();
      expect(revised.document.gridWeights).toBeUndefined();
      const edited = withGrid(documentFromEnvelope(e), grid);
      expect(edited).not.toHaveProperty("fineMm");
      expect(edited).not.toHaveProperty("gridWeights");
      expect(isDiagramDocument(edited)).toBe(true);
    }
    expect(withGrid(documentFromEnvelope(e), "1cm")).not.toHaveProperty("grid");
    // Moving between fine grids keeps them; an explicit fine pitch with a 1 cm grid is still refused.
    expect(withGrid(documentFromEnvelope(e), "5mm")).toMatchObject({ fineMm: 2, gridWeights: 2 });
    await expect(reviseGraph({ envelope: e, baseHash: await graphHash(e), operations: [{ op: "set_grid", grid: "1cm", fineMm: 2 }] })).rejects.toThrow(/needs grid/);
  });
  it("prints a 5 mm grid at one weight with gridWeights 1", () => {
    const svg = renderDiagramSvg(make({ grid: "5mm", gridWeights: 1, axes: { x: axis(0, 4), y: axis(0, 3) } }));
    expect(svg).not.toContain("grid-lines-heavy");
    expect(svg).not.toContain("grid-lines-fine");
    const all = svg.match(/<g class="grid-lines"[^>]*>(.*?)<\/g>/)![1];
    expect((all.match(/<line/g) ?? []).length).toBe(9 + 7);
    const plain = renderDiagramSvg(make({ axes: { x: axis(0, 4), y: axis(0, 3) } }));
    expect(svg.match(/<g class="grid-lines" [^>]*>/)![0]).toBe(plain.match(/<g class="grid-lines" [^>]*>/)![0]);
  });
});

describe("sums of equation curves", () => {
  const sum: FunctionEquation = { family: "sum", terms: [{ family: "polynomial", a: 1, b: 0, c: 0 }, { family: "reciprocal", k: 1, c: 0 }] };
  it("adds the values and gradients, with the terms' asymptotes", () => {
    expect(functionValue(sum, 2)).toEqual({ y: 4.5, slope: 4 - 0.25 });
    expect(functionValue(sum, 0)).toBeNull();
    expect(asymptotes(sum, -3, 3)).toEqual([0]);
    expect(formatFunction(sum)).toBe("y = x² + 1/x");
    expect(formatFunction({ family: "sum", terms: [{ family: "polynomial", a: 0, b: 1, c: 0 }, { family: "reciprocal", k: -2, c: 0 }] })).toBe("y = x − 2/x");
  });
  it("draws through the connector, saves and describes", () => {
    const d = roundTrip({ axes: { x: axis(4, 4), y: axis(6, 10) }, objects: [{ kind: "function", equation: { family: "sum", terms: [{ family: "polynomial", a: 1 }, { family: "reciprocal", k: 1 }] } }] });
    expect(d.document.objects[0]).toMatchObject({ equation: sum });
    expect(describeGraph(d)).toContain("curve y = x² + 1/x");
    const svg = renderDiagramSvg(d.document);
    expect((svg.match(/ M /g) ?? []).length + (svg.match(/d="M /g) ?? []).length).toBeGreaterThan(1);
  });
  it("lets a polynomial term be linear but refuses nested sums and one term", () => {
    expect(() => make({ objects: [{ kind: "function", equation: { family: "sum", terms: [{ family: "polynomial", b: 1 }, { family: "reciprocal", k: 1 }] } }] })).not.toThrow();
    expect(() => make({ objects: [{ kind: "function", equation: { family: "sum", terms: [{ family: "reciprocal", k: 1 }] } }] })).toThrow();
    expect(() => make({ objects: [{ kind: "function", equation: { family: "sum", terms: [sum, { family: "reciprocal", k: 1 }] } }] })).toThrow();
  });
});
