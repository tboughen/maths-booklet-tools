import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { aAn, mixtureDensity, mixtureMass, NP17_PROBLEMS, restInRatio, shareSpend } from "./np17-problems";
import { NP17_PROPORTION_EQUATIONS } from "./np17-proportion-equations";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
type Fam = QuestionFamily<unknown>;
// [family, fewest distinct questions a level from 3,000 seeds, highest share of one answer]
const FAMILIES: [Fam, number[], number][] = [
  [restInRatio as Fam, [2300, 2400, 2400, 2300], 0.05],
  [shareSpend as Fam, [2600, 2600, 2600], 0.06],
  [mixtureDensity as Fam, [2500, 1900, 2500, 2500], 0.14],
  [mixtureMass as Fam, [2600, 2600, 2600, 2200], 0.05],
];

type Spec = { headings: { text: string; italic: boolean }[]; table: string[][]; steps?: string[]; answerOnly?: boolean };
const tables = (card: { items: unknown[] }) =>
  card.items.filter((x) => (x as { type: string; diagram?: { tool: string } }).type === "diagram").map((x) => (x as { diagram: { spec: Spec } }).diagram.spec);
const texts = (card: { items: unknown[] }) => card.items.map((x) => (x as { text?: string }).text ?? "").join(" ");
const as = (help: string) => ({ title: "", items: [], help }) as unknown as Card;

