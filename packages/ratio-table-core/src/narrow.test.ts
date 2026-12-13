import { describe, expect, it } from "vitest";
import { applyRatioOperations, createRatioTable, validateRatioEnvelope } from "./interchange";
import { FACTOR_LINE_WIDTH, isNarrow, ratioMetrics, renderRatioSvg } from "./svg";
import { answerLeaks } from "../../diagram-core/src/answer-leaks";

// Narrow columns (Tim, 13 Dec 2026): a unit-headed ratio table packed for a silent starter's slot. Type, rows,
// answer lines and the hidden step's 13 mm line never change; only the white space goes.
const sizes = (svg: string) => [...svg.matchAll(/font-size="([^"]+)"/g)].map((m) => m[1]).sort();
const dashes = (svg: string) => [...svg.matchAll(/class="ratio-answer-line" d="M([\d.-]+) [\d.-]+H([\d.-]+)"/g)].map((m) => Number(m[2]) - Number(m[1]));
const base = { columns: ["Hours", "km"], table: [["4", "208"], ["1", "[52]"]], steps: ["[÷ 4]"] };

describe("narrow ratio tables", () => {
  const plain = createRatioTable(base), narrow = createRatioTable({ ...base, narrow: true });

  it("is off by default, saves only true and is undoable", () => {
    expect("narrow" in plain.document).toBe(false);
    expect(narrow.document.narrow).toBe(true);
    const on = applyRatioOperations(plain, [{ op: "set_narrow", narrow: true }]);
    expect(on.document).toEqual(narrow.document);
    const off = applyRatioOperations(on, [{ op: "set_narrow", narrow: false }]);
    expect(off).toEqual(plain);
    expect(validateRatioEnvelope(JSON.parse(JSON.stringify(narrow)))).toEqual(narrow);
  });

  it("packs the columns and arrows: about 10 mm narrower, same height", () => {
    const a = ratioMetrics(plain.document), b = ratioMetrics(narrow.document);
    expect(a.widthCm).toBe(7.26);
    expect(b.widthCm).toBeLessThanOrEqual(6.2);
    expect(b.heightCm).toBe(a.heightCm);
    expect(b.cellWidth).toBeLessThan(a.cellWidth);
    expect(b.cellWidth).toBeGreaterThanOrEqual(100); // a cell pupils write in stays at least 1 cm wide
  });

  it("keeps the type, the answer lines and the 13 mm line for a hidden step", () => {
    const lined = { ...base, table: [["4", "208"], ["1", "[52]_"]] };
    for (const view of ["pupil", "answer"] as const) {
      const p = renderRatioSvg(createRatioTable(lined).document, view), n = renderRatioSvg(createRatioTable({ ...lined, narrow: true }).document, view);
      expect(sizes(n)).toEqual(sizes(p));
      expect(dashes(n)).toEqual(dashes(p));
    }
    expect(dashes(renderRatioSvg(narrow.document, "pupil"))).toContain(FACTOR_LINE_WIDTH);
    expect(answerLeaks("ratio-table", narrow)).toEqual([]);
  });

  it("widens for a long heading or number, never narrower than the text needs", () => {
    const long = createRatioTable({ columns: ["Distance (km)", "Time (h)"], table: [["120", "2"], ["60", "[1]"]], steps: ["[÷ 2]"], narrow: true });
    const m = ratioMetrics(long.document);
    expect(m.cellWidth).toBeLessThanOrEqual(ratioMetrics({ ...long.document, narrow: undefined }).cellWidth);
    const big = createRatioTable({ columns: ["Pence", "Cans"], table: [["14300", "10"], ["[1430]", "1"]], steps: ["[÷ 10]"], narrow: true });
    expect(() => renderRatioSvg(big.document)).not.toThrow();
  });

  it("leaves a two-column table headed with letters (x | y) in its lesson layout", () => {
    const xy = { columns: ["x →", "y ↑"], table: [["2", "6"], ["4", "[12]"]], steps: ["× 2"] };
    const n = createRatioTable({ ...xy, narrow: true });
    expect(isNarrow(n.document)).toBe(false);
    expect(ratioMetrics(n.document)).toEqual(ratioMetrics(createRatioTable(xy).document));
    expect(isNarrow(createRatioTable({ columns: ["x", "y", "z"], table: [["1", "2", "3"]], narrow: true }).document)).toBe(true);
  });

  it("keeps an answers-only table as blank paper of the narrow table's size", () => {
    const only = createRatioTable({ ...base, narrow: true, answerOnly: true });
    expect(ratioMetrics(only.document)).toEqual(ratioMetrics(narrow.document));
    expect(renderRatioSvg(only.document, "pupil")).not.toMatch(/<text|<path/);
  });
});
