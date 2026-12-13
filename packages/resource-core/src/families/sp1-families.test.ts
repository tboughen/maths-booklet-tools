import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { SP1_LISTS, sp103Range, sp104Mean, sp105Mode, sp106Median, _test as lists } from "./sp1-lists";
import { SP1_TABLES, sp107FrequencyTable, sp108MeanFrequency, sp109ModeFrequency, sp112MedianFrequency } from "./sp1-tables";
import { SP1_COMPARE, sp110RangeSpread, sp111CompareData } from "./sp1-compare";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const ALL = [...SP1_LISTS, ...SP1_TABLES, ...SP1_COMPARE] as QuestionFamily<unknown>[];
// [family, fewest distinct questions a level (of 3,000), highest share of one answer].
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [sp103Range as QuestionFamily<unknown>, [2500, 2500, 2500, 2500, 1500], 0.2],
  [sp104Mean as QuestionFamily<unknown>, [2500, 2500, 2500, 2500, 1200], 0.2],
  [sp105Mode as QuestionFamily<unknown>, [2500, 2500, 2500], 0.2],
  [sp106Median as QuestionFamily<unknown>, [2500, 2500, 2500, 2500, 2500], 0.2],
  [sp107FrequencyTable as QuestionFamily<unknown>, [2500, 2500, 2500, 2500], 0.2],
  [sp108MeanFrequency as QuestionFamily<unknown>, [2500, 2500, 2000], 0.2],
  [sp109ModeFrequency as QuestionFamily<unknown>, [2500, 2500, 2500], 0.2],
  [sp112MedianFrequency as QuestionFamily<unknown>, [2500, 2500, 2000], 0.2],
  [sp110RangeSpread as QuestionFamily<unknown>, [2500, 2500, 2500], 0.2],
  [sp111CompareData as QuestionFamily<unknown>, [2000, 2500, 2500], 0.2],
];
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).map((help) => ({ title: "", items: [], help }) as unknown as Card);
const tpl = (help: string) => ({ title: "", items: [], help }) as unknown as Card;
const texts = (card: Card) => card.items.filter((i) => i.type === "text").map((i) => (i as unknown as { text: string }).text);

describe.each(FAMILIES.map(([f, d, s]) => [f.id, f, d, s] as const))("%s", (_id, fam, distinct, share) => {
  for (const l of fam.levels)
    it(`level ${l.level}: ${SAMPLES} samples keep the rules`, () => {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share).toBeLessThan(share);
    }, 300_000);

  it("cards are valid and fit at printed size in every help", () => {
    for (let i = 0; i < 24; i++) {
      for (const template of TEMPLATES) {
        const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
        const parsed = cardSchema.safeParse(q.card);
        expect(parsed.success, parsed.error?.issues[0]?.message).toBe(true);
        expect(cardFit(q.card, fam.columns ?? 2).issues).toEqual([]);
        expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|null|—/);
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

  it("refuses an unknown help", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: tpl("some") })).toThrow();
  });

  it("every question sentence ends with a full stop or question mark", () => {
    for (const l of fam.levels)
      for (let i = 0; i < 10; i++) {
        const card = makeQuestion(fam, l.level, `stop${i}`, { template: tpl("none") }).card;
        const words = texts(card).filter((t) => /^[A-Z(]/.test(t) && !/^[A-Z][a-z]*:\s/.test(t) && /\s/.test(t) && !t.includes(",   "));
        for (const t of words) expect(t, `${fam.id} ${l.level}`).toMatch(/[.?]$/);
      }
  });
});

