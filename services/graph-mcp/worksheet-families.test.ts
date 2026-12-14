// @vitest-environment node
// Every registered diagram family can be placed in a worksheet and printed to the vector PDF.
import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { PDFDocument } from "pdf-lib";
import { DIAGRAM_KINDS, FAMILIES, drawDiagram } from "../../packages/diagram-core/src/registry";
import { renderResource, validate, type Resource } from "../../packages/resource-core/src/index";
import { treeDiagrams } from "../../packages/resource-core/src/fixtures";
import { worksheetPdf } from "./worksheet-pdf";

/** Small, card-sized settings for each family. */
const SPECS: Record<(typeof DIAGRAM_KINDS)[number], Record<string, unknown> | undefined> = {
  graph: { axes: { x: { negativeSquares: 3, positiveSquares: 3, unitsPerSquare: 1 }, y: { negativeSquares: 3, positiveSquares: 3, unitsPerSquare: 1 } }, objects: [{ kind: "point", id: "p", position: { x: 1, y: 2 } }] },
  "ratio-table": undefined,
  "value-graph": undefined,
  cuboids: undefined,
  "number-line": { widthCm: 10 },
  venn: { widthCm: 10 },
  "algebra-grid": undefined,
  "bar-model": undefined,
  charts: { example: undefined, kind: "bar", categories: ["A", "B", "C"], series: [{ name: "Pupils", values: ["3", "5", null] }] },
  "probability-tree": undefined,
  construction: { widthCm: 9, heightCm: 7, points: [{ id: "A", x: 1.5, y: 3.5 }, { id: "B", x: 7.5, y: 3.5 }], objects: [{ type: "segment", from: "A", to: "B" }], constructions: [{ type: "perpendicular-bisector", a: "A", b: "B" }] },
  elevations: { heights: [[2, 1], [1, 0]], panels: [{ view: "isometric" }, { view: "front", state: "answer" }] },
  "frequency-tree": { total: "60", groups: [{ name: "boys", count: "32", children: [{ name: "school lunch", count: "24" }, { name: "packed lunch", count: "8", countHidden: true }] }, { name: "girls", count: "28", countHidden: true }] },
  "two-way-table": { columns: ["Walk", "Bus"], rows: [{ heading: "Year 7", cells: ["12", { text: "8", hidden: true }, "20"] }, { heading: "Year 8", cells: ["", "9", "15"] }] },
  angles: { figure: { type: "parallel" }, angles: [{ id: "p1-ur", text: "58" }, { id: "p2-ul", text: "x", answer: "122" }] },
  area: { preset: "l-shape", labels: [{ id: "e1", text: "12 cm" }, { id: "e6", text: "10 cm" }, { id: "area", answer: "85 cm²" }] },
  figures: { example: "two-tangents" },
  solids: { example: "cylinder-tank" },
  "sample-space": { rows: ["H", "T"], columns: ["1", "2", "3"], cells: [["H1", { text: "H2", hidden: true }, ""]] },
  "factor-tree": { root: "36", complete: true },
  nets: { nets: [{ preset: { type: "cube", net: 5 }, faces: [{ mark: "dot" }, null, null, null, null, { mark: { kind: "dot", hidden: true } }] }] },  "written-method": { method: "multiply", numbers: ["546", "43"], complete: true },
  "function-machine": { ops: ["× 3", "− 8"], start: "6", complete: true },
  "bubble-method": { start: "y = 3x + 2", steps: [{ bubble: "−2", line: { text: "y − 2 = 3x", hidden: true } }] },
  map: { widthCm: 10, heightCm: 6, frame: true, features: [{ type: "coast", points: [[0, 2], [5, 2.6], [10, 2]], name: "Sea", nameAt: [1, 5] }], points: [{ id: "L", x: 3, y: 4 }], scale: { value: "1 km" } },
  "early-number": { items: [{ type: "frame", a: 6, hidden: 4, label: { text: "4", hidden: true } }, { type: "part-whole", whole: "10", parts: ["6", ""] }, { type: "card", number: 12, word: "hidden" }] },
  money: { items: [{ type: "coin", coin: "20p", label: { text: "20p", hidden: true } }, { type: "coin", coin: "£1", face: "heads", label: "" }, { type: "space" }], total: { value: "" } },
  "fraction-shapes": { items: [{ type: "polygon", sides: 10, shaded: [0, 1, 2], label: { text: "3/10", hidden: true } }, { type: "rectangle", columns: 5, rows: 2, answer: [0, 1, 2, 3], label: "" }] },
  patterns: { example: "draw-pattern-4" },
  "calculator-display": { display: { input: "6.3×10^8÷1.4×10^-3", result: { format: "standard", mantissa: { text: "4.5", state: "hidden" }, exponent: { text: "11", state: "hidden" } } }, sequence: "6.3 ×10^x 8 =" },
  measures: { picture: { type: "ruler", objectCm: 7, object: "pencil", reading: { text: "7", hidden: true } } },
  "probability-objects": { objects: [{ type: "spinner", labels: ["1", { text: "2", hidden: true }, "3", ""] }, { type: "dice" }] },
  "algebra-tiles": { tiles: "2a²b + ab² − a²b", answer: "", collect: true },
  triangle: { widthCm: 8 },
};
const clean = (spec: Record<string, unknown> | undefined) => spec && Object.fromEntries(Object.entries(spec).filter(([, v]) => v !== undefined));

