import { describe, expect, it } from "vitest";
import { createGraph, documentFromEnvelope, graphWarnings } from "../../../graph-core/src/interchange";
import { renderDiagramSvg } from "../../../graph-core/src/svg";
import { cardSchema, type Card } from "../schema";
import { frac } from "../engine/fraction";
import { makeQuestion, makeSet, sampleFamily, type EngineError, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import {
  COMPACT_FOUR_QUADRANTS, COMPACT_LOW, COMPACT_QUADRANT, describe as describeMove, enlargeFraction, enlargedOf, findCentre, FIRST_QUADRANT, FOUR_QUADRANTS,
  imageByHand, imageByTool, movesBetween, objectOf, onOuterLine, raysMeet, scaleFactor, shapeGap, transformations, type Grid, type Move, type Pt,
} from "./gm13-movement";
import { transformVertices } from "../../../graph-core/src/transform";
import { oneCardBooklet } from "./family-fit";
import { renderBooklet } from "../booklet-render";
import { blindSheet } from "./signoff";
import { sampleSheet } from "./sample-sheet";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 10_000);
// [family, fewest distinct questions a level (per 10,000 samples, scaled), highest share of one answer].
// A scale factor question has only a few answers (each level's 2 or 3 scale factors), so its share is that of one.
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [transformations as QuestionFamily<unknown>, [3000, 3000, 2000, 2000, 2000], 0.2],
  [enlargeFraction as QuestionFamily<unknown>, [500, 500, 2000, 2000], 0.05],
  [scaleFactor as QuestionFamily<unknown>, [2000, 2000, 2000], 0.6],
  // Level 3's quarter needs a shape 4 squares across: kept off the outer lines (18 Dec) it has about 1,100 questions.
  [findCentre as QuestionFamily<unknown>, [2000, 2000, 1000], 0.1],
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
      // Level 5 also draws rotations; with the outer-line rule (18 Dec) a 3 fits less often there, about a third.
      expect(threes, `level ${level}`).toBeGreaterThan(level === 5 ? 0.28 : 0.35);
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

// ---------------------------------------------------------------------------------------------------------------
// 18 Dec 2026 (GM13 lesson reviews): P9 outer lines, the compact card (B12), gm13.02's fading help.

const T = (o: object) => ({ title: "", items: [], ...o }) as unknown as Card;
const COMPACT = T({ size: "compact" });
/** Every corner and marked point a card's graph draws on either copy, the images worked by graph-core. */
function drawnPoints(card: Card): { g: Grid; pts: Pt[] } {
  const d = graphOf(card).spec as unknown as { axes: Spec["axes"]; objects: { kind: string; id?: string; of?: string; vertices?: Pt[]; position?: Pt; start?: Pt; end?: Pt; transformation?: Record<string, unknown> }[] };
  const g = { x0: -d.axes.x.negativeSquares, x1: d.axes.x.positiveSquares, y0: -d.axes.y.negativeSquares, y1: d.axes.y.positiveSquares };
  const polys: Record<string, Pt[]> = {};
  const pts: Pt[] = [];
  for (const o of d.objects) {
    if (o.kind === "polygon") { polys[o.id!] = o.vertices!; pts.push(...o.vertices!); }
    if (o.kind === "point") pts.push(o.position!);
  }
  for (const o of d.objects)
    if (o.kind === "image") {
      const t = { ...o.transformation } as Record<string, unknown>;
      if (typeof t.scaleFactor === "string") { const [n, dd] = t.scaleFactor.split("/").map(Number); t.scaleFactor = n / dd; }
      pts.push(...transformVertices(polys[o.of!], t as never));
      if (t.centre) pts.push(t.centre as Pt);
    }
  return { g, pts };
}

describe("P9: nothing on the grid's outer lines (18 Dec)", () => {
  it("knows the outer lines, and that an axis on the edge is not one", () => {
    expect(onOuterLine({ x: 12, y: 3 }, FIRST_QUADRANT)).toBe(true);
    expect(onOuterLine({ x: 2, y: 8 }, FIRST_QUADRANT)).toBe(true);
    expect(onOuterLine({ x: 0, y: 0 }, FIRST_QUADRANT)).toBe(false);
    expect(onOuterLine({ x: 0, y: 3 }, FIRST_QUADRANT)).toBe(false);
    expect(onOuterLine({ x: -5, y: 0 }, FOUR_QUADRANTS)).toBe(true);
    expect(onOuterLine({ x: 4, y: 3 }, FOUR_QUADRANTS)).toBe(false);
  });
  for (const [fam] of FAMILIES)
    it(`${fam.id}: no corner of either shape, and no centre, on an outer line, full and compact cards (300 a level)`, () => {
      for (const l of fam.levels)
        for (const tpl of [undefined, ...(fam.forms ?? []).filter((f) => f.levels.includes(l.level)).map((f) => f.template)])
          for (let i = 0; i < 300; i++) {
            const { g, pts } = drawnPoints(makeQuestion(fam, l.level, `p9-${i}`, { template: tpl }).card);
            for (const p of pts) expect(onOuterLine(p, g), `${fam.id} L${l.level} p9-${i} ${JSON.stringify(p)}`).toBe(false);
          }
    }, 600_000);
});

