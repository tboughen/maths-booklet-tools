import { describe, expect, it } from "vitest";
import { validateBooklet, type Booklet } from "./booklet";
import { topicPartBooklet } from "./booklet-render";
import { LESSON_SIDES, partPageProblems, planUnitParts } from "./booklet-parts";

// Units in parts (N33): the split is decided from the lesson list before any lesson is built (Tim, 29 November 2026).
const eights = (n: number) => Array.from({ length: n }, () => LESSON_SIDES);

describe("planning a unit's parts", () => {
  it("keeps a unit that fits as one booklet", () => {
    expect(planUnitParts(eights(7))).toEqual({ parts: [{ from: 0, to: 6, sides: 60 }], problems: [] });
  });

  it("splits A4 (lessons 0 to 9) at its marked topic break", () => {
    const s = planUnitParts(eights(10), { breaks: [3, 6] });
    // Breaking after lesson index 6 gives 60 + 28; after index 3 gives 36 + 52, the more even of the two.
    expect(s.parts).toEqual([
      { from: 0, to: 3, sides: 36 },
      { from: 4, to: 9, sides: 52 },
    ]);
    expect(s.problems).toEqual([]);
  });

  it("uses the most even lesson break when no topic break is marked, and says so", () => {
    const s = planUnitParts(eights(10));
    expect(s.parts.map((p) => p.sides)).toEqual([44, 44]);
    expect(s.problems[0]).toMatch(/no topic break is marked/);
  });

  it("uses as few parts as fit, and three when two cannot", () => {
    expect(planUnitParts(eights(16), { breaks: [4, 7, 10] }).parts.map((p) => [p.from, p.to])).toEqual([[0, 4], [5, 10], [11, 15]]);
    expect(planUnitParts(eights(14), { breaks: [6] }).parts.map((p) => p.sides)).toEqual([60, 60]);
  });

  it("reports marked breaks that leave a part too long", () => {
    const s = planUnitParts(eights(12), { breaks: [0] });
    expect(s.parts).toEqual([]);
    expect(s.problems.at(-1)).toMatch(/Mark another topic break/);
    expect(planUnitParts(eights(10), { breaks: [9] }).problems[0]).toMatch(/not between two lessons/);
  });
});

const q = (title: string) => ({ title, items: [{ type: "text", text: "Work it out." }] });
const unitKnow = { title: "Know it", items: [{ question: "What is a term?", answer: "one part of an expression" }] };
const card = (k: number) => ({ title: `Lesson ${k}`, items: [{ type: "text", text: "Example." }] });
const unitDo = { cards: [0, 1, 2, 3].map(card), answers: [] };
function unit(): Booklet {
  return validateBooklet({
    tool: "resource",
    schemaVersion: 1,
    document: {
      kind: "booklet-a4",
      title: "Algebraic proficiency",
      code: "A4",
      firstLessonNumber: 0,
      intro: { keywords: [{ word: "term", meaning: "one part of an expression" }] },
      retrieval: unitKnow,
      revision: unitDo,
      lessons: [0, 1, 2, 3].map((k) => ({ code: `A4.0${k}`, title: `Lesson title ${k}`, sections: [{ kind: "practice", columns: 1, cards: [q("One")] }] })),
    },
  });
}

describe("each part's own topic pages", () => {
  it("refuses to make an earlier part without its own Know it and Do it", () => {
    expect(() => topicPartBooklet(unit(), 0, 1, { n: 1, of: 2 })).toThrow(/own Know it and Do it/);
    expect(() => topicPartBooklet(unit(), 2, 3, { n: 2, of: 2 })).not.toThrow();
  });

  it("passes parts with their own pages and the same introduction", () => {
    const u = unit();
    const one = topicPartBooklet(u, 0, 1, { n: 1, of: 2 }, { retrieval: { ...u.document.retrieval!, title: "Know it: lessons 0 and 1" }, revision: { ...u.document.revision!, cards: u.document.revision!.cards.slice(0, 2) } });
    const two = topicPartBooklet(u, 2, 3, { n: 2, of: 2 });
    expect(partPageProblems(u, one)).toEqual([]);
    expect(partPageProblems(u, two)).toEqual([]);
  });

  it("finds an earlier part that copies the unit's pages or names a later lesson", () => {
    const u = unit();
    const copied = topicPartBooklet(u, 0, 1, { n: 1, of: 2 }, { retrieval: u.document.retrieval, revision: u.document.revision });
    const problems = partPageProblems(u, copied);
    expect(problems.some((m) => m.includes("Know it page is the whole unit's"))).toBe(true);
    expect(problems.some((m) => m.includes("Do it page is the whole unit's"))).toBe(true);
    expect(problems.some((m) => /names a later lesson \(lesson 2, lesson 3\)/.test(m))).toBe(true);
    const byCode = topicPartBooklet(u, 0, 1, { n: 1, of: 2 }, { retrieval: { ...u.document.retrieval!, items: [{ question: "Recall A4.03.", answer: "x", heading: "" }] }, revision: { ...u.document.revision!, cards: u.document.revision!.cards.slice(0, 1) } });
    expect(partPageProblems(u, byCode).some((m) => m.includes("A4.03"))).toBe(true);
    const range = topicPartBooklet(u, 0, 1, { n: 1, of: 2 }, { retrieval: { ...u.document.retrieval!, items: [{ question: "From lessons 0 to 3: what is a term?", answer: "x", heading: "" }] }, revision: { ...u.document.revision!, cards: u.document.revision!.cards.slice(0, 1) } });
    expect(partPageProblems(u, range).some((m) => m.includes("lesson 3"))).toBe(true);
  });

  it("finds a part whose topic introduction differs from the unit's", () => {
    const u = unit();
    const one = topicPartBooklet(u, 2, 3, { n: 2, of: 2 });
    const changed: Booklet = { ...one, document: { ...one.document, intro: { ...one.document.intro!, keywords: [{ word: "term", meaning: "changed" }] } } };
    expect(partPageProblems(u, changed).some((m) => m.includes("topic introduction differs"))).toBe(true);
  });
});
