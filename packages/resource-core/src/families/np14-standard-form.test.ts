import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { NP14_STANDARD_FORM, columns, np1401AddSubtract, np1402Multiply, np1403Divide, ordinary, sfFromOrdinary, type SF } from "./np14-standard-form";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level (of 3,000), highest share of one answer].
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [np1401AddSubtract as QuestionFamily<unknown>, [2000, 2300, 2000, 2300], 0.03],
  [np1402Multiply as QuestionFamily<unknown>, [1800, 1800, 2400], 0.03],
  [np1403Divide as QuestionFamily<unknown>, [1500, 1500, 2400], 0.05],
];
const TEMPLATES: Card[] = [
  ...(["full", "frame", "none"] as const).flatMap((help) => (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card)),
  { title: "", items: [], help: "none", starter: true } as unknown as Card,
];
const tpl = (help: string) => ({ title: "", items: [], help }) as unknown as Card;
const texts = (card: Card) => card.items.filter((i) => i.type === "text").map((i) => (i as unknown as { text: string }).text);
const sf = (a: string, n: number): SF => ({ a, n });
const shown = (s: string) => s.replace(/\u00a0/g, " ");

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
    for (let i = 0; i < 30; i++) {
      for (const template of TEMPLATES) {
        const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
        expect(cardSchema.safeParse(q.card).success).toBe(true);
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

  it("the answer is never printed on the pupil copy: only in the hidden answer line", () => {
    for (const help of ["full", "frame", "none"])
      for (const l of fam.levels)
        for (let i = 0; i < 30; i++) {
          const q = makeQuestion(fam, l.level, `hide${i}`, { template: tpl(help) });
          const esc = q.answer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          for (const t of texts(q.card)) expect(t).not.toMatch(new RegExp(`(^|[^\\d.])${esc}`));
          const last = q.card.items.at(-1) as unknown as { type: string; answer: string; given?: boolean };
          expect(last).toMatchObject({ type: "answerLine", answer: q.answer });
          expect(last.given).toBeUndefined();
        }
  });

  it("a set of 6 repeats nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
  });

  it("a review sheet level (10 seeds) and the blind sheet (5 seeds) repeat nothing", () => {
    for (const l of fam.levels)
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

describe("NP14 standard form: hand-worked answers (the lessons' cards and Edexcel's)", () => {
  it("has three families with NP14.01 to .03 ids", () => {
    expect(NP14_STANDARD_FORM.map((f) => f.id)).toEqual(["np14.01-add-subtract", "np14.02-multiply", "np14.03-divide"]);
  });

  it("ordinary numbers, columns and standard form from the digits", () => {
    expect(ordinary(sf("5.3", 4))).toBe("53000");
    expect(ordinary(sf("6.7", -3))).toBe("0.0067");
    expect(ordinary(sf("4.6", 0))).toBe("4.6");
    expect(columns("620000", "48000", "-")).toBe("572000");
    expect(columns("0.0006", "0.000058", "+")).toBe("0.000658");
    expect(columns("0.072", "0.065", "-")).toBe("0.007");
    expect(sfFromOrdinary("0.007")).toEqual(sf("7", -3));
    expect(sfFromOrdinary("13000")).toEqual(sf("1.3", 4));
  });

  it("NP14.01: add and subtract", () => {
    const cases: [SF, "+" | "-", SF, string][] = [
      [sf("7", 3), "+", sf("6", 3), "1.3 × 10^4"], // Q3
      [sf("8", 5), "-", sf("3", 4), "7.7 × 10^5"], // Q4
      [sf("2.4", 4), "+", sf("9.6", 3), "3.36 × 10^4"], // Q5
      [sf("5.1", 6), "-", sf("4.3", 6), "8 × 10^5"], // Q6
      [sf("9", -3), "-", sf("4", -4), "8.6 × 10^{−3}"], // Q15
      [sf("8", -3), "+", sf("5", -3), "1.3 × 10^{−2}"], // Q16
      [sf("7.2", -2), "-", sf("6.5", -2), "7 × 10^{−3}"], // Q18
      [sf("4.2", 3), "+", sf("5.3", 2), "4.73 × 10^3"], // Nov 2021 3H Q3 (c)
    ];
    for (const [x, op, y, want] of cases) {
      const v = { level: 1, x, y, op };
      expect(shown(np1401AddSubtract.answer(v))).toBe(want);
      expect(shown(np1401AddSubtract.check(v))).toBe(want);
    }
    // June 2025 1H Q5: 5.7 × 10² + 9.8 × 10³ = 10 370 (four figures: the engine's own levels keep to three).
    expect(shown(np1401AddSubtract.check({ level: 2, x: sf("5.7", 2), y: sf("9.8", 3), op: "+" }))).toBe("1.037 × 10^4");
    expect(np1401AddSubtract.problems({ level: 2, x: sf("4.2", 3), y: sf("5.3", 2), op: "+" }, 2)).toEqual([]);
  });

  it("NP14.02: multiply", () => {
    const cases: [SF, SF, string][] = [
      [sf("3", 7), sf("3", 1), "9 × 10^8"], // Q5
      [sf("1.1", 5), sf("6", 5), "6.6 × 10^10"], // Q6
      [sf("6", 5), sf("3", 2), "1.8 × 10^8"], // Q14
      [sf("5", -2), sf("7", -4), "3.5 × 10^{−5}"], // Q16
      [sf("2.5", 6), sf("8", -2), "2 × 10^5"], // Q17
      [sf("4", 3), sf("6", -5), "2.4 × 10^{−1}"], // June 2022 1H Q4 (c)
      [sf("3", -7), sf("8", -6), "2.4 × 10^{−12}"], // Mock set 5 1H Q6 (c)
    ];
    for (const [x, y, want] of cases) {
      expect(shown(np1402Multiply.answer({ level: 3, x, y }))).toBe(want);
      expect(shown(np1402Multiply.check({ level: 3, x, y }))).toBe(want);
    }
    expect(np1402Multiply.problems({ level: 3, x: sf("4", 3), y: sf("6", -5) }, 3)).toEqual([]);
  });

  it("NP14.03: divide", () => {
    const cases: [SF, SF, string][] = [
      [sf("7.5", 9), sf("2.5", 3), "3 × 10^6"], // Q4
      [sf("6", 5), sf("2", 1), "3 × 10^4"], // Q5
      [sf("3", 9), sf("5", 2), "6 × 10^6"], // Q14
      [sf("6", -4), sf("3", 2), "2 × 10^{−6}"], // Q16
      [sf("1.2", -2), sf("4", -5), "3 × 10^2"], // Q17
      [sf("4.5", 6), sf("9", -2), "5 × 10^7"], // Q18
      [sf("2.52", 5), sf("4", -3), "6.3 × 10^7"], // June 2017 1H Q8 (b)
    ];
    for (const [x, y, want] of cases) {
      expect(shown(np1403Divide.answer({ level: 3, x, y }))).toBe(want);
      expect(shown(np1403Divide.check({ level: 3, x, y }))).toBe(want);
    }
    expect(np1403Divide.problems({ level: 3, x: sf("2.52", 5), y: sf("4", -3) }, 3)).toEqual([]);
  });

  it("help as the lessons' first Your turn cards: Q1 of NP14.01, NP14.02 and NP14.03", () => {
    const lines = (card: Card) => card.items.filter((i) => i.type === "answerLine").map((i) => { const l = i as unknown as { prefix: string; answer: string }; return [shown(l.prefix), shown(l.answer)]; });
    const add = np1401AddSubtract.card({ level: 1, x: sf("3", 3), y: sf("4", 3), op: "+" }, tpl("full"));
    expect(texts(add).map(shown)).toEqual(["Work out 3 × 10^3 + 4 × 10^3.", "Give your answer in standard form.", "**1** Ordinary numbers:", "3 × 10^3 = 3 000", "4 × 10^3 = 4 000", "**3** Write the answer in standard form."]);
    expect(lines(add)).toEqual([["**2** Add: 3 000 + 4 000 =", "7 000"], ["Answer:", "7 × 10^3"]]);
    const frame = np1401AddSubtract.card({ level: 1, x: sf("3", 3), y: sf("4", 3), op: "+" }, tpl("frame"));
    expect(lines(frame).slice(0, 3)).toEqual([["3 × 10^3 =", "3 000"], ["4 × 10^3 =", "4 000"], ["**2** Add:", "7 000"]]);
    const mul = np1402Multiply.card({ level: 1, x: sf("3", 2), y: sf("2", 4) }, tpl("full"));
    expect(lines(mul)).toEqual([["**1** Numbers: 3 × 2 =", "6"], ["**2** Indices: 2 + 4 =", "6"], ["Answer:", "6 × 10^6"]]);
    const neg = np1402Multiply.card({ level: 3, x: sf("6", 4), y: sf("3", -7) }, tpl("frame"));
    expect(lines(neg).slice(0, 2)).toEqual([["**1** Numbers:", "6 × 3 = 18"], ["**2** Indices:", "4 + (−7) = −3"]]);
    const div = np1403Divide.card({ level: 3, x: sf("8", 5), y: sf("2", -3) }, tpl("full"));
    expect(lines(div)).toEqual([["**1** Numbers: 8 ÷ 2 =", "4"], ["**2** Indices: 5 − (−3) =", "8"], ["Answer:", "4 × 10^8"]]);
    expect(texts(np1403Divide.card({ level: 2, x: sf("3", 9), y: sf("5", 2) }, tpl("full"), 2)).map(shown)).toContain("**3** Change to standard form.");
    expect(texts(np1402Multiply.card({ level: 1, x: sf("3", 2), y: sf("2", 4) }, { title: "", items: [], form: "part" } as unknown as Card)).map(shown)[0]).toBe("(3 × 10^2) × (2 × 10^4)");
  });
});
