import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { frac } from "../engine/fraction";
import { cardFit } from "./family-fit";
import { typesetText } from "../typeset";
import { createRatioTable } from "../../../ratio-table-core/src/interchange";
import { renderRatioSvg } from "../../../ratio-table-core/src/svg";
import {
  changeEffect, chooseModel, CONTEXTS_ALL, directContext, directFormula, inverseContext, inverseFormula, inversePowerContext, inversePowerFormula,
  powerContext, powerFormula, whichModel, type ModelValues,
} from "./np17-proportion-equations";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
type Fam = QuestionFamily<unknown>;
// [family, fewest distinct questions a level from 3,000 seeds (keys are the maths only), highest share of one answer].
// np17.11-change-effect levels 1 and 2 are small by nature (two models, seven changes; cubes of 2, 3 and a half).
const FAMILIES: [Fam, number[], number][] = [
  [directFormula as Fam, [320, 2200, 2200], 0.06],
  [directContext as Fam, [2300, 2300], 0.04],
  [powerFormula as Fam, [950, 900, 230, 210, 1200], 0.22],
  [powerContext as Fam, [900, 850, 900], 0.1],
  [inverseFormula as Fam, [1000, 2200, 2000], 0.06],
  [inverseContext as Fam, [1700, 1500], 0.05],
  [inversePowerFormula as Fam, [1700, 950, 520, 240, 2000], 0.22],
  [inversePowerContext as Fam, [1300, 750, 550], 0.1],
  [chooseModel as Fam, [2200, 1300, 1900], 0.05],
  [changeEffect as Fam, [14, 24, 450], 0.2],
  [whichModel as Fam, [2000, 520], 0.1],
];
const HELP_FAMILIES = [directFormula, directContext, powerFormula, powerContext, inverseFormula, inverseContext, inversePowerFormula, inversePowerContext] as Fam[];

type Spec = { headings: { text: string; italic: boolean; hidden?: boolean }[]; table: string[][]; steps?: string[]; answerOnly?: boolean };
const tables = (card: { items: unknown[] }) =>
  card.items.filter((x) => (x as { type: string; diagram?: { tool: string } }).type === "diagram" && (x as { diagram: { tool: string } }).diagram.tool === "ratio-table").map((x) => (x as { diagram: { spec: Spec } }).diagram.spec);
const allText = (card: { items: unknown[] }): string =>
  card.items.map((x) => { const i = x as { type: string; text?: string; items?: unknown[] }; return i.type === "part" ? `${i.text} ${allText({ items: i.items ?? [] })}` : i.text ?? ""; }).join(" ");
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

  it("cards are valid, hide their answers, and fit a booklet column at printed size", () => {
    for (let i = 0; i < 30; i++) {
      const level = 1 + (i % fam.levels.length);
      const q = makeQuestion(fam, level, `fit${i}`);
      expect(cardSchema.safeParse(q.card).success).toBe(true);
      expect(JSON.stringify(q.card)).toMatch(/"answer"|"hidden"/);
      expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|Infinity|\d\.\d*0000\d/);
      const fit = cardFit(q.card, 2);
      expect(fit.issues).toEqual([]);
      expect(fit.height).toBeLessThan(200);
    }
  }, 300_000);

  it("ratio tables never multiply or divide by 1, values are at most 6 characters, units stay with their numbers", () => {
    for (const l of fam.levels) {
      for (let i = 0; i < 300; i++) {
        const q = makeQuestion(fam, l.level, `r${l.level}-${i}`);
        for (const tb of tables(q.card)) {
          for (const s of tb.steps ?? []) expect(s).not.toMatch(/[÷×] 1\]?$/);
          for (const row of tb.table) for (const c of row) expect(c.replace(/[[\]]/g, "").length).toBeLessThanOrEqual(6);
          expect(tb.headings.every((h) => h.italic)).toBe(true);
        }
        expect(allText(q.card)).not.toMatch(/\d (?:km\/h|m\/s|cm³|cm²|cm|kg|km|kPa|lux|litres|minutes|hours|days|seconds|metres|m|g|N)(?![\w/²³])/);
        // Never a formula with k = 1 (y = 1x) and never 1 over 1.
        expect(q.answer).not.toMatch(/= 1\*|\{1\//);
      }
    }
  }, 300_000);

  it("a set of 6 has no repeats and no next-door answers the same", () => {
    const levels = Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length));
    const set = makeSet(fam, { levels, seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
    for (let i = 1; i < set.length; i++) expect(set[i].answer).not.toBe(set[i - 1].answer);
  });
});

