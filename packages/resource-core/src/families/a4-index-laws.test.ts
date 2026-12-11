import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { dividePowers, multiplyPowers, powerOfPower } from "./a4-index-laws";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level, highest share of one answer a level]. a4.05 level 4 answers 1 by design
// (k^4 ÷ k^4) about a fifth of the time.
const FAMILIES: [QuestionFamily<unknown>, number[], number[]][] = [
  [multiplyPowers as QuestionFamily<unknown>, [240, 600, 2000], [0.06, 0.05, 0.02]],
  [dividePowers as QuestionFamily<unknown>, [220, 420, 2000, 1700], [0.07, 0.05, 0.02, 0.25]],
  [powerOfPower as QuestionFamily<unknown>, [240, 1000, 1300], [0.05, 0.02, 0.03]],
];
const template = (help: string, form: string) => ({ title: "", items: [], help, form }) as unknown as Card;
const plainText = (x: unknown) => (x as { text: string }).text.replace(/\u00a0/g, " ");
const answerLines = (c: Card) => c.items.filter((x) => x.type === "answerLine") as unknown as { prefix: string; answer: string }[];

describe.each(FAMILIES.map(([f, d, s]) => [f.id, f, d, s] as const))("%s", (_id, fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share).toBeLessThan(share[l.level - 1]);
    }
  });

  it("cards are valid and fit at printed size in both forms and every help", () => {
    for (let i = 0; i < 30; i++) {
      const level = 1 + (i % fam.levels.length);
      for (const form of ["card", "part"]) {
        for (const help of ["full", "frame", "none"]) {
          const q = makeQuestion(fam, level, `fit${i}`, { template: template(help, form) });
          expect(cardSchema.safeParse(q.card).success).toBe(true);
          expect(cardFit(q.card, fam.columns ?? 2).issues).toEqual([]);
          // The last item is the answer line, with the answer hidden there and nowhere printed.
          const last = q.card.items[q.card.items.length - 1] as unknown as { type: string; answer: string };
          expect(last.type).toBe("answerLine");
          expect(last.answer).toBe(q.answer);
          const texts = q.card.items.filter((x) => x.type === "text").map((x) => (x as { text: string }).text);
          if (q.answer.includes("^")) for (const t of texts.slice(1)) expect(t).not.toContain(q.answer);
        }
      }
    }
  }, 240_000);

  it("help and form never change the values, the answer or the answer line", () => {
    for (const l of fam.levels) {
      const base = makeQuestion(fam, l.level, "same");
      for (const form of ["card", "part"]) {
        for (const help of ["full", "frame", "none"]) {
          const q = makeQuestion(fam, l.level, "same", { template: template(help, form) });
          expect(q.values).toEqual(base.values);
          expect(q.answer).toBe(base.answer);
          expect(answerLines(q.card).at(-1)).toEqual(answerLines(base.card).at(-1));
        }
      }
    }
  });

  it("a set of 6 repeats nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
  });

  it("refuses an unknown help or form", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: template("some", "card") })).toThrow(/help/);
    expect(() => makeQuestion(fam, 1, "x", { template: template("full", "grid") })).toThrow(/form/);
  });
});

const both = <V,>(fam: QuestionFamily<V>, v: V) => {
  expect(fam.check(v)).toBe(fam.answer(v));
  return fam.answer(v);
};

describe("A4.04 multiply powers", () => {
  it("adds the indices and keeps index form", () => {
    expect(both(multiplyPowers, { level: 1, terms: [{ c: 1, p: [["3", 2]] }, { c: 1, p: [["3", 3]] }] })).toBe("3^5");
    expect(both(multiplyPowers, { level: 1, terms: [{ c: 1, p: [["9", 1]] }, { c: 1, p: [["9", 3]] }] })).toBe("9^4");
    expect(both(multiplyPowers, { level: 2, terms: [{ c: 1, p: [["x", 2]] }, { c: 1, p: [["x", 3]] }, { c: 1, p: [["x", 1]] }] })).toBe("*x*^6");
  });
  it("multiplies the coefficients (3a^2 × 4a^5 = 12a^7) and each letter apart", () => {
    expect(both(multiplyPowers, { level: 3, terms: [{ c: 3, p: [["a", 2]] }, { c: 4, p: [["a", 5]] }] })).toBe("12*a*^7");
    expect(both(multiplyPowers, { level: 3, terms: [{ c: 3, p: [["x", 1], ["y", 2]] }, { c: 2, p: [["x", 4], ["y", 1]] }] })).toBe("6*x*^5*y*^3");
  });
  it("full help writes the powers out as A4.04 does; frame leaves the brackets empty", () => {
    const v = { level: 1, terms: [{ c: 1, p: [["3", 2]] }, { c: 1, p: [["3", 3]] }] as { c: number; p: [string, number][] }[] };
    const full = multiplyPowers.card(v, template("full", "card"), 1);
    expect(plainText(full.items[0])).toBe("Write 3^2 × 3^3 as a single power.");
    expect(plainText(full.items[1])).toBe("(3 × 3) × (3 × 3 × 3)");
    const frame = multiplyPowers.card(v, template("frame", "part"), 1);
    expect(plainText(frame.items[0])).toBe("3^2 × 3^3");
    expect((frame.items[1] as { text: string }).text).toMatch(/^\(\s+\)$/);
    expect((frame.items[2] as { text: string }).text).toMatch(/^× \(\s+\)$/);
  });
});

