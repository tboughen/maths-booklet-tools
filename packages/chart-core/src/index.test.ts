import { describe, expect, it } from "vitest";
import {
  addCategory,
  addSeries,
  canonical,
  create,
  forView,
  axesLayout,
  layout,
  parseFile,
  removeCategory,
  removeSeries,
  renderSvg,
  setAllShown,
  validate,
} from "./index";
import { examples } from "./examples";
import * as io from "./interchange";

describe("chart core", () => {
  it("round-trips every example through the editable file format", () => {
    for (const example of examples)
      for (const worked of [false, true]) {
        const e = example.make(worked);
        expect(parseFile(canonical(e))).toEqual(e);
        expect(layout(e).issues).toEqual([]);
      }
  });

  it("keeps blank, zero and hidden values distinct", () => {
    const e = create();
    e.document.kind = "bar";
    e.document.series[0].values[0] = { value: "", show: "show" };
    e.document.series[0].values[1] = { value: "0", show: "show" };
    e.document.series[0].values[2] = { value: "8", show: "hidden" };
    const g = axesLayout(e);
    expect(g.bars.find((b) => b.category === 0)).toBeUndefined();
    expect(g.bars.find((b) => b.category === 1)).toMatchObject({ height: 0, drawn: true });
    expect(g.bars.find((b) => b.category === 2)?.drawn).toBe(false);
    expect(axesLayout(forView(e, "answer")).bars.find((b) => b.category === 2)?.drawn).toBe(true);
    // The answer view never changes the saved document.
    expect(e.document.series[0].values[2].show).toBe("hidden");
  });

  it("keeps other data sets when a dual chart becomes a single bar chart", () => {
    const e = create();
    e.document.kind = "bar";
    const v = validate(e);
    expect(v.document.series).toHaveLength(2);
    expect(axesLayout(v).bars.every((b) => b.series === 0)).toBe(true);
    expect(axesLayout(v).notes[0]).toMatch(/first data set/);
  });

  it("stacks composite bars from the axis", () => {
    const g = axesLayout(examples[1].make(false));
    const year = g.bars.filter((b) => b.category === 0);
    expect(year[0].y + 1e-9).toBeGreaterThanOrEqual(year[1].y + year[1].height - 1e-6);
    expect(year[1].y).toBeCloseTo(year[2].y + year[2].height, 6);
  });

  it("reports invalid drafts instead of drawing a different value", () => {
    const e = create();
    e.document.series[0].values[0].value = "five";
    e.document.axis.step = "3";
    const issues = axesLayout(e).issues.join(" ");
    expect(issues).toMatch(/Car, boys: enter a number/);
    expect(issues).toMatch(/divide the axis range/);
    e.document.axis.step = "1";
    e.document.series[0].values[0].value = "12";
    expect(axesLayout(e).issues.join(" ")).toMatch(/outside the axis/);
  });

  it("draws a vertical line chart as single lines, leaving hidden lines for pupils", () => {
    const pupil = renderSvg(examples[2].make(false));
    const worked = renderSvg(examples[2].make(true));
    expect(pupil.match(/stroke-width="0.6"/g)).toHaveLength(3);
    expect(worked.match(/stroke-width="0.6"/g)).toHaveLength(4);
    expect(worked).not.toMatch(/<rect x="[^"]*" y="[^"]*" width="0"/);
  });

  it("draws a vertical line chart on square grid cells with each line on a grid line", () => {
    const e = examples[2].make(true),
      g = axesLayout(e);
    expect(g.slot).toBeCloseTo(g.major, 9);
    expect(g.plot.width / g.major).toBeCloseTo(e.document.categories.length + 1, 9);
    for (const x of g.centres) expect(((x - g.plot.x) / g.major) % 1).toBeCloseTo(0, 9);
  });

  it("adds and removes categories and data sets within the limits", () => {
    let e = create();
    e = addCategory(e);
    expect(e.document.categories).toHaveLength(5);
    expect(e.document.series.every((s) => s.values.length === 5 && s.values[4].value === "")).toBe(true);
    e = removeCategory(e, 0);
    expect(e.document.categories[0]).toBe("Bus");
    e = addSeries(e);
    expect(e.document.series[2].fill).toBe("white");
    e = removeSeries(removeSeries(removeSeries(e)));
    expect(e.document.series).toHaveLength(1);
    expect(setAllShown(e, "hidden").document.series[0].values.every((c) => c.show === "hidden")).toBe(true);
  });

  it("exports physical millimetre dimensions without editor furniture", () => {
    const e = create(),
      g = axesLayout(e),
      svg = renderSvg(e);
    expect(svg).toContain(`width="${g.width}mm"`);
    expect(svg).not.toMatch(/button|data-|class=/);
  });

  it("rejects unsupported files with a specific message", () => {
    expect(() => parseFile("{}")).toThrow(/not a supported chart file/);
    const e = create() as unknown as { document: { categories: string[] } };
    e.document.categories[0] = "<b>";
    expect(() => validate(e)).toThrow(/category labels/);
  });
  it("prints a deliberately wrong scale but keeps bars on the true scale", () => {
    const e = create();
    e.document.axis = { min: "0", max: "8", step: "1", minor: 1 };
    const truth = axesLayout(e);
    e.document.wrongScale = ["0", "1", "2", "4", "5", "6", "7", "8", "9"];
    const g = axesLayout(e);
    expect(g.issues).toEqual([]);
    expect(g.ticks.map((t) => t.label)).toEqual(e.document.wrongScale);
    expect(g.ticks.map((t) => t.y)).toEqual(truth.ticks.map((t) => t.y));
    expect(renderSvg(validate(e))).toContain(">4<");
    e.document.wrongScale = ["0", "2", "4"];
    expect(axesLayout(e).issues.join(" ")).toMatch(/needs 9 numbers/);
    expect(validate(JSON.parse(canonical(e))).document.wrongScale).toEqual(["0", "2", "4"]);
  });
  it("sets and removes a deliberately wrong scale through the connector", async () => {
    const e = io.create({ spec: { kind: "bar", axis: { min: "0", max: "4", step: "1" }, presentation: { wrongScale: ["0", "1", "2", "4", "5"] } } });
    expect(e.document.wrongScale).toEqual(["0", "1", "2", "4", "5"]);
    const back = await io.revise({ envelope: e, baseHash: await io.hash(e), operations: [{ op: "set_presentation", presentation: { wrongScale: null } }] });
    expect(back.document.wrongScale).toBeUndefined();
  });

  it("vertical grid lines on a bar chart's major grid, one every axis step", async () => {
    const e = create();
    e.document.kind = "bar";
    const before = renderSvg(e);
    const g = axesLayout(e);
    e.document.verticalGrid = true;
    expect(parseFile(canonical(e))).toEqual(e);
    const svg = renderSvg(e);
    const verticals = svg.match(/<path d="((?:M[\d.]+,[\d.]+V[\d.]+)+)" stroke="#a6a6a6"/);
    expect(verticals).not.toBeNull();
    expect(verticals![1].split("M").length - 1).toBe(Math.floor((g.plot.width + 1e-6) / g.major));
    // Absent or false: as before; no grid: nothing.
    e.document.verticalGrid = false;
    expect(renderSvg(e)).toBe(before);
    e.document.verticalGrid = true;
    e.document.grid = "none";
    expect(renderSvg(e)).not.toContain("#a6a6a6");
    const c = io.create({ spec: { kind: "bar", presentation: { verticalGrid: true } } });
    expect(c.document.verticalGrid).toBe(true);
  });

  it("bold axis titles on every kind that prints axis titles", () => {
    const e = create();
    e.document.xTitle = "Transport";
    const before = renderSvg(e);
    e.document.boldTitles = true;
    const svg = renderSvg(e);
    expect(svg).toMatch(/<text font-weight="bold" [^>]*>Frequency</);
    expect(svg).toMatch(/<text font-weight="bold" [^>]*>Transport</);
    expect(svg).not.toMatch(/<text font-weight="bold" [^>]*>Car</);
    expect(svg.replace(/<text font-weight="bold" /g, "<text ")).toBe(before);
    for (const id of ["scatter-judges", "histogram-puzzle", "boxplot-holiday", "timeseries-gas", "pictogram-pictures"]) {
      const ex = examples.find((y) => y.id === id)!.make(false);
      if (id.startsWith("pictogram")) ex.document.xTitle = "Day";
      const plain = renderSvg(ex);
      ex.document.boldTitles = true;
      const bold = renderSvg(ex);
      expect(bold, id).toContain(`font-weight="bold"`);
      expect(bold.replace(/<text font-weight="bold" /g, "<text "), id).toBe(plain);
    }
  });
});

