import { describe, expect, it } from "vitest";
import type { Card } from "../schema";
import { cardSchema } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { changeSubject, changeSubjectTwoStep, evaluate, substitute, type OneStepValues, type SubValues, type TwoStepValues } from "./a4-formulae";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level, highest share of one answer].
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [substitute as QuestionFamily<unknown>, [400, 400, 250], 0.05],
  [changeSubject as QuestionFamily<unknown>, [1000, 800, 800], 0.02],
  [changeSubjectTwoStep as QuestionFamily<unknown>, [1000, 1000, 1000], 0.02],
];
const TEMPLATES = (["full", "frame", "none"] as const).flatMap((help) => (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card));

describe.each(FAMILIES)("%s", (fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share).toBeLessThan(share);
    }
  }, 120_000);

  it("cards are valid and fit at printed size, in every form and help", () => {
    for (const template of TEMPLATES)
      for (let i = 0; i < 30; i++) {
        const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
        expect(cardSchema.safeParse(q.card).success).toBe(true);
        expect(cardFit(q.card, fam.columns ?? 2).issues).toEqual([]);
        // The answer is only ever on the hidden answer line.
        const line = q.card.items.find((x) => x.type === "answerLine") as unknown as { answer: string };
        expect(line.answer).toBe(q.answer);
        const shown = q.card.items.filter((x) => x.type === "text").map((x) => (x as { text: string }).text).join(" ");
        expect(shown).not.toContain(q.answer.length > 2 ? q.answer : "\u0000");
      }
  }, 240_000);

  it("a set of 6 repeats nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
  });

  it("refuses an unknown help or form", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], help: "some" } as unknown as Card })).toThrow(/help/);
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], form: "row" } as unknown as Card })).toThrow(/form/);
  });
});

describe("the evaluator works in podium order", () => {
  it("indices before ×, × before +, brackets first", () => {
    expect(evaluate("2 + 3 × 4^2")).toBe(50);
    expect(evaluate("(−3)^2")).toBe(9);
    expect(evaluate("10 − 4 × (−3)")).toBe(22);
    expect(evaluate("{(120)/(4)}")).toBe(30);
    expect(evaluate("3(*T* + 4)", { T: 2 })).toBe(18);
    expect(evaluate("{y − 5/2}", { y: 11 })).toBe(3);
    expect(evaluate("*ac*", { a: 3, c: 5 })).toBe(15);
  });
});

describe("A4.07 answers, as the booklet works them", () => {
  const v = (shape: SubValues["shape"], letters: string[], a: number, b: number, vals: number[]): SubValues => ({ shape, letters, a, b, vals });
  it("positive numbers", () => {
    expect(substitute.answer(v("linear", ["y", "x"], 5, 2, [3]))).toBe("17");
    expect(substitute.answer(v("product", ["A", "l", "w"], 1, 0, [8, 6]))).toBe("48");
    expect(substitute.answer(v("quotient", ["s", "d", "t"], 1, 0, [120, 4]))).toBe("30");
    expect(substitute.answer(v("square", ["E", "x"], 2, 3, [5]))).toBe("53");
  });
  it("negative numbers, and negative numbers squared", () => {
    expect(substitute.answer(v("linear", ["y", "x"], 2, 9, [-10]))).toBe("−11");
    expect(substitute.answer(v("takeAway", ["P", "k"], 2, 6, [-5]))).toBe("16");
    expect(substitute.answer(v("uat", ["v", "u", "a", "t"], 1, 0, [20, -3, 4]))).toBe("8");
    expect(substitute.answer(v("twoTerms", ["R", "s", "t"], 3, 2, [-4, 2]))).toBe("−16");
    expect(substitute.answer(v("timesSquare", ["y", "x"], 3, 0, [-2]))).toBe("12");
    expect(substitute.answer(v("minusSquare", ["K", "t"], 1, 10, [-4]))).toBe("−6");
    expect(substitute.answer(v("squareMinus", ["E", "a", "b"], 1, 0, [-4, -5]))).toBe("21");
  });
  it("help: the frame line with the numbers in brackets, or the brackets empty", () => {
    const val = v("linear", ["y", "x"], 5, 2, [3]);
    const texts = (help: string) => substitute.card(val, { title: "", items: [], help } as unknown as Card).items.filter((i) => i.type === "text").map((i) => (i as { text: string }).text);
    expect(texts("full")[1]).toBe("*y* = 5 × (3) + 2");
    expect(texts("frame")[1]).toBe("*y* = 5 × (     ) + 2");
    expect(texts("none")).toHaveLength(1);
    expect(texts("full")[0]).toBe("*y* = 5*x* + 2\u00a0 Find *y* when *x* = 3");
  });
});

