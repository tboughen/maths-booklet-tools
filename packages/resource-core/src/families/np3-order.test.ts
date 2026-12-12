import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { compareNumbers, compoundChain, correctSign, decimalLine, digitMistake, digitValue, integerLine, missingPiece, orderDecimals, orderIntegers, partition, signsTrueFalse, symmetry } from "./np3-order";
import { cardFit } from "./family-fit";
import { sampleSheet } from "./sample-sheet";
import { NB } from "./a4-helpers";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const L = ",   ";
/** The digit in place p (10^p) of u units of 10^−dp. */
const digitAt3 = (u: number, dp: number, p: number) => Math.floor(u / 10 ** (p + dp)) % 10;
/** Numbers of 5 or more digits are spaced with a no-break space (70 000). */
const sp = (t: string) => t.replace(/ /g, NB);
// [family, fewest distinct questions a level, highest share of one answer]. Compare and correct-sign have three answers
// (<, > and =) by design.
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [digitValue as QuestionFamily<unknown>, [1000, 1000, 1000, 1000], 0.25],
  [partition as QuestionFamily<unknown>, [1000, 1000, 1000, 1000], 0.05],
  [digitMistake as QuestionFamily<unknown>, [1000, 1000, 1000], 0.1],
  [orderIntegers as QuestionFamily<unknown>, [500, 500, 500, 500], 0.02],
  [integerLine as QuestionFamily<unknown>, [100, 100, 40], 0.05],
  [symmetry as QuestionFamily<unknown>, [500, 150, 150], 0.1],
  [orderDecimals as QuestionFamily<unknown>, [500, 500, 300], 0.02],
  [decimalLine as QuestionFamily<unknown>, [150, 500, 500, 200], 0.03],
  [compareNumbers as QuestionFamily<unknown>, [1000, 250, 500, 200], 0.7],
  [correctSign as QuestionFamily<unknown>, [600, 500], 0.7],
  [signsTrueFalse as QuestionFamily<unknown>, [300, 500, 1000], 0.6],
  [compoundChain as QuestionFamily<unknown>, [1000, 600, 500, 1000], 0.02],
  [missingPiece as QuestionFamily<unknown>, [120, 250, 40, 200], 0.1],
];
const TEMPLATES: (Card | undefined)[] = [undefined, ...(["full", "frame", "none"] as const).flatMap((help) => (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card))];

describe.each(FAMILIES)("%s", (fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share).toBeLessThan(share);
    }
  }, 120_000);

  it("cards are valid and fit at printed size in every help and form", () => {
    for (const template of TEMPLATES) {
      for (let i = 0; i < 30; i++) {
        const level = 1 + (i % fam.levels.length);
        const q = makeQuestion(fam, level, `fit${i}`, { template });
        const plain = makeQuestion(fam, level, `fit${i}`);
        expect(q.answer).toBe(plain.answer);
        expect(cardSchema.safeParse(q.card).success).toBe(true);
        const texts = JSON.stringify(q.card);
        expect(texts).not.toMatch(/(^|[\s(])-\d/);
        expect(cardFit(q.card, fam.columns ?? 2).issues).toEqual([]);
      }
    }
  }, 300_000);

  it("the review sheet (10 a level, seeds sheet-L-1 to 10) and the blind sheet (blind-L-1 to 5) repeat no question within a level", () => {
    for (const l of fam.levels) {
      const keys = Array.from({ length: 10 }, (_, i) => fam.key(makeQuestion(fam, l.level, `sheet-${l.level}-${i + 1}`).values));
      expect(new Set(keys).size, `level ${l.level}`).toBe(10);
      const blind = Array.from({ length: 5 }, (_, i) => fam.key(makeQuestion(fam, l.level, `blind-${l.level}-${i + 1}`).values));
      expect(new Set(blind).size, `blind level ${l.level}`).toBe(5);
    }
  });

  it("the 40-a-level sample sheet builds (every number line valid at print width)", () => {
    expect(() => sampleSheet(fam, { perLevel: 40 })).not.toThrow();
  }, 120_000);

  it("a set of 6 repeats nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
  });

  it("refuses an unknown help or form", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], help: "lots" } as unknown as Card })).toThrow(/help/);
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], form: "row" } as unknown as Card })).toThrow(/form/);
  });
});

