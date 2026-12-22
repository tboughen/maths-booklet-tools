import { describe, expect, it } from "vitest";
import { blank, measureArms, validate, warnings, type Envelope } from "./index";

const point = (id: string, x: number, y: number) => ({ id, x, y, label: { text: id, show: "show" as const }, labelAt: "auto" as const, mark: "cross" as const, role: "given" as const });
function bearings(apart: number, northCm?: number): Envelope {
  const e = blank(20, 16);
  e.document.points = [point("A", 4, 3), point("B", 4 + apart * Math.sin(Math.PI / 4), 3 + apart * Math.cos(Math.PI / 4))];
  e.document.objects = [
    { id: "bAB", role: "given", type: "bearing", from: "A", to: "B", northLine: northCm === undefined, label: { text: "", show: "show" } },
    ...(northCm === undefined ? [] : [{ id: "nA", role: "given" as const, type: "north" as const, at: "A", length: northCm }]),
  ];
  return validate(e);
}

describe("bearing line lengths for measuring (rule N43)", () => {
  it("takes the north line and the distance between the points", () => {
    expect(measureArms(bearings(7, 4).document)).toEqual([{ id: "bAB", what: "The bearing of B from A", arms: [40, 70], north: true }]);
  });
  it("notes a bearing's own short north line, and passes a long one", () => {
    expect(warnings(bearings(7))).toContainEqual(expect.stringMatching(/^The bearing of B from A: the lines are too short/));
    expect(warnings(bearings(7, 6)).filter((w) => /protractor|Supported level/.test(w))).toEqual([]);
  });
  it("names the levels a 3 cm north line suits, and the lengths for the others", () => {
    const w = warnings(bearings(7, 3)).find((x) => x.startsWith("The bearing of B from A"))!;
    expect(w).toMatch(/long enough for Exam level \(Years 10 and 11\), but short for Standard and Supported level/);
    expect(w).toMatch(/north line at least 40 mm .* for Years 8 and 9, or the north line at least 55 mm .* for Year 7/);
    expect(warnings(bearings(7, 4.5)).find((x) => x.startsWith("The bearing of B from A"))).toMatch(/Exam and Standard level, but short for Supported/);
  });
  it("leaves drawings marked not accurately drawn alone", () => {
    const e = structuredClone(bearings(3, 1));
    e.document.notAccurate = true;
    expect(measureArms(validate(e).document)).toEqual([]);
  });
});

describe("bearings and angles pupils do not measure (rule N43)", () => {
  it("skips a printed bearing and points to a north line object for a short own north line", () => {
    const own = bearings(7);
    expect(warnings(own)).toContainEqual(expect.stringMatching(/add a north line at A \(5\.5 cm for Supported/));
    const printed = structuredClone(own);
    const b = printed.document.objects[0] as { label: { text: string } };
    b.label.text = "045°";
    expect(measureArms(validate(printed).document)).toEqual([]);
  });
});
