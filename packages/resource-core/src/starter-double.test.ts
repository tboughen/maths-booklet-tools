import { describe, expect, it } from "vitest";
import { year8Run, year9Run } from "./starter-fixtures";
import { coveredBy, questionNumbers, renderStarterRun, slotBoxes, STARTER, validateStarterRun, type StarterRun } from "./index";
import { writeStarterDocx } from "./starter-docx";

const clone = (r: StarterRun) => structuredClone(r);
const font = (seed: number) => Uint8Array.from({ length: 64 }, (_, i) => (i * 7 + seed) % 256);
const options = { view: "pupil" as const, fonts: { regular: font(1), semiBold: font(2), italic: font(3) }, picture: (svg: string) => ({ svg, png: new Uint8Array([137, 80, 78, 71]) }) };

describe("double starter slots (Tim, 14 Dec 2026)", () => {
  it("a tall double takes the slot below and its gap; a wide double the slot to its right", () => {
    const S = STARTER;
    const one = slotBoxes("six");
    const tall = slotBoxes("six", [{ span: "tall" }, {}, {}, {}, {}, {}]);
    expect(tall[0].h).toBeCloseTo(2 * one[0].h + S.cardGap, 6);
    expect(tall[0].w).toBeCloseTo(one[0].w, 6);
    const wide = slotBoxes("four", [{}, {}, { span: "wide" }, {}]);
    expect(wide[2].w).toBeCloseTo(2 * slotBoxes("four")[2].w + S.cardGap, 6);
  });

  it("numbers the questions 1, 2, 3 in reading order, skipping the joined slot", () => {
    expect(coveredBy("six", [{}, { span: "tall" }, {}, {}, {}, {}])).toEqual([-1, -1, -1, -1, 1, -1]);
    expect(questionNumbers("six", [{}, { span: "tall" }, {}, {}, {}, {}])).toEqual([1, 2, 3, 4, null, 5]);
    expect(questionNumbers("four", [{ span: "wide" }, {}, {}, {}])).toEqual([1, null, 2, 3]);
  });

  it("refuses a double that runs off the grid, into the extension column or over another double", () => {
    const off = clone(year9Run);
    off.document.template = "six";
    off.document.slots[4].span = "tall";
    expect(() => validateStarterRun(off)).toThrow(/bottom row/);
    const last = clone(year8Run);
    last.document.slots[1].span = "wide";
    expect(() => validateStarterRun(last)).toThrow(/last column/);
    const over = clone(year8Run);
    over.document.slots[0].span = "tall";
    over.document.slots[2].span = "wide";
    expect(() => validateStarterRun(over)).toThrow(/overlap the double at question/);
  });

  it("keeps files saved before doubles unchanged: no span is written for an ordinary slot", () => {
    const v = validateStarterRun(clone(year8Run));
    expect(v.document.slots.every((s) => !("span" in s))).toBe(true);
  });

  it("prints the double once, not the joined slot's question, and gives it the joined room", () => {
    const run = clone(year8Run);
    run.document.slots[0].span = "tall";
    const v = validateStarterRun(run);
    const r = renderStarterRun(v);
    // Three card frames now, not four.
    const frames = (svg: string) => (svg.match(/rx="1.6" fill="none"/g) ?? []).length;
    expect(frames(r.cards[0])).toBe(3);
    expect(r.issues.filter((i) => i.question === 3)).toEqual([]);
  });

  it("writes a Word file whose double merges its cells (vertical for tall, across for wide)", async () => {
    const tall = clone(year8Run);
    tall.document.slots[0].span = "tall";
    const t = await writeStarterDocx(validateStarterRun(tall), { ...options, only: 1 });
    const wide = clone(year8Run);
    wide.document.slots[2].span = "wide";
    const w = await writeStarterDocx(validateStarterRun(wide), { ...options, only: 1 });
    const xml = async (bytes: Uint8Array) => {
      const { unzipSync, strFromU8 } = await import("fflate");
      return strFromU8(unzipSync(bytes)["word/document.xml"]);
    };
    const tx = await xml(t.bytes);
    expect(tx).toContain('<w:vMerge w:val="restart"/>');
    expect((tx.match(/<w:vMerge\/>/g) ?? []).length).toBe(2 * 3); // gap, strip and body rows below, in both copies
    const wx = await xml(w.bytes);
    expect((wx.match(/<w:gridSpan w:val="3"\/>/g) ?? []).length).toBe(2 * 2); // strip and body, both copies
  });
});
