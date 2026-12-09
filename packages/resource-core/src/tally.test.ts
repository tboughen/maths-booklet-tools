// @vitest-environment node
// Tally cells (Year 7 SP1.07 frequency tables, Dec 2026): a table cell's count prints as Edexcel
// five-bar gates, supplied on both copies, blank for the pupil, hidden on the answers copy only.
import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { writeWorksheetDocx } from "./docx";
import { renderResource, styles, validate, type Resource } from "./index";
import { resourceAnswerSlots } from "./answer-slots";
import { validateBooklet, type Booklet } from "./booklet";
import { renderBooklet } from "./booklet-render";
import { cellSchema } from "./schema";
import { SIZE } from "./style";
import { TALLY_MAX, TALLY_ROOM, tallyColumnRoom, tallyCount, tallyGroups, tallyHeight, tallySvg, tallyWidth } from "./tally";

const c = (text: string, state = "supplied", tally = true) => ({ text, state, ...(tally ? { tally: true } : {}) });
const frequency = {
  type: "table",
  columns: ["Colour", "Tally", "Frequency"],
  rows: [
    [c("Red", "supplied", false), c("7"), c("7", "supplied", false)],
    [c("Blue", "supplied", false), c("12", "blank"), c("12", "hidden", false)],
    [c("Green", "supplied", false), c("23", "hidden"), c("", "blank", false)],
  ],
};
const sheet = (items: unknown[]): Resource =>
  validate({
    tool: "resource",
    schemaVersion: 1,
    document: {
      kind: "worksheet-a3",
      title: "Frequency tables",
      code: "SP1.07",
      objective: "Frequency tables",
      notation: "maths",
      sides: [
        { columns: [{ heading: "A", cards: [{ title: "Tally", items }] }, { heading: "B", cards: [] }, { heading: "C", cards: [] }] },
        { columns: [{ heading: "D", cards: [] }, { heading: "E", cards: [] }, { heading: "F", cards: [] }] },
      ],
    },
  } as never);
const booklet = (items: unknown[]): Booklet =>
  validateBooklet({
    tool: "resource",
    schemaVersion: 1,
    document: {
      kind: "booklet-a4",
      title: "Statistics",
      code: "SP1",
      lessons: [{ title: "Frequency tables", code: "SP1.07", keyIdea: "", sections: [{ kind: "practice", cards: [{ title: "Tally", items }] }] }],
    },
  });
