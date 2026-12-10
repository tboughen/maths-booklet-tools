import { describe, expect, it } from "vitest";
import { cardSchema } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { convertUnits, density, journeyTime, MATERIALS, pressure, shapeMeasures, speedDistanceTime } from "./np17-review-measures";
import { bestBuy, directGraph, inverseGraph, proportionTable, ratioTotal, scaleRate, similarSides } from "./np17-review-proportion";
import { step } from "./np17-review-helpers";
import { frac } from "../engine/fraction";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
type Fam = QuestionFamily<unknown>;
// [family, fewest distinct questions a level from 3,000 seeds (keys are the maths only), highest share of one answer]
const FAMILIES: [Fam, number[], number][] = [
  [convertUnits as Fam, [90, 90, 55, 55], 0.2],
  [speedDistanceTime as Fam, [600, 1000, 780], 0.22],
  [density as Fam, [380, 380, 380], 0.15],
  [pressure as Fam, [1100, 1100, 1100], 0.25],
  [journeyTime as Fam, [2500, 2500, 2500], 0.05],
  [shapeMeasures as Fam, [2200, 2200, 1050, 1050], 0.15],
  [directGraph as Fam, [1100, 1100], 0.1],
  [inverseGraph as Fam, [120, 65], 0.16],
  [proportionTable as Fam, [2000, 1750, 1700, 1700], 0.08],
  [scaleRate as Fam, [2400, 2200, 2000, 2200], 0.05],
  [bestBuy as Fam, [2200, 2100, 1900], 0.6],
  [ratioTotal as Fam, [290, 1450, 190, 110], 0.2],
  [similarSides as Fam, [300, 1050, 300], 0.1],
];

