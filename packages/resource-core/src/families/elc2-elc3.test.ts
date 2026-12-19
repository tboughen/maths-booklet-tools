import { describe, expect, it } from "vitest";
import { cardSchema } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { addOrTake, addTo10, bondsTo10, factFamily, howManyMore, storySentence, takeAway, walk } from "./elc2-add-subtract";
import { halfOfSet, halfParts, partsOf, patternNext, shadeHalf } from "./elc3-halves-patterns";
import { familyById } from "./index";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level, highest share of one answer]. Bonds to 10 and halves of shapes are
// small skills by design (11 bonds; 7 shapes in 2 or 4 parts), and halves answer only "1 of the 2 parts" or "2 of the 4".
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [addTo10 as QuestionFamily<unknown>, [40, 24, 18, 200], 0.2],
  [bondsTo10 as QuestionFamily<unknown>, [11, 18, 18], 0.2],
  [takeAway as QuestionFamily<unknown>, [45, 45, 200], 0.2],
  [factFamily as QuestionFamily<unknown>, [36, 70, 70], 0.2],
  [howManyMore as QuestionFamily<unknown>, [70, 70, 70, 200], 0.2],
  [addOrTake as QuestionFamily<unknown>, [250, 250, 250], 0.12],
  [shadeHalf as QuestionFamily<unknown>, [7, 10, 30], 0.65],
  [halfOfSet as QuestionFamily<unknown>, [18, 18, 40], 0.35],
  [patternNext as QuestionFamily<unknown>, [200, 200, 200], 0.15],
];