/** The tallies drawn on a page: [count, colour]. */
const tallies = (svg: string) => [...svg.matchAll(/<path d="[^"]*" fill="none" stroke="(#[0-9a-f]+)"[^>]*aria-label="Tally (\d+)"/gi)].map((m) => [Number(m[2]), m[1].toLowerCase()]);
const ink = styles.mathsdock.ink.toLowerCase(),
  answer = styles.mathsdock.answer.toLowerCase();
const fonts = { regular: new Uint8Array(8), semiBold: new Uint8Array(8), italic: new Uint8Array(8) };

describe("tally cell schema", () => {
  it("takes a whole-number count from 0 to 40, and an empty count only when blank", () => {
    for (const text of ["0", "7", "40", " 12 "]) expect(cellSchema.safeParse({ text, state: "supplied", tally: true }).success, text).toBe(true);
    expect(cellSchema.safeParse({ text: "", state: "blank", tally: true }).success).toBe(true);
    for (const [text, state] of [["41", "supplied"], ["-1", "supplied"], ["3.5", "hidden"], ["seven", "supplied"], ["", "hidden"], ["", "supplied"], ["x", "blank"]]) {
      const r = cellSchema.safeParse({ text, state, tally: true });
      expect(r.success, `${text} ${state}`).toBe(false);
      expect(r.error!.issues[0].message).toMatch(/tally cell holds its count as a whole number from 0 to 40/i);
      // An empty count on a given or hidden tally asks for the count first (switching a blank tally to hidden).
      if (!text) expect(r.error!.issues[0].message).toMatch(/^Type the tally count first/);
      expect(r.error!.issues[0].path).toEqual(["text"]);
    }
    // Only true is a tally; ordinary cells keep any text.
    expect(cellSchema.safeParse({ text: "7", state: "supplied", tally: false }).success).toBe(false);
    expect(cellSchema.safeParse({ text: "seven", state: "supplied" }).success).toBe(true);
    expect(() => sheet([{ ...frequency, rows: [[c("Red", "supplied", false), c("many"), c("1", "supplied", false)]] }])).toThrow(/rows\.0\.1\.text: A tally cell holds its count/);
    expect(tallyCount("41")).toBeNull();
    expect(TALLY_MAX).toBe(40);
  });
});

describe("tally strokes", () => {
  it("groups the count into gates of five and the strokes left over", () => {
    const cases: [number, number, number][] = [
      [0, 0, 0],
      [4, 0, 4],
      [5, 1, 0],
      [7, 1, 2],
      [12, 2, 2],
      [23, 4, 3],
    ];
    for (const [count, gates, strokes] of cases) {
      expect(tallyGroups(count), String(count)).toEqual({ gates, strokes });
      const d = tallySvg(count, SIZE.body, "#000").match(/d="([^"]*)"/)?.[1] ?? "";
      // Every gate is four uprights and one crossing stroke; the leftover strokes are uprights.
      expect((d.match(/V/g) ?? []).length, `${count} uprights`).toBe(gates * 4 + strokes);
      expect((d.match(/L/g) ?? []).length, `${count} crossings`).toBe(gates);
    }
    expect(tallySvg(0, SIZE.body, "#000")).toBe("");
  });
  it("rises from bottom left to top right across each gate, with a gap between gates", () => {
    const d = tallySvg(10, SIZE.body, "#000").match(/d="([^"]*)"/)![1];
    const ups = [...d.matchAll(/M([\d.]+),[\d.]+V/g)].map((m) => Number(m[1]));
    const [, x1, y1, x2, y2] = d.match(/M([\d.]+),([\d.]+)L([\d.]+),([\d.]+)/)!.map(Number);
    expect(x1).toBeLessThan(ups[0]);
    expect(x2).toBeGreaterThan(ups[3]);
    expect(y1).toBeGreaterThan(y2);
    const pitch = ups[1] - ups[0];
    expect(ups[4] - ups[3]).toBeGreaterThan(1.5 * pitch);
  });
  it("is sized from the text size and grows with the count", () => {
    expect(tallyHeight(SIZE.body)).toBeCloseTo(SIZE.body * 0.95, 5);
    expect(tallyWidth(0, SIZE.body)).toBe(0);
    expect(tallyWidth(5, SIZE.body)).toBeGreaterThan(tallyWidth(4, SIZE.body));
    expect(tallyWidth(40, SIZE.body * 2)).toBeCloseTo(2 * tallyWidth(40, SIZE.body), 5);
    // Eight gates still fit a table column comfortably (about 40 mm at 11 pt).
    expect(tallyWidth(40, SIZE.body)).toBeLessThan(45);
  });
});