describe("SP1: hand-worked answers", () => {
  it("has ten families with SP1 ids", () => {
    expect(ALL.map((f) => f.id)).toHaveLength(10);
    for (const f of ALL) expect(f.id).toMatch(/^sp1\.(03|04|05|06|07|08|09|10|11|12)-/);
  });
  it("range, mean, median and mode of small lists", () => {
    expect(sp103Range.answer({ ctx: "darts", xs: [12, 40, 7, 33, 19] })).toBe("33");
    expect(sp103Range.answer({ ctx: "temps", xs: [3, -2, 6, -3, 1, 0] })).toBe("9");
    expect(sp103Range.answer({ ctx: "jump", xs: [34, 41, 29, 52, 38] })).toBe("2.3");
    expect(sp103Range.check({ ctx: "marks", xs: [20, 35, 41, 28], missing: { ends: "big", range: 30, name: "Mia" } })).toBe("50");
    expect(sp104Mean.answer({ kind: "list", ctx: "goals", xs: [1, 2, 4, 3] })).toBe("2.5");
    expect(sp104Mean.check({ kind: "list", ctx: "jump", xs: [34, 41, 29, 52] })).toBe("3.9");
    expect(sp104Mean.answer({ kind: "missing", ctx: "marks", xs: [20, 30, 40, 50], mean: 35 })).toBe("50");
    expect(sp104Mean.check({ kind: "added", ctx: "marks", n: 4, mean: 30, mean2: 32 })).toBe("40");
    expect(sp105Mode.answer({ ctx: "goals", xs: [2, 1, 3, 1, 2, 4] })).toBe("1 and 2");
    expect(sp105Mode.check({ ctx: "goals", xs: [2, 1, 3, 0, 5, 4] })).toBe("No mode");
    expect(sp106Median.answer({ ctx: "darts", xs: [12, 40, 7, 33, 19, 25] })).toBe("22");
    expect(sp106Median.check({ ctx: "temps", xs: [-3, 2, -1, 4] })).toBe("0.5");
    expect(lists.medianByCrossing([1, 2, 3, 4], 0)).toEqual(lists.medianByPosition([4, 3, 2, 1], 0));
  });
  it("frequency tables: total, mean, mode and median", () => {
    // Pets 0..4 with frequencies 3, 5, 4, 2, 1: 15 students, 0 + 5 + 8 + 6 + 4 = 23 pets.
    const pets = { ctx: "pets", f: [3, 5, 4, 2, 1], name: "Kai" };
    expect(sp108MeanFrequency.answer({ ...pets, ask: "total" })).toBe("23");
    expect(sp108MeanFrequency.check({ ...pets, ask: "mean", f: [2, 2, 2, 2, 2] })).toBe("2");
    expect(sp112MedianFrequency.answer(pets)).toBe("1");
    expect(sp112MedianFrequency.check({ ...pets, f: [3, 5, 4, 2, 2] })).toBe("1.5");
    expect(sp109ModeFrequency.answer({ ...pets, form: "numbers" })).toBe("1");
    expect(sp109ModeFrequency.check({ ...pets, form: "more", extra: { row: 2, k: 3 } })).toBe("2");
    expect(sp107FrequencyTable.answer({ ...pets, kind: "missing", gap: 1 })).toBe("5");
    expect(sp107FrequencyTable.check({ ...pets, kind: "read", q: "more", a: 1, b: 0 })).toBe("7");
  });
  it("spread and comparing", () => {
    expect(sp110RangeSpread.answer({ kind: "table", ctx: "goals", f: [0, 3, 5, 4, 2, 1, 0] })).toBe("4");
    expect(sp110RangeSpread.answer({ kind: "pair", ctx: "darts", names: ["Amy", "Ben"], a: [20, 25, 30, 22, 28], b: [10, 45, 30, 22, 50] })).toBe("10,   40,   Amy");
    expect(sp111CompareData.answer({ kind: "summary", ctx: "runners", avg: "mean", stats: [[40, 12], [35, 20]] })).toBe("Year 8,   Year 7");
    expect(sp111CompareData.check({ kind: "outlier", ctx: "texts", xs: [5, 8, 6, 120, 11] })).toBe("30,   8,   Median");
  });
});

describe("SP1: nothing on a pupil copy gives the answer away", () => {
  it("the answer appears only as a hidden answer, never in the question text", () => {
    for (const f of [sp103Range, sp104Mean, sp106Median] as QuestionFamily<unknown>[])
      for (const l of f.levels)
        for (let i = 0; i < 40; i++) {
          const q = makeQuestion(f, l.level, `leak${i}`, { template: tpl("none") });
          const lead = texts(q.card).filter((t) => /^Work out|^Find|Mean =/.test(t));
          for (const t of lead) expect(t).not.toContain(q.answer);
        }
  });
  it("a review sheet level (10 seeds) and the blind sheet (5 seeds) repeat nothing", () => {
    for (const fam of ALL)
      for (const l of fam.levels)
        for (const [prefix, per] of [["sheet", 10], ["blind", 5]] as const) {
          const keys = Array.from({ length: per }, (_, i) => fam.key(makeQuestion(fam, l.level, `${prefix}-${l.level}-${i + 1}`).values));
          expect(new Set(keys).size, `${fam.id} level ${l.level} ${prefix}`).toBe(per);
        }
  });
});
