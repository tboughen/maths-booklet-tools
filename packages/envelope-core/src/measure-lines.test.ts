import { describe, expect, it } from "vitest";
import { armNote, armsMeet, easiestLevel, levelForYear, pieNote } from "./measure-lines";

describe("line lengths for measuring angles (rule N43)", () => {
  it("sets the three levels Tim chose: Supported 55/55, Standard 55/40, Exam 50/30", () => {
    expect(easiestLevel([60, 60])).toBe("supported");
    expect(easiestLevel([55, 55])).toBe("supported");
    expect(easiestLevel([70, 45])).toBe("standard");
    expect(easiestLevel([55, 40])).toBe("standard");
    expect(easiestLevel([51.4, 50])).toBe("exam");
    expect(easiestLevel([50, 30])).toBe("exam");
    expect(easiestLevel([49.9, 49.9])).toBeNull();
    expect(easiestLevel([90, 29])).toBeNull();
    // The arms may come either way round.
    expect(armsMeet([40, 55], "standard")).toBe(true);
    // A tenth of a millimetre is the comparison's grain.
    expect(armsMeet([54.96, 54.96], "supported")).toBe(true);
  });

  it("starts each year group at its level", () => {
    expect(levelForYear(7)).toBe("supported");
    expect(levelForYear(8)).toBe("standard");
    expect(levelForYear(9)).toBe("standard");
    expect(levelForYear(10)).toBe("exam");
    expect(levelForYear(11)).toBe("exam");
    expect(levelForYear(undefined)).toBeUndefined();
  });

  it("notes arms too short for Supported level, and for every level", () => {
    expect(armNote("Angle x", [60, 55])).toBeNull();
    expect(armNote("Angle x", [70, 45])).toMatch(/^Angle x has arms of 70 mm and 45 mm: fine at Standard and Exam level, but too short for Supported level/);
    expect(armNote("Angle x", [35, 35])).toMatch(/too short for pupils to measure with a protractor without extending the lines/);
  });

  it("asks for a pie chart radius of at least 50 mm", () => {
    expect(pieNote(50)).toBeNull();
    expect(pieNote(40)).toMatch(/radius is 40 mm.*at least 50 mm/);
  });
});