describe("tally cells on the page", () => {
  it("prints supplied tallies on both copies and hidden ones on the answers copy only, in the answer colour", () => {
    const doc = sheet([frequency]);
    const pupil = renderResource(doc, { view: "pupil" }),
      answers = renderResource(doc, { view: "answers" });
    expect(pupil.issues).toEqual([]);
    expect(answers.issues).toEqual([]);
    expect(tallies(pupil.pages[0])).toEqual([[7, ink]]);
    expect(tallies(answers.pages[0])).toEqual([
      [7, ink],
      [23, answer],
    ]);
    // A blank tally stays blank on both copies: never revealed.
    for (const page of [pupil.pages[0], answers.pages[0]]) expect(tallies(page).some(([n]) => n === 12)).toBe(false);
    // The count is never printed as text in a tally cell.
    expect(answers.pages[0]).not.toMatch(/>23</);
    // The hidden ordinary cell still prints its 12 only on the answers copy.
    expect(pupil.pages[0]).not.toMatch(/>12</);
    expect(answers.pages[0]).toMatch(/>12</);
  });
  it("reports a tally its column is too narrow for, never shrinking it", () => {
    const wide = { type: "table", columns: ["A long column heading here", "B long column heading here", "C long column heading here", "Tally"], rows: [[c("x", "supplied", false), c("y", "supplied", false), c("z", "supplied", false), c("40")]] };
    const r = renderResource(sheet([wide]), { view: "pupil" });
    expect(r.issues.map((i) => i.message).join("\n")).toMatch(/A tally of 40 needs [\d.]+ mm, but its table column is [\d.]+ mm wide\..*never shrunk/);
    const d = r.pages[0].match(/<path d="([^"]*)"[^>]*aria-label="Tally 40"/)![1];
    const xs = [...d.matchAll(/M([\d.]+),/g)].map((m) => Number(m[1]));
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(tallyWidth(40, SIZE.body) - 1);
  });
  it("counts blank and hidden tally cells as answer slots, the hidden count as the answer", () => {
    const slots = resourceAnswerSlots(sheet([frequency]));
    const tallySlots = slots.filter((s) => /\.rows\.\d\.1$/.test(s.path));
    expect(tallySlots.map((s) => [s.state, s.text])).toEqual([
      ["supplied", "7"],
      ["blank", ""],
      ["hidden", "23"],
    ]);
  });
  it("prints in a booklet the same way", () => {
    const b = booklet([frequency]);
    const pupil = renderBooklet(b, { view: "pupil" }),
      answers = renderBooklet(b, { view: "answers" });
    expect(pupil.issues).toEqual([]);
    expect(tallies(pupil.pages.join(""))).toEqual([[7, ink]]);
    expect(tallies(answers.pages.join(""))).toEqual([
      [7, ink],
      [23, answer],
    ]);
  });
});

/** The column widths (mm) of the first table drawn on a page, from its vertical rules. */
const columnWidths = (svg: string) => {
  const d = [...svg.matchAll(/<path d="(M0,0H[\d.]+V[\d.]+H0Z[^"]*)"/g)][0][1];
  const total = Number(d.match(/^M0,0H([\d.]+)/)![1]);
  const xs = [0, ...[...d.matchAll(/M([\d.]+),0V/g)].map((m) => Number(m[1])), total];
  return xs.slice(1).map((x, i) => x - xs[i]);
};
const room = (count: number) => tallyWidth(count, SIZE.body) + 5;

describe("room for pupils to draw tallies", () => {
  it("keeps the widest count's room in a column, and TALLY_ROOM strokes when no cell has a count", () => {
    expect(tallyColumnRoom([undefined, { text: "Tally" }], SIZE.body)).toBe(0);
    expect(tallyColumnRoom([{ text: "", tally: true }], SIZE.body)).toBeCloseTo(tallyWidth(TALLY_ROOM, SIZE.body), 5);
    expect(tallyColumnRoom([{ text: "", tally: true }, { text: "3", tally: true }, { text: "18", tally: true }], SIZE.body)).toBeCloseTo(tallyWidth(18, SIZE.body), 5);
    expect(TALLY_ROOM).toBe(25);
  });
  it("gives an all-blank tally column room for 25 strokes, on the page and in Word", async () => {
    const blankOnly = { type: "table", columns: ["Colour", "Tally", "Frequency"], rows: [[c("Red", "supplied", false), c("", "blank"), c("5", "supplied", false)], [c("Blue", "supplied", false), c("", "blank"), c("8", "supplied", false)]] };
    for (const view of ["pupil", "answers"] as const) {
      const r = renderResource(sheet([blankOnly]), { view });
      expect(r.issues).toEqual([]);
      expect(columnWidths(r.pages[0])[1]).toBeCloseTo(room(TALLY_ROOM), 1);
    }
    const d = await writeWorksheetDocx(sheet([blankOnly]), { view: "pupil", fonts, picture: (svg) => ({ svg, png: new Uint8Array([137, 80, 78, 71]) }) });
    const xml = strFromU8(unzipSync(d.bytes)["word/document.xml"]);
    const tw = (mm: number) => Math.round((mm / 25.4) * 1440);
    expect(xml).toContain(`<w:gridCol w:w="${tw(room(TALLY_ROOM))}"/>`);
  });
  it("gives a column where pupils draw (a hidden tally) TALLY_ROOM strokes of room, on both copies", () => {
    // frequency's widest count is a hidden 23: pupils draw it by hand, so the column keeps 25 strokes of room.
    for (const view of ["pupil", "answers"] as const) expect(columnWidths(renderResource(sheet([frequency]), { view }).pages[0])[1]).toBeCloseTo(room(TALLY_ROOM), 1);
  });
  it("keeps a wider count's room, and only the marks' room when every tally is given", () => {
    const st = (text: string, state: "supplied" | "blank" | "hidden") => ({ text, tally: true as const, state });
    expect(tallyColumnRoom([st("4", "supplied"), st("30", "hidden")], SIZE.body)).toBeCloseTo(tallyWidth(30, SIZE.body), 5);
    expect(tallyColumnRoom([st("4", "supplied"), st("", "blank")], SIZE.body)).toBeCloseTo(tallyWidth(TALLY_ROOM, SIZE.body), 5);
    expect(tallyColumnRoom([st("4", "supplied"), st("12", "supplied")], SIZE.body)).toBeCloseTo(tallyWidth(12, SIZE.body), 5);
  });
});

