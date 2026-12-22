import { describe, expect, it } from "vitest";
import { create, validate, type Envelope, type Kind } from "../../packages/chart-core/src/index";
import { BOXPLOT_DEFAULTS, GROUPED_DEFAULTS, STEMLEAF_DEFAULTS, blankGroupedClass, blankStemRow, boxValueNames } from "../../packages/chart-core/src/shared";
import { drawnStates, setDrawn, toggleClass } from "./pupilSees";

function grouped(kind: Kind): Envelope {
  const e = create();
  e.document.kind = kind;
  const g = structuredClone(GROUPED_DEFAULTS);
  g.classes = [
    ["0", "10", "11"],
    ["10", "20", "28"],
    ["20", "40", "46"],
  ].map(([lower, upper, frequency]) => ({ ...blankGroupedClass(), lower, upper, frequency }));
  e.document.grouped = g;
  return e;
}

describe("What pupils see on a chart (STA-10)", () => {
  it("counts hidden histogram, polygon and cumulative frequency classes", () => {
    for (const kind of ["histogram", "polygon", "cumulative"] as const) {
      const e = grouped(kind);
      expect(drawnStates(e.document)).toEqual(["show", "show", "show"]);
      const one = toggleClass(e, 1, false)!;
      expect(one.document.grouped!.classes[1].graph).toBe("hidden");
      expect(e.document.grouped!.classes[1].graph).toBe("show");
      expect(drawnStates(one.document)).toEqual(["show", "hidden", "show"]);
      expect(toggleClass(one, 1, false)!.document.grouped!.classes[1].graph).toBe("show");
      expect(() => validate(one)).not.toThrow();
    }
  });
  it("toggles the second polygon's point and counts it only with a second polygon", () => {
    const e = grouped("polygon");
    e.document.grouped!.polygon.second = true;
    const t = toggleClass(e, 0, true)!;
    expect(t.document.grouped!.classes[0].graph2).toBe("hidden");
    expect(drawnStates(t.document).filter((s) => s === "hidden")).toHaveLength(1);
    expect(toggleClass(create(), 0, false)).toBeNull();
  });
  it("counts box-plot values and stems and leaves, and the switch sets them", () => {
    const b = create();
    b.document.kind = "boxplot";
    b.document.boxplot = structuredClone(BOXPLOT_DEFAULTS);
    b.document.boxplot.rows[0].median.show = "hidden";
    expect(drawnStates(b.document).filter((s) => s === "hidden")).toHaveLength(1);
    const allB = setDrawn(b, "hidden").document.boxplot!;
    expect(allB.rows.every((r) => boxValueNames.every((k) => r[k].show === "hidden"))).toBe(true);
    const s = create();
    s.document.kind = "stemleaf";
    s.document.stemleaf = { ...structuredClone(STEMLEAF_DEFAULTS), rows: [{ ...blankStemRow(), stem: "2", leaves: "3", leavesShow: "hidden" }] };
    expect(drawnStates(s.document)).toEqual(["show", "hidden"]);
    expect(drawnStates(setDrawn(s, "show").document)).toEqual(["show", "show"]);
    const h = setDrawn(grouped("histogram"), "hidden");
    expect(h.document.grouped!.classes.every((c) => c.graph === "hidden")).toBe(true);
  });
  it("still counts bar values for a bar chart", () => {
    const e = create();
    e.document.series[0].values[0].show = "hidden";
    expect(drawnStates(e.document)[0]).toBe("hidden");
  });
});
