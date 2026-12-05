import { describe, expect, it } from "vitest";
import { create, label, measureArms, measureNotes, validate } from "./index";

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
