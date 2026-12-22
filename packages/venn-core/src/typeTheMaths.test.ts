import { describe, expect, it } from "vitest";
import { create, definitionLine, geometry, members, renderSvg } from "./index";
import { drawStatement, readStatement, regionsMatch, sortIntoRegions, sortProblem } from "./typeTheMaths";

describe("type the maths (Venn)", () => {
  it("reads ξ, A and B the way a teacher writes them", () => {
    const r = readStatement("ξ = 1-20, A = multiples of 3, B = even");
    expect(r.universe?.chip).toBe("whole numbers 1 to 20");
    expect(r.universe?.numbers).toHaveLength(20);
    expect(r.sets.map((s) => s.chip)).toEqual(["multiples of 3", "even numbers"]);
    expect(r.unread).toEqual([]);
  });

  it("accepts ranges, lists and other rules", () => {
    expect(readStatement("ξ = {1, 2, 3, ..., 12}").universe?.numbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(readStatement("ξ = whole numbers from 1 to 15").universe?.numbers?.length).toBe(15);
    expect(readStatement("ξ = odd numbers less than 20").universe?.numbers).toEqual([1, 3, 5, 7, 9, 11, 13, 15, 17, 19]);
    const r = readStatement("E = 1 to 30; A = prime; B = factors of 24; C = {1, 4, 9}");
    expect(r.universe?.numbers?.length).toBe(30);
    expect(r.sets.map((s) => s.chip)).toEqual(["prime numbers", "factors of 24", "3 members listed"]);
    expect(readStatement("A = square numbers, B = less than 10").sets.map((s) => s.definition)).toEqual(["square numbers", "numbers less than 10"]);
  });

  it("keeps an unknown rule as typed and says it cannot sort it", () => {
    const r = readStatement("ξ = 1-10, A = blue things, B = even");
    expect(r.sets[0].chip).toBe('"blue things" as typed');
    expect(sortProblem(create(2), r)).toMatch(/cannot test "blue things"/);
  });

  it("draws the structure only: definitions shown, regions untouched", () => {
    const e = drawStatement(create(2), readStatement("ξ = 1-20, A = multiples of 3, B = even"));
    expect(e.document.showDefinitions).toBe(true);
    expect(e.document.definitions.slice(0, 3)).toEqual(["1, 2, 3, ..., 20", "multiples of 3", "even numbers"]);
    expect(e.document.regions.every((r) => r.text === "")).toBe(true);
    expect(geometry(e).definitions).toEqual(["ξ = {1, 2, 3, ..., 20}", "A = {multiples of 3}", "B = {even numbers}"]);
    // C typed: a third set is added; fewer sets typed never removes one.
    expect(drawStatement(e, readStatement("A = 1, C = 2")).document.sets).toBe(3);
    expect(drawStatement(create(3), readStatement("A = even")).document.sets).toBe(3);
  });

  it("sorts the numbers only when asked, into the right regions", () => {
    const r = readStatement("ξ = 1-20, A = multiples of 3, B = even");
    const drawn = drawStatement(create(2), r);
    expect(regionsMatch(drawn, r)).toBe(false);
    const e = sortIntoRegions(drawn, r);
    expect(members(e.document.regions[1].text)).toEqual(["3", "9", "15"]);
    expect(members(e.document.regions[3].text)).toEqual(["6", "12", "18"]);
    expect(members(e.document.regions[2].text)).toEqual(["2", "4", "8", "10", "14", "16", "20"]);
    expect(members(e.document.regions[0].text)).toEqual(["1", "5", "7", "11", "13", "17", "19"]);
    expect(regionsMatch(e, r)).toBe(true);
    expect(renderSvg(e)).toContain(">18<");
  });

  it("refuses a universe too big for the diagram", () => {
    expect(() => sortIntoRegions(create(2), readStatement("ξ = 1-50, A = even, B = odd"))).toThrow(/at most 40/);
  });
});

describe("definition lines", () => {
  it("adds the set's name and braces, never doubling them", () => {
    const e = create(2);
    e.document.definitions = ["ξ = {1, 2}", "{2, 4}", "even numbers", "n(C) = 3"];
    e.document.labels[2].text = "Even";
    expect([0, 1, 2].map((i) => definitionLine(e, i))).toEqual(["ξ = {1, 2}", "A = {2, 4}", "Even = {even numbers}"]);
    e.document.labels[2].visibility = "hidden";
    expect(definitionLine(e, 2)).toBe("B = {even numbers}");
  });
});
