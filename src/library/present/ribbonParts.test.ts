import { describe, expect, it } from "vitest";
import type { BookletSection } from "./presentModel";
import { clock, lessonStep, ribbonCode, QUICK_MINUTES, sectionAt, startsSection, wheelSlots } from "./ribbonParts";

// A 60-page unit booklet: Start (pages 1-2), lessons 0 to 6 of 8 pages each, End (59-60).
const sections: BookletSection[] = [
  { label: "Start", title: "Start of the booklet", from: 1, pages: 2 },
  ...[0, 1, 2, 3, 4, 5, 6].map((n) => ({ label: `L${n}`, title: `Lesson ${n}`, from: 3 + n * 8, pages: 8 })),
  { label: "End", title: "End of the booklet", from: 59, pages: 2 },
];

describe("Display ribbon wheels", () => {
  it("shows five places around the current entry, empty past either end", () => {
    expect(wheelSlots(60, 0, () => false).map((s) => s.index)).toEqual([null, null, 0, 1, 2]);
    expect(wheelSlots(60, 59, () => false).map((s) => s.index)).toEqual([57, 58, 59, null, null]);
  });
  it("draws a line only between two real pages where a lesson starts, never above the top pill", () => {
    // Page 35 starts Lesson 4: the wheel at 35 shows 33 34 | 35 36 37.
    const slots = wheelSlots(60, 34, (i) => startsSection(sections, i + 1));
    expect(slots.map((s) => s.index! + 1)).toEqual([33, 34, 35, 36, 37]);
    expect(slots.map((s) => s.lineBefore)).toEqual([false, false, true, false, false]);
    // A line above the top pill would have nothing above it.
    expect(wheelSlots(60, 36, (i) => startsSection(sections, i + 1)).map((s) => s.lineBefore)).toEqual([false, false, false, false, false]);
    expect(startsSection(sections, 1)).toBe(false);
    expect(startsSection(undefined, 35)).toBe(false);
  });
  it("puts a line between every two lessons on the lesson wheel, but not past its ends", () => {
    expect(wheelSlots(sections.length, 0, () => true).map((s) => s.lineBefore)).toEqual([false, false, false, true, true]);
  });
  it("finds the lesson that holds a page, and steps lessons to their first pages", () => {
    expect(sections[sectionAt(sections, 37)].label).toBe("L4");
    expect(lessonStep(sections, 37, 1)).toBe(43);
    expect(lessonStep(sections, 37, -1)).toBe(27);
    expect(lessonStep(sections, 60, 1)).toBe(59);
    expect(lessonStep(sections, 1, -1)).toBe(1);
  });
});

describe("Display clock", () => {
  it("offers coin-like quick lengths and writes minutes and seconds", () => {
    expect(QUICK_MINUTES).toEqual([1, 2, 5, 10, 20, 50]);
    expect(clock(300)).toBe("5:00");
    expect(clock(3000)).toBe("50:00");
    expect(clock(61)).toBe("1:01");
  });
});

describe("Display ribbon code", () => {
  it("shows a unit booklet part's own name once, never with the unit code doubled (NP14NP14a, 14 Dec 2026)", () => {
    for (const [unit, part] of [["NP14", "NP14a"], ["NP14", "NP14b"], ["A4", "A4a"], ["A7", "A7b"], ["GM8", "GM8a"], ["SP1", "SP1b"], ["NP3", "NP3a"]]) {
      const code = ribbonCode({ unit, part });
      expect(code).toBe(part);
      expect(code.split(unit).length - 1).toBe(1);
    }
  });
  it("shows the unit for a whole-unit booklet, the lesson code for a lesson, and keeps the unit before other part names", () => {
    expect(ribbonCode({ unit: "SP3" })).toBe("SP3");
    expect(ribbonCode({ unit: "A7", lesson: "A7.03" })).toBe("A7.03");
    expect(ribbonCode({ unit: "A7", part: "Part 1" })).toBe("A7 Part 1");
  });
});
