import { describe, expect, it } from "vitest";
import { create } from "./interchange";
import * as c from "./index";
import { steppedParts, toolSteps } from "./tool-moves";

const bisector = (answer: boolean, worked = false) =>
  create({
    spec: {
      widthCm: 9, heightCm: 9, grid: "none",
      points: [{ id: "A", x: 1, y: 4 }, { id: "B", x: 8, y: 4 }, { id: "M", x: 4.5, y: 4, answer: true }],
      objects: [{ type: "segment", from: "A", to: "B" }],
      constructions: [{ type: "perpendicular-bisector", a: "A", b: "B", radius: 4.5, answer }],
      ...(worked ? { worked: true } : {}),
    },
  });

describe("tool moves from a construction", () => {
  it("draws a perpendicular bisector as a pupil does: every arc from A, the same width from B, then the line", () => {
    const e = bisector(true);
    const steps = toolSteps(e, steppedParts(e, false));
    const kinds = steps.map((s) => s.moves.map((m) => m.kind).join(","));
    expect(kinds[0]).toMatch(/^measure,swing/);
    expect(kinds[1]).toMatch(/^swing/); // same width: no second measure
    expect(kinds[2]).toBe("rule");
    expect(kinds.at(-1)).toBe("mark"); // M last
    const first = steps[0].moves[0];
    expect(first).toMatchObject({ kind: "measure", at: { x: 1, y: 4 }, toward: 0, radius: 4.5 });
    // Every swing in a step is from one centre, and every arc is in some step.
    for (const s of steps.slice(0, 2)) expect(new Set(s.moves.filter((m) => m.kind === "swing").map((m) => (m.kind === "swing" ? m.at.x : 0))).size).toBe(1);
    const arcs = e.document.objects.filter((o) => o.type === "arc").map((o) => o.id);
    expect(steps.flatMap((s) => s.parts).filter((p) => arcs.includes(p)).sort()).toEqual([...arcs].sort());
  });

  it("rules the line through both crossings, past them", () => {
    const e = bisector(true);
    const rule = toolSteps(e, steppedParts(e, false)).flatMap((s) => s.moves).find((m) => m.kind === "rule")!;
    if (rule.kind !== "rule") throw Error("no rule");
    expect(rule.from.x).toBeCloseTo(4.5, 6);
    expect(rule.to.x).toBeCloseTo(4.5, 6);
    expect(Math.abs(rule.to.y - rule.from.y)).toBeGreaterThan(2 * Math.sqrt(4.5 ** 2 - 3.5 ** 2));
  });

  it("steps a worked example's construction but leaves the given line and points", () => {
    const e = bisector(false, true);
    const parts = steppedParts(e, true);
    expect(parts.has("A")).toBe(false);
    expect([...parts].some((p) => p.endsWith("-line"))).toBe(true);
  });

  it("opens the compasses again for a new width", () => {
    const e = create({
      spec: {
        widthCm: 12, heightCm: 8, grid: "none",
        points: [{ id: "P", x: 3, y: 4 }, { id: "Q", x: 9, y: 4 }],
        constructions: [{ type: "locus-point", point: "P", distance: 2.5, answer: true }, { type: "locus-point", point: "Q", distance: 3, answer: true }],
      },
    });
    const steps = toolSteps(e, steppedParts(e, false));
    expect(steps.filter((s) => s.moves[0]?.kind === "measure").length).toBe(2);
  });
});

describe("marked screen copies", () => {
  it("mark each part and where the centimetres are, and only when asked", () => {
    const e = bisector(true);
    expect(c.renderSvg(e, "answer")).not.toContain("data-part");
    const marked = c.renderSvg(e, "answer", { marks: true });
    expect(marked).toMatch(/data-part="[^"]*-arc1"/);
    expect(marked).toMatch(/<g data-cframe="[\d.]+ [\d.]+ [\d.]+"><\/g>/);
    // Without the marks it is the same drawing.
    expect(marked.replace(/ data-part="[^"]*"/g, "").replace(/<g data-cframe="[^"]*"><\/g>/, "")).toBe(c.renderSvg(e, "answer"));
  });
});