const ctxIndex = (kind: string, p: number, plain = true, name?: string) => CONTEXTS_ALL.findIndex((c) => c.kind === kind && c.p === p && c.plain === plain && (!name || c.name === name));
const mv = (ctx: number, ask: ModelValues["ask"], x0: number, k: number, g: number): ModelValues => ({ ctx, ask, x0, k: frac(Math.round(k * 1000), 1000), g });

describe("NP17.07 to NP17.11: the booklets' own examples", () => {
  it("NP17.07: x = 4, y = 12 gives y = 3x; x = 3, y = 12 gives y = 28 at x = 7 and x = 7.5 at y = 30", () => {
    const d1 = ctxIndex("direct", 1);
    expect(directFormula.answer(mv(d1, "formula", 4, 3, 4))).toBe("*y* = 3*x*");
    expect(directFormula.answer(mv(d1, "y", 3, 4, 7))).toBe("28");
    expect(directFormula.answer(mv(d1, "x", 3, 4, 7.5))).toBe("7.5");
    expect(directFormula.check(mv(d1, "x", 3, 4, 7.5))).toBe("7.5");
    const fabric = ctxIndex("direct", 1, false, "fabric");
    expect(directContext.answer(mv(fabric, "y", 5, 3.2, 7))).toBe("£22.40");
    expect(directContext.check(mv(fabric, "x", 5, 3.2, 12.5))).toBe("12.5 metres");
  });

  it("NP17.08: x = 4, y = 48 gives y = 3x², 75 at x = 5, and x = 7 at y = 147; cubes x = 2, y = 16 gives 54 at x = 3", () => {
    const d2 = ctxIndex("direct", 2), d3 = ctxIndex("direct", 3);
    expect(powerFormula.answer(mv(d2, "y", 4, 3, 5))).toBe("75");
    expect(powerFormula.check(mv(d2, "x", 4, 3, 7))).toBe("7");
    expect(powerFormula.answer(mv(d3, "y", 2, 2, 3))).toBe("54");
    expect(powerFormula.check(mv(d3, "x", 3, 3, 5))).toBe("5");
  });

  it("NP17.09: x = 4, y = 6 gives y = 24/x; NP17.10: x = 3, y = 4 gives k = 36 and y = 9 at x = 2", () => {
    const i1 = ctxIndex("inverse", 1), i2 = ctxIndex("inverse", 2);
    expect(inverseFormula.answer(mv(i1, "formula", 4, 24, 4))).toBe("*y* = {24/x}");
    expect(inverseFormula.check(mv(i1, "formula", 4, 24, 4))).toBe("*y* = {24/x}");
    expect(inversePowerFormula.answer(mv(i2, "y", 3, 36, 2))).toBe("9");
    expect(inversePowerFormula.check(mv(i2, "x", 2, 100, 5))).toBe("5");
  });

  it("NP17.11: a speed tripled makes a braking distance 9 times as long (6 m to 54 m); doubling x divides k/x² by 4", () => {
    expect(changeEffect.answer({ level: 3, kind: "direct", p: 2, change: 1, story: 0, x0: 20, y0: 6 })).toBe("54 m");
    expect(changeEffect.check({ level: 3, kind: "direct", p: 2, change: 1, story: 0, x0: 20, y0: 6 })).toBe("54 m");
    expect(changeEffect.answer({ level: 2, kind: "inverse", p: 2, change: 0, story: -1, x0: 0, y0: 0 })).toBe("*y* is divided by 4");
    expect(changeEffect.answer({ level: 1, kind: "inverse", p: 1, change: 2, story: -1, x0: 0, y0: 0 })).toBe("*y* is multiplied by 2");
    expect(whichModel.answer({ level: 2, kind: "direct", p: 2, k: 3, xs: [1, 2, 3] })).toBe("*y* = 3*x*²");
    expect(whichModel.check({ level: 2, kind: "direct", p: 2, k: 3, xs: [1, 2, 3] })).toBe("*y* = 3*x*²");
    expect(whichModel.check({ level: 1, kind: "inverse", p: 1, k: 20, xs: [1, 2, 4] })).toBe("*y* = {20/x}");
  });
});