describe.each(FAMILIES)("%s", (fam, distinct, share) => {
  it("is registered", () => expect(familyById(fam.id)).toBe(fam));

  it(`every level: ${SAMPLES} samples keep the rules and vary`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share).toBeLessThan(share);
    }
  }, 120_000);

  it("cards are valid, never print a letter for a number, and fit at printed size (200 samples)", () => {
    for (let i = 0; i < 200; i++) {
      const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`);
      expect(cardSchema.safeParse(q.card).success).toBe(true);
      const texts = q.card.items.filter((x) => x.type === "text").map((x) => (x as { text: string }).text);
      for (const t of texts) {
        expect(t.split(/\s+/).length).toBeLessThanOrEqual(12);
        expect(t).not.toMatch(/\b[xyn]\b/);
      }
      expect(cardFit(q.card, fam.columns ?? 2).issues).toEqual([]);
    }
  }, 300_000);

  it("a set of 6 repeats nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
  });
});

describe("ELC2 answers", () => {
  it("count on and back along the line", () => {
    expect(walk(7, 2)).toBe(9);
    expect(walk(6, -6)).toBe(0);
    expect(addTo10.answer({ lv: 3, a: 2, b: 7, object: "cube" })).toBe("9");
    expect(takeAway.answer({ lv: 1, a: 6, b: 6, object: "cube" })).toBe("0");
  });
  it("bonds: the frame's two blanks, or the missing part", () => {
    expect(bondsTo10.answer({ lv: 1, a: 7, gap: 1 })).toBe("7 + 3 = 10");
    expect(bondsTo10.answer({ lv: 3, a: 4, gap: 1 })).toBe("6");
    expect(bondsTo10.answer({ lv: 3, a: 1, gap: 0 })).toBe("1");
  });
  it("fact family: four facts; one number at levels 2 and 3", () => {
    expect(factFamily.answer({ lv: 1, a: 4, b: 3, way: "take", gap: 0 })).toBe("4 + 3 = 7, 3 + 4 = 7, 7 − 4 = 3, 7 − 3 = 4");
    expect(factFamily.answer({ lv: 2, a: 2, b: 7, way: "take", gap: 0 })).toBe("2");
    expect(factFamily.answer({ lv: 2, a: 4, b: 6, way: "add", gap: 0 })).toBe("10");
    expect(factFamily.answer({ lv: 3, a: 4, b: 3, way: "take", gap: 0 })).toBe("4");
  });
  it("stories: the number sentence, compare written big minus small", () => {
    expect(storySentence({ kind: "join", a: 3, b: 4, form: 0, who: 0, other: 1, thing: 0 })).toBe("3 + 4 = 7");
    expect(storySentence({ kind: "go", a: 9, b: 3, form: 0, who: 0, other: 1, thing: 0 })).toBe("9 − 3 = 6");
    expect(storySentence({ kind: "fewer", a: 1, b: 5, form: 0, who: 0, other: 1, thing: 0 })).toBe("5 − 1 = 4");
  });
  it("how many more: the matching row's leftovers", () => {
    expect(howManyMore.answer({ lv: 1, big: 7, small: 4, object: "ball", who: 0, other: 1, bigFirst: true })).toBe("3");
  });
});

describe("ELC3 answers", () => {
  it("half of a shape: the answers copy shades exactly half, every part different", () => {
    for (const s of [{ type: "rectangle", columns: 2, rows: 2 }, { type: "rectangle", columns: 3, rows: 2 }, { type: "rectangle", columns: 2, rows: 3 }, { type: "circle", parts: 8 }] as const) {
      const h = halfParts(s);
      expect(new Set(h).size * 2).toBe(partsOf(s));
    }
    expect(shadeHalf.answer({ lv: 3, shape: 0, shaded: 2 })).toBe("Yes");
  });
  it("half of a shape: every shape is named as it looks (a 2 by 2 grid of squares is a square)", () => {
    const pools = { 1: 7, 2: 10, 3: 14 } as Record<number, number>;
    for (const lv of [1, 2, 3]) for (let shape = 0; shape < pools[lv]; shape++) {
      const c = shadeHalf.card({ lv, shape, shaded: 1 });
      const words = c.items.find((i) => i.type === "text") as { text: string };
      const spec = (c.items.find((i) => i.type === "diagram") as unknown as { diagram: { spec: { items: Record<string, number | string>[] } } }).diagram.spec.items[0];
      const looks = spec.type === "circle" ? "circle"
        : spec.type === "polygon" ? ({ 4: "square", 6: "hexagon", 8: "octagon" } as Record<number, string>)[spec.sides as number]
        : (spec.columns as number) * (spec.cellMm as unknown as { w: number }).w === (spec.rows as number) * (spec.cellMm as unknown as { h: number }).h ? "square" : "rectangle";
      expect(words.text, `level ${lv} shape ${shape}`).toContain(`the ${looks}`);
    }
  });
  it("half of a set and patterns", () => {
    expect(halfOfSet.answer({ lv: 3, n: 8, perRow: 8, object: 0, who: 0, other: 1, form: 0 })).toBe("4");
    const v = { lv: 1, unit: "AB" as const, pieces: [{ shape: "circle" as const, fill: "white" as const }, { shape: "square" as const, fill: "grey" as const }], length: 5, gaps: [], next: 1 };
    expect(patternNext.answer(v)).toBe("grey square");
    expect(patternNext.answer({ ...v, lv: 3, length: 8, gaps: [2, 5], next: 0 })).toBe("white circle, grey square");
  });
  it("level 3 gaps sit inside the pattern: never in the first repeat or the last place", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 2_000; i++) {
      const v = makeQuestion(patternNext, 3, `gap-${i}`).values as { unit: string; length: number; gaps: number[] };
      const size = { AB: 2, ABC: 3, ABB: 3, AAB: 3 }[v.unit] as number;
      expect(v.gaps.length, `seed gap-${i}`).toBeGreaterThan(0);
      for (const g of v.gaps) {
        expect(g, `seed gap-${i}`).toBeGreaterThanOrEqual(size);
        expect(g, `seed gap-${i}`).toBeLessThan(v.length - 1);
        seen.add(v.length - 1 - g);
      }
    }
    expect(patternNext.problems({ lv: 3, unit: "AB", pieces: [{ shape: "circle", fill: "white" }, { shape: "square", fill: "grey" }], length: 8, gaps: [7], next: 0 }, 3)).not.toEqual([]);
    expect(seen.has(1)).toBe(true); // the place just before the last is still used
  });
});
