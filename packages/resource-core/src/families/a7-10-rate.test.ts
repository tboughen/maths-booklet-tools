import { describe, expect, it } from "vitest";
import { cardSchema } from "../schema";
import { makeQuestion, makeSet, sampleFamily } from "../engine/family";
import { sectionRate as fam } from "./a7-10-rate";
import { rateTemplate } from "./a7-10-fixtures";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 10_000);

describe("A7.10 rate of a section", () => {
  for (const level of [1, 2]) {
    it(`level ${level}: ${SAMPLES} samples all keep the rules, with starts and answers spread out`, () => {
      const report = sampleFamily(fam, level, SAMPLES, { seedPrefix: `r${level}`, template: rateTemplate });
      expect(report.failed).toEqual([]);
      expect(report.distinct).toBeGreaterThan(500);
      // Only three rates fit a 0 to 40 grid in 5 minutes (2, 4, 6): none may be half the samples.
      expect(report.topAnswer.share).toBeLessThan(0.5);
      expect(Object.keys(report.features.start)).toHaveLength(4);
      expect(Object.keys(report.features.way)).toEqual([level === 1 ? '"up"' : '"down"']);
    });
  }

  it("puts the rate only in the table's hidden cell, with a true minus sign going down", () => {
    const q = makeQuestion(fam, 2, "down", { template: rateTemplate });
    const table = (q.card.items[2] as unknown as { diagram: { spec: { table: string[][] } } }).diagram.spec.table;
    expect(q.answer.startsWith("−")).toBe(true);
    expect(table[1]).toEqual(["1", `[${q.answer}]`]);
    expect(JSON.stringify(q.card)).not.toContain('"-');
  });

  it("copies the booklet's card, changing only the section and the graph", () => {
    const q = makeQuestion(fam, 1, "copy", { template: rateTemplate });
    expect(cardSchema.safeParse(q.card).success).toBe(true);
    const text = (q.card.items[0] as unknown as { text: string }).text;
    expect(text).toBe(`Find the rate from ${q.values.start} to ${q.values.start + 5} minutes.`);
    const keep = (c: typeof rateTemplate) => { const g = (c.items[1] as unknown as { diagram: { spec: { axes: unknown } } }).diagram.spec; return g.axes; };
    expect(keep(q.card)).toEqual(keep(rateTemplate));
  });

  it("makes 10 whiteboards like the booklet's question, with no next-door answers the same", () => {
    const set = makeSet(fam, { levels: [1, 1, 2, 1, 2, 1, 2, 1, 2, 2], seed: "wb", template: rateTemplate });
    for (let i = 1; i < set.length; i++) expect(set[i].answer).not.toBe(set[i - 1].answer);
  });

  it("fits the booklet's two-column card at printed size on 200 samples", () => {
    for (let i = 0; i < 200; i++) {
      const fit = cardFit(makeQuestion(fam, 1 + (i % 2), `fit${i}`, { template: rateTemplate }).card);
      expect(fit.issues).toEqual([]);
      expect(fit.height).toBeLessThan(150);
    }
  }, 120_000);
});
