import { describe, expect, it } from "vitest";
import { validateBooklet, type Booklet } from "./booklet";
import { ELC_SIZES, planBooklet, renderBooklet } from "./booklet-render";
import { elcChecks } from "./booklet-checks";
import { SIZE } from "./style";

// ELC Entry 1 (Tim, 9 December 2026, N48): the Topic check end page and the ELC profile.

const q = (title: string, items: unknown[] = [{ type: "text", text: "Count the coins." }, { type: "answerLine", answer: "3" }]) => ({ title, items });
const lesson = (sections: unknown[]) => ({ title: "Count coins", sections });
const coin = { type: "diagram", diagram: { tool: "money", envelope: { kind: "money", schemaVersion: 1, rendererVersion: "money-1", document: { items: [{ id: "m1", type: "coin", coin: "5p", face: "value", label: { text: "", show: "omit" } }], print: "colour" } } } };
const check = {
  kind: "check",
  title: "Topic check: Money",
  instruction: "Answer each question. The adult marks it.",
  aids: "You may use: counters, drawing and real money.",
  totalMarks: 8,
  cards: [q("Question 1 (1 mark)"), q("Practical task: the adult watches and ticks", [{ type: "text", text: "Pay 12p." }, { type: "checklist", items: ["Picks the 10p coin"] }])],
};
function booklet(doc: Record<string, unknown> = {}): Booklet {
  return validateBooklet({
    tool: "resource",
    schemaVersion: 1,
    document: {
      kind: "booklet-a4",
      title: "Money",
      code: "ELC4",
      group: "ELC Entry 1",
      intro: { keywords: [{ word: "coin", meaning: "Metal money." }] },
      retrieval: { title: "Know it", items: [{ question: "Metal money is a ...", answer: "coin" }] },
      revision: check,
      lessons: [lesson([{ kind: "practice", columns: 1, cards: [q("One")] }])],
      ...doc,
    },
  });
}

describe("the Topic check end page", () => {
  it("prints the aids strip and a typed total, and lists the page as Topic check on the cover", () => {
    const b = booklet();
    const pupil = renderBooklet(b, { view: "pupil" });
    const last = pupil.pages[pupil.pages.length - 1];
    expect(last).toContain("You may use: counters, drawing and real money.");
    expect(last).toContain("out of 8");
    expect(planBooklet(b).contents.map((c) => c.title)).toContain("Topic check: Money");
    expect(pupil.issues.filter((i) => /height/.test(i.message))).toEqual([]);
  });
  it("shows answers only in the answers copy, never upside down", () => {
    const b = booklet();
    const pupil = renderBooklet(b, { view: "pupil" }).pages.at(-1)!;
    const answers = renderBooklet(b, { view: "answers" }).pages.at(-1)!;
    expect(pupil).not.toMatch(/rotate\(180/);
    expect(answers).not.toMatch(/rotate\(180/);
    expect(answers.length).toBeGreaterThan(pupil.length);
  });
  it("refuses upside-down answers on a check, and aids or marks on a Do it page", () => {
    expect(() => booklet({ revision: { ...check, answers: [{ label: "1", answer: "3" }] } })).toThrow(/Topic check prints no upside-down answers/);
    expect(() => booklet({ revision: { title: "Revision", cards: [q("Lesson 1")], aids: "Counters." } })).toThrow(/belong to a Topic check/);
  });
});

describe("the ELC profile", () => {
  it("prints larger body text than a standard booklet, and restores the shared sizes", () => {
    const before = { ...SIZE };
    // The font size of the card's text "Count the coins." on the lesson page.
    const size = (b: Booklet) => Number(renderBooklet(b).pages[2].match(/font-size="([\d.]+)"[^>]*>(?:<tspan[^>]*>)?Count the coins\./)?.[1]);
    const standard = size(booklet());
    const elc = size(booklet({ profile: "elc" }));
    expect(standard).toBeCloseTo(SIZE.body, 1);
    expect(elc).toBeCloseTo(ELC_SIZES.body, 1);
    expect(SIZE).toEqual(before);
  });
  it("checks a picture with every stage 1 question, a Do it box and no letters for numbers", () => {
    const doIt = { title: "Do it", items: [{ type: "text", text: "Sort real coins." }] };
    const bare = lesson([
      { kind: "worked", startBanner: "Stage 1", columns: 2, cards: [q("Worked example"), q("Our turn")] },
      { kind: "practice", title: "Your turn", columns: 2, cards: [q(""), { title: "", items: [coin, { type: "text", text: "Write its value." }, { type: "answerLine", answer: "5p" }] }, q("", [{ type: "text", text: "Find *n*." }])] },
    ]);
    const r = elcChecks(bare, []);
    expect(r.findings.filter((f) => f.check === "E1").map((f) => f.where)).toEqual(["question 1", "question 3"]);
    expect(r.findings.some((f) => f.check === "E2")).toBe(true);
    expect(r.findings.filter((f) => f.check === "E4").map((f) => f.where)).toEqual(["question 3"]);
    const good = lesson([{ kind: "worked", startBanner: "Stage 1", columns: 2, cards: [q("Worked example"), q("Our turn"), doIt] }]);
    expect(elcChecks(good, []).findings).toEqual([]);
  });
  it("warns on long sentences and long words, and on more than six questions a side", () => {
    const long = lesson([{ kind: "practice", title: "Your turn", columns: 1, cards: [q("", [{ type: "text", text: "Use the coins in the purse to make the amount and then write it down here." }]), q("", [{ type: "text", text: "Calculate the denomination." }])] }]);
    const r = elcChecks(long, Array.from({ length: 7 }, () => ({ page: 2, section: 0, card: 0 })));
    expect(r.warnings.filter((w) => w.check === "E3").length).toBeGreaterThanOrEqual(2);
    expect(r.warnings.some((w) => w.check === "E5")).toBe(true);
  });
});
