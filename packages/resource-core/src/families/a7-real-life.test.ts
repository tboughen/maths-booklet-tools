import { describe, expect, it } from "vitest";
import { createGraph, graphWarnings } from "../../../graph-core/src/interchange";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { conversionGraph, crossings } from "./a7-10-conversion";
import { travelGraph } from "./a7-11-travel";
import { realLifeGradient } from "./a7-10-gradient";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 10_000);
// [family, fewest distinct questions a level (per 10,000 samples, scaled), highest share of one answer].
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  // Conversion: values are drawn evenly from a fixed list (about 300 a level past the graph), on lines that run to near the
  // top-right corner, so fewer scales give fewer different cards than before (16 Dec 2026).
  [conversionGraph as QuestionFamily<unknown>, [300, 300, 800, 800], 0.12],
  [travelGraph as QuestionFamily<unknown>, [3000, 3000, 3000, 3000], 0.2],
  [realLifeGradient as QuestionFamily<unknown>, [400, 1500, 2000, 1500], 0.12],
];
const tpl = (help: string) => ({ title: "", items: [], help }) as unknown as Card;
const TEMPLATES = ["full", "frame", "none"].map(tpl);
type Diagram = { type: string; diagram: { tool: string; spec: { axes: { x: { positiveSquares: number }; y: { positiveSquares: number } }; objects: { kind: string; answerOnly?: boolean }[] } } };
const graphOf = (card: Card) => card.items.find((i) => i.type === "diagram" && (i as unknown as Diagram).diagram.tool === "graph") as unknown as Diagram;
const texts = (card: Card) => card.items.filter((i) => i.type === "text").map((i) => (i as unknown as { text: string }).text);
const answers = (card: Card) => card.items.filter((i) => i.type === "answerLine").map((i) => (i as unknown as { answer: string }).answer);

describe.each(FAMILIES.map(([f, d, s]) => [f.id, f, d, s] as const))("%s", (_id, fam, distinct, share) => {
  for (const l of fam.levels)
    it(`level ${l.level}: ${SAMPLES} samples keep the rules, varied, answers spread out`, () => {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(Math.min(distinct[l.level - 1], SAMPLES * 0.3));
      expect(r.topAnswer.share).toBeLessThan(share);
    }, 600_000);

  it("cards are valid, their graphs are Graph tool specs, and they fit at printed size in every help (200 samples)", () => {
    for (let i = 0; i < 200; i++) {
      const template = TEMPLATES[i % 3];
      const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
      const parsed = cardSchema.safeParse(q.card);
      expect(parsed.success, parsed.error?.issues[0]?.message).toBe(true);
      expect(() => createGraph(graphOf(q.card).diagram.spec)).not.toThrow();
      // No crowded axis numbers (clock times on every 1 cm line overlapped: sign-off review, 16 Dec 2026).
      expect(graphWarnings(createGraph(graphOf(q.card).diagram.spec))).toEqual([]);
      const fit = cardFit(q.card, fam.columns ?? 2);
      expect(fit.issues).toEqual([]);
      expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|null|"-/);
      // € only on the graph (its serif font has it); the worksheet font has none.
      expect(JSON.stringify(q.card.items.filter((it) => it !== (graphOf(q.card) as unknown)))).not.toMatch(/€/);
    }
  }, 600_000);

  it("help never changes the question or its answer, and the answer prints only on the answer line", () => {
    for (let i = 0; i < 30; i++) {
      const level = 1 + (i % fam.levels.length);
      const made = TEMPLATES.map((template) => makeQuestion(fam, level, `same${i}`, { template }));
      expect(new Set(made.map((q) => fam.key(q.values))).size).toBe(1);
      expect(new Set(made.map((q) => q.answer)).size).toBe(1);
      const none = made[2].card;
      const last = answers(none)[answers(none).length - 1];
      expect(made[2].answer.replace(/\u00a0/g, " ")).toContain(last.replace(/\u00a0/g, " "));
    }
  });

  it("nothing on the pupil copy gives a graph reading away, at any help", () => {
    type Table = { type: string; diagram: { tool: string; spec: { headings: { hidden?: boolean }[]; table: string[][]; steps: string[]; answerOnly?: boolean } } };
    for (let i = 0; i < 60; i++)
      for (const template of TEMPLATES) {
        const level = 1 + (i % fam.levels.length);
        const q = makeQuestion(fam, level, `pupil${i}`, { template });
        // Reading lines print on the answers copy only.
        expect(graphOf(q.card).diagram.spec.objects.filter((o) => o.kind === "reading" && !o.answerOnly)).toEqual([]);
        const help = (template as unknown as { help: string }).help;
        for (const t of q.card.items.filter((it) => (it as unknown as Table).diagram?.tool === "ratio-table") as unknown as Table[]) {
          const spec = t.diagram.spec;
          // Every multiplier is blank; a printed cell is a number the question itself states (or the 60 minutes a
          // speed works towards, at full help); frame prints none; none prints the table on the answers copy only.
          expect(spec.steps.every((st) => st.startsWith("["))).toBe(true);
          const shown = spec.table.flat().filter((c) => !c.startsWith("["));
          if (help !== "full") expect(shown).toEqual([]);
          expect(spec.answerOnly === true).toBe(help === "none");
          const words = texts(q.card).join(" ").replace(/\u00a0/g, " ").replace(/,/g, "");
          for (const c of shown) expect(c === "60" || new RegExp(`(^|[^\\d.])${c}([^\\d.]|$)`).test(words), `${fam.id} ${c} in ${words}`).toBe(true);
        }
      }
  });

  it("a set of 6 repeats nothing, and the review and blind sheets repeat nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
    for (const l of fam.levels)
      for (const [prefix, per] of [["sheet", 10], ["blind", 5]] as const) {
        const keys = Array.from({ length: per }, (_, i) => fam.key(makeQuestion(fam, l.level, `${prefix}-${l.level}-${i + 1}`).values));
        // Seeds are independent draws: one chance repeat in 10 is allowed where a level has a few hundred questions
        // (a7.10-conversion-graph level 1 picks a unit pair first, so every pair is equally likely).
        expect(new Set(keys).size, `${fam.id} level ${l.level} ${prefix}`).toBeGreaterThanOrEqual(per - (per >= 10 ? 1 : 0));
      }
  });

  it("refuses an unknown help", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: tpl("some") })).toThrow();
  });

  it("every question sentence ends with a full stop or question mark", () => {
    for (const l of fam.levels)
      for (let i = 0; i < 20; i++) for (const t of texts(makeQuestion(fam, l.level, `stop${i}`).card)) expect(t).toMatch(/[.?]$/);
  });
});

