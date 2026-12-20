import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { findRule, nextMissingTerm, useRule } from "./a5-terms";
import { findNthTerm, isItATerm, nthTermTerms } from "./a5-nth-term";
import { fibonacci, specialSequences } from "./a5-special";
import { DESIGNS, growingPattern } from "./a5-patterns";
import { countOf } from "../../../pattern-core/src/index";
import { FAMILIES } from "./index";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const fam = (f: unknown) => f as QuestionFamily<unknown>;
// [family, fewest distinct questions a level (from 3,000 seeds), highest share of one answer].
const UNDER_TEST: [QuestionFamily<unknown>, number[], number][] = [
  [fam(nextMissingTerm), [550, 1250, 2000, 1500], 0.05],
  [fam(findRule), [2500, 480, 1350, 22], 0.4],
  [fam(useRule), [1000, 1900, 30, 220], 0.08],
  [fam(nthTermTerms), [120, 1900, 1400], 0.04],
  [fam(findNthTerm), [160, 75, 420, 180], 0.06],
  [fam(isItATerm), [2200, 2200, 2500, 2500], 0.01],
  [fam(specialSequences), [32, 38, 34], 0.15],
  [fam(fibonacci), [100, 140, 45, 450], 0.15],
  [fam(growingPattern), [30, 380, 450, 30], 0.15],
];
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).map((help) => ({ title: "", items: [], help }) as unknown as Card);
const STARTER = { title: "", items: [], help: "none", starter: true } as unknown as Card;

describe.each(UNDER_TEST.map(([f, d, s]) => [f.id, f, d, s] as const))("%s", (_id, f, distinct, share) => {
  it("is registered", () => {
    expect(FAMILIES[f.id]).toBe(f);
    expect(f.levels.map((l) => l.level)).toEqual(distinct.map((_, i) => i + 1));
  });

  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of f.levels) {
      const r = sampleFamily(f, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      if (process.env.A5_REPORT) process.stderr.write(JSON.stringify([f.id, l.level, r.distinct, r.topAnswer.share.toFixed(3), r.failed.slice(0, 2), r.features]) + "\n");
      expect(r.failed).toEqual([]);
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

  it("every help and the starter form make valid cards that fit", () => {
    for (let i = 0; i < 24; i++)
      for (const template of [...TEMPLATES, STARTER]) {
        const q = makeQuestion(f, 1 + (i % f.levels.length), `form${i}`, { template });
        const p = cardSchema.safeParse(q.card);
        expect(p.success, JSON.stringify([q.card, p.error?.issues])).toBe(true);
        expect(cardFit(q.card, f.columns ?? 2).issues, JSON.stringify(q.card)).toEqual([]);
      }
  }, 600_000);

  it("help and the starter form never change the question or its answer", () => {
    for (let i = 0; i < 20; i++) {
      const level = 1 + (i % f.levels.length);
      const made = [...TEMPLATES, STARTER].map((template) => makeQuestion(f, level, `same${i}`, { template }));
      expect(new Set(made.map((q) => f.key(q.values))).size).toBe(1);
      expect(new Set(made.map((q) => q.answer)).size).toBe(1);
    }
  });

  it("a set of 6 repeats nothing and next-door answers differ", () => {
    const set = makeSet(f, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % f.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => f.key(q.values))).size).toBe(6);
    for (let i = 1; i < set.length; i++) expect(set[i].answer).not.toBe(set[i - 1].answer);
  });

  it("review sheets (10 seeds) and blind sheets (5) of the big levels repeat nothing", () => {
    // A level of a few dozen questions (linked shares, 44) can meet one twice among 10 random seeds.
    for (const l of f.levels.filter((x) => distinct[x.level - 1] >= 1000))
      for (const [prefix, per] of [["sheet", 10], ["blind", 5]] as const) {
        const keys = Array.from({ length: per }, (_, i) => f.key(makeQuestion(f, l.level, `${prefix}-${l.level}-${i + 1}`).values));
        expect(new Set(keys).size, `${f.id} level ${l.level} ${prefix}`).toBe(per);
      }
  });

  it("refuses an unknown help", () => {
    expect(() => makeQuestion(f, 1, "x", { template: { title: "", items: [], help: "some" } as unknown as Card })).toThrow();
  });

  it("hides every answer from the pupil copy, and help never fills one in", () => {
    for (const l of f.levels)
      for (const template of [...TEMPLATES, STARTER]) {
        const q = makeQuestion(f, l.level, "hide", { template });
        for (const item of q.card.items as unknown as { type: string; given?: boolean; answer?: unknown }[]) {
          expect(item.given).toBeUndefined();
          // No printed text states the answer.
          if (item.type === "text") expect(JSON.stringify(item)).not.toContain(JSON.stringify(q.answer).slice(1, -1).length > 3 ? JSON.stringify(q.answer).slice(1, -1) : "\u0000");
        }
      }
  });

});