describe("A4.08 answers", () => {
  const v = (op: OneStepValues["op"], S: string, X: string, by: string, first = false): OneStepValues => ({ op, S, X, by, first });
  it("the booklet's own cases", () => {
    expect(changeSubject.answer(v("add", "m", "n", "3"))).toBe("*m* − 3");
    expect(changeSubject.answer(v("add", "v", "u", "at"))).toBe("*v* − *at*");
    expect(changeSubject.answer(v("sub", "k", "h", "w"))).toBe("*k* + *w*");
    expect(changeSubject.answer(v("mul", "C", "n", "5"))).toBe("{C/5}");
    expect(changeSubject.answer(v("mul", "F", "a", "m"))).toBe("{F/m}");
    expect(changeSubject.answer(v("div", "y", "x", "3"))).toBe("3*y*");
    expect(changeSubject.answer(v("div", "a", "b", "c"))).toBe("*ac*");
    expect(changeSubject.answer(v("div", "t", "v", "k"))).toBe("*kt*");
  });
  it("a wrong rearrangement does not substitute back", () => {
    const bad = { ...changeSubject, answer: () => "*m* + 3" };
    expect(changeSubject.check(v("add", "m", "n", "3"))).toBe("*m* − 3");
    expect(bad.answer()).not.toBe(changeSubject.check(v("add", "m", "n", "3")));
  });
  it("help: the bubble written as A4.08 x.json writes it, hidden on the pupil copy", () => {
    const c = changeSubject.card(v("mul", "C", "n", "5"));
    const d = c.items.find((i) => i.type === "diagram") as unknown as { diagram: { tool: string; spec: unknown } };
    expect(d.diagram).toEqual({ tool: "bubble-method", spec: { start: "C = 5n", steps: [{ bubble: { text: "/5", hidden: true }, line: { text: "C/5 = n", hidden: true } }], bubbles: "house" } });
    expect((c.items[1] as { text: string }).text).toBe("*n* is multiplied by 5. The inverse is ÷ 5.");
  });
});

describe("A4.09 answers", () => {
  const v = (form: TwoStepValues["form"], sign: "+" | "-", S: string, X: string, a: string, b: string, bFirst = false): TwoStepValues => ({ form, sign, S, X, a, b, bFirst });
  it("the booklet's own cases", () => {
    expect(changeSubjectTwoStep.answer(v("mulAdd", "+", "y", "x", "2", "5"))).toBe("{y − 5/2}");
    expect(changeSubjectTwoStep.answer(v("divAdd", "-", "T", "n", "3", "4"))).toBe("3(*T* + 4) or 3*T* + 12");
    expect(changeSubjectTwoStep.answer(v("addDiv", "+", "y", "x", "4", "3"))).toBe("4*y* − 3");
    expect(changeSubjectTwoStep.answer(v("addMul", "-", "m", "k", "5", "1"))).toBe("{m/5} + 1");
    expect(changeSubjectTwoStep.answer(v("mulAdd", "+", "y", "x", "m", "c"))).toBe("{y − c/m}");
    expect(changeSubjectTwoStep.answer(v("mulAdd", "+", "d", "g", "f", "e", true))).toBe("{d − e/f}");
    expect(changeSubjectTwoStep.answer(v("mulAdd", "+", "P", "l", "2", "2w"))).toBe("{P − 2w/2}");
    expect(changeSubjectTwoStep.answer(v("addDiv", "+", "y", "x", "3", "k"))).toBe("3*y* − *k*");
    for (const x of [v("divAdd", "-", "T", "n", "3", "4"), v("mulAdd", "+", "P", "l", "2", "2w")]) expect(changeSubjectTwoStep.check(x)).toBe(changeSubjectTwoStep.answer(x));
  });
  it("help: full prints the inverses in the bubbles, frame hides them", () => {
    const spec = (help: string) => (changeSubjectTwoStep.card(v("mulAdd", "+", "y", "x", "2", "5"), { title: "", items: [], help } as unknown as Card).items.find((i) => i.type === "diagram") as unknown as { diagram: { spec: { start: string; steps: unknown[] } } })?.diagram.spec;
    expect(spec("full")).toEqual({ start: "y = 2x + 5", steps: [{ bubble: "-5", line: { text: "y - 5 = 2x", hidden: true } }, { bubble: "/2", line: { text: "(y - 5)/2 = x", hidden: true } }], bubbles: "house" });
    expect(spec("frame")?.steps[0]).toEqual({ bubble: { text: "-5", hidden: true }, line: { text: "y - 5 = 2x", hidden: true } });
    expect(spec("none")).toBeUndefined();
  });
});
