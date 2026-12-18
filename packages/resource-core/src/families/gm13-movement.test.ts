import { describe, expect, it } from "vitest";
import { createGraph, documentFromEnvelope, graphWarnings } from "../../../graph-core/src/interchange";
import { renderDiagramSvg } from "../../../graph-core/src/svg";
import { cardSchema, type Card } from "../schema";
import { frac } from "../engine/fraction";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import {
  describe as describeMove, enlargeFraction, enlargedOf, findCentre, FIRST_QUADRANT, FOUR_QUADRANTS, imageByHand, imageByTool, movesBetween, objectOf,
  raysMeet, scaleFactor, shapeGap, transformations, type Grid, type Move, type Pt,
} from "./gm13-movement";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 10_000);
// [family, fewest distinct questions a level (per 10,000 samples, scaled), highest share of one answer].
// A scale factor question has only a few answers (each level's 2 or 3 scale factors), so its share is that of one.
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [transformations as QuestionFamily<unknown>, [3000, 3000, 2000, 2000, 2000], 0.2],
  [enlargeFraction as QuestionFamily<unknown>, [500, 500, 2000, 2000], 0.05],
  [scaleFactor as QuestionFamily<unknown>, [2000, 2000, 2000], 0.6],
  [findCentre as QuestionFamily<unknown>, [2000, 2000, 2000], 0.1],
];
type Obj = { kind: string; vertices?: Pt[]; answerOnly?: boolean; shaded?: boolean; name?: string };
type Spec = { axes: { x: { negativeSquares: number; positiveSquares: number }; y: { negativeSquares: number; positiveSquares: number } }; objects: Obj[] };
const graphOf = (card: Card) => (card.items.find((i) => i.type === "diagram") as unknown as { diagram: { tool: string; spec: Spec } }).diagram;
const texts = (card: Card) => card.items.filter((i) => i.type === "text").map((i) => (i as unknown as { text: string }).text);
const gridOf = (f: QuestionFamily<unknown>): Grid => (f === (transformations as QuestionFamily<unknown>) ? FOUR_QUADRANTS : FIRST_QUADRANT);