describe("A5 hand-worked answers (Edexcel questions)", () => {
  it("A5.02, A5.03: JUN 2018 3F Q4 (2 9 16 23: next 30); NOV 2023 3F Q8 (97 91 85 79: next 73); missing terms", () => {
    const v = { level: 1, t1: 2, d: 7, n: 4, gaps: [] as number[] };
    expect([nextMissingTerm.answer(v), nextMissingTerm.check(v)]).toEqual(["30", "30"]);
    const w = { level: 2, t1: 97, d: -6, n: 4, gaps: [] as number[] };
    expect([nextMissingTerm.answer(w), nextMissingTerm.check(w)]).toEqual(["73", "73"]);
    const x = { level: 4, t1: 4, d: 5, n: 4, gaps: [1, 2] };
    expect([nextMissingTerm.answer(x), nextMissingTerm.check(x)]).toEqual(["9, 14", "9, 14"]);
  });
  it("A5.07: NOV 2023 3F Q8a (subtract 6); multiply rules", () => {
    const v = { level: 3, seqs: [], answer: 0, t1: 97, d: -6, times: 0 };
    expect([findRule.answer(v), findRule.check(v)]).toEqual(["subtract 6", "subtract 6"]);
    const w = { level: 4, seqs: [], answer: 0, t1: 96, d: 0, times: 2 };
    expect([findRule.answer(w), findRule.check(w)]).toEqual(["multiply by 0.5, 6", "multiply by 0.5, 6"]);
  });
  it("A5.08, A5.09: JUN 2018 3F Q4b (10th term 65); NOV 2017 1F Q5 (2 5 11 23, ×2 + 1: 5th term 47)", () => {
    const v = { level: 2, t1: 2, d: 7, k: 10, m: 0, c: 0, words: 0 };
    expect([useRule.answer(v), useRule.check(v)]).toEqual(["65", "65"]);
    const w = { level: 4, t1: 2, d: 0, k: 5, m: 2, c: 1, words: 0 };
    expect([useRule.answer(w), useRule.check(w)]).toEqual(["47", "47"]);
  });
  it("A5.10: JUN 2025 3F Q12a (4n − 1: 3rd term 11); 20 − 3n", () => {
    const v = { level: 2, a: 4, b: -1, k: 3 };
    expect([nthTermTerms.answer(v), nthTermTerms.check(v)]).toEqual(["11", "11"]);
    const w = { level: 3, a: -3, b: 20, k: 0 };
    expect([nthTermTerms.answer(w), nthTermTerms.check(w)]).toEqual(["17, 14, 11", "17, 14, 11"]);
  });
  it("A5.11, A5.12: NOV 2022 2F Q20a (7 13 19 25 31: 6n + 1); descending 26 22 18 14: 30 − 4n", () => {
    const v = { level: 1, a: 6, b: 1, n: 5 };
    expect([findNthTerm.answer(v), findNthTerm.check(v)]).toEqual(["6*n* + 1", "6*n* + 1"]);
    const w = { level: 3, a: -4, b: 30, n: 4 };
    expect([findNthTerm.answer(w), findNthTerm.check(w)]).toEqual(["30 − 4*n*", "30 − 4*n*"]);
  });
  it("A5.13: NOV 2022 2F Q20b (8 − 6n, −58 is the 11th term); JUN 2025 3F Q12b (9 15 21 27, 63 is a term); 4n − 1 and 62", () => {
    const v = { level: 3, a: -6, b: 8, N: -58 };
    expect([isItATerm.answer(v), isItATerm.check(v)]).toEqual(["Yes: 8 − 6*n* = −58 gives *n* = 11", "Yes: 8 − 6*n* = −58 gives *n* = 11"]);
    const w = { level: 2, a: 6, b: 3, N: 63 };
    expect(isItATerm.answer(w)).toBe("Yes: 6*n* + 3 = 63 gives *n* = 10");
    const x = { level: 1, a: 4, b: -1, N: 62 };
    expect([isItATerm.answer(x), isItATerm.check(x)]).toEqual(["No: 4*n* − 1 = 62 gives *n* = 15{3/4}, not a whole number", "No: 4*n* − 1 = 62 gives *n* = 15{3/4}, not a whole number"]);
  });
  it("A5.14: NOV 2019 3F Q8 (1 3 6 10 15: 21, 28); NOV 2021 1F Q13b (8th triangular number 36)", () => {
    const v = { level: 2, kind: "triangular" as const, start: 1, shown: 5, k: 0 };
    expect([specialSequences.answer(v), specialSequences.check(v)]).toEqual(["21, 28", "21, 28"]);
    const w = { level: 3, kind: "triangular" as const, start: 1, shown: 4, k: 8 };
    expect([specialSequences.answer(w), specialSequences.check(w)]).toEqual(["36", "36"]);
    const c = { level: 3, kind: "cube" as const, start: 1, shown: 4, k: 7 };
    expect([specialSequences.answer(c), specialSequences.check(c)]).toEqual(["343", "343"]);
  });
  it("A5.15 to A5.17: JUN 2019 2F Q28 (3 3 6 9 15: 24, 39; a a 2a: 6th term 8a); NOV 2021 3F Q25 (a 2a 3a 5a, sum 228: a = 12); JUN 2025 2F Q29 (a 3a 4a, 5th term 286: a = 26)", () => {
    const base = { level: 1, p: 3, q: 3, k: 0, letters: "a" as const, fact: "term" as const, a: 0 };
    expect([fibonacci.answer(base), fibonacci.check(base)]).toEqual(["24, 39", "24, 39"]);
    const b = { ...base, level: 3, p: 1, q: 1, k: 6 };
    expect([fibonacci.answer(b), fibonacci.check(b)]).toEqual(["8*a*", "8*a*"]);
    const c = { ...base, level: 4, p: 1, q: 2, k: 5, fact: "sum" as const, a: 12 };
    expect([fibonacci.answer(c), fibonacci.check(c)]).toEqual(["12", "12"]);
    const d = { ...base, level: 4, p: 1, q: 3, k: 5, fact: "term" as const, a: 26 };
    expect([fibonacci.answer(d), fibonacci.check(d)]).toEqual(["26", "26"]);
    const e = { ...base, level: 3, letters: "ab" as const, p: 1, q: 1, k: 5 };
    expect([fibonacci.answer(e), fibonacci.check(e)]).toEqual(["2*a* + 3*b*", "2*a* + 3*b*"]);
  });
  it("A5.11 patterns: JUN 2026 3F Q7 (4, 7, 10 dots: pattern 8 has 25); MOCK SET 08 1F Q13 (pattern 100 has 203: pattern 99 has 201)", () => {
    const dots = DESIGNS.findIndex((d) => d.name === "T of dots");
    const v = { level: 2, design: dots, e: 0, k: 8, ask: "" as const, big: 0 };
    expect([growingPattern.answer(v), growingPattern.check(v)]).toEqual(["25 dots", "25 dots"]);
    const cross = DESIGNS.findIndex((d) => d.name === "Long cross");
    const w = { level: 3, design: cross, e: 0, k: 0, ask: "before" as const, big: 100 };
    expect([growingPattern.answer(w), growingPattern.check(w)]).toEqual(["201 grey squares", "201 grey squares"]);
    expect(growingPattern.answer({ ...w, level: 4 })).toBe("2*n* + 3");
  });
  it("A5.11 patterns: every design's hand count matches the Patterns tool's own count, with every lengthening", () => {
    for (let design = 0; design < DESIGNS.length; design++)
      for (const e of [0, 1, 2]) {
        const v = { level: 2, design, e, k: 6, ask: "" as const, big: 0 };
        expect(growingPattern.problems(v, 2).filter((p) => p.includes("count is wrong")), DESIGNS[design].name).toEqual([]);
      }
    expect(countOf).toBeTypeOf("function");
  });
});

