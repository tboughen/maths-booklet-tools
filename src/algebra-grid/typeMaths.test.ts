import { describe, expect, it } from "vitest";
import { example, fillProducts, setCell } from "../../packages/algebra-grid-core/src";
import { fillProductsAs, formatQuestion, headingsMatch, readHeadings, setUpGrid, sizeForFactorising } from "./typeMaths";

describe("expanding and factorising: type the maths", () => {
  it("prints the question as a paper does (ALG-21)", () => {
    expect(formatQuestion("(x+5)(x-2)", "expand")).toBe("(x + 5)(x − 2)");
    expect(formatQuestion("x^2+5x+6", "factorise")).toBe("x^2 + 5x + 6");
    expect(formatQuestion("-3(x-4)", "expand")).toBe("−3(x − 4)");
    expect(formatQuestion("23x47", "multiply")).toBe("23 × 47");
  });
  it("reads the headings of a double bracket and leaves every product blank", () => {
    const r = readHeadings("(x+5)(x−2)", "expand");
    expect(r.error).toBeUndefined();
    expect(r.left).toEqual(["x", "+5"]);
    expect(r.top).toEqual(["x", "-2"]);
    const e = setUpGrid(example(), r);
    expect(e.document.rows.slice(1).every((row) => row.cells.slice(1).every((c) => c.value === null))).toBe(true);
    expect(headingsMatch(e, r)).toBe(true);
    // The headings are the question's own terms: filling the products is still the teacher's explicit step.
    expect(fillProducts(e).document.rows[2].cells[2].value).toBe("-10");
  });
  it("reads a single bracket and a long first bracket", () => {
    expect(readHeadings("3(x + 4)", "expand")).toMatchObject({ left: ["3"], top: ["x", "+4"] });
    expect(readHeadings("(x^2+2x+3)(x+4)", "expand")).toMatchObject({ left: ["x", "+4"], top: ["x^2", "+2x", "+3"] });
  });
  it("gives no headings for a factorising question (they are the answer), only a size", () => {
    const r = readHeadings("x^2 + 7x + 12", "factorise");
    expect(r.left).toEqual([]);
    expect(r.top).toEqual([]);
    const e = sizeForFactorising(example(), "x^2 + 7x + 12");
    expect(e.document.rows).toHaveLength(3);
    expect(e.document.rows.flatMap((row) => row.cells).filter((c) => c.value !== null && c.value !== "×")).toHaveLength(0);
  });
  it("splits numbers by place value for the grid method", () => {
    expect(readHeadings("23 × 47", "multiply")).toMatchObject({ top: ["20", "3"], left: ["40", "7"] });
  });
  it("says why a question cannot be read", () => {
    expect(readHeadings("(x+2", "expand").error).toBeTruthy();
    expect(readHeadings("x + 2", "expand").error).toMatch(/brackets/);
  });
});

describe("fill products as pupil spaces", () => {
  it("hides only what the fill writes; a given product the teacher showed stays shown", () => {
    // (x+2)(x+3): row 1 heading x, column 1 heading x: x² given and shown; the rest empty.
    let e = example("double");
    e = setCell(e, 1, 1, "x^2", false, false);
    const n = fillProductsAs(e, true).document;
    expect(n.rows[1].cells[1]).toEqual(e.document.rows[1].cells[1]);
    expect(n.rows[1].cells[1].hidden).toBe(false);
    for (const [r, c] of [[1, 2], [2, 1], [2, 2]]) expect(n.rows[r].cells[c].hidden, `${r},${c}`).toBe(true);
  });
});
