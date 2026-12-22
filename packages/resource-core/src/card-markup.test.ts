import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { lineWidth, parseRuns, textSvg, wrap, RADICAL } from "./text";
import { typesetText } from "./typeset";
import { runs, writeWorksheetDocx } from "./docx";
import { VECTOR_ANSWER } from "./render";
import { renderResource, validate, type Resource } from "./index";

const SIZE = 11 * (25.4 / 72);

// Card text markup for exam records (22 Dec 2026): column-vector answers, centred items, line breaks, square roots and
// multi-letter point names.
const sheet = (items: Record<string, unknown>[], notation: "maths" | undefined = "maths"): Resource =>
  validate({
    tool: "resource",
    schemaVersion: 1,
    document: {
      kind: "worksheet-a3",
      title: "Card markup",
      code: "TEST",
      objective: "Markup",
      ...(notation ? { notation } : {}),
      sides: [
        { columns: [{ heading: "A", cards: [{ title: "One", items }] }, { heading: "B", cards: [] }, { heading: "C", cards: [] }] },
        { columns: [{ heading: "D", cards: [] }, { heading: "E", cards: [] }, { heading: "F", cards: [] }] },
      ],
    },
  } as never);
const page = (doc: Resource, view: "pupil" | "answers" = "pupil") => renderResource(doc, { view }).pages[0];
const font = (seed: number) => Uint8Array.from({ length: 64 }, (_, i) => (i * 7 + seed) % 256);
async function wordXml(doc: Resource, view: "pupil" | "answers" = "pupil") {
  const { bytes } = await writeWorksheetDocx(doc, { view, fonts: { regular: font(1), semiBold: font(2), italic: font(3) }, picture: (svg) => ({ svg, png: new Uint8Array([137, 80, 78, 71]) }) });
  return strFromU8(unzipSync(bytes)["word/document.xml"]);
}

