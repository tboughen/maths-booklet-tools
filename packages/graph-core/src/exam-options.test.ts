// @vitest-environment node
// Exam diagram options (Dec 2026): features Edexcel 1MA1 papers print that the Graph tool lacked.
// Each is an optional field; graphs without it print exactly as before (src/gates/goldens.test.ts).
import { describe, expect, it } from "vitest";
import { createGraph, documentFromEnvelope, graphHash, reviseGraph, validateEnvelope, canonicalEnvelope, describeGraph } from "./interchange";
import { getExportMetrics, graphPrintFacts, nameCentre, coordinatesAnchor, renderDiagramSvg } from "./svg";
import { axisTicks } from "./axes";
import { coordinateToSvg } from "./diagram";
import { isDiagramDocument } from "./legacy-validation";
import { plainText, richText } from "./rich-text";
import type { PointObject } from "./types";

const axis = (negativeSquares: number, positiveSquares: number, extra: Record<string, unknown> = {}) => ({ negativeSquares, positiveSquares, unitsPerSquare: 1, ...extra });
const make = (spec: Record<string, unknown>) => documentFromEnvelope(createGraph({ axes: { x: axis(0, 8), y: axis(0, 6) }, objects: [], ...spec }));

describe("1. axes with no numbers, and labelEvery above 10", () => {
  it("prints no numbers on a numbersHidden axis but keeps the other axis and the origin", () => {
    const d = make({ axes: { x: axis(0, 4), y: axis(0, 6, { numbersHidden: true }) } });
    expect(axisTicks(d, "y")).toEqual([]);
    expect(axisTicks(d, "x").length).toBe(4);
    const svg = renderDiagramSvg(d);
    expect(svg).toContain("axis-number-origin");
    expect(svg).not.toContain(">6</text>");
  });
  it("numbers every 20th line", () => {
    const d = make({ axes: { x: axis(0, 8), y: axis(0, 22, { labelEvery: 20 }) } });
    expect(axisTicks(d, "y").map((t) => t.value)).toEqual([20]);
    expect(() => make({ axes: { x: axis(0, 8), y: axis(0, 6, { labelEvery: 27 }) } })).toThrow();
  });
});

describe("2. axis titles with line breaks and italic runs", () => {
  it("breaks at \\n and prints *t* in mathematical italic", () => {
    const svg = renderDiagramSvg(make({ axes: { x: axis(0, 8, { title: "Time (*t* seconds)" }), y: axis(0, 6, { title: "Frequency\ndensity" }) } }));
    expect(svg).toContain(">Frequency</tspan>");
    expect(svg).toContain(">density</tspan>");
    expect(svg).toContain("Time (𝑡 seconds)");
  });
  it("refuses more than 3 lines or blank lines", () => {
    expect(() => make({ axes: { x: axis(0, 8), y: axis(0, 6, { title: "a\nb\nc\nd" }) } })).toThrow();
    expect(() => make({ axes: { x: axis(0, 8), y: axis(0, 6, { title: "a\n\nb" }) } })).toThrow();
  });
  it("leaves text without markers unchanged", () => {
    expect(richText("Distance (km) * 2")).toBe("Distance (km) * 2");
    expect(richText("**B** and *x*")).toBe("𝐁 and 𝑥");
    expect(richText("Graph 2", "bold")).toBe("𝐆𝐫𝐚𝐩𝐡 𝟐");
    expect(plainText("**B** and *x*")).toBe("B and x");
  });
});

