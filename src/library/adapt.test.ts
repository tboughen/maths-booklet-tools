import { describe, expect, it } from "vitest";
import { adaptName, kindOf, lessonFormats, versionName } from "./adapt";
import { adaptationPlan, type Library, type Resource } from "./model";

const res = (over: Partial<Resource>): Resource => ({ id: "r", year: 9, unit: "A7", version: "Main", title: "Gradient", type: "lesson-booklet", status: "ready", updated: "2026-11-22", files: [], history: [], ...over });
const list: Library = {
  schema: "mathsdock-library-served/2", published: "2026-11-28T05:00:00Z",
  years: [{ year: 9, sections: [{ name: "Autumn term", units: [{ code: "A7", title: "Straight lines", lessons: ["A7.01", "A7.02", "A7.03"].map((code) => ({ code, title: code })) }] }] }],
  resources: [res({ id: "a", lesson: "A7.01" }), res({ id: "b", lesson: "A7.02", status: "waiting" }), res({ id: "c", lesson: "A7.02", version: "Easier (9X)", status: "waiting", adaptation: { kind: "easier" } })],
};

describe("series", () => {
  it("offer the four formats in Tim's order, only the 8-side booklet open", () => {
    expect(lessonFormats.map((f) => [f.sides, f.available])).toEqual([[8, true], [12, false], [10, false], [6, false]]);
    expect(lessonFormats.filter((f) => f.sides === 10 || f.sides === 6).every((f) => /full unit booklets only/i.test(f.note))).toBe(true);
  });

  it("are named by kind and class, always as a name the library accepts", () => {
    expect(adaptName("easier", "9X")).toBe("Easier (9X)");
    expect(adaptName("harder", "")).toBe("Harder");
    expect(adaptName("different", " 10y2 ", "Bar models · first!")).toBe("Bar models first (10y2)");
    expect(adaptName("different", "", "  ")).toBe("Different approach");
    expect(adaptName("different", "-9X", "-x")).toBe("x (9X)");
    expect(adaptName("different", "", "Main")).toBe("Different approach");
    expect(adaptName("easier", "", "Foundation")).toBe("Foundation");
    expect(adaptName("harder", "9X", "Extra challenge")).toBe("Extra challenge (9X)");
    for (const n of [adaptName("easier", "<!-- 9X -->"), adaptName("different", "x".repeat(40), "y".repeat(40))]) expect(versionName.test(n)).toBe(true);
    expect([kindOf("Easier (9X)"), kindOf("Harder"), kindOf("Foundation"), kindOf("Foundation", "easier")]).toEqual(["easier", "harder", "different", "easier"]);
  });
  it("show Main, greyed, for the lessons an adaptation leaves as they are", () => {
    const rows = adaptationPlan(list, 9, "A7", "Easier (9X)");
    expect(rows.map((r) => [r.code, r.resource?.id ?? null, r.main?.id ?? null, r.state])).toEqual([["A7.01", null, "a", "none"], ["A7.02", "c", null, "waiting"], ["A7.03", null, null, "none"]]);
    expect(adaptationPlan(list, 9, "A7", "Main").some((r) => r.main)).toBe(false);
    const asked = { number: 3, year: 9, unit: "A7", version: "Easier (9X)", lesson: "A7.01", kind: "lesson" as const, queued: false, agreed: false, opened: "2026-11-28", comments: [] };
    const withThread = adaptationPlan(list, 9, "A7", "Easier (9X)", new Map([["9|A7|Easier (9X)|A7.01|", asked]]));
    expect([withThread[0].main, withThread[0].state]).toEqual([undefined, "feedback"]);
  });
});
