import { describe, expect, it } from "vitest";
import { typedLabel } from "./typedLabel";

const L = (state: "value" | "symbol" | "blank" | "answer-line" | "hidden", text = "", answer = "") => ({ state, text, answer });

describe("typedLabel (live typing reads the label from the start of the visit)", () => {
  it("a number on an empty place is given, a letter is a letter", () => {
    expect(typedLabel(L("blank"), "62")).toEqual(L("value", "62"));
    expect(typedLabel(L("blank"), "x")).toEqual(L("symbol", "x"));
  });
  it("a pupil space stays a pupil space through every keystroke, even when the field is emptied on the way", () => {
    const before = L("hidden", "", "62");
    expect(typedLabel(before, "")).toEqual(L("blank", "", ""));
    // The next keystroke is read from the start of the visit, so the place is a pupil space again.
    expect(typedLabel(before, "5")).toEqual(L("hidden", "", "5"));
    expect(typedLabel(L("answer-line", "", "62"), "55")).toEqual(L("answer-line", "", "55"));
  });
  it("a pupil space made with no answer stays one while it is empty", () => {
    expect(typedLabel(L("hidden"), "")).toEqual(L("hidden"));
    expect(typedLabel(L("hidden"), "7 cm")).toEqual(L("hidden", "", "7 cm"));
  });
  it("a letter with a saved answer keeps the answer when retyped", () => {
    expect(typedLabel(L("symbol", "x", "48"), "y")).toEqual(L("symbol", "y", "48"));
    expect(typedLabel(L("symbol", "x", "48"), "")).toEqual(L("hidden", "", "48"));
  });
  it("a given value typed as a letter becomes a letter, and back", () => {
    expect(typedLabel(L("value", "62"), "x")).toEqual(L("symbol", "x"));
    expect(typedLabel(L("symbol", "x"), "40")).toEqual(L("value", "40"));
  });
});