describe("exam bar-family options", () => {
  it("a vertical line chart can keep horizontal grid lines only", () => {
    const e = create();
    e.document.kind = "vline";
    const before = renderSvg(e);
    e.document.verticalGrid = true;
    expect(renderSvg(e)).toBe(before);
    e.document.verticalGrid = false;
    const svg = renderSvg(e);
    expect(svg).not.toMatch(/<path d="(M[\d.]+,[\d.]+V[\d.]+)+" stroke="#a6a6a6"/);
    expect(svg).toMatch(/<path d="(M[\d.]+,[\d.]+H[\d.]+)+" stroke="#a6a6a6"/);
  });

  it("arrowheads on the vertical axis, or on both axes", () => {
    const e = create();
    e.document.kind = "bar";
    const plain = axesLayout(e);
    e.document.axisArrows = "vertical";
    const g = axesLayout(e);
    expect(g.issues).toEqual([]);
    expect(g.plot.y).toBeGreaterThan(plain.plot.y);
    expect(Math.abs(g.height - plain.height - (g.plot.y - plain.plot.y))).toBeLessThan(0.11);
    const svg = renderSvg(e);
    expect(svg).toContain(`M${Math.round(g.plot.x * 1000) / 1000},${Math.round((g.plot.y - 4) * 1000) / 1000}V`);
    expect((svg.match(/l-1\.1,2\.8l2\.2,0z/g) ?? []).length).toBe(1);
    expect(svg).not.toContain("l-2.8,-1.1l0,2.2z");
    e.document.axisArrows = "both";
    const both = renderSvg(e);
    expect(both).toContain("l-2.8,-1.1l0,2.2z");
    expect(axesLayout(e).width).toBeGreaterThan(g.width);
    expect(parseFile(canonical(e))).toEqual(e);
  });

  it("bars sit on whole grid squares", () => {
    const e = create();
    e.document.kind = "bar";
    e.document.grid = "major";
    e.document.verticalGrid = true;
    e.document.axis = { min: "0", max: "10", step: "1", minor: 1 };
    e.document.heightMm = 60;
    e.document.barMm = 7;
    e.document.barsOnGrid = true;
    const g = axesLayout(e);
    expect(g.issues).toEqual([]);
    // 6 mm squares: a 7 mm bar becomes one square, in a slot of an odd number of squares.
    expect(g.major).toBeCloseTo(6, 9);
    for (const b of g.bars) {
      expect(b.width).toBeCloseTo(6, 9);
      const squares = (b.x - g.plot.x) / g.major;
      expect(Math.abs(squares - Math.round(squares))).toBeLessThan(1e-9);
    }
    expect((g.slot / g.major) % 2).toBe(1);
    // Dual bars: each data set's bar on whole squares too, on a fine grid's small squares.
    e.document.kind = "dual";
    e.document.grid = "fine";
    e.document.axis.minor = 2;
    const d = axesLayout(e);
    for (const b of d.bars) {
      const squares = (b.x - d.plot.x) / d.minor;
      expect(Math.abs(squares - Math.round(squares))).toBeLessThan(1e-9);
      expect(b.width).toBeCloseTo(6, 9);
    }
    // Absent: bars as before; line kinds ignore it.
    const before = create();
    before.document.kind = "vline";
    const withFlag = structuredClone(before);
    withFlag.document.barsOnGrid = true;
    expect(renderSvg(withFlag)).toBe(renderSvg(before));
  });
});