describe("3. name styles, free text and a caption", () => {
  it("prints a shape name bold when asked", () => {
    const d = make({ objects: [{ kind: "polygon", vertices: [{ x: 1, y: 1 }, { x: 4, y: 1 }, { x: 1, y: 3 }], name: "A", nameStyle: "bold" }] });
    expect(renderDiagramSvg(d)).toContain(">𝐀</text>");
  });
  it("prints free text, italic, bold and answer-only, and keeps both copies the same size", () => {
    const d = make({
      texts: [
        { at: { x: 2, y: 3 }, text: "Graph *A*", side: "right" },
        { at: { x: 5, y: 5 }, text: "P", style: "bold" },
        { at: { x: 6, y: 1 }, text: "far note beyond the edge", side: "right", answerOnly: true },
      ],
    });
    const pupil = renderDiagramSvg(d), answer = renderDiagramSvg(d, "answer");
    expect(pupil).toContain("Graph 𝐴");
    expect(pupil).toContain(">𝐏</text>");
    expect(pupil).not.toContain("far note");
    expect(answer).toContain("graph-text-answer");
    expect(pupil.match(/width="[^"]+cm"/)![0]).toBe(answer.match(/width="[^"]+cm"/)![0]);
    expect(getExportMetrics(d).width).toBeGreaterThan(getExportMetrics(make({})).width);
  });
  it("leaves out a free text placed off the grid instead of growing the artwork", () => {
    const d = make({ texts: [{ at: { x: 100000, y: 0 }, text: "far" }] });
    expect(getExportMetrics(d).width).toBe(getExportMetrics(make({})).width);
    expect(renderDiagramSvg(d)).not.toContain(">far<");
  });
  it("prints a caption under the graph and adds height for it", () => {
    const plain = getExportMetrics(make({})), d = make({ caption: "Diagram **NOT** accurately drawn" });
    const m = getExportMetrics(d);
    expect(m.height).toBeGreaterThan(plain.height);
    expect(m.captionBaseline!).toBeGreaterThan(m.layout.plotBottom);
    expect(renderDiagramSvg(d)).toContain("Diagram 𝐍𝐎𝐓 accurately drawn");
  });
  it("keeps texts, the caption and styles through hashing, links and revisions", async () => {
    const e = createGraph({ axes: { x: axis(0, 8), y: axis(0, 6) }, texts: [{ at: { x: 1, y: 1 }, text: "T" }], caption: "C", objects: [{ kind: "point", position: { x: 1, y: 2 }, name: "A", nameStyle: "upright" }] });
    const round = validateEnvelope(JSON.parse(canonicalEnvelope(e)));
    expect(round.document.texts).toEqual([{ at: { x: 1, y: 1 }, text: "T" }]);
    expect(round.document.caption).toBe("C");
    expect((round.document.objects[0] as { nameStyle?: string }).nameStyle).toBe("upright");
    const revised = await reviseGraph({ envelope: e, baseHash: await graphHash(e), operations: [{ op: "set_texts", texts: [] }, { op: "set_caption", caption: null }] });
    expect(revised.document.texts).toBeUndefined();
    expect(revised.document.caption).toBeUndefined();
    expect(describeGraph(e)).toContain('Caption "C"');
    expect(isDiagramDocument(documentFromEnvelope(e))).toBe(true);
  });
});

