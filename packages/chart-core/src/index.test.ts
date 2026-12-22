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
