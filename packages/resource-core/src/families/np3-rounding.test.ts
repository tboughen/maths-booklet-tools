import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import {
  NP3_ROUNDING, np308Round, np308RoundsTo, np308WrongStep, np309Round, np309RoundsTo, np311Round, np311RoundsTo, np311WrongStep,
  np312Round, np312RoundsTo, np312WrongStep, np313CheckAnswer, np313Estimate, np313WrongStep, roundByDigits, roundByLine, sfPlaceByDigits,
  sfPlaceByValue,
} from "./np3-rounding";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level (of 3,000), highest share of one answer].
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [np308Round as QuestionFamily<unknown>, [1000, 1500, 2000, 1100, 2000], 0.15], // nearest 1000 of a four-digit number: nine answers
  [np308RoundsTo as QuestionFamily<unknown>, [2500, 2500, 2500, 2500], 0.02],
  [np308WrongStep as QuestionFamily<unknown>, [2000, 2000, 1400], 0.06],
  [np309Round as QuestionFamily<unknown>, [1500, 1500, 1500], 0.08],
  [np309RoundsTo as QuestionFamily<unknown>, [2500, 2500, 1200], 0.15], // a missing digit: ten answers
  [np311Round as QuestionFamily<unknown>, [2000, 2500, 1800, 2500], 0.03],
  [np311RoundsTo as QuestionFamily<unknown>, [2500, 2500, 2000], 0.15],
  [np311WrongStep as QuestionFamily<unknown>, [2500, 1500, 1200], 0.03],
  [np312Round as QuestionFamily<unknown>, [1200, 900, 600, 200], 0.25], // up to the next power of ten: five answers
  [np312RoundsTo as QuestionFamily<unknown>, [2500, 2500], 0.02],
  [np312WrongStep as QuestionFamily<unknown>, [2000, 900, 800], 0.07],
  [np313Estimate as QuestionFamily<unknown>, [2500, 2000, 2500, 2500], 0.08],
  [np313CheckAnswer as QuestionFamily<unknown>, [2500, 2000, 2500], 0.12],
  [np313WrongStep as QuestionFamily<unknown>, [2500, 2000, 2500], 0.1],
];
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).flatMap((help) =>
  (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card));

describe.each(FAMILIES)("%s", (fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share).toBeLessThan(share);
    }
  }, 300_000);

  it("cards are valid and fit at printed size in every help and form", () => {
    for (let i = 0; i < 30; i++) {
      for (const template of TEMPLATES) {
        const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
        expect(cardSchema.safeParse(q.card).success).toBe(true);
        expect(cardFit(q.card, fam.columns ?? 2).issues).toEqual([]);
        const words = JSON.stringify(q.card);
        expect(words).not.toMatch(/NaN|undefined|\u2014/);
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

  it("refuses an unknown help or form", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], help: "some" } as unknown as Card })).toThrow();
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], form: "list" } as unknown as Card })).toThrow();
  });
});

