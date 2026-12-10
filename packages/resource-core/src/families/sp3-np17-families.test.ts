import { describe, expect, it } from "vitest";
import { cardSchema } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { listOutcomes, oneEventTable, systematicList } from "./sp3-03-outcomes";
import { notEvent, sumToOne } from "./sp3-06-sum-to-one";
import { frequencyTreeFamily, treeProbability } from "./sp3-07-frequency-tree";
import { pressure, speed } from "./np17-compound";
import { cardFit } from "./family-fit";
import { LIST_GAP } from "./sp3-helpers";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level (from 3,000 seeds; keys are the maths only, never context words),
//  highest share of one answer]
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [listOutcomes as QuestionFamily<unknown>, [750, 2500, 40], 0.25],
  [oneEventTable as QuestionFamily<unknown>, [2350, 1750, 2650], 0.2],
  [systematicList as QuestionFamily<unknown>, [190, 950], 0.05],
  [notEvent as QuestionFamily<unknown>, [90, 55, 140], 0.1],
  [sumToOne as QuestionFamily<unknown>, [1050, 1450, 330, 650], 0.15],
  [frequencyTreeFamily as QuestionFamily<unknown>, [2900, 2900, 2900], 0.05],
  [treeProbability as QuestionFamily<unknown>, [2900, 2900, 2900], 0.05],
  [pressure as QuestionFamily<unknown>, [250, 2250, 250, 550], 0.15],
  [speed as QuestionFamily<unknown>, [2500, 2000, 2400], 0.15],
];

/** Every hidden value a card holds: answer lines, hidden table cells and hidden diagram labels. */
const hiddenTexts = (card: unknown) => JSON.stringify(card);