describe("a column-vector answer", () => {
  const vector = (extra: Record<string, unknown> = {}) => sheet([{ type: "text", text: "Write the vector." }, { type: "answerLine", prefix: "**a** =", vector: { top: "3", bottom: "-2" }, ...extra }]);
  it("prints two stacked dotted blanks inside tall brackets, with no answers on the pupil copy", () => {
    const svg = page(vector());
    const frame = svg.match(/<g data-answer="vector">.*?<\/g>/)![0];
    expect(frame.match(/<path d="M [\d.]+ [\d.]+ Q/g)).toHaveLength(2);
    const lines = [...frame.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)"/g)].map((m) => m.slice(1).map(Number));
    expect(lines).toHaveLength(2);
    expect(lines[0][0]).toBe(lines[1][0]);
    expect(lines[1][1] - lines[0][1]).toBeCloseTo(VECTOR_ANSWER.bottom - VECTOR_ANSWER.top, 1);
    expect(lines[0][2] - lines[0][0]).toBeCloseTo(VECTOR_ANSWER.blank, 1);
    expect(svg).not.toMatch(/>3<|>−2</);
  });
  it("writes the two saved entries in red inside the brackets on the answers copy", () => {
    const frame = page(vector(), "answers").match(/<g data-answer="vector">.*?<\/g>/)![0];
    expect(frame).toMatch(/fill="#cc0000"[^>]*>3<\/text>/);
    expect(frame).toMatch(/fill="#cc0000"[^>]*>−2<\/text>/);
  });
  it("sits at the right margin with right: true", () => {
    const x = (doc: Resource) => Number(page(doc).match(/<g data-answer="vector"><path d="M ([\d.]+)/)![1]);
    expect(x(vector({ right: true }))).toBeGreaterThan(x(vector()) + 30);
  });
  it("refuses an answer, blanks or inline beside a vector", () => {
    expect(() => vector({ answer: "x" })).toThrow(/column-vector/);
    expect(() => vector({ inline: true })).toThrow(/column-vector/);
  });
  it("gives Word a column vector of dots, or of red entries", async () => {
    const pupil = await wordXml(vector());
    expect(pupil).toContain('<m:type m:val="noBar"/>');
    expect((pupil.match(/>\.<\/m:t>/g) ?? []).length).toBeGreaterThanOrEqual(12);
    const answers = await wordXml(vector(), "answers");
    expect(answers).toMatch(/<m:type m:val="noBar"\/>[^]*?<w:color w:val="CC0000"\/>[^]*?>3<\/m:t>[^]*?>−<\/m:t>[^]*?>2<\/m:t>/);
  });
});

describe("centred text and tables", () => {
  it("centres every line of a text item", () => {
    const svg = page(sheet([{ type: "text", text: "Diagram NOT accurately drawn", align: "centre" }]));
    expect(svg).toMatch(/<text x="[\d.]+" y="[\d.]+" font-size="[\d.]+" fill="#[0-9a-f]+" text-anchor="middle" xml:space="preserve">Diagram NOT accurately drawn<\/text>/);
  });
  const t = (extra: Record<string, unknown> = {}) =>
    sheet([{ type: "table", columns: ["x", "1", "2"], rows: [[{ text: "y", state: "supplied" }, { text: "3", state: "supplied" }, { text: "5", state: "blank" }]], ...extra }]);
  it("centres a table and leaves the first row unshaded and not bold with plainHeader", async () => {
    const plain = page(t());
    const centred = page(t({ align: "centre", plainHeader: true }));
    expect(centred).toMatch(/<g transform="translate\([\d.]+,0\)"><text/);
    expect(plain.match(/fill="#[0-9a-f]+"\/><text/g)?.length ?? 0).toBeGreaterThan(centred.match(/fill="#[0-9a-f]+"\/><text/g)?.length ?? 0);
    expect(centred).not.toMatch(/font-weight="600">x</);
    const xml = await wordXml(t({ align: "centre", plainHeader: true }));
    const head = await wordXml(t());
    expect((head.match(/<w:shd /g) ?? []).length).toBeGreaterThan((xml.match(/<w:shd /g) ?? []).length);
  });
  it("leaves tables and text without the new fields unchanged", () => {
    const a = sheet([{ type: "text", text: "Work out" }]);
    expect(JSON.stringify(a)).not.toMatch(/"align"|"plainHeader"|"vector"/);
  });
});

describe("a line break inside a text item", () => {
  it("starts a new line at the normal line spacing for a newline and for br{}", () => {
    for (const text of ["Line one\nLine two", "Line one br{} Line two"]) {
      const lines = wrap(text, SIZE, 200, "regular", true);
      expect(lines.map((l) => l.map((r) => r.text).join(""))).toEqual(["Line one", "Line two"]);
    }
    const one = page(sheet([{ type: "text", text: "Line one\nLine two" }]));
    const ys = [...one.matchAll(/<text x="[\d.]+" y="([\d.]+)"[^>]*>Line[ \u00a0](?:one|two)<\/text>/g)].map((m) => Number(m[1]));
    expect(ys).toHaveLength(2);
    expect(ys[1] - ys[0]).toBeCloseTo(SIZE * 1.4, 1);
  });
  it("is allowed by the schema in a text item, and survives typesetting", () => {
    expect(() => sheet([{ type: "text", text: "a\nb" }])).not.toThrow();
    expect(typesetText("Find 2br{}x")).toContain("br{}");
  });
  it("is a Word line break", async () => {
    expect(runs("Line one\nLine two")).toContain("<w:r><w:br/></w:r>");
    expect(await wordXml(sheet([{ type: "text", text: "Line one br{} Line two" }]))).toMatch(/Line.one<\/w:t><\/w:r><w:r><w:br\/><\/w:r><w:r><w:t xml:space="preserve">Line.two/);
  });
});

describe("square roots with a bar over the radicand", () => {
  it("reads sqrt{43.56} as one root run, its letters styled by the root", () => {
    const r = parseRuns("Work out sqrt{43.56}", "regular", true);
    expect(r.at(-1)).toEqual({ text: "43.56", style: "regular", root: true });
    expect(parseRuns(typesetText("sqrt{2x}"), "regular", true)[0]).toEqual({ text: "2x", style: "regular", root: true });
    expect(parseRuns("sqrt{43.56}", "regular", false).map((x) => x.text).join("")).toBe("sqrt{43.56}");
  });
  it("draws the radical sign and a bar the width of the radicand", () => {
    const [line] = wrap("sqrt{43.56} + 1", SIZE, 200, "regular", true);
    const svg = textSvg(line, 0, 20, SIZE, "#000");
    const path = svg.match(/<path data-mark="root" d="([^"]+)"/)![1].split(/[ ML]+/).filter(Boolean).map(Number);
    const barStart = path[6], barEnd = path[8];
    const digits = lineWidth(parseRuns("43.56", "regular", true), SIZE);
    expect(barEnd - barStart).toBeGreaterThan(digits);
    expect(path[7]).toBeCloseTo(20 - RADICAL.top * SIZE, 2);
    expect(svg).toMatch(/>43\.56<\/text>/);
  });
  it("prints a root inside a stacked fraction's part", () => {
    const [line] = wrap("{sqrt{2}/2}", SIZE, 200, "regular", true);
    expect(line[0].frac).toBeTruthy();
    const svg = textSvg(line, 0, 20, SIZE, "#000");
    expect(svg).toMatch(/data-fraction="stacked"/);
    expect(svg.match(/data-mark="root"/g)).toHaveLength(1);
  });
  it("gives Word an equation radical", () => {
    expect(runs("sqrt{43.56}", {}, "regular", true)).toMatch(/<m:rad><m:radPr><m:degHide m:val="1"\/><\/m:radPr><m:deg\/><m:e>(?:(?!<\/m:e>).)*>6<\/m:t><\/m:r><\/m:e><\/m:rad>/);
    expect(runs("{sqrt{2}/2}", {}, "regular", true)).toMatch(/<m:num><m:rad>/);
  });
});

describe("multi-letter point names", () => {
  it("prints an italic run of 2 to 10 capitals in the maths italic", () => {
    // Up to 10 since 22 Dec 2026 (cuboid ABCDEFGH printed in the prose italic before).
    for (const name of ["AN", "ABCD", "OACB", "ABCDE", "ABCDEFGH"]) expect(parseRuns(`*${name}*`, "regular", true)[0].style).toBe("maths");
    expect(parseRuns("*ABCDEFGHIJK*", "regular", true)[0].style).toBe("italic");
    expect(parseRuns("*an*", "regular", true)[0].style).toBe("italic");
  });
});