describe("NP17.07 to NP17.11: the school's method on every card", () => {
  it("the first heading is the letter after “proportional to”: x, x^2, x^3, 1/x, 1/x^2, 1/x^3, italic", () => {
    const want: [Fam, number, string][] = [[directFormula as Fam, 2, "x"], [powerFormula as Fam, 1, "x^2"], [powerFormula as Fam, 3, "x^3"], [inverseFormula as Fam, 2, "1/x"], [inversePowerFormula as Fam, 1, "1/x^2"], [inversePowerFormula as Fam, 3, "1/x^3"]];
    for (const [fam, level, head] of want) {
      const tb = tables(makeQuestion(fam, level, "head").card)[0];
      expect(tb.headings[0].text).toBe(head);
      expect(tb.table[1][0]).toBe("1");
    }
  });

  it("inverse k is a whole number; direct k a short decimal; the value in the 1 row is k", () => {
    for (const fam of [inverseFormula, inverseContext, inversePowerFormula, inversePowerContext]) {
      for (const l of fam.levels) for (let i = 0; i < 300; i++) expect(makeQuestion(fam, l.level, `k${i}`).values.k.d).toBe(1);
    }
    for (let i = 0; i < 200; i++) {
      const q = makeQuestion(directFormula, 1, `k${i}`);
      expect(tables(q.card)[0].table[1][1]).toBe(`[${q.answer.replace("*y* = ", "").replace("*x*", "")}]`);
    }
  });

  it("square-root models print “Square root first” and no ratio table (the tool takes no √ heading)", () => {
    for (const [fam, level] of [[powerFormula, 5], [inversePowerFormula, 5], [powerContext, 3]] as const) {
      const q = makeQuestion(fam as Fam, level, "root");
      expect(tables(q.card)).toEqual([]);
      expect(JSON.stringify(q.card)).toMatch(/Square root first: √/);
    }
  });

  it("choose-model cards leave the cross empty: headings and every cell hidden on the pupil copy", () => {
    for (const l of chooseModel.levels) {
      for (let i = 0; i < 100; i++) {
        const tb = tables(makeQuestion(chooseModel, l.level, `c${i}`).card)[0];
        expect(tb.headings.every((h) => h.hidden)).toBe(true);
        for (const c of tb.table.flat()) expect(c).toMatch(/^\[.*\]$/);
      }
    }
  });

  it("believable numbers: counts of builders, taps and people are whole; journeys at most 8 hours; money in whole pence", () => {
    for (const fam of [inverseContext, chooseModel]) {
      for (const l of fam.levels) {
        for (let i = 0; i < 500; i++) {
          const q = makeQuestion(fam as Fam, l.level, `b${i}`);
          const v = q.values as ModelValues, c = CONTEXTS_ALL[v.ctx];
          if (c.count) { expect(Number.isInteger(v.x0)).toBe(true); expect(Number.isInteger(v.g)).toBe(true); }
          if (c.name === "journey") expect(allText(q.card)).not.toMatch(/takes (?:[9]|\d\d)(?:\.\d+)?\u00a0hours/);
          expect(allText(q.card)).not.toMatch(/£\d+\.\d(?!\d)/);
        }
      }
    }
  });

  it("levels stay inside their objective: NP17.07 direct and power 1 only, NP17.09 inverse power 1 only", () => {
    for (const l of directFormula.levels) for (let i = 0; i < 100; i++) expect(allText(makeQuestion(directFormula, l.level, `o${i}`).card)).not.toMatch(/inversely|square|cube/);
    for (const l of inverseContext.levels) for (let i = 0; i < 100; i++) expect(allText(makeQuestion(inverseContext, l.level, `o${i}`).card)).not.toMatch(/directly|square|cube/);
  });
});

