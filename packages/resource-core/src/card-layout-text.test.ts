import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { fracPieces, lineWidth, numeratorLift, parseRuns, runWidth, textSvg, wrap, type Run } from "./text";
import { typesetForPrint, typesetText } from "./typeset";
import { runs, writeWorksheetDocx } from "./docx";
import { validate, type Resource } from "./index";

const SIZE = 11 * (25.4 / 72);
const maths = (s: string) => parseRuns(typesetText(s), "regular", true);
const svgOf = (s: string) => textSvg(maths(s), 10, 20, SIZE, "#000");
const styles = (rs: Run[]) => rs.map((r) => [r.text, r.style]);

// Card text and typesetting for exam records (22 Dec 2026): upright units and function names, up{} markup, longer stacked
// fractions, fractional and nested indices, root indices and roots over fractions, and centred recurring dots.
const sheet = (items: Record<string, unknown>[]): Resource =>
  validate({
    tool: "resource",
    schemaVersion: 1,
    document: {
      kind: "worksheet-a3",
      title: "Card text",
      code: "TEST",
      objective: "Text",
      notation: "maths",
      sides: [
        { columns: [{ heading: "A", cards: [{ title: "One", items }] }, { heading: "B", cards: [] }, { heading: "C", cards: [] }] },
        { columns: [{ heading: "D", cards: [] }, { heading: "E", cards: [] }, { heading: "F", cards: [] }] },
      ],
    },
  } as never);
const font = (seed: number) => Uint8Array.from({ length: 64 }, (_, i) => (i * 7 + seed) % 256);
async function wordXml(doc: Resource) {
  const { bytes } = await writeWorksheetDocx(doc, { view: "pupil", fonts: { regular: font(1), semiBold: font(2), italic: font(3) }, picture: (svg) => ({ svg, png: new Uint8Array([137, 80, 78, 71]) }) });
  return strFromU8(unzipSync(bytes)["word/document.xml"]);
}

describe("upright function names", () => {
  it("prints f, g, h and their compositions upright before a bracket, with the variable italic", () => {
    expect(typesetText("f(x) = 3x + 2")).toBe("f(*x*) = 3*x* + 2");
    expect(typesetText("Find fg(4) and gf(x)")).toBe("Find fg(4) and gf(*x*)");
    expect(typesetText("Show that ff(x) = x")).toBe("Show that ff(*x*) = *x*");
    expect(typesetText("Find f^-1(x)")).toBe("Find f^-1(*x*)");
    expect(styles(maths("y = g(x)"))).toEqual([["y", "maths"], [" = g(", "regular"], ["x", "maths"], [")", "regular"]]);
  });
  it("prints the function's letter upright on its own in the same text", () => {
    expect(typesetText("The function f is such that f(x) = 2x")).toBe("The function f is such that f(*x*) = 2*x*");
  });
  it("keeps a letter times a bracket italic, and letters the author typeset", () => {
    expect(typesetText("h(h + 3)")).toBe("*h*(*h* + 3)");
    expect(typesetText("*f*(*d* + 2)")).toBe("*f*(*d* + 2)");
    expect(typesetText("f = 3")).toBe("*f* = 3");
  });
  it("prints sin, cos and long words in a fraction part upright", () => {
    const p = fracPieces("sin x");
    expect(p.filter((x) => x.up).map((x) => x.c).join("")).toBe("sin");
    expect(p.find((x) => x.c === "x")!.up).toBeUndefined();
    expect(fracPieces("force").every((x) => x.up)).toBe(true);
    expect(fracPieces("ab").some((x) => x.up)).toBe(false);
    expect(svgOf("{sin x/cos x}")).toMatch(/>sin <tspan font-family="'STIX Two Text'"/);
  });
});

describe("upright units", () => {
  it("prints a rate named with a word, a unit beside per and £000s upright", () => {
    expect(typesetText("a pressure of 30 newtons/m²")).toBe("a pressure of 30 newtons/m²");
    expect(typesetText("a mass of 80 g per m²")).toBe("a mass of 80 g per m²");
    expect(typesetText("Sales (£000s)")).toBe("Sales (£000s)");
    // Algebra is unchanged.
    expect(typesetText("m² = 4")).toBe("*m*² = 4");
  });
  it("prints an answer line's unit suffix upright: p, newtons/m², g per m²", () => {
    const doc = typesetForPrint(sheet([{ type: "answerLine", suffix: "p" }, { type: "answerLine", suffix: "newtons/m²" }, { type: "answerLine", suffix: "g per m²" }, { type: "answerLine", suffix: "x" }]));
    const items = doc.document.sides[0].columns[0].cards[0].items as { suffix: string }[];
    expect(items.map((i) => i.suffix)).toEqual(["p", "newtons/m²", "g per m²", "*x*"]);
  });
});

