import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import {
  NP3_DECIMALS,
  correctOrder,
  fmt,
  largestSmallestDecimal,
  largestSmallestMixed,
  midpoint,
  midpointLine,
  missingNumber,
  orderDecimals,
  orderMixed,
  otherEnd,
} from "./np3-decimals";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const F = (f: unknown) => f as QuestionFamily<unknown>;
// [family, fewest distinct questions a level, highest share of one answer a level].
const FAMILIES: [QuestionFamily<unknown>, number[], number[]][] = [
  [F(orderDecimals), [2000, 2000, 2000, 2000], [0.01, 0.01, 0.01, 0.01]],
  [F(largestSmallestDecimal), [2000, 2000, 2000], [0.06, 0.06, 0.08]],
  [F(correctOrder), [2000, 2000, 2000], [0.01, 0.01, 0.01]],
  [F(orderMixed), [2000, 2000, 2000], [0.01, 0.01, 0.01]],
  [F(largestSmallestMixed), [2000, 2000, 2000], [0.06, 0.15, 0.15]],
  [F(missingNumber), [2000, 2000, 2000], [0.15, 0.15, 0.06]],
  [F(midpoint), [600, 600, 1500], [0.05, 0.05, 0.03]],
  [F(midpointLine), [300, 300, 300], [0.05, 0.05, 0.05]],
  [F(otherEnd), [400, 300, 1000], [0.05, 0.08, 0.03]],
];

const HELPS = ["full", "frame", "none"] as const;
const FORMS = ["card", "part"] as const;
const template = (help: string, form: string) => ({ title: "", items: [], help, form }) as unknown as Card;

/** Every answer line's hidden answer in a card, in order (an answer frame's blanks joined with ", "). */
const hidden = (c: Card): string[] =>
  (c.items as unknown as { type: string; answer?: string; blanks?: { answer: string }[] }[])
    .filter((i) => i.type === "answerLine")
    .map((i) => (i.blanks ? i.blanks.map((b) => b.answer).join(", ") : i.answer!));
const texts = (c: Card) => (c.items as unknown as { type: string; text?: string }[]).filter((i) => i.type === "text").map((i) => i.text!.replace(/\u00a0/g, " "));

describe("NP3_DECIMALS", () => {
  it("holds every family once, ids np3.06, np3.07 and np3.10", () => {
    expect(NP3_DECIMALS).toHaveLength(FAMILIES.length);
    expect(new Set(NP3_DECIMALS.map((f) => f.id)).size).toBe(NP3_DECIMALS.length);
    for (const f of NP3_DECIMALS) {
      expect(f.id).toMatch(/^np3\.(06|07|10)-[a-z-]+$/);
      expect(f.objective).toBe(f.id.slice(0, 6).toUpperCase());
    }
  });
});

describe.each(FAMILIES)("%s", (fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed.slice(0, 3)).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(Math.ceil(distinct[l.level - 1] * Math.min(1, SAMPLES / 3000)));
      expect(r.topAnswer.share).toBeLessThan(share[l.level - 1]);
      for (const counts of Object.values(r.features)) {
        const made = Object.values(counts).reduce((a, b) => a + b, 0);
        for (const n of Object.values(counts)) if (Object.keys(counts).length > 1) expect(n / made).toBeGreaterThan(0.005);
      }
    }
  }, 300_000);

  it("30 cards are valid and fit at printed size in every help and form", () => {
    for (let i = 0; i < 30; i++) {
      const level = 1 + (i % fam.levels.length);
      const h = HELPS[i % 3], f = FORMS[Math.floor(i / 3) % 2];
      const q = makeQuestion(fam, level, `fit${i}`, { template: template(h, f) });
      expect(cardSchema.safeParse(q.card).success).toBe(true);
      expect(cardFit(q.card, fam.columns ?? 2).issues).toEqual([]);
      // The last answer line holds the answer; nothing prints a hyphen for a minus or an em dash.
      expect(hidden(q.card).at(-1)).toBe(q.answer);
      for (const t of texts(q.card)) expect(t).not.toMatch(/(^|\s)-\d|\u2014/);
    }
  }, 300_000);

  it("help and form never change the values or the answer", () => {
    for (let i = 0; i < 6; i++) {
      const level = 1 + (i % fam.levels.length);
      const base = makeQuestion(fam, level, `same${i}`);
      for (const h of HELPS) for (const f of FORMS) {
        const q = makeQuestion(fam, level, `same${i}`, { template: template(h, f) });
        expect(q.answer).toBe(base.answer);
        expect(fam.key(q.values)).toBe(fam.key(base.values));
      }
    }
  });

  it("refuses an unknown help or form", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: template("lots", "card") })).toThrow(/help/);
    expect(() => makeQuestion(fam, 1, "x", { template: template("full", "sheet") })).toThrow(/form/);
  });

  it("a set of 6 repeats nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
  });
});

