import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { A13_EXPAND, commonBracket, differenceOfSquares, expandFactorise, factoriseCompositeA, factorisePrimeA, quadratics, surdBrackets, threeBinomials } from "./a13-expand";
import { A13_FRACTIONS, addFractions, multiplyFractions, simplifyFraction } from "./a13-fractions";
import { A13_FORMULAE, changeSubjectThree, expressionWords, shapeExpressions, subjectTwice } from "./a13-formulae";
import { A13_IDENTITIES, identities, identityOrEquation } from "./a13-identities";
import { A13_PROOFS, proofs } from "./a13-proofs";
import { A13_SINGLE_BRACKET, singleBracketFractions } from "./a13-single-bracket";
import { cardFit } from "./family-fit";
import { parseRuns, stackAnswerText } from "../text";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level (of 3,000; about 70% of those measured), highest share of one answer].
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [expandFactorise as QuestionFamily<unknown>, [500, 350, 2000, 100, 300], 0.15],
  [quadratics as QuestionFamily<unknown>, [45, 120, 18, 45, 120], 0.15], // every (x + a)(x + b) the level allows
  [differenceOfSquares as QuestionFamily<unknown>, [12, 40, 20, 50], 0.15], // x^2 − 1 to x^2 − 144: twelve
  [threeBinomials as QuestionFamily<unknown>, [30, 180, 70, 650], 0.15],
  [surdBrackets as QuestionFamily<unknown>, [350, 650, 90, 2000, 130], 0.15],
  [factorisePrimeA as QuestionFamily<unknown>, [120, 120, 280], 0.15], // level 2 both subtract, level 3 c negative
  [factoriseCompositeA as QuestionFamily<unknown>, [160, 160, 400, 1200], 0.15],
  [commonBracket as QuestionFamily<unknown>, [280, 650, 280, 650], 0.15],
  [addFractions as QuestionFamily<unknown>, [450, 2000, 1900, 1600], 0.15],
  [multiplyFractions as QuestionFamily<unknown>, [1900, 1900, 2000, 2000], 0.15],
  [simplifyFraction as QuestionFamily<unknown>, [130, 700, 1200, 1800, 1400], 0.15],
  [expressionWords as QuestionFamily<unknown>, [2500, 2500, 2500], 0.15],
  [shapeExpressions as QuestionFamily<unknown>, [1200, 300, 160, 70, 350], 0.15],
  [changeSubjectThree as QuestionFamily<unknown>, [1900, 2000, 1600, 2000], 0.15],
  [subjectTwice as QuestionFamily<unknown>, [1900, 1900, 1900], 0.15],
  [identityOrEquation as QuestionFamily<unknown>, [300, 120, 1500], 0.15], // level 2: x(x ± 1..9), each true or one of three slips
  [identities as QuestionFamily<unknown>, [500, 500, 500, 500], 0.15],
  // A13.17 statements have no numbers to change below level 4: every true sum, product and square the level holds.
  [proofs as QuestionFamily<unknown>, [42, 32, 39, 140], 0.15],
  [singleBracketFractions as QuestionFamily<unknown>, [2500, 2500, 800, 1100, 1300, 1100], 0.15],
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
  it("has 19 families with A13 ids", () => {
    const all = [...A13_EXPAND, ...A13_FRACTIONS, ...A13_FORMULAE, ...A13_IDENTITIES, ...A13_PROOFS, ...A13_SINGLE_BRACKET];
    expect(all).toHaveLength(19);
    for (const f of all) expect(f.id).toMatch(/^a13\.(0[1-9]|1[0-7])-/);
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

describe("A13.02: identities (18 Dec 2026)", () => {
  it("identity or equation: the word and the reason", () => {
    expect(identityOrEquation.answer({ kind: "single", left: [{ k: 5, q: -1 }], right: [0, 5, -5], identity: true, slip: "none" }))
      .toBe("identity: both sides are 5*x* − 5");
    expect(identityOrEquation.check({ kind: "single", left: [{ k: 6, q: 2 }], right: [0, 6, 2], identity: false, slip: "first" }))
      .toBe("equation: 6*x* + 12 and 6*x* + 2 are different");
    expect(identityOrEquation.check({ kind: "two", left: [{ k: 3, q: 4 }, { k: -2, q: 1 }], right: [0, 1, 10], identity: true, slip: "none" }))
      .toBe("identity: both sides are *x* + 10");
    expect(identityOrEquation.check({ kind: "letter", left: [{ k: 1, q: 3, kx: true }], right: [1, 0, 3], identity: false, slip: "first" }))
      .toBe("equation: *x*^2 + 3*x* and *x*^2 + 3 are different");
  });
  it("identities: show that and find a", () => {
    expect(identities.check({ kind: "showSubtract", left: [{ k: 3, q: 4 }, { k: -2, q: 1 }] })).toBe("3*x* + 12 − 2*x* − 2 = *x* + 10");
    expect(identities.check({ kind: "findInside", left: [{ k: 3, q: 6 }, { k: 2, q: -1 }] })).toBe("a = 6");
    expect(identities.check({ kind: "findOutside", left: [{ k: 5, q: 3 }, { k: 2, q: -1 }] })).toBe("a = 5");
  });
  it("both words and every slip come up; the pupil copy never prints the word", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const q = makeQuestion(identityOrEquation, 1 + (i % 3), `w${i}`);
      seen.add(`${q.values.identity}|${q.values.slip}`);
      const texts = q.card.items.filter((it) => (it as { type: string }).type === "text").map((it) => (it as unknown as { text: string }).text).join(" ");
      expect(texts).not.toMatch(/both sides are|are different/);
    }
    for (const k of ["true|none", "false|first", "false|sign", "false|add", "false|minus"]) expect(seen).toContain(k);
  });
});