describe("NP3.01 to NP3.05 answers by hand", () => {
  it("orders integers, negatives by position not digits", () => {
    expect(orderIntegers.answer({ level: 2, nums: [3, -8, 0, -3, 7], way: "up", name: "Sam" })).toBe(`−8${L}−3${L}0${L}3${L}7`);
    expect(orderIntegers.answer({ level: 3, nums: [-12, -3, -20, -7, -1], way: "down", name: "Sam" })).toBe(`−1${L}−3${L}−7${L}−12${L}−20`);
    const q = makeQuestion(orderIntegers, 4, "sam");
    expect(q.values.shown).not.toEqual([...q.values.nums].sort((a, b) => a - b));
  });
  it("reads arrows on the line the tool draws", () => {
    expect(integerLine.answer({ level: 1, a: -7, b: 3, k: 0, lo: -10 })).toBe(`A = −7${L}B = 3`);
    expect(integerLine.check({ level: 1, a: -17, b: -3, k: 0, lo: -20 })).toBe(`A = −17${L}B = −3`);
    expect(integerLine.check({ level: 3, a: -6, b: -2, k: 6, lo: -10 })).toBe(`A = −6${L}B = −2`);
    expect(integerLine.check({ level: 2, a: -6, b: 4, k: 0, lo: -10 })).toBe("Dots at −6 and 4");
    expect(integerLine.check({ level: 2, a: -12, b: 3, k: 0, lo: -15 })).toBe("Dots at −12 and 3");
    // The question asks for what the answers copy shows: dots.
    expect(JSON.stringify(makeQuestion(integerLine, 2, "dot").card)).toMatch(/with.a.dot\./);
  });
  it("symmetry about 0", () => {
    expect(symmetry.answer({ level: 1, a: 7, b: -12 })).toBe(`−7${L}12`);
    expect(symmetry.check({ level: 1, a: -3, b: 9 })).toBe(`3${L}−9`);
    expect(symmetry.answer({ level: 2, a: -9, b: 6 })).toBe("−9");
    expect(symmetry.answer({ level: 2, a: 11, b: -4 })).toBe("11");
    expect(symmetry.answer({ level: 3, a: 7, b: 0, kind: "apart" })).toBe(`−7${L}7`);
    expect(symmetry.check({ level: 3, a: 9, b: 0, kind: "temperature" })).toBe(`Midday = 9 °C${L}Midnight = −9 °C`);
    // Believable temperatures: a fall of at most 20 °C.
    expect(symmetry.problems({ level: 3, a: 30, b: 0, kind: "temperature" }, 3)).not.toEqual([]);
    for (let i = 0; i < 200; i++) { const q = makeQuestion(symmetry, 3, `t${i}`); if (q.values.kind === "temperature") expect(q.values.a).toBeLessThanOrEqual(10); }
    expect(symmetry.check({ level: 3, a: 12, b: 0, kind: "sea" })).toBe(`Bird = 12 m${L}Fish = −12 m`);
    // Level 3 never tells pupils to halve.
    for (let i = 0; i < 40; i++) expect(JSON.stringify(makeQuestion(symmetry, 3, `h${i}`).card)).not.toMatch(/half of/);
  });
  it("orders decimals with the same number of places", () => {
    expect(orderDecimals.answer({ level: 3, units: [345, 534, 435, 453, 354], dp: 2, base: 0, way: "up" })).toBe(`3.45${L}3.54${L}4.35${L}4.53${L}5.34`);
    expect(orderDecimals.answer({ level: 1, units: [34, 29, 31, 26, 38], dp: 1, base: 20, way: "down" })).toBe(`3.8${L}3.4${L}3.1${L}2.9${L}2.6`);
  });
  it("reads a scale whose interval is not 0.1", () => {
    // 2 to 4 labelled every 1 in steps of 0.2: the arrow at the third tick after 2 is 2.6.
    expect(decimalLine.answer({ level: 4, scale: { min: 20, max: 40, step: 2, dp: 1, labelEvery: 5 }, at: [26] })).toBe("2.6");
    expect(decimalLine.check({ level: 4, scale: { min: 300, max: 400, step: 5, dp: 2, labelEvery: 10 }, at: [335] })).toBe("3.35");
    expect(decimalLine.check({ level: 4, scale: { min: 20, max: 70, step: 5, dp: 1, labelEvery: 4 }, at: [45] })).toBe("4.5");
    expect(decimalLine.problems({ level: 4, scale: { min: 20, max: 70, step: 5, dp: 1, labelEvery: 4 }, at: [50] }, 4)).toContain("A level 4 answer is a decimal, not a whole number.");
    // Level 4 never says what an interval is worth.
    for (let i = 0; i < 40; i++) expect(JSON.stringify(makeQuestion(decimalLine, 4, `iv${i}`).card)).not.toMatch(/interval is worth/);
  });
  it("compares with <, > and =", () => {
    expect(compareNumbers.answer({ level: 2, a: { u: -8, dp: 0 }, b: { u: -3, dp: 0 } })).toBe("<");
    expect(compareNumbers.check({ level: 2, a: { u: 0, dp: 0 }, b: { u: -4, dp: 0 } })).toBe(">");
    expect(compareNumbers.answer({ level: 3, a: { u: 5, dp: 1 }, b: { u: 50, dp: 2 } })).toBe("=");
    expect(compareNumbers.check({ level: 3, a: { u: 347, dp: 2 }, b: { u: 374, dp: 2 } })).toBe("<");
    expect(compareNumbers.check({ level: 4, a: { n: 3, d: 4 }, b: { u: 7, dp: 1 } })).toBe(">");
    expect(compareNumbers.check({ level: 4, a: { u: 25, dp: 2 }, b: { n: 1, d: 4 } })).toBe("=");
    expect(compareNumbers.check({ level: 1, a: { u: 40312, dp: 0 }, b: { u: 40132, dp: 0 } })).toBe(">");
  });
  it("correct sign: the pupil's sign is never the answer", () => {
    for (let i = 0; i < 200; i++) {
      const q = makeQuestion(correctSign, 1 + (i % 2), `w${i}`);
      expect(q.values.wrong).not.toBe(q.answer);
    }
  });
  it("compound inequalities, smallest first", () => {
    expect(compoundChain.answer({ level: 3, tenths: [40, -10, 5] })).toBe("−1 < 0.5 < 4");
    expect(compoundChain.problems({ level: 1, tenths: [300, 0, 120] }, 1)).toContain("Whole numbers from 1 to 50.");
    expect(compoundChain.check({ level: 4, tenths: [27, -30, 24, 0] })).toBe("−3 < 0 < 2.4 < 2.7");
    expect(missingPiece.answer({ level: 1, lo: -3, hi: -1, dp: 0, nums: [], shown: "", name: "Sam" })).toBe("−2");
    expect(missingPiece.check({ level: 1, lo: -3, hi: -1, dp: 0, nums: [], shown: "", name: "Sam", down: true })).toBe("−2");
    expect(JSON.stringify(missingPiece.card({ level: 1, lo: -3, hi: -1, dp: 0, nums: [], shown: "", name: "Sam", down: true }))).toContain("−1 >");
    expect(missingPiece.check({ level: 2, lo: 39, hi: 41, dp: 1, nums: [], shown: "", name: "Sam" })).toBe("4.0");
    expect(missingPiece.check({ level: 3, lo: -3, hi: 2, dp: 0, nums: [], shown: "", name: "Sam" })).toBe(`−2${L}−1${L}0${L}1`);
    expect(missingPiece.check({ level: 4, lo: 0, hi: 0, dp: 0, nums: [-4, -1, 2], shown: "−1 < −4 < 2", name: "Sam" })).toBe("−4 < −1 < 2");
  });
});