describe("compact cards (size: \"compact\", 18 Dec)", () => {
  const offered: [QuestionFamily<unknown>, number[], Grid][] = [
    [transformations as QuestionFamily<unknown>, [1, 2, 3], COMPACT_FOUR_QUADRANTS],
    [enlargeFraction as QuestionFamily<unknown>, [1, 2, 3, 4], COMPACT_QUADRANT],
    [scaleFactor as QuestionFamily<unknown>, [1], COMPACT_QUADRANT],
    [findCentre as QuestionFamily<unknown>, [1, 2], COMPACT_LOW],
  ];
  it.each(offered.map(([f, l, g]) => [f.id, f, l, g] as const))("%s: offered at its levels, refused at the others with the reason", (_id, fam, levels, g) => {
    expect(fam.forms?.find((f) => f.name === "compact")?.levels).toEqual(levels);
    for (const l of fam.levels) {
      if (levels.includes(l.level)) {
        const q = makeQuestion(fam, l.level, "c1", { template: COMPACT });
        const d = graphOf(q.card);
        expect(d.spec.axes.x).toMatchObject({ negativeSquares: -g.x0, positiveSquares: g.x1 });
        expect(d.spec.axes.y).toMatchObject({ negativeSquares: -g.y0, positiveSquares: g.y1 });
        // The question goes below the grid: no item is beside it.
        expect(q.card.items.some((i) => (i as { beside?: boolean }).beside)).toBe(false);
      } else {
        let reasons: string[] = [];
        try { makeQuestion(fam, l.level, "c1", { template: COMPACT }); } catch (e) { reasons = (e as EngineError).reasons; }
        expect(reasons.join(" ")).toMatch(new RegExp(`has no compact card at level ${l.level} \\(compact levels: ${levels.join(", ")}\\): .+`));
      }
    }
    expect(() => fam.checkTemplate?.(T({ size: "small" }))).toThrow(/size is "full" or "compact"/);
    expect(() => fam.checkTemplate?.(COMPACT)).not.toThrow();
  });
  it.each(offered.map(([f, l]) => [f.id, f, l] as const))("%s: every compact card fits half the width, and four fit on one page (200 samples)", (_id, fam, levels) => {
    const cards: Card[] = [];
    for (let i = 0; i < 200; i++) {
      const q = makeQuestion(fam, levels[i % levels.length], `cfit${i}`, { template: COMPACT });
      expect(cardSchema.safeParse(q.card).success).toBe(true);
      const e = createGraph(graphOf(q.card).spec);
      expect(graphWarnings(e)).toEqual([]);
      const fit = cardFit(q.card, 2);
      expect(fit.issues, `cfit${i}`).toEqual([]);
      expect(fit.height, `cfit${i}`).toBeLessThanOrEqual(121);
      if (i < 10) cards.push({ ...q.card, title: "" });
    }
    // In a two-column section a full page holds four, two to a row (the lesson's first page has its heading too).
    const b = oneCardBooklet(cards[0], 2) as unknown as { document: { lessons: { sections: { cards: Card[] }[] }[] } };
    b.document.lessons[0].sections[0].cards = cards;
    const r = renderBooklet(b as never, { view: "answers", style: "mathsdock" });
    const spots = r.cards.filter((c) => c.section === 0);
    const perPage = new Map<number, number[]>();
    for (const c of spots) perPage.set(c.page, [...(perPage.get(c.page) ?? []), c.y]);
    expect([...perPage.values()].some((ys) => ys.length === 4 && new Set(ys).size === 2)).toBe(true);
    expect(r.issues.map((i) => i.message)).toEqual([]);
  }, 600_000);
  it("compact values keep the rules and both answers agree; levels keep their meaning (scale factors, centre at O)", () => {
    for (let i = 0; i < 100; i++) {
      const q = makeQuestion(enlargeFraction as QuestionFamily<unknown>, 1 + (i % 2), `co${i}`, { template: COMPACT });
      expect((q.values as { centre: Pt }).centre).toEqual({ x: 0, y: 0 });
      expect(["1/2", "1/3"]).toContain(`${(q.values as { k: { n: number; d: number } }).k.n}/${(q.values as { k: { n: number; d: number } }).k.d}`);
      const t = makeQuestion(transformations as QuestionFamily<unknown>, 3, `co${i}`, { template: COMPACT });
      expect((t.values as { move: { kind: string } }).move.kind).toBe("enlarge");
    }
  });
  it("the default card is unchanged by the option's existence: no size and size \"full\" print the same card", () => {
    for (const [fam] of FAMILIES)
      for (const l of fam.levels)
        for (let i = 0; i < 10; i++) expect(JSON.stringify(makeQuestion(fam, l.level, `same${i}`, { template: T({ size: "full" }) }).card)).toBe(JSON.stringify(makeQuestion(fam, l.level, `same${i}`).card));
  });
  it("the sign-off's blind and review sheets carry compact cards in two-column sections", () => {
    const { booklet, key } = blindSheet(findCentre as QuestionFamily<unknown>, { perLevel: 2, seedPrefix: "t" });
    const sections = booklet.document.lessons[0].sections;
    expect(sections.map((s) => s.columns)).toEqual([1, 2]);
    expect(Object.values(key).filter((k) => k.seed.startsWith("t-compact-")).length).toBe(4);
    const sheet = sampleSheet(findCentre as QuestionFamily<unknown>, { perLevel: 2 });
    expect(sheet.document.lessons[0].sections.filter((s) => s.columns === 2).map((s) => s.title)).toEqual([
      "Level 1 of 3: One line drawn (compact card)", "Level 2 of 3: Draw the lines (compact card)",
    ]);
  });
});

