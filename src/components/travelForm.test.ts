import { describe, expect, it } from "vitest";
import { DEFAULT_TRAVEL_FORM, FORM_KEY, parseAmount, readForm, travelSpec } from "./travelForm";

describe("distance–time and speed–time form", () => {
  it("reads whole numbers, decimals and fractions, and nothing else", () => {
    expect([parseAmount("12"), parseAmount(" 2.5 "), parseAmount("1/2"), parseAmount("1 1/2")]).toEqual([12, 2.5, 0.5, 1.5]);
    expect([parseAmount("-3"), parseAmount("−1/2")]).toEqual([-3, -0.5]);
    expect([parseAmount(""), parseAmount("abc"), parseAmount("--3"), parseAmount("1/0")].every(Number.isNaN)).toBe(true);
  });

  it("turns the form into a journey with clock times and the chosen units", () => {
    expect(travelSpec(DEFAULT_TRAVEL_FORM)).toMatchObject({
      kind: "distance",
      time: "clock",
      startTime: 540,
      unit: "km",
      startValue: 0,
      stages: [{ duration: 30, value: 12 }, { duration: 20, value: 12 }, { duration: 40, value: 0 }],
    });
    const speed = travelSpec({ ...DEFAULT_TRAVEL_FORM, kind: "speed", time: "seconds", startTime: "nonsense" });
    expect(speed.unit).toBe("m/s");
    expect(speed).not.toHaveProperty("startTime");
  });

  it("reads a damaged saved form field by field instead of failing", () => {
    localStorage.setItem(FORM_KEY, JSON.stringify({ kind: "speed", time: "days", stages: [{}, null, { duration: "5", value: 3 }], speedUnit: "mph" }));
    expect(readForm()).toMatchObject({
      kind: "speed",
      time: "clock",
      speedUnit: "mph",
      stages: [
        { duration: "", value: "", pupilDraws: false, working: false },
        { duration: "5", value: "", pupilDraws: false, working: false },
      ],
    });
    localStorage.setItem(FORM_KEY, "not json");
    expect(readForm()).toEqual(DEFAULT_TRAVEL_FORM);
    localStorage.removeItem(FORM_KEY);
  });
});
