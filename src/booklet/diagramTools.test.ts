import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DIAGRAM_KINDS, FAMILIES } from "../../packages/diagram-core/src/registry";
import { closeDiagramCopy, freshDiagram, openDiagramCopy, readDiagramCopy, sweepDiagramCopies, TOOL_STORAGE } from "./diagramTools";
import { a7Booklet } from "../../packages/resource-core/src/booklet-fixtures";
import { diagramEnvelope } from "../../packages/resource-core/src/schema";
import { renderBooklet, validateBooklet } from "../../packages/resource-core/src/index";
import { addItem } from "./edit";

const src = resolve(import.meta.dirname, "..");
const sources = readdirSync(src, { recursive: true, encoding: "utf8" })
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.|booklet[\\/]diagramTools/.test(f))
  .map((f) => readFileSync(join(src, f), "utf8"));

describe("diagram tools opened from a booklet card", () => {
  afterEach(() => localStorage.clear());

  it("knows where every diagram tool keeps its document", () => {
    for (const kind of DIAGRAM_KINDS) {
      const key = TOOL_STORAGE[kind];
      expect(sources.some((text) => text.includes(`"${key}"`)), `${kind}: ${key}`).toBe(true);
    }
  });

  it("opens a copy, reads back only a change, and checks it with the family", () => {
    const diagram = a7Booklet.document.lessons.flatMap((l) => l.sections.flatMap((s) => s.cards.flatMap((c) => c.items))).find((i) => i.type === "diagram");
    if (diagram?.type !== "diagram") throw Error("The example booklet has no diagram.");
    const envelope = diagramEnvelope(diagram.diagram);
    const copy = openDiagramCopy(diagram.diagram.tool, envelope);
    expect(copy.href).toMatch(new RegExp(`${FAMILIES[diagram.diagram.tool].route}\\?resourceCopy=[a-f0-9-]{36}&embed=booklet$`));
    expect(readDiagramCopy(copy)).toBeNull();
    localStorage.setItem(copy.key, JSON.stringify(envelope, null, 1));
    expect(readDiagramCopy(copy)).toEqual(envelope);
    localStorage.setItem(copy.key, JSON.stringify({ nonsense: true }));
    expect(() => readDiagramCopy(copy)).toThrow();
    closeDiagramCopy(copy);
    expect(localStorage.getItem(copy.key)).toBeNull();
    expect(() => readDiagramCopy(copy)).toThrow(/not found/);
  });

  it("keeps the bar model's storage record", () => {
    const envelope = FAMILIES["bar-model"].create({});
    const copy = openDiagramCopy("bar-model", envelope);
    expect(JSON.parse(localStorage.getItem(copy.key)!)).toEqual({ storageVersion: 1, envelope: JSON.parse(JSON.stringify(envelope)) });
    localStorage.setItem(copy.key, JSON.stringify({ storageVersion: 1, envelope: { ...JSON.parse(JSON.stringify(envelope)) }, extra: 1 }));
    expect(readDiagramCopy(copy)).toEqual(JSON.parse(JSON.stringify(envelope)));
  });

  it("sweeps copies a closed tab left behind, once they are a day old", () => {
    const old = openDiagramCopy("number-line", FAMILIES["number-line"].create({ spec: {} }));
    sweepDiagramCopies(Date.now() + 60_000);
    expect(localStorage.getItem(old.key)).not.toBeNull();
    sweepDiagramCopies(Date.now() + 25 * 60 * 60 * 1000);
    expect(localStorage.getItem(old.key)).toBeNull();
    expect(localStorage.getItem("maths-booklet-tools:booklet:diagram-copies")).toBeNull();
  });

  // Renders the booklet once per family, so its time grows with every new tool (34 families: about 5 s on CI).
  it("starts a new diagram of every family", { timeout: 30_000 }, () => {
    // The booklet before any diagram is added: validated and rendered once, not once per family.
    const b = validateBooklet(a7Booklet);
    const before = renderBooklet(b).issues.length;
    for (const kind of DIAGRAM_KINDS) {
      expect(() => diagramEnvelope({ tool: kind, envelope: freshDiagram(kind) as Record<string, unknown> }), kind).not.toThrow();
      // Added to a card as the Add menu does, the booklet stays valid. A tool's starting size may be wider than a
      // half-width card: then the layout check says so with the fix (diagrams are never shrunk), and nothing else.
      const next = validateBooklet(addItem(b, 0, 0, 0, { type: "diagram", diagram: { tool: kind, envelope: freshDiagram(kind) as Record<string, unknown> } } as never));
      const issues = renderBooklet(next).issues.slice(before);
      expect(issues.every((i) => /never shrunk/.test(i.message)), `${kind}: ${issues.map((i) => i.message).join(" ")}`).toBe(true);
    }
  });
});