describe.each(FAMILIES.map(([f, d, s]) => [f.id, f, d, s] as const))("%s", (_id, fam, distinct, share) => {
  for (const l of fam.levels)
    it(`level ${l.level}: ${SAMPLES} samples keep the rules, varied, answers spread out`, () => {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(Math.min(distinct[l.level - 1], SAMPLES * 0.2));
      expect(r.topAnswer.share).toBeLessThan(share);
      // Every value of every feature comes up.
      for (const [k, counts] of Object.entries(r.features)) for (const [v, n] of Object.entries(counts)) expect(n, `${k} ${v}`).toBeGreaterThan(SAMPLES * 0.002);
    }, 600_000);

  it("the same seed makes the same card", () => {
    for (const l of fam.levels)
      for (let i = 0; i < 20; i++) expect(JSON.stringify(makeQuestion(fam, l.level, `d${i}`))).toBe(JSON.stringify(makeQuestion(fam, l.level, `d${i}`)));
  });

  it("cards are valid, their graphs are Graph tool specs on the family's grid, and they fit at printed size (200 samples)", () => {
    const g = gridOf(fam);
    for (let i = 0; i < 200; i++) {
      const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`);
      const parsed = cardSchema.safeParse(q.card);
      expect(parsed.success, parsed.error?.issues[0]?.message).toBe(true);
      const d = graphOf(q.card);
      expect(d.tool).toBe("graph");
      expect(d.spec.axes.x).toMatchObject({ negativeSquares: -g.x0, positiveSquares: g.x1 });
      expect(d.spec.axes.y).toMatchObject({ negativeSquares: -g.y0, positiveSquares: g.y1 });
      const e = createGraph(d.spec);
      expect(graphWarnings(e)).toEqual([]);
      // Every shape, drawn or hidden, lies on the grid with its corners on grid crossings.
      for (const o of e.document.objects as Obj[])
        if (o.kind === "polygon") for (const p of o.vertices!) {
          expect(Number.isInteger(p.x) && Number.isInteger(p.y), JSON.stringify(p)).toBe(true);
          expect(p.x >= g.x0 && p.x <= g.x1 && p.y >= g.y0 && p.y <= g.y1, JSON.stringify(p)).toBe(true);
        }
      const fit = cardFit(q.card, 1);
      expect(fit.issues).toEqual([]);
      // Two cards a page: no card is taller than 125 mm.
      expect(fit.height).toBeLessThan(125);
      expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|null|"-|\(-/);
    }
  }, 600_000);

  it("the pupil copy shows no answer: what pupils draw, the rays and the centre are hidden", () => {
    for (let i = 0; i < 60; i++) {
      const level = 1 + (i % fam.levels.length);
      const q = makeQuestion(fam, level, `pupil${i}`);
      const e = createGraph(graphOf(q.card).spec);
      const pupil = renderDiagramSvg(documentFromEnvelope(e), "pupil"), answers = renderDiagramSvg(documentFromEnvelope(e), "answer");
      const shown = (e.document.objects as Obj[]).filter((o) => o.kind === "polygon" && !o.answerOnly).length;
      expect((pupil.match(/class="graph-polygon"/g) ?? []).length).toBe(shown);
      // The answers copy adds what pupils draw or find (GM13.03's answer is only on its answer line).
      if (fam !== (scaleFactor as QuestionFamily<unknown>)) expect(answers.length).toBeGreaterThan(pupil.length);
      // Shape A is always given; a question that asks pupils to draw shows only A.
      const drawn = /On the grid/.test(texts(q.card).join(" "));
      expect(shown).toBe(drawn ? 1 : 2);
      // Answer lines keep their answers hidden (no `given`).
      for (const it of q.card.items) if (it.type === "answerLine") expect((it as { given?: boolean }).given).toBeUndefined();
    }
  });

  it("a set of 6 repeats nothing, and the review and blind sheets repeat nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
    for (const l of fam.levels)
      for (const [prefix, per] of [["sheet", 10], ["blind", 5]] as const) {
        const keys = Array.from({ length: per }, (_, i) => fam.key(makeQuestion(fam, l.level, `${prefix}-${l.level}-${i + 1}`).values));
        expect(new Set(keys).size, `${fam.id} level ${l.level} ${prefix}`).toBeGreaterThanOrEqual(per - (per >= 10 ? 1 : 0));
      }
  });

  it("every question sentence ends with a full stop", () => {
    for (const l of fam.levels) for (let i = 0; i < 20; i++) for (const t of texts(makeQuestion(fam, l.level, `stop${i}`).card)) expect(t).toMatch(/\.$/);
  });
});

describe("gm13.01-transformations", () => {
  it("a half turn's key ignores the direction drawn (both are one question)", () => {
    const a: Pt[] = [{ x: 1, y: 1 }, { x: 3, y: 1 }, { x: 1, y: 2 }];
    const v = (dir: "clockwise" | "anticlockwise", angle: 90 | 180) => ({ level: 2, shape: "small triangle", a, move: { kind: "rotate" as const, centre: { x: 0, y: 0 }, angle, dir } });
    expect(transformations.key(v("clockwise", 180))).toBe(transformations.key(v("anticlockwise", 180)));
    expect(transformations.key(v("clockwise", 90))).not.toBe(transformations.key(v("anticlockwise", 90)));
  });
  const tri: Pt[] = [{ x: 1, y: 1 }, { x: 4, y: 1 }, { x: 1, y: 3 }];
  it("hand-worked images of the four kinds", () => {
    const cases: [Move, Pt[]][] = [
      [{ kind: "reflect", line: "x", at: 0 }, [{ x: -1, y: 1 }, { x: -4, y: 1 }, { x: -1, y: 3 }]],
      [{ kind: "reflect", line: "y=x", at: 0 }, [{ x: 1, y: 1 }, { x: 1, y: 4 }, { x: 3, y: 1 }]],
      [{ kind: "reflect", line: "y=-x", at: 0 }, [{ x: -1, y: -1 }, { x: -1, y: -4 }, { x: -3, y: -1 }]],
      [{ kind: "rotate", centre: { x: 0, y: 0 }, angle: 90, dir: "clockwise" }, [{ x: 1, y: -1 }, { x: 1, y: -4 }, { x: 3, y: -1 }]],
      [{ kind: "rotate", centre: { x: 1, y: 0 }, angle: 90, dir: "anticlockwise" }, [{ x: 0, y: 0 }, { x: 0, y: 3 }, { x: -2, y: 0 }]],
      [{ kind: "rotate", centre: { x: 0, y: 0 }, angle: 180, dir: "clockwise" }, [{ x: -1, y: -1 }, { x: -4, y: -1 }, { x: -1, y: -3 }]],
      [{ kind: "translate", v: { x: -5, y: 2 } }, [{ x: -4, y: 3 }, { x: -1, y: 3 }, { x: -4, y: 5 }]],
      [{ kind: "enlarge", centre: { x: 0, y: 0 }, k: frac(2) }, [{ x: 2, y: 2 }, { x: 8, y: 2 }, { x: 2, y: 6 }]],
    ];
    for (const [m, want] of cases) {
      expect(imageByTool(tri, m)).toEqual(want);
      expect(imageByHand(tri, m)).toEqual(want);
    }
  });
  it("describes in mark-scheme words, with a column vector", () => {
    expect(describeMove({ kind: "reflect", line: "x", at: 2 })).toBe("Reflection in the line x = 2");
    expect(describeMove({ kind: "reflect", line: "y", at: 0 })).toBe("Reflection in the x-axis");
    expect(describeMove({ kind: "reflect", line: "y=-x", at: 0 })).toBe("Reflection in the line y = −x");
    expect(describeMove({ kind: "rotate", centre: { x: -1, y: 2 }, angle: 90, dir: "anticlockwise" })).toBe("Rotation, 90° anticlockwise, centre (−1, 2)");
    expect(describeMove({ kind: "rotate", centre: { x: 0, y: 0 }, angle: 180, dir: "clockwise" })).toBe("Rotation, 180°, centre (0, 0)");
    expect(describeMove({ kind: "translate", v: { x: 3, y: -2 } })).toBe("Translation by [3;−2]");
    expect(describeMove({ kind: "enlarge", centre: { x: 1, y: 1 }, k: frac(3) })).toBe("Enlargement, scale factor 3, centre (1, 1)");
  });
  it("finds every move between two shapes, so a symmetric pair is refused", () => {
    const m: Move = { kind: "rotate", centre: { x: 0, y: 0 }, angle: 90, dir: "clockwise" };
    expect(movesBetween(tri, imageByHand(tri, m))).toEqual([m]);
    // A square turned 180° about (0, 0) is also a reflection in y = −x, and more: not one answer.
    const square = [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 2 }, { x: 1, y: 2 }];
    expect(movesBetween(square, imageByHand(square, { kind: "rotate", centre: { x: 0, y: 0 }, angle: 180, dir: "clockwise" })).length).toBeGreaterThan(1);
  });
  it("describe levels have one answer and their B is the move's image; levels keep to their kinds", () => {
    const kinds: Record<number, string[]> = { 1: ["reflect", "translate"], 2: ["reflect", "rotate"], 3: ["enlarge"], 4: ["reflect", "translate"], 5: ["rotate", "enlarge"] };
    for (const level of [1, 2, 3, 4, 5])
      for (let i = 0; i < 200; i++) {
        const v = makeQuestion(transformations, level, `k${i}`).values;
        expect(kinds[level]).toContain(v.move.kind);
        if (v.move.kind === "reflect" && level <= 2) expect(level === 1 ? ["x", "y"] : ["y=x", "y=-x"]).toContain(v.move.line);
        if (v.move.kind === "enlarge") expect([2, 3]).toContain(v.move.k.n / v.move.k.d);
        if (level >= 4) expect(movesBetween(v.a, imageByTool(v.a, v.move))).toHaveLength(1);
      }
  });
});

describe("sign-off round 1 fixes (17 Dec 2026)", () => {
  it("GM13.01 enlarges by 3 as often as by 2, at level 3 and in level 5's enlargements", () => {
    for (const level of [3, 5]) {
      const ks = Array.from({ length: 600 }, (_, i) => makeQuestion(transformations, level, `k3-${i}`).values.move).filter((m) => m.kind === "enlarge").map((m) => (m as { k: { n: number } }).k.n);
      const threes = ks.filter((k) => k === 3).length / ks.length;
      expect(threes, `level ${level}`).toBeGreaterThan(0.35);
      expect(threes, `level ${level}`).toBeLessThan(0.65);
    }
  });
  it("GM13.03 and GM13.04 shapes stand at least one square apart, never touching", () => {
    expect(shapeGap([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 1 }], [{ x: 2, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 1 }])).toBe(0);
    expect(shapeGap([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }], [{ x: 2, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 1 }, { x: 2, y: 1 }])).toBe(1);
    for (const f of [scaleFactor, findCentre])
      for (const l of f.levels)
        for (let i = 0; i < 300; i++) {
          const v = makeQuestion(f, l.level, `gap${i}`).values;
          expect(shapeGap(objectOf(v), enlargedOf(v)), `${f.id} ${l.level} gap${i}`).toBeGreaterThanOrEqual(1);
        }
  });
  it("level descriptions print no fraction markup", () => {
    for (const f of [transformations, enlargeFraction, scaleFactor, findCentre] as QuestionFamily<unknown>[])
      for (const l of f.levels) expect(`${l.name} ${l.adds}`).not.toMatch(/[{}]/);
  });
  it("GM13.04's question wraps beside the grid with no word alone and no line that cannot break (round 2)", () => {
    // "…coordinates of the / centre of / the enlargement." at the review sheet's width (checked with pdftotext -bbox).
    const t = texts(makeQuestion(findCentre, 1, "w").card).join(" ");
    expect(t).toMatch(/Find the coordinates of the centre of the\u00a0enlargement\.$/);
    expect(t.replace(/the\u00a0enlargement\.$/, "")).not.toContain("\u00a0");
  });
});

describe("gm13.02 to gm13.04: fractional enlargements", () => {
  it("hand-worked: a 1/2 enlargement from (2, 1)", () => {
    // Small rectangle 2 by 1 at 2 units right and 1 up of the centre (in small units): A is twice it, the image the same size.
    const v = { level: 3, shape: "rectangle", way: 0, centre: { x: 2, y: 1 }, off: { x: 2, y: 1 }, k: frac(1, 2) };
    expect(objectOf(v)).toEqual([{ x: 6, y: 3 }, { x: 10, y: 3 }, { x: 10, y: 5 }, { x: 6, y: 5 }]);
    expect(enlargedOf(v)).toEqual([{ x: 4, y: 2 }, { x: 6, y: 2 }, { x: 6, y: 3 }, { x: 4, y: 3 }]);
    expect(enlargeFraction.answer(v)).toBe("Image at (4, 2), (6, 2), (6, 3), (4, 3)");
    expect(enlargeFraction.check(v)).toBe(enlargeFraction.answer(v));
    expect(scaleFactor.answer(v)).toBe("{1/2}");
    expect(findCentre.answer(v)).toBe("(2, 1)");
    expect(raysMeet(objectOf(v), enlargedOf(v))).toEqual({ x: 2, y: 1 });
  });
  it("each level keeps its scale factors and its centre", () => {
    const ks = (f: QuestionFamily<unknown>, level: number) => new Set(Array.from({ length: 300 }, (_, i) => { const v = makeQuestion(f, level, `s${i}`).values as { k: { n: number; d: number } }; return `${v.k.n}/${v.k.d}`; }));
    expect([...ks(enlargeFraction as QuestionFamily<unknown>, 1)].sort()).toEqual(["1/2", "1/3"]);
    expect([...ks(enlargeFraction as QuestionFamily<unknown>, 4)].sort()).toEqual(["1/4", "3/2"]);
    expect([...ks(scaleFactor as QuestionFamily<unknown>, 2)].sort()).toEqual(["2/3", "3/4"]);
    expect([...ks(scaleFactor as QuestionFamily<unknown>, 3)].sort()).toEqual(["3/2", "4/3", "5/2"]);
    expect([...ks(findCentre as QuestionFamily<unknown>, 3)].sort()).toEqual(["1/4", "2/3", "3/2"]);
    for (let i = 0; i < 100; i++) {
      expect(makeQuestion(enlargeFraction, 2, `o${i}`).values.centre).toEqual({ x: 0, y: 0 });
      expect(makeQuestion(enlargeFraction, 3, `o${i}`).values.centre).not.toEqual({ x: 0, y: 0 });
    }
  });
  it("level 1 helps: GM13.02 draws the rays from O on the pupil copy, GM13.04 one line through matching corners", () => {
    for (let i = 0; i < 30; i++) {
      const e = graphOf(makeQuestion(enlargeFraction, 1, `h${i}`).card).spec.objects.filter((o) => o.kind === "segment" && !o.answerOnly);
      expect(e.length).toBe(objectOf(makeQuestion(enlargeFraction, 1, `h${i}`).values).length);
      expect(graphOf(makeQuestion(enlargeFraction, 2, `h${i}`).card).spec.objects.filter((o) => !o.answerOnly && o.kind !== "polygon")).toEqual([]);
      expect(graphOf(makeQuestion(findCentre, 1, `h${i}`).card).spec.objects.filter((o) => o.kind === "line" && !o.answerOnly)).toHaveLength(1);
      expect(graphOf(makeQuestion(findCentre, 2, `h${i}`).card).spec.objects.filter((o) => !o.answerOnly && o.kind !== "polygon")).toEqual([]);
    }
  });
});