describe("NP3 rounding: hand-worked answers", () => {
  it("has 14 families with NP3 ids", () => {
    expect(NP3_ROUNDING.map((f) => f.id)).toHaveLength(14);
    for (const f of NP3_ROUNDING) expect(f.id).toMatch(/^np3\.(08|09|11|12|13)-/);
  });

  it("place value and the number line agree on the unit plan's examples", () => {
    const cases: [string, number, string][] = [
      ["3472", 2, "3500"], ["2970", 2, "3000"], ["4996", 1, "5000"], ["450", 2, "500"], ["48.3", 1, "50"], ["261.8", 2, "300"],
      ["3.49", 0, "3"], ["9.7", 0, "10"], ["2.5", 0, "3"], ["3.96", -1, "4.0"], ["3.446", -1, "3.4"], ["2.4738", -3, "2.474"], ["5.03", -1, "5.0"],
    ];
    for (const [s, p, want] of cases) {
      expect(roundByDigits(s, p)).toBe(want);
      const [w, f = ""] = s.split(".");
      expect(roundByLine({ m: Number(w + f), dp: f.length }, p)).toBe(want);
    }
  });

  it("1 significant figure: leading zeros are not significant", () => {
    expect(sfPlaceByDigits("0.0372")).toBe(-2);
    expect(sfPlaceByValue({ m: 372, dp: 4 })).toBe(-2);
    expect(sfPlaceByDigits("4721")).toBe(3);
    expect(np312Round.answer({ n: { m: 372, dp: 4 }, p: -2, sf: true })).toBe("0.04");
    expect(np312Round.answer({ n: { m: 96, dp: 0 }, p: 1, sf: true })).toBe("100");
    expect(np312Round.answer({ n: { m: 97, dp: 2 }, p: -1, sf: true })).toBe("1");
    expect(np312Round.answer({ n: { m: 4721, dp: 0 }, p: 3, sf: true })).toBe("5000");
  });

  it("which numbers round to 400, and the missing digit", () => {
    const v = { kind: "pick" as const, T: { m: 400, dp: 0 }, p: 2, sf: false, halfway: true, list: [352, 449, 450, 350, 461].map((m) => ({ m, dp: 0 })) };
    expect(np308RoundsTo.answer(v)).toBe("352,   449,   350");
    expect(np308RoundsTo.check(v)).toBe("352,   449,   350");
    // 2□.6 rounded to the nearest whole number is 25: the digit is 4. 1□.7 to 20: the digit is 9.
    expect(np309RoundsTo.answer({ kind: "digit", n: { m: 246, dp: 1 }, p: 0, box: 1 })).toBe("4");
    expect(np309RoundsTo.check({ kind: "digit", n: { m: 197, dp: 1 }, p: 0, box: 1 })).toBe("9");
  });

  it("find the mistake: dropped zeros, rounding twice, a lost zero", () => {
    expect(np308WrongStep.answer({ n: { m: 3472, dp: 0 }, p: 2, sf: false, mistake: "zeros", name: "Dev" })).toBe("Wrong, 3500");
    expect(np308WrongStep.answer({ n: { m: 4648, dp: 0 }, p: 2, sf: false, mistake: "twice", name: "Dev" })).toBe("Wrong, 4600");
    expect(np311WrongStep.check({ n: { m: 396, dp: 2 }, p: -1, sf: false, mistake: "zero", name: "Mia" })).toBe("Wrong, 4.0");
    expect(np312WrongStep.answer({ n: { m: 372, dp: 4 }, p: -2, sf: true, mistake: "zeros", name: "Mia" })).toBe("Wrong, 0.04");
    expect(np308WrongStep.answer({ n: { m: 450, dp: 0 }, p: 2, sf: false, mistake: "right", name: "Sam" })).toBe("Right, 500");
  });

  it("estimates: 38.2 × 4.9 ≈ 200, 612 ÷ 29 ≈ 20, 0.48 × 612 ≈ 300", () => {
    const d = (s: string) => { const [w, f = ""] = s.split("."); return { m: Number(w + f), dp: f.length }; };
    expect(np313Estimate.answer({ form: "mul", nums: [d("38.2"), d("4.9")] })).toBe("200");
    expect(np313Estimate.check({ form: "mul", nums: [d("38.2"), d("4.9")] })).toBe("200");
    expect(np313Estimate.answer({ form: "div", nums: [d("612"), d("29")] })).toBe("20");
    expect(np313Estimate.answer({ form: "mul", nums: [d("0.48"), d("612")] })).toBe("300");
    expect(np313Estimate.answer({ form: "addMul", nums: [d("31.6"), d("4.2"), d("19")] })).toBe("110");
    expect(np313CheckAnswer.answer({ form: "mul", nums: [d("38.2"), d("4.9")], shift: 1, name: "Ben" })).toBe("200, No");
    expect(np313CheckAnswer.check({ form: "mul", nums: [d("38.2"), d("4.9")], shift: 0, name: "Ben" })).toBe("200, Yes");
    expect(np313WrongStep.answer({ form: "mul", nums: [d("38.2"), d("4.9")], mistake: "cut", at: 1, name: "Ali" })).toBe("Line 2, 200");
    expect(np313WrongStep.check({ form: "mul", nums: [d("38.2"), d("4.9")], mistake: "keep", at: 0, name: "Ali" })).toBe("Line 4, 200");
  });
});

type LineSpec = { markers?: unknown[]; solution?: { kind: string; points: { value: string }[] }; teaching?: { solutionVisible?: boolean; labels: Record<string, string> } };
const lineOf = (card: Card) => (card.items.find((i) => i.type === "diagram") as unknown as { diagram: { spec: LineSpec } } | undefined)?.diagram.spec;
const labels = (card: Card) => lineOf(card)?.teaching?.labels ?? {};
const tpl = (help: string) => ({ title: "", items: [], help }) as unknown as Card;
const cardText = (card: Card) => JSON.stringify(card.items.filter((i) => i.type === "text"));

