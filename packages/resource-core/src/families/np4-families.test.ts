import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { fractionNumberLine, fractionShaded, shadeFraction } from "./np4-pictures";
import { equivalent, fractionOf, mixedImproper, simplify } from "./np4-fractions";
import { decimalFraction, fifthsQuarters, tenthsHundredths, terminating } from "./np4-decimals";
import { orderMixed, orderNumbers, orderSameFamily, orderUnrelated, type Num } from "./np4-order";
import { mixedText, shortDivision } from "./np4-helpers";
import { FAMILIES } from "./index";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const fam = (f: unknown) => f as QuestionFamily<unknown>;
// [family, fewest distinct questions a level (from 3,000 seeds), highest share of one answer].
const UNDER_TEST: [QuestionFamily<unknown>, number[], number][] = [
  [fam(fractionShaded), [400, 1800, 2000], 0.15],
  [fam(shadeFraction), [70, 31, 34], 0.15],
  [fam(fractionNumberLine), [21, 24, 30], 0.2],
  [fam(equivalent), [150, 380, 2700, 360], 0.15],
  [fam(simplify), [80, 340, 440], 0.1],
  [fam(mixedImproper), [100, 100, 650, 900], 0.15],
  [fam(fractionOf), [880, 1550, 430, 670], 0.1],
  [fam(tenthsHundredths), [75, 115, 22, 1050], 0.13],
  [fam(fifthsQuarters), [14, 120, 54], 0.15],
  [fam(terminating), [44, 520, 290], 0.62],
  [fam(decimalFraction), [20, 28, 280, 130], 0.1],
  [fam(orderSameFamily), [2400, 380, 2500], 0.15],
  [fam(orderUnrelated), [360, 1000, 2600], 0.56],
  [fam(orderMixed), [1800, 2800, 2800], 0.45],
  [fam(orderNumbers), [2800, 2800, 2800], 0.05],
];
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).flatMap((help) => (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card));
const STARTER = { title: "", items: [], help: "none", starter: true } as unknown as Card;
const texts = (card: Card) => card.items.filter((i) => i.type === "text").map((i) => (i as unknown as { text: string }).text).join(" ").replace(/\u00a0/g, " ");

describe.each(UNDER_TEST.map(([f, d, s]) => [f.id, f, d, s] as const))("%s", (_id, f, distinct, share) => {
  it("is registered", () => {
    expect(FAMILIES[f.id]).toBe(f);
    expect(f.levels.map((l) => l.level)).toEqual(distinct.map((_, i) => i + 1));
  });

  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of f.levels) {
      const r = sampleFamily(f, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      // The floors are counts from 3,000 seeds; fewer samples (FAMILY_SAMPLES) see fewer of a big level's questions.
      expect(r.distinct, `${f.id} level ${l.level}`).toBeGreaterThanOrEqual(Math.min(distinct[l.level - 1], Math.floor((SAMPLES * distinct[l.level - 1]) / 3000 / 2) || 1));
      expect(r.topAnswer.share, `${f.id} level ${l.level}`).toBeLessThan(share);
      for (const [name, counts] of Object.entries(r.features)) expect(Object.keys(counts).length, `${f.id} level ${l.level} feature ${name}`).toBeGreaterThan(0);
    }
  }, 600_000);

  it("200 cards a level are valid and fit a half-width column at printed size", () => {
    for (const l of f.levels)
      for (let i = 0; i < 200; i++) {
        const q = makeQuestion(f, l.level, `fit${i}`);
        const p = cardSchema.safeParse(q.card);
        expect(p.success, JSON.stringify([q.card, p.error?.issues])).toBe(true);
        expect(cardFit(q.card, f.columns ?? 2).issues, JSON.stringify(q.card)).toEqual([]);
        expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|Infinity|—|\.\d*0{4,}\d/);
      }
  }, 600_000);

  it("every help, form and the starter form make valid cards that fit", () => {
    for (let i = 0; i < 12; i++)
      for (const template of [...TEMPLATES, STARTER]) {
        const q = makeQuestion(f, 1 + (i % f.levels.length), `form${i}`, { template });
        const p = cardSchema.safeParse(q.card);
        expect(p.success, JSON.stringify([q.card, p.error?.issues])).toBe(true);
        expect(cardFit(q.card, f.columns ?? 2).issues, JSON.stringify(q.card)).toEqual([]);
      }
  }, 600_000);

  it("help, form and the starter form never change the question or its answer", () => {
    for (let i = 0; i < 20; i++) {
      const level = 1 + (i % f.levels.length);
      const made = [...TEMPLATES, STARTER].map((template) => makeQuestion(f, level, `same${i}`, { template }));
      expect(new Set(made.map((q) => f.key(q.values))).size).toBe(1);
      expect(new Set(made.map((q) => q.answer)).size).toBe(1);
    }
  });

  it("a set of 6 repeats nothing; review sheets (10 seeds) and blind sheets (5) of the big levels repeat nothing", () => {
    const set = makeSet(f, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % f.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => f.key(q.values))).size).toBe(6);
    // A level of a few dozen questions (shade a fraction of a grid) can meet one twice among 10 random seeds.
    for (const l of f.levels.filter((x) => distinct[x.level - 1] >= 1000))
      for (const [prefix, per] of [["sheet", 10], ["blind", 5]] as const) {
        const keys = Array.from({ length: per }, (_, i) => f.key(makeQuestion(f, l.level, `${prefix}-${l.level}-${i + 1}`).values));
        expect(new Set(keys).size, `${f.id} level ${l.level} ${prefix}`).toBe(per);
      }
  });

  it("refuses an unknown help or form", () => {
    expect(() => makeQuestion(f, 1, "x", { template: { title: "", items: [], help: "some" } as unknown as Card })).toThrow();
    expect(() => makeQuestion(f, 1, "x", { template: { title: "", items: [], form: "list" } as unknown as Card })).toThrow();
  });

  it("hides every answer from the pupil copy", () => {
    for (const l of f.levels) {
      const q = makeQuestion(f, l.level, "hide");
      for (const item of q.card.items as unknown as { type: string; given?: boolean }[]) expect(item.given).toBeUndefined();
    }
  });
});

