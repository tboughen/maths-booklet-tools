import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { collectTerms, divisionFraction, factorise, indexForm, negativesPowers, squaredNotDoubled } from "./a4-number-terms";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level, highest share of one answer]: a small range makes few questions by design
// ((−n)^2 has 11, a decimal coefficient 11 with any letter).
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [negativesPowers as QuestionFamily<unknown>, [15, 600, 200, 150, 11], 0.12],
  [indexForm as QuestionFamily<unknown>, [40, 900, 1500, 1000], 0.03],
  [squaredNotDoubled as QuestionFamily<unknown>, [10, 15], 0.12],
  [divisionFraction as QuestionFamily<unknown>, [60, 180, 11], 0.03],
  [collectTerms as QuestionFamily<unknown>, [1500, 2000, 2000, 2000, 2000], 0.03],
  [factorise as QuestionFamily<unknown>, [300, 300, 1200], 0.03],
];
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).flatMap((help) =>
  (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card));

describe.each(FAMILIES)("%s", (fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share).toBeLessThan(share);
    }
  }, 120_000);

  it("cards are valid and fit at printed size in every help and form", () => {
    for (let i = 0; i < 30; i++) {
      for (const template of TEMPLATES) {
        const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
        expect(cardSchema.safeParse(q.card).success).toBe(true);
        expect(cardFit(q.card, fam.columns ?? 2).issues).toEqual([]);
      }
    }
  }, 300_000);

  it("help never changes the question or its answer", () => {
    for (let i = 0; i < 20; i++) {
      const level = 1 + (i % fam.levels.length);
      const made = TEMPLATES.map((template) => makeQuestion(fam, level, `same${i}`, { template }));
      expect(new Set(made.map((q) => fam.key(q.values))).size).toBe(1);
      expect(new Set(made.map((q) => q.answer)).size).toBe(1);
    }
  });

  it("a set of 6 repeats nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
  });

  it("refuses an unknown help or form", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], help: "some" } as unknown as Card })).toThrow();
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], form: "list" } as unknown as Card })).toThrow();
  });
});

const plain = (x: unknown) => JSON.parse(JSON.stringify(x).replace(/\u00a0/g, " "));
const texts = (c: Card): string[] => JSON.stringify(c).match(/"text":"[^"]*"/g) ?? [];

