import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { A13_DOTS, expandDots, factoriseDots, type DotsValues } from "./a13-dots";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
// [family, fewest distinct questions a level (of 3,000), highest share of one answer]. Factorise level 1 has only the
// square numbers 1 to 225 (letters renamed in the key), so 15 questions by design; level 4 has the 29 coprime pairs.
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [expandDots as QuestionFamily<unknown>, [24, 60, 70, 55], 0.06],
  [factoriseDots as QuestionFamily<unknown>, [15, 30, 35, 27, 80], 0.06],
];
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).flatMap((help) =>
  (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card));

describe.each(FAMILIES)("%s", (fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share).toBeLessThan(share);
    }
  }, 300_000);

  it("cards are valid and fit at printed size in every help and form", () => {
    for (let i = 0; i < 30; i++) {
      for (const template of TEMPLATES) {
        const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
        expect(cardSchema.safeParse(q.card).success).toBe(true);
        expect(cardFit(q.card, fam.columns ?? 2).issues).toEqual([]);
        expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|Infinity|—|\b1\*[a-z]|\b0\*[a-z]|\^1\b/);
      }
    }
  }, 300_000);

  it("the widest numbers each level allows fit", () => {
    const widest: DotsValues[] = fam === (expandDots as unknown)
      ? [
          { k: 1, p: 1, u: "m", q: 12, w: "", numberFirst: false, plusFirst: false },
          { k: 1, p: 6, u: "m", q: 11, w: "", numberFirst: false, plusFirst: false },
          { k: 1, p: 5, u: "m", q: 12, w: "", numberFirst: true, plusFirst: false },
          { k: 1, p: 6, u: "m", q: 7, w: "n", numberFirst: false, plusFirst: false },
        ]
      : [
          { k: 1, p: 1, u: "m", q: 15, w: "", numberFirst: false, plusFirst: true },
          { k: 1, p: 6, u: "m", q: 11, w: "", numberFirst: false, plusFirst: true },
          { k: 1, p: 5, u: "m", q: 12, w: "", numberFirst: true, plusFirst: true },
          { k: 1, p: 6, u: "m", q: 7, w: "n", numberFirst: false, plusFirst: true },
          { k: 10, p: 3, u: "m", q: 4, w: "", numberFirst: false, plusFirst: true },
        ];
    widest.forEach((v, i) => {
      expect(fam.problems(v, i + 1)).toEqual([]);
      for (const template of TEMPLATES) expect(cardFit(fam.card(v, template, i + 1)).issues).toEqual([]);
    });
  });

  it("help and form never change the question or its answer", () => {
    for (let i = 0; i < 20; i++) {
      const level = 1 + (i % fam.levels.length);
      const made = TEMPLATES.map((template) => makeQuestion(fam, level, `same${i}`, { template }));
      expect(new Set(made.map((q) => fam.key(q.values))).size).toBe(1);
      expect(new Set(made.map((q) => q.answer)).size).toBe(1);
    }
  });

  it("a set of 6 repeats nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
  });

  it("refuses an unknown help or form", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], help: "some" } as unknown as Card })).toThrow();
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], form: "list" } as unknown as Card })).toThrow();
  });
});

const V = (o: Partial<DotsValues>): DotsValues => ({ k: 1, p: 1, u: "x", q: 5, w: "", numberFirst: false, plusFirst: true, ...o });
const plain = (x: unknown) => JSON.parse(JSON.stringify(x).replace(/\u00a0/g, " "));
type Grid = { rows: { text: string; state: string }[][] };
const gridOf = (c: Card) => plain(c.items.find((x) => x.type === "table")) as Grid;

