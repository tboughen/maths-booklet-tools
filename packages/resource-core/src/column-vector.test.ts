import { describe, expect, it } from "vitest";
import { flatFractions, lineWidth, parseRuns, textSvg, wrap } from "./text";
import { typesetText } from "./typeset";
import { runs as wordRuns } from "./docx";

describe("column vectors in maths text ([3;−2], GM13 translations)", () => {
  it("reads [a;b] as a stacked pair marked vector, with maths notation on only", () => {
    const r = parseRuns("Translate shape A by the vector [3;-2].", "regular", true);
    expect(r.find((x) => x.frac)?.frac).toEqual({ num: "3", den: "−2", vector: true });
    expect(parseRuns("by [3;-2]", "regular", false).some((x) => x.frac)).toBe(false);
    // Ordinary brackets are never a vector.
    for (const s of ["see [page 3]", "[a; b]", "[12345;1]", "x in [0, 1]"]) expect(parseRuns(s, "regular", true).some((x) => x.frac)).toBe(false);
    expect(flatFractions(r).map((x) => x.text).join("")).toBe("Translate shape A by the vector (3, −2).");
  });
  it("draws round brackets and no bar, and measures the brackets", () => {
    const line = wrap("by [3;−2] now", 3.88, 200, "regular", true)[0];
    const svg = textSvg(line, 0, 10, 3.88, "#000000");
    expect(svg).toContain('data-fraction="vector"');
    expect(svg).not.toMatch(/data-fraction="vector">[^]*<line /);
    expect((svg.match(/<path /g) ?? []).length).toBe(2);
    const frac = wrap("by {3/2} now", 3.88, 200, "regular", true)[0];
    expect(lineWidth(line, 3.88)).toBeGreaterThan(lineWidth(frac, 3.88));
  });
  it("keeps the vector through typesetting and writes Word a bracketed fraction with no bar", () => {
    expect(typesetText("Translate shape A by the vector [3;−2].")).toContain("[3;−2]");
    const xml = wordRuns("by [3;−2]", {}, "regular", true);
    expect(xml).toContain('<m:type m:val="noBar"/>');
    expect(xml).toContain("<m:d>");
  });
});
