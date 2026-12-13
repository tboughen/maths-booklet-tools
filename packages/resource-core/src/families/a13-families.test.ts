import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { A13_EXPAND, commonBracket, differenceOfSquares, expandFactorise, factoriseCompositeA, factorisePrimeA, quadratics, surdBrackets, threeBinomials } from "./a13-expand";
import { A13_FRACTIONS, addFractions, multiplyFractions, simplifyFraction } from "./a13-fractions";
import { A13_FORMULAE, changeSubjectThree, expressionWords, shapeExpressions, subjectTwice } from "./a13-formulae";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level (of 3,000; about 70% of those measured), highest share of one answer].
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [expandFactorise as QuestionFamily<unknown>, [500, 350, 2000, 100, 300], 0.15],
  [quadratics as QuestionFamily<unknown>, [45, 120, 18, 45, 120], 0.15], // every (x + a)(x + b) the level allows
  [differenceOfSquares as QuestionFamily<unknown>, [12, 40, 20, 50], 0.15], // x^2 − 1 to x^2 − 144: twelve
  [threeBinomials as QuestionFamily<unknown>, [30, 180, 70, 650], 0.15],
  [surdBrackets as QuestionFamily<unknown>, [350, 650, 90, 2000, 130], 0.15],
  [factorisePrimeA as QuestionFamily<unknown>, [120, 280, 120], 0.15],
  [factoriseCompositeA as QuestionFamily<unknown>, [160, 400, 160, 1200], 0.15],
  [commonBracket as QuestionFamily<unknown>, [280, 650, 280, 650], 0.15],
  [addFractions as QuestionFamily<unknown>, [450, 2000, 1900, 1600], 0.15],
  [multiplyFractions as QuestionFamily<unknown>, [1900, 1900, 2000, 2000], 0.15],
  [simplifyFraction as QuestionFamily<unknown>, [130, 700, 1200, 1800], 0.15],
  [expressionWords as QuestionFamily<unknown>, [2500, 2500, 2500], 0.15],
  [shapeExpressions as QuestionFamily<unknown>, [1200, 300, 160, 70, 350], 0.15],
  [changeSubjectThree as QuestionFamily<unknown>, [1900, 2000, 1600, 2000], 0.15],
  [subjectTwice as QuestionFamily<unknown>, [1900, 1900, 1900], 0.15],
];
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).flatMap((help) =>
  (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card));

