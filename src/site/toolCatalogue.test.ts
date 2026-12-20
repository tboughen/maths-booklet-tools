import { describe, expect, it } from "vitest";
import { byFamily, catalogue, families, isNew, searchTool, strands } from "./toolCatalogue";
import { toolIds } from "./routes";

const tool = (id: (typeof toolIds)[number], name: string, description = "") => ({ id, name, description });

describe("Diagram builder catalogue", () => {
  it("puts every tool in a strand with at least two topics", () => {
    for (const id of toolIds) {
      expect(strands.map((s) => s.id)).toContain(catalogue[id].strand);
      expect(catalogue[id].topics.length).toBeGreaterThanOrEqual(2);
    }
  });
  it("uses the scheme's four strands, with the graph tools under Algebra", () => {
    expect(strands.map((s) => s.name)).toEqual(["Number and proportion", "Algebra", "Geometry and measure", "Statistics and probability"]);
    expect(toolIds.filter((id) => catalogue[id].strand === "algebra")).toEqual(["expanding-factorising", "graph", "value-table-graph", "function-machine", "bubble-method", "algebra-tiles", "patterns"]);
  });
  it("puts every tool in a family of its own strand, and every strand in two or three families", () => {
    for (const id of toolIds) expect(families.find((f) => f.id === catalogue[id].family)?.strand).toBe(catalogue[id].strand);
    for (const s of strands) {
      const own = families.filter((f) => f.strand === s.id);
      expect(own.length).toBeGreaterThanOrEqual(2);
      expect(own.length).toBeLessThanOrEqual(3);
    }
    // Families keep the scheme's strand order, and none is left empty.
    expect(families.map((f) => strands.findIndex((s) => s.id === f.strand))).toEqual([...families.map((f) => strands.findIndex((s) => s.id === f.strand))].sort());
    for (const f of families) expect(toolIds.some((id) => catalogue[id].family === f.id)).toBe(true);
  });
  it("groups a strand's tools by family, leaving out families with none", () => {
    const tools = toolIds.filter((id) => ["nets", "cuboids", "angles"].includes(id)).map((id) => ({ id }));
    const grouped = byFamily("geometry", tools);
    expect(grouped.map((f) => f.name)).toEqual(["Angles and shapes", "3D shapes"]);
    expect(grouped[1].list.map((t) => t.id).sort()).toEqual(["cuboids", "nets"]);
  });
  it("finds tools by teaching words and names the topic that matched", () => {
    expect(searchTool(tool("triangle", "Triangles"), "hypotenuse")).toEqual({ found: true, matched: "hypotenuse" });
    expect(searchTool(tool("construction", "Constructions and loci"), "bearings")).toEqual({ found: true, matched: "Bearings" });
    expect(searchTool(tool("triangle", "Triangles"), "triangles")).toEqual({ found: true, matched: "" });
    expect(searchTool(tool("venn", "Venn diagrams"), "pythagoras").found).toBe(false);
    expect(searchTool(tool("venn", "Venn diagrams"), "  ")).toEqual({ found: true, matched: "" });
    // A strand's name finds its tools, and the heading already says why.
    expect(searchTool(tool("graph", "Graph tool"), "algebra")).toEqual({ found: true, matched: "" });
    expect(searchTool(tool("venn", "Venn diagrams"), "algebra").found).toBe(false);
    // So does a family's name.
    expect(searchTool(tool("nets", "Nets of 3D shapes"), "measuring").found).toBe(false);
    expect(searchTool(tool("cuboids", "Cuboids"), "3d shapes").found).toBe(true);
  });
  it("shows the New badge for 30 days after a tool is added", () => {
    expect(isNew("angles", new Date("2026-11-20"))).toBe(true);
    expect(isNew("angles", new Date("2026-12-20"))).toBe(false);
    expect(isNew("graph", new Date("2026-11-20"))).toBe(false);
  });
});
