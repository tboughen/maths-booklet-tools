import { describe, expect, it } from "vitest";
import { createRatioTable } from "./interchange";
import { printed, renderRatioSvg } from "./svg";

// House style (NP17 review, 10 Dec 2026): five or more digits print with a space between thousands.
describe("ratio table numbers print with thousands spaces", () => {
  it("groups whole parts of five or more digits, never four, fractions or the saved value", () => {
    expect(printed("40000")).toBe("40 000");
    expect(printed("1250000")).toBe("1 250 000");
    expect(printed("-25000.75")).toBe("−25 000.75");
    expect(printed("4000")).toBe("4000");
    expect(printed("0.0025")).toBe("0.0025");
    expect(printed("10000/3")).toBe("10000/3");
    const e = createRatioTable({ columns: ["m²", "N"], table: [["0.04", "1600"], ["1", "40000"]] });
    expect(e.document.rows[1].cells[1]).toEqual({ kind: "number", value: "40000" });
    const svg = renderRatioSvg(e.document);
    expect(svg).toContain("40 000");
    expect(svg).not.toContain("40000");
  });
});
