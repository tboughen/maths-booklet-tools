import { describe, expect, it } from "vitest";
import type { Card } from "../schema";
import { cardSchema } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import {
  checkEuler,
  countFaces,
  cubeNet,
  eulerMissing,
  nameFromWords,
  nameNet,
  namePrismPyramid,
  nameSolid,
  oppositeFace,
  prismPyramidCounts,
  vertexEdgeFace,
} from "./gm2-solids";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level, highest share of one answer]: a name or a count has few answers by design.
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [nameSolid as QuestionFamily<unknown>, [200, 200], 0.4],
  [namePrismPyramid as QuestionFamily<unknown>, [500, 500, 500], 0.35],
  [nameFromWords as QuestionFamily<unknown>, [25, 10, 8], 0.3],
  [vertexEdgeFace as QuestionFamily<unknown>, [1500, 1500], 0.02],
  [countFaces as QuestionFamily<unknown>, [500, 500, 500], 0.6],
  [checkEuler as QuestionFamily<unknown>, [500, 500, 500], 0.35],
  [eulerMissing as QuestionFamily<unknown>, [25, 25, 25], 0.2],
  [prismPyramidCounts as QuestionFamily<unknown>, [9, 13, 20], 0.15],
  [nameNet as QuestionFamily<unknown>, [30, 20], 0.5],
  [cubeNet as QuestionFamily<unknown>, [1500, 1500], 0.4],
  [oppositeFace as QuestionFamily<unknown>, [300, 200, 300, 150], 0.15],
];
const OPTIONS: Card[] = (["full", "frame", "none"] as const).flatMap((help) => (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card));

describe.each(FAMILIES)("%s", (fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share).toBeLessThan(share);
    }
  }, 120_000);

  it("cards are valid and fit at printed size in every help and form", () => {
    for (let i = 0; i < 30; i++) {
      const template = OPTIONS[i % OPTIONS.length];
      const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
      const parsed = cardSchema.safeParse(q.card);
      expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
      const texts = q.card.items.filter((x) => x.type === "text").map((x) => (x as { text: string }).text);
      for (const t of texts) expect(t).not.toMatch(/undefined|NaN/);
      const fit = cardFit(q.card, fam.columns ?? 2);
      expect(fit.issues, `${fam.id} level ${q.ref.level} ${JSON.stringify(template)}`).toEqual([]);
    }
  }, 240_000);

  it("a set of 6 repeats nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
  });

  it("refuses an unknown help or form", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], help: "most" } as unknown as Card })).toThrow();
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], form: "row" } as unknown as Card })).toThrow();
  });
});

const sq = (w: number, h: number) => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];