describe("a tally of 0", () => {
  const zeros = { type: "table", columns: ["Colour", "Tally"], rows: [[c("Red", "supplied", false), c("0")], [c("Blue", "supplied", false), c("0", "hidden")]] };
  it("leaves a given 0 empty and writes a hidden 0 in the answer style on the answers copy only", () => {
    const pupil = renderResource(sheet([zeros]), { view: "pupil" }).pages[0],
      answers = renderResource(sheet([zeros]), { view: "answers" }).pages[0];
    expect(tallies(answers)).toEqual([]);
    expect(pupil).not.toMatch(/>0</);
    const written = [...answers.matchAll(/<text[^>]*fill="(#[0-9a-f]+)"[^>]*>0</gi)].map((m) => m[1].toLowerCase());
    expect(written).toEqual([answer]);
  });
  it("does the same in Word", async () => {
    for (const view of ["pupil", "answers"] as const) {
      const d = await writeWorksheetDocx(sheet([zeros]), { view, fonts, picture: (svg) => ({ svg, png: new Uint8Array([137, 80, 78, 71]) }) });
      const xml = strFromU8(unzipSync(d.bytes)["word/document.xml"]);
      const zeroRuns = xml.match(/<w:color w:val="([0-9A-F]+)"\/>(?:(?!<\/w:r>).)*<w:t xml:space="preserve">0<\/w:t>/g) ?? [];
      expect(zeroRuns.length, view).toBe(view === "answers" ? 1 : 0);
      if (view === "answers") expect(zeroRuns[0]).toContain(answer.slice(1).toUpperCase());
    }
  });
});

describe("tally cells in Word", () => {
  it("draws the page's strokes as small inline pictures, hidden ones only on the answers copy", async () => {
    for (const view of ["pupil", "answers"] as const) {
      const drawn: string[] = [];
      const d = await writeWorksheetDocx(sheet([frequency]), { view, fonts, picture: (svg) => (drawn.push(svg), { svg, png: new Uint8Array([137, 80, 78, 71]) }) });
      const xml = strFromU8(unzipSync(d.bytes)["word/document.xml"]);
      const pics = drawn.filter((s) => /aria-label="Tally/.test(s));
      expect(pics.map((s) => tallies(s)[0]), view).toEqual(view === "answers" ? [[7, ink], [23, answer]] : [[7, ink]]);
      expect((xml.match(/descr="Tally \d+"/g) ?? []).length / 2).toBe(pics.length);
      // The count is never typed into a tally cell.
      expect(xml).not.toContain(">23</w:t>");
      // Each picture is the page's tally at its printed size.
      const size = pics[0].match(/width="([\d.]+)mm"/)![1];
      expect(Number(size)).toBeCloseTo(tallyWidth(7, SIZE.body), 1);
    }
  });
});
