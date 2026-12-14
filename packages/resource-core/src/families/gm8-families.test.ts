import { describe, expect, it } from "vitest";
import { cardSchema } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { mapScale } from "./gm8-05-map-scale";
import { mapConstructions } from "./gm8-06-map-constructions";
import { backBearing, bearingDrawing, drawBearing, measureBearing } from "./gm8-bearings";
import { angleBisector, perpendicularBisector } from "./gm8-constructions";
import { cardFit } from "./family-fit";
import { COLUMN_DRAWING_MM, MIN_RADIUS, locusDistance, lociRegions, perpendicular } from "./gm8-loci";
import { create as createConstruction } from "../../../construction-core/src/interchange";
import { layout as constructionLayout, renderSvg as renderConstruction } from "../../../construction-core/src/index";
import { plansElevations } from "./gm8-elevations";
import { sketchFromViews } from "./gm8-09-sketch";
import { cubesFromViews } from "./gm8-09-cubes";
import { bearingAngles, locateByBearings, twoLegRoute } from "./gm8-routes";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// The fewest different questions each level must make (a level with few is a drill of lengths, not a bug).
const FAMILIES: [QuestionFamily<unknown>, number[]][] = [
  [perpendicularBisector as QuestionFamily<unknown>, [21, 100]],
  [angleBisector as QuestionFamily<unknown>, [50, 100, 40]],
  [mapScale as QuestionFamily<unknown>, [60, 100, 60, 60, 30, 30]],
  [mapConstructions as QuestionFamily<unknown>, [1000, 2000, 1500]],
  [measureBearing as QuestionFamily<unknown>, [60, 60, 100]],
  [backBearing as QuestionFamily<unknown>, [80, 80]],
  [bearingDrawing as QuestionFamily<unknown>, [100, 300]],
  [drawBearing as QuestionFamily<unknown>, [30, 30]],
  [perpendicular as QuestionFamily<unknown>, [40, 40, 60]],
  [locusDistance as QuestionFamily<unknown>, [4, 8, 3, 20, 20, 200]],
  [lociRegions as QuestionFamily<unknown>, [100, 100, 100, 300]],
  [plansElevations as QuestionFamily<unknown>, [40, 40, 40, 150, 300]],
  [sketchFromViews as QuestionFamily<unknown>, [25, 40, 60]],
  [cubesFromViews as QuestionFamily<unknown>, [20, 40, 60]],
  [twoLegRoute as QuestionFamily<unknown>, [300, 300]],
  [bearingAngles as QuestionFamily<unknown>, [90, 100, 90, 100, 100, 100]],
  [locateByBearings as QuestionFamily<unknown>, [60, 60, 100]],
];

describe.each(FAMILIES)("%s", (fam, distinct) => {
  it("numbers its levels from 1", () => expect(fam.levels.map((l) => l.level)).toEqual(distinct.map((_, i) => i + 1)));
  // One test per level, each with its own time limit: a family with big drawings (gm8.07, four levels) took over five
  // minutes for all its levels together on CI.
  it.each(fam.levels.map((l) => l.level))(`level %i: ${SAMPLES} samples keep the rules, with answers spread out`, (level) => {
    const r = sampleFamily(fam, level, SAMPLES, { seedPrefix: `t${level}` });
    expect(r.failed).toEqual([]);
    expect(r.distinct).toBeGreaterThanOrEqual(distinct[level - 1]);
    expect(r.topAnswer.share).toBeLessThan(0.2);
  }, 300_000);

  it("cards are valid, hide their answers from the pupil copy and fit at printed size", () => {
    for (let i = 0; i < 40; i++) {
      const level = 1 + (i % fam.levels.length);
      const q = makeQuestion(fam, level, `fit${i}`);
      expect(cardSchema.safeParse(q.card).success).toBe(true);
      const json = JSON.stringify(q.card);
      // An answer is in an answer line's answer, or a construction marked answer: never in the question text.
      const texts = q.card.items.filter((x) => x.type === "text").map((x) => (x as { text: string }).text).join(" ");
      expect(json.includes('"answer"')).toBe(true);
      // The answer's number with its unit (or degree sign) never appears in the question text.
      if (q.card.items.some((x) => x.type === "answerLine")) expect(texts.replace(/\u00a0/g, " ")).not.toContain(q.answer.replace(/\u00a0/g, " "));
      const fit = cardFit(q.card, fam.columns ?? 2);
      expect(fit.issues).toEqual([]);
      expect(fit.height).toBeLessThan(210); // a tall bearing drawing still fits an A4 side
    }
  }, 120_000);

  it("a set of 6 has no repeats and no next-door answers the same", () => {
    const levels = Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length));
    const set = makeSet(fam, { levels, seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
    for (let i = 1; i < set.length; i++) expect(set[i].answer).not.toBe(set[i - 1].answer);
  }, 60_000); // loci regions plan a set in about 5 s on a release runner (graph-checks 14 Dec 2026)
});