describe("NP3.01 and the ≠, ≤, ≥ signs by hand", () => {
  it("the value of a digit", () => {
    expect(digitValue.answer({ level: 1, u: 374615, dp: 0, place: 4 })).toBe(sp("70 000"));
    expect(digitValue.check({ level: 2, u: 3042615, dp: 0, place: 6 })).toBe(sp("3 000 000"));
    expect(digitValue.answer({ level: 3, u: 75, dp: 3, place: -2 })).toBe("0.07");
    expect(digitValue.check({ level: 3, u: 4375, dp: 3, place: -3 })).toBe("0.005");
    expect(digitValue.check({ level: 4, u: 4372615, dp: 0, place: 5 })).toBe("hundred thousands");
    expect(digitValue.answer({ level: 4, u: 12048, dp: 3, place: -2 })).toBe("hundredths");
    expect(digitValue.problems({ level: 1, u: 37475, dp: 0, place: 3 }, 1)).toContain("The asked digit is in the number, not 0, and appears only once.");
  });
  it("writes a number from its parts", () => {
    expect(partition.answer({ level: 1, u: 3402056, dp: 0, words: false, missing: 99 })).toBe(sp("3 402 056"));
    expect(partition.check({ level: 1, u: 3402056, dp: 0, words: false, missing: 99 })).toBe(sp("3 402 056"));
    expect(partition.check({ level: 3, u: 4307, dp: 3, words: true, missing: 99 })).toBe("4.307");
    expect(partition.check({ level: 4, u: 3402056, dp: 0, words: false, missing: 5 })).toBe(sp("400 000"));
    expect(partition.check({ level: 4, u: 5208, dp: 3, words: false, missing: -3 })).toBe("0.008");
    // The tenths can be the empty place, and a decimal can have two parts.
    expect(partition.check({ level: 3, u: 4037, dp: 3, words: false, missing: 99 })).toBe("4.037");
    expect(partition.problems({ level: 3, u: 507, dp: 2, words: false, missing: 99 }, 3)).toEqual([]);
    expect(partition.check({ level: 3, u: 507, dp: 2, words: false, missing: 99 })).toBe("5.07");
    expect(partition.problems({ level: 3, u: 4307, dp: 3, words: false, missing: 99 }, 3)).toEqual([]);
    const tenths = Array.from({ length: 200 }, (_, i) => makeQuestion(partition, 3, `z${i}`).values).filter((v) => digitAt3(v.u, v.dp, -1) === 0);
    expect(tenths.length).toBeGreaterThan(40);
    expect(Array.from({ length: 200 }, (_, i) => makeQuestion(partition, 3, `y${i}`).values).some((v) => v.dp === 2)).toBe(true);
    const c = JSON.stringify(makeQuestion(partition, 2, "w").card);
    expect(c).toMatch(/millions|million/);
  });
  it("finds the wrong value of a digit", () => {
    expect(digitMistake.answer({ level: 2, u: 75, dp: 3, place: -2, said: -1, name: "Amy" })).toBe("7 hundredths");
    expect(digitMistake.check({ level: 2, u: 75, dp: 3, place: -2, said: -1, name: "Amy" })).toBe("7 hundredths");
    expect(digitMistake.check({ level: 1, u: 2405318, dp: 0, place: 5, said: 3, name: "Sam" })).toBe(sp("400 000"));
    expect(digitMistake.check({ level: 3, u: 4030205, dp: 0, place: 99, said: 99, name: "Zara" })).toBe(sp("4 030 205"));
    expect(digitMistake.check({ level: 3, u: 3045, dp: 3, place: 99, said: 99, name: "Zara" })).toBe("3.045");
    expect(digitMistake.problems({ level: 3, u: 3045, dp: 3, place: 99, said: 99, name: "Zara" }, 3)).toEqual([]);
    expect(digitMistake.problems({ level: 3, u: 708, dp: 2, place: 99, said: 99, name: "Zara" }, 3)).toEqual([]);
    expect(JSON.stringify(digitMistake.card({ level: 3, u: 3045, dp: 3, place: 99, said: 99, name: "Zara" }))).toContain("Zara writes 3.45.");
    // About half of level 3 is decimals, and the tenths is often the missing place.
    const l3 = Array.from({ length: 400 }, (_, i) => makeQuestion(digitMistake, 3, `d${i}`).values).filter((v) => v.dp > 0);
    expect(l3.length).toBeGreaterThan(160);
    expect(l3.filter((v) => digitAt3(v.u, v.dp, -1) === 0).length).toBeGreaterThan(40);
    const q = makeQuestion(digitMistake, 3, "z");
    // The printed words never hold the answer (it is only in the hidden line and hidden table cells).
    expect(JSON.stringify(q.card.items.filter((i) => i.type === "text"))).not.toContain(q.answer);
  });
  it("≠, ≤ and ≥", () => {
    const none = { list: [], words: false };
    expect(signsTrueFalse.answer({ level: 1, sign: "≠", a: { u: 5, dp: 1 }, b: { u: 5, dp: 2 }, ...none })).toBe("True");
    expect(signsTrueFalse.check({ level: 1, sign: "≠", a: { u: 5, dp: 1 }, b: { u: 50, dp: 2 }, ...none })).toBe("False");
    expect(signsTrueFalse.check({ level: 1, sign: "≠", a: { u: -7, dp: 0 }, b: { u: -7, dp: 0 }, ...none })).toBe("False");
    expect(signsTrueFalse.check({ level: 1, sign: "≠", a: { u: -7, dp: 0 }, b: { u: -4, dp: 0 }, ...none })).toBe("True");
    expect(signsTrueFalse.problems({ level: 1, sign: "≠", a: { u: -7, dp: 0 }, b: { u: 4, dp: 0 }, ...none }, 1)).toEqual([]);
    // Level 1's negative cards are true and false about equally, so the number-line hint never gives the answer.
    const neg = Array.from({ length: 600 }, (_, i) => makeQuestion(signsTrueFalse, 1, `n${i}`)).filter((q) => q.values.a.dp === q.values.b.dp);
    const negTrue = neg.filter((q) => q.answer === "True").length / neg.length;
    expect(negTrue).toBeGreaterThan(0.35);
    expect(negTrue).toBeLessThan(0.65);
    expect(signsTrueFalse.check({ level: 2, sign: "≤", a: { u: 7, dp: 0 }, b: { u: 7, dp: 0 }, ...none })).toBe("True");
    expect(signsTrueFalse.check({ level: 2, sign: "≥", a: { u: -8, dp: 0 }, b: { u: -3, dp: 0 }, ...none })).toBe("False");
    const list = [23, 25, 31, 19, 26].map((u) => ({ u, dp: 1 }));
    expect(signsTrueFalse.check({ level: 3, sign: "≥", a: { u: 25, dp: 1 }, b: { u: 25, dp: 1 }, list, words: true })).toBe(`2.5${L}3.1${L}2.6`);
  });
});
