/**
 * The families made for the June 2026 3H questions (Lights Out escape room, December 2026): every level keeps its
 * rules over many seeds, both ways of working agree, cards are valid and fit at printed size, and the exact values the
 * paper's questions test come out as expected.
 */
import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { calculate3sf, sigFigValue, toPlaces } from "./np10-sig-figs";
import { reciprocal } from "./np9-reciprocal";
import { reversePercent } from "./np13-reverse-percent";
import { densityTwo, formulaChange } from "./np17-multipliers-density";
import { volumeUnits } from "./gm6-volume-units";
import { distancePoints } from "./gm10-distance";
import { cfBetween, cfIqr, groupedMeanFamily, iqrEnvelope, quartileEnds } from "./sp-grouped-cumulative";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 2_000);
// [family, fewest distinct questions a level, highest share of one answer].
const FAMILIES: [QuestionFamily<unknown>, number, number][] = [
  [calculate3sf as QuestionFamily<unknown>, 1500, 0.02],
  [reciprocal as QuestionFamily<unknown>, 15, 0.12],
  [reversePercent as QuestionFamily<unknown>, 400, 0.02],
  [formulaChange as QuestionFamily<unknown>, 8, 0.3],
  [densityTwo as QuestionFamily<unknown>, 150, 0.06],
  [volumeUnits as QuestionFamily<unknown>, 20, 0.1],
  [distancePoints as QuestionFamily<unknown>, 600, 0.05],
  [groupedMeanFamily as QuestionFamily<unknown>, 1200, 0.05],
  [cfBetween as QuestionFamily<unknown>, 1200, 0.07],
  [cfIqr as QuestionFamily<unknown>, 1200, 0.2],
];
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).flatMap((help) => (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card));

describe.each(FAMILIES)("%s", (fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(Math.floor((distinct * Math.min(SAMPLES, 2_000)) / 2_000));
      expect(r.topAnswer.share).toBeLessThan(share);
    }
  }, 300_000);

  it("cards are valid and fit at printed size", () => {
    for (let i = 0; i < 12; i++) {
      for (const template of TEMPLATES) {
        const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
        expect(cardSchema.safeParse(q.card).success).toBe(true);
        expect(cardFit(q.card, fam.columns ?? 2).issues).toEqual([]);
        expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|Infinity/);
      }
    }
  }, 300_000);

  it("help never changes the question or its answer", () => {
    for (let i = 0; i < 10; i++) {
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
});

describe("worked values", () => {
  it("rounds to 3 significant figures, not 3 decimal places", () => {
    const v = { level: 2, a: 3427, b: 21, c: 55, d: 12 };
    // (34.27 + 2.1²) ÷ (5.5 − 1.2) = 38.68 ÷ 4.3 = 8.9953…: not 10 to 100, so refused at level 2.
    expect(calculate3sf.problems(v, 2)).toContain("The answer is from 10 to 100.");
    const w = { level: 2, a: 5000, b: 30, c: 40, d: 10 };
    // (50 + 9) ÷ 3 = 19.666… → 19.7; 3 d.p. 19.667.
    expect(calculate3sf.answer(w)).toBe("19.7");
    expect(toPlaces(sigFigValue(w), 3)).toBe("19.667");
  });
  it("finds reciprocals", () => {
    expect(reciprocal.answer({ level: 3, n: 4000, d: 10000 })).toBe("2.5");
    expect(reciprocal.answer({ level: 3, n: 1600, d: 10000 })).toBe("6.25");
    expect(reciprocal.answer({ level: 2, n: 3, d: 4 })).toBe("{4/3}");
    expect(reciprocal.answer({ level: 1, n: 8, d: 1 })).toBe("{1/8}");
  });
  it("reverses a percentage", () => {
    expect(reversePercent.answer({ level: 1, pounds: 90, p: 15, item: 0 })).toBe("£90");
    expect(reversePercent.card({ level: 1, pounds: 90, p: 15, item: 0 }).items[0]).toMatchObject({ text: expect.stringContaining("£76.50") });
  });
  it("chains multipliers in a formula", () => {
    // W = m²/p, m up 20%, p down 10%: 1.44 ÷ 0.9 = 1.6, a 60% increase (as the paper's mark scheme).
    expect(formulaChange.answer({ level: 2, a: 20, b: -10 })).toBe("60%");
    expect(formulaChange.answer({ level: 1, a: -10, b: 0 })).toBe("19%");
  });
  it("finds the second object's volume", () => {
    // 50 cm³ at 8 g/cm³ = 400 g; ÷ 2 = 200 g; ÷ 0.5 = 400 cm³.
    expect(densityTwo.answer({ level: 2, va: 50, da: 80, db: 50, k: 2 })).toBe("400 cm³");
  });
  it("converts volume units by 1000s", () => {
    expect(volumeUnits.answer({ level: 1, x: 450, to: "" })).toBe("45\u00a0000 mm³");
    expect(volumeUnits.answer({ level: 3, x: 25000, to: "mm" })).toBe("2.5 cm³");
  });
  it("finds a circumference from a diameter's ends", () => {
    // A (2, 13), B (10, 3): AB = √164 = 12.806…, π × AB = 40.23… → 40.2.
    expect(distancePoints.answer({ level: 2, x1: 2, y1: 13, x2: 10, y2: 3 })).toBe("40.2");
    expect(distancePoints.answer({ level: 1, x1: 2, y1: 13, x2: 10, y2: 3 })).toBe("12.8");
  });
  it("reads quartiles at class ends", () => {
    const v = { level: 1, start: 0, width: 10, f: [5, 15, 20, 20, 10, 10] };
    expect(quartileEnds(v)).toEqual([1, 3]);
    expect(cfIqr.answer(v)).toBe("20");
    expect(cfIqr.check(v)).toBe("20");
    const e = iqrEnvelope(v);
    expect(e.document.kind).toBe("cumulative");
  });
});
