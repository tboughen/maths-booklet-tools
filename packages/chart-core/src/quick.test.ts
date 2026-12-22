import { describe, expect, it } from "vitest";
import { create, layout, kinds } from "./index";
import { axisNeeds, changeKind, fittedAxis, kindEmpty, niceAxis, readClasses, readTable, withClasses, withTable } from "./quick";

describe("exam axis", () => {
  it("chooses 1, 2 or 5 steps, at most 10, an even count, ending at or above the data", () => {
    expect(niceAxis(9)).toEqual({ max: 10, step: 1 });
    expect(niceAxis(11)).toEqual({ max: 12, step: 2 });
    expect(niceAxis(14)).toEqual({ max: 14, step: 2 });
    expect(niceAxis(12)).toEqual({ max: 12, step: 2 });
    expect(niceAxis(7)).toEqual({ max: 8, step: 1 });
    expect(niceAxis(23)).toEqual({ max: 25, step: 5 });
    expect(niceAxis(130)).toEqual({ max: 140, step: 20 });
    expect(niceAxis(0.7)).toEqual({ max: 0.7, step: 0.1 });
    expect(niceAxis(0)).toEqual({ max: 10, step: 1 });
  });

  it("the default chart needs no more axis", () => {
    const e = create();
    expect(fittedAxis(e)).toMatchObject({ min: "0", max: "8", step: "1" });
    expect(axisNeeds(e)).toBeNull();
  });

  it("offers the end a value above the axis needs, keeping the teacher's step when it can", () => {
    const e = create();
    e.document.series[0].values[0].value = "12";
    expect(axisNeeds(e)).toEqual({ max: "12", step: "1" });
    e.document.series[0].values[0].value = "14";
    expect(axisNeeds(e)).toEqual({ max: "14", step: "2" });
  });
});

describe("typed or pasted tables", () => {
  it("reads one line of category and value pairs", () => {
    const t = readTable("Apple 12, Banana 7, Orange 9, Grape 4, Pear 6")!;
    expect(t.categories).toEqual(["Apple", "Banana", "Orange", "Grape", "Pear"]);
    expect(t.columns).toEqual([["12", "7", "9", "4", "6"]]);
    expect(t.header).toBeNull();
    expect(readTable("Apple: 12; Banana = 7")!.columns).toEqual([["12", "7"]]);
  });

  it("reads a spreadsheet paste with a heading row and two data sets", () => {
    const t = readTable("Sport\tBoys\tGirls\nFootball\t11\t6\nTennis\t6\t9\r\nSwimming\t8\t1,000\n")!;
    expect(t.header).toEqual(["Sport", "Boys", "Girls"]);
    expect(t.categories).toEqual(["Football", "Tennis", "Swimming"]);
    expect(t.columns).toEqual([["11", "6", "8"], ["6", "9", "1000"]]);
  });

  it("uses a table: one data set makes a bar chart on a fitted axis", () => {
    const e = withTable(create(), readTable("Sport\tFrequency\nFootball\t11\nTennis\t6")!);
    expect(e.document.kind).toBe("bar");
    expect(e.document.series).toHaveLength(1);
    expect(e.document.series[0].name).toBe("Frequency");
    expect(e.document.xTitle).toBe("Sport");
    expect(e.document.axis).toMatchObject({ max: "12", step: "2" });
    expect(layout(e).issues).toEqual([]);
  });

  it("keeps at most 12 rows and says what it left out", () => {
    const t = readTable(Array.from({ length: 14 }, (_, i) => `R${i} ${i}`).join("\n"))!;
    expect(t.categories).toHaveLength(12);
    expect(t.dropped[0]).toMatch(/2 rows/);
    expect(readTable("just words")).toBeNull();
  });
});

describe("changing chart type", () => {
  it("never opens a chart type empty or in an error (STA-09)", () => {
    for (const k of kinds) {
      const e = changeKind(create(), k);
      expect(e.document.kind).toBe(k);
      expect(kindEmpty(e, k), k).toBe(false);
      expect(layout(e).issues, k).toEqual([]);
    }
  });

  it("keeps data a chart type already has", () => {
    const scatter = changeKind(create(), "scatter");
    scatter.document.scatter!.points[0].x = "99";
    const back = changeKind(changeKind(scatter, "bar"), "scatter");
    expect(back.document.scatter!.points[0].x).toBe("99");
    expect(changeKind(create(), "bar").document.series[0].values[0].value).toBe("5");
  });
});

describe("typed classes", () => {
  it("reads exam inequalities, ranges and spreadsheet rows, and says what it left out", () => {
    const want = [
      { lower: "0", upper: "10", frequency: "8" },
      { lower: "10", upper: "15", frequency: "12" },
    ];
    expect(readClasses("0 < t ≤ 10: 8, 10 < t ≤ 15: 12")?.classes).toEqual(want);
    expect(readClasses("0-10 8\n10-15 12")?.classes).toEqual(want);
    expect(readClasses("0-10, 8, 10-15, 12")?.classes).toEqual(want);
    expect(readClasses("Time\tFrequency\n0<t≤10\t8\n10<t≤15\t12")).toEqual({ classes: want, dropped: ["Time\tFrequency"] });
    expect(readClasses("0\t10\t8\n10\t15\t12")?.classes).toEqual(want);
    expect(readClasses("hello")).toBeNull();
  });
  it("keeps pupil spaces in place and grows both axes to a nice exam scale, never shrinking them", () => {
    let e = changeKind(create(), "histogram");
    e = structuredClone(e);
    e.document.grouped!.classes[1].graph = "hidden";
    const n = withClasses(e, readClasses("0-10 8, 10-15 12, 15-30 9, 30-40 4, 40-80 20")!);
    const g = n.document.grouped!;
    expect(g.classes).toHaveLength(5);
    expect(g.classes[1].graph).toBe("hidden");
    expect(g.classes[0].graph).toBe("show");
    expect(Number(g.xAxis.max)).toBeGreaterThanOrEqual(80);
    // The densest class is 12 / 5 = 2.4.
    expect(Number(g.histogram.yAxis.max)).toBeGreaterThanOrEqual(2.4);
    expect(layout(n).issues).toEqual([]);
    const small = withClasses(n, readClasses("0-10 1")!);
    expect(small.document.grouped!.xAxis.max).toBe(g.xAxis.max);
  });
});
