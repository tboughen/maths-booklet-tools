import { describe, expect, it } from "vitest";
import { createGraph, describeGraph, documentFromEnvelope, graphHash, graphWarnings, reviseGraph, validateEnvelope } from "./interchange";
import { isDiagramDocument } from "./legacy-validation";
import { getExportMetrics, renderDiagramSvg } from "./svg";
import { axisTicks } from "./axes";

// A plain grid with no axes, as Edexcel Foundation transformation questions print it
// (Jun 2022 1F Q3, Nov 2019 2F Q13, tooling map item 8, Tim 18 Dec 2026).
const axes = {
  x: { negativeSquares: 0, positiveSquares: 14, unitsPerSquare: 1 },
  y: { negativeSquares: 0, positiveSquares: 10, unitsPerSquare: 1 },
};
const shape = { id: "p", kind: "polygon", vertices: [{ x: 1, y: 1 }, { x: 4, y: 1 }, { x: 1, y: 4 }], shaded: true } as const;

describe("plain grid with no axes", () => {
  it("prints only the 1 cm grid and the objects: no axes, numbers, letters, titles or origin", () => {
    const e = createGraph({
      axes: { x: { ...axes.x, title: "Time (s)" }, y: { ...axes.y, name: "v" } },
      axesHidden: true,
      objects: [shape],
    });
    expect(e.document.axesHidden).toBe(true);
    const svg = renderDiagramSvg(documentFromEnvelope(e));
    expect(svg).not.toMatch(/graph-axes|axis-number|axis-name|axis-title|axis-arrow/);
    expect(svg).toContain('class="grid-lines"');
    expect(svg).toContain('class="graph-polygon"');
    expect(svg).toContain("A one centimetre square grid with no axes");
    expect(axisTicks(e.document, "x")).toEqual([]);
  });

  it("keeps 1 cm squares at true size with an even margin on every side", () => {
    const e = createGraph({ axes, axesHidden: true, objects: [shape] });
    const { layout, widthCm, heightCm } = getExportMetrics(e.document);
    expect(layout.square).toBe(100);
    expect(layout.plotRight - layout.plotLeft).toBe(1400);
    const margins = [layout.plotLeft, layout.width - layout.plotRight, layout.plotTop, layout.height - layout.plotBottom];
    expect(new Set(margins).size).toBe(1);
    expect(widthCm).toBeCloseTo(14 + (2 * margins[0]) / 100);
    expect(heightCm).toBeCloseTo(10 + (2 * margins[0]) / 100);
    // The grid's border is a grid line like the others, as the papers print it.
    const svg = renderDiagramSvg(e.document);
    expect(svg).toMatch(/<g class="grid-lines" stroke="#a9abaa" stroke-width="[\d.]+" fill="none">/);
    expect((svg.match(/<line [^>]*\/>/g) ?? []).length).toBeGreaterThanOrEqual(15 + 11);
  });

  it("places transformation images on the grid crossings as before", () => {
    const e = createGraph({
      axes,
      axesHidden: true,
      objects: [shape, { kind: "image", of: "p", transformation: { kind: "enlarge", centre: { x: 1, y: 1 }, scaleFactor: 2 }, answerOnly: true }],
    });
    expect(e.document.objects[1]).toMatchObject({ kind: "polygon", answerOnly: true, vertices: [{ x: 1, y: 1 }, { x: 7, y: 1 }, { x: 1, y: 7 }] });
    expect((renderDiagramSvg(e.document, "answer").match(/class="graph-polygon"/g) ?? []).length).toBe(2);
    expect((renderDiagramSvg(e.document, "pupil").match(/class="graph-polygon"/g) ?? []).length).toBe(1);
  });

  it("is saved only when set, so other graphs keep their hashes, and revises both ways", async () => {
    const plain = createGraph({ axes, objects: [shape] });
    expect("axesHidden" in plain.document).toBe(false);
    const hidden = await reviseGraph({ envelope: plain, baseHash: await graphHash(plain), operations: [{ op: "set_grid", axesHidden: true }] });
    expect(hidden.document.axesHidden).toBe(true);
    expect(await graphHash(hidden)).not.toBe(await graphHash(plain));
    expect(describeGraph(hidden)).toContain("Plain grid: no axes");
    const shown = await reviseGraph({ envelope: hidden, baseHash: await graphHash(hidden), operations: [{ op: "set_grid", axesHidden: false }] });
    expect(await graphHash(shown)).toBe(await graphHash(plain));
  });

  it("refuses a sketch with no axes, and warns about reading lines with nothing to read", () => {
    expect(() => createGraph({ axes, grid: "none", axesHidden: true, objects: [] })).toThrow(/needs its axes/);
    const e = createGraph({ axes, axesHidden: true, objects: [shape] });
    expect(() => validateEnvelope({ ...e, document: { ...e.document, grid: "none" } })).toThrow(/needs its axes/);
    expect(isDiagramDocument({ ...e.document, grid: "none" })).toBe(false);
    expect(isDiagramDocument({ ...e.document, axesHidden: false })).toBe(false);
    expect(isDiagramDocument(e.document)).toBe(true);
    const reading = createGraph({ axes, axesHidden: true, objects: [{ kind: "reading", at: { x: 3, y: 4 }, read: "y" }] });
    expect(graphWarnings(reading).join(" ")).toMatch(/plain grid/);
  });

  it("works with a fine grid too", () => {
    const e = createGraph({ axes, grid: "5mm", axesHidden: true, objects: [] });
    const svg = renderDiagramSvg(e.document);
    expect(svg).toContain("grid-lines-fine");
    expect(svg).not.toContain("graph-axes");
  });
});
