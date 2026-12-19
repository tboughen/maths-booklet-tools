import { describe, expect, it } from "vitest";
import { createRatioTable } from "./interchange";
import { headingWidth, ratioMetrics, renderRatioSvg } from "./svg";

// Units in headings for real-context tables (A3 worksheets, 16 Nov 2026).
const table = (columns: string[]) =>
  createRatioTable({ columns, table: [["1", "2"], ["3", "[6]"]] }).document;

describe("ratio table unit headings", () => {
  it("accepts free-text units with brackets, slash, % and °, with or without arrows", () => {
    for (const heading of ["Time (min)", "Distance (km)", "Speed (m/s)", "°C", "Temperature (°C)", "Cost (£)", "Percent (%)"]) {
      for (const suffix of ["", " →", " ↑"]) {
        const d = table([heading + suffix, "y"]);
        expect(d.headings[0].text).toBe(heading);
        expect(d.headings[0].italic).toBe(false);
      }
    }
  });
  it("refuses headings over 16 characters or with other symbols", () => {
    expect(() => table(["Distance travelled (km)", "y"])).toThrow();
    expect(() => table(["Time [min]", "y"])).toThrow();
  });
  it("widens the columns to fit a long heading and keeps short tables exactly as before", () => {
    expect(ratioMetrics(table(["x", "y"])).cellWidth).toBe(150);
    expect(ratioMetrics(table(["Time", "Cost"])).cellWidth).toBe(150);
    const d = table(["Distance (km) ↑", "Time (min) ↑"]),
      m = ratioMetrics(d);
    expect(m.cellWidth).toBeGreaterThan(150);
    for (const h of d.headings) expect(headingWidth(h) + 38 + 40).toBeLessThanOrEqual(m.cellWidth);
    expect(m.tableWidth).toBe(2 * m.cellWidth);
    // Headings print at full size, centred in the widened column, never shrunk.
    const svg = renderRatioSvg(d);
    expect(svg).toContain(">Distance (km)</text>");
    expect(svg).toMatch(/font-size="42\.3\d*"[^>]*>Distance \(km\)/);
  });
});

describe("money columns (NP17 sign-off, 14 Dec 2026)", () => {
  it("print to 2 decimal places, keep the saved values, and leave other columns and tables unchanged", () => {
    const d = createRatioTable({ columns: ["x", "y"], table: [["5", "83.4"], ["1", "[13.9]"], ["2", "216"]] }).document;
    const plain = renderRatioSvg(d, "answer");
    expect(plain).toContain(">83.4<");
    d.headings[1].money = true;
    const svg = renderRatioSvg(d, "answer");
    for (const v of ["83.40", "13.90", "216.00"]) expect(svg).toContain(`>${v}<`);
    expect(svg).toContain(">5<");
    expect(d.rows.map((r) => r.cells[1])).toEqual([{ kind: "number", value: "83.4" }, { kind: "hidden", value: "13.9" }, { kind: "number", value: "216" }]);
    expect(renderRatioSvg(d, "pupil")).not.toContain("13.90");
  });
});

describe("two-place columns (NP15 exchange rates, 19 Dec 2026)", () => {
  it("print decimals to 2 places and whole numbers whole, keep the saved values, and save only true", () => {
    const d = createRatioTable({ columns: ["£", "Euros"], table: [["1", "1.9"], ["480", "[912]"], ["45.5", "[86.45]"], ["2", "[820.6]"]] }).document;
    d.headings[0].twoPlaces = true;
    d.headings[1].twoPlaces = true;
    const svg = renderRatioSvg(d, "answer");
    for (const v of ["1.90", "820.60", "45.50", "86.45", ">480<", ">912<", ">1<"]) expect(svg).toContain(v.startsWith(">") ? v : `>${v}<`);
    expect(svg).not.toContain("480.00");
    expect(d.rows.map((r) => r.cells[1])).toEqual([{ kind: "number", value: "1.9" }, { kind: "hidden", value: "912" }, { kind: "hidden", value: "86.45" }, { kind: "hidden", value: "820.6" }]);
    expect(renderRatioSvg(d, "pupil")).not.toContain("820.60");
    const saved = createRatioTable({ headings: [{ text: "£", italic: false, direction: "none", twoPlaces: true }, { text: "Yen", italic: false, direction: "none", twoPlaces: false }], table: [["1", "188"]] } as never).document;
    expect(saved.headings[0].twoPlaces).toBe(true);
    expect("twoPlaces" in saved.headings[1] && saved.headings[1].twoPlaces !== undefined).toBe(false);
  });
});
