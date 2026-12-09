import { describe, expect, it } from "vitest";
import * as en from "../../early-number-core/src/index";
import { cellsPerPage, cutOutIssue, cutOutPages, type CutOutCard, type CutOutSheet } from "./cut-out-sheet";

const frameCard = (k: number): CutOutCard => ({
  art: (print) => en.renderSvg(en.envelopeOf(en.documentOf([en.newFrame("n1", 10, k)], { print }))),
  value: String(k),
  words: en.NUMBER_WORDS[k],
});
const sheet = (extra: Partial<CutOutSheet> = {}): CutOutSheet => ({
  title: "Ten frame cards",
  note: "Cut along the dashed lines.",
  columns: 2,
  cell: { width: 90, height: 64 },
  cards: [1, 2, 3, 4, 5, 6, 7].map(frameCard),
  howTo: ["Cut out each card.", "Match each card to a number."],
  ...extra,
});

describe("cut-out card sheets", () => {
  it("prints the colour pages, then the same cards as a black-and-white spare", () => {
    const s = sheet();
    expect(cellsPerPage(s)).toBe(8);
    const pages = cutOutPages(s);
    expect(pages).toHaveLength(2);
    expect(pages[0]).toContain('width="210mm" height="297mm"');
    expect(pages[0]).toContain("#d62828");
    expect(pages[1]).not.toContain("#d62828");
    expect(pages[1]).toContain("Ten frame cards (black and white spare)");
    expect(pages[0]).toContain(">seven<");
    expect(pages[0]).toContain("How to use");
    expect(pages[0]).toContain('stroke-dasharray="2 1.5"');
    // Each card's ids are its own, so two cards never share a clip path or marker.
    const ids = [...pages[0].matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps every picture at its printed size", () => {
    const art = frameCard(3).art("colour");
    const width = art.match(/<svg\b[^>]*\swidth="([\d.]+)mm"/)?.[1];
    const page = cutOutPages(sheet({ spare: false, cards: [frameCard(3)], howTo: [] }))[0];
    expect(page).toMatch(new RegExp(`<svg[^>]* width="${width}"`));
  });

  it("runs onto more pages and leaves out the spare when asked", () => {
    const pages = cutOutPages(sheet({ cards: Array.from({ length: 12 }, (_, i) => frameCard(i % 10)), spare: false }));
    expect(pages).toHaveLength(2);
    expect(pages.join("")).not.toContain("black and white spare");
  });

  it("refuses a card too small for its picture rather than shrinking it", () => {
    expect(cutOutIssue(sheet({ cell: { width: 40, height: 64 }, howTo: [] }))).toMatch(/wider than its 40 mm card/);
    expect(cutOutIssue(sheet({ columns: 3, cell: { width: 70, height: 64 } }))).toMatch(/wider than the page/);
    expect(() => cutOutPages(sheet({ cards: [] }))).toThrow(/at least one card/);
  });
});
