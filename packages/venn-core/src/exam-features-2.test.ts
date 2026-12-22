import { describe, expect, it } from "vitest";
import { canonical, geometry, renderSvg } from "./index";
import { apply, createVenn, hash } from "./interchange";
import { examples } from "./examples";

/** Exam parity, batch 2 (22 December 2026): label places on the loops and spread members. Absent, nothing changes. */
describe("Venn exam features, batch 2", () => {
  it("adds no new keys to any example", () => {
    for (const x of examples) {
      const text = JSON.stringify([x.make(false), x.make(true)]);
      expect(text).not.toContain("labelAngles");
      expect(text).not.toContain("memberStyle");
    }
  });

  it("puts a set label on its loop at the chosen angle", () => {
    const e = createVenn({ spec: { sets: 2, labelAngles: [90, null, null] } });
    const g = geometry(e);
    const a = g.circles[0];
    // 90° is the top of loop A.
    expect(g.labelPoints[1].x).toBeCloseTo(a.x, 6);
    expect(g.labelPoints[1].y).toBeCloseTo(a.y - a.ry, 6);
    // B keeps its standard place.
    expect(g.labelPoints[2]).toEqual(geometry(createVenn({ spec: { sets: 2 } })).labelPoints[2]);
    expect(() => createVenn({ spec: { sets: 2, labelAngles: [90, null, 270] } })).toThrow(/own sets/);
  });

  it("clears label angles with null and drops C's angle when the diagram loses its third set", async () => {
    const e = createVenn({ spec: { sets: 3, labelAngles: [null, null, 270] } });
    const two = apply(e, [{ op: "set_layout", sets: 2 }]);
    expect(canonical(two)).not.toContain("labelAngles");
    const back = apply(createVenn({ spec: { sets: 2, labelAngles: [120, 60, null] } }), [{ op: "set_layout", labelAngles: null }]);
    expect(canonical(back)).not.toContain("labelAngles");
    expect(typeof (await hash(back))).toBe("string");
  });

  it("spreads members without commas when asked", () => {
    const regions = [{ mask: 1, region: { kind: "members" as const, text: "2, 4, 8" } }];
    const commas = renderSvg(createVenn({ spec: { sets: 2, regions } }));
    const spread = createVenn({ spec: { sets: 2, regions, memberStyle: "spread" } });
    expect(commas).toContain(">,<");
    expect(renderSvg(spread)).not.toContain(">,<");
    expect(canonical(createVenn({ spec: { sets: 2, regions, memberStyle: "commas" } }))).not.toContain("memberStyle");
    const back = apply(spread, [{ op: "set_layout", memberStyle: "commas" }]);
    expect(canonical(back)).not.toContain("memberStyle");
  });
});