describe("up{} markup", () => {
  it("prints its letters upright in running text, a power, a fraction part and a root", () => {
    const r = maths("up{f}(x) + up{cm}");
    expect(r.map((x) => x.text).join("")).toBe("f(x) + cm");
    expect(r.filter((x) => x.text === "f" || x.text === "cm").map((x) => x.style)).toEqual(["regular", "regular"]);
    expect(maths("2^{up{k}}").find((r) => r.sup)!.style).toBe("regular");
    expect(fracPieces(parseRuns("{up{m}/s}", "regular", true)[0].frac!.num).every((p) => p.up)).toBe(true);
    expect(svgOf("{up{m}/s}")).toMatch(/text-anchor="middle" xml:space="preserve">m<\/text>/);
  });
  it("keeps bold in bold text, is left alone by typesetting, and prints no markers", () => {
    expect(typesetText("up{x} = 2")).toBe("up{x} = 2");
    expect(parseRuns("**up{x}**", "regular", true).map((r) => r.text).join("")).not.toMatch(/[\ue004\ue005]/);
    expect(svgOf("up{d} and x")).not.toMatch(/[\ue004\ue005]/);
  });
});

describe("point names", () => {
  it("prints italic capitals of any length up to ten in the maths font", () => {
    expect(maths("*ABCDEFGH* is a cuboid.")[0]).toMatchObject({ text: "ABCDEFGH", style: "maths" });
    expect(maths("*KM* = 5")[0]).toMatchObject({ text: "KM", style: "maths" });
  });
});

describe("stacked fractions", () => {
  it("stacks a side of up to 30 pieces with powers, subscripts and roots inside", () => {
    const [f] = parseRuns("{(x + 1)(x − 2)(x + 3)/x^2 + 3x − 10}", "regular", true);
    expect(f.frac).toEqual({ num: "(x + 1)(x − 2)(x + 3)", den: "x^2 + 3x − 10" });
    expect(parseRuns("{x^{1/2} + 1/x_1 − sqrt{y}}", "regular", true)[0].frac).toBeTruthy();
    const pieces = fracPieces("x_{n+1} + x^{1/2}");
    expect(pieces.filter((p) => p.sub).map((p) => p.c).join("")).toBe("n+1");
    expect(pieces.filter((p) => p.sup).map((p) => p.c).join("")).toBe("1/2");
    expect(parseRuns(`{${"1".repeat(31)}/2}`, "regular", true)[0].frac).toBeUndefined();
  });
  it("lifts a numerator with a descender or subscript clear of the bar, and drops a denominator with a power", () => {
    const numY = (s: string) => Number(svgOf(s).match(/<g data-fraction="stacked"><text x="[\d.]+" y="([\d.]+)"/)![1]);
    const denY = (s: string) => Number([...svgOf(s).matchAll(/<text x="[\d.]+" y="([\d.]+)"/g)].at(-1)![1]);
    expect(numY("{g + y/2}")).toBeLessThan(numY("{a + b/2}") - 0.5);
    expect(numeratorLift(fracPieces("x_1"))).toBeGreaterThan(0);
    expect(numY("{(x + 1)/2}")).toBe(numY("{3/4}"));
    expect(denY("{1/2^5}")).toBeGreaterThan(denY("{1/2}") + 0.4);
  });
  it("prints in Word as one equation with subscripts in the part", () => {
    const xml = runs("{x_1 + x_2/2}", {}, "regular", true);
    expect(xml).toMatch(/<m:f><m:num>.*w:val="subscript".*<\/m:num>/);
  });
});

describe("indices", () => {
  it("draws a fractional index as a small stacked fraction beside its base", () => {
    const r = maths("27^{2/3} and 8^{-1/3}");
    expect(r.filter((x) => x.ifrac).map((x) => x.ifrac)).toEqual([{ num: "2", den: "3" }, { num: "1", den: "3", sign: "−" }]);
    // The text keeps the flat index for readers that do not draw it.
    expect(r.find((x) => x.ifrac)!.text).toBe("2/3");
    const svg = svgOf("27^{2/3}");
    expect(svg.match(/<g data-fraction="index">/g)).toHaveLength(1);
    expect(svg).toMatch(/data-fraction="index">.*>2<\/text><line .*\/>.*>3<\/text><\/g>/);
    expect(runWidth(r.find((x) => x.ifrac)!, SIZE)).toBeLessThan(SIZE);
    // It keeps the ordinary line height: no fraction line.
    expect(r.some((x) => x.frac)).toBe(false);
  });
  it("writes a fractional index in Word as a superscript fraction on its base", () => {
    const xml = runs("Work out 27^{2/3}", {}, "regular", true);
    expect(xml).toMatch(/Work out <\/w:t>/);
    expect(xml).toMatch(/<m:sSup><m:e><m:r>.*<m:t xml:space="preserve">27<\/m:t><\/m:r><\/m:e><m:sup><m:f><m:num>.*>2<\/m:t>.*<\/m:num><m:den>.*>3<\/m:t>.*<\/m:den><\/m:f><\/m:sup><\/m:sSup>/);
  });
  it("raises a power's power again, smaller", () => {
    const r = maths("12^{50^2}");
    expect(r.map((x) => [x.text, !!x.sup, !!x.sup2])).toEqual([["12", false, false], ["50", true, false], ["2", true, true]]);
    expect(svgOf("12^{50^2}")).toMatch(/<tspan font-size="[\d.]+" dy="-[\d.]+">50<\/tspan><tspan font-size="([\d.]+)" dy="-[\d.]+">2<\/tspan>/);
    expect(runs("12^{50^2}", {}, "regular", true)).toMatch(/<w:vertAlign w:val="superscript"\/><w:position w:val="\d+"\/>.*>2<\/w:t>/);
  });
  it("keeps ordinary powers as they were", () => {
    expect(maths("x^{2n} + 5^{-1}").filter((x) => x.sup).map((x) => x.text)).toEqual(["2", "n", "−1"]);
  });
});

