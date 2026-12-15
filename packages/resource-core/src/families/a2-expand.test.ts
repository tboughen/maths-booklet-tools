import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { expandInteger, expandSimplify, expandTerm, type ExpandValues, type Term } from "./a2-expand";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level (of 3,000), highest share of one answer].
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [expandInteger as QuestionFamily<unknown>, [180, 750, 1600, 1600, 1800, 1300], 0.05],
  [expandSimplify as QuestionFamily<unknown>, [2000, 2100, 2300, 2300], 0.03],
  [expandTerm as QuestionFamily<unknown>, [110, 380, 1100, 1200, 1500], 0.08],
];
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).flatMap((help) =>
  (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card));

const n = (c: number): Term => ({ c, v: "" });
const t = (c: number, v: string): Term => ({ c, v });
const one = (out: Term, inside: Term[], tiles = false): ExpandValues => ({ tiles, pieces: [{ out, inside }] });

describe.each(FAMILIES)("%s", (fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share).toBeLessThan(share);
    }
  }, 300_000);

  it("cards are valid and fit at printed size in every help and form", () => {
    for (let i = 0; i < 30; i++) {
      for (const template of TEMPLATES) {
        const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
        expect(cardSchema.safeParse(q.card).success).toBe(true);
        expect(cardFit(q.card, fam.columns ?? 2).issues).toEqual([]);
        expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|Infinity|\b1\*[a-z]|\b0\*[a-z]|\^1\b|\+ −|− −/);
      }
    }
  }, 300_000);

  it("help and form never change the question or its answer", () => {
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

describe("the widest numbers each level allows fit", () => {
  const widest: [QuestionFamily<ExpandValues>, ExpandValues[]][] = [
    [expandInteger, [
      one(n(4), [t(1, "m"), n(6)], true),
      one(n(10), [t(1, "m"), n(10)]),
      one(n(9), [n(11), t(9, "m")]),
      one(n(8), [n(11), t(-9, "m")]),
      one(n(6), [t(6, "m"), t(-5, "n"), n(-9)]),
      one(n(-9), [t(5, "m"), n(-9)]),
    ]],
    [expandSimplify, [
      { tiles: false, pieces: [{ out: n(6), inside: [t(1, "m"), n(9)] }, { out: n(5), inside: [t(1, "m"), n(8)] }] },
      { tiles: false, pieces: [{ out: n(6), inside: [t(4, "m"), n(9)] }, { out: n(-12), inside: null }] },
      { tiles: false, pieces: [{ out: n(6), inside: [t(4, "m"), n(-9)] }, { out: n(5), inside: [t(3, "m"), n(-8)] }] },
      { tiles: false, pieces: [{ out: n(6), inside: [t(4, "m"), n(-9)] }, { out: n(-5), inside: [t(3, "m"), n(-8)] }] },
    ]],
    [expandTerm, [
      one(t(1, "m"), [t(1, "m"), n(12)]),
      one(t(1, "n"), [t(5, "m"), n(12)]),
      one(t(6, "m"), [t(3, "m"), n(10)]),
      one(t(6, "m"), [t(3, "n"), n(-10)]),
      { tiles: false, pieces: [{ out: t(1, "m"), inside: [t(1, "m"), n(-9)] }, { out: n(5), inside: [t(1, "m"), n(9)] }] },
    ]],
  ];
  it.each(widest)("%s", (fam, values) => {
    values.forEach((v, i) => {
      expect(fam.problems(v, i + 1)).toEqual([]);
      for (const template of TEMPLATES) expect(cardFit(fam.card(v, template, i + 1)).issues).toEqual([]);
    });
  });
});

describe("A2 expanding answers", () => {
  it("A2.01: an integer over a bracket, in the bracket's order", () => {
    expect(expandInteger.answer(one(n(3), [t(1, "x"), n(2)], true))).toBe("3*x* + 6");
    expect(expandInteger.answer(one(n(4), [n(3), t(2, "y")]))).toBe("12 + 8*y*");
    expect(expandInteger.answer(one(n(4), [n(5), t(-1, "x")]))).toBe("20 − 4*x*");
    expect(expandInteger.answer(one(n(3), [t(1, "a"), t(-2, "b"), n(4)]))).toBe("3*a* − 6*b* + 12");
    expect(expandInteger.answer(one(n(-3), [t(1, "x"), n(-4)]))).toBe("−3*x* + 12");
  });
  it("A2.01: expand and simplify collects like terms", () => {
    expect(expandSimplify.answer({ tiles: false, pieces: [{ out: n(3), inside: [t(1, "x"), n(2)] }, { out: n(2), inside: [t(1, "x"), n(1)] }] })).toBe("5*x* + 8");
    expect(expandSimplify.answer({ tiles: false, pieces: [{ out: n(5), inside: [t(1, "x"), n(2)] }, { out: n(-2), inside: [t(1, "x"), n(3)] }] })).toBe("3*x* + 4");
    expect(expandSimplify.answer({ tiles: false, pieces: [{ out: n(2), inside: [t(1, "x"), n(3)] }, { out: n(3), inside: [t(1, "x"), n(-2)] }] })).toBe("5*x*");
  });
  it("A2.04: a term over a bracket, letters in alphabetical order", () => {
    expect(expandTerm.answer(one(t(1, "x"), [t(1, "x"), n(3)]))).toBe("*x*^2 + 3*x*");
    expect(expandTerm.answer(one(t(1, "b"), [t(1, "a"), n(2)]))).toBe("*ab* + 2*b*");
    expect(expandTerm.answer(one(t(3, "y"), [t(2, "y"), n(-1)]))).toBe("6*y*^2 − 3*y*");
    expect(expandTerm.answer(one(t(1, "y"), [n(5), t(-1, "y")]))).toBe("5*y* − *y*^2");
    expect(expandTerm.answer({ tiles: false, pieces: [{ out: t(1, "x"), inside: [t(1, "x"), n(4)] }, { out: n(2), inside: [t(1, "x"), n(1)] }] })).toBe("*x*^2 + 6*x* + 2");
  });
  it("the check agrees by putting numbers in", () => {
    for (const fam of [expandInteger, expandSimplify, expandTerm])
      for (const l of fam.levels) for (let i = 0; i < 50; i++) {
        const q = makeQuestion(fam, l.level, `chk${i}`);
        expect(fam.check(q.values)).toBe(q.answer);
      }
  });
  it("level 1 of A2.01 draws one row of algebra tiles for each lot; the grid's products are hidden", () => {
    const c = expandInteger.card(one(n(3), [t(1, "x"), n(2)], true));
    const tiles = c.items.filter((i) => i.type === "diagram");
    expect(tiles).toHaveLength(3);
    const grid = c.items.find((i) => i.type === "table") as unknown as { rows: { state: string }[][] };
    expect(grid.rows[1].slice(1).every((cell) => cell.state === "hidden")).toBe(true);
    expect(grid.rows[0].slice(1).every((cell) => cell.state === "supplied")).toBe(true);
  });
});