describe("gm13.02 help (18 Dec)", () => {
  const fam = enlargeFraction as QuestionFamily<unknown>;
  const rays = (card: Card) => graphOf(card).spec.objects.filter((o) => o.kind === "segment" && !o.answerOnly).length;
  it("no help option keeps v1's cards: level 1 draws the rays, the others nothing", () => {
    for (let i = 0; i < 10; i++) {
      expect(JSON.stringify(makeQuestion(fam, 1, `h${i}`, { template: T({ help: "full" }) }).card)).toBe(JSON.stringify(makeQuestion(fam, 1, `h${i}`).card));
      for (const level of [2, 3, 4]) expect(JSON.stringify(makeQuestion(fam, level, `h${i}`, { template: T({ help: "none" }) }).card)).toBe(JSON.stringify(makeQuestion(fam, level, `h${i}`).card));
    }
  });
  it("full draws the rays at any level, none at none; the values never change with help", () => {
    for (let i = 0; i < 10; i++)
      for (const level of [1, 2, 3, 4]) {
        const full = makeQuestion(fam, level, `h${i}`, { template: T({ help: "full" }) }), none = makeQuestion(fam, level, `h${i}`, { template: T({ help: "none" }) });
        expect(rays(full.card)).toBe(objectOf(full.values as never).length);
        expect(rays(none.card)).toBe(0);
        expect(full.values).toEqual(none.values);
        expect(full.answer).toBe(none.answer);
      }
    expect(() => fam.checkTemplate?.(T({ help: "aided" }))).toThrow(/help is "full", "frame" or "none"/);
  });
  it("frame writes the first corner's move and leaves the image's move blank, with the right hidden answers", () => {
    for (const tpl of [T({ help: "frame" }), T({ help: "frame", size: "compact" })])
      for (let i = 0; i < 60; i++) {
        const level = 1 + (i % 4);
        const q = makeQuestion(fam, level, `fr${i}`, { template: tpl });
        const v = q.values as { centre: Pt; k: { n: number; d: number } };
        const p = objectOf(q.values as never)[0], d = { x: p.x - v.centre.x, y: p.y - v.centre.y };
        expect(texts(q.card).join(" ")).toMatch(/The corner[\s\u00a0]\(.+\) of shape A is .+ from the[\s\u00a0]centre\.$/);
        expect(cardSchema.safeParse(q.card).success).toBe(true);
        const line = q.card.items.find((it) => it.type === "answerLine") as unknown as { prefix: string; suffix: string; answer: string; blanks?: { before: string; answer: string }[] };
        expect(line.prefix).toBe("Its image:");
        const want = [d.x, d.y].filter((n) => n !== 0).map((n) => String(Math.abs((n * v.k.n) / v.k.d)));
        expect(line.blanks ? line.blanks.map((b) => b.answer) : [line.answer]).toEqual(want);
        // The image corner the frame leads to is a corner of the answer.
        const e = { x: v.centre.x + (d.x * v.k.n) / v.k.d, y: v.centre.y + (d.y * v.k.n) / v.k.d };
        expect(enlargedOf(q.values as never)).toContainEqual(e);
        expect(rays(q.card)).toBe(0);
        const fit = cardFit(q.card, tpl === undefined || !(tpl as { size?: string }).size ? 1 : 2);
        expect(fit.issues, `fr${i}`).toEqual([]);
        expect(fit.height).toBeLessThan(125);
      }
  }, 600_000);
});
