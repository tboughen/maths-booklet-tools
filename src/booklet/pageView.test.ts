import { describe, expect, it } from "vitest";
import { visiblePages } from "./pageView";

describe("pages the edit view shows", () => {
  it("shows one page, a facing pair or every page", () => {
    expect(visiblePages(9, "1", 3, 1)).toEqual([3]);
    // Printed pages 2-3 face each other (indices 1 and 2); the cover stands alone.
    expect(visiblePages(9, "2", 2, 1)).toEqual([1, 2]);
    expect(visiblePages(9, "2", 3, 1)).toEqual([3, 4]);
    expect(visiblePages(9, "2", 0, 0)).toEqual([0]);
    expect(visiblePages(9, "2", 1, 0)).toEqual([1, 2]);
    expect(visiblePages(4, "all", 2, 1)).toEqual([1, 2, 3]);
  });
  it("keeps to the pages there are", () => {
    expect(visiblePages(8, "2", 7, 1)).toEqual([7]);
    expect(visiblePages(9, "1", 20, 1)).toEqual([8]);
    expect(visiblePages(9, "1", 0, 1)).toEqual([1]);
    expect(visiblePages(1, "1", 0, 1)).toEqual([]);
  });
});