describe("a7.10-conversion-graph", () => {
  it("hand-worked answers", () => {
    // Miles across in 10s, km up in 20s: 5 miles = 8 km, so 30 miles reads 48 km; 200 miles is 40 × 5 miles.
    const v = { ctx: 0, xPer: 10, yPer: 20, xSq: 5, ySq: 4, given: "x" as const, value: 30 };
    expect(conversionGraph.answer(v)).toBe("48 kilometres");
    expect(conversionGraph.check(v)).toBe("48 kilometres");
    expect(conversionGraph.answer({ ...v, given: "y", value: 64 })).toBe("40 miles");
    expect(conversionGraph.check({ ...v, value: 200 })).toBe("320 kilometres");
    expect(crossings(v).map((p) => p.x)).toEqual([10, 20, 30, 40, 50]);
  });
  it("one of a unit is singular, and axis titles are lower case", () => {
    expect(conversionGraph.answer({ ctx: 7, xPer: 1, yPer: 50, xSq: 5, ySq: 4, given: "y", value: 28 })).toBe("1 ounce");
    for (let i = 0; i < 100; i++) {
      const spec = graphOf(makeQuestion(conversionGraph, 1 + (i % 4), `ax${i}`).card).diagram.spec.axes as unknown as { x: { title: string }; y: { title: string } };
      for (const t of [spec.x.title, spec.y.title]) expect(t).toMatch(/^([a-z]|British|US)/);
    }
  });
  it("every value given or read is a grid crossing on the line; beyond the graph it is past the axis", () => {
    for (const level of [1, 2, 3, 4])
      for (let i = 0; i < 300; i++) {
        const v = makeQuestion(conversionGraph, level, `c${i}`).values;
        const end = v.given === "x" ? v.xPer * v.xSq : v.yPer * v.ySq;
        if (level <= 2) expect(crossings(v).some((p) => (v.given === "x" ? p.x : p.y) === v.value)).toBe(true);
        else expect(v.value).toBeGreaterThan(end);
      }
  });
});