describe("A4.05 divide powers", () => {
  it("subtracts the indices", () => {
    expect(both(dividePowers, { level: 1, frac: false, top: { c: 1, p: [["5", 6]] }, bottom: { c: 1, p: [["5", 2]] } })).toBe("5^4");
    expect(both(dividePowers, { level: 2, frac: true, top: { c: 1, p: [["b", 8]] }, bottom: { c: 1, p: [["b", 1]] } })).toBe("*b*^7");
    expect(both(dividePowers, { level: 2, frac: false, top: { c: 1, p: [["t", 6]] }, bottom: { c: 1, p: [["t", 5]] } })).toBe("*t*");
  });
  it("divides the coefficients (20x^6 ÷ 4x^2 = 5x^4)", () => {
    expect(both(dividePowers, { level: 3, frac: false, top: { c: 20, p: [["x", 6]] }, bottom: { c: 4, p: [["x", 2]] } })).toBe("5*x*^4");
    expect(both(dividePowers, { level: 3, frac: true, top: { c: 30, p: [["a", 8], ["b", 2]] }, bottom: { c: 5, p: [["a", 4], ["b", 1]] } })).toBe("6*a*^4*b*");
  });
  it("a letter that cancels completely leaves 1, never 0", () => {
    expect(both(dividePowers, { level: 4, frac: true, top: { c: 1, p: [["n", 7]] }, bottom: { c: 1, p: [["n", 7]] } })).toBe("1");
    expect(both(dividePowers, { level: 4, frac: false, top: { c: 14, p: [["m", 7], ["n", 3]] }, bottom: { c: 7, p: [["m", 2], ["n", 3]] } })).toBe("2*m*^5");
    expect(both(dividePowers, { level: 4, frac: true, top: { c: 1, p: [["a", 6], ["b", 4]] }, bottom: { c: 1, p: [["a", 4], ["b", 4]] } })).toBe("*a*^2");
    expect(both(dividePowers, { level: 4, frac: false, top: { c: 6, p: [["x", 4]] }, bottom: { c: 3, p: [["x", 4]] } })).toBe("2");
    const v = { level: 4, frac: false, top: { c: 14, p: [["m", 7], ["n", 3]] as [string, number][] }, bottom: { c: 7, p: [["m", 2], ["n", 3]] as [string, number][] } };
    const frame = answerLines(dividePowers.card(v, template("frame", "card"), 4));
    expect(frame.map((a) => [a.prefix, a.answer])).toEqual([["Coefficients:", "14 ÷ 7 = 2"], ["*m*:", "*m*^5"], ["*n*:", "*n*^0 = 1"], ["", "2*m*^5"]]);
  });
  it("level 1 is written with ÷; levels 2 to 4 also as a stacked fraction", () => {
    const forms = (level: number) => new Set(Array.from({ length: 60 }, (_, i) => (makeQuestion(dividePowers, level, `f${i}`).values as { frac: boolean }).frac));
    expect(forms(1)).toEqual(new Set([false]));
    expect(forms(2)).toEqual(new Set([false, true]));
  });
});

describe("A4.06 power of a power", () => {
  it("multiplies the indices", () => {
    expect(both(powerOfPower, { level: 1, inner: { c: 1, p: [["a", 3]] }, outer: 4 })).toBe("*a*^12");
    expect(both(powerOfPower, { level: 1, inner: { c: 1, p: [["5", 4]] }, outer: 2 })).toBe("5^8");
  });
  it("raises the number in the bracket too ((2a^3)^2 = 4a^6)", () => {
    expect(both(powerOfPower, { level: 2, inner: { c: 2, p: [["a", 3]] }, outer: 2 })).toBe("4*a*^6");
    expect(both(powerOfPower, { level: 2, inner: { c: 3, p: [["x", 2], ["y", 1]] }, outer: 3 })).toBe("27*x*^6*y*^3");
  });
  it("power of a power first, then multiply or divide", () => {
    expect(both(powerOfPower, { level: 3, inner: { c: 1, p: [["a", 2]] }, outer: 3, other: { e: 4, where: "after" } })).toBe("*a*^10");
    expect(both(powerOfPower, { level: 3, inner: { c: 1, p: [["x", 4]] }, outer: 2, other: { e: 2, where: "before" } })).toBe("*x*^10");
    expect(both(powerOfPower, { level: 3, inner: { c: 1, p: [["m", 2]] }, outer: 4, other: { e: 5, where: "div" } })).toBe("*m*^3");
    expect(both(powerOfPower, { level: 3, inner: { c: 2, p: [["n", 4]] }, outer: 3, other: { e: 1, where: "after" } })).toBe("8*n*^13");
  });
  it("prints the cards as A4.06 does", () => {
    const v = { level: 1, inner: { c: 1, p: [["5", 4]] as [string, number][] }, outer: 2 };
    const full = powerOfPower.card(v, template("full", "part"), 1);
    expect(full.items.filter((x) => x.type === "text").map(plainText)).toEqual(["(5^4)^2", "= 5^4 × 5^4"]);
    const d = { level: 3, inner: { c: 1, p: [["m", 2]] as [string, number][] }, outer: 4, other: { e: 5, where: "div" as const } };
    const card = powerOfPower.card(d, template("full", "card"), 3);
    expect(plainText(card.items[0])).toBe("Simplify {(m^2)^4/m^5}");
    expect(answerLines(card).map((a) => [a.prefix, a.answer])).toEqual([["Top:", "*m*^8"], ["=", "*m*^3"]]);
  });
});
