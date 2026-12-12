import { describe, expect, it } from "vitest";
import { create, label, layout, measureArms, measureNotes, validate } from "./index";
import { sourceExamples } from "./examples";

const accurate = (widthCm: number) => {
  const e = structuredClone(create("scalene"));
  e.document.widthCm = widthCm;
  e.document.notToScale = false;
  const a = e.document.angles.find((x) => x.vertex === "A")!;
  a.label = label("x", "symbol");
  a.mark = "arc";
  return validate(e);
};

describe("triangle line lengths for measuring (rule N43)", () => {
  it("measures the sides either side of the unknown angle at true size", () => {
    const arms = measureArms(accurate(18));
    expect(arms).toHaveLength(1);
    expect(Math.min(...arms[0].arms)).toBeGreaterThan(55);
    expect(measureNotes(accurate(18))).toEqual([]);
  });
  it("notes a small accurate triangle, but not one marked not accurately drawn", () => {
    expect(measureNotes(accurate(6))[0]).toMatch(/^The angle at A has arms of .* too short/);
    const sketch = structuredClone(accurate(6));
    sketch.document.notToScale = true;
    expect(measureArms(validate(sketch))).toEqual([]);
  });
});

describe("triangle angles pupils do not measure (rule N43)", () => {
  it("skips right-angle squares and unmarked corners", () => {
    const e = structuredClone(create("right"));
    e.document.widthCm = 6;
    e.document.notToScale = false;
    expect(measureArms(validate(e))).toEqual([]);
  });
});

describe("triangle sides split by a point (rule N43)", () => {
  it("measures a side drawn as two pieces as one line", () => {
    const ex = sourceExamples.find((x) => x.sourceId === "1MA1_NOV_2021_3H_Q23")!;
    const e = structuredClone(ex.build());
    e.document.notToScale = false;
    for (const a of e.document.angles) if (a.label.state === "symbol") a.label = label("", "blank");
    for (const a of e.document.angles) a.mark = "none";
    const atB = e.document.angles.find((a) => a.vertex === "B" && [a.from, a.to].includes("C"))!;
    atB.label = label("y", "symbol");
    atB.mark = "arc";
    const v = validate(e),
      at = layout(v).vertices,
      bc = Math.hypot(at.C.x - at.B.x, at.C.y - at.B.y);
    // BC itself is not drawn: BD and DC are, and together they are the arm.
    const arms = measureArms(v).find((x) => x.id === atB.id)!.arms;
    expect(Math.max(...arms)).toBeCloseTo(bc, 0);
  });
});
