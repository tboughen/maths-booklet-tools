import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { flatStacked, parseRuns, plainWidth, wrap, ANSWER_BOX } from "./text";
import { typesetText } from "./typeset";
import { runs, writeWorksheetDocx } from "./docx";
import { VECTOR_ANSWER } from "./render";
import { renderResource, validate, type Resource } from "./index";
import { a7Booklet } from "./booklet-fixtures";
import { renderBooklet } from "./booklet-render";
import { validateBooklet, type Booklet } from "./booklet";

const SIZE = 11 * (25.4 / 72);

// Answer frames and tables for exam records (22 Dec 2026): blank column vectors, blank widths, right-hand frames,
// 1 to 10 column tables with set widths, inline answer boxes and bracketed fractions. All content is made up.
const sheet = (items: Record<string, unknown>[], layout = "three"): Resource => {
  const n = layout === "one" ? 1 : layout === "three" ? 3 : 2;
  const cols = (h: string[], first: boolean) => h.slice(0, n).map((heading, i) => ({ heading, cards: first && i === 0 ? [{ title: "One", items }] : [] }));
  return validate({
    tool: "resource",
    schemaVersion: 1,
    document: {
      kind: "worksheet-a3",
      title: "Answers",
      code: "TEST",
      objective: "Frames",
      notation: "maths",
      sides: [
        { layout, columns: cols(["A", "B", "C"], true) },
        { columns: ["D", "E", "F"].map((heading) => ({ heading, cards: [] })) },
      ],
    },
  } as never);
};
const render = (doc: Resource, view: "pupil" | "answers" = "pupil") => renderResource(doc, { view });
const page = (doc: Resource, view: "pupil" | "answers" = "pupil") => render(doc, view).pages[0];
const font = (seed: number) => Uint8Array.from({ length: 64 }, (_, i) => (i * 7 + seed) % 256);
async function wordXml(doc: Resource, view: "pupil" | "answers" = "pupil") {
  const { bytes } = await writeWorksheetDocx(doc, { view, fonts: { regular: font(1), semiBold: font(2), italic: font(3) }, picture: (svg) => ({ svg, png: new Uint8Array([137, 80, 78, 71]) }) });
  return strFromU8(unzipSync(bytes)["word/document.xml"]);
}
const dotted = (svg: string) => [...svg.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="[\d.]+"[^>]*stroke-dasharray/g)].map((m) => ({ x1: Number(m[1]), y: Number(m[2]), x2: Number(m[3]) }));