function withDiagram(diagram: { tool: string; spec?: unknown; envelope?: unknown }): unknown {
  const r = structuredClone(treeDiagrams) as Resource;
  // Replace the first card's items with this one diagram, on the first side.
  r.document.sides[0].columns[0].cards[0].items = [{ type: "text", text: "Use the diagram." }, { type: "diagram", diagram } as never];
  return r;
}
const roots = { text: resolve("assets/resource-fonts"), diagrams: resolve("assets/graph-fonts") };

describe("worksheet diagrams from every family", () => {
  it.each([...DIAGRAM_KINDS])("places a %s from its spec, saves its envelope and prints both copies", async (kind) => {
    const spec = clean(SPECS[kind]);
    const resource = validate(withDiagram({ tool: kind, ...(spec ? { spec } : { spec: {} }) }));
    const item = resource.document.sides[0].columns[0].cards[0].items[1] as { diagram: { tool: string; envelope?: unknown; spec?: unknown } };
    // A saved worksheet holds the built envelope, never the spec.
    expect(item.diagram.spec).toBeUndefined();
    expect(item.diagram.envelope).toEqual(FAMILIES[kind].create(spec ? { spec } : { spec: {} }));
    // The same envelope can be given back unchanged.
    expect(validate(withDiagram({ tool: kind, envelope: item.diagram.envelope }))).toEqual(resource);
    const size = drawDiagram(kind, item.diagram.envelope, "pupil");
    for (const view of ["pupil", "answers"] as const) {
      const rendered = renderResource(resource, { view });
      const problems = rendered.issues.map((i) => i.message).filter((m) => !/mm wide; the card has|too full|needs .* mm/.test(m));
      expect(problems, `${kind} ${view}`).toEqual([]);
      // The diagram is embedded at its own printed size in millimetres.
      expect(rendered.pages[0]).toContain(`width="${+size.widthMm.toFixed(2)}"`);
      const pdf = await worksheetPdf(rendered.pages, `${kind} test`, roots);
      const doc = await PDFDocument.load(pdf);
      expect(doc.getPageCount()).toBe(2);
    }
  }, 60000);
  it("prints an Edexcel-style graph (names, axis titles, fine grid, italic O) in the worksheet PDF", async () => {
    const spec = {
      originLabel: "O",
      grid: "2mm",
      axes: {
        x: { negativeSquares: 0, positiveSquares: 6, unitsPerSquare: 30, origin: 720, labelEvery: 2, format: "time", title: "Time of day" },
        y: { negativeSquares: 0, positiveSquares: 5, unitsPerSquare: 5, title: "Distance (km)" },
      },
      objects: [
        { kind: "segment", id: "l", start: { x: 720, y: 0 }, end: { x: 810, y: 20 }, name: "L1" },
        { kind: "point", id: "a", position: { x: 810, y: 20 }, name: "A" },
      ],
    };
    const resource = validate(withDiagram({ tool: "graph", spec }));
    const rendered = renderResource(resource, { view: "pupil" });
    expect(rendered.pages[0]).toContain("Distance (km)");
    expect(rendered.pages[0]).toContain("𝐋");
    const pdf = await worksheetPdf(rendered.pages, "edexcel graph test", roots);
    expect((await PDFDocument.load(pdf)).getPageCount()).toBe(2);
  }, 60000);
  it.each(["boxplot-heights", "stemleaf-heights", "timeseries-quarters"])("places the %s chart example in a worksheet, hidden answers pink only on the answers copy", async (example) => {
    const resource = validate(withDiagram({ tool: "charts", spec: { example } }));
    for (const view of ["pupil", "answers"] as const) {
      const rendered = renderResource(resource, { view });
      const problems = rendered.issues.map((i) => i.message).filter((m) => !/mm wide; the card has|too full|needs .* mm/.test(m));
      expect(problems, `${example} ${view}`).toEqual([]);
      expect(rendered.pages[0].includes("#cc0000"), `${example} ${view}`).toBe(view === "answers");
      const pdf = await worksheetPdf(rendered.pages, `${example} test`, roots);
      expect((await PDFDocument.load(pdf)).getPageCount()).toBe(2);
    }
  }, 60000);
  it("refuses a diagram with both or neither of spec and envelope, and names a bad spec field", () => {
    expect(() => validate(withDiagram({ tool: "venn" }))).toThrow(/envelope or its spec/);
    expect(() => validate(withDiagram({ tool: "venn", spec: {}, envelope: {} }))).toThrow(/envelope or its spec/);
    expect(() => validate(withDiagram({ tool: "charts", spec: { categories: "A" } }))).toThrow(/statistical chart: spec\.categories/);
    expect(() => validate(withDiagram({ tool: "spirograph", spec: {} }))).toThrow();
  });
});
