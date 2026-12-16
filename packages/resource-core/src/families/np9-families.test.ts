import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { frac } from "../engine/fraction";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { divideMixed, mixedCalculate, reciprocal } from "./np9-fractions";
import { fractionMean, fractionShape } from "./np9-problems";
import { formSentence, fromParts, mixedText } from "./np9-helpers";
import { FAMILIES } from "./index";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level (from 3,000 seeds), highest share of one answer].
const FAMILIES_UNDER_TEST: [QuestionFamily<unknown>, number[], number][] = [
  [mixedCalculate as QuestionFamily<unknown>, [1500, 1500, 700], 0.03],
  [reciprocal as QuestionFamily<unknown>, [90, 250, 190], 0.05],
  [divideMixed as QuestionFamily<unknown>, [450, 700, 150, 900, 700, 130], 0.2],
  [fractionShape as QuestionFamily<unknown>, [900, 1000, 900, 1000], 0.08],
  [fractionMean as QuestionFamily<unknown>, [80, 1500, 1500], 0.12],
];
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).flatMap((help) => (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card));
const texts = (card: Card) => card.items.filter((i) => i.type === "text").map((i) => (i as unknown as { text: string }).text).join(" ").replace(/\u00a0/g, " ");

describe.each(FAMILIES_UNDER_TEST.map(([f, d, s]) => [f.id, f, d, s] as const))("%s", (_id, fam, distinct, share) => {
  it("is registered", () => {
    expect(FAMILIES[fam.id]).toBe(fam);
    expect(fam.levels.map((l) => l.level)).toEqual(distinct.map((_, i) => i + 1));
  });

  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct, `${fam.id} level ${l.level}`).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share, `${fam.id} level ${l.level}`).toBeLessThan(share);
    }
  }, 300_000);

  it("cards are valid and fit a half-width column at printed size in every help and form", () => {
    for (let i = 0; i < 40; i++) {
      for (const template of TEMPLATES) {
        const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
        { const p = cardSchema.safeParse(q.card); expect(p.success, JSON.stringify([q.card, p.error?.issues])).toBe(true); }
        expect(cardFit(q.card, fam.columns ?? 2).issues, JSON.stringify(q.card)).toEqual([]);
        expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|Infinity|—|\.\d*0{4,}\d/);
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

  it("the answer line is last and hidden", () => {
    for (const template of TEMPLATES)
      for (const l of fam.levels)
        for (let i = 0; i < 10; i++) {
          const q = makeQuestion(fam, l.level, `hide${i}`, { template });
          const last = q.card.items.at(-1) as unknown as { type: string; answer: string; given?: boolean };
          expect(last.type).toBe("answerLine");
          expect(last.answer).toBe(q.answer);
          expect(last.given).toBeUndefined();
        }
  });

  it("a set of 6 repeats nothing; review sheets (10 seeds) and blind sheets (5) repeat nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
    for (const l of fam.levels)
      for (const [prefix, per] of [["sheet", 10], ["blind", 5]] as const) {
        const keys = Array.from({ length: per }, (_, i) => fam.key(makeQuestion(fam, l.level, `${prefix}-${l.level}-${i + 1}`).values));
        expect(new Set(keys).size, `${fam.id} level ${l.level} ${prefix}`).toBe(per);
      }
  });

  it("refuses an unknown help or form", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], help: "some" } as unknown as Card })).toThrow();
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], form: "list" } as unknown as Card })).toThrow();
  });

  it("every answer is in its simplest form and says which form it takes", () => {
    for (const l of fam.levels)
      for (let i = 0; i < 200; i++) {
        const q = makeQuestion(fam, l.level, `form${i}`);
        expect(q.answer).toMatch(/^(\d+|\d*\{\d+\/\d+\})$/);
        const m = q.answer.match(/\{(\d+)\/(\d+)\}/);
        if (m && fam !== reciprocal) expect(Number(m[1])).toBeLessThan(Number(m[2]));
        const t = texts(q.card);
        if (fam !== reciprocal && !(fam === divideMixed && l.level === 6)) expect(t).toMatch(/simplest form\.$/);
        if (/\d\{/.test(q.answer)) expect(t).toMatch(/as a mixed number/);
      }
  });
});

