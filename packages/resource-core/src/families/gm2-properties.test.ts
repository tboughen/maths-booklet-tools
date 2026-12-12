import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import {
  _gm2Testing,
  nameTriangle,
  polygonName,
  quadrilateralFromFacts,
  quadrilateralLengths,
  quadrilateralTrueFalse,
  regularPerimeter,
  triangleLengths,
} from "./gm2-properties";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const F = <V,>(f: QuestionFamily<V>) => f as unknown as QuestionFamily<unknown>;
// [family, fewest distinct questions a level, highest share of one answer a level]: few names by design.
const FAMILIES: [QuestionFamily<unknown>, number[], number[]][] = [
  [F(triangleLengths), [80, 60, 150, 30], [0.12, 0.1, 0.12, 0.05]],
  [F(nameTriangle), [300, 600, 400, 20], [0.5, 0.45, 0.35, 0.42]],
  [F(polygonName), [2000, 2000, 2000], [0.4, 0.4, 0.25]],
  [F(regularPerimeter), [60, 50, 70], [0.1, 0.13, 0.2]],
  [F(quadrilateralFromFacts), [11, 4, 30, 20], [0.25, 0.3, 0.3, 0.25]],
  [F(quadrilateralTrueFalse), [400, 90], [0.3, 0.25]],
  [F(quadrilateralLengths), [250, 600, 250], [0.1, 0.15, 0.12]],
];
const TEMPLATES: (Card | undefined)[] = [
  undefined,
  ...(["full", "frame", "none"] as const).flatMap((help) => (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card)),
];
const texts = (c: Card): string[] =>
  c.items.flatMap((x) => {
    const o = x as { type: string; text?: string; items?: unknown[]; steps?: { text: string }[] };
    if (o.type === "text") return [o.text!];
    if (o.type === "part") return [o.text!];
    if (o.type === "bullets") return o.items as string[];
    if (o.type === "steps") return o.steps!.map((s) => s.text);
    return [];
  });

describe.each(FAMILIES)("%s", (fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share).toBeLessThan(share[l.level - 1]);
    }
  }, 300_000);

  it("cards are valid and fit at printed size in every help and form", () => {
    for (let i = 0; i < 30; i++) {
      const level = 1 + (i % fam.levels.length);
      for (const template of TEMPLATES) {
        const q = makeQuestion(fam, level, `fit${i}`, { template });
        const ok = cardSchema.safeParse(q.card);
        expect(ok.success, JSON.stringify(ok.error?.issues)).toBe(true);
        for (const t of texts(q.card)) {
          expect(t).not.toMatch(/NaN|undefined|null|\d\.\d{3}/);
          expect(t).not.toMatch(/(^|[\s(])-\d/);
        }
        const fit = cardFit(q.card, fam.columns ?? 2);
        expect(fit.issues, `${fam.id} level ${level} fit${i}`).toEqual([]);
      }
    }
  }, 300_000);

  it("a set of 6 repeats nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
  });
});

