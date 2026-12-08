import { describe, expect, it } from "vitest";
import type { Card } from "../schema";
import {
  add, answerText, div, EngineError, frac, fractionText, levelLabel, familyLevels, makeQuestion, makeQuestionAvoiding, makeSet, mul, newSeed,
  remakeQuestion, sampleFamily, seededRandom, sub, type QuestionFamily,
} from "./index";

/** A small test family: add two whole numbers; level 2 uses bigger numbers. */
type Sum = { a: number; b: number };
const sum: QuestionFamily<Sum> = {
  id: "test-sum",
  version: 1,
  objective: "NP0.00",
  title: "Add two numbers",
  levels: [
    { level: 1, name: "Single digits", adds: "Numbers 1 to 9." },
    { level: 2, name: "Two digits", adds: "Numbers 10 to 99." },
  ],
  draw: (r, level) => (level === 1 ? { a: r.int(1, 9), b: r.int(1, 9) } : { a: r.int(10, 99), b: r.int(10, 99) }),
  problems: (v, level) => [
    ...(v.a === v.b ? ["The two numbers are the same."] : []),
    ...(level === 1 && (v.a > 9 || v.b > 9) ? ["Level 1 uses single digits."] : []),
  ],
  answer: (v) => String(v.a + v.b),
  check: (v) => { let n = v.a; for (let i = 0; i < v.b; i++) n++; return String(n); },
  key: (v) => `${v.a}+${v.b}`,
  features: (v) => ({ big: v.a > v.b ? "first" : "second", parity: (v.a + v.b) % 2 }),
  card: (v, template): Card => ({
    title: template?.title ?? "",
    items: [{ type: "text", text: `Work out ${v.a} + ${v.b}` }, { type: "answerLine", prefix: "", suffix: "", answer: String(v.a + v.b), inline: true }],
  }) as unknown as Card,
};