describe("sign-off review fixes (14 Dec 2026)", () => {
  const vals = (fam: Fam, level: number, n = 800) => Array.from({ length: n }, (_, i) => makeQuestion(fam, level, `fx${level}-${i}`));
  it("np17.07-direct-context: a spring stretches at most 20 cm; pay is £12 to £20 an hour", () => {
    for (const l of directContext.levels) for (const q of vals(directContext as Fam, l.level)) {
      const v = q.values as ModelValues, c = CONTEXTS_ALL[v.ctx];
      if (c.name === "spring") for (const x of [v.x0, v.g]) expect(Number(v.k.n / v.k.d) * x).toBeLessThanOrEqual(20);
      if (c.name === "pay") { expect(v.k.n / v.k.d).toBeGreaterThanOrEqual(12); expect(v.k.n / v.k.d).toBeLessThanOrEqual(20); }
    }
  });
  it("money prints to 2 decimal places with no space after £, in text, answers and ratio tables", () => {
    for (const fam of [directContext, powerContext, inverseContext, chooseModel] as Fam[]) {
      for (const l of fam.levels) for (const q of vals(fam, l.level, 400)) {
        const json = JSON.stringify(q.card);
        expect(json).not.toMatch(/£\d+(?:\.\d)?(?![\d.])/);
        expect(json).not.toMatch(/"prefix":"£"/);
        if (/£/.test(q.answer)) expect(q.answer).toMatch(/^£\d+\.\d\d$/);
        if (CONTEXTS_ALL[(q.values as ModelValues).ctx].yUnit === "£") for (const tb of tables(q.card)) expect(tb.table[0][1].replace(/[[\]]/g, "")).toMatch(/^\d+\.\d\d$/);
      }
    }
  });
  it("np17.08-power-context: a model tower's volume suits its height (at most a fifth as wide as tall)", () => {
    for (const l of powerContext.levels) for (const q of vals(powerContext as Fam, l.level)) {
      const v = q.values as ModelValues;
      if (CONTEXTS_ALL[v.ctx].name === "tower") expect(v.k.n / v.k.d).toBeLessThanOrEqual(0.05);
    }
  });
  it("inverse formulas: the stacked fraction answer is on a full answer line, not an inline one", () => {
    for (const fam of [inverseFormula, inverseContext, inversePowerFormula, inversePowerContext] as Fam[]) {
      const q = makeQuestion(fam, 1, "frac");
      const json = JSON.stringify(q.card);
      expect(json).toMatch(/"answer":"\{[^"]*","inline":false/);
      expect(json).not.toMatch(/"answer":"\{[^"]*","inline":true/);
    }
  });
  it("np17.10-inverse-power-context: every level is a story with units, never bare letters", () => {
    for (const l of inversePowerContext.levels) for (const q of vals(inversePowerContext as Fam, l.level, 400)) {
      const c = CONTEXTS_ALL[(q.values as ModelValues).ctx];
      expect(c.yUnit).not.toBe("");
      expect(c.xUnit).not.toBe("");
      expect(allText(q.card)).not.toMatch(/^\*[A-Za-z]\* is inversely/);
    }
  });
});

