import { describe, expect, it } from "vitest";
import { flatFractions, inlineFraction, lineWidth, parseRuns, textSvg, wrap } from "./text";
import { fractionMessage } from "./render";
import { renderResource, validate } from "./index";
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

describe("column vector review fixes", () => {
  it("splits a bold span that holds only a column vector", () => {
    const r = parseRuns("**Translate by [3;-2]**", "regular", true);
    expect(r.some((x) => x.text.includes("**"))).toBe(false);
    expect(r.find((x) => x.frac)?.frac).toEqual({ num: "3", den: "−2", vector: true });
    expect(r.filter((x) => !x.frac).every((x) => x.style === "bold")).toBe(true);
  });
  it("reads only numbers or single letters as entries", () => {
    for (const s of ["[ab;cd]", "[see;also]", "[and;or]", "[1.234;5]", "[x1;y]"]) expect(parseRuns(s, "regular", true).some((x) => x.frac)).toBe(false);
    for (const s of ["[3;-2]", "[−4;0]", "[a;b]", "[1.5;-0.25]", "[-x;12]"]) expect(parseRuns(s, "regular", true).some((x) => x.frac?.vector)).toBe(true);
  });
  it("notes a vector on a plain sheet as it notes a fraction", () => {
    expect(inlineFraction("Translate by [3;−2].", false)).toBe("[3;−2]");
    expect(inlineFraction("Translate by [3;−2].", true)).toBeNull();
    expect(inlineFraction("see [page;3a]", false)).toBeNull();
    expect(fractionMessage(4, "[3;−2]", false)).toMatch(/Question 4 has the column vector \[3;−2\].*notation "maths"/);
  });
});

describe("a column vector on a rendered sheet", () => {
  const sheet = (notation: "maths" | "plain") =>
    validate({
      tool: "resource",
      schemaVersion: 1,
      document: {
        kind: "worksheet-a3",
        title: "Vectors",
        code: "TEST",
        objective: "Column vectors",
        notation,
        sides: [
          { columns: [{ heading: "A", cards: [{ title: "One", items: [{ type: "text", text: "Translate shape A by [3;−2]." }] }] }, { heading: "B", cards: [] }, { heading: "C", cards: [] }] },
          { columns: [{ heading: "D", cards: [] }, { heading: "E", cards: [] }, { heading: "F", cards: [] }] },
        ],
      },
    } as never);
  it("gets a note on a plain sheet, and none with maths notation on", () => {
    const plain = renderResource(sheet("plain"));
    expect(plain.notes.map((n) => n.message).join(" ")).toMatch(/column vector \[3;−2\], which prints as typed/);
    expect(plain.pages[0]).toContain("[3;−2]");
    const maths = renderResource(sheet("maths"));
    expect(maths.notes.some((n) => /column vector/.test(n.message))).toBe(false);
    expect(maths.pages[0]).toContain('data-fraction="vector"');
  });
});