for (const [fam, distinct, share] of FAMILIES) {
  describe(fam.id, () => {
    for (const l of fam.levels) {
      it(`level ${l.level}: ${SAMPLES} samples keep the rules`, () => {
        const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
        expect(r.failed.slice(0, 3)).toEqual([]);
        expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
        expect(r.topAnswer.share).toBeLessThan(share);
      }, 240_000);
    }

    it("cards are valid and fit at printed size in every help and form", () => {
      for (let i = 0; i < 18; i++) {
        for (const template of TEMPLATES) {
          const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
          const parsed = cardSchema.safeParse(q.card);
          expect(parsed.success ? "" : JSON.stringify(parsed.error.issues[0]).slice(0, 400)).toBe("");
          expect(cardFit(q.card, fam.columns ?? 2).issues).toEqual([]);
          expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|Infinity|—/);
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
}

describe("A13: hand-worked answers", () => {
  it("has 15 families with A13 ids", () => {
    const all = [...A13_EXPAND, ...A13_FRACTIONS, ...A13_FORMULAE];
    expect(all).toHaveLength(15);
    for (const f of all) expect(f.id).toMatch(/^a13\.(0[1-9]|1[0-6])-/);
  });
  it("expanding and factorising", () => {
    expect(expandFactorise.answer({ kind: "number", x: "x", k: 4, a: 3, b: -5, j: 0, c: 0, d: 0 })).toBe("12*x* − 20");
    expect(expandFactorise.answer({ kind: "simplify", x: "x", k: 3, a: 1, b: 4, j: -2, c: 1, d: -5, })).toBe("*x* + 22");
    expect(expandFactorise.answer({ kind: "fully", x: "x", k: 3, a: 2, b: -3, j: 0, c: 0, d: 0 })).toBe("3*x*(2*x* − 3)");
    expect(quadratics.answer({ mode: "expand", a: 2, b: -7 })).toBe("*x*^2 − 5*x* − 14");
    expect(quadratics.answer({ mode: "square", a: -4, b: -4 })).toBe("*x*^2 − 8*x* + 16");
    expect(quadratics.answer({ mode: "factor", a: 3, b: -5 })).toBe("(*x* − 5)(*x* + 3)");
    expect(differenceOfSquares.answer({ g: 3, p: 1, q: 4, X: "x", Y: "", numberFirst: false })).toBe("3(*x* + 4)(*x* − 4)");
    expect(differenceOfSquares.answer({ g: 1, p: 1, q: 6, X: "y", Y: "", numberFirst: true })).toBe("(6 + *y*)(6 − *y*)");
    expect(threeBinomials.answer({ p: 1, a: 1, b: 2, c: 4, squared: false })).toBe("*x*^3 + 7*x*^2 + 14*x* + 8");
    expect(surdBrackets.answer({ a: 3, b: 1, c: 2, d: 1, n: 5, squared: false })).toBe("11 + 5√5");
    expect(surdBrackets.answer({ a: 5, b: -1, c: 5, d: -1, n: 2, squared: true })).toBe("27 − 10√2");
    expect(surdBrackets.answer({ a: 6, b: 1, c: 6, d: -1, n: 7, squared: false })).toBe("29");
    expect(factorisePrimeA.answer({ k: 1, p: 3, q: -1, r: 1, s: 2 })).toBe("(3*x* − 1)(*x* + 2)");
    expect(factoriseCompositeA.answer({ k: 2, p: 3, q: 2, r: 2, s: -1 })).toBe("2(3*x* + 2)(2*x* − 1)");
    expect(commonBracket.answer({ four: true, A: "x", B: "y", p: 1, c: 4, d: 3 })).toBe("(*x* + 3)(*y* + 4)");
  });
  it("fractions", () => {
    expect(addFractions.answer({ op: 1, letter: false, p: [1, 2], q: [0, 0], d: [3, 5] })).toBe("{11x/15}");
    expect(addFractions.answer({ op: -1, letter: false, p: [1, 1], q: [5, -2], d: [3, 4] })).toBe("{x + 26/12}");
    expect(addFractions.answer({ op: 1, letter: true, p: [0, 0], q: [3, 2], d: [0, 4] })).toBe("{5x + 12/x(x + 4)}");
    expect(multiplyFractions.answer({ op: "×", k: 3, f: [{ top: { c: 2, e: 1, b: 0 }, bottom: { c: 5, e: 0, b: 0 } }, { top: { c: 15, e: 0, b: 0 }, bottom: { c: 4, e: 2, b: 0 } }] })).toBe("{3/2x}");
    expect(simplifyFraction.answer({ kt: 1, kb: 1, common: [1, -2], top: [[1, 5]], bottom: [[1, 2]] })).toBe("{x + 5/x + 2}");
    expect(simplifyFraction.answer({ kt: 3, kb: 1, common: [1, 4], top: [], bottom: [[1, -3]] })).toBe("{3/x − 3}");
  });
  it("words, shapes and formulae", () => {
    expect(expressionWords.check({ statements: [{ word: "equation", text: "3x + 2 = 11" }, { word: "expression", text: "4(a - 2)" }, { word: "formula", text: "v = u + at" }, { word: "identity", text: "2(x + 3) = 2x + 6" }] }))
      .toBe("a) equation, b) expression, c) formula, d) identity");
    expect(shapeExpressions.answer({ kind: "perimeter", s1: [2, 3], s2: [1, 5], hole: [0, 0] })).toBe("6*x* + 16");
    expect(shapeExpressions.answer({ kind: "triangle", s1: [2, 6], s2: [1, 4], hole: [0, 0] })).toBe("*x*^2 + 7*x* + 12");
    expect(changeSubjectThree.answer({ form: "top", S: "y", X: "x", a: 3, b: "2", c: "5", s1: 1, s2: 1 })).toBe("{5y − 2/3}");
    expect(changeSubjectThree.answer({ form: "bracket", S: "y", X: "x", a: 4, b: "3", c: "2", s1: -1, s2: 1 })).toBe("{y − 2/4} + 3");
    expect(changeSubjectThree.answer({ form: "square", S: "y", X: "x", a: 3, b: "5", c: "", s1: -1, s2: 1 })).toBe("√({y + 5/3})");
    expect(subjectTwice.answer({ form: "fraction", X: "x", S: "y", k: "", j: "", a: 2, b: 1, c: -3 })).toBe("{3y + 1/y − 2}");
  });
});
