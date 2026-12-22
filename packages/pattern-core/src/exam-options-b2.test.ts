// Exam diagram options, batch 2 (Dec 2026): a fixed grid for "draw the next pattern", the gap
// between patterns and flat-topped hexagons. Each is optional; patterns without them print as before.
import { describe, expect, it } from "vitest";
import { canonical, create, forView, layout, newGrowing, renderSvg, setPattern, validate, type Growing } from "./index";
import { create as connectorCreate } from "./interchange";

const growing = (extra: Partial<Growing>) => setPattern(create(), (p) => ({ ...(p as Growing), ...extra }));

describe("a fixed grid for the pattern to draw", () => {
  it("prints every draw pattern on columns × rows cells, with the answer in the middle on grid lines", () => {
    const e = growing({ drawGrid: { columns: 12, rows: 7 } });
    const g = layout(e);
    const draw = g.placed.find((pl) => pl.state === "draw")!;
    expect(draw.w).toBeCloseTo(12 * 7);
    expect(draw.h).toBeCloseTo(7 * 7);
    const answer = renderSvg(forView(e, "answer", true));
    const m = /translate\(([\d.]+) ([\d.]+)\)"><rect[^>]*stroke="#cc0000"/.exec(answer)!;
    // Pattern 4 of the L is 5 × 5 cells: 3 cells in from the left of 12, 1 down from the top of 7.
    expect(Number(m[1]) - draw.x).toBeCloseTo(3 * 7);
    expect(Number(m[2]) - draw.y).toBeCloseTo(1 * 7);
    expect(JSON.parse(canonical(e)).document.pattern.drawGrid).toEqual({ columns: 12, rows: 7 });
  });
  it("refuses a grid the answer does not fit", () => {
    expect(() => growing({ drawGrid: { columns: 3, rows: 3 } })).toThrow(/does not fit/);
  });
});

describe("the gap between patterns", () => {
  it("spaces patterns by gapMm", () => {
    const steps = newGrowing().steps.map((s) => ({ ...s, state: "drawn" as const }));
    const near = layout(growing({ steps, caption: "" })),
      far = layout(growing({ steps, caption: "", gapMm: 25 }));
    expect(far.placed[1].x - far.placed[0].x - (near.placed[1].x - near.placed[0].x)).toBeCloseTo(15);
  });
});

describe("flat-topped hexagons", () => {
  const hex = (flat: boolean) =>
    growing({ tile: "hexagon", rule: { type: "arms", core: [{ x: 0, y: 0 }], coreShade: "white", arms: [{ from: { x: 1, y: 0 }, dx: 1, dy: 0, start: 1, grow: 1, shade: "white" }] }, ...(flat ? { hexagons: "flat" as const } : {}) });
  it("draws hexagons with a flat top edge, columns 1.5 R apart, odd columns half a hexagon lower", () => {
    const svg = renderSvg(hex(true));
    const first = /<path d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)Z"/.exec(svg)!.slice(1).map(Number);
    // Vertices at 0°, 60°, 120°... : the 60° and 120° corners share a y (the bottom edge is flat).
    expect(first[3]).toBeCloseTo(first[5]);
    const d = layout(hex(true)).placed[0];
    const s = 7, R = s / Math.sqrt(3);
    expect(d.w).toBeCloseTo(R * 2 + 1.5 * R);
    expect(d.h).toBeCloseTo(s * 1.5);
    expect(renderSvg(hex(false))).not.toBe(svg);
  });
  it("needs the hexagon tile", () => {
    expect(() => growing({ hexagons: "flat" })).toThrow(/hexagon tile/);
  });
  it("is accepted by the connector spec", () => {
    const e = connectorCreate({ spec: { pattern: { mode: "growing", tile: "hexagon", hexagons: "flat", gapMm: 20, drawGrid: { columns: 12, rows: 7 }, rule: { type: "arms", core: [{ x: 0, y: 0 }], coreShade: "white", arms: [] }, steps: [{ n: 1, state: "drawn" }, { n: 2, state: "draw" }] } } });
    expect(validate(e).document.pattern).toMatchObject({ hexagons: "flat", gapMm: 20 });
  });
});
