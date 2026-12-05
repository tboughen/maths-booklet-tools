import { describe, expect, it } from "vitest";
import { a7Booklet } from "./booklet-fixtures";
import { launchCardPicture, launchCards, launchSpots, prefixSvgIds, readLaunchSource, type Launch } from "./booklet-launch";
import { renderBooklet } from "./booklet-render";

// The fixture's first practice section (section 3, "Your turn"): its first card launches with copies of itself.
const SECTION = a7Booklet.document.lessons[0].sections.findIndex((s) => s.kind === "practice" && s.title === "Your turn");
const base = a7Booklet.document.lessons[0].sections[SECTION].cards[0];
const launch = { section: SECTION, card: 0, skill: "Whole-number gradients", instruction: "Find the gradient of the line.", iDo: base, weDo: base, youDo: [base, base, base] };

describe("launches", () => {
  it("reads a lesson source's launches and leaves out any that do not point at a real card", () => {
    const source = readLaunchSource({ booklet: a7Booklet, launches: [launch, { ...launch, card: 99 }, { section: 0 }] });
    expect(source?.launches).toHaveLength(1);
    expect(source?.launches[0]).toMatchObject({ lesson: 0, section: SECTION, card: 0, skill: "Whole-number gradients" });
    expect(readLaunchSource({ booklet: a7Booklet })?.launches).toEqual([]);
    expect(readLaunchSource({ booklet: { tool: "other" } })).toBeNull();
    expect(readLaunchSource(null)).toBeNull();
  });

  it("refuses more than ten You do questions", () => {
    const source = readLaunchSource({ booklet: a7Booklet, launches: [{ ...launch, youDo: Array(11).fill(base) }] });
    expect(source?.launches).toEqual([]);
  });

  it("finds the launched question on the lesson's own sides, where the booklet prints it", () => {
    const source = readLaunchSource({ booklet: a7Booklet, launches: [launch] })!;
    const [spot] = launchSpots(source);
    const rendered = renderBooklet(a7Booklet, { style: "mathsdock" });
    const card = rendered.cards.find((c) => c.lesson === 0 && c.section === SECTION && c.card === 0)!;
    expect(spot).toMatchObject({ launch: 0, x: card.x, y: card.y, w: card.w, h: card.h, side: card.page - rendered.lessonPages[0] + 1 });
    expect(spot.label).toMatch(/^Q\d+$/);
    expect(spot.sides).toBe((rendered.lessonPages[1] ?? rendered.retrievalPage ?? rendered.revisionPage ?? rendered.pages.length + 1) - rendered.lessonPages[0]);
  });

  it("draws each card as the booklet does, unnumbered, with answers only in the answers copy, and never changes the booklet", () => {
    const before = JSON.stringify(a7Booklet);
    const source = readLaunchSource({ booklet: a7Booklet, launches: [launch] })!;
    const l: Launch = source.launches[0];
    expect(launchCards(l)).toHaveLength(5);
    const pupil = launchCardPicture(source, l, l.iDo, "pupil")!, answers = launchCardPicture(source, l, l.iDo, "answers")!;
    expect(pupil.svg).toMatch(/^<svg[^>]* width="[\d.]+mm" height="[\d.]+mm" viewBox="[\d. -]+"/);
    // Printed width of a two-column card, plus a millimetre each side; its natural height, never stretched to fill a page.
    expect(pupil.width).toBeCloseTo(92.5, 1);
    expect(pupil.height).toBeGreaterThan(20);
    expect(pupil.height).toBeLessThan(260);
    expect(answers.width).toBe(pupil.width);
    expect(answers.height).toBe(pupil.height);
    expect(answers.svg).not.toBe(pupil.svg);
    expect(JSON.stringify(a7Booklet)).toBe(before);
  });

  it("gives each card's ids their own prefix, references included", () => {
    const svg = '<svg aria-labelledby="t d"><title id="t"/><desc id="d"/><clipPath id="c"/><g clip-path="url(#c)"><use href="#m"/></g><marker id="m"/></svg>';
    expect(prefixSvgIds(svg, "p-")).toBe('<svg aria-labelledby="p-t p-d"><title id="p-t"/><desc id="p-d"/><clipPath id="p-c"/><g clip-path="url(#p-c)"><use href="#p-m"/></g><marker id="p-m"/></svg>');
  });
});
