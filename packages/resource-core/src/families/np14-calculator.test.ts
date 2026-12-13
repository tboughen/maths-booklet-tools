import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import {
  NP14_CALCULATOR, displayOf, np1404Calculate, np1404Calculate3sf, np1404KeySequence, np1404ReadDisplay, ordinary, ordinaryFromSf, roundSfByDigits,
  roundSfByRemainder, sfByDigits, sfByPowers, ex,
} from "./np14-calculator";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level (of 3,000), highest share of one answer].
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [np1404ReadDisplay as QuestionFamily<unknown>, [1800, 2300, 2200, 1600], 0.02],
  [np1404Calculate as QuestionFamily<unknown>, [2800, 2300, 2800, 2800], 0.05], // divide: a chosen exact answer
  [np1404Calculate3sf as QuestionFamily<unknown>, [2900, 2900, 2900], 0.01],
  [np1404KeySequence as QuestionFamily<unknown>, [1600, 1500, 2000], 0.15], // the answer is only the keys after the digits
];
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).flatMap((help) =>
  (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card));
const tpl = (help: string) => ({ title: "", items: [], help }) as unknown as Card;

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
        expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|—/);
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

const sf = (a: string, n: number) => ({ a, n });
type Calc = Parameters<typeof np1404Calculate.answer>[0];
const calc = (level: number, x: [string, number], op: Calc["op"], y: [string, number]): Calc => ({ level, x: sf(...x), op, y: sf(...y) });
type Spec = { display?: { input?: { text: string }; result?: Record<string, { text: string; state: string }> }; keys?: { key: string; state: string }[]; sequence?: string };
const specOf = (card: Card) => (card.items.find((i) => i.type === "diagram") as unknown as { diagram: { spec: Spec } } | undefined)?.diagram.spec;