describe("GM2.08 to GM2.10 answers worked by hand", () => {
  it("triangle lengths", () => {
    const base = { letters: ["A", "B", "C"], turn: 0, given: "base" as const, legShown: 0 as const };
    expect(triangleLengths.answer({ ...base, level: 2, kind: "iso", a: 7, b: 4 })).toBe("18");
    expect(triangleLengths.check({ ...base, level: 2, kind: "iso", a: 7, b: 4 })).toBe("18");
    expect(triangleLengths.answer({ ...base, level: 3, kind: "iso", a: 9, b: 6 })).toBe("9"); // (24 − 6) ÷ 2
    expect(triangleLengths.check({ ...base, level: 3, kind: "iso", a: 9, b: 6 })).toBe("9");
    expect(triangleLengths.answer({ ...base, level: 3, kind: "iso", a: 9, b: 6, given: "leg" })).toBe("6"); // 24 − 9 − 9
    expect(triangleLengths.check({ ...base, level: 3, kind: "iso", a: 9, b: 6, given: "leg" })).toBe("6");
    expect(triangleLengths.answer({ ...base, level: 3, kind: "equi", a: 8, b: 0 })).toBe("8");
    expect(triangleLengths.answer({ ...base, level: 4, kind: "iso", a: 5, b: 8 })).toBe("18 and 21");
    expect(triangleLengths.check({ ...base, level: 4, kind: "iso", a: 5, b: 8 })).toBe("18 and 21");
  });
  it("name a triangle", () => {
    const base = { letters: ["P", "Q", "R"], rightAt: -1, style: "lengths" as const, quad: "square" as const, line: "AC" as const, tri: "ABC", turn: 0, inMm: [false, true, false] };
    expect(nameTriangle.check({ ...base, level: 2, kind: "equi", mm: [50, 50, 50] })).toBe("equilateral triangle");
    expect(nameTriangle.check({ ...base, level: 4, kind: "rightScal", mm: [], quad: "rectangle", tri: "ABC" } as never)).toBe("right-angled scalene triangle");
    expect(nameTriangle.check({ ...base, level: 4, kind: "rightIso", mm: [], quad: "square", tri: "ACD" } as never)).toBe("right-angled isosceles triangle");
    expect(nameTriangle.check({ ...base, level: 4, kind: "iso", mm: [], quad: "rhombus", line: "BD", tri: "ABD" } as never)).toBe("isosceles triangle");
    expect(nameTriangle.check({ ...base, level: 4, kind: "iso", mm: [], quad: "kite", line: "BD", tri: "CBD" } as never)).toBe("isosceles triangle");
    // 10 cm, 80 mm, 6 cm is a right-angled triangle: never drawn as "scalene".
    expect(nameTriangle.problems({ ...base, level: 2, kind: "scal", mm: [100, 80, 60] }, 2)).toContain("The lengths do not make a right angle.");
    expect(nameTriangle.problems({ ...base, level: 1, kind: "scal", mm: [40, 30, 50], inMm: [false, false, false] }, 1)).toContain("The lengths do not make a right angle.");
    expect(nameTriangle.problems({ ...base, level: 1, kind: "scal", mm: [40, 30, 60], inMm: [false, false, false] }, 1)).toEqual([]);
  });
  it("polygons", () => {
    expect(regularPerimeter.answer({ level: 1, n: 6, s: 7, turn: 0 })).toBe("42");
    expect(regularPerimeter.answer({ level: 3, n: 9, s: 6, turn: 0 })).toBe("nonagon");
    expect(regularPerimeter.check({ level: 3, n: 9, s: 6, turn: 0 })).toBe("nonagon");
    expect(regularPerimeter.check({ level: 3, n: 4, s: 6, turn: 0 })).toBe("square");
    const q = makeQuestion(polygonName, 2, "hand");
    expect(["heptagon", "nonagon", "decagon"]).toContain(q.answer);
  });
  it("quadrilateral facts: the table agrees with measured examples wherever it is sure", () => {
    const { FACTS, TF_FACTS, SHAPES, measuredFact } = _gm2Testing;
    for (const f of [...FACTS, ...TF_FACTS]) {
      SHAPES.forEach((s, i) => {
        const t = f.truth[i];
        if (t !== "M") expect(measuredFact(f.id, s), `${f.id} ${s}`).toBe(t === "T");
      });
    }
    expect(quadrilateralFromFacts.answer({ level: 1, answer: ["rhombus"], ids: ["s4", "r0"] })).toBe("rhombus");
    expect(quadrilateralFromFacts.check({ level: 1, answer: ["rhombus"], ids: ["s4", "r0"] })).toBe("rhombus");
    expect(quadrilateralFromFacts.check({ level: 2, answer: ["square"], ids: ["dEq", "dPerp", "dBis"] })).toBe("square");
    expect(quadrilateralFromFacts.problems({ level: 2, answer: ["square"], ids: ["dEq", "dPerp"] }, 2)).not.toEqual([]); // a kite can have equal diagonals
    expect(quadrilateralFromFacts.check({ level: 4, answer: ["square", "rectangle"], ids: ["r4"] })).toBe("square and rectangle");
    expect(quadrilateralTrueFalse.answer({ level: 2, shape: "rhombus", ids: ["dEq", "dPerp", "dBis", "s4"] })).toBe("false, true, true, true");
    // A trapezium has one pair of opposite sides parallel: the sentences say "both pairs".
    expect(_gm2Testing.TF_FACTS.find((f) => f.id === "pOpp")!.text).toBe("Both pairs of opposite sides are parallel.");
    expect(quadrilateralTrueFalse.answer({ level: 1, shape: "trapezium", ids: ["pOpp", "sOppAll", "p1"] })).toBe("false, false, true");
  });
  it("quadrilateral lengths", () => {
    const base = { a: 0, b: 0, given: "", g: 0, asked: "" };
    expect(quadrilateralLengths.answer({ ...base, level: 1, shape: "kite", a: 5, b: 9 })).toBe("28");
    expect(quadrilateralLengths.check({ ...base, level: 1, shape: "kite", a: 5, b: 9 })).toBe("28");
    expect(quadrilateralLengths.answer({ ...base, level: 2, shape: "rectangle", given: "AC", g: 12, asked: "BM" })).toBe("6");
    expect(quadrilateralLengths.check({ ...base, level: 2, shape: "rectangle", given: "AC", g: 12, asked: "BM" })).toBe("6");
    expect(quadrilateralLengths.check({ ...base, level: 2, shape: "kite", given: "BM", g: 7, asked: "BD" })).toBe("14");
    expect(quadrilateralLengths.answer({ ...base, level: 3, shape: "parallelogram", a: 9, b: 6 })).toBe("6");
    expect(quadrilateralLengths.check({ ...base, level: 3, shape: "parallelogram", a: 9, b: 6 })).toBe("6");
  });
  it("level 3 fact sets mix kinds and level 4 asks for two names", () => {
    for (const s of _gm2Testing.FACT_SETS.get(4)!) expect(s.answer).toHaveLength(2);
    for (const s of _gm2Testing.FACT_SETS.get(3)!) expect(new Set(s.ids.map((id) => id.startsWith("d"))).size).toBe(2);
  });
});