describe("a7.11-travel-graph", () => {
  it("places match the distance and clock axes are numbered every 2 cm", () => {
    for (const level of [1, 2, 3, 4])
      for (let i = 0; i < 200; i++) {
        const q = makeQuestion(travelGraph, level, `pl${i}`);
        const v = q.values, far = Math.max(...v.stages.map((s) => s.to)) * (v.miles ? 1.6 : 1);
        const story = texts(q.card).join(" ");
        if (/the (shops|park|library)/.test(story)) expect(far).toBeLessThanOrEqual(6);
        if (/beach|castle|coast|lake/.test(story)) expect(far).toBeGreaterThanOrEqual(8);
        expect(story).not.toMatch(/How far is the/);
        if (v.clock) expect((graphOf(q.card).diagram.spec.axes.x as unknown as { labelEvery: number }).labelEvery).toBe(2);
      }
  });
  it("hand-worked answers: Carly's journey (NOV 2022 3F Q19)", () => {
    // 08 00 start, 10 minutes a square, km in 2s: 4 km in 20 minutes, 3 km more in 10, a 20-minute stay, home in 10.
    const carly = { who: 0, place: 0, mode: "cycle" as const, miles: false, shape: "visit" as const, clock: true, start: 480, xPer: 10, yPer: 2, xSq: 7, ySq: 5,
      stages: [{ k: 2, to: 4 }, { k: 2, to: 8 }, { k: 2, to: 8 }, { k: 1, to: 0 }], ask: { kind: "stay" as const, stage: 2 } };
    expect(travelGraph.answer(carly)).toBe("20 minutes");
    expect(travelGraph.check(carly)).toBe("20 minutes");
    expect(travelGraph.answer({ ...carly, ask: { kind: "speed", stage: 0 } })).toBe("12 km/h");
    expect(travelGraph.check({ ...carly, ask: { kind: "speed", stage: 0 } })).toBe("12 km/h");
    expect(travelGraph.answer({ ...carly, ask: { kind: "distAt", stage: 1, m: 1 } })).toBe("6 km");
    expect(travelGraph.answer({ ...carly, ask: { kind: "timeAt", stage: 1, m: 1 } })).toBe("08\u00a030");
    expect(travelGraph.check({ ...carly, ask: { kind: "timeAt", stage: 1, m: 1 } })).toBe("08\u00a030");
  });
  it("every journey is one the travel mode can draw, with clock axes as the travel mode numbers them", () => {
    for (const level of [1, 2, 3, 4])
      for (let i = 0; i < 100; i++) {
        const q = makeQuestion(travelGraph, level, `tm${i}`);
        expect(travelGraph.problems(q.values, level)).toEqual([]);
        const x = graphOf(q.card).diagram.spec.axes.x as unknown as { format?: string; title: string };
        expect(x.title).toBe(q.values.clock ? "Time" : "Time (minutes)");
        if (q.values.clock) expect(x.format).toBe("time");
      }
  });
});

describe("a7.10-real-life-gradient", () => {
  it("hand-worked answers: Tom's lorry (NOV 2018 1F Q12)", () => {
    // £10 fixed charge, £1.50 a mile, miles in 10s to 60, £ in 20s to 100.
    const tom = { ctx: 1, xPer: 10, yPer: 20, xSq: 6, ySq: 5, c: 10, m: 1.5, ask: "fixed" as const };
    expect(realLifeGradient.answer(tom)).toBe("£10");
    expect(realLifeGradient.answer({ ...tom, ask: "diff", given: 20 })).toBe("£30");
    expect(realLifeGradient.check({ ...tom, ask: "diff", given: 20 })).toBe("£30");
    expect(realLifeGradient.answer({ ...tom, ask: "rate" })).toBe("£1.50");
    expect(realLifeGradient.answer({ ...tom, ask: "beyond", given: 100 })).toBe("£160");
    expect(realLifeGradient.check({ ...tom, ask: "beyond", given: 100 })).toBe("£160");
    expect(realLifeGradient.answer({ ...tom, ask: "back", given: 160 })).toBe("100 miles");
    expect(realLifeGradient.check({ ...tom, ask: "back", given: 160 })).toBe("100 miles");
  });
  it("a tank emptying: the rate is a positive number of litres, and it empties past the end of the graph", () => {
    const tank = { ctx: 6, xPer: 2, yPer: 50, xSq: 5, ySq: 5, c: 240, m: -16, ask: "empty" as const };
    expect(realLifeGradient.answer({ ...tank, ask: "rate" })).toBe("16 litres");
    expect(realLifeGradient.answer(tank)).toBe("15 minutes");
    expect(realLifeGradient.check(tank)).toBe("15 minutes");
  });
});