describe("roots", () => {
  it("prints a root index small above the radical's hook, in SVG and Word", () => {
    const [r] = maths("sqrt[3]{x}");
    expect(r.root).toBe(true);
    const svg = svgOf("sqrt[3]{x}");
    expect(svg).toMatch(/<g data-mark="root-index"><text [^>]*>3<\/text><\/g>/);
    expect(runWidth(r, SIZE)).toBeGreaterThan(runWidth(maths("sqrt{x}")[0], SIZE) - 0.01);
    const xml = runs("sqrt[3]{x}", {}, "regular", true);
    expect(xml).toMatch(/<m:rad><m:deg>.*>3<\/m:t>.*<\/m:deg><m:e>.*>x<\/m:t>.*<\/m:e><\/m:rad>/);
    expect(xml).not.toMatch(/degHide/);
  });
  it("puts a whole stacked fraction under a root whose bar spans it", () => {
    const [r] = maths("sqrt{{a + b/c}}");
    expect(r.frac).toEqual({ num: "a + b", den: "c", root: true });
    const svg = svgOf("sqrt{{a + b/c}}");
    const g = svg.match(/<g data-fraction="stacked" data-root="true">.*<\/g>/)![0];
    const path = g.match(/d="M ([\d.]+) ([\d.]+) L [\d.]+ [\d.]+ L [\d.]+ ([\d.]+) L [\d.]+ ([\d.]+) L ([\d.]+) ([\d.]+)"/)!.slice(1).map(Number);
    const bar = g.match(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)"/)!.slice(1).map(Number);
    // The radical rises above the numerator and its bar runs past the fraction bar's right end.
    expect(path[3]).toBeLessThan(bar[1] - SIZE);
    expect(path[2]).toBeGreaterThan(bar[1] + SIZE * 0.7);
    expect(path[4]).toBeGreaterThan(bar[2]);
    expect(maths("sqrt[3]{{8 − x/2}}")[0].frac).toMatchObject({ root: true, index: "3" });
    expect(runs("sqrt{{a/b}}", {}, "regular", true)).toMatch(/<m:rad><m:radPr><m:degHide m:val="1"\/><\/m:radPr><m:deg\/><m:e><m:f>/);
  });
  it("keeps a typed root over a fraction in the text intact through typesetting", () => {
    expect(typesetText("sqrt{{x + 1/2}} and sqrt[3]{y}")).toBe("sqrt{{x + 1/2}} and sqrt[3]{y}");
  });
});

describe("recurring dots", () => {
  it("starts each dotted digit at the x its dot is centred on, so kerning before it cannot move it", () => {
    const [line] = wrap(typesetText("Express 0.07dot{2}dot{4} as a fraction."), SIZE, 300, "regular", true);
    const svg = textSvg(line, 10, 20, SIZE, "#000");
    const digits = [...svg.matchAll(/<text x="([\d.]+)"[^>]*>([24])<\/text><circle data-mark="recurring" cx="([\d.]+)"/g)];
    expect(digits).toHaveLength(2);
    for (const m of digits) {
      const w = runWidth({ text: m[2], style: "regular", dot: true }, SIZE);
      expect(Number(m[3]) - Number(m[1])).toBeCloseTo(w / 2, 1);
    }
    expect(lineWidth(line, SIZE)).toBeGreaterThan(0);
  });
});

describe("in a worksheet", () => {
  it("prints the new markup in the Word file", async () => {
    const xml = await wordXml(sheet([{ type: "text", text: "Work out 27^{2/3} and sqrt[3]{{8/27}}. Here up{f} is upright." }]));
    expect(xml).toMatch(/<m:sSup>/);
    expect(xml).toMatch(/<m:rad><m:deg>/);
    expect(xml).not.toMatch(/[\ue000-\ue005]/);
  });
});
