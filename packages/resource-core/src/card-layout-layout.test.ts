import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { writeWorksheetDocx } from "./docx";
import { BESIDE_GAP, SUBPART_INDENT, card as drawCard, countSpaces } from "./render";
import { plainWidth } from "./text";
import { renderResource, validate, type Resource } from "./index";
import { SIZE, styles } from "./style";
import type { Card, Item } from "./schema";

// Card layout items for exam records (22 Dec 2026): plain boxes, rows of three or four, part marks, roman sub-parts and
// tall working spaces. Made-up content only.
const sheet = (items: Record<string, unknown>[], layout: "three" | "one" = "three"): Resource =>
  validate({
    tool: "resource",
    schemaVersion: 1,
    document: {
      kind: "worksheet-a3",
      title: "Card layout",
      code: "TEST",
      objective: "Layout",
      notation: "maths",
      sides: [
        layout === "one"
          ? { layout: "one", columns: [{ heading: "A", cards: [{ title: "One", items }] }] }
          : { columns: [{ heading: "A", cards: [{ title: "One", items }] }, { heading: "B", cards: [] }, { heading: "C", cards: [] }] },
        { columns: [{ heading: "D", cards: [] }, { heading: "E", cards: [] }, { heading: "F", cards: [] }] },
      ],
    },
  } as never);
const page = (doc: Resource, view: "pupil" | "answers" = "pupil") => renderResource(doc, { view }).pages[0];
const issues = (doc: Resource) => renderResource(doc).issues.map((i) => i.message);
const font = (seed: number) => Uint8Array.from({ length: 64 }, (_, i) => (i * 7 + seed) % 256);
async function wordXml(doc: Resource, view: "pupil" | "answers" = "pupil") {
  const { bytes } = await writeWorksheetDocx(doc, { view, fonts: { regular: font(1), semiBold: font(2), italic: font(3) }, picture: (svg) => ({ svg, png: new Uint8Array([137, 80, 78, 71]) }) });
  return strFromU8(unzipSync(bytes)["word/document.xml"]);
}
const ctx = () => ({ st: styles.mathsdock, view: "pupil" as const, diagrams: 0, issues: [] as { message: string }[], where: {}, maths: true });
const height = (items: Item[], w = 120) => drawCard({ title: "T", items } as Card, 1, w, ctx(), 0, 0).h;

describe("a plain bordered box", () => {
  const box = (extra: Record<string, unknown> = {}) => sheet([{ type: "box", text: "red br{} blue br{} green", ...extra }]);
  it("prints an unshaded thin black border, centred on the card, with each line of text", () => {
    const svg = page(box({ widthMm: 40, align: "centre" }));
    const g = svg.match(/<g data-box="true" transform="translate\(([\d.]+),0\)"><rect [^>]* width="([\d.]+)"[^>]*fill="none" stroke="#[0-9a-f]+" stroke-width="0.35"\/>/)!;
    expect(g).toBeTruthy();
    expect(Number(g[2])).toBeCloseTo(40 - 0.35, 2);
    // Centred: the box starts half the spare width in.
    const full = Number(page(box()).match(/<g data-box="true" transform="translate\(([\d.]+),0\)"><rect [^>]* width="([\d.]+)"/)![2]) + 0.35;
    expect(Number(g[1])).toBeCloseTo((full - 40) / 2, 1);
    for (const word of ["red", "blue", "green"]) expect(svg).toMatch(new RegExp(`text-anchor="middle"[^>]*>${word}</text>`));
    expect(svg.match(/<g data-box="true"[^>]*><rect[^>]*>/)![0]).toContain('fill="none"');
  });
  it("keeps text left-aligned unless align is centre, and is taller for each line", () => {
    expect(page(box())).not.toMatch(/text-anchor="middle"[^>]*>red</);
    const one = height([{ type: "box", text: "red" } as Item]);
    const three = height([{ type: "box", text: "red br{} blue br{} green" } as Item]);
    expect(three - one).toBeCloseTo(2 * SIZE.body * SIZE.lineHeight, 1);
  });
  it("reports a box wider than its card instead of shrinking it", () => {
    expect(issues(box({ widthMm: 300 })).some((m) => /A box is 300 mm wide/.test(m))).toBe(true);
    expect(issues(box({ widthMm: 40 }))).toEqual([]);
  });
  it("gives Word a one-cell table with four thin black borders and no shading", async () => {
    const xml = await wordXml(box({ widthMm: 40, align: "centre" }));
    const tbl = xml.match(/<w:tbl>(?:(?!<w:tbl>).)*?>red<\/w:t>.*?<\/w:tbl>/)![0];
    expect(tbl.match(/w:val="single" w:sz="\d+" w:space="0" w:color="[0-9A-F]+"/g)).toHaveLength(4);
    expect(tbl).not.toContain("<w:shd");
    expect(tbl).toContain('<w:jc w:val="center"/>');
    expect(tbl).toContain('<w:gridCol w:w="2268"/>');
  });
});