const n = (t: number, dp?: number) => ({ t, dp: dp ?? (t % 1000 === 0 ? 0 : t % 100 === 0 ? 1 : t % 10 === 0 ? 2 : 3) });

describe("NP3 decimals answers, worked by hand", () => {
  it("numbers print with a true minus and their written decimal places", () => {
    expect(fmt(-1250)).toBe("−1.25");
    expect(fmt(3400, 2)).toBe("3.40");
    expect(fmt(70)).toBe("0.07");
    expect(fmt(0)).toBe("0");
    expect(() => fmt(125, 1)).toThrow();
  });

  it("order decimals: 0.4 is bigger than 0.35, and 0.125 smaller than 0.5", () => {
    const v = { nums: [n(400), n(350), n(402), n(380)], way: "up" as const };
    expect(orderDecimals.problems({ nums: [n(400), n(350), n(380), n(410)], way: "up" }, 1)).toEqual([]);
    expect(orderDecimals.answer(v)).toBe("0.35, 0.38, 0.4, 0.402");
    expect(orderDecimals.check(v)).toBe("0.35, 0.38, 0.4, 0.402");
    const big = { nums: [n(500), n(125), n(1050), n(375)], way: "down" as const };
    expect(orderDecimals.answer(big)).toBe("1.05, 0.5, 0.375, 0.125");
    // Trailing zero kept as written: 3.40 stays 3.40.
    const zeros = { nums: [n(3400, 2), n(3050), n(3045), n(3300)], way: "up" as const };
    expect(orderDecimals.problems(zeros, 3)).toEqual([]);
    expect(orderDecimals.answer(zeros)).toBe("3.045, 3.05, 3.3, 3.40");
    expect(orderDecimals.check(zeros)).toBe("3.045, 3.05, 3.3, 3.40");
  });

  it("order decimals: the full table leaves the filling zeros to write; frame leaves every digit", () => {
    const v = { nums: [n(400), n(350), n(402), n(380)], way: "up" as const };
    const table = (help: string) => orderDecimals.card(v, template(help, "card")).items.find((i) => i.type === "table") as unknown as { columns: string[]; rows: { text: string; state: string }[][] };
    const full = table("full");
    expect(full.columns).toEqual(["1", ".", "0.1", "0.01", "0.001"]);
    // 0.4: 0 . 4 then the hundredths and thousandths zeros to fill.
    expect(full.rows[0].map((c) => `${c.text}:${c.state[0]}`)).toEqual(["0:s", ".:s", "4:s", "0:h", "0:h"]);
    expect(full.rows[2].map((c) => c.state)).toEqual(["supplied", "supplied", "supplied", "supplied", "supplied"]);
    expect(table("frame").rows[1].map((c) => c.state)).toEqual(["hidden", "supplied", "hidden", "hidden", "hidden"]);
    expect(orderDecimals.card(v, template("none", "card")).items.some((i) => i.type === "table")).toBe(false);
  });

  it("largest or smallest decimal: longer is larger would pick the wrong one", () => {
    const v = { nums: [n(600), n(580), n(605), n(61)], ask: "largest" as const };
    expect(largestSmallestDecimal.answer(v)).toBe("0.605");
    expect(largestSmallestDecimal.check(v)).toBe("0.605");
    const s = { nums: [n(80), n(700), n(707), n(77), n(170)], ask: "smallest" as const };
    expect(largestSmallestDecimal.answer(s)).toBe("0.077");
    expect(largestSmallestDecimal.problems(s, 3)).toEqual([]);
  });

  it("correct order: the pupil's list reads the decimal digits as whole numbers", () => {
    const v = { nums: [n(500), n(250), n(125), n(750)], name: 0 };
    const card = correctOrder.card(v);
    expect(texts(card)[1]).toBe("0.5,  0.25,  0.75,  0.125");
    expect(correctOrder.answer(v)).toBe("0.125, 0.25, 0.5, 0.75");
    expect(correctOrder.check(v)).toBe("0.125, 0.25, 0.5, 0.75");
    expect(correctOrder.problems(v, 2)).toEqual([]);
  });

  it("order integers and decimals: −1.2 < −0.5, and 2.95 < 3 < 3.1", () => {
    const neg = { nums: [n(-500), n(-1200), n(-250), n(-2000)], way: "up" as const };
    expect(orderMixed.problems(neg, 2)).toEqual([]);
    expect(orderMixed.answer(neg)).toBe("−2, −1.2, −0.5, −0.25");
    expect(orderMixed.check(neg)).toBe("−2, −1.2, −0.5, −0.25");
    const pos = { nums: [n(3000), n(2950), n(3100), n(800)], way: "down" as const };
    expect(orderMixed.answer(pos)).toBe("3.1, 3, 2.95, 0.8");
    expect(orderMixed.check(pos)).toBe("3.1, 3, 2.95, 0.8");
    const both = { nums: [n(-1500), n(300), n(-350), n(2000)], way: "up" as const };
    expect(orderMixed.answer(both)).toBe("−1.5, −0.35, 0.3, 2");
    // The number line in tenths runs from −2 to 2 with whole numbers labelled.
    const line = orderMixed.card(both).items.find((i) => i.type === "diagram") as unknown as { diagram: { tool: string; spec: { axis: { minimum: string; maximum: string; step: string } } } };
    expect(line.diagram.tool).toBe("number-line");
    expect(line.diagram.spec.axis).toMatchObject({ minimum: "-2", maximum: "2", step: "0.1" });
  });

  it("largest or smallest of integers and decimals: ignoring the sign would pick the wrong one", () => {
    const v = { nums: [n(-500), n(-1200), n(-250), n(-2000), n(-1050)], ask: "largest" as const };
    expect(largestSmallestMixed.answer(v)).toBe("−0.25");
    expect(largestSmallestMixed.check(v)).toBe("−0.25");
    expect(largestSmallestMixed.problems(v, 2)).toEqual([]);
  });

  it("largest or smallest, level 3: the answer is never the only number of its sign (round 2 review)", () => {
    const lonePositive = { nums: [n(-500), n(-1200), n(370), n(-2000), n(-1050)], ask: "largest" as const };
    expect(largestSmallestMixed.problems(lonePositive, 3)).toContain("Level 3 largest has at least two positive numbers to compare.");
    const twoPositives = { nums: [n(-500), n(-1200), n(370), n(1000), n(-1050)], ask: "largest" as const };
    expect(largestSmallestMixed.problems(twoPositives, 3)).toEqual([]);
    const loneNegative = { nums: [n(-500), n(1200), n(370), n(2000), n(1050)], ask: "smallest" as const };
    expect(largestSmallestMixed.problems(loneNegative, 3)).toContain("Level 3 smallest has at least two negative numbers to compare.");
    for (let i = 0; i < 300; i++) {
      const q = makeQuestion(largestSmallestMixed, 3, `sign${i}`);
      const v = q.values as { nums: { t: number }[]; ask: "largest" | "smallest" };
      expect(v.nums.filter((x) => (v.ask === "largest" ? x.t > 0 : x.t < 0)).length).toBeGreaterThanOrEqual(2);
    }
  });

  it("missing number: the only integer, or the only 1 dp number, that fits", () => {
    const v = { nums: [n(-2400), n(-1800), n(-1000), n(-600)], gap: 2, kind: "integer" as const };
    expect(missingNumber.problems(v, 2)).toEqual([]);
    expect(missingNumber.answer(v)).toBe("−1");
    expect(missingNumber.check(v)).toBe("−1");
    expect(texts(missingNumber.card(v))[1]).toBe("−2.4,  −1.8,  □,  −0.6");
    const t = { nums: [n(-470), n(-400), n(-320), n(-250)], gap: 1, kind: "tenth" as const };
    expect(missingNumber.problems(t, 3)).toEqual([]);
    expect(missingNumber.answer(t)).toBe("−0.4");
    expect(missingNumber.check(t)).toBe("−0.4");
    // Level 3 (round 1 review): the line covers the tenths that hold the list, in hundredths, so the numbers can be
    // told apart; three tenths long, so the missing tenth is not simply the middle label.
    type Line = { diagram: { tool: string; spec: { axis: { minimum: string; maximum: string; step: string; labelEvery: number } } } };
    for (const help of ["full", "frame"]) {
      const line = missingNumber.card(t, template(help, "card")).items.find((i) => i.type === "diagram") as unknown as Line;
      expect(line.diagram.spec.axis).toMatchObject({ minimum: "-0.5", maximum: "-0.2", step: "0.01", labelEvery: 10 });
    }
    const inTwo = { nums: [n(-2160), n(-2140), n(-2100), n(-2040)], gap: 2, kind: "tenth" as const };
    const wide = missingNumber.card(inTwo).items.find((i) => i.type === "diagram") as unknown as Line;
    expect(wide.diagram.spec.axis).toMatchObject({ minimum: "-2.3", maximum: "-2", step: "0.01" });
    expect(missingNumber.problems(inTwo, 3)).toEqual([]);
    expect(missingNumber.problems({ ...t, nums: [n(-470), n(-400), n(-320), n(150)] }, 3)).toContain("Level 3 numbers fit on a line three tenths long, in hundredths.");
    // Two integers between the neighbours: refused.
    const two = { nums: [n(1500), n(2000), n(3500), n(4200)], gap: 1, kind: "integer" as const };
    expect(missingNumber.check(two)).toBe("2 numbers fit");
  });

  it("midpoint: add and halve, in either order", () => {
    expect(midpoint.answer({ a: 14000, b: 30000 })).toBe("22");
    expect(midpoint.answer({ a: 30000, b: 13000 })).toBe("21.5");
    expect(midpoint.check({ a: 30000, b: 13000 })).toBe("21.5");
    expect(midpoint.answer({ a: 2300, b: 4600 })).toBe("3.45");
    expect(midpoint.check({ a: 2300, b: 4600 })).toBe("3.45");
    // Halving only the second number: 0 and 8 gives 4 either way, so it is refused.
    expect(midpoint.problems({ a: 0, b: 8000 }, 1)).toContain("Halving only the second number gives a different answer.");
    expect(hidden(midpoint.card({ a: 14000, b: 30000 }))).toEqual(["44", "22"]);
    expect(hidden(midpoint.card({ a: 14000, b: 30000 }, template("frame", "card")))).toEqual(["14, 30", "22"]);
  });

  it("midpoint on a number line: read A and B, then halfway", () => {
    const v = { min: 20000, step: 5000, intervals: 20, labelEvery: 4, a: 35000, b: 60000 };
    expect(midpointLine.problems(v, 2)).toEqual([]);
    expect(midpointLine.answer(v)).toBe("47.5");
    expect(midpointLine.check(v)).toBe("47.5");
    const t = { min: 3000, step: 100, intervals: 20, labelEvery: 5, a: 3300, b: 4600 };
    expect(midpointLine.answer(t)).toBe("3.95");
    expect(midpointLine.check(t)).toBe("3.95");
    expect(hidden(midpointLine.card(t))).toEqual(["3.3, 4.6", "7.9", "3.95"]);
  });

  it("other end: the same gap again past the midpoint", () => {
    expect(otherEnd.answer({ a: 12000, m: 20000 })).toBe("28");
    expect(otherEnd.check({ a: 12000, m: 20000 })).toBe("28");
    expect(otherEnd.answer({ a: 30000, m: 18000 })).toBe("6");
    expect(otherEnd.check({ a: 30000, m: 18000 })).toBe("6");
    expect(otherEnd.answer({ a: 2400, m: 3100 })).toBe("3.8");
    expect(otherEnd.problems({ a: 30000, m: 10000 }, 2)).toContain("The other number is not negative.");
  });
});