describe("NP14.04: hand-worked answers", () => {
  it("has 4 families with NP14.04 ids", () => {
    expect(NP14_CALCULATOR.map((f) => f.id)).toEqual(["np14.04-read-display", "np14.04-calculate", "np14.04-calculate-3sf", "np14.04-key-sequence"]);
  });

  it("standard form two ways: by the digits and by powers of ten", () => {
    for (const [s, a, n] of [["400000", "4", 5], ["0.0625", "6.25", -2], ["7714.285714", "7.714285714", 3], ["0.00035", "3.5", -4], ["9", "9", 0]] as const) {
      expect(sfByDigits(ex(s))).toEqual({ a, n });
      expect(sfByPowers(ex(s))).toEqual({ a, n });
    }
    expect(ordinary(ex("540000000"))).toBe("540 000 000");
    expect(ordinaryFromSf(sf("5.4", 8))).toBe("540 000 000");
    expect(ordinaryFromSf(sf("3.5", -4))).toBe("0.00035");
    expect(ordinary(ex("0.00035"))).toBe("0.00035");
  });

  it("rounding to 3 significant figures two ways, carrying into the next power", () => {
    const q = (t: bigint, b: bigint) => ({ t, b });
    for (const [t, b, a, n] of [[54n, 7n, "7.71", 0], [9996n, 1n, "1", 4], [1n, 3n, "3.33", -1], [86480n, 1n, "8.65", 4]] as const) {
      expect(roundSfByRemainder(q(t, b), 3)).toEqual({ a, n });
      expect(roundSfByDigits(q(t, b), 3)).toEqual({ a, n });
    }
  });

  it("calculate: the lesson's and the papers' examples", () => {
    expect(np1404Calculate.answer(calc(1, ["2.5", 4], "×", ["3.6", 5]))).toBe("9 × 10^9");
    expect(np1404Calculate.answer(calc(2, ["8.4", 7], "÷", ["2.1", 2]))).toBe("4 × 10^5");
    expect(np1404Calculate.answer(calc(3, ["5.6", -3], "×", ["2.5", 6]))).toBe("1.4 × 10^4");
    expect(np1404Calculate.answer(calc(4, ["7.2", 5], "+", ["4.8", 4]))).toBe("7.68 × 10^5");
    expect(np1404Calculate.answer(calc(4, ["7.2", 5], "−", ["4.8", 4]))).toBe("6.72 × 10^5");
    for (const v of [calc(1, ["2.5", 4], "×", ["3.6", 5]), calc(4, ["7.2", 5], "+", ["4.8", 4]), calc(3, ["5.6", -3], "×", ["2.5", 6])])
      expect(np1404Calculate.check(v)).toBe(np1404Calculate.answer(v));
  });

  it("calculate to 3 s.f.: 5.4 × 10⁶ ÷ 7 × 10², 2.3 × 10⁵ × 3.76 × 10⁵, 9.1 × 10⁻³ ÷ 6 × 10⁴", () => {
    const a = calc(2, ["5.4", 6], "÷", ["7", 2]);
    expect(np1404Calculate3sf.answer(a)).toBe("7.71 × 10^3");
    expect(np1404Calculate3sf.check(a)).toBe("7.71 × 10^3");
    expect(np1404Calculate3sf.answer(calc(1, ["2.3", 5], "×", ["3.76", 5]))).toBe("8.65 × 10^10");
    expect(np1404Calculate3sf.answer(calc(3, ["9.1", -3], "÷", ["6", 4]))).toBe("1.52 × 10^{−7}");
  });

  it("the display follows the calculator: an ordinary number from 0.01 to 10^10, 10 figures", () => {
    expect(displayOf({ t: 54_000_000n, b: 7000n })).toEqual({ kind: "decimal", value: "7714.285714" });
    expect(displayOf({ t: 400_000n, b: 1n })).toEqual({ kind: "decimal", value: "400000" });
    expect(displayOf({ t: 9n * 10n ** 9n, b: 1n })).toEqual({ kind: "decimal", value: "9000000000" });
    expect(displayOf({ t: 9n * 10n ** 10n, b: 1n })).toEqual({ kind: "standard", sf: sf("9", 10) });
    expect(displayOf({ t: 91n, b: 6n * 10n ** 8n })).toEqual({ kind: "standard", sf: sf("1.516666667", -7) });
  });

  it("read the display: E notation", () => {
    expect(np1404ReadDisplay.answer({ level: 4, x: sf("5.4", 8), pad: false })).toBe("540 000 000");
    expect(np1404ReadDisplay.check({ level: 4, x: sf("5.4", 8), pad: false })).toBe("540 000 000");
    expect(np1404ReadDisplay.answer({ level: 3, x: sf("4.5", -6), pad: false })).toBe("4.5 × 10^{−6}");
    expect(np1404ReadDisplay.answer({ level: 1, x: sf("4", 5), pad: false })).toBe("4 × 10^5");
    const card = np1404ReadDisplay.card({ level: 3, x: sf("3.2", -5), pad: true }, tpl("full"));
    expect(JSON.stringify(card)).toContain("3.2E−05 =");
  });

  it("key sequences: (−) before a negative power, read back to the number", () => {
    expect(np1404KeySequence.answer({ level: 2, x: sf("3.2", -5) })).toBe("×10^x (−) 5");
    expect(np1404KeySequence.check({ level: 2, x: sf("3.2", -5) })).toBe("×10^x (−) 5");
    expect(np1404KeySequence.answer({ level: 1, x: sf("6.02", 12) })).toBe("×10^x 1 2");
    expect(np1404KeySequence.check({ level: 3, x: sf("6.02", 12) })).toBe("6.02 × 10^12");
    // The keys to fill are hidden: blank on the pupil copy, red on the answers copy.
    const keys = specOf(np1404KeySequence.card({ level: 2, x: sf("3.2", -5) }, tpl("full")))!.keys!;
    expect(keys.map((k) => k.key)).toEqual(["3", ".", "2", "×10^x", "(-)", "5"]);
    expect(keys.map((k) => k.state)).toEqual(["shown", "shown", "shown", "hidden", "hidden", "hidden"]);
  });
});

