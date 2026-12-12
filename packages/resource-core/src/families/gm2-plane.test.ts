import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import {
  drawParallel,
  markQuadrilateral,
  markTriangle,
  measureKite,
  measureTriangle,
  nameQuadrilateral,
  nameTriangle,
  parallelPerpendicularLines,
  parallelPerpendicularSides,
  quadrilateralNotation,
  quadrilateralWords,
  triangleNotation,
  GM2_PLANE,
} from "./gm2-plane";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const F = (f: unknown) => f as QuestionFamily<unknown>;
// [family, fewest distinct questions a level, highest share of one answer a level]. Naming families have few names
// by design (2 to 6 a level), so their answers cluster; the pictures, letters and lengths still vary widely.
const FAMILIES: [QuestionFamily<unknown>, number[], number[]][] = [
  [F(nameTriangle), [400, 150, 400], [0.8, 0.75, 0.45]],
  [F(markTriangle), [1000, 1000], [0.7, 0.7]],
  [F(triangleNotation), [1000, 1000, 1000], [0.1, 0.1, 0.1]],
  [F(measureTriangle), [60, 200], [0.05, 0.05]],
  [F(nameQuadrilateral), [100, 300, 200, 1000], [0.6, 0.6, 0.6, 0.3]],
  [F(markQuadrilateral), [1000, 1000, 1000], [0.75, 0.75, 0.75]],
  [F(quadrilateralNotation), [1000, 1000, 1000], [0.1, 0.1, 0.1]],
  [F(quadrilateralWords), [20, 100], [0.3, 0.3]],
  [F(measureKite), [200, 400], [0.08, 0.08]],
  [F(parallelPerpendicularLines), [1000, 1000, 1000], [0.25, 0.25, 0.25]],
  [F(parallelPerpendicularSides), [200, 200, 200], [0.05, 0.05, 0.05]],
  [F(drawParallel), [200, 400, 400], [0.3, 0.25, 0.25]],
];

const HELPS = ["full", "frame", "none"] as const;
const FORMS = ["card", "part"] as const;
const template = (help: string, form: string) => ({ title: "", items: [], help, form }) as unknown as Card;

describe("GM2_PLANE", () => {
  it("holds every family once, ids gm2.01 to gm2.03", () => {
    expect(GM2_PLANE).toHaveLength(FAMILIES.length);
    expect(new Set(GM2_PLANE.map((f) => f.id)).size).toBe(GM2_PLANE.length);
    for (const f of GM2_PLANE) expect(f.id).toMatch(/^gm2\.0[123]-[a-z-]+$/);
  });
});

describe.each(FAMILIES)("%s", (fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed.slice(0, 3)).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(Math.ceil(distinct[l.level - 1] * Math.min(1, SAMPLES / 3000)));
      expect(r.topAnswer.share).toBeLessThan(share[l.level - 1]);
    }
  }, 300_000);

  it("30 cards are valid and fit at printed size in every help and form", () => {
    for (let i = 0; i < 30; i++) {
      const level = 1 + (i % fam.levels.length);
      const h = HELPS[i % 3], f = FORMS[Math.floor(i / 3) % 2];
      const q = makeQuestion(fam, level, `fit${i}`, { template: template(h, f) });
      expect(cardSchema.safeParse(q.card).success).toBe(true);
      expect(cardFit(q.card, fam.columns ?? 2).issues).toEqual([]);
    }
  }, 300_000);

  it("help and form never change the values or the answer", () => {
    for (let i = 0; i < 6; i++) {
      const level = 1 + (i % fam.levels.length);
      const base = makeQuestion(fam, level, `same${i}`);
      for (const h of HELPS) for (const f of FORMS) {
        const q = makeQuestion(fam, level, `same${i}`, { template: template(h, f) });
        expect(q.answer).toBe(base.answer);
        expect(fam.key(q.values)).toBe(fam.key(base.values));
      }
    }
  });

  it("refuses an unknown help or form", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: template("lots", "card") })).toThrow(/help/);
    expect(() => makeQuestion(fam, 1, "x", { template: template("full", "sheet") })).toThrow(/form/);
  });

  it("a set of 6 repeats nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
  });
});

/** A text item's words with non-breaking spaces as plain spaces. */
const plain = (i: unknown) => (i as { text: string }).text.replace(/\u00a0/g, " ");