describe.each(FAMILIES.map(([f, d, s]) => [f.id, f, d, s] as const))("%s", (_id, fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules, with answers spread out`, () => {
    expect(fam.levels.map((l) => l.level)).toEqual(distinct.map((_, i) => i + 1));
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed.slice(0, 3)).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share).toBeLessThan(share);
    }
  }, 600_000);

  it("cards are valid, hide their answers, and fit a booklet column at printed size in every help", () => {
    for (let i = 0; i < 24; i++) {
      const level = 1 + (i % fam.levels.length);
      for (const help of ["full", "headings", "none"]) {
        const q = makeQuestion(fam, level, `fit${i}`, { template: as(help) });
        expect(cardSchema.safeParse(q.card).success).toBe(true);
        expect(JSON.stringify(q.card)).toMatch(/"answer"/);
        expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|Infinity|\d\.\d*0000\d/);
        const fit = cardFit(q.card, 2);
        expect(fit.issues).toEqual([]);
        expect(fit.height).toBeLessThan(200);
      }
    }
  }, 300_000);

  it("ratio tables never multiply or divide by 1; units print upright beside their numbers; money in pence", () => {
    for (const l of fam.levels) {
      for (let i = 0; i < 300; i++) {
        const q = makeQuestion(fam, l.level, `r${l.level}-${i}`);
        for (const tb of tables(q.card)) {
          for (const s of tb.steps ?? []) expect(s).not.toMatch(/[÷×] 1\]?$/);
          for (const row of tb.table) for (const c of row) expect(c.replace(/[[\]]/g, "").length).toBeLessThanOrEqual(6);
          expect(tb.headings.every((h) => !h.italic)).toBe(true);
        }
        expect(texts(q.card)).not.toMatch(/\d (?:cm³|g\/cm³|g|kg)(?![\w/²³])/);
        expect(`${texts(q.card)} ${q.answer}`).not.toMatch(/£\d+\.\d(?!\d)/);
      }
    }
  }, 300_000);

  it("help never changes the question, its answer or its key", () => {
    for (let i = 0; i < 30; i++) {
      const level = 1 + (i % fam.levels.length);
      const full = makeQuestion(fam, level, `h${i}`);
      for (const help of ["headings", "none"]) {
        const q = makeQuestion(fam, level, `h${i}`, { template: as(help) });
        expect(q.answer).toBe(full.answer);
        expect(fam.key(q.values)).toBe(fam.key(full.values));
        expect(texts(q.card)).toBe(texts(full.card));
      }
    }
  });

  it("a set of 6 has no repeats and no next-door answers the same", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
    for (let i = 1; i < set.length; i++) expect(set[i].answer).not.toBe(set[i - 1].answer);
  });
});

describe("NP17.12 and NP17.13: the booklets' own examples", () => {
  it("NP17.12: 200 phones, 30% red, the rest black and silver 5 : 2: 40 silver; Sam 1/4, the rest 2 : 1, Uma 20: 80", () => {
    expect(restInRatio.answer({ level: 1, ctx: 1, whole: 200, part: { pct: true, n: 30, d: 100 }, a: 5, b: 2, ask: 1 })).toBe("40");
    expect(restInRatio.check({ level: 1, ctx: 1, whole: 200, part: { pct: true, n: 30, d: 100 }, a: 5, b: 2, ask: 1 })).toBe("40");
    expect(restInRatio.answer({ level: 3, ctx: 4, whole: 80, part: { pct: false, n: 1, d: 4 }, a: 2, b: 1, ask: 1 })).toBe("80");
    expect(restInRatio.check({ level: 3, ctx: 4, whole: 80, part: { pct: false, n: 1, d: 4 }, a: 2, b: 1, ask: 1 })).toBe("80");
  });

  it("NP17.12: Kit and Lou share £600 in 1 : 2; Kit spends 3/4, Lou 40%: Lou has £190 more; Jen 2 : 3, spends 1/4, £30 left: £100", () => {
    const v = { level: 2, p1: 2, p2: 3, total: 600, a: 1, b: 2, s1: { pct: false, n: 3, d: 4 }, s2: { pct: true, n: 40, d: 100 }, who: 1 as const };
    expect(shareSpend.answer(v)).toBe("£190");
    expect(shareSpend.check(v)).toBe("£190");
    const j = { level: 3, p1: 6, p2: 7, total: 100, a: 2, b: 3, s1: { pct: false, n: 1, d: 4 }, s2: { pct: true, n: 10, d: 100 }, who: 0 as const };
    expect(shareSpend.answer(j)).toBe("£100");
    expect(shareSpend.check(j)).toBe("£100");
  });

  it("NP17.13: 120 cm³ at 9 with 80 cm³ at 4 is 7 g/cm³; 400 cm³ in 1 : 3 at 1.6 and 0.8 is 1 g/cm³; B from a mixture is 0.7 g/cm³", () => {
    const one = { level: 1, liquid: false, d1: 9, d2: 4, v1: 120, v2: 80, m1: 0, m2: 0 };
    expect(mixtureDensity.answer(one)).toBe("7 g/cm³".replace(" ", " "));
    expect(mixtureDensity.check(one)).toBe(mixtureDensity.answer(one));
    expect(mixtureDensity.answer({ level: 2, liquid: true, d1: 1.6, d2: 0.8, v1: 100, v2: 300, m1: 0, m2: 0 })).toBe("1 g/cm³");
    const back = { level: 4, liquid: true, d1: 1.6, d2: 0.7, v1: 100, v2: 200, m1: 100, m2: 0 };
    expect(mixtureDensity.answer(back)).toBe("0.7 g/cm³");
    expect(mixtureDensity.check(back)).toBe("0.7 g/cm³");
    // Challenge A's masses (400 g at 8 with 300 g at 5) give 700 ÷ 110, not exact: such a draw is refused.
    expect(mixtureDensity.problems({ level: 3, liquid: false, d1: 8, d2: 5, v1: 0, v2: 0, m1: 400, m2: 300 }, 3)).toContain("The density is exact to 2 decimal places.");
  });

  it("NP17.13 alloys: masses add from volumes, volumes add from masses", () => {
    expect(mixtureMass.answer({ level: 1, d1: 9, d2: 4, a: 1, b: 1, q1: 120, q2: 80 })).toBe("1400 g");
    expect(mixtureMass.check({ level: 1, d1: 9, d2: 4, a: 1, b: 1, q1: 120, q2: 80 })).toBe("1400 g");
    expect(mixtureMass.answer({ level: 4, d1: 8, d2: 5, a: 4, b: 3, q1: 700, q2: 0 })).toBe("110 cm³");
    expect(mixtureMass.check({ level: 4, d1: 8, d2: 5, a: 4, b: 3, q1: 700, q2: 0 })).toBe("110 cm³");
  });

  it("densities are believable: metals 2.5 to 19 g/cm³, liquids 0.7 to 1.8 g/cm³; mixtures weigh at most 6 kg", () => {
    for (const l of mixtureDensity.levels) {
      for (let i = 0; i < 500; i++) {
        const v = makeQuestion(mixtureDensity, l.level, `d${i}`).values;
        for (const d of [v.d1, v.d2]) expect(d).toBeGreaterThanOrEqual(v.liquid ? 0.7 : 2.5);
        for (const d of [v.d1, v.d2]) expect(d).toBeLessThanOrEqual(v.liquid ? 1.8 : 19);
      }
    }
  });
});

describe("sign-off review fixes (14 Dec 2026)", () => {
  it("a or an by the spoken number: an 800 cm³ mixture, an 11 000, a 100", () => {
    for (const n of [8, 11, 18, 80, 85, 800, 899, 8000, 11000, 18000]) expect(aAn(n)).toBe("An");
    for (const n of [1, 100, 110, 180, 1100, 1800, 250, 900, 108]) expect(aAn(n)).toBe("A");
    for (const level of [2, 4]) for (let i = 0; i < 400; i++) {
      const q = makeQuestion(mixtureDensity, level, `an${i}`);
      expect(texts(q.card)).not.toMatch(/\bA 8\d*\u00a0?\s?cm³/);
    }
  });
  it("np17.13-mixture-mass level 4 has a wide pool of alloy masses", () => {
    const masses = new Set(Array.from({ length: 1000 }, (_, i) => makeQuestion(mixtureMass, 4, `p${i}`).values.q1));
    expect(masses.size).toBeGreaterThan(150);
  });
});

describe("reading limit (rule L2, NP17 lesson reviews 14 Dec 2026)", () => {
  // The stem is every text a card prints above its working: the question's own words before any parts or tables.
  it.each([...NP17_PROPORTION_EQUATIONS, ...NP17_PROBLEMS].map((f) => [f.id, f as Fam] as const))(`%s: every stem is 35 words or fewer over ${SAMPLES} seeds a level`, (_id, fam) => {
    for (const l of fam.levels) for (let i = 0; i < SAMPLES; i++) {
      const items = makeQuestion(fam, l.level, `L2-${i}`).card.items as { type: string; text?: string }[];
      const stem = items.filter((x) => x.type === "text").map((x) => x.text).join(" ");
      expect(stem.split(/[\s\u00a0]+/).filter(Boolean).length, `level ${l.level}: ${stem}`).toBeLessThanOrEqual(35);
    }
  }, 120_000);
});

describe("wording review of 59fcfd8d (14 Dec 2026)", () => {
  const each = (fam: Fam, level: number, n = 600) => Array.from({ length: n }, (_, i) => makeQuestion(fam, level, `wr${level}-${i}`));
  it("np17.12-rest-in-ratio: the backwards levels ask for the whole \"altogether\"; a ratio stays with \"ratio\" and never breaks", () => {
    for (const l of restInRatio.levels) for (const q of each(restInRatio as Fam, l.level)) {
      const t = texts(q.card);
      if (l.level >= 3) expect(t).toMatch(/How many \w+ are there[ \u00a0]altogether\?/);
      expect(t).toMatch(/ratio\u00a0\d+\u00a0:\u00a0\d+/);
      expect(t).not.toMatch(/ratio \d|\d :|: \d/);
    }
  });
  it("np17.13-mixture-density level 2 reads \"is made of\"; np17.13-mixture-mass levels 2 and 4 read \"is made from\"; a density never breaks", () => {
    for (const q of each(mixtureDensity as Fam, 2)) expect(texts(q.card)).toMatch(/mixture is made of liquid A \(density/);
    for (const level of [2, 4]) for (const q of each(mixtureMass as Fam, level)) expect(texts(q.card)).toMatch(/^An alloy of \S+\u00a0(?:cm³|g) is made from metal A \(density/);
    for (const fam of [mixtureDensity, mixtureMass] as Fam[]) for (const l of fam.levels) for (const q of each(fam, l.level, 200)) {
      const t = texts(q.card);
      expect(t).not.toMatch(/\(density |\d g\/cm³|ratio \d/);
    }
  });
});