describe("NP4 hand-worked answers", () => {
  it("helpers", () => {
    expect(mixedText(17, 5)).toBe("3{2/5}");
    expect(mixedText(6, 8)).toBe("{3/4}");
    expect(shortDivision(7, 40)).toBe("0.175");
    expect(shortDivision(1, 3)).toBeNull();
  });
  it("pictures", () => {
    const grid = { kind: "grid" as const, rows: 4, cols: 4 };
    // 11 of 16 squares shaded: {5/16} is not shaded (never simplified at NP4.01).
    expect(fractionShaded.answer({ level: 3, shape: grid, shaded: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] })).toBe("{5/16}");
    expect(fractionShaded.check({ level: 3, shape: grid, shaded: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] })).toBe("{5/16}");
    // June 2023 1F Q2: 3 of a decagon's 10 triangles.
    expect(fractionShaded.answer({ level: 1, shape: { kind: "polygon", rows: 1, cols: 10 }, shaded: [4, 5, 6] })).toBe("{3/10}");
    // Mock Set 6 2F Q3: shade {1/5} of a 4 by 5 grid.
    expect(shadeFraction.answer({ level: 2, shape: { kind: "grid", rows: 4, cols: 5 }, p: 1, q: 5 })).toBe("4 of the 20 squares");
    expect(fractionNumberLine.check({ level: 1, d: 5, k: 3 })).toBe("{3/5}");
  });
  it("fractions", () => {
    expect(equivalent.answer({ level: 1, a: 2, b: 3, m: 4, missing: "top", list: [], wrong: -1, c: 0, e: 0 })).toBe("{8/12}");
    expect(equivalent.answer({ level: 2, a: 3, b: 5, m: 4, missing: "bottom", list: [], wrong: -1, c: 0, e: 0 })).toBe("20");
    expect(equivalent.answer({ level: 4, a: 2, b: 3, m: 1, missing: "top", list: [], wrong: -1, c: 3, e: 4 })).toBe("{8/12} and {9/12}");
    // June 2018 1F Q4: {3/9} is not equivalent to {1/4}.
    expect(equivalent.check({ level: 3, a: 1, b: 4, m: 1, missing: "top", list: [[4, 16], [2, 8], [15, 60], [3, 9]], wrong: 3, c: 0, e: 0 })).toBe("{3/9}");
    // Nov 2019 1F Q4: {28/70} = {2/5}.
    expect(simplify.answer({ level: 2, a: 2, b: 5, h: 14, part: 1, who: 0 })).toBe("{2/5}");
    expect(simplify.check({ level: 2, a: 2, b: 5, h: 14, part: 1, who: 0 })).toBe("{2/5}");
    expect(mixedImproper.answer({ level: 1, w: 2, n: 3, d: 4, hide: "improper" })).toBe("{11/4}");
    expect(mixedImproper.answer({ level: 2, w: 3, n: 2, d: 5, hide: "whole" })).toBe("3{2/5}");
    // June 2026 3F Q10: 180 of 300 is {3/5}; June 2022 3F Q12: 60 m of 1000 m is {3/50}.
    expect(fractionOf.answer({ level: 2, p: 180, q: 300, ctx: 0, wholes: 1 })).toBe("{3/5}");
    expect(fractionOf.answer({ level: 2, p: 60, q: 1000, ctx: 0, wholes: 1 })).toBe("{3/50}");
    expect(fractionOf.answer({ level: 3, p: 45, q: 0, ctx: 0, wholes: 2 })).toBe("{3/8}");
    expect(texts(fractionOf.card({ level: 3, p: 45, q: 0, ctx: 0, wholes: 2 }))).toContain("Write 45 minutes as a fraction of 2 hours.");
  });
  it("decimals", () => {
    expect(tenthsHundredths.answer({ level: 3, u: 3, dp: 2, to: "decimal" })).toBe("0.03");
    expect(tenthsHundredths.answer({ level: 2, u: 37, dp: 2, to: "fraction" })).toBe("{37/100}");
    expect(fifthsQuarters.answer({ level: 3, w: 1, n: 3, d: 4, to: "decimal" })).toBe("1.75");
    expect(fifthsQuarters.answer({ level: 3, w: 2, n: 3, d: 5, to: "fraction" })).toBe("{13/5}");
    expect(terminating.answer({ level: 2, n: 7, d: 40 })).toBe("terminating");
    expect(terminating.answer({ level: 3, n: 3, d: 12 })).toBe("terminating");
    expect(terminating.check({ level: 3, n: 3, d: 12 })).toBe("terminating");
    expect(terminating.answer({ level: 1, n: 5, d: 6 })).toBe("recurring");
    expect(decimalFraction.answer({ level: 1, u: 42, dp: 2 })).toBe("{21/50}");
    expect(decimalFraction.check({ level: 3, u: 45, dp: 3 })).toBe("{9/200}");
    expect(decimalFraction.answer({ level: 4, u: 235, dp: 2 })).toBe("2{7/20}");
    // Sign-off review 19 Dec 2026: over 100 the place-value table always has the 0.01 column ({50/100} is 0.5, not 0.05).
    const table = tenthsHundredths.card({ level: 3, u: 50, dp: 2, to: "decimal" }).items.find((i) => i.type === "table") as unknown as { columns: string[] };
    expect(table.columns).toEqual(["1", ".", "0.1", "0.01"]);
    // The reason has ruled answer lines (two), not just working space.
    const reason = terminating.card({ level: 3, n: 9, d: 12 }).items.filter((i) => i.type === "answerLine") as unknown as { answer: string }[];
    expect(reason.map((l) => l.answer)).toEqual(["{9/12} = {3/4},  4 = 2 × 2", "Only 2s and 5s, so it terminates."]);
  });
  it("ordering", () => {
    const f = (n: number, d: number): Num => ({ kind: "frac", n, d });
    // June 2019 1F Q8.
    const xs = [f(1, 3), f(3, 4), f(1, 4), f(7, 12), f(1, 2)];
    expect(orderSameFamily.answer({ level: 3, xs, way: "up" })).toBe("{1/4},   {1/3},   {1/2},   {7/12},   {3/4}");
    expect(orderSameFamily.check({ level: 3, xs, way: "up" })).toBe("{1/4},   {1/3},   {1/2},   {7/12},   {3/4}");
    expect(orderUnrelated.answer({ level: 1, xs: [f(2, 3), f(3, 5)], way: "up" })).toBe(">");
    expect(orderMixed.answer({ level: 1, xs: [{ kind: "mixed", w: 2, n: 1, d: 4 }, f(9, 4)], way: "up" })).toBe("=");
    const mixed: Num[] = [{ kind: "dec", u: -7, dp: 1 }, f(-3, 4), { kind: "int", v: 1 }, { kind: "mixed", w: 1, n: 1, d: 2, neg: true }, { kind: "dec", u: 35, dp: 2 }];
    expect(orderNumbers.answer({ level: 3, xs: mixed, way: "up" })).toBe("−1{1/2},   −{3/4},   −0.7,   0.35,   1");
    // Sign-off review 19 Dec 2026: a working blank beside each number the help says to rewrite, its value hidden.
    const blanks = (c: Card) => (c.items.filter((i) => i.type === "answerLine" && (i as unknown as { prefix: string }).prefix.endsWith("=")) as unknown as { prefix: string; answer: string }[]).map((l) => `${l.prefix} ${l.answer}`);
    expect(blanks(orderSameFamily.card({ level: 2, xs: [f(1, 4), f(3, 16)], way: "down" }))).toEqual(["{1/4} = {4/16}", "{3/16} = {3/16}"]);
    expect(blanks(orderUnrelated.card({ level: 1, xs: [f(2, 3), f(3, 5)], way: "up" }))).toEqual(["{2/3} = {10/15}", "{3/5} = {9/15}"]);
    expect(blanks(orderMixed.card({ level: 1, xs: [{ kind: "mixed", w: 2, n: 1, d: 4 }, f(13, 5)], way: "up" }))).toEqual(["{13/5} = 2{3/5}"]);
    expect(blanks(orderNumbers.card({ level: 3, xs: mixed, way: "up" }))).toEqual(["−{3/4} = −0.75", "−1{1/2} = −1.5"]);
    expect(texts(orderNumbers.card({ level: 1, xs: [f(1, 4), { kind: "dec", u: 3, dp: 1 }], way: "up" }))).not.toContain("mixed");
  });
});
