import { describe, expect, it } from "vitest";
import { apply, canonical, defaultEnvelope, renderSvg } from "../../packages/value-graph-core/src/interchange";
import { workedVersion } from "./export";

describe("answers copy (ALG-03)", () => {
  it("works out only the pupil spaces, keeps given values and never changes the saved table", () => {
    const base = defaultEnvelope();
    const [first, second] = base.document.columns;
    const pupil = apply(base, [
      { op: "set_cell", columnId: first.id, y: { kind: "value", value: "99" } },
      { op: "set_cell", columnId: second.id, y: { kind: "answer-line" } },
    ]);
    const before = canonical(pupil);
    const worked = workedVersion(pupil)!;
    expect(canonical(pupil)).toBe(before);
    const cols = worked.document.columns;
    // A given value stays as typed, even when it disagrees with the equation.
    expect(cols[0].y).toEqual({ kind: "value", value: "99" });
    expect(cols.every((c) => c.y.kind === "value")).toBe(true);
    expect(worked.document.graph.series.find((s) => s.id === "points")?.points).toHaveLength(cols.length);
    expect(renderSvg(worked)).not.toBe(renderSvg(pupil));
  });
});
