import { describe, expect, it } from "vitest";
import { create, addObject, setLabel } from "../../packages/probability-objects-core/src";
import { listOf, setCounters, setFaces, setSectors } from "./typeLists";

describe("type the labels as a list", () => {
  it("makes a spinner's sectors from a list, exactly as typed, keeping pupil spaces", () => {
    let e = setLabel(create(), "o1", "sector:0", { show: "hidden" });
    e = setSectors(e, "o1", "A, B, B, C, A");
    const o = e.document.objects[0];
    expect(listOf(o)).toBe("A, B, B, C, A");
    expect(o.type === "spinner" && o.sectors[0].label).toEqual({ text: "A", show: "hidden" });
    expect(() => setSectors(e, "o1", "A")).toThrow(/2 to 12 sectors/);
  });
  it("reads a bag as counts and labels", () => {
    let e = addObject(create(), "bag");
    e = setCounters(e, "o2", "3 red, 2 × blue, G 4, 1");
    const bag = e.document.objects[1];
    expect(bag.type === "bag" && bag.groups.map((g) => [g.count, g.label.text])).toEqual([[3, "red"], [2, "blue"], [4, "G"], [1, ""]]);
    expect(() => setCounters(e, "o2", "red")).toThrow(/has no number/);
    expect(() => setCounters(e, "o2", "30 R, 20 B")).toThrow(/at most 40/);
  });
  it("keeps a cube to three faces", () => {
    const e = addObject(create(), "dice");
    expect(listOf(setFaces(e, "o2", "6, 5, 4").document.objects[1])).toBe("6, 5, 4");
    expect(() => setFaces(e, "o2", "1, 2")).toThrow(/three faces/);
  });
  it("a label left as a pupil space stays one when a label is typed in front of it, or one before it is deleted", () => {
    let e = setSectors(create(), "o1", "A, B, C");
    e = setLabel(e, "o1", "sector:1", { show: "hidden" });
    const inserted = setSectors(e, "o1", "D, A, B, C").document.objects[0];
    expect(inserted.type === "spinner" && inserted.sectors.map((s) => s.label.show)).toEqual(["show", "show", "hidden", "show"]);
    const deleted = setSectors(e, "o1", "B, C").document.objects[0];
    expect(deleted.type === "spinner" && deleted.sectors.map((s) => s.label)).toEqual([
      { text: "B", show: "hidden" },
      { text: "C", show: "show" },
    ]);
    const swapped = setSectors(e, "o1", "B, A, C").document.objects[0];
    expect(swapped.type === "spinner" && swapped.sectors.map((s) => s.label.show)).toEqual(["hidden", "show", "show"]);
  });
});