describe("GM2 solids: hand-worked answers", () => {
  it("names (GM2.04 Q1, Q11, Q12, Q15, Q16, Q8)", () => {
    expect(nameSolid.answer({ level: 2, solid: "cylinder", pose: "lying", dims: [10, 30] })).toBe("cylinder");
    expect(nameSolid.check({ level: 1, solid: "cube", pose: "standing", dims: [22, 40] })).toBe("cube");
    expect(nameSolid.check({ level: 1, solid: "cuboid", pose: "standing", dims: [30, 16, 22, 40] })).toBe("cuboid");
    const pent = { type: "prism" as const, section: [{ x: 12, y: 24 }, { x: 0.59, y: 15.71 }, { x: 4.95, y: 2.29 }, { x: 19.05, y: 2.29 }, { x: 23.41, y: 15.71 }], length: 22, axis: "z" as const, angle: 35 };
    expect(namePrismPyramid.answer({ level: 1, solid: pent })).toBe("pentagonal prism");
    expect(namePrismPyramid.check({ level: 1, solid: pent })).toBe("pentagonal prism");
    const tet = { type: "pyramid" as const, base: [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 15, y: 26 }], height: 26, angle: 30 };
    expect(namePrismPyramid.check({ level: 2, solid: tet })).toBe("triangular-based pyramid");
    expect(nameFromWords.answer({ level: 3, kind: "prism", n: 8, shape: "octagon" })).toBe("octagonal prism");
    expect(nameFromWords.answer({ level: 2, kind: "pyramid", n: 4, shape: "rectangle" })).toBe("rectangle-based pyramid");
    expect(nameFromWords.check({ level: 1, solid: "cone", clues: ["flat", "curved", "point"] })).toBe("a cone");
  });
  it("pyramid names from words as GM2.04 words them (review fix)", () => {
    const pyr = (shape: string, n: number, level: 2 | 3 = 2) => ({ level, kind: "pyramid" as const, n, shape });
    for (const [shape, n, name] of [["triangle", 3, "triangular"], ["square", 4, "square"], ["rectangle", 4, "rectangle"], ["pentagon", 5, "pentagonal"], ["hexagon", 6, "hexagonal"], ["octagon", 8, "octagonal"]] as const) {
      expect(nameFromWords.answer(pyr(shape, n))).toBe(`${name}-based pyramid`);
      expect(nameFromWords.check(pyr(shape, n))).toBe(`${name}-based pyramid`);
    }
    expect(nameFromWords.answer(pyr("pentagon", 5, 3))).toBe("pentagonal-based pyramid");
  });
  it("a square-based pyramid has equal-length marks; level 3 help does not say end or base (review fix)", () => {
    const sqPyr = { type: "pyramid" as const, base: sq(32, 32), height: 24, angle: 30 };
    expect(namePrismPyramid.check({ level: 2, solid: sqPyr })).toBe("square-based pyramid");
    expect(namePrismPyramid.check({ level: 2, solid: { ...sqPyr, base: sq(36, 20) } })).toBe("rectangle-based pyramid");
    expect(namePrismPyramid.problems({ level: 2, solid: { ...sqPyr, base: sq(36, 20) } }, 2)).toContain("A 4-sided base is a square (its equal-length marks say so).");
    const spec = (c: Card) => (c.items.find((x) => x.type === "diagram") as unknown as { diagram: { spec: { points?: unknown[]; lines?: { a: string; b: string }[] } } }).diagram.spec;
    const marked = spec(namePrismPyramid.card({ level: 2, solid: sqPyr }, { title: "", items: [] } as unknown as Card));
    expect(marked.lines).toHaveLength(4);
    expect(marked.points).toHaveLength(8);
    const hexPyr = { type: "pyramid" as const, base: [{ x: 22.5, y: 2.01 }, { x: 30, y: 15 }, { x: 22.5, y: 27.99 }, { x: 7.5, y: 27.99 }, { x: 0, y: 15 }, { x: 7.5, y: 2.01 }], height: 26, angle: 30 };
    expect(spec(namePrismPyramid.card({ level: 2, solid: hexPyr }, { title: "", items: [] } as unknown as Card)).lines).toBeUndefined();
    const prefixes = (level: number, solid: typeof hexPyr) =>
      namePrismPyramid.card({ level, solid }, { title: "", items: [], help: "full" } as unknown as Card).items.map((x) => (x as { prefix?: string }).prefix).filter(Boolean);
    expect(prefixes(2, hexPyr)).toEqual(["Shape of the base:", "Prism or pyramid?", "Name:"]);
    expect(prefixes(3, hexPyr)).toEqual(["Shape of the end or base:", "Prism or pyramid?", "Name:"]);
    for (let i = 0; i < 200; i++) {
      const q = makeQuestion(namePrismPyramid, 3, `l3-${i}`, { template: { title: "", items: [], help: "full" } as unknown as Card });
      expect(JSON.stringify(q.card)).not.toMatch(/Shape of the (end|base):/);
    }
  });
  it("vertex, edge, face (GM2.05 Q1: cube JKLMNOPQ)", () => {
    const cube = { type: "prism" as const, section: sq(20, 20), length: 20, axis: "z" as const, angle: 40 };
    const v = {
      level: 1,
      solid: "cube" as const,
      shape: cube,
      letters: "JKLMNOPQ".split(""),
      asked: [{ kind: "edge" as const, ids: ["p1", "p2"] }, { kind: "vertex" as const, ids: ["p3"] }, { kind: "face" as const, ids: ["p1", "p2", "p3", "p4"] }],
    };
    expect(vertexEdgeFace.answer(v)).toBe("JK: an edge; L: a vertex; JKLM: a face");
    expect(vertexEdgeFace.check(v)).toBe(vertexEdgeFace.answer(v));
  });
  it("counts (GM2.05 Q10 to Q13) and Euler's formula (GM2.06)", () => {
    const hexPyr = { type: "pyramid" as const, base: [{ x: 22.5, y: 2.01 }, { x: 30, y: 15 }, { x: 22.5, y: 27.99 }, { x: 7.5, y: 27.99 }, { x: 0, y: 15 }, { x: 7.5, y: 2.01 }], height: 26, angle: 30 };
    expect(countFaces.answer({ level: 3, shape: hexPyr })).toBe("Faces: 7, Edges: 12, Vertices: 7");
    expect(countFaces.check({ level: 3, shape: hexPyr })).toBe("Faces: 7, Edges: 12, Vertices: 7");
    const tPrism = { type: "prism" as const, section: [{ x: 10, y: 0 }, { x: 22, y: 0 }, { x: 22, y: 20 }, { x: 32, y: 20 }, { x: 32, y: 30 }, { x: 0, y: 30 }, { x: 0, y: 20 }, { x: 10, y: 20 }], length: 40, axis: "z" as const, angle: 37 };
    expect(checkEuler.check({ level: 3, end: "T", shape: tPrism })).toBe("F = 10, V = 16, F + V − 2 = 24, E = 24");
    expect(eulerMissing.answer({ level: 1, solid: { kind: "pyramid", n: 4 }, F: 5, V: 5, E: 8 })).toBe("8");
    expect(eulerMissing.answer({ level: 2, solid: { kind: "pyramid", n: 9 }, F: 10, V: 10, E: 18 })).toBe("10");
    expect(eulerMissing.answer({ level: 3, solid: { kind: "prism", n: 7 }, F: 9, V: 14, E: 21 })).toBe("9");
    expect(prismPyramidCounts.answer({ level: 1, kind: "prism", n: 10 })).toBe("F = 12, V = 20, E = 30");
    expect(prismPyramidCounts.answer({ level: 2, kind: "pyramid", n: 8 })).toBe("F = 9, V = 9, E = 16");
    expect(prismPyramidCounts.answer({ level: 3, kind: "pyramid", n: 6 })).toBe("6 sides, F = 7, V = 7");
  });
  it("nets (GM2.07 Q1 to Q4, Q5, Q9 to Q15)", () => {
    expect(nameNet.check({ level: 1, solid: "cuboid", preset: { type: "cuboid", length: 3, width: 2, height: 1 } })).toBe("cuboid");
    expect(nameNet.check({ level: 2, solid: "tetrahedron", preset: { type: "tetrahedron", side: 4 } })).toBe("tetrahedron");
    expect(nameNet.check({ level: 1, solid: "triangular prism", preset: { type: "triangular-prism", a: 3, b: 2, length: 3 } })).toBe("triangular prism");
    expect(nameNet.check({ level: 2, solid: "cylinder", preset: { type: "cylinder", radius: 1, height: 3 } })).toBe("cylinder");
    // Q5: A and B are cube nets, C (five in a row) is not.
    const A: [number, number][] = [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]];
    const C: [number, number][] = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [2, 1]];
    const B: [number, number][] = [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1], [4, 1]];
    expect(cubeNet.answer({ level: 2, options: [A, B, C], odd: 2 })).toBe("C");
    expect(cubeNet.check({ level: 2, options: [A, B, C], odd: 2 })).toBe("C");
    // Q9: dot on the third square, answer D; Q14 staircase: dot first, answer C; Q15 pairs.
    const q9 = { level: 1, cells: [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [3, 2]] as [number, number][], dot: 2, letters: "ABCDEF" };
    expect(oppositeFace.answer(q9)).toBe("D");
    expect(oppositeFace.check(q9)).toBe("D");
    const q14 = { level: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]] as [number, number][], dot: 0, letters: "ABCDEF" };
    expect(oppositeFace.answer(q14)).toBe("C");
    expect(oppositeFace.check(q14)).toBe("C");
    const q15 = { level: 4, cells: [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]] as [number, number][], dot: -1, letters: "ABCDEF" };
    expect(oppositeFace.answer(q15)).toBe("A and F, B and D, C and E");
    expect(oppositeFace.check(q15)).toBe("A and F, B and D, C and E");
  });
});