describe.each(FAMILIES.map(([f, d, s]) => [f.id, f, d, s] as const))("%s", (_id, fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules, with answers spread out`, () => {
    expect(fam.levels.map((l) => l.level)).toEqual(distinct.map((_, i) => i + 1));
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed.slice(0, 3)).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share).toBeLessThan(share);
    }
  }, 300_000);

  it("cards are valid, keep the answer out of the question text, and fit at printed size", () => {
    for (let i = 0; i < 24; i++) {
      const level = 1 + (i % fam.levels.length);
      const q = makeQuestion(fam, level, `fit${i}`);
      expect(cardSchema.safeParse(q.card).success).toBe(true);
      const texts = q.card.items.filter((x) => x.type === "text").map((x) => (x as { text: string }).text.replace(/\u00a0/g, " ")).join(" ");
      if (q.card.items.some((x) => x.type === "answerLine") && /[,{]|km\/h|N/.test(q.answer)) expect(texts).not.toContain(q.answer.replace(/\u00a0/g, " "));
      expect(hiddenTexts(q.card)).toMatch(/"answer"|"hidden"/);
      const fit = cardFit(q.card, fam.columns ?? 2);
      expect(fit.issues).toEqual([]);
      expect(fit.height).toBeLessThan(200);
    }
  }, 120_000);

  it("a set of 6 has no repeats and no next-door answers the same", () => {
    const levels = Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length));
    const set = makeSet(fam, { levels, seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
    for (let i = 1; i < set.length; i++) expect(set[i].answer).not.toBe(set[i - 1].answer);
  });
});

describe("SP3 and NP17 values and wording", () => {
  it("probabilities are never simplified (N15) and keep the given denominator", () => {
    expect(notEvent.answer({ event: 0, form: "fraction", n: 4, d: 10, backwards: false })).toBe("{6/10}");
    expect(notEvent.check({ event: 0, form: "fraction", n: 4, d: 10, backwards: false })).toBe("{6/10}");
    expect(notEvent.answer({ event: 0, form: "decimal", n: 7, d: 100, backwards: false })).toBe("0.93");
    const v = { context: 0, size: 3, form: "fraction" as const, d: 12, values: [5, 3, 4], missing: [1] };
    expect(sumToOne.answer(v)).toBe("{3/12}");
    expect(sumToOne.check(v)).toBe("{3/12}");
    const eq = { context: 0, size: 3, form: "decimal" as const, d: 100, values: [10, 45, 45], missing: [1, 2] };
    expect(sumToOne.answer(eq)).toBe("0.45");
    expect(sumToOne.check(eq)).toBe("0.45");
    for (let i = 0; i < 200; i++) {
      const q = makeQuestion(treeProbability, 1 + (i % 3), `p${i}`);
      expect(q.answer).toMatch(new RegExp(`^\\{\\d+/${q.values.tree.total}\\}$`));
    }
  });

  it("the frequency tree is drawn by the frequency-tree tool, with the pupils' counts hidden", () => {
    const q = makeQuestion(frequencyTreeFamily, 1, "x");
    const d = q.card.items.find((x) => x.type === "diagram") as unknown as { diagram: { tool: string; envelope: { document: { total: { show: string }; nodes: { count: { text: string; show: string } }[] } } } };
    expect(d.diagram.tool).toBe("frequency-tree");
    expect(d.diagram.envelope.document.total.show).toBe("show");
    const hiddenCounts = d.diagram.envelope.document.nodes.filter((n) => n.count.show === "hidden").map((n) => n.count.text);
    expect(hiddenCounts.join(LIST_GAP)).toBe(q.answer);
  });

  it("SP3.03 lists each outcome once, in order, and systematic lists fix the first choice", () => {
    expect(listOutcomes.answer({ mode: "cards", labels: [..."BANANA"] })).toBe(["B", "A", "N"].join(LIST_GAP));
    expect(listOutcomes.answer({ mode: "event", object: "dice", n: 6, rule: "greater", k: 2 })).toBe("3,   4,   5,   6");
    expect(systematicList.answer({ kind: "race", people: [0, 1, 2] })).toBe(["ABC", "ACB", "BAC", "BCA", "CAB", "CBA"].join(LIST_GAP));
    expect(systematicList.check({ kind: "race", people: [0, 1, 2] })).toBe(["ABC", "ACB", "BAC", "BCA", "CAB", "CBA"].join(LIST_GAP));
    expect(systematicList.answer({ kind: "start", letters: ["P", "Q", "R", "S"] })).toBe(["PQRS", "PQSR", "PRQS", "PRSQ", "PSQR", "PSRQ"].join(LIST_GAP));
    expect(systematicList.check({ kind: "captain", people: [0, 1, 2] })).toBe(["AB", "AC", "BA", "BC", "CA", "CB"].join(LIST_GAP));
  });

  it("compound units print upright: ratio-table unit headings are not italic, units stay with their numbers", () => {
    for (const fam of [pressure, speed] as QuestionFamily<unknown>[]) {
      for (let i = 0; i < 30; i++) {
        const q = makeQuestion(fam, 1 + (i % fam.levels.length), `u${i}`);
        const d = q.card.items.find((x) => x.type === "diagram") as unknown as { diagram: { tool: string; spec: { headings: { italic: boolean }[] } } };
        expect(d.diagram.tool).toBe("ratio-table");
        expect(d.diagram.spec.headings.every((h) => h.italic === false)).toBe(true);
        expect(JSON.stringify(q.card)).not.toMatch(/\d (N\/m²|km\/h|km|m|N)\b/);
      }
    }
  });

  it("average speed is total distance over total time, not the mean of the speeds", () => {
    const v = { mode: "speeds" as const, who: 0, d: [30, 120] as [number, number], s: [60, 48] as [number, number], m: [0, 0] as [number, number] };
    expect(speed.answer(v)).toBe("50 km/h");
    expect(speed.check(v)).toBe("50 km/h");
    expect(pressure.answer({ mode: "legs", thing: 0, weight: 360, legs: 4, sides: [10, 10] })).toBe("9000 N/m²");
  });

  it("pressure never divides or multiplies by an area of 1 m² (review, 10 Dec)", () => {
    for (const level of [1, 2, 3, 4]) {
      for (let i = 0; i < 400; i++) {
        const q = makeQuestion(pressure, level, `t${level}-${i}`);
        expect(JSON.stringify(q.card)).not.toMatch(/[÷×] 1\]/);
      }
    }
  });

  it("keys are the maths only: the same numbers in another context are the same question", () => {
    expect(notEvent.key({ event: 0, form: "decimal", n: 30, d: 100, backwards: false })).toBe(notEvent.key({ event: 3, form: "decimal", n: 30, d: 100, backwards: false }));
    const s = { mode: "speeds" as const, d: [30, 120] as [number, number], s: [60, 48] as [number, number], m: [0, 0] as [number, number] };
    expect(speed.key({ ...s, who: 0 })).toBe(speed.key({ ...s, who: 3 }));
  });

  it("N47: listed answers use a comma and a wide gap; outcome tables read as pairs", () => {
    for (const fam of [listOutcomes, oneEventTable, systematicList, frequencyTreeFamily] as QuestionFamily<unknown>[]) {
      for (let i = 0; i < 60; i++) {
        const a = makeQuestion(fam, 1 + (i % fam.levels.length), `g${i}`).answer;
        if (a.includes(",")) expect(a).toMatch(/^[^,]+(, {3}[^,]+)+$/);
      }
    }
    expect(oneEventTable.answer({ source: "bag", labels: ["R", "R", "B"] })).toBe("red: 2,   blue: 1");
  });

  it("systematic lists: three plain lines, no helping labels, varied names", () => {
    const names = new Set<string>();
    for (let i = 0; i < 80; i++) {
      const q = makeQuestion(systematicList, 1 + (i % 2), `n${i}`);
      const lines = q.card.items.filter((x) => x.type === "answerLine") as unknown as { prefix: string }[];
      expect(lines.filter((l) => l.prefix === "").length).toBe(3);
      expect(lines.every((l) => l.prefix === "" || /^Number of/.test(l.prefix))).toBe(true);
      const t = (q.card.items[0] as { text: string }).text;
      const m = t.match(/ ([A-Z][a-z]+) chooses/);
      if (m) names.add(m[1]);
      expect(t).not.toMatch(/café|scarf|pizza|ice cream/);
    }
    expect(names.size).toBeGreaterThan(4);
  });

  it("frequency tree and sum-to-one stems read naturally and stay within 35 words", () => {
    for (const fam of [frequencyTreeFamily, treeProbability] as QuestionFamily<unknown>[]) {
      for (let i = 0; i < 300; i++) {
        const q = makeQuestion(fam, 1 + (i % 3), `w${i}`);
        const t = (q.card.items[0] as { text: string }).text;
        expect(t.split(/[\s\u00a0]+/).length).toBeLessThanOrEqual(35);
      }
    }
    const bag = { context: 3, size: 3, form: "fraction" as const, d: 9, values: [2, 4, 3], missing: [2] };
    expect(JSON.stringify(sumToOne.card(bag))).toContain("A bag contains only red, blue and green counters.");
  });
});