describe("4. where the origin mark sits", () => {
  it("puts O below-right of the crossing when asked, and leaves the default alone", () => {
    const base = make({ axes: { x: axis(5, 5), y: axis(5, 5) } });
    const moved = make({ axes: { x: axis(5, 5), y: axis(5, 5) }, originPosition: "below-right" });
    const x = (svg: string) => Number(svg.match(/axis-number-origin"><rect x="([-\d.]+)"/)![1]);
    const origin = coordinateToSvg({ x: 0, y: 0 }, getExportMetrics(moved).layout);
    expect(x(renderDiagramSvg(moved))).toBeGreaterThan(origin.x);
    expect(x(renderDiagramSvg(base))).toBeLessThan(coordinateToSvg({ x: 0, y: 0 }, getExportMetrics(base).layout).x);
  });
  it("places the origin of sketch axes anywhere through the square counts", () => {
    const d = make({ grid: "none", axes: { x: axis(1, 5), y: axis(1, 5) }, originPosition: "above-left" });
    const { layout } = getExportMetrics(d);
    const o = coordinateToSvg({ x: 0, y: 0 }, layout);
    expect(o.x - layout.plotLeft).toBe(100);
    expect(layout.plotBottom - o.y).toBe(100);
  });
});

describe("5. nothing is cut off at the grid's edge", () => {
  it("widens the artwork for a label past the edge", () => {
    const line = (side: string) => make({ objects: [{ kind: "segment", start: { x: 0, y: 6 }, end: { x: 8, y: 6 }, labels: [{ at: { x: 8, y: 6 }, text: "(8, 6) end", side }] }] });
    expect(getExportMetrics(line("right")).width).toBeGreaterThan(getExportMetrics(line("below-left")).width);
    expect(getExportMetrics(line("above")).layout.plotTop).toBeGreaterThanOrEqual(getExportMetrics(line("below-left")).layout.plotTop);
  });
  it("draws an arrowhead that reaches past the edge outside the plot clip", () => {
    const svg = renderDiagramSvg(make({ objects: [{ kind: "segment", start: { x: 0, y: 6 }, end: { x: 6, y: 6 }, arrow: "end" }] }));
    expect(svg).toContain("vector-arrows-unclipped");
    const inside = renderDiagramSvg(make({ objects: [{ kind: "segment", start: { x: 1, y: 1 }, end: { x: 4, y: 4 }, arrow: "end" }] }));
    expect(inside).not.toContain("vector-arrows-unclipped");
  });
});

describe("6. longer labels", () => {
  it("takes a label of 60 characters", () => {
    const text = "x".repeat(60);
    expect(() => make({ objects: [{ kind: "segment", start: { x: 0, y: 0 }, end: { x: 4, y: 4 }, labels: [{ at: { x: 2, y: 2 }, text }] }] })).not.toThrow();
  });
});

describe("7. halos off", () => {
  it("drops the number boxes and text outlines only when asked", () => {
    const spec = { objects: [{ kind: "segment", start: { x: 0, y: 0 }, end: { x: 4, y: 4 }, labels: [{ at: { x: 2, y: 2 }, text: "P" }] }] };
    const on = renderDiagramSvg(make(spec)), off = renderDiagramSvg(make({ ...spec, halos: false }));
    expect(on).toContain('stroke="#ffffff"');
    expect(off).not.toContain('stroke="#ffffff"');
    expect(on).toMatch(/axis-number"><rect/);
    expect(off).not.toMatch(/axis-number"><rect/);
  });
});

describe("8. grid squares other than 1 cm", () => {
  it("prints 8 mm squares with type at its usual size", () => {
    const ten = make({}), eight = make({ squareMm: 8 });
    const a = getExportMetrics(ten), b = getExportMetrics(eight);
    expect(b.layout.square).toBe(80);
    expect(b.layout.plotRight - b.layout.plotLeft).toBe(640);
    expect(b.widthCm).toBeLessThan(a.widthCm);
    expect(renderDiagramSvg(eight)).toContain(`font-size="${renderDiagramSvg(ten).match(/font-size="([\d.]+)"/)![1]}"`);
    expect(graphPrintFacts(eight).referenceFeatures.gridPitchMm).toEqual([8]);
    expect(graphPrintFacts(make({ squareMm: 8, grid: "2mm" })).referenceFeatures.gridPitchMm).toEqual([1.6, 8]);
  });
  it("refuses squares under 4 mm or over 20 mm and does not save 10", () => {
    expect(() => make({ squareMm: 3 })).toThrow();
    expect(make({ squareMm: 10 }).squareMm).toBeUndefined();
  });
});

describe("9. point name and coordinate sides", () => {
  const point = (extra: Record<string, unknown>) => make({ objects: [{ kind: "point", id: "p", position: { x: 7, y: 3 }, name: "C", coordinates: "show", ...extra }] });
  it("keeps a right-side name to the right of the cross at the grid's edge", () => {
    const d = point({ nameSide: "right" });
    const { layout } = getExportMetrics(d);
    const cross = coordinateToSvg({ x: 7, y: 3 }, layout);
    expect(nameCentre(d.objects[0], layout, 100, d.axes)!.x).toBeGreaterThan(cross.x + 14);
  });
  it("prints the name above and the coordinates below", () => {
    const d = point({ nameSide: "above", coordinatesSide: "below" });
    const { layout } = getExportMetrics(d);
    const cross = coordinateToSvg({ x: 7, y: 3 }, layout);
    expect(nameCentre(d.objects[0], layout, 100, d.axes)!.y).toBeLessThan(cross.y);
    const at = coordinatesAnchor(d.objects[0] as PointObject, layout, 100, d.axes)!;
    expect(at.y).toBeGreaterThan(cross.y);
    expect(at.anchor).toBe("middle");
  });
});

describe("10. straight lines are not equation curves", () => {
  it("refuses a polynomial with no x² or x³ term and points to a line", () => {
    expect(() => make({ objects: [{ kind: "function", equation: { family: "polynomial", b: 2, c: 1 } }] })).toThrow(/straight line/);
  });
});