describe("sign-off review fixes, round 2 (14 Dec 2026)", () => {
  const vals = (fam: Fam, level: number, n = 800) => Array.from({ length: n }, (_, i) => makeQuestion(fam, level, `fy${level}-${i}`));
  const num = (f: { n: number | bigint; d: number | bigint }) => Number(f.n) / Number(f.d);
  /** The y values a question prints or asks for: at the pair's x and at the asked x. */
  const ys = (v: ModelValues) => {
    const c = CONTEXTS_ALL[v.ctx], col = (x: number) => (c.p === 0.5 ? Math.sqrt(x) : x ** c.p);
    return [v.x0, v.g].map((x) => (c.kind === "inverse" ? num(v.k) / col(x) : num(v.k) * col(x)));
  };
  it("np17.09-inverse-context: an average speed is at most 100 km/h", () => {
    for (const l of inverseContext.levels) for (const q of vals(inverseContext as Fam, l.level)) {
      const v = q.values as ModelValues;
      if (CONTEXTS_ALL[v.ctx].name === "journey") for (const x of [v.x0, v.g]) expect(x).toBeLessThanOrEqual(100);
    }
  });
  it("np17.10-inverse-power-context: sound in mW/m², magnets 0.1 to 10 N, guitar strings 0.4 to 3.6 g, descriptions name the stories", () => {
    for (const l of inversePowerContext.levels) {
      expect(l.adds).not.toMatch(/question.s letters/);
      for (const q of vals(inversePowerContext as Fam, l.level)) {
        const v = q.values as ModelValues, c = CONTEXTS_ALL[v.ctx];
        if (c.name === "sound") expect(allText(q.card)).toContain("mW/m²");
        if (c.name === "magnets") for (const y of ys(v)) { expect(y).toBeGreaterThanOrEqual(0.1); expect(y).toBeLessThanOrEqual(10); }
        if (c.name === "string") for (const x of [v.x0, v.g]) { expect(x).toBeGreaterThanOrEqual(400); expect(x).toBeLessThanOrEqual(3600); }
      }
    }
    expect(CONTEXTS_ALL.some((c) => c.yUnit === "W/m²")).toBe(false);
  });
  it("money ratio tables print to 2 decimal places in the rendered table (83.40, 216.00), other tables as before", () => {
    let money = 0;
    for (const fam of [directContext, powerContext, inverseContext, chooseModel] as Fam[])
      for (const l of fam.levels) for (const q of vals(fam, l.level, 300)) {
        const isMoney = CONTEXTS_ALL[(q.values as ModelValues).ctx].yUnit === "£";
        for (const spec of tables(q.card)) {
          const svg = renderRatioSvg(createRatioTable(spec as never).document, "answer");
          const yCells = spec.table.map((r) => r[1].replace(/[[\]_]/g, "")).filter((c) => /^[\d.]+$/.test(c));
          for (const c of yCells) {
            // Whole pence print to 2 dp; a k such as £0.015 a cm² stays exact.
            const shown = isMoney && /^\d+(\.\d{1,2})?$/.test(c) ? Number(c).toFixed(2) : c;
            expect(svg).toContain(`>${shown}<`);
          }
          if (isMoney) money++;
        }
      }
    expect(money).toBeGreaterThan(50);
  });
  it(`np17.11-choose-model, np17.09 and np17.10 in context: stem and question 35 words or fewer (rule L2), over ${SAMPLES} seeds a level`, () => {
    for (const fam of [chooseModel, inverseContext, inversePowerContext] as Fam[])
      for (const l of fam.levels) for (let i = 0; i < SAMPLES; i++) {
        const q = makeQuestion(fam, l.level, `L2-${i}`);
        // choose-model prints the stem and question as its two texts; 09 and 10 ask in parts below the stem.
        const words = fam === (chooseModel as Fam) ? allText(q.card) : (q.card.items[0] as { text: string }).text;
        expect(words.split(/[\s\u00a0]+/).filter(Boolean).length, `${fam.id} level ${l.level}`).toBeLessThanOrEqual(35);
      }
  });
  it("\"When x = 4, y = 44.\" keeps its pair together: no ordinary space before the second letter's equals", () => {
    for (const fam of [directFormula, powerFormula, inverseFormula, inversePowerFormula, powerContext, inverseContext, inversePowerContext, chooseModel] as Fam[])
      for (const l of fam.levels) for (let i = 0; i < 200; i++) {
        const text = allText(makeQuestion(fam, l.level, `pair-${i}`).card);
        expect(text).not.toMatch(/, \*[A-Za-z]\*\u00a0=/);
        expect(text).not.toMatch(/\*[A-Za-z]\* = /);
      }
  });
  it("np17.11-change-effect: every money value prints to 2 dp with no space after £ (stem, answer and answer line)", () => {
    let seen = 0;
    for (let i = 0; i < 3000; i++) {
      const q = makeQuestion(changeEffect as Fam, 3, `money-${i}`);
      const json = JSON.stringify(q.card);
      if (!json.includes("£")) continue;
      seen++;
      expect(json).not.toMatch(/£ |£\d+(?:\.\d)?(?![\d.])/);
      expect(json).not.toMatch(/"prefix":"£"/);
      expect(q.answer).toMatch(/^£\d+\.\d\d$/);
    }
    expect(seen).toBeGreaterThan(100);
  });
  it("mW/m² prints upright: the m of a unit is not a maths letter", () => {
    expect(typesetText("The intensity, *I*\u00a0mW/m², from a speaker")).not.toMatch(/\*m\*/);
  });
  it("a question letter and its unit are joined by a no-break space (never split across lines)", () => {
    for (const c of CONTEXTS_ALL) for (const s of [c.stem, c.askY, c.askX])
      expect(s, c.name).not.toMatch(/\*[A-Za-z]\* (?:mm|cm|cm²|cm³|m\/s|km|km\/h|kg|grams|milligrams|metres|litres|seconds|minutes|hours|days|kPa|Hz|lux|newtons|mW\/m²)\b/);
  });
});

describe("help fades through a run (B12): full, headings, none, asked for by the template", () => {
  it.each(HELP_FAMILIES.map((f) => [f.id, f] as const))("%s: same question, answer and key; only the table's help changes", (_id, fam) => {
    for (let i = 0; i < 30; i++) {
      const level = 1 + (i % fam.levels.length);
      const full = makeQuestion(fam, level, `h${i}`);
      expect(makeQuestion(fam, level, `h${i}`, { template: as("full") }).card).toEqual(full.card);
      for (const help of ["headings", "none"]) {
        const q = makeQuestion(fam, level, `h${i}`, { template: as(help) });
        expect(fam.key(q.values)).toBe(fam.key(full.values));
        expect(q.answer).toBe(full.answer);
        expect(allText(q.card)).toBe(allText(full.card));
        expect(cardFit(q.card, 2).issues).toEqual([]);
        for (const tb of tables(q.card)) {
          if (help === "none") expect(tb.answerOnly).toBe(true);
          else for (const c of tb.table.flat()) expect(c === "" || /^\[.*\]$/.test(c)).toBe(true);
        }
      }
    }
  });
  it("an unknown help is refused", () => {
    expect(() => makeQuestion(directFormula, 1, "x", { template: as("some") })).toThrow(/"full", "headings" or "none"/);
  });
});