/** Everything the pupil copy prints: the card with every hidden answer (answer fields, hidden cells) taken out. */
function pupilText(card: Card): string {
  const strip = (x: unknown): unknown => {
    if (Array.isArray(x)) return x.map(strip);
    if (x && typeof x === "object") {
      const o = x as Record<string, unknown>;
      if (o.state === "hidden") return null;
      return Object.fromEntries(Object.entries(o).filter(([k]) => k !== "answer").map(([k, v]) => [k, strip(v)]));
    }
    return x;
  };
  return JSON.stringify(strip(card.items));
}
const ALL_FORMS = [...TEMPLATES, STARTER];

describe("A5 sign-off round 1 fixes (19 Dec 2026)", () => {
  it("a5.07 level 2: a No reason states the conclusion, as answer and check both write it", () => {
    const v = { level: 2, seqs: [{ kind: "double" as const, a: 2, b: 0 }], answer: 0, t1: 0, d: 0, times: 0 };
    expect([findRule.answer(v), findRule.check(v)]).toEqual(["No: the differences 2, 4, 8, 16 are not all the same", "No: the differences 2, 4, 8, 16 are not all the same"]);
    for (let i = 0; i < 40; i++) {
      const q = makeQuestion(findRule, 2, `no${i}`);
      if (q.answer.startsWith("No")) expect(q.answer).toMatch(/^No: the differences .* are not all the same$/);
    }
  });

  it("a5.07 level 4: the ×0.5 answers copy also accepts divide by 2 or halve, on the answers copy only", () => {
    const half = Array.from({ length: 60 }, (_, i) => makeQuestion(findRule, 4, `h${i}`)).find((x) => x.answer.startsWith("multiply by 0.5"))!;
    expect(JSON.stringify(half.card)).toContain("divide by 2");
    expect(pupilText(half.card)).not.toContain("divide by 2");
  });

  it("a5.09 level 2 is named for what it asks", () => {
    expect(useRule.levels[1].name).toBe("A later term");
  });

  it("a5.10 levels 2 and 3: the pupil copy never prints the substitution, at any help or the starter form", () => {
    for (const level of [2, 3])
      for (let i = 0; i < 60; i++)
        for (const template of ALL_FORMS) {
          const q = makeQuestion(nthTermTerms, level, `sub${i}`, { template });
          const v = q.values as { k: number };
          const shown = pupilText(q.card);
          if (v.k) {
            expect(shown, shown).not.toMatch(/\d\s*×\s*\d/);
            expect(shown).not.toMatch(/\d\s*=/);
            if (template === TEMPLATES[0]) expect(JSON.stringify(q.card)).toMatch(/\d × \d+.* = /);
          } else if (template === TEMPLATES[0]) {
            expect(shown).toContain("1st term:");
            expect(shown).toMatch(/× 1/);
          }
        }
  });

  it("a5.11 level 3 only works backwards", () => {
    for (let i = 0; i < 300; i++) expect((makeQuestion(growingPattern, 3, `b${i}`).values as { ask: string }).ask).not.toBe("after");
  });

  it("a5.14 level 3: a plain labelled answer line, the method on the answers copy only, triangular numbers", () => {
    const ks = new Set<number>();
    for (let i = 0; i < 300; i++)
      for (const template of ALL_FORMS) {
        const q = makeQuestion(specialSequences, 3, `m${i}`, { template });
        const v = q.values as { k: number };
        ks.add(v.k);
        const shown = pupilText(q.card);
        expect(shown).not.toMatch(/\d\s*×\s*\d|1 \+ 2 \+/);
        expect(shown).toContain(`${v.k}${v.k % 10 === 1 && v.k !== 11 ? "st" : v.k % 10 === 2 && v.k !== 12 ? "nd" : v.k % 10 === 3 && v.k !== 13 ? "rd" : "th"} term =`);
        expect(JSON.stringify(q.card)).not.toContain("triangle");
      }
    expect(Math.max(...ks)).toBe(20);
  });

  it("a5.17 level 3: the answer line is labelled with the term asked", () => {
    for (let i = 0; i < 60; i++)
      for (const template of ALL_FORMS) {
        const q = makeQuestion(fibonacci, 3, `lab${i}`, { template });
        const v = q.values as { k: number };
        const lines = (q.card.items as unknown as { type: string; prefix?: string; answer?: string }[]).filter((x) => x.type === "answerLine");
        const last = lines.at(-1)!;
        expect(last.answer).toBe(q.answer);
        expect(last.prefix).toBe(`${v.k}th term =`);
      }
    expect(fibonacci.levels[2].adds).toContain("two multiples of a");
  });
});