describe("A4 number and terms answers", () => {
  it("A4.00: powers with and without brackets, the podium, negatives", () => {
    expect(negativesPowers.answer({ kind: "pair", a: 3, b: 4 })).toBe("48, 144");
    expect(negativesPowers.answer({ kind: "order", form: "subPow", p: [20, 2, 4] })).toBe("4");
    expect(negativesPowers.answer({ kind: "order", form: "powBracket", p: [5, 2, 4] })).toBe("81");
    expect(negativesPowers.answer({ kind: "order", form: "sqPlusProd", p: [5, 2, 3] })).toBe("31");
    expect(negativesPowers.answer({ kind: "order", form: "sqMinusCube", p: [4, 2] })).toBe("8");
    expect(negativesPowers.answer({ kind: "add", form: "negPlus", a: 4, b: 7 })).toBe("3");
    expect(negativesPowers.answer({ kind: "add", form: "minusBig", a: 1, b: 6 })).toBe("−5");
    expect(negativesPowers.answer({ kind: "add", form: "minusNeg", a: 4, b: 3 })).toBe("7");
    expect(negativesPowers.answer({ kind: "mul", form: "posNeg", a: 3, b: 5 })).toBe("−15");
    expect(negativesPowers.answer({ kind: "mul", form: "negNeg", a: 6, b: 4 })).toBe("24");
    expect(negativesPowers.answer({ kind: "square", n: 5 })).toBe("25");
  });
  it("A4.00: the full podium hides only each column's last step, as Q1 does", () => {
    const c = negativesPowers.card({ kind: "pair", a: 3, b: 4 }, undefined, 1);
    const all = texts(c).join(" ");
    expect(all).toContain('"text":"4^2 = 16"');
    expect(all).toContain('"text":"3 × 4 = 12"');
    const table = c.items.find((x) => x.type === "table") as unknown as { rows: { text: string; state: string }[][] };
    const hiddenCells = table.rows.flat().filter((x) => x.state === "hidden").map((x) => x.text);
    expect(hiddenCells.sort()).toEqual(["12^2 = 144", "3 × 16 = 48"]);
    expect(plain(negativesPowers.card({ kind: "add", form: "minusNeg", a: 4, b: 3 }).items[0])).toMatchObject({ text: "Work out 4 − (−3)" });
  });
  it("A4.01: index form, squared is not doubled, division as a fraction", () => {
    expect(indexForm.answer({ factors: [4, "r", "r", "r"], coef: 4, counts: { r: 3 } })).toBe("4*r*^3");
    expect(indexForm.answer({ factors: ["n", "m", "n", "n"], coef: 1, counts: { m: 1, n: 3 } })).toBe("*mn*^3");
    expect(indexForm.check({ factors: [5, "p", 2, "q", "q"], coef: 10, counts: { p: 1, q: 2 } })).toBe("10*pq*^2");
    expect(indexForm.answer({ factors: ["a", "b", "c", "a", "b", "a"], coef: 1, counts: { a: 3, b: 2, c: 1 } })).toBe("*a*^3*b*^2*c*");
    expect(squaredNotDoubled.answer({ letter: "b", k: 1, x: 6 })).toBe("36, 12");
    expect(squaredNotDoubled.answer({ letter: "k", k: 2, x: 3 })).toBe("18, 36");
    expect(squaredNotDoubled.check({ letter: "m", k: 5, x: 10 })).toBe("500, 2500");
    expect(divisionFraction.answer({ form: "letter", letter: "x", c: 1, n: 8 })).toBe("{x/8}");
    expect(divisionFraction.answer({ form: "term", letter: "y", c: 2, n: 7 })).toBe("{2y/7}");
    expect(divisionFraction.answer({ form: "sumLetters", letter: "p", other: "q", c: 1, n: 4 })).toBe("{p + q/4}");
    expect(divisionFraction.check({ form: "diffNumber", letter: "m", c: 3, n: 5 })).toBe("{m − 3/5}");
    expect(divisionFraction.answer({ form: "decimal", letter: "t", c: 20, n: 1 })).toBe("{t/5}");
    expect(divisionFraction.answer({ form: "decimal", letter: "y", c: 75, n: 1 })).toBe("{3y/4}");
    expect(divisionFraction.check({ form: "decimal", letter: "z", c: 30, n: 1 })).toBe("{3z/10}");
  });
  it("A4.02: ab = ba, squares apart from strips, a^2b apart from ab^2, numbers last", () => {
    const T = (c: number, kind: string, written = kind) => ({ c, kind, written });
    expect(collectTerms.answer({ letters: ["a", "b"], terms: [T(8, "ab"), T(-3, "b"), T(-5, "ab", "ba"), T(4, "b")] })).toBe("3*ab* + *b*");
    expect(collectTerms.answer({ letters: ["b", "a"], terms: [T(7, "b^2"), T(-3, "b"), T(-7, "b^2"), T(5, "b")] })).toBe("2*b*");
    expect(collectTerms.check({ letters: ["a", "b"], terms: [T(3, "a^2b"), T(2, "a^2b", "ba^2"), T(-1, "ab^2"), T(4, "ab^2")] })).toBe("5*a*^2*b* + 3*ab*^2");
    expect(collectTerms.answer({ letters: ["p", "q"], terms: [T(6, ""), T(2, "p"), T(-4, ""), T(3, "p")] })).toBe("5*p* + 2");
  });
  it("A4.03: the HCF, the leftover 1, minus signs kept; the grid shows the terms", () => {
    expect(factorise.answer({ hcf: 3, terms: [{ c: 3, v: "x" }, { c: 12, v: "" }] })).toBe("3(*x* + 4)");
    expect(factorise.answer({ hcf: 6, terms: [{ c: 18, v: "y" }, { c: -12, v: "" }] })).toBe("6(3*y* − 2)");
    expect(factorise.check({ hcf: 7, terms: [{ c: 14, v: "m" }, { c: -7, v: "n" }, { c: 21, v: "" }] })).toBe("7(2*m* − *n* + 3)");
    expect(factorise.answer({ hcf: 3, terms: [{ c: 9, v: "x" }, { c: -6, v: "y" }, { c: 3, v: "" }] })).toBe("3(3*x* − 2*y* + 1)");
    expect(factorise.problems({ hcf: 3, terms: [{ c: 18, v: "x" }, { c: 30, v: "" }] }, 2)).toContain("The planned HCF is the highest common factor.");
    const frame = factorise.card({ hcf: 4, terms: [{ c: 8, v: "a" }, { c: 12, v: "b" }] }, { title: "", items: [], help: "frame" } as unknown as Card, 2);
    const grid = frame.items.find((x) => x.type === "table") as unknown as { rows: { text: string; state: string }[][] };
    expect(grid.rows[0].map((x) => x.state)).toEqual(["supplied", "hidden", "hidden"]);
    expect(grid.rows[1].map((x) => x.state)).toEqual(["hidden", "supplied", "supplied"]);
    expect(plain(frame.items[0])).toMatchObject({ text: "Factorise fully 8*a* + 12*b*" });
  });
});