describe("NP3 rounding: number lines never give the answer away", () => {
  it("blanks the rounding points and the halfway point (frame)", () => {
    const q = makeQuestion(np308Round, 2, "frame1", { template: tpl("frame") });
    const { n } = q.values as { n: { m: number } };
    const lower = Math.floor(n.m / 100) * 100;
    expect(labels(q.card)).toEqual({ [String(lower)]: "answer-line", [String(lower + 100)]: "answer-line", [String(lower + 50)]: "answer-line" });
  });
  it("blanks the halfway points around the rounded number", () => {
    const q = makeQuestion(np309RoundsTo, 1, "frame2", { template: tpl("frame") });
    const T = (q.values as { T: { m: number } }).T.m;
    expect(labels(q.card)).toEqual({ [`${2 * T - 1}/2`]: "answer-line", [`${2 * T + 1}/2`]: "answer-line" });
  });
  it("no arrow at the number on a pupil copy: its place is a hidden solution point, in every help", () => {
    for (const fam of [np308Round, np309Round, np311Round, np312Round, np308WrongStep, np311WrongStep, np312WrongStep] as QuestionFamily<unknown>[])
      for (const help of ["full", "frame"])
        for (const l of fam.levels) {
          const q = makeQuestion(fam, l.level, `arrow${l.level}`, { template: tpl(help) });
          const spec = lineOf(q.card)!;
          expect(spec.markers).toBeUndefined();
          expect(spec.teaching?.solutionVisible).toBe(false);
          expect(spec.solution?.kind).toBe("points");
        }
  });
  it("never prints the halfway rule on a card", () => {
    for (const fam of NP3_ROUNDING as QuestionFamily<unknown>[])
      for (const l of fam.levels)
        for (let i = 0; i < 40; i++)
          expect(cardText(makeQuestion(fam, l.level, `half${i}`, { template: tpl("full") }).card)).not.toMatch(/halfway rounds up/i);
  });
  it("both rounding points are labelled to the target decimal places (22.0, 24.30, 8.560)", () => {
    type Axis = { labelDecimals?: number; groupThousands?: boolean };
    const axis = (card: Card) => (lineOf(card) as unknown as { axis: Axis }).axis;
    // 21.96 to 1 decimal place: the points 21.9 and 22.0; the tool prints 22.0, not 22.
    const v = { n: { m: 2196, dp: 2 }, p: -1, sf: false };
    expect(np311Round.answer(v)).toBe("22.0");
    const card = np311Round.card(v, tpl("full"));
    expect(labels(card)).toEqual({});
    expect(axis(card)).toMatchObject({ labelDecimals: 1, groupThousands: true });
    expect(labels(np311Round.card(v, tpl("frame")))).toEqual({ "219/10": "answer-line", "22": "answer-line", "439/20": "answer-line" });
    expect(axis(np311Round.card({ n: { m: 24296, dp: 3 }, p: -2, sf: false }, tpl("full"))).labelDecimals).toBe(2);
    expect(axis(np311Round.card({ n: { m: 85604, dp: 4 }, p: -3, sf: false }, tpl("full"))).labelDecimals).toBe(3);
    expect(axis(np311RoundsTo.card({ kind: "pick", T: { m: 80, dp: 1 }, p: -1, sf: false, halfway: false, list: [799, 797, 803, 811, 786].map((m) => ({ m, dp: 2 })) }, tpl("full"))).labelDecimals).toBe(1);
    expect(axis(np311WrongStep.card({ n: { m: 2604, dp: 2 }, p: -1, sf: false, mistake: "zero", name: "Mia" }, tpl("full"))).labelDecimals).toBe(1);
    // Whole-number and 1 sf lines keep plain labels (0.096 to 1 sf is 0.1, not 0.10).
    expect(axis(np312Round.card({ n: { m: 96, dp: 3 }, p: -2, sf: true }, tpl("full"))).labelDecimals).toBeUndefined();
    expect(axis(np309Round.card({ n: { m: 97, dp: 1 }, p: 0, sf: false }, tpl("full"))).labelDecimals).toBeUndefined();
  });
  it("1 sf level 1 reaches five-digit numbers, with thousands gaps on the line", () => {
    const v = { n: { m: 47213, dp: 0 }, p: 4, sf: true };
    expect(np312Round.problems(v, 1)).toEqual([]);
    expect(np312Round.answer(v)).toBe("50\u00a0000");
    expect(cardText(np312Round.card(v, tpl("full")))).toContain("47\u00a0213");
    const fives = Array.from({ length: 200 }, (_, i) => makeQuestion(np312Round, 1, `five${i}`).values as { n: { m: number } }).filter((x) => x.n.m >= 10_000);
    expect(fives.length).toBeGreaterThan(10);
  });
});