describe("three or four items in one row", () => {
  const t = (s: string, beside = true) => ({ type: "text", text: s, ...(beside ? { beside } : {}) });
  it("accepts up to four items and refuses a fifth", () => {
    expect(() => sheet([t("A", false), t("B"), t("C")])).not.toThrow();
    expect(() => sheet([t("A", false), t("B"), t("C"), t("D")])).not.toThrow();
    expect(() => sheet([t("A", false), t("B"), t("C"), t("D"), t("E")])).toThrow(/Only 4 items share a row/);
  });
  it("shares the row equally between flowing items, with the beside gap between them", () => {
    const svg = page(sheet([t("Alpha", false), t("Beta"), t("Gamma")]));
    const x = (w: string) => Number(svg.match(new RegExp(`<g transform="translate\\(([\\d.]+),0\\)"><text[^>]*>${w}</text>`))![1]);
    const step = x("Beta") - x("Alpha");
    expect(x("Gamma") - x("Beta")).toBeCloseTo(step, 2);
    expect(step).toBeGreaterThan(BESIDE_GAP + 20);
    expect(issues(sheet([t("Alpha", false), t("Beta"), t("Gamma")]))).toEqual([]);
  });
  it("is one row high, and an answer line beside a space sits at the row's foot", () => {
    const stacked = height([{ type: "text", text: "A" }, { type: "text", text: "B" }, { type: "text", text: "C" }] as Item[]);
    const row = height([{ type: "text", text: "A" }, { type: "text", text: "B", beside: true }, { type: "text", text: "C", beside: true }] as Item[]);
    expect(row).toBeLessThan(stacked - 5);
    const withSpace = height([{ type: "space", kind: "working", heightMm: 30 }, { type: "text", text: "B", beside: true }, { type: "answerLine", prefix: "x =", beside: true }] as Item[]);
    expect(withSpace).toBeCloseTo(height([{ type: "space", kind: "working", heightMm: 30 }] as Item[]), 1);
  });
  it("takes one share of spare height for the whole row", () => {
    expect(countSpaces([{ type: "space", kind: "working", heightMm: 10 }, { type: "space", kind: "working", heightMm: 10, beside: true }, { type: "text", text: "x", beside: true }] as Item[])).toBe(1);
  });
  it("lays the row out in Word as one borderless table with a gap column between items", async () => {
    const xml = await wordXml(sheet([t("Alpha", false), t("Beta"), t("Gamma"), t("Delta")]));
    const tbl = xml.match(/<w:tbl>(?:(?!<w:tbl>).)*?>Alpha<\/w:t>.*?<\/w:tbl>/)![0];
    expect(tbl.match(/<w:gridCol /g)).toHaveLength(7);
    for (const w of ["Beta", "Gamma", "Delta"]) expect(tbl).toContain(`>${w}</w:t>`);
  });
  it("keeps a row of two exactly as before", () => {
    const doc = sheet([t("Alpha", false), t("Beta")]);
    const svg = page(doc);
    expect(svg).toContain(">Beta</text>");
    expect(issues(doc)).toEqual([]);
  });
});

