import { describe, expect, it } from "vitest";
import { validateBooklet, type Booklet } from "./booklet";
import { A4, ANSWERS_COVER, answersCoverBand, renderBooklet } from "./booklet-render";

// N46 answers cover (Tim, 8 December 2026, option D2): the answers copy's cover says ANSWERS across the page
// in light red letters with a thick black outline, so it reads in colour and on the greyscale copiers.

const q = (title: string) => ({ title, items: [{ type: "text", text: "Work it out." }] });
function booklet(lessons = 1): Booklet {
  return validateBooklet({
    tool: "resource",
    schemaVersion: 1,
    document: {
      kind: "booklet-a4",
      title: "Straight line graphs",
      code: "A7",
      group: "Year 9",
      lessons: Array.from({ length: lessons }, (_, i) => ({ title: `Lesson ${i}`, sections: [{ kind: "practice", columns: 1, cards: [q("One")] }] })),
    },
  });
}

describe("answers cover", () => {
  it("prints ANSWERS on the answers cover only", () => {
    const answers = renderBooklet(booklet(), { view: "answers" }).pages[0];
    const pupil = renderBooklet(booklet(), { view: "pupil" }).pages[0];
    expect(answers).toContain(">ANSWERS</text>");
    expect(answers).toContain(`fill="${ANSWERS_COVER.fill}"`);
    expect(pupil).not.toContain(">ANSWERS</text>");
    expect(pupil).not.toContain(ANSWERS_COVER.fill);
  });

  it("draws the black outline under a light red fill, with letters about 25 mm tall across the page", () => {
    const width = A4.page.width - 2 * A4.marginX;
    const band = answersCoverBand(A4.marginX, 40, width);
    const stroke = band.svg.indexOf(`stroke="${ANSWERS_COVER.outline}"`);
    const fill = band.svg.indexOf(`fill="${ANSWERS_COVER.fill}"`);
    expect(stroke).toBeGreaterThan(-1);
    expect(fill).toBeGreaterThan(stroke);
    const size = Number(/font-size="([\d.]+)"/.exec(band.svg)?.[1]);
    expect(size * 0.727).toBeGreaterThan(22);
    expect(size).toBeLessThanOrEqual(ANSWERS_COVER.maxSize);
    // Light enough to print mid-grey, so the outline still shows in greyscale.
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(ANSWERS_COVER.fill.slice(i, i + 2), 16));
    expect(0.299 * r + 0.587 * g + 0.114 * b).toBeGreaterThan(110);
  });

  it("still fits a long contents list on the answers cover", () => {
    expect(renderBooklet(booklet(7), { view: "answers" }).issues.filter((i) => /cover needs/.test(i.message))).toEqual([]);
  });

  it("reports a cover too full for the ANSWERS band in both copies, so the pupil check catches it", () => {
    const full = booklet(12);
    full.document.coverNote = "Bring a pencil, a ruler and a calculator. ".repeat(40).trim();
    const cover = (view: "pupil" | "answers") => renderBooklet(full, { view }).issues.filter((i) => /cover needs/.test(i.message)).map((i) => i.message);
    expect(cover("answers")).toHaveLength(1);
    expect(cover("answers")[0]).toMatch(/ANSWERS band/);
    expect(cover("pupil")).toEqual(cover("answers"));
  });
});