describe("seeded random numbers", () => {
  it("gives the same numbers for the same seed and different numbers for another", () => {
    const a = seededRandom("K7QP3M"), b = seededRandom("K7QP3M"), c = seededRandom("K7QP3N");
    const run = (r: ReturnType<typeof seededRandom>) => Array.from({ length: 20 }, () => r.int(1, 100));
    const first = run(a);
    expect(run(b)).toEqual(first);
    expect(run(c)).not.toEqual(first);
  });
  it("keeps whole numbers inside their range and reaches both ends", () => {
    const r = seededRandom("range");
    const seen = new Set<number>();
    for (let i = 0; i < 5000; i++) { const n = r.int(-3, 4); expect(n).toBeGreaterThanOrEqual(-3); expect(n).toBeLessThanOrEqual(4); seen.add(n); }
    expect([...seen].sort((x, y) => x - y)).toEqual([-3, -2, -1, 0, 1, 2, 3, 4]);
    expect(() => r.int(3, 2)).toThrow();
  });
  it("shuffles without losing items and picks from the list", () => {
    const r = seededRandom("shuffle");
    expect(r.shuffle([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
    expect(["x", "y"]).toContain(r.pick(["x", "y"]));
    expect(() => r.pick([])).toThrow();
  });
  it("makes seed codes from letters that cannot be misread", () => {
    const code = newSeed(8);
    expect(code).toMatch(/^[2-9A-HJKMNP-Z]{8}$/);
  });
});

describe("exact fractions", () => {
  it("keeps lowest terms and a positive denominator", () => {
    expect(frac(6, 8)).toEqual({ n: 3, d: 4 });
    expect(frac(3, -6)).toEqual({ n: -1, d: 2 });
    expect(frac(0, 5)).toEqual({ n: 0, d: 1 });
    expect(() => frac(1, 0)).toThrow();
    expect(() => frac(1.5, 2)).toThrow();
  });
  it("does arithmetic exactly", () => {
    expect(add(frac(1, 3), frac(1, 6))).toEqual(frac(1, 2));
    expect(sub(frac(1, 3), frac(1, 2))).toEqual(frac(-1, 6));
    expect(mul(frac(2, 3), frac(9, 4))).toEqual(frac(3, 2));
    expect(div(frac(2, 3), frac(4, 9))).toEqual(frac(3, 2));
    expect(() => div(frac(1), frac(0))).toThrow();
  });
  it("writes answers as the booklets print them: stacked fractions and a true minus", () => {
    expect(answerText(frac(4, 2))).toBe("2");
    expect(answerText(frac(3, 4))).toBe("{3/4}");
    expect(answerText(frac(-1, 2))).toBe("−{1/2}");
    expect(fractionText(frac(-5))).toBe("−5");
  });
  it("refuses numbers too large to keep exact", () => {
    expect(() => mul(frac(2 ** 40), frac(2 ** 40))).toThrow(/too large/);
  });
});

describe("making questions", () => {
  it("makes the same question from the same family, level and seed", () => {
    const a = makeQuestion(sum, 2, "ABC123"), b = makeQuestion(sum, 2, "ABC123");
    expect(a).toEqual(b);
    expect(a.ref).toEqual({ family: "test-sum", version: 1, level: 2, seed: "ABC123" });
    expect(a.values.a).toBeGreaterThanOrEqual(10);
    expect(a.answer).toBe(String(a.values.a + a.values.b));
  });
  it("remakes a saved question and refuses another version", () => {
    const q = makeQuestion(sum, 1, "S1");
    expect(remakeQuestion(sum, q.ref)).toEqual(q);
    expect(() => remakeQuestion({ ...sum, version: 2 }, q.ref)).toThrow(/Keep its saved card/);
    expect(() => remakeQuestion({ ...sum, id: "other" }, q.ref)).toThrow();
  });
  it("never makes a question that breaks a rule or one it must avoid", () => {
    for (let i = 0; i < 300; i++) {
      const q = makeQuestionAvoiding(sum, 1, `r${i}`, { avoid: ["3+4"] });
      expect(q.values.a).not.toBe(q.values.b);
      expect(sum.key(q.values)).not.toBe("3+4");
      expect(makeQuestion(sum, 1, q.ref.seed)).toEqual(q);
    }
  });
  it("records the seed it moved to when it avoided a question, so the ref alone makes it again", () => {
    const first = makeQuestion(sum, 1, "move");
    const q = makeQuestionAvoiding(sum, 1, "move", { avoid: [sum.key(first.values)] });
    expect(q.ref.seed).toBe("move.1");
    expect(remakeQuestion(sum, q.ref)).toEqual(q);
  });
  it("reports a family whose own code fails as an engine error", () => {
    const failing: QuestionFamily<Sum> = { ...sum, answer: () => { throw new Error("boom"); } };
    expect(() => makeQuestion(failing, 1, "x")).toThrow(EngineError);
  });
  it("stops with reasons when no draw keeps the rules, rather than making a worse question", () => {
    const broken: QuestionFamily<Sum> = { ...sum, check: () => "wrong" };
    expect(() => makeQuestion(broken, 1, "x")).toThrow(EngineError);
    try { makeQuestion(broken, 1, "x"); } catch (e) {
      expect((e as EngineError).reasons[0]).toMatch(/disagree/);
    }
  });
  it("refuses a level the family does not have", () => {
    expect(() => makeQuestion(sum, 3, "x")).toThrow(/levels 1 to 2/);
    expect(() => makeQuestion(sum, 0, "x")).toThrow();
  });
  it("names levels as Level n of N and checks their numbering", () => {
    expect(levelLabel(sum, 2)).toBe("Level 2 of 2");
    expect(familyLevels(sum)).toHaveLength(2);
    expect(() => familyLevels({ ...sum, levels: [{ level: 2, name: "x", adds: "" }] })).toThrow();
  });
});

describe("planned sets", () => {
  it("never repeats a question and never gives next-door questions the same answer", () => {
    for (let s = 0; s < 40; s++) {
      const set = makeSet(sum, { levels: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], seed: `set${s}` });
      expect(new Set(set.map((q) => sum.key(q.values))).size).toBe(10);
      for (let i = 1; i < set.length; i++) expect(set[i].answer).not.toBe(set[i - 1].answer);
    }
  });
  it("follows the ramp it is given", () => {
    const set = makeSet(sum, { levels: [1, 1, 2, 2, 2, 2], seed: "ramp" });
    expect(set.map((q) => q.ref.level)).toEqual([1, 1, 2, 2, 2, 2]);
    expect(set[0].values.a).toBeLessThan(10);
    expect(set[5].values.a).toBeGreaterThanOrEqual(10);
  });
  it("is the same every time for the same seed, and each question can be made again alone", () => {
    const a = makeSet(sum, { levels: [1, 2, 1], seed: "same" }), b = makeSet(sum, { levels: [1, 2, 1], seed: "same" });
    expect(a).toEqual(b);
    for (const q of a) expect(makeQuestion(sum, q.ref.level, q.ref.seed)).toEqual(q);
  });
  it("remakes every question of a set from its ref alone, even with questions to avoid", () => {
    const avoid = Array.from({ length: 30 }, (_, i) => `${1 + (i % 9)}+${1 + ((i * 4) % 9)}`);
    const set = makeSet(sum, { levels: [1, 1, 1, 1, 1, 1], seed: "avoid-set", avoid });
    for (const q of set) {
      expect(avoid).not.toContain(sum.key(q.values));
      expect(remakeQuestion(sum, q.ref)).toEqual(q);
    }
  });
  it("never repeats a locked question earlier in the set", () => {
    for (let s = 0; s < 30; s++) {
      const keep = makeQuestion(sum, 1, `k${s}`);
      const set = makeSet(sum, { levels: [1, 1, 1, 1, 1], seed: `early${s}`, locked: new Map([[4, keep]]) });
      expect(set.slice(0, 4).map((q) => sum.key(q.values))).not.toContain(sum.key(keep.values));
    }
  });
  it("refuses locked questions that do not fit the set", () => {
    const keep = makeQuestion(sum, 1, "fit");
    expect(() => makeSet(sum, { levels: [2, 2], seed: "x", locked: new Map([[0, keep]]) })).toThrow(/level 1/);
    expect(() => makeSet(sum, { levels: [1, 1], seed: "x", locked: new Map([[2, keep]]) })).toThrow(/outside/);
    expect(() => makeSet({ ...sum, version: 2 }, { levels: [1], seed: "x", locked: new Map([[0, keep]]) })).toThrow(/version/);
    expect(() => makeSet(sum, { levels: [1, 1], seed: "x", locked: new Map([[0, keep], [1, keep]]) })).toThrow(/repeats/);
  });
  it("keeps a locked question in its place", () => {
    const keep = makeQuestion(sum, 1, "keep-me");
    const set = makeSet(sum, { levels: [1, 1, 1], seed: "lock", locked: new Map([[1, keep]]) });
    expect(set[1]).toEqual(keep);
    expect(set[0].answer).not.toBe(keep.answer);
    expect(set[2].answer).not.toBe(keep.answer);
  });
  it("covers each feature's values across the set", () => {
    const set = makeSet(sum, { levels: [1, 1, 1, 1], seed: "cover" });
    expect(new Set(set.map((q) => sum.features(q.values).big)).size).toBe(2);
    expect(new Set(set.map((q) => sum.features(q.values).parity)).size).toBe(2);
  });
});

describe("sample reports", () => {
  it("counts samples, failures, distinct questions, answer spread and features", () => {
    const report = sampleFamily(sum, 1, 500);
    expect(report.failed).toEqual([]);
    expect(report.distinct).toBeGreaterThan(50);
    expect(report.topAnswer.share).toBeLessThan(0.2);
    expect(Object.keys(report.features)).toEqual(["big", "parity"]);
  });
});