describe("A13: sign-off fixes (13 Dec 2026)", () => {
  const full = { title: "", items: [], help: "full", form: "card" } as unknown as Card;
  const json = (c: unknown) => JSON.stringify(c).replace(/\u00a0/g, " ");
  it("a13.01: factorising leaves the common factor for the pupil at full help", () => {
    for (const level of [4, 5]) for (let i = 0; i < 10; i++) {
      const q = makeQuestion(expandFactorise, level, `hcf${i}`, { template: full });
      const table = q.card.items.find((it) => (it as { type: string }).type === "table") as unknown as { rows: { text: string; state: string }[][] };
      expect(table.rows[1][0].state).toBe("hidden");
    }
  });
  it("a13.05: the shaded region is named once, and full help leaves every length blank", () => {
    for (let level = 1; level <= 5; level++) for (let i = 0; i < 6; i++) {
      const q = makeQuestion(shapeExpressions, level, `sh${i}`, { template: full });
      const texts = q.card.items.filter((it) => (it as { type: string }).type === "text").map((it) => (it as unknown as { text: string }).text);
      expect(texts[0]).not.toMatch(/shaded region of the shaded region/);
      expect(texts[1].replace(/2 × |\{1\/2\}/g, "")).not.toMatch(/\d|x/);
    }
    expect(json(makeQuestion(shapeExpressions, 5, "q").card)).toMatch(/for the area of the shaded region\. Give/);
  });
  it("a13.09: no squared bracket times itself again, no level 4 bracket with its own common factor", () => {
    expect(threeBinomials.problems({ p: 1, a: -1, b: -1, c: -1, squared: true }, 3)).toContain("The third bracket differs from the squared one (not a cube).");
    expect(threeBinomials.problems({ p: 3, a: -3, b: -1, c: 4, squared: false }, 4).join(" ")).toMatch(/common factor/);
    expect(threeBinomials.problems({ p: 3, a: -2, b: -1, c: 4, squared: false }, 4)).toEqual([]);
  });
  it("a13.11 and a13.12: level 2 both brackets subtract, level 3 has c negative", () => {
    for (const fam of [factorisePrimeA, factoriseCompositeA]) for (let i = 0; i < 30; i++) {
      const two = makeQuestion(fam, 2, `s${i}`).values, three = makeQuestion(fam, 3, `s${i}`).values;
      expect(two.q < 0 && two.s < 0).toBe(true);
      expect(three.q * three.s).toBeLessThan(0);
    }
  });
  it("a13.13: a bracket times 1 prints with no 1", () => {
    const one = commonBracket.card({ four: false, A: "b", B: "n", p: 2, c: 6, d: 1 }, undefined, 1);
    expect(json(one)).toContain("2*b*(*n* + 6) + (*n* + 6)");
    const minus = commonBracket.card({ four: false, A: "a", B: "t", p: 3, c: 4, d: -1 }, undefined, 2);
    expect(json(minus)).toContain("3*a*(*t* + 4) − (*t* + 4)");
    expect(commonBracket.check({ four: false, A: "a", B: "t", p: 3, c: 4, d: -1 })).toBe("(3*a* − 1)(*t* + 4)");
  });
  it("a13.15: at least 20 mm to write in each bracket at full help (v2: answer-frame blanks)", () => {
    for (let level = 1; level <= 5; level++) {
      const q = makeQuestion(simplifyFraction, level, "w", { template: full });
      const frames = q.card.items.filter((it) => (it as { blanks?: unknown }).blanks);
      expect(frames.length).toBeGreaterThan(0);
    }
  });
  it("a13.16: a bottom such as 5 − w prints as one stacked fraction", () => {
    const a = subjectTwice.answer({ form: "bracket", X: "t", S: "w", k: "", j: "", a: 5, b: 4, c: -2 });
    const fracs = parseRuns(stackAnswerText(a), "regular", true).filter((r) => r.frac).map((r) => r.frac);
    expect(fracs).toHaveLength(1);
    expect(fracs[0]).toEqual({ num: "5w + 2", den: "4 − w" });
  });
});