describe("printed part marks", () => {
  const parts = (marks?: number) => sheet([{ type: "part", text: "Work it out.", items: [{ type: "space", kind: "working", heightMm: 20 }, { type: "answerLine", prefix: "x =", right: true }], ...(marks ? { marks } : {}) }]);
  it("prints (n) in bold, right-aligned at the card's edge on a line after the part", () => {
    const svg = page(parts(3));
    const m = svg.match(/<g data-marks="3"><text x="([\d.]+)" y="([\d.]+)"[^>]*text-anchor="end"[^>]*><tspan font-weight="600">\(3\)<\/tspan><\/text><\/g>/);
    expect(m).toBeTruthy();
    // At the card's inner right edge, where a right-hand answer line ends.
    const f = drawCard({ title: "T", items: [{ type: "part", text: "Work it out.", items: [{ type: "answerLine", prefix: "x =", right: true }], marks: 3 }] } as Card, 1, 120, ctx(), 0, 0);
    const x = Number(f.svg.match(/<g data-marks="3"><text x="([\d.]+)"/)![1]);
    expect(x).toBeCloseTo(120 - 2 * SIZE.cardPad, 1);
    const dotsEnd = Math.max(...[...f.svg.matchAll(/<line x1="[\d.]+" y1="[\d.]+" x2="([\d.]+)"/g)].map((d) => Number(d[1])));
    // The part's items sit SIZE.partIndent in: the dots end at (not past) the mark's right edge.
    expect(dotsEnd + SIZE.partIndent).toBeLessThanOrEqual(x + 0.01);
    expect(dotsEnd + SIZE.partIndent).toBeGreaterThan(x - 2);
  });
  it("adds one body line of height, and nothing without marks", () => {
    const items = (marks?: number) => [{ type: "part", text: "Find it.", items: [{ type: "answerLine", prefix: "y =" }], ...(marks ? { marks } : {}) }] as Item[];
    expect(height(items(2)) - height(items())).toBeCloseTo(SIZE.body * SIZE.lineHeight, 2);
    expect(page(parts())).not.toContain("data-marks");
  });
  it("prints the marks after a short answer on the part's last line too", () => {
    const svg = page(sheet([{ type: "part", text: "Write it.", items: [{ type: "answerLine" }], marks: 1 }]));
    expect(svg).toContain('data-marks="1"');
  });
  it("gives Word a right-aligned bold (n) paragraph", async () => {
    const xml = await wordXml(parts(4));
    expect(xml).toMatch(/<w:jc w:val="right"\/><\/w:pPr><w:r><w:rPr><w:rFonts w:ascii="Inter SemiBold"(?:(?!<\/w:rPr>).)*<\/w:rPr><w:t xml:space="preserve">\(4\)<\/w:t>/);
  });
  it("refuses marks that are not a whole number from 1 to 30", () => {
    expect(() => parts(0)).not.toThrow(); // 0 is left out by the helper
    expect(() => sheet([{ type: "part", text: "x", items: [], marks: 1.5 }])).toThrow();
    expect(() => sheet([{ type: "part", text: "x", items: [], marks: 31 }])).toThrow();
  });
});

describe("roman sub-parts", () => {
  const nested = sheet([
    {
      type: "part",
      text: "Look at the table.",
      items: [
        { type: "part", text: "Find the first value.", items: [{ type: "answerLine", prefix: "p =", right: true }], marks: 1 },
        { type: "part", text: "Find the second value.", items: [{ type: "answerLine", prefix: "q =", right: true }], marks: 2 },
      ],
    },
    { type: "part", text: "Explain.", items: [{ type: "answerLine" }] },
  ]);
  it("labels a part inside a part (i), (ii) at the part's text indent, with its text indented again", () => {
    const svg = page(nested);
    const labelX = (l: string) => [...svg.matchAll(new RegExp(`<text x="([\\d.]+)"[^>]*>${l.replace(/[()]/g, "\\$&")}</text>`, "g"))].map((m) => Number(m[1]));
    expect(labelX("a)")).toHaveLength(1);
    expect(labelX("b)")).toHaveLength(1);
    expect(labelX("(i)")).toHaveLength(1);
    expect(labelX("(ii)")).toHaveLength(1);
    const textX = (w: string) => Number(svg.match(new RegExp(`<text x="([\\d.]+)"[^>]*>${w}`))![1]);
    expect(textX("Find the first")).toBeCloseTo(SUBPART_INDENT, 1);
    expect(svg).toContain('data-marks="1"');
    expect(svg).toContain('data-marks="2"');
  });
  it("leaves room for the widest label", () => {
    expect(plainWidth("(viii)", SIZE.body)).toBeLessThan(SUBPART_INDENT - 1);
  });
  it("refuses a part three deep", () => {
    expect(() => sheet([{ type: "part", text: "a", items: [{ type: "part", text: "i", items: [{ type: "part", text: "x", items: [] }] }] }])).toThrow();
  });
  it("gives Word the (i), (ii) labels with a hanging indent", async () => {
    const xml = await wordXml(nested);
    expect(xml).toContain(">(i)</w:t>");
    expect(xml).toContain(">(ii)</w:t>");
    expect(xml).toContain(">a)</w:t>");
    expect(xml).toContain(">b)</w:t>");
    expect(xml).toMatch(/w:hanging="567"\/>(?:(?!<\/w:p>).)*>\(i\)<\/w:t>/);
  });
});

describe("tall working spaces", () => {
  it("accepts a working space up to 263 mm and refuses a taller one", () => {
    expect(() => sheet([{ type: "space", kind: "working", heightMm: 263 }], "one")).not.toThrow();
    expect(() => sheet([{ type: "space", kind: "working", heightMm: 264 }], "one")).toThrow();
  });
  it("still reports a column it overflows", () => {
    expect(issues(sheet([{ type: "space", kind: "working", heightMm: 263 }, { type: "space", kind: "working", heightMm: 40 }], "one")).some((m) => /needs [\d.]+ mm more height/.test(m))).toBe(true);
  });
});