describe("NP3 rounding: question sentences and halfway cards", () => {
  it("every question sentence ends with a full stop", () => {
    for (const fam of NP3_ROUNDING as QuestionFamily<unknown>[])
      for (const l of fam.levels)
        for (let i = 0; i < 10; i++) {
          const texts = makeQuestion(fam, l.level, `stop${i}`, { template: tpl("none") }).card.items.filter((it) => it.type === "text").map((it) => (it as unknown as { text: string }).text);
          for (const t of texts.filter((x) => !/^Line \d/.test(x) && !/'s answer:/.test(x))) expect(t, `${fam.id} ${l.level}`).toMatch(/[.?]$/);
        }
  });
  it("NP3.09 level 2: every card has at least one halfway number", () => {
    for (let i = 0; i < 300; i++) {
      const v = makeQuestion(np309RoundsTo, 2, `half2-${i}`).values as { T: { m: number }; list: { m: number; dp: number }[] };
      const halves = v.list.filter((d) => d.dp === 1 && (d.m === v.T.m * 10 - 5 || d.m === v.T.m * 10 + 5));
      expect(halves.length).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("NP3 rounding: estimates and sheets", () => {
  const d = (s: string) => { const [w, f = ""] = s.split("."); return { m: Number(w + f), dp: f.length }; };
  it("the 1 sf roundings are pupil blanks in every help that shows them", () => {
    for (const help of ["full", "frame"]) {
      const card = np313Estimate.card({ form: "mul", nums: [d("38.2"), d("4.9")] }, tpl(help));
      expect(cardText(card)).not.toMatch(/≈ 40|≈ 5/);
      const lines = card.items.filter((i) => i.type === "answerLine") as unknown as { prefix: string; answer: string }[];
      expect(lines.slice(0, 2).map((l) => [l.prefix, l.answer])).toEqual([["38.2 ≈", "40"], ["4.9 ≈", "5"]]);
      const check = np313CheckAnswer.card({ form: "mul", nums: [d("38.2"), d("4.9")], shift: 1, name: "Ben" }, tpl(help));
      expect(cardText(check)).not.toMatch(/≈ 40/);
    }
  });
  it("the wrong-line stem names the rule", () => {
    const card = np313WrongStep.card({ form: "mul", nums: [d("38.2"), d("4.9")], mistake: "cut", at: 1, name: "Ali" }, tpl("full"));
    expect(cardText(card)).toMatch(/by rounding each number to 1 significant\u00a0figure\./);
  });
  it("every wrong-line card ends with a 'So … ≈' line, right unless the exact answer is kept", () => {
    const lines = (v: Parameters<typeof np313WrongStep.card>[0]) => np313WrongStep.card(v, tpl("full")).items.filter((i) => i.type === "text").map((i) => (i as unknown as { text: string }).text.replace(/\u00a0(?=\S+$)/, " ")).filter((t) => t.startsWith("Line "));
    expect(lines({ form: "mul", nums: [d("38.2"), d("4.9")], mistake: "cut", at: 1, name: "Ali" })).toEqual(["Line 1:  38.2 ≈ 40", "Line 2:  4.9 ≈ 4", "Line 3:  40 × 4 = 160", "Line 4:  So 38.2 × 4.9 ≈ 160"]);
    expect(lines({ form: "mul", nums: [d("38.2"), d("4.9")], mistake: "zeros", at: 0, name: "Ali" }).at(-1)).toBe("Line 4:  So 38.2 × 4.9 ≈ 2000");
    expect(np313WrongStep.answer({ form: "mul", nums: [d("38.2"), d("4.9")], mistake: "zeros", at: 0, name: "Ali" })).toBe("Line 3, 200");
    expect(np313WrongStep.check({ form: "mul", nums: [d("38.2"), d("4.9")], mistake: "zeros", at: 0, name: "Ali" })).toBe("Line 3, 200");
    // A kept exact answer that is whole prints with no ".0": 40.4 × 90 = 3636.
    expect(lines({ form: "mul", nums: [d("40.4"), d("90")], mistake: "keep", at: 0, name: "Ali" }).at(-1)).toBe("Line 4:  So 40.4 × 90 ≈ 3636");
    for (const l of np313WrongStep.levels)
      for (let i = 0; i < 60; i++) {
        const q = makeQuestion(np313WrongStep, l.level, `so${i}`);
        const ls = cardText(q.card).match(/Line \d:/g) ?? [];
        expect(cardText(q.card)).toMatch(/Line \d: {2}So [^"]+ ≈[ \u00a0][\d\u00a0.]+"/);
        expect(cardText(q.card)).not.toMatch(/\d\.0"/);
        expect(ls.length).toBe((q.values as { nums: unknown[] }).nums.length + 2);
      }
  });
  it("a review sheet level (10 seeds) and the blind sheet (5 seeds) repeat nothing", () => {
    for (const fam of NP3_ROUNDING as QuestionFamily<unknown>[])
      for (const l of fam.levels)
        for (const [prefix, per] of [["sheet", 10], ["blind", 5]] as const) {
          const keys = Array.from({ length: per }, (_, i) => fam.key(makeQuestion(fam, l.level, `${prefix}-${l.level}-${i + 1}`).values));
          expect(new Set(keys).size, `${fam.id} level ${l.level} ${prefix}`).toBe(per);
        }
  });
});
