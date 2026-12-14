import { describe, expect, it } from "vitest";
import { copiesOf, pinnedCopy, withPin } from "./pins";
import type { Resource } from "./model";

const file = (role: "pupil" | "answers", tag: string) => ({ role, format: "pdf", name: `${role}.pdf`, href: `files/${tag}/${role}.pdf` }) as Resource["files"][number];
const r: Resource = {
  id: "y10-np17-unit-booklet-part-2", year: 10, unit: "NP17", version: "Main", title: "NP17b", type: "unit-booklet", status: "waiting", updated: "2026-12-10",
  files: [file("pupil", "c3")], number: 3,
  history: [{ updated: "2026-12-08", files: [file("pupil", "b2")], number: 2 }, { updated: "2026-12-03", files: [file("pupil", "a1")], number: 1, note: "First" }],
};

describe("your version", () => {
  it("lists the current copy first, then the replaced ones, newest first", () => {
    const copies = copiesOf(r);
    expect(copies.map((c) => [c.number, c.current])).toEqual([[3, true], [2, false], [1, false]]);
    expect(new Set(copies.map((c) => c.at)).size).toBe(3);
  });
  it("finds the pinned copy, and ignores a pin to a copy that has gone", () => {
    const v1 = copiesOf(r)[2];
    expect(pinnedCopy(r, { [r.id]: v1.at })?.number).toBe(1);
    expect(pinnedCopy(r, { [r.id]: "2025-01-01" })).toBeUndefined();
    expect(pinnedCopy(r, {})).toBeUndefined();
  });
  it("sets, moves and clears a pin, keeping the newest 150", () => {
    expect(withPin({ a: "1" }, "b", "2")).toEqual({ a: "1", b: "2" });
    expect(Object.keys(withPin({ a: "1", b: "2" }, "a", "3"))).toEqual(["b", "a"]);
    expect(withPin({ a: "1" }, "a", undefined)).toEqual({});
    const many = Object.fromEntries(Array.from({ length: 150 }, (_, i) => [`r${i}`, "x"]));
    const next = withPin(many, "new", "y");
    expect(Object.keys(next)).toHaveLength(150);
    expect(next.r0).toBeUndefined();
    expect(next.new).toBe("y");
  });
});