describe("GM8 wording and values", () => {
  it("plans and elevations: a column hidden behind a taller one is refused", () => {
    expect(plansElevations.problems({ heights: [[3, 0], [0, 2]], view: "front" }, 1).join(" ")).toMatch(/Every column shows/);
    expect(plansElevations.problems({ heights: [[1, 2], [2, 3]], view: "front" }, 1).join(" ")).not.toMatch(/Every column shows/);
  });

  it("plans and elevations (v2): cubes meeting only along an edge are refused, and plan questions show the arrows", () => {
    expect(plansElevations.problems({ heights: [[2, 0, 2], [0, 3, 0]], view: "plan" }, 3).join(" ")).toMatch(/face to face/);
    expect(plansElevations.problems({ heights: [[2, 1, 2], [0, 3, 0]], view: "plan" }, 3).join(" ")).not.toMatch(/face to face/);
    for (let i = 0; i < 30; i++) {
      const q = makeQuestion(plansElevations, 3, `arr${i}`);
      expect(JSON.stringify(q.card)).toContain('"arrows":true');
    }
  });

  it("plans and elevations (v3): a prism shows its lengths, its view prints only on the answers copy, level 5 gives a scale", () => {
    for (let i = 0; i < 30; i++) {
      const level = 4 + (i % 2);
      const q = makeQuestion(plansElevations, level, `pr${i}`);
      const spec = (q.card.items.find((x) => x.type === "diagram") as unknown as { diagram: { spec: { panels: { state: string }[]; lengths: { text: string; hidden?: boolean }[] } } }).diagram.spec;
      expect(spec.panels.map((p) => p.state)).toEqual(["drawn", "answer"]);
      expect(spec.lengths.every((l) => !l.hidden && l.text.endsWith(level === 5 ? "m" : "cm"))).toBe(true);
      expect(JSON.stringify(q.card).includes("Use a scale of")).toBe(level === 5);
    }
    // A plain rectangle (the plan of a triangular prism) is not asked; a side view that looks the same from the right is not asked.
    const prism = { section: "right", flip: false, axis: "y", w: 3, h: 2, e: 0, length: 4, scale: 1 } as const;
    expect(plansElevations.problems({ ...prism, view: "plan" }, 4).join(" ")).toMatch(/plain rectangle/);
    expect(plansElevations.problems({ ...prism, view: "front" }, 4)).toEqual([]);
    expect(plansElevations.problems({ ...prism, section: "lshape", e: 1, h: 3, view: "side" }, 4).join(" ")).toMatch(/from the right/);
  });

  it("map scales: big-scale plans use street things, ratio scales print with spaces, units are words", () => {
    const q = makeQuestion(mapScale, 3, "x");
    const t = JSON.stringify(q.card);
    expect(t).toMatch(/1\u00a0:\u00a0[\d\u00a0]+/);
    expect(t).not.toMatch(/answer in (m|km|cm)\./);
    for (let i = 0; i < 200; i++) {
      const v = makeQuestion(mapScale, 3, `s${i}`).values;
      const words = JSON.stringify(makeQuestion(mapScale, 3, `s${i}`).card);
      if (v.per < 10_000) expect(words).not.toMatch(/towns|villages|lighthouses|stations/);
    }
  });

  it("measure the map: the two places sit the map length apart at true size, with no line or length printed", () => {
    for (let i = 0; i < 50; i++) {
      const q = makeQuestion(mapScale, 2, `m${i}`);
      const spec = (q.card.items.find((x) => x.type === "diagram") as unknown as { diagram: { spec: { points: { x: number; y: number }[]; objects: unknown[] } } }).diagram.spec;
      const [a, b] = spec.points;
      expect(Math.abs(Math.hypot(b.x - a.x, b.y - a.y) - q.values.mapCm)).toBeLessThan(0.02);
      expect(spec.objects ?? []).toEqual([]);
      expect(JSON.stringify(q.card)).not.toContain(`${q.values.mapCm} cm`);
    }
  });

  it("map scales v4: draw to scale gives a blank 8 by 6 cm grid; mark a point puts the answer cross alongCm from A", () => {
    type Spec = { widthCm: number; heightCm: number; grid: string; points: { id: string; x: number; y: number; answer?: boolean }[]; objects: { answer?: boolean }[] };
    const spec = (q: { card: { items: unknown[] } }) => (q.card.items.find((x) => (x as { type: string }).type === "diagram") as { diagram: { spec: Spec } }).diagram.spec;
    for (let i = 0; i < 50; i++) {
      const d = makeQuestion(mapScale, 5, `d${i}`), s = spec(d);
      expect([s.widthCm, s.heightCm, s.grid]).toEqual([8, 6, "cm"]);
      expect(s.points.every((p) => p.answer) && s.objects.every((o) => o.answer)).toBe(true);
      const xs = s.points.map((p) => p.x), ys = s.points.map((p) => p.y);
      expect(`${Math.max(...xs) - Math.min(...xs)} cm by ${Math.max(...ys) - Math.min(...ys)} cm`).toBe(d.answer);
      const r = makeQuestion(mapScale, 6, `r${i}`), t = spec(r);
      const [a, b, c] = t.points;
      expect([a.answer, b.answer, c.answer]).toEqual([undefined, undefined, true]);
      expect(Math.abs(Math.hypot(c.x - a.x, c.y - a.y) - (r.values.alongCm ?? 0))).toBeLessThan(0.01);
      expect(Math.abs(Math.hypot(b.x - a.x, b.y - a.y) - r.values.mapCm)).toBeLessThan(0.01);
      expect(JSON.stringify(r.card.items.filter((x) => x.type === "text"))).not.toContain(" cm");
    }
  });

  it("bearings are three figures: 5° prints 005°", () => {
    expect(measureBearing.answer({ bearing: 5, length: 4, from: "A" })).toBe("005°");
    expect(backBearing.answer({ bearing: 200 })).toBe("020°");
    expect(backBearing.answer({ bearing: 70 })).toBe("250°");
    expect(measureBearing.answer({ bearing: 70, length: 4, from: "B" })).toBe("250°");
  });

  it("back bearings: a template with a sketch gets the sketch form (x, its reason, the bearing back), and it fits half width", () => {
    const sketchTemplate = makeQuestion(backBearing, 1, "t").card;
    const template = { ...sketchTemplate, items: [{ type: "diagram", diagram: { tool: "construction", spec: {} } }, ...sketchTemplate.items] } as never;
    for (let i = 0; i < 40; i++) {
      const level = 1 + (i % 2);
      const q = makeQuestion(backBearing, level, `k${i}`, { template });
      expect(cardSchema.safeParse(q.card).success).toBe(true);
      const json = JSON.stringify(q.card);
      const x = q.values.bearing < 180 ? q.values.bearing : 360 - q.values.bearing;
      expect(json).toContain(`"label":"${x}°"`);
      expect(json).toContain('"label":"x"');
      expect(json).toContain("Alternate angles are equal.");
      const spec = (q.card.items.find((it) => it.type === "diagram") as unknown as { diagram: { spec: { heightCm: number } } }).diagram.spec;
      expect(spec.heightCm).toBeGreaterThan(2);
      expect(spec.heightCm).toBeLessThan(6.5); // a small sketch, as Q1's 3.8 cm
      expect(json).toContain(`"answer":"${q.answer.replace("°", "")}"`);
      expect(Math.min(q.values.bearing % 180, 180 - (q.values.bearing % 180))).toBeGreaterThanOrEqual(20);
      const fit = cardFit(q.card, 2);
      expect(fit.issues).toEqual([]);
    }
    // A text-only template keeps the plain card.
    expect(JSON.stringify(makeQuestion(backBearing, 1, "k0", { template: sketchTemplate }).card)).not.toContain('"diagram"');
  });

  it("perpendicular bisector midpoints are whole millimetres", () => {
    for (let i = 0; i < 200; i++) {
      const v = makeQuestion(perpendicularBisector, 1 + (i % 2), `mid${i}`).values;
      expect(Math.abs(v.length * 20 - Math.round(v.length * 20))).toBeLessThan(1e-9);
    }
  });

  it(`every compass arc, in the question or its answer, is at least ${MIN_RADIUS} cm (Edexcel's smallest; Tim, 10 Dec)`, () => {
    for (const fam of FAMILIES.map(([f]) => f)) {
      for (const l of fam.levels) {
        for (let i = 0; i < 30; i++) {
          const q = makeQuestion(fam, l.level, `arc${i}`);
          for (const it of q.card.items) {
            const d = (it as { diagram?: { tool: string; spec: { constructions?: { type: string; distance?: number }[] } } }).diagram;
            if (it.type !== "diagram" || d?.tool !== "construction") continue;
            const doc = createConstruction({ spec: d.spec }).document as unknown as { objects: { type: string; radius?: number; distance?: number }[] };
            for (const o of doc.objects) if (o.type === "arc") expect(o.radius, `${fam.id} L${l.level} arc${i}`).toBeGreaterThanOrEqual(MIN_RADIUS);
            for (const c of d.spec.constructions ?? []) if (c.type.startsWith("locus-")) expect(c.distance, `${fam.id} L${l.level} arc${i}`).toBeGreaterThanOrEqual(MIN_RADIUS);
          }
        }
      }
    }
  }, 300_000);

  it("a template printed full width keeps that: the family's own card is wide too", () => {
    const template = { ...makeQuestion(perpendicularBisector, 1, "t").card, wide: true as const };
    expect(makeQuestion(perpendicularBisector, 1, "w", { template }).card.wide).toBe(true);
    expect(makeQuestion(perpendicularBisector, 1, "w").card.wide).toBeUndefined();
  });

  it("perpendiculars (v2): every drawing fits a booklet column on both copies, P sits above or below, and aided prints the first arc", () => {
    const widest = { mm: 0 };
    const sides = new Set<string>();
    for (let i = 0; i < 90; i++) {
      const level = 1 + (i % 3);
      const q = makeQuestion(perpendicular, level, `col${i}`);
      sides.add(`${level}${q.values.side}`);
      const spec = (q.card.items.find((x) => x.type === "diagram") as unknown as { diagram: { spec: unknown } }).diagram.spec;
      const e = createConstruction({ spec });
      for (const view of ["pupil", "answer"] as const) widest.mm = Math.max(widest.mm, constructionLayout(e, view).width);
      expect(cardFit(q.card, 2).issues).toEqual([]);
    }
    expect(widest.mm).toBeLessThanOrEqual(COLUMN_DRAWING_MM);
    expect([...sides]).toEqual(expect.arrayContaining(["1above", "1below", "3above", "3below"]));
    for (const level of [1, 2]) {
      const plain = makeQuestion(perpendicular, level, "aid");
      const aided = makeQuestion(perpendicular, level, "aid", { template: { title: "", items: [], help: "aided" } as never });
      expect(aided.values).toEqual(plain.values);
      expect(JSON.stringify(aided.card)).toContain('"firstStep":true');
      expect(JSON.stringify(aided.card)).toMatch(/first arcs? and \*X\* and \*Y\* are[\s\u00a0]drawn/);
      const pupil = renderConstruction(createConstruction({ spec: (aided.card.items.find((x) => x.type === "diagram") as unknown as { diagram: { spec: unknown } }).diagram.spec }), "pupil");
      expect(pupil).toContain(">X<");
      expect(JSON.stringify(plain.card)).not.toContain("firstStep");
    }
    // The aided card (its extra sentence and the X, Y labels) fits a column too (independent review).
    for (const level of [1, 2, 3])
      for (let k = 0; k < 150; k++) {
        const aided = makeQuestion(perpendicular, level, `fit-${k}`, { template: { title: "", items: [], help: "aided" } as never });
        expect(cardFit(aided.card, 2).issues, `level ${level} fit-${k}`).toEqual([]);
      }
    expect(() => makeQuestion(perpendicular, 1, "aid", { template: { title: "", items: [], help: "lots" } as never })).toThrow(/help is/);
  }, 120_000);

  it("the scale drawing's B is the hidden answer, the right length away", () => {
    const q = makeQuestion(bearingDrawing, 2, "b");
    const spec = (q.card.items[2] as unknown as { diagram: { spec: { constructions: { distance: number; answer: boolean }[] } } }).diagram.spec;
    expect(spec.constructions[0].answer).toBe(true);
    expect(spec.constructions[0].distance).toBe(q.values.km / q.values.perCm);
  });
});

describe("gm8.05 short map form", () => {
  it("keeps the values and answer of a seed but draws a map at most 3 cm tall", async () => {
    const { makeQuestion } = await import("../engine/family");
    const short = { title: "", items: [], map: "short" } as unknown as import("../schema").Card;
    const heights: number[] = [];
    for (let i = 0; i < 40; i++) {
      const q = makeQuestion(mapScale, 2, `short-${i}`, { template: short });
      const d = q.card.items.find((it) => it.type === "diagram") as unknown as { diagram: { spec: { heightCm: number } } };
      heights.push(d.diagram.spec.heightCm);
      expect(mapScale.problems(q.values, 2)).toEqual([]);
    }
    expect(Math.max(...heights)).toBeLessThanOrEqual(3);
    expect(() => makeQuestion(mapScale, 2, "x", { template: { title: "", items: [], map: "tiny" } as never })).toThrow(/map is "short"/);
  });
});