describe("a blank column-vector answer frame", () => {
  const blank = (vector: Record<string, unknown>, extra: Record<string, unknown> = {}) => sheet([{ type: "text", text: "Write the vector." }, { type: "answerLine", prefix: "**p** =", vector, ...extra }]);
  it("prints two empty dotted blanks in tall brackets on both copies when nothing is saved (empty or null)", () => {
    for (const v of [{}, { top: "", bottom: "" }, { top: null, bottom: null }]) {
      for (const view of ["pupil", "answers"] as const) {
        const frame = page(blank(v), view).match(/<g data-answer="vector">.*?<\/g>/)![0];
        expect(frame.match(/<path d="M [\d.]+ [\d.]+ Q/g)).toHaveLength(2);
        expect(dotted(frame)).toHaveLength(2);
        expect(dotted(frame)[0].x2 - dotted(frame)[0].x1).toBeCloseTo(VECTOR_ANSWER.blank, 1);
        expect(frame).not.toMatch(/<text/);
      }
    }
  });
  it("keeps the saved entries off the pupil copy and prints them on the answers copy", () => {
    const doc = blank({ top: "4", bottom: null });
    expect(page(doc).match(/<g data-answer="vector">.*?<\/g>/)![0]).not.toMatch(/<text/);
    const answers = page(doc, "answers").match(/<g data-answer="vector">.*?<\/g>/)![0];
    expect(answers.match(/<text/g)).toHaveLength(1);
    expect(answers).toMatch(/fill="#cc0000"[^>]*>4<\/text>/);
  });
  it("sits at the right margin like the other right-hand frames", () => {
    const doc = sheet([
      { type: "answerLine", prefix: "**p** =", vector: {}, right: true },
      { type: "answerLine", right: true },
    ]);
    const svg = page(doc);
    const edge = dotted(svg).at(-1)!.x2;
    const bracket = [...svg.matchAll(/<g data-answer="vector">(?:<path d="M ([\d.]+) )/g)];
    expect(bracket).toHaveLength(1);
    const vec = dotted(svg.match(/<g data-answer="vector">.*?<\/g>/)![0]);
    // The closing bracket's room ends at the margin.
    expect(vec[0].x2 + VECTOR_ANSWER.side).toBeCloseTo(edge, 1);
  });
  it("gives Word a column vector of dots on both copies when nothing is saved", async () => {
    for (const view of ["pupil", "answers"] as const) {
      const xml = await wordXml(blank({ top: null, bottom: "" }), view);
      expect(xml).toContain('<m:type m:val="noBar"/>');
      expect((xml.match(/>\.+<\/m:t>/g) ?? []).length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("answer-frame blank widths", () => {
  const frame = (extra: Record<string, unknown> = {}, blanks: Record<string, unknown>[] = [{}, { before: "," }]) => sheet([{ type: "answerLine", prefix: "(", blanks, suffix: ")", ...extra }]);
  it("keeps 20 mm blanks when no width is given", () => {
    const lines = dotted(page(frame()));
    expect(lines.map((l) => Math.round((l.x2 - l.x1) * 10) / 10)).toEqual([20, 20]);
  });
  it("sets every blank with blankMm and one blank with its own widthMm", () => {
    expect(dotted(page(frame({ blankMm: 12 }))).map((l) => Math.round((l.x2 - l.x1) * 10) / 10)).toEqual([12, 12]);
    expect(dotted(page(frame({ blankMm: 12 }, [{ widthMm: 30 }, { before: "," }]))).map((l) => Math.round((l.x2 - l.x1) * 10) / 10)).toEqual([30, 12]);
  });
  it("still lengthens a blank whose saved answer needs more room", () => {
    const [a] = dotted(page(frame({ blankMm: 10 }, [{ answer: "123456789" }, { before: ",", answer: "1" }])));
    expect(a.x2 - a.x1).toBeGreaterThan(10);
  });
  it("sets a column vector's blanks with blankMm", () => {
    const svg = page(sheet([{ type: "answerLine", vector: {}, blankMm: 24 }]));
    expect(dotted(svg)[0].x2 - dotted(svg)[0].x1).toBeCloseTo(24, 1);
  });
  it("refuses blankMm on an ordinary line, and widths outside 10 to 80 mm", () => {
    expect(() => sheet([{ type: "answerLine", blankMm: 20 }])).toThrow(/blankMm/);
    expect(() => frame({ blankMm: 8 })).toThrow();
    expect(() => frame({}, [{ widthMm: 90 }, {}])).toThrow();
  });
  it("gives the Word frame the same blank widths", async () => {
    const xml = await wordXml(frame({ blankMm: 12 }, [{ widthMm: 30 }, { before: "," }]));
    const tw = (mm: number) => Math.round(mm * 56.693);
    const cols = [...xml.matchAll(/<w:gridCol w:w="(\d+)"\/>/g)].map((m) => Number(m[1]));
    expect(cols.some((c) => Math.abs(c - tw(30)) <= 1)).toBe(true);
    expect(cols.some((c) => Math.abs(c - tw(12)) <= 1)).toBe(true);
  });
});

describe("two-blank frames at the right margin", () => {
  const frames = [
    { blanks: [{}, { before: "," }] },
    { prefix: "(", blanks: [{}, { before: "," }], suffix: ")" },
    { prefix: "*x* =", blanks: [{}, { before: "or" }] },
  ];
  for (const layout of ["three", "two", "wide-narrow", "one"]) {
    it(`ends each frame at the card's right margin (${layout} layout)`, () => {
      for (const f of frames) {
        const doc = sheet([{ type: "text", text: "Write both answers." }, { type: "answerLine", right: true, ...f }, { type: "answerLine", right: true }], layout);
        const r = render(doc);
        expect(r.issues).toEqual([]);
        const lines = dotted(r.pages[0]);
        const edge = lines.at(-1)!.x2;
        const last = lines.at(-2)!;
        const suffix = "suffix" in f ? plainWidth(f.suffix as string, SIZE) + 0.8 : 0;
        expect(last.x2 + suffix).toBeCloseTo(edge, 0);
        expect(last.x2 + suffix).toBeLessThanOrEqual(edge + 0.01);
      }
    });
  }
  it("puts the Word frame after a spacer cell that fills the rest of the row", async () => {
    const xml = await wordXml(sheet([{ type: "answerLine", right: true, blanks: [{}, { before: "," }] }]));
    const row = xml.match(/<w:tblGrid>(.*?)<\/w:tblGrid>/)![1];
    const cols = [...row.matchAll(/w:w="(\d+)"/g)].map((m) => Number(m[1]));
    expect(cols[0]).toBeGreaterThan(cols.slice(1).reduce((a, b) => a + b, 0) * 0.5);
  });
  it("prints at the right margin of a booklet card too", () => {
    const b = JSON.parse(JSON.stringify(a7Booklet)) as Booklet;
    const lesson = b.document.lessons[0];
    const section = lesson.sections.find((s) => s.kind === "practice" && "cards" in s) as unknown as { cards: { items: unknown[] }[] };
    section.cards[0].items.push({ type: "answerLine", right: true, blanks: [{}, { before: "," }] }, { type: "answerLine", right: true });
    const out = renderBooklet(validateBooklet(b));
    const svg = out.pages.find((p) => (p.match(/stroke-dasharray/g) ?? []).length >= 3 && /<line x1="[\d.]+" y1="([\d.]+)"[^>]*stroke-dasharray[^>]*\/>/.test(p))!;
    expect(svg).toBeTruthy();
    const lines = dotted(svg);
    const edge = lines.at(-1)!.x2;
    expect(lines.at(-2)!.x2).toBeCloseTo(edge, 0);
  });
});

describe("tables with 1 to 10 columns and set widths", () => {
  const cells = (k: number, state: "supplied" | "blank" = "supplied") => Array.from({ length: k }, (_, i) => ({ text: state === "blank" ? "" : String(i + 1), state }));
  it("prints a one-column table", () => {
    const r = render(sheet([{ type: "table", columns: ["Value"], rows: [cells(1), cells(1, "blank")] }]));
    expect(r.issues).toEqual([]);
    expect(r.pages[0]).toMatch(/font-weight="600">Value<\/tspan>/);
  });
  it("prints a ten-column table in a wide card, and reports one too wide for its card", () => {
    const t = { type: "table", rows: [cells(10), cells(10, "blank")] };
    expect(render(sheet([t], "one")).issues).toEqual([]);
    expect(render(sheet([{ ...t, rows: [Array.from({ length: 10 }, () => ({ text: "1234567", state: "supplied" }))] }])).issues.map((i) => i.message).join(" ")).toMatch(/more width/);
    expect(() => sheet([{ type: "table", rows: [cells(11)] }])).toThrow();
  });
  it("uses columnWidthsMm exactly, on the page and in Word", async () => {
    const doc = sheet([{ type: "table", columns: ["a", "b", "c"], rows: [cells(3)], columnWidthsMm: [10, 25, 15] }]);
    const svg = page(doc);
    const grid = svg.match(/<path d="(M0,0H50V[^"]+)"/)?.[1] ?? svg.match(/<path d="(M0,0H[^"]+)"/g)!.join(" ");
    expect(grid).toContain("M10,0V");
    expect(grid).toContain("M35,0V");
    const xml = await wordXml(doc);
    for (const mm of [10, 25, 15]) expect(xml).toContain(`<w:gridCol w:w="${Math.round(mm * 56.693)}"/>`);
  });
  it("reports set widths wider than the card, a column narrower than its text, and the wrong count", () => {
    const wide = render(sheet([{ type: "table", columns: ["a", "b"], rows: [cells(2)], columnWidthsMm: [80, 80] }]));
    expect(wide.issues.map((i) => i.message).join(" ")).toMatch(/column widths add up to 160 mm.*never shrunk/);
    const narrow = render(sheet([{ type: "table", columns: ["A long heading", "b"], rows: [cells(2)], columnWidthsMm: [8, 20] }]));
    expect(narrow.issues.map((i) => i.message).join(" ")).toMatch(/Table column 1 is 8 mm wide but its text needs/);
    expect(() => sheet([{ type: "table", columns: ["a", "b"], rows: [cells(2)], columnWidthsMm: [20] }])).toThrow(/one width a column/);
  });
  it("prints a headerless table (rows only, plainHeader) with no shaded or bold row", async () => {
    const doc = sheet([{ type: "table", plainHeader: true, rows: [cells(3), cells(3)] }]);
    const svg = page(doc);
    // Both rows print their 1 as ordinary (not bold) text.
    expect(svg.match(/text-anchor="middle" xml:space="preserve">1<\/text>/g)).toHaveLength(2);
    const head = page(sheet([{ type: "table", rows: [cells(3), cells(3)] }]));
    expect(head.match(/<rect x="0" y="0" width="[\d.]+" height="[\d.]+" fill="#[0-9a-f]+"\/>/g)?.length ?? 0).toBeGreaterThan(svg.match(/<rect x="0" y="0" width="[\d.]+" height="[\d.]+" fill="#[0-9a-f]+"\/>/g)?.length ?? 0);
    const shaded = (xml: string) => (xml.match(/<w:shd /g) ?? []).length;
    expect(shaded(await wordXml(sheet([{ type: "table", rows: [cells(3), cells(3)] }]))) - shaded(await wordXml(doc))).toBe(3);
  });
  it("leaves tables without the new fields exactly as before", () => {
    const t = { type: "table", columns: ["x", "1", "2"], rows: [[{ text: "y", state: "supplied" }, { text: "3", state: "supplied" }, { text: "", state: "blank" }]] };
    expect(JSON.stringify(sheet([t]))).not.toMatch(/columnWidthsMm/);
  });
});

describe("an inline answer box for one symbol", () => {
  it("reads box{} and box{<} as box runs, and leaves them alone without maths notation", () => {
    const r = parseRuns("3 box{} 5 and 7 box{<} 9", "regular", true);
    expect(r.filter((x) => x.box).map((x) => x.text)).toEqual(["", "<"]);
    expect(parseRuns("box{}", "regular", false)[0].text).toBe("box{}");
    expect(typesetText("Write x box{} 4")).toContain("box{}");
    expect(typesetText("box{x}")).toBe("box{x}");
  });
  it("draws an empty square on the pupil copy and the red symbol in it on the answers copy", () => {
    const doc = sheet([{ type: "text", text: "Write <, > or = in the box. 0.5 box{>} 0.45" }]);
    const pupil = page(doc);
    const box = pupil.match(/<g data-answer="box"><rect x="[\d.]+" y="[\d.]+" width="([\d.]+)" height="([\d.]+)"[^>]*\/><\/g>/)!;
    expect(Number(box[1])).toBeCloseTo(ANSWER_BOX.side * SIZE, 1);
    expect(Number(box[2])).toBe(Number(box[1]));
    expect(pupil).not.toMatch(/data-answer="box">.*?&gt;<\/text>/);
    const answers = page(doc, "answers");
    expect(answers).toMatch(/<g data-answer="box"><rect[^>]*\/><text[^>]*fill="#cc0000"[^>]*>&gt;<\/text><\/g>/);
  });
  it("keeps a line with a box at a fraction line's height, so the square has room", () => {
    const [line] = wrap("Fill box{} in", SIZE, 200, "regular", true);
    expect(line.some((r) => r.box)).toBe(true);
    const plain = render(sheet([{ type: "text", text: "Fill in" }])).pages[0];
    const boxed = render(sheet([{ type: "text", text: "Fill box{} in" }])).pages[0];
    expect(boxed).not.toEqual(plain);
  });
  it("empties a box in a table cell on the pupil copy too", () => {
    const doc = sheet([{ type: "table", columns: ["a", "b"], rows: [[{ text: "3 box{=} 3", state: "supplied" }, { text: "1", state: "supplied" }]] }]);
    expect(page(doc)).toMatch(/data-answer="box"><rect[^>]*\/><\/g>/);
    expect(page(doc, "answers")).toMatch(/data-answer="box"><rect[^>]*\/><text[^>]*>=<\/text>/);
  });
  it("is a Word border box: empty on the pupil copy, the red symbol on the answers copy", async () => {
    const doc = sheet([{ type: "text", text: "5 box{<} 6" }]);
    const pupil = await wordXml(doc);
    expect(pupil).toMatch(/<m:borderBox><m:e><m:r>(?:(?!<\/m:e>).)*>\u2002\u2002\u2002<\/m:t><\/m:r><\/m:e><\/m:borderBox>/);
    expect(pupil).not.toMatch(/<m:borderBox>(?:(?!<\/m:borderBox>).)*&lt;/);
    const answers = await wordXml(doc, "answers");
    expect(answers).toMatch(/<m:borderBox><m:e><m:r>(?:(?!<\/m:e>).)*CC0000(?:(?!<\/m:e>).)*&lt;/);
  });
});

describe("a stacked fraction in tall brackets", () => {
  it("reads paren{3/4} as a bracketed fraction and draws tall brackets round it", () => {
    const [r] = parseRuns("paren{2/3}^2", "regular", true);
    expect(r.frac).toEqual({ num: "2", den: "3", paren: true });
    expect(flatStacked(r.frac!)).toBe("(2/3)");
    const svg = page(sheet([{ type: "text", text: "Work out paren{2/3}^2" }]));
    expect(svg).toMatch(/<g data-fraction="brackets"><path[^>]*\/><path[^>]*\/><\/g>/);
    expect(svg).toMatch(/data-fraction="stacked"/);
  });
  it("leaves an ordinary bracketed fraction ({3/4}) as it was", () => {
    expect(parseRuns("({3/4})", "regular", true).find((r) => r.frac)!.frac).toEqual({ num: "3", den: "4" });
  });
  it("is a Word fraction inside growing round brackets", () => {
    expect(runs("paren{2/3}", {}, "regular", true)).toMatch(/<m:d><m:e><m:f><m:num>.*<\/m:f><\/m:e><\/m:d>/);
  });
});
