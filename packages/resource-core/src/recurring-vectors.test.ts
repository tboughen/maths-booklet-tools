import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { lineWidth, parseRuns, textSvg, wrap, DOT_RISE, RIGHT_ANSWER_LINE } from "./text";
import { typesetText } from "./typeset";
import { runs, writeWorksheetDocx } from "./docx";
import { renderResource, validate, type Resource } from "./index";

// GCSE recurring decimals (NP4.10, 1H Q18) and vectors (2H Q19): dot{4} and vec{CA} in card text.
describe("recurring-decimal dots", () => {
  it("marks each dotted digit and keeps the number's text", () => {
    const r = parseRuns("Write 0.3dot{4}dot{6} as a fraction.", "regular", true);
    expect(r.filter((x) => x.dot).map((x) => x.text)).toEqual(["4", "6"]);
    expect(r.map((x) => x.text).join("")).toBe("Write 0.346 as a fraction.");
  });
  it("accepts a leading backslash and survives typesetting", () => {
    expect(parseRuns("0.\\dot{1}\\dot{5}", "regular", true).map((x) => [x.text, !!x.dot])).toEqual([["0.", false], ["1", true], ["5", true]]);
    expect(parseRuns(typesetText("Show that 0.2dot{7} = {5/18}"), "regular", true).filter((x) => x.dot).map((x) => x.text)).toEqual(["7"]);
  });
  it("leaves the text as typed without maths notation, or after a letter", () => {
    expect(parseRuns("0.3dot{4}", "regular", false).map((x) => x.text).join("")).toBe("0.3dot{4}");
    expect(parseRuns("anecdot{4}", "regular", true).some((x) => x.dot)).toBe(false);
  });
  it("draws one dot centred over each digit, clear of the digit and of the line above", () => {
    const size = 11 * (25.4 / 72);
    const [line] = wrap("0.3dot{4}dot{6}", size, 200, "regular", true);
    const svg = textSvg(line, 10, 20, size, "#000");
    const dots = [...svg.matchAll(/<circle data-mark="recurring" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].map((m) => m.slice(1).map(Number));
    expect(dots).toHaveLength(2);
    const before = lineWidth(parseRuns("0.3", "regular", true), size);
    const digit = lineWidth(parseRuns("4", "regular", true), size);
    expect(dots[0][0]).toBeCloseTo(10 + before + digit / 2, 1);
    const six = lineWidth(parseRuns("6", "regular", true), size);
    expect(dots[1][0]).toBeCloseTo(10 + before + digit + six / 2, 1);
    // Above the digits (cap height 0.727 em), below the descenders of the line above (1.4 lines up, 0.2 em down).
    const [, cy, r] = dots[0];
    expect(20 - cy - r).toBeGreaterThan(0.727 * size + 0.3);
    expect(20 - cy + r).toBeLessThan(1.2 * size);
    expect(cy).toBeCloseTo(20 - DOT_RISE * size, 2);
    expect(r * 2).toBeGreaterThan(0.4);
  });
  it("gives Word an equation dot accent", () => {
    const xml = runs("0.3dot{4}", {}, "regular", true);
    expect(xml).toContain('<m:acc><m:accPr><m:chr m:val="\u0307"/>');
    expect(xml).toMatch(/<m:t xml:space="preserve">4<\/m:t><\/m:r><\/m:e><\/m:acc>/);
  });
});

describe("vector arrows across all the letters", () => {
  it("reads vec{CA} as one maths-letter arrow run", () => {
    const r = parseRuns("vec{CA} = **a**", "regular", true);
    expect(r[0]).toEqual({ text: "CA", style: "maths", arrow: true });
  });
  it("reads a typeset vector followed by the combining arrow as one arrow run", () => {
    expect(parseRuns("*CA*\u20d7 = **a**", "regular", true)[0]).toEqual({ text: "CA", style: "maths", arrow: true });
    expect(parseRuns("or *A*\u2060*T*\u20d7 = 2", "regular", true).find((x) => x.arrow)).toEqual({ text: "AT", style: "maths", arrow: true });
    expect(parseRuns("OB\u20d7 = **b**", "regular", true).find((x) => x.arrow)?.text).toBe("OB");
    expect(parseRuns(typesetText("vec{*AB*} = 3**a**"), "regular", true).find((x) => x.arrow)?.text).toBe("AB");
  });
  it("draws one arrow spanning the letters, with its head at the right", () => {
    const size = 11 * (25.4 / 72);
    const [line] = wrap("vec{CA}", size, 200, "regular", true);
    const svg = textSvg(line, 0, 20, size, "#000");
    expect(svg.match(/data-mark="vector"/g)).toHaveLength(1);
    const [x1, x2] = svg.match(/<line x1="([\d.]+)" y1="[\d.]+" x2="([\d.]+)"/)!.slice(1).map(Number);
    const letters = lineWidth(line, size);
    expect(x2 - x1).toBeGreaterThan(letters * 0.7);
    expect(svg).toMatch(/<path d="M [\d.]+ [\d.]+ L/);
  });
  it("gives Word one arrow accent over both letters", () => {
    const xml = runs("vec{CA}", {}, "regular", true);
    expect(xml).toMatch(/<m:chr m:val="\u20d7"\/>.*<m:t xml:space="preserve">CA<\/m:t>/);
  });
});

const sheet = (line: Record<string, unknown>): Resource =>
  validate({
    tool: "resource",
    schemaVersion: 1,
    document: {
      kind: "worksheet-a3",
      title: "Right lines",
      code: "TEST",
      objective: "Answer lines",
      notation: "maths",
      sides: [
        { columns: [{ heading: "A", cards: [{ title: "One", items: [{ type: "text", text: "Find the volume." }, { type: "answerLine", ...line }] }] }, { heading: "B", cards: [] }, { heading: "C", cards: [] }] },
        { columns: [{ heading: "D", cards: [] }, { heading: "E", cards: [] }, { heading: "F", cards: [] }] },
      ],
    },
  } as never);
const rules = (doc: Resource, view: "pupil" | "answers" = "pupil") =>
  [...renderResource(doc, { view }).pages[0].matchAll(/<line x1="([\d.]+)" y1="[\d.]+" x2="([\d.]+)" y2="[\d.]+" stroke="#[0-9a-f]+" stroke-width="0.4" stroke-linecap="round" stroke-dasharray="[^"]+"\/>/g)].map((m) => [Number(m[1]), Number(m[2])]);

describe("a right-hand answer line", () => {
  it("prints a short line with its suffix at the card's right margin", () => {
    const full = rules(sheet({ prefix: "", suffix: "cm³" })).at(-1)!;
    const right = rules(sheet({ suffix: "cm³", right: true })).at(-1)!;
    expect(right[1] - right[0]).toBeCloseTo(RIGHT_ANSWER_LINE, 0);
    // The full line ends where its suffix starts; the right-hand line's suffix ends at the same margin.
    expect(right[1]).toBeCloseTo(full[1], 1);
    expect(right[0]).toBeGreaterThan(full[0] + 30);
  });
  it("takes widthMm as the line's length and prints the red answer on it", () => {
    const doc = sheet({ prefix: "Answer", suffix: "cm³", right: true, widthMm: 30, answer: "64" });
    const line = rules(doc).at(-1)!;
    expect(line[1] - line[0]).toBeCloseTo(30, 0);
    const page = renderResource(doc, { view: "answers" }).pages[0];
    const x = Number(page.match(/<text x="([\d.]+)" y="[\d.]+" font-size="[\d.]+" fill="#cc0000"[^>]*>64<\/text>/)![1]);
    expect(x).toBeCloseTo(line[0] + 2, 1);
    expect(renderResource(doc, { view: "pupil" }).pages[0]).not.toMatch(/>64</);
  });
  it("leaves cards without the new fields byte-identical", () => {
    const a = renderResource(sheet({ suffix: "cm³" })).pages[0];
    const parsed = sheet({ suffix: "cm³" });
    expect(JSON.stringify(parsed)).not.toContain('"right"');
    expect(JSON.stringify(parsed)).not.toContain('"widthMm"');
    expect(renderResource(parsed).pages[0]).toBe(a);
  });
  it("gives Word an empty cell before the short line", async () => {
    const font = (seed: number) => Uint8Array.from({ length: 64 }, (_, i) => (i * 7 + seed) % 256);
    const { bytes } = await writeWorksheetDocx(sheet({ suffix: "cm", right: true }), {
      view: "pupil",
      fonts: { regular: font(1), semiBold: font(2), italic: font(3) },
      picture: (svg) => ({ svg, png: new Uint8Array([137, 80, 78, 71]) }),
    });
    const xml = strFromU8(unzipSync(bytes)["word/document.xml"]);
    // The underlined cell (the line) is 40 mm: 2268 twentieths of a point, after a wide empty cell.
    expect(xml).toMatch(/<w:tcW w:w="\d{4}" w:type="dxa"\/>[^]*?<w:tcW w:w="2268" w:type="dxa"\/>[^]*?<w:bottom w:val="dotted"/);
  });
});
