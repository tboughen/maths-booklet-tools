import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { shareRatio, type ShareValues } from "./np5-share-ratio";
import { metricUnits, type MetricValues } from "./np2-metric-units";
import { percentChange, type PercentValues } from "./np6-percent-change";
import { corners, polygonAngles, type PolygonValues } from "./gm7-polygon-angles";
import { expr, formEquation, type EquationValues } from "./a6-form-equation";
import { money, scaled, shiftDigits } from "./retrieval-helpers";
import { speedDistanceTime } from "./np17-review-measures";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level (set for 1,000 samples, so they hold at 3,000), highest share of one answer].
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [shareRatio as QuestionFamily<unknown>, [400, 500, 400], 0.03],
  [metricUnits as QuestionFamily<unknown>, [150, 300, 500, 300, 100], 0.05],
  [percentChange as QuestionFamily<unknown>, [300, 400, 400], 0.03],
  [polygonAngles as QuestionFamily<unknown>, [600, 800, 40], 0.05],
  [formEquation as QuestionFamily<unknown>, [600, 500, 500, 600], 0.12],
];
const TEMPLATES: Card[] = [
  ...(["full", "frame", "none"] as const).flatMap((help) => (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card)),
  { title: "", items: [], help: "none", starter: true } as unknown as Card,
];
const tpl = (help: string) => ({ title: "", items: [], help }) as unknown as Card;
const texts = (card: Card) => [card.title ?? "", ...card.items.filter((i) => i.type === "text").map((i) => (i as unknown as { text: string }).text)].join(" ").replace(/\u00a0/g, " ");

describe.each(FAMILIES)("%s", (fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct, `${fam.id} level ${l.level}`).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share, `${fam.id} level ${l.level}`).toBeLessThan(share);
    }
  }, 300_000);

  it("cards are valid and fit at printed size in every help, form and the starter form", () => {
    for (let i = 0; i < 30; i++) {
      for (const template of TEMPLATES) {
        const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
        { const p = cardSchema.safeParse(q.card); expect(p.success, JSON.stringify([q.card, p.error?.issues])).toBe(true); }
        expect(cardFit(q.card, fam.columns ?? 2).issues, JSON.stringify(q.card)).toEqual([]);
        expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|Infinity|—|\d-\d|\^-|\.\d*0{4,}\d/);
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
    for (const template of [...["full", "frame", "none"].map(tpl), TEMPLATES[TEMPLATES.length - 1]])
      for (const l of fam.levels)
        for (let i = 0; i < 10; i++) {
          const q = makeQuestion(fam, l.level, `hide${i}`, { template });
          const last = q.card.items.at(-1) as unknown as { type: string; answer: string; given?: boolean };
          expect(last.type).toBe("answerLine");
          expect(last.answer.length).toBeGreaterThan(0);
          expect(q.answer.replace(/\u00a0/g, " ")).toContain(last.answer.replace(/\u00a0/g, " "));
          expect(last.given).toBeUndefined();
        }
  });

  it("a set of 6 repeats nothing; review sheets (10 seeds) and blind sheets (5) repeat nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
    // np2.10-metric-units level 5 has about 200 questions (whole tenths or quarters of up to 6 hours), so its sheet may repeat one.
    for (const l of fam.levels.filter((x) => !(fam === (metricUnits as unknown) && x.level === 5)))
      for (const [prefix, per] of [["sheet", 10], ["blind", 5]] as const) {
        const keys = Array.from({ length: per }, (_, i) => fam.key(makeQuestion(fam, l.level, `${prefix}-${l.level}-${i + 1}`).values));
        expect(new Set(keys).size, `${fam.id} level ${l.level} ${prefix}`).toBe(per);
      }
  });

  it("refuses an unknown help or form", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], help: "some" } as unknown as Card })).toThrow();
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], form: "list" } as unknown as Card })).toThrow();
  });
});

describe("retrieval helpers", () => {
  it("write exact decimals and money", () => {
    expect(scaled(2350, 3)).toBe("2.35");
    expect(scaled(12500, 0)).toBe("12\u00a0500");
    expect(scaled(5, 2)).toBe("0.05");
    expect(shiftDigits("2.35", 3)).toBe("2350");
    expect(shiftDigits("45", -2)).toBe("0.45");
    expect(shiftDigits("4500", -3)).toBe("4.5");
    expect(shiftDigits("0.7", 1)).toBe("7");
    expect(money(9200)).toBe("£92");
    expect(money(4560)).toBe("£45.60");
    expect(money(75)).toBe("£0.75");
  });
});