describe("NP14.04: sign-off review fixes (13 Dec 2026)", () => {
  const q = (t: bigint, b: bigint) => ({ t, b });
  it("3 s.f. keeps significant trailing zeros: 1.90, 4.50, 5.30, 1.20", () => {
    for (const [t, b, a, n] of [[19n, 10n ** 10n, "1.90", -9], [4503n * 10n ** 6n, 1n, "4.50", 9], [5295950156n, 10n, "5.30", 8], [1199095023n, 10n ** 24n, "1.20", -15], [9996n, 1n, "1.00", 4]] as const) {
      expect(roundSfByRemainder(q(t, b), 3, true)).toEqual({ a, n });
      expect(roundSfByDigits(q(t, b), 3, true)).toEqual({ a, n });
    }
    expect(np1404Calculate3sf.answer(calc(1, ["9.5", 4], "×", ["4.74", 4]))).toBe("4.50\u00a0×\u00a010^9");
  });
  it("every 3 s.f. answer has exactly 3 significant figures and is not between 1 and 10", () => {
    for (const l of np1404Calculate3sf.levels)
      for (let i = 0; i < 500; i++) {
        const made = makeQuestion(np1404Calculate3sf as QuestionFamily<unknown>, l.level, `3sf${l.level}-${i}`);
        expect(made.answer).toMatch(/^\d\.\d\d\s×\s10\^/);
        expect(made.answer).not.toMatch(/10\^0$/);
      }
  });
  it("read the display, levels 2 and 3: no card translates its own E", () => {
    for (const level of [2, 3])
      for (let i = 0; i < 100; i++)
        for (const template of TEMPLATES) {
          const card = makeQuestion(np1404ReadDisplay as QuestionFamily<unknown>, level, `give${i}`, { template }).card;
          // The answer line holds the hidden answer; nothing else printed may name the power of 10.
          const printed = JSON.stringify(card.items.filter((it) => it.type !== "answerLine"));
          expect(printed).not.toMatch(/means ×/);
          expect(printed).not.toMatch(/10\^/);
        }
  });
  it("read the display, level 3: the padded E−05 style comes up regularly", () => {
    let padded = 0;
    for (let i = 0; i < 400; i++) if ((makeQuestion(np1404ReadDisplay as QuestionFamily<unknown>, 3, `pad${i}`).values as { pad: boolean }).pad) padded++;
    expect(padded).toBeGreaterThan(140);
  });
});

describe("NP14.04: displays never give the answer away", () => {
  it("full help shows what was typed; the result is hidden for pupils", () => {
    for (const fam of [np1404Calculate, np1404Calculate3sf] as QuestionFamily<unknown>[])
      for (const l of fam.levels)
        for (let i = 0; i < 20; i++) {
          const spec = specOf(makeQuestion(fam, l.level, `hide${i}`, { template: tpl("full") }).card)!;
          expect(spec.display!.input!.text).toMatch(/×10\^/);
          for (const p of Object.values(spec.display!.result!)) if (typeof p === "object") expect(p.state).toBe("hidden");
        }
  });
  it("frame and none draw no display", () => {
    for (const fam of [np1404Calculate, np1404Calculate3sf] as QuestionFamily<unknown>[])
      for (const help of ["frame", "none"]) expect(specOf(makeQuestion(fam, 1, "x", { template: tpl(help) }).card)).toBeUndefined();
  });
  it("the first card's key strip: the lesson example's keys", () => {
    const spec = specOf(np1404Calculate.card(calc(1, ["2.5", 4], "×", ["3.6", 5]), tpl("full")))!;
    expect(spec.sequence).toBe("2 . 5 ×10^x 4 × 3 . 6 ×10^x 5 =");
    expect(spec.display!.input!.text).toBe("2.5×10^4×3.6×10^5");
  });
});
