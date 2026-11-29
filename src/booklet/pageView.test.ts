import { describe, expect, it } from "vitest";
import { visiblePages } from "./pageView";

describe("pages the edit view shows", () => {
  it("shows one page, a pair or every page", () => {
    expect(visiblePages(8, "1", 2)).toEqual([2]);
    expect(visiblePages(8, "2", 3)).toEqual([2, 3]);
    expect(visiblePages(8, "2", 2)).toEqual([2, 3]);
    expect(visiblePages(3, "all", 1)).toEqual([0, 1, 2]);
  });
  it("keeps to the pages there are", () => {
    expect(visiblePages(7, "2", 6)).toEqual([6]);
    expect(visiblePages(8, "1", 20)).toEqual([7]);
    expect(visiblePages(8, "1", -3)).toEqual([0]);
    expect(visiblePages(0, "1", 0)).toEqual([]);
  });
});
