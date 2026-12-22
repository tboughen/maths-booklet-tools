import { describe, expect, it } from "vitest";
import { a7Booklet, exampleLessonSource } from "../../../packages/resource-core/src/booklet-fixtures";
import { validateBooklet, type Booklet } from "../../../packages/resource-core/src/booklet";
import { launchSpots, readLaunchSource } from "../../../packages/resource-core/src/booklet-launch";
import { plain, unitInk, unitOffset } from "./unitLaunches";

// Each card's opening words told apart, as a real lesson's are.
const own = structuredClone(exampleLessonSource) as never as Booklet["document"]["lessons"][number];
own.sections.forEach((s, si) => s.cards.forEach((c, ci) => { const t = c.items.find((i) => i.type === "text") as { text: string } | undefined; if (t) t.text = `Card ${si} ${ci}: ${t.text}`; }));
const booklet = validateBooklet({ ...structuredClone(a7Booklet), document: { ...structuredClone(a7Booklet.document), lessons: [own] } });
const lesson = booklet.document.lessons[0];
const section = lesson.sections.findIndex((s) => s.kind === "practice" && s.title === "Your turn");
const base = lesson.sections[section].cards[0];
const source = readLaunchSource({ booklet, launches: [{ section, card: 0, iDo: base, weDo: base, youDo: [base] }] })!;
const spots = launchSpots(source);
const words = (s: number, c: number) => plain((lesson.sections[s].cards[c].items.find((i) => i.type === "text") as { text?: string } | undefined)?.text ?? "");

describe("Model boards in a unit booklet", () => {
  it("reads x² as the PDF's text gives it back (x2), so cards that open with a square are found", () => {
    expect(plain("Factorise 2x² + 7x + 3")).toBe("factorise2x27x3");
    expect(plain("x³ and 10⁴")).toBe("x3and104");
  });
  it("finds where the lesson's sides sit in the unit by their printed words", () => {
    const spot = spots[0], model = spot.model!;
    const pages = Array.from({ length: 40 }, () => "other words");
    const offset = 12;
    pages[spot.side + offset - 1] += words(section, 0);
    for (const c of model.cards) pages[c.side + offset - 1] += words(model.section, c.card);
    expect(unitOffset(pages, source, spots)).toBe(offset);
  });
  it("places nothing when the unit holds another version of the lesson", () => {
    const spot = spots[0], model = spot.model!;
    const pages = Array.from({ length: 40 }, () => "other words");
    // The Worked example and Our turn are found, but not the same distance apart as in the lesson.
    pages[model.cards[0].side + 3] += words(model.section, model.cards[0].card);
    pages[model.cards[1].side + 6] += words(model.section, model.cards[1].card);
    expect(unitOffset(pages, source, spots)).toBeNull();
    expect(unitOffset(Array(40).fill("nothing"), source, spots)).toBeNull();
    // One card's words alone are not enough to place a lesson.
    const one = Array.from({ length: 40 }, () => "other words");
    one[model.cards[0].side + 5] += words(model.section, model.cards[0].card);
    expect(unitOffset(one, source, spots)).toBeNull();
  });
  it("places a lesson whose cards open with the same words as other cards (\"What number is this?\")", () => {
    const spot = spots[0], model = spot.model!;
    const pages = Array.from({ length: 40 }, () => "other words");
    const offset = 12;
    pages[spot.side + offset - 1] += words(section, 0);
    for (const c of model.cards) pages[c.side + offset - 1] += words(model.section, c.card);
    // The same openings print again elsewhere in the unit, but only one place fits every card.
    pages[spot.side + offset + 3] += words(section, 0);
    pages[model.cards[0].side + offset + 9] += words(model.section, model.cards[0].card);
    expect(unitOffset(pages, source, spots)).toBe(offset);
  });
});

describe("unit board ink keys", () => {
  it("keeps the hand launches' numbers and puts whiteboards-only boards where they never meet them", () => {
    expect(unitInk(3, 0, false, 7)).toBe(16);
    expect(unitInk(19, 6, false, 40)).toBe(41);
    const hand = new Set(Array.from({ length: 20 }, (_, n) => Array.from({ length: 5 }, (_, k) => unitInk(n, k, false, 0))).flat());
    const boards = Array.from({ length: 20 }, (_, n) => Array.from({ length: 40 }, (_, k) => unitInk(n, k, true, 0))).flat();
    expect(new Set(boards).size).toBe(boards.length);
    for (const b of boards) { expect(hand.has(b)).toBe(false); expect(b).toBeLessThan(10000); }
  });
});
