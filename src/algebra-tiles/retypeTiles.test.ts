import { describe, expect, it } from "vitest";
import { create, setTerm } from "../../packages/algebra-tile-core/src";
import { retypeTiles } from "./retypeTiles";

describe("algebra tiles: Tiles for keeps pupil spaces by term", () => {
  it("a hidden term stays hidden when a term is typed in front of it", () => {
    const start = setTerm(create("3x + 2"), "t2", { show: "hidden" });
    const typed = retypeTiles(start, "x + 3x + 2", start);
    expect(typed.document.terms.map((t) => t.show)).toEqual(["show", "show", "hidden"]);
  });
  it("deleting the first term does not move its state to the next", () => {
    const start = setTerm(create("3x + 2"), "t1", { show: "hidden" });
    expect(retypeTiles(start, "2", start).document.terms[0].show).toBe("show");
  });
});
