import { describe, expect, it } from "vitest";
import { create, setSlot } from "../../packages/bubble-method-core/src";
import { drawQuestion, questionText, readQuestion } from "./typeMaths";

describe("bubble method: type the question", () => {
  it("reads both sides and the sign", () => {
    expect(readQuestion("5x - 4 = 21")).toEqual({ lhs: "5x - 4", rel: "=", rhs: "21" });
    expect(readQuestion("2x + 1 >= 9")).toMatchObject({ rel: "≥", rhs: "9" });
    expect(readQuestion("3x < 12")).toMatchObject({ rel: "<" });
  });
  it("says what is missing", () => {
    expect(readQuestion("5x - 4").error).toMatch(/sign/);
    expect(readQuestion("= 4").error).toMatch(/both sides/);
  });
  it("draws only the question line; the blank lines take its sign, nothing is solved", () => {
    const e = drawQuestion(create(), readQuestion("2x - 5 < 9"));
    expect(questionText(e)).toBe("2x - 5 < 9");
    expect(e.document.steps[0].line).toEqual({ lhs: { text: "", show: "show" }, rel: "<", rhs: { text: "", show: "show" } });
    expect(e.document.steps[0].left.op.text).toBe("");
  });
  it("keeps a side left for pupils as a pupil space when retyped", () => {
    const start = setSlot(create(), "first:rhs", { show: "hidden" });
    const e = drawQuestion(start, readQuestion("2x + 3 = 15"), start);
    expect(e.document.first.rhs).toEqual({ text: "15", show: "hidden" });
  });
  it("a side that was a pupil space stays one when the sides are swapped", () => {
    const start = setSlot(drawQuestion(create(), readQuestion("2x + 3 = 15")), "first:rhs", { show: "hidden" });
    const e = drawQuestion(start, readQuestion("15 = 2x + 3"), start);
    expect(e.document.first.lhs).toEqual({ text: "15", show: "hidden" });
    expect(e.document.first.rhs).toEqual({ text: "2x + 3", show: "show" });
  });
});
