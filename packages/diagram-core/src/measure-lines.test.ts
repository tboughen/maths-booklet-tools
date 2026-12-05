import { describe, expect, it } from "vitest";
import { measureProblem, measureSoft, type MeasureTarget } from "./measure-lines";

describe("measure targets in booklets (rule N43)", () => {
  it("only warns about a bearing's own short north line, and fails a short line between the points", () => {
    const longLine: MeasureTarget = { what: "the bearing of B from A", arms: [20, 70], softFirstArm: true };
    expect(measureProblem(longLine, "exam")).toMatch(/arms of 70 and 20 mm/);
    expect(measureSoft(longLine, "exam")).toBe(true);
    const shortLine: MeasureTarget = { what: "the bearing of B from A", arms: [20, 45], softFirstArm: true };
    expect(measureSoft(shortLine, "exam")).toBe(false);
    expect(measureSoft({ what: "angle x", arms: [20, 70] }, "exam")).toBe(false);
  });
});