describe("NP9 helpers and hand-worked answers", () => {
  it("write mixed numbers and simplest forms", () => {
    expect(mixedText(frac(7, 3))).toBe("2{1/3}");
    expect(mixedText(frac(3, 4))).toBe("{3/4}");
    expect(mixedText(frac(8, 4))).toBe("2");
    expect(fromParts(18, 8)).toBe("2{1/4}");
    expect(fromParts(6, 8)).toBe("{3/4}");
    expect(formSentence(frac(7, 3))).toMatch(/mixed number/);
    expect(formSentence(frac(2, 3))).not.toMatch(/mixed number/);
  });
  it("divides by multiplying by the reciprocal", () => {
    const m = (w: number, n: number, d: number) => ({ w, n, d });
    // 2 1/4 ÷ 1 2/3 = 9/4 × 3/5 = 27/20 = 1 7/20.
    expect(divideMixed.answer({ level: 3, a: m(2, 1, 4), b: m(1, 2, 3), who: 0, ctx: 0 })).toBe("1{7/20}");
    // 3 3/4 ÷ 1 1/4 = 15/4 × 4/5 = 3.
    expect(divideMixed.answer({ level: 4, a: m(3, 3, 4), b: m(1, 1, 4), who: 0, ctx: 0 })).toBe("3");
    // 6 pieces of 1 1/4 m: 7 1/2 ÷ 1 1/4 = 6.
    const q = divideMixed.card({ level: 6, a: m(6, 0, 1), b: m(1, 1, 4), who: 0, ctx: 0 });
    expect(texts(q)).toContain("A roll of ribbon is 7{1/2} m long. It is cut into pieces that are each 1{1/4} m long.");
    expect(divideMixed.answer({ level: 6, a: m(6, 0, 1), b: m(1, 1, 4), who: 0, ctx: 0 })).toBe("6");
    // Work backwards: a number × 1 1/2 = 3 3/4, so the number is 2 1/2.
    expect(texts(divideMixed.card({ level: 5, a: m(2, 1, 2), b: m(1, 1, 2), who: 0, ctx: 0 }))).toContain("multiplies a number by 1{1/2}. The answer is 3{3/4}.");
  });
  it("adds, subtracts and multiplies mixed numbers; reciprocals", () => {
    const m = (w: number, n: number, d: number) => ({ w, n, d });
    expect(mixedCalculate.answer({ level: 1, a: m(2, 1, 3), b: m(1, 3, 4) })).toBe("4{1/12}");
    expect(mixedCalculate.answer({ level: 2, a: m(4, 1, 6), b: m(1, 3, 4) })).toBe("2{5/12}");
    expect(mixedCalculate.answer({ level: 3, a: m(1, 1, 2), b: m(2, 2, 3) })).toBe("4");
    expect(reciprocal.answer({ level: 3, p: 0, q: 0, m: m(2, 3, 4) })).toBe("{4/11}");
    expect(reciprocal.answer({ level: 2, p: 0, q: 0, m: m(2, 3, 4) })).toBe("{11/4}");
    expect(reciprocal.answer({ level: 1, p: 4, q: 1, m: m(0, 0, 1) })).toBe("{1/4}");
  });
  it("perimeter, area, sides and means", () => {
    const m = (w: number, n: number, d: number) => ({ w, n, d });
    const rug = { shape: 2, l: m(2, 1, 4), w: m(1, 1, 2) };
    expect(fractionShape.answer({ level: 1, ...rug })).toBe("7{1/2}");
    expect(fractionShape.answer({ level: 2, ...rug })).toBe("3{3/8}");
    expect(fractionShape.answer({ level: 3, ...rug })).toBe("1{1/2}");
    expect(fractionShape.answer({ level: 4, ...rug })).toBe("1{1/2}");
    expect(fractionMean.answer({ level: 1, thing: -1, vals: [m(0, 1, 2), m(0, 3, 4)] })).toBe("{5/8}");
    expect(fractionMean.answer({ level: 3, thing: 0, vals: [m(1, 1, 2), m(2, 1, 4), m(3, 3, 4)] })).toBe("3{3/4}");
    const card = fractionShape.card({ level: 3, ...rug });
    expect(texts(card)).toContain("Its area is 3{3/8} m².");
  });
});