describe("A13.04 difference of two squares: hand-worked answers", () => {
  it("has two families with A13.04 ids", () => {
    expect(A13_DOTS.map((f) => f.id)).toEqual(["a13.04-expand-dots", "a13.04-factorise-dots"]);
  });

  it("expands to the difference of the squares, both ways", () => {
    const cases: [DotsValues, string][] = [
      [V({ q: 5 }), "*x*^2 − 25"],
      [V({ q: 1, plusFirst: false, u: "y" }), "*y*^2 − 1"],
      [V({ p: 3, q: 2 }), "9*x*^2 − 4"],
      [V({ numberFirst: true, q: 5 }), "25 − *x*^2"],
      [V({ numberFirst: true, p: 2, q: 3, plusFirst: false }), "9 − 4*x*^2"],
      [V({ w: "y", q: 1 }), "*x*^2 − *y*^2"],
      [V({ p: 2, w: "y", q: 3, u: "x" }), "4*x*^2 − 9*y*^2"],
    ];
    for (const [v, want] of cases) {
      expect(expandDots.answer(v)).toBe(want);
      expect(expandDots.check(v)).toBe(want);
    }
  });

  it("factorises into (F + S)(F − S), the common factor first, both ways", () => {
    const cases: [DotsValues, string][] = [
      [V({ q: 7 }), "(*x* + 7)(*x* − 7)"],
      [V({ q: 1, u: "t" }), "(*t* + 1)(*t* − 1)"],
      [V({ p: 3, q: 5 }), "(3*x* + 5)(3*x* − 5)"],
      [V({ numberFirst: true, q: 6 }), "(6 + *x*)(6 − *x*)"],
      [V({ numberFirst: true, p: 2, q: 5 }), "(5 + 2*x*)(5 − 2*x*)"],
      [V({ w: "y", q: 5, p: 2 }), "(2*x* + 5*y*)(2*x* − 5*y*)"],
      [V({ k: 2, q: 5 }), "2(*x* + 5)(*x* − 5)"],
      [V({ k: 3, p: 2, q: 1 }), "3(2*x* + 1)(2*x* − 1)"],
    ];
    for (const [v, want] of cases) {
      expect(factoriseDots.answer(v)).toBe(want);
      expect(factoriseDots.check(v)).toBe(want);
    }
  });

  it("keeps the rules: no common factor before level 5, no square common factor, (+) first", () => {
    expect(factoriseDots.problems(V({ p: 2, q: 4 }), 2).join()).toMatch(/no common factor/);
    expect(factoriseDots.problems(V({ k: 4, q: 3 }), 5).join()).toMatch(/2, 3, 5, 6, 7 or 10/);
    expect(factoriseDots.problems(V({ plusFirst: false }), 1).join()).toMatch(/\(F \+ S\)/);
    expect(expandDots.problems(V({ k: 2 }), 1).join()).toMatch(/Only level 5/);
  });

  it("prints the question, the grid and its help", () => {
    const e = expandDots.card(V({ q: 4, plusFirst: false }), undefined, 1);
    expect(plain(e.items[0]).text).toBe("Expand and simplify (*x* − 4)(*x* + 4)");
    const eg = gridOf(e);
    expect(eg.rows.map((r) => r.map((c) => c.text.trim()))).toEqual([["×", "*x*", "+4"], ["*x*", "*x*^2", "+4*x*"], ["−4", "−4*x*", "−16"]]);
    expect(eg.rows[0].map((c) => c.state)).toEqual(["supplied", "supplied", "supplied"]);
    expect(eg.rows[1].slice(1).map((c) => c.state)).toEqual(["hidden", "hidden"]);
    const frame = gridOf(expandDots.card(V({ q: 4 }), { title: "", items: [], help: "frame" } as unknown as Card, 1));
    expect(frame.rows[0].slice(1).every((c) => c.state === "hidden")).toBe(true);

    const f = factoriseDots.card(V({ numberFirst: true, q: 7 }), undefined, 3);
    expect(plain(f.items[0]).text).toBe("Factorise 49 − *x*^2");
    const fg = gridOf(f);
    expect(fg.rows.map((r) => r.map((c) => c.text.trim()))).toEqual([["×", "7", "−*x*"], ["7", "49", "−7*x*"], ["+*x*", "+7*x*", "−*x*^2"]]);
    expect(fg.rows.map((r) => r.map((c) => c.state))).toEqual([["supplied", "hidden", "hidden"], ["hidden", "supplied", "hidden"], ["hidden", "hidden", "supplied"]]);

    const full = factoriseDots.card(V({ k: 2, q: 5 }), undefined, 5);
    expect(plain(full.items[0]).text).toBe("Factorise fully 2*x*^2 − 50");
    expect(plain(full.items[1]).text).toMatch(/common factor first/);
    expect(gridOf(full).rows.flat().slice(1).every((c) => c.state === "hidden")).toBe(true);
    const part = factoriseDots.card(V({ q: 3 }), { title: "", items: [], form: "part", help: "none" } as unknown as Card, 1);
    expect(plain(part.items[0]).text).toBe("*x*^2 − 9");
    expect(part.items.some((x) => x.type === "table")).toBe(false);
  });

  it("writes every two-letter grid term in alphabetical order, so the middle cells cancel", () => {
    for (const fam of [expandDots, factoriseDots] as QuestionFamily<DotsValues>[]) {
      for (let i = 0; i < 200; i++) {
        const q = makeQuestion(fam, 4, `abc${i}`, { template: { title: "", items: [], help: "full" } as unknown as Card });
        const answers = { title: "", items: [], help: "frame" } as unknown as Card;
        for (const c of [q.card, fam.card(q.values, answers, 4)]) {
          for (const t of gridOf(c).rows.flat().map((x) => x.text.replace(/[\s*^0-9+−-]/g, ""))) {
            expect(t, `${fam.id} ${i}`).toBe([...t].sort().join(""));
          }
        }
      }
    }
    const e = gridOf(expandDots.card(V({ u: "d", w: "c", p: 1, q: 2 }), undefined, 4)).rows.map((r) => r.map((x) => x.text.trim()));
    expect(e[1][2]).toBe("−2*cd*");
    expect(e[2][1]).toBe("+2*cd*");
  });
});