/** Every answer line's hidden answer in a card, in order. */
const hidden = (c: Card): string[] => {
  const out: string[] = [];
  const walk = (items: unknown[]) => {
    for (const i of items as { type: string; answer?: string; items?: unknown[]; blanks?: { answer: string }[] }[]) {
      if (i.type === "answerLine") out.push(i.blanks ? i.blanks.map((b) => b.answer).join(" ") : i.answer!);
      if (i.items) walk(i.items);
    }
  };
  walk(c.items as unknown[]);
  return out;
};

describe("GM2 plane answers, worked by hand", () => {
  it("name a triangle: a 3, 4, 5 cm triangle with a square is right-angled scalene", () => {
    const v = { level: 3, kind: "rs" as const, show: "lengths" as const, sides: [3, 5, 4], scale: 1, rot: 0, flip: false };
    expect(nameTriangle.problems(v, 3)).toEqual([]);
    expect(nameTriangle.answer(v)).toBe("right-angled scalene triangle");
    expect(nameTriangle.check(v)).toBe("right-angled scalene triangle");
    // Sides 4, 5, 5 cm: two the same, no square.
    const iso = { level: 2, kind: "isosceles" as const, show: "lengths" as const, sides: [4, 5, 5], scale: 1, rot: 30, flip: false };
    expect(nameTriangle.check(iso)).toBe("isosceles triangle");
    // Sides 2, 3, 4 cm: three different lengths, no square, true size.
    const sc = { level: 2, kind: "scalene" as const, show: "lengths" as const, sides: [2, 3, 4], scale: 1, rot: 0, flip: false };
    expect(nameTriangle.problems(sc, 2)).toEqual([]);
    expect(nameTriangle.answer(sc)).toBe("scalene triangle");
    expect(nameTriangle.check(sc)).toBe("scalene triangle");
    // 6, 7, 8 cm is scaled down and marked not accurate.
    const big = { ...sc, sides: [8, 6, 7], scale: 0.688 };
    expect(nameTriangle.problems(big, 2)).toEqual([]);
    expect(JSON.stringify(nameTriangle.card(big))).toContain('"notAccurate":true');
  });

  it("name a triangle: level 2 is about a third scalene; level 3 has plain scalene beside right-angled scalene", () => {
    const count = (level: number) => {
      const n: Record<string, number> = {};
      for (let i = 0; i < 600; i++) {
        const a = makeQuestion(nameTriangle, level, `mix${i}`).answer;
        n[a] = (n[a] ?? 0) + 1;
      }
      return n;
    };
    const l2 = count(2);
    expect(l2["scalene triangle"]).toBeGreaterThan(150);
    expect(l2["scalene triangle"]).toBeLessThan(250);
    const l3 = count(3);
    expect(l3["scalene triangle"]).toBeGreaterThan(20);
    expect(l3["right-angled scalene triangle"]).toBeGreaterThan(100);
  });

  it("mark a triangle: DE = EF is isosceles; JK = JL with angle KJL = 90° is right-angled isosceles", () => {
    const base = { letters: "DEF", apex: 1, e: 4, b: 3, right: false, rot: 0, flip: false, style: "round" as const };
    const v = { ...base, level: 1, kind: "iso" as const };
    expect(plain(markTriangle.card(v).items[0])).toBe("Triangle *DEF* has *DE* = *EF*.");
    expect(markTriangle.check(v)).toBe("isosceles triangle");
    const w = { ...base, letters: "JKL", apex: 0, e: 3, b: 3, right: true, level: 2, kind: "riso" as const, style: "apex" as const };
    expect(plain(markTriangle.card(w).items[0])).toBe("Triangle *JKL* has *JK* = *JL* and angle *KJL* = 90°.");
    expect(markTriangle.check(w)).toBe("right-angled isosceles triangle");
  });

  it("triangle notation: the angle at N in LMN is LNM; side PR = side QR", () => {
    const n = { level: 3, letters: "LMN", apex: 2, e: 4, b: 3, right: false, rot: 0, flip: false, given: 0 };
    expect(triangleNotation.answer(n)).toBe("*LNM*");
    expect(triangleNotation.check(n)).toBe("*LNM*");
    // Equal sides through R: RP (side 2, named PR) and QR (side 1). Given PR, the answer is QR.
    const s = { level: 1, letters: "PQR", apex: 2, e: 4, b: 3, right: false, rot: 0, flip: false, given: 0 };
    const c = triangleNotation.card(s);
    expect(hidden(c)).toEqual(["*QR*"]);
    expect(JSON.stringify(c)).toContain("Side *PR* = side");
    expect(triangleNotation.check(s)).toBe("*QR*");
  });

  it("measure a triangle: 3, 5, 5 cm is isosceles", () => {
    const v = { level: 1, letters: "KLM", sides: [3, 5, 5], rot: 0, flip: false };
    expect(measureTriangle.answer(v)).toBe("*KL* = 3 cm, *LM* = 5 cm, *MK* = 5 cm, isosceles triangle");
    expect(measureTriangle.check(v)).toBe(measureTriangle.answer(v));
  });

  it("name a quadrilateral: every kind reads back from its marks", () => {
    const shapes = [
      { kind: "square" as const, a: 3, b: 0, c: 0, d: 0 },
      { kind: "rectangle" as const, a: 4, b: 2.5, c: 0, d: 0 },
      { kind: "parallelogram" as const, a: 4, b: 2.5, c: 60, d: 0 },
      { kind: "rhombus" as const, a: 3, b: 0, c: 60, d: 0 },
      { kind: "trapezium" as const, a: 5, b: 2, c: 2.5, d: 1 },
      { kind: "kite" as const, a: 2, b: 3, c: 1.5, d: 0 },
    ];
    for (const s of shapes) {
      const v = { ...s, level: 4, rot: 15, flip: false };
      expect(nameQuadrilateral.problems(v, 4)).toEqual([]);
      expect(nameQuadrilateral.check(v)).toBe(s.kind);
    }
  });

  it("mark a quadrilateral: the lesson's words, read back", () => {
    const kite = { kind: "kite" as const, a: 1.5, b: 3, c: 1.5, d: 0, letters: "KLMN", start: 0, rot: 0, flip: false, level: 2 };
    expect(plain(markQuadrilateral.card(kite).items[0])).toBe("*KL* = *KN* and *LM* = *NM*.");
    expect(markQuadrilateral.check(kite)).toBe("kite");
    const trap = { kind: "trapezium" as const, a: 5, b: 2.5, c: 2.5, d: 1, letters: "PQRS", start: 0, rot: 0, flip: false, level: 2 };
    expect(plain(markQuadrilateral.card(trap).items[0])).toBe("*PQ* is parallel to *SR*, but *QR* and *PS* are not.");
    expect(markQuadrilateral.check(trap)).toBe("trapezium");
  });

  it("quadrilateral notation: a parallelogram ABCD gives AB parallel to DC and BC = AD", () => {
    const v = { kind: "parallelogram" as const, a: 4, b: 2.5, c: 60, d: 0, letters: "ABCD", start: 0, rot: 0, flip: false, level: 3, given: 0, back: false };
    expect(quadrilateralNotation.answer(v)).toBe("*DC* and *AD*");
    expect(quadrilateralNotation.check(v)).toBe(quadrilateralNotation.answer(v));
  });

  it("quadrilateral words: 4 equal sides, 4 right angles is a square", () => {
    const v = { kind: "square" as const, a: 3, b: 0, c: 0, d: 0, letters: "ABCD", start: 0, rot: 0, flip: false, level: 1, phrase: 0 };
    expect(plain(quadrilateralWords.card(v).items[1])).toBe("4 equal sides, 4 right angles.");
    expect(quadrilateralWords.check(v)).toBe("square");
  });

  it("measure a kite: 2.5, 2.5, 4, 4 cm (GM2.02 Q6's kite, lettered from its right corner)", () => {
    const v = { level: 2, kind: "kite" as const, letters: "PQRS", start: 3, a: 2.5, b: 4, c: 2, rot: 0, flip: false };
    expect(measureKite.answer(v)).toBe("*PQ* = 2.5 cm, *QR* = 2.5 cm, *RS* = 4 cm, *SP* = 4 cm, kite");
    expect(measureKite.check(v)).toBe(measureKite.answer(v));
  });

  it("measure a quadrilateral: a 3 cm rhombus with a 60° corner; a 5 cm by 2 cm parallelogram with a 70° corner", () => {
    const rh = { level: 1, kind: "rhombus" as const, letters: "ABCD", start: 0, a: 3, b: 3, c: 60, rot: 30, flip: false };
    expect(measureKite.problems(rh, 1)).toEqual([]);
    expect(measureKite.answer(rh)).toBe("*AB* = 3 cm, *BC* = 3 cm, *CD* = 3 cm, *DA* = 3 cm, rhombus");
    expect(measureKite.check(rh)).toBe(measureKite.answer(rh));
    expect(hidden(measureKite.card(rh))).toEqual(["3", "3", "3", "3", "rhombus"]);
    // Lettered from the second corner: EF is the 2 cm side, FG the 5 cm side.
    const pa = { level: 1, kind: "parallelogram" as const, letters: "EFGH", start: 1, a: 5, b: 2, c: 70, rot: 0, flip: true };
    expect(measureKite.problems(pa, 1)).toEqual([]);
    expect(measureKite.answer(pa)).toBe("*EF* = 2 cm, *FG* = 5 cm, *GH* = 2 cm, *HE* = 5 cm, parallelogram");
    expect(measureKite.check(pa)).toBe(measureKite.answer(pa));
    // Corners near 90° are refused: an 85° rhombus would look like a square.
    expect(measureKite.problems({ ...rh, c: 85 }, 1)).toContain("No thin corners and no corner near 90°.");
  });

  it("measure a quadrilateral: every level draws kites, rhombuses and parallelograms, about a third each", () => {
    for (const level of [1, 2]) {
      const n: Record<string, number> = {};
      for (let i = 0; i < 300; i++) {
        const k = makeQuestion(measureKite, level, `mix${i}`).values.kind;
        n[k] = (n[k] ?? 0) + 1;
      }
      for (const k of ["kite", "rhombus", "parallelogram"]) expect(n[k]).toBeGreaterThan(70);
    }
    // Level 1 uses whole centimetres from 2 up to 6.
    const seen = new Set<number>();
    for (let i = 0; i < 600; i++) {
      const v = makeQuestion(measureKite, 1, `len${i}`).values;
      for (const x of [v.a, v.b]) seen.add(x);
    }
    expect([...seen].sort()).toEqual([2, 3, 4, 5, 6]);
  });

  it("lines: GM2.03 Q3 (a 3 right 1 up; c parallel; b 1 right 3 down; d 1 right 2 down)", () => {
    const L = (name: string, p: [number, number], q: [number, number], l: [number, number]) => ({ name, p: { x: p[0], y: p[1] }, q: { x: q[0], y: q[1] }, label: { x: l[0], y: l[1] } });
    const v = { level: 3, h: 5, par: "c", perp: "b", lines: [L("a", [1, 3], [4, 4], [0.6, 2.9]), L("b", [4, 4], [5, 1], [4.3, 0.6]), L("c", [1, 0], [4, 1], [4.4, 1.2]), L("d", [6, 3], [7, 1], [7.3, 0.6])] };
    expect(parallelPerpendicularLines.answer(v)).toBe("parallel *c*, perpendicular *b*");
    expect(parallelPerpendicularLines.check(v)).toBe(parallelPerpendicularLines.answer(v));
  });

  it("sides: GM2.03 Q10 (EFGH: parallel to EF is HG, perpendicular FG) and Q13 (tilted ABCD: DC, BC)", () => {
    const P = (xs: [number, number][]) => xs.map(([x, y]) => ({ x, y }));
    const q10 = { level: 1, letters: "EFGH", verts: P([[1, 1], [6, 1], [6, 4], [3, 4]]), ask: 0, h: 6 };
    expect(parallelPerpendicularSides.problems(q10, 1)).toEqual([]);
    expect(parallelPerpendicularSides.answer(q10)).toBe("parallel *HG*, perpendicular *FG*");
    expect(parallelPerpendicularSides.check(q10)).toBe(parallelPerpendicularSides.answer(q10));
    const q13 = { level: 3, letters: "ABCD", verts: P([[1, 1], [5, 3], [4, 5], [2, 4]]), ask: 0, h: 6 };
    expect(parallelPerpendicularSides.answer(q13)).toBe("parallel *DC*, perpendicular *BC*");
    expect(parallelPerpendicularSides.check(q13)).toBe(parallelPerpendicularSides.answer(q13));
  });

  it("draw parallel: GM2.03 Q14 (AB 4 right 1 up), the count prompt's blanks and the answer line", () => {
    const v = { level: 2, A: { x: 1, y: 1 }, B: { x: 5, y: 2 }, P: { x: 2, y: 3 }, h: 5 };
    expect(drawParallel.answer(v)).toBe("from *P*: 4 right, 1 up");
    expect(drawParallel.check(v)).toBe(drawParallel.answer(v));
    expect(hidden(drawParallel.card(v))).toEqual(["4 1"]);
    expect(JSON.stringify(drawParallel.card(v))).toContain('"x":6,"y":4');
  });
});