type Diagram = { type: "diagram"; diagram: { tool: string; spec: { headings?: { text: string; italic: boolean }[]; table?: string[][]; steps?: string[] } } };
const diagrams = (card: { items: unknown[] }) => card.items.filter((x) => (x as { type: string }).type === "diagram") as Diagram[];
const texts = (card: { items: unknown[] }) => card.items.filter((x) => (x as { type: string }).type === "text").map((x) => (x as { text: string }).text).join(" ");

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

  it("cards are valid, hide their answers, and fit at printed size", () => {
    for (let i = 0; i < 24; i++) {
      const level = 1 + (i % fam.levels.length);
      const q = makeQuestion(fam, level, `fit${i}`);
      expect(cardSchema.safeParse(q.card).success).toBe(true);
      expect(JSON.stringify(q.card)).toMatch(/"answer"|"hidden"/);
      const fit = cardFit(q.card, fam.columns ?? 2);
      expect(fit.issues).toEqual([]);
      expect(fit.height).toBeLessThan(200);
    }
  }, 300_000);

  it("ratio tables never multiply or divide by 1, and units print upright", () => {
    for (const l of fam.levels) {
      for (let i = 0; i < 300; i++) {
        const q = makeQuestion(fam, l.level, `r${l.level}-${i}`);
        for (const d of diagrams(q.card).filter((x) => x.diagram.tool === "ratio-table")) {
          for (const s of d.diagram.spec.steps ?? []) expect(s).not.toMatch(/[÷×] 1\]?$/);
          if (fam !== proportionTable) expect(d.diagram.spec.headings?.every((h) => h.italic === false)).toBe(true);
          // No value wider than 6 characters: the ratio table tool refuses wider ones in a unit-headed table.
          for (const row of d.diagram.spec.table ?? []) for (const c of row) expect(c.replace(/[[\]]/g, "").length).toBeLessThanOrEqual(6);
        }
        // Units stay with their numbers: no plain space between a number and a unit in the question text.
        expect(texts(q.card)).not.toMatch(/\d (?:km\/h|m\/s|g\/cm³|N\/m²|cm³|cm²|m²|km|cm|kg|ml)(?![\w/])/);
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

const values = <V>(fam: QuestionFamily<V>, level: number, n = 600) => Array.from({ length: n }, (_, i) => makeQuestion(fam, level, `v${level}-${i}`).values);

describe("NP17.01 to NP17.06: believable numbers (review, 10 Dec 2026)", () => {
  it("speeds suit the mover; nobody runs 30 km at 20 km/h", () => {
    for (const level of [1, 2, 3]) {
      for (const v of values(speedDistanceTime, level)) {
        const d = (v.s * v.q) / 4;
        if (v.who === 1) { expect(v.s).toBeLessThanOrEqual(15); expect(d).toBeLessThanOrEqual(30); expect(v.q).toBeLessThanOrEqual(8); }
        if (v.who === 0) expect(v.s).toBeLessThanOrEqual(6);
        if (v.who === 3) expect(v.s).toBeLessThanOrEqual(110);
      }
    }
    for (const level of [1, 2, 3]) for (const v of values(convertUnits, level)) expect(v.v).toBeLessThanOrEqual(550); // 55 m/s at most
  });

  it("densities are real materials' and pieces weigh at most 6 kg; cuboids at most 8 kg", () => {
    const real = new Set(MATERIALS.map((m) => m[1]));
    for (const level of [1, 2, 3]) {
      for (const v of values(density, level)) {
        expect(real.has(MATERIALS[v.mat][1])).toBe(true);
        expect(MATERIALS[v.mat][1] * v.vol).toBeLessThanOrEqual(6000);
      }
    }
    for (const level of [1, 2]) for (const v of values(shapeMeasures, level)) expect(MATERIALS[v.mat][1] * v.e[0] * v.e[1] * v.e[2]).toBeLessThanOrEqual(8000);
    expect(density.answer({ mode: "density", mat: 0, vol: 20 })).toBe("2.7 g/cm³");
    expect(density.check({ mode: "density", mat: 0, vol: 20 })).toBe("2.7 g/cm³");
  });

  it("forces and areas suit the object: a person 400 N to 1000 N on 0.04 m² to 0.08 m², no 30 N block", () => {
    for (const level of [1, 2, 3]) {
      for (const v of values(pressure, level)) {
        expect(v.force).toBeGreaterThanOrEqual(50);
        expect(v.force).toBeLessThanOrEqual(5000);
        if (v.thing === 7) { expect(v.force).toBeGreaterThanOrEqual(400); expect(v.a).toBeLessThanOrEqual(8); }
        expect(v.a).not.toBe(100);
      }
    }
    for (const level of [3, 4]) for (const v of values(shapeMeasures, level)) { expect(v.force).toBeGreaterThanOrEqual(100); expect(v.force).toBeLessThanOrEqual(3000); }
  });

  it("pay is £9 to £18 an hour; recipe amounts for one person suit the ingredient; prices suit the product", () => {
    for (const level of [1, 4]) for (const v of values(scaleRate, level)) if (v.mode === "pay" || v.mode === "hours") { expect(v.rate).toBeGreaterThanOrEqual(900); expect(v.rate).toBeLessThanOrEqual(1800); }
    for (const v of values(scaleRate, 3)) { const per = v.rate / v.a; expect(per).toBeGreaterThanOrEqual(10); expect(per).toBeLessThanOrEqual(250); }
    for (const level of [1, 2, 3]) {
      const winners = new Set<string>();
      for (const v of values(bestBuy, level)) {
        expect(v.p1).toBeGreaterThanOrEqual(20);
        expect(v.p2).toBeGreaterThanOrEqual(20);
        winners.add((v.a1 < v.a2) === (v.p1 * v.a2 < v.p2 * v.a1) ? "smaller" : "larger");
      }
      expect(winners).toEqual(new Set(["smaller", "larger"])); // the bigger pack is not always the better buy
    }
  });

  it("journeys run between 05:00 and 23:00 and take whole minutes", () => {
    for (const level of [1, 2, 3]) {
      for (let i = 0; i < 300; i++) {
        const q = makeQuestion(journeyTime, level, `j${i}`);
        const [hh] = q.answer.split(":").map(Number);
        expect(hh).toBeGreaterThanOrEqual(5);
        expect(hh).toBeLessThanOrEqual(23);
      }
    }
    expect(journeyTime.answer({ mode: "arrive", who: 0, s: 60, d: 150, at: 10 * 60 + 20 })).toBe("12:50");
    expect(journeyTime.answer({ mode: "minutes", who: 0, s: 60, d: 99, at: 8 * 60 + 25 })).toBe("10:04");
    expect(journeyTime.check({ mode: "leave", who: 0, s: 60, d: 210, at: 15 * 60 })).toBe("11:30");
  });

  it("graphs: the line goes through O and a grid crossing; the curve is the graph tool's reciprocal", () => {
    for (let i = 0; i < 200; i++) {
      const q = makeQuestion(directGraph, 1 + (i % 2), `g${i}`);
      const g = diagrams(q.card).find((d) => d.diagram.tool === "graph") as unknown as { diagram: { spec: { objects: { kind: string; start: { x: number; y: number }; end: { x: number; y: number } }[]; axes: { x: { unitsPerSquare: number }; y: { unitsPerSquare: number } } } } };
      const line = g.diagram.spec.objects[0];
      expect(line.kind).toBe("line");
      expect(line.start).toEqual({ x: 0, y: 0 });
      expect(line.end.x % g.diagram.spec.axes.x.unitsPerSquare).toBe(0);
      expect(line.end.y % g.diagram.spec.axes.y.unitsPerSquare).toBe(0);
      const c = makeQuestion(inverseGraph, 1 + (i % 2), `c${i}`);
      const cg = diagrams(c.card).find((d) => d.diagram.tool === "graph") as unknown as { diagram: { spec: { objects: { kind: string; equation: { family: string; k: number } }[] } } };
      expect(cg.diagram.spec.objects[0].kind).toBe("function");
      expect(cg.diagram.spec.objects[0].equation.family).toBe("reciprocal");
      expect(cg.diagram.spec.objects[0].equation.k).toBe(c.values.kx * c.values.xPer * c.values.ky * c.values.yPer);
    }
  });

  it("worked answers match the booklets' own examples", () => {
    expect(convertUnits.answer({ mode: "kmh", who: 2, v: 150 })).toBe("54 km/h");
    expect(convertUnits.answer({ mode: "min", who: 2, v: 75 })).toBe("450 m/min");
    expect(convertUnits.answer({ mode: "ms", who: 3, v: 400 })).toBe("40 m/s");
    expect(speedDistanceTime.answer({ mode: "speed", who: 4, s: 90, q: 8 })).toBe("90 km/h");
    expect(scaleRate.answer({ mode: "pay", who: 0, thing: 0, rate: 900, a: 6, b: 15 })).toBe("£135");
    expect(scaleRate.answer({ mode: "recipe", who: 0, thing: 0, rate: 450, a: 6, b: 10 })).toBe("750 g");
    expect(bestBuy.answer({ mode: "mass", product: 5, a1: 500, p1: 240, a2: 750, p2: 345 })).toBe("Pack B");
    expect(ratioTotal.answer({ mode: "triangle", parts: [3, 4, 5], total: 180, ask: "largest" })).toBe("75°");
    expect(ratioTotal.answer({ mode: "area", parts: [3, 5].reverse(), total: 48, ask: "length" })).toBe("135 cm²");
    expect(similarSides.answer({ mode: "matching", shape: "Rectangles", a: 4, b: 10, s: 6 })).toBe("15 cm");
    expect(proportionTable.answer({ kind: "inverse", findX: false, x0: 3, y0: 12, g: 4 })).toBe("9");
  });

  it("the step beside an arrow: × or ÷ by whole numbers where it can, never by 1", () => {
    expect(step(frac(1, 2), frac(1))).toBe("× 2");
    expect(step(frac(5, 2), frac(1))).toBe("÷ 2.5");
    expect(step(frac(250), frac(100))).toBe("÷ 2.5");
    expect(step(frac(1), frac(3, 4))).toBe("× 0.75");
    expect(step(frac(4), frac(1))).toBe("÷ 4");
    expect(() => step(frac(3), frac(3))).toThrow();
  });

  it("keys are the maths only: the same numbers in another context are the same question", () => {
    const b = { mode: "count" as const, a1: 4, p1: 300, a2: 6, p2: 420 };
    expect(bestBuy.key({ ...b, product: 0 })).toBe(bestBuy.key({ ...b, product: 1 }));
    const s = { mode: "speed" as const, s: 60, q: 8 };
    expect(speedDistanceTime.key({ ...s, who: 3 })).toBe(speedDistanceTime.key({ ...s, who: 6 }));
  });
});
