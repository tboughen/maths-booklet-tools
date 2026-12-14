import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { NP14_CONVERT, np1400Compare, np1400Convert, ordinaryByPlaceValue, sfByPlaceValue } from "./np14-convert";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level (of 3,000), highest share of one answer].
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [np1400Convert as QuestionFamily<unknown>, [54, 1500, 1200, 1500, 1500], 0.04],
  [np1400Compare as QuestionFamily<unknown>, [400, 400, 800], 0.04],
];
const TEMPLATES: Card[] = [
  ...(["full", "frame", "none"] as const).flatMap((help) => (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card)),
  { title: "", items: [], help: "none", starter: true } as unknown as Card,
];
const tpl = (help: string) => ({ title: "", items: [], help }) as unknown as Card;
const texts = (card: Card) => card.items.filter((i) => i.type === "text").map((i) => (i as unknown as { text: string }).text);
const shown = (s: string) => s.replace(/ /g, " ");

describe.each(FAMILIES)("%s", (fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share).toBeLessThan(share);
    }
  }, 300_000);

  it("cards are valid and fit at printed size in every help, form and the starter form", () => {
    for (let i = 0; i < 40; i++) {
      for (const template of TEMPLATES) {
        const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
        { const p = cardSchema.safeParse(q.card); expect(p.success, JSON.stringify([q.card, p.error?.issues])).toBe(true); }
        expect(cardFit(q.card, fam.columns ?? 2).issues, JSON.stringify(q.card)).toEqual([]);
        expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|—|\d-\d|\^-/);
      }
    }
  }, 300_000);

  it("help and the starter form never change the question or its answer", () => {
    for (let i = 0; i < 20; i++) {
      const level = 1 + (i % fam.levels.length);
      const made = TEMPLATES.map((template) => makeQuestion(fam, level, `same${i}`, { template }));
      expect(new Set(made.map((q) => fam.key(q.values))).size).toBe(1);
      expect(new Set(made.map((q) => q.answer)).size).toBe(1);
    }
  });

  it("the answer line is last and hidden", () => {
    for (const help of ["full", "frame", "none"])
      for (const l of fam.levels)
        for (let i = 0; i < 20; i++) {
          const q = makeQuestion(fam, l.level, `hide${i}`, { template: tpl(help) });
          const last = q.card.items.at(-1) as unknown as { type: string; answer: string; given?: boolean };
          expect(last).toMatchObject({ type: "answerLine", answer: q.answer });
          expect(last.given).toBeUndefined();
        }
  });

  it("a set of 6 repeats nothing; review sheets (10 seeds) and blind sheets (5) repeat nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
    // np14.00-convert level 1 has only 72 questions (one digit, powers 2 to 9), so its sheet may repeat one.
    for (const l of fam.levels.filter((x) => !(fam === (np1400Convert as unknown) && x.level === 1)))
      for (const [prefix, per] of [["sheet", 10], ["blind", 5]] as const) {
        const keys = Array.from({ length: per }, (_, i) => fam.key(makeQuestion(fam, l.level, `${prefix}-${l.level}-${i + 1}`).values));
        expect(new Set(keys).size).toBe(per);
      }
  });

  it("refuses an unknown help or form", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], help: "some" } as unknown as Card })).toThrow();
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], form: "list" } as unknown as Card })).toThrow();
  });
});

describe("np14.00-convert: hand-worked answers", () => {
  it("has the two NP14.00 families", () => {
    expect(NP14_CONVERT.map((f) => f.id)).toEqual(["np14.00-convert", "np14.00-compare"]);
  });

  it("place value both ways", () => {
    expect(sfByPlaceValue("45600000")).toEqual({ a: "4.56", n: 7 });
    expect(sfByPlaceValue("0.00072")).toEqual({ a: "7.2", n: -4 });
    expect(sfByPlaceValue("3050000")).toEqual({ a: "3.05", n: 6 });
    expect(ordinaryByPlaceValue({ a: "6.4", n: 5 })).toBe("640000");
    expect(ordinaryByPlaceValue({ a: "5.9", n: -4 })).toBe("0.00059");
    expect(ordinaryByPlaceValue({ a: "4", n: -1 })).toBe("0.4");
  });

  it("the lesson's and Edexcel's cases", () => {
    const cases: [number, string, number, "to" | "from", string][] = [
      [1, "3", 5, "to", "3 × 10^5"],
      [2, "4.56", 7, "to", "4.56 × 10^7"],
      [2, "3.05", 6, "to", "3.05 × 10^6"],
      [3, "5.9", -4, "to", "5.9 × 10^{−4}"], // Nov 2019 1F Q22 (a): 0.000 59
      [4, "6.4", 5, "from", "640 000"], // June 2018 1F Q20 (a)
      [4, "7.2", -4, "from", "0.00072"],
      [4, "1.08", 9, "from", "1 080 000 000"],
    ];
    for (const [level, a, n, dir, want] of cases) {
      const v = { level, x: { a, n }, dir };
      expect(np1400Convert.problems(v, level)).toEqual([]);
      expect(shown(np1400Convert.answer(v))).toBe(want);
      expect(shown(np1400Convert.check(v))).toBe(want);
    }
  });

  it("the question names the ordinary number with thousands gaps", () => {
    const q = makeQuestion(np1400Convert, 2, "gap");
    expect(shown(texts(q.card)[0])).toMatch(/^Write \d{1,3}( \d{3})+ in standard form\.$/);
  });
});

describe("np14.00-compare: hand-worked answers", () => {
  it("bigger power wins, even with a smaller first number; same power compares first numbers", () => {
    const cases: [number, [string, number], [string, number], string][] = [
      [1, ["3", 5], ["9", 4], "3 × 10^5"], // NP14.01 check-in G
      [2, ["4", -3], ["8", -4], "4 × 10^{−3}"],
      [3, ["2.5", 6], ["7.1", 6], "7.1 × 10^6"],
    ];
    for (const [level, [a, n], [b, m], want] of cases) {
      const v = { level, x: { a, n }, y: { a: b, n: m } };
      expect(np1400Compare.problems(v, level)).toEqual([]);
      expect(shown(np1400Compare.answer(v))).toBe(want);
      expect(shown(np1400Compare.check(v))).toBe(want);
    }
  });
});