describe("hand-worked answers", () => {
  it("np5.08: shares, three parts and the difference", () => {
    const v = (x: Partial<ShareValues>): ShareValues => ({ level: 1, parts: [3, 5], k: 5, thing: -1, who: [0, 1], ask: 0, ...x });
    expect(shareRatio.answer(v({}))).toBe("Amir: £15, Beth: £25");
    expect(shareRatio.answer(v({ level: 2, parts: [2, 3, 4], k: 10, who: [0, 1, 2] }))).toBe("Amir: £20, Beth: £30, Chloe: £40");
    expect(shareRatio.answer(v({ level: 3, parts: [3, 5], k: 6, ask: 0 }))).toBe("£18");
    expect(shareRatio.answer(v({ level: 3, parts: [2, 7], k: 7, thing: 0, ask: -1 }))).toBe("63");
    expect(texts(makeQuestion(shareRatio, 3, "q").card)).toMatch(/more than/);
  });
  it("np2.10: both ways, decimals and time", () => {
    const v = (x: Partial<MetricValues>): MetricValues => ({ level: 1, pair: 1, way: "down", count: 700, ...x });
    expect(metricUnits.answer(v({}))).toBe("700\u00a0cm");
    expect(metricUnits.answer(v({ level: 2, pair: 4, way: "up", count: 4500 }))).toBe("4.5\u00a0kg");
    expect(metricUnits.answer(v({ level: 3, pair: 3, way: "down", count: 2350 }))).toBe("2350\u00a0m");
    expect(metricUnits.answer(v({ level: 4, pair: 4, way: "up", count: 250 }))).toBe("0.25\u00a0kg");
    expect(metricUnits.answer(v({ level: 5, pair: -1, way: "h-m", count: 144 }))).toBe("144\u00a0minutes");
    expect(texts(metricUnits.card(v({ level: 5, pair: -1, way: "h-m", count: 144 })))).toContain("Change 2.4 hours into minutes.");
    expect(metricUnits.answer(v({ level: 5, pair: -1, way: "m-h", count: 150 }))).toBe("2.5\u00a0hours");
    expect(texts(metricUnits.card(v({ level: 5, pair: -1, way: "hm-m", count: 145 })))).toContain("Change 2 hours 25 minutes into minutes.");
  });
  it("np6.09: increase and decrease", () => {
    const v = (x: Partial<PercentValues>): PercentValues => ({ level: 2, amount: 8000, money: true, p: 15, up: true, ...x });
    expect(percentChange.answer(v({}))).toBe("£92");
    expect(percentChange.answer(v({ level: 2, amount: 2400, money: false, p: 35, up: false }))).toBe("156");
    expect(percentChange.answer(v({ level: 3, amount: 3000, p: 12, up: true }))).toBe("£33.60");
    expect(percentChange.check(v({ level: 3, amount: 3000, p: 12, up: true }))).toBe("£33.60");
  });
  it("gm7.10: angle sums and a drawable quadrilateral", () => {
    expect(polygonAngles.answer({ level: 1, angles: [50, 66, 64], x: 2 } as PolygonValues)).toBe("64");
    expect(polygonAngles.answer({ level: 2, angles: [64, 85, 122, 89], x: 3 } as PolygonValues)).toBe("89");
    expect(polygonAngles.answer({ level: 3, angles: [70, 70, 40], x: 0 } as PolygonValues)).toBe("70");
    expect(polygonAngles.answer({ level: 3, angles: [70, 70, 40], x: 2 } as PolygonValues)).toBe("40");
    expect(corners([64, 85, 122, 89])).not.toBeNull();
  });
  it("a6.09: perimeters and angle sums", () => {
    expect(expr({ a: 2, b: 3 })).toBe("2*x*\u00a0+\u00a03");
    expect(expr({ a: 1, b: -4 })).toBe("*x*\u00a0−\u00a04");
    expect(formEquation.answer({ level: 1, terms: [{ a: 3, b: 0 }, { a: 2, b: 2 }, { a: 2, b: 3 }], x: 4 } as EquationValues)).toBe("4");
    expect(formEquation.answer({ level: 2, terms: [{ a: 1, b: 6 }, { a: 2, b: 2 }], x: 2 } as EquationValues)).toBe("2");
    expect(formEquation.answer({ level: 3, terms: [{ a: 1, b: 20 }, { a: 2, b: 0 }, { a: 1, b: 0 }], x: 40 } as EquationValues)).toBe("40");
  });
});

describe("np17.02-speed starter form", () => {
  it("drops the ratio table and keeps the question and answer", () => {
    for (let level = 1; level <= 3; level++)
      for (let i = 0; i < 20; i++) {
        const plain = makeQuestion(speedDistanceTime, level, `sp${i}`);
        const small = makeQuestion(speedDistanceTime, level, `sp${i}`, { template: { title: "", items: [], help: "none", starter: true } as unknown as Card });
        expect(small.answer).toBe(plain.answer);
        expect(JSON.stringify(small.card)).not.toContain("ratio-table");
        expect(cardSchema.safeParse(small.card).success).toBe(true);
      }
  });
});
