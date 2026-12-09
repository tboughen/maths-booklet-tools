import { describe, expect, it } from "vitest";
import { cardSchema } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { compareRows, countObjects, oneMoreLess, orderNumbers, readNumber, writeNumber } from "./elc1-numbers";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level, highest share of one answer]: small ranges make few questions by design.
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [readNumber as QuestionFamily<unknown>, [6, 11, 20], 0.2],
  [writeNumber as QuestionFamily<unknown>, [12, 22, 20], 0.15],
  [countObjects as QuestionFamily<unknown>, [25, 35, 50], 0.25],
  [orderNumbers as QuestionFamily<unknown>, [300, 800], 0.05],
  [oneMoreLess as QuestionFamily<unknown>, [20, 18], 0.15],
  [compareRows as QuestionFamily<unknown>, [300, 100], 0.25],
];

describe.each(FAMILIES)("%s", (fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share).toBeLessThan(share);
    }
  });

  it("cards are valid, never print a letter for a number, and fit at printed size", () => {
    for (let i = 0; i < 30; i++) {
      const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`);
      expect(cardSchema.safeParse(q.card).success).toBe(true);
      const texts = q.card.items.filter((x) => x.type === "text").map((x) => (x as { text: string }).text);
      for (const t of texts) {
        expect(t.split(/\s+/).length).toBeLessThanOrEqual(12);
        expect(t).not.toMatch(/\b[xyn]\b/);
      }
      const fit = cardFit(q.card, fam.columns ?? 2);
      expect(fit.issues).toEqual([]);
    }
  }, 120_000);

  it("a set of 6 repeats nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
  });
});

describe("ELC1 answers", () => {
  it("number words: the hard ones", () => {
    expect(writeNumber.answer({ n: 13, way: "word" })).toBe("thirteen");
    expect(writeNumber.answer({ n: 15, way: "word" })).toBe("fifteen");
    expect(writeNumber.answer({ n: 18, way: "word" })).toBe("eighteen");
    expect(writeNumber.answer({ n: 0, way: "word" })).toBe("zero");
    expect(writeNumber.answer({ n: 17, way: "digit" })).toBe("17");
  });
  it("order: four blanks, catches 12 before 5", () => {
    expect(orderNumbers.answer({ nums: [12, 5, 20, 9], way: "up" })).toBe("5, 9, 12, 20");
    const q = makeQuestion(orderNumbers, 2, "x");
    const frame = q.card.items.filter((x) => x.type === "answerLine") as unknown as { blanks: { answer: string }[] }[];
    expect(frame).toHaveLength(1);
    expect(frame[0].blanks.map((b) => b.answer).join(", ")).toBe(q.answer);
  });
  it("compare rows: a word or a number, never a letter", () => {
    expect(compareRows.answer({ top: 7, bottom: 4, pair: 0, ask: "howMany" })).toBe("3");
    expect(compareRows.answer({ top: 7, bottom: 4, pair: 0, ask: "fewer" })).toBe("counters");
    expect(compareRows.answer({ top: 4, bottom: 4, pair: 1, ask: "same" })).toBe("Yes");
  });
  it("one more than 10, one less than 1", () => {
    expect(oneMoreLess.answer({ n: 10, way: "more" })).toBe("11");
    expect(oneMoreLess.answer({ n: 1, way: "less" })).toBe("0");
  });
});
