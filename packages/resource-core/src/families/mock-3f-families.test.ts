/**
 * The families made for the June 2026 3F questions (Lights Out escape room, Foundation tier, December 2026): every
 * level keeps its rules over many seeds, both ways of working agree, cards are valid and fit at printed size, and
 * worked values come out as expected.
 */
import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { compareDiscounts, independentTree, isoscelesRatio, multiplyDividePowers, temperatureChange } from "./mock-3f-families";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 2_000);
// [family, fewest distinct questions a level, highest share of one answer].
const FAMILIES: [QuestionFamily<unknown>, number, number][] = [
  [temperatureChange as QuestionFamily<unknown>, 120, 0.12],
  [multiplyDividePowers as QuestionFamily<unknown>, 1000, 0.1],
  [compareDiscounts as QuestionFamily<unknown>, 1000, 0.04],
  [independentTree as QuestionFamily<unknown>, 40, 0.1],
  [isoscelesRatio as QuestionFamily<unknown>, 5, 0.3],
];
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).flatMap((help) => (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card));

describe.each(FAMILIES)("%s", (fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(Math.min(distinct, Math.floor((distinct * Math.min(SAMPLES, 2_000)) / 2_000)));
      expect(r.topAnswer.share).toBeLessThan(share);
    }
  }, 300_000);

  it("cards are valid and fit at printed size", () => {
    for (let i = 0; i < 12; i++) {
      for (const template of TEMPLATES) {
        const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
        expect(cardSchema.safeParse(q.card).success).toBe(true);
        expect(cardFit(q.card, fam.columns ?? 2).issues).toEqual([]);
        expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|Infinity/);
      }
    }
  }, 300_000);

  it("a set of 6 repeats nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
  });
});

describe("worked values", () => {
  it("counts a rise across zero", () => {
    expect(temperatureChange.answer({ level: 1, low: -7, high: 5 })).toBe("12");
  });
  it("adds and takes away powers", () => {
    expect(multiplyDividePowers.answer({ level: 1, base: 5, a: 7, b: 4, c: 3 })).toBe("5^8");
  });
  it("compares the sale prices, not the discounts", () => {
    // £120 with 1/4 off = £90; £100 with 15% off = £85: B is cheaper.
    expect(compareDiscounts.answer({ level: 1, a: 120, d: 4, b: 100, p: 15 })).toBe("Shop B: £85");
  });
  it("multiplies along the branches", () => {
    expect(independentTree.answer({ level: 1, p: 3, q: 6 })).toBe("0.18");
    expect(independentTree.answer({ level: 2, p: 3, q: 6 })).toBe("0.28");
  });
  it("shares 180° in m + n + n parts", () => {
    expect(isoscelesRatio.answer({ level: 1, m: 2, n: 5 })).toBe("30");
  });
});
