import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import {
  NP14_BOUNDS, np1405Truncate, np1406Bounds, np1407ErrorInterval, np1408Fit, np1408Totals, truncByDigits, truncByLine,
  type BoundsValues, type FitValues, type IntervalValues, type TotalValues,
} from "./np14-bounds";
import { cardFit } from "./family-fit";
import { labelKey } from "../../../number-line-core/src/index";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const d = (s: string) => { const [w, f = ""] = s.split("."); return { m: Number(w + f), dp: f.length }; };
// [family, fewest distinct questions a level (of 3,000), highest share of one answer].
const FAMILIES: [QuestionFamily<unknown>, number[], number][] = [
  [np1405Truncate as QuestionFamily<unknown>, [2400, 2400, 2500, 2400], 0.04],
  [np1406Bounds as QuestionFamily<unknown>, [600, 130, 190, 850, 320], 0.04],
  [np1407ErrorInterval as QuestionFamily<unknown>, [260, 750, 800, 1000], 0.02],
  [np1408Fit as QuestionFamily<unknown>, [1100, 1100, 600], 0.08],
  [np1408Totals as QuestionFamily<unknown>, [380, 550, 1900], 0.03],
];
const TEMPLATES: Card[] = [
  ...(["full", "frame", "none"] as const).flatMap((help) => (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card)),
  { title: "", items: [], help: "none", starter: true } as unknown as Card,
];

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
        expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|Infinity|—|\d\.\d*0000\d/);
      }
    }
  }, 300_000);

  it("help, form and starter never change the question or its answer", () => {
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

describe("NP14.05 to NP14.08: hand-worked answers (the lessons' own questions)", () => {
  it("has five families with NP14 ids", () => {
    expect(NP14_BOUNDS.map((f) => f.id)).toEqual(["np14.05-truncate", "np14.06-bounds", "np14.07-error-interval", "np14.08-fit", "np14.08-totals"]);
  });

  it("truncates by cutting digits and by the number line", () => {
    const cases: [string, number, string][] = [["742", 1, "740"], ["2681", 2, "2600"], ["9.47", 0, "9"], ["6.358", -1, "6.3"], ["12.6874", -2, "12.68"], ["3.97", -1, "3.9"]];
    for (const [s, p, want] of cases) {
      expect(truncByDigits(s, p)).toBe(want);
      expect(truncByLine(d(s), p)).toBe(want);
    }
    expect(np1405Truncate.answer({ n: d("3591"), to: 1, sf: true })).toBe("3000");
    expect(np1405Truncate.answer({ n: d("0.0589"), to: 1, sf: true })).toBe("0.05");
    expect(np1405Truncate.check({ n: d("17465"), to: 3, sf: true })).toBe("17 400");
    expect(np1405Truncate.check({ n: d("0.07386"), to: 2, sf: true })).toBe("0.073");
    expect(np1405Truncate.answer({ n: d("62.87"), to: 2, sf: true })).toBe("62");
  });

  it("minimum and maximum: half a unit down and up", () => {
    const b = (T: string, acc: BoundsValues["acc"], ctx = "number"): BoundsValues => ({ T: d(T), acc, ctx });
    const u = (n: string) => ({ kind: "unit" as const, u: d(n) });
    for (const [v, want] of [
      [b("40", u("10"), "lengthCm"), "35 cm, 45 cm"], [b("60", u("5"), "heightCm"), "57.5 cm, 62.5 cm"], [b("26000", u("1000"), "distanceM"), "25 500 m, 26 500 m"],
      [b("4100", u("50"), "weightKg"), "4075 kg, 4125 kg"], [b("12", u("1"), "massKg"), "11.5 kg, 12.5 kg"], [b("2.0", { kind: "dp", d: 1 }, "massKg"), "1.95 kg, 2.05 kg"],
      [b("8.36", { kind: "dp", d: 2 }, "lengthM"), "8.355 m, 8.365 m"], [b("0.08", { kind: "sf", s: 1 }), "0.075, 0.085"], [b("3700", { kind: "sf", s: 2 }, "distanceM"), "3650 m, 3750 m"],
      [b("30", { kind: "sf", s: 1 }), "25, 35"],
    ] as [BoundsValues, string][]) {
      expect(np1406Bounds.answer(v)).toBe(want);
      expect(np1406Bounds.check(v)).toBe(want);
    }
    expect(np1406Bounds.problems(b("1000", { kind: "sf", s: 1 }), 5).join()).toMatch(/power of ten/);
  });

  it("error intervals: rounded in the middle, truncated at the bottom", () => {
    const i = (T: string, acc: IntervalValues["acc"], how: IntervalValues["how"], letter = "x"): IntervalValues => ({ T: d(T), acc, how, letter, name: "Mo" });
    for (const [v, want] of [
      [i("50", { kind: "unit", u: d("10") }, "round"), "45 ≤ x < 55"], [i("0.73", { kind: "sf", s: 2 }, "round", "t"), "0.725 ≤ t < 0.735"],
      [i("3800", { kind: "sf", s: 2 }, "round", "m"), "3750 ≤ m < 3850"], [i("5.3", { kind: "dp", d: 1 }, "trunc"), "5.3 ≤ x < 5.4"],
      [i("17", { kind: "unit", u: d("1") }, "trunc"), "17 ≤ x < 18"], [i("0.48", { kind: "sf", s: 2 }, "trunc", "w"), "0.48 ≤ w < 0.49"],
      [i("350", { kind: "unit", u: d("10") }, "trunc"), "350 ≤ x < 360"], [i("12.7", { kind: "dp", d: 1 }, "display", "y"), "12.7 ≤ y < 12.8"],
      [i("8.3", { kind: "dp", d: 1 }, "display", "y"), "8.3 ≤ y < 8.4"],
    ] as [IntervalValues, string][]) {
      expect(np1407ErrorInterval.answer(v)).toBe(want);
      expect(np1407ErrorInterval.check(v)).toBe(want);
    }
  });

  it("will it fit: the space's lower bound or the item's upper bound", () => {
    const f = (ctx: string, side: FitValues["side"], R: string, u: string | null, E: string): FitValues => ({ ctx, side, R: d(R), acc: u ? { kind: "unit", u: d(u) } : { kind: "dp", d: 1 }, E: d(E), name: "Ali" });
    for (const [v, want] of [
      [f("shelf", "space", "90", "10", "84"), "85 cm, yes"], [f("gap", "item", "84", "1", "84.4"), "84.5 cm, no"], [f("bridge", "space", "4", "1", "3.6"), "3.5 m, no"],
      [f("lift", "item", "500", "10", "510"), "505 kg, yes"], [f("door", "space", "1.9", null, "1.86"), "1.85 m, no"], [f("trailer", "space", "1500", "100", "1440"), "1450 kg, yes"],
    ] as [FitValues, string][]) {
      expect(np1408Fit.answer(v)).toBe(want);
      expect(np1408Fit.check(v)).toBe(want);
    }
  });

  it("least and greatest totals: copies and two amounts", () => {
    const t = (ctx: string, A: string, B: string | null, n: number, u: string | null): TotalValues => ({ ctx, A: d(A), B: B ? d(B) : null, n, acc: u ? { kind: "unit", u: d(u) } : { kind: "dp", d: 1 } });
    for (const [v, want] of [
      [t("bags", "10", null, 4, "1"), "38 kg, 42 kg"], [t("planks", "2.5", null, 6, null), "14.7 m, 15.3 m"], [t("pipes", "40", "70", 2, "10"), "100 cm, 120 cm"],
      [t("parcels", "1.2", null, 3, null), "3.45 kg, 3.75 kg"], [t("tiles", "30", null, 10, "1"), "295 cm, 305 cm"], [t("jars", "250", "400", 2, "10"), "640 g, 660 g"],
    ] as [TotalValues, string][]) {
      expect(np1408Totals.answer(v)).toBe(want);
      expect(np1408Totals.check(v)).toBe(want);
    }
  });
});

type LineSpec = { markers?: { value: string }[]; solution?: { kind: string; lower: string; upper: string }; teaching?: { solutionVisible?: boolean; labels: Record<string, string> } };
const lineOf = (card: Card) => (card.items.find((i) => i.type === "diagram") as unknown as { diagram: { tool: string; spec: LineSpec } } | undefined)?.diagram;
const tpl = (help: string) => ({ title: "", items: [], help }) as unknown as Card;

describe("NP14.05 to NP14.08: number lines never give the answer away", () => {
  it("every picture is the number line tool's; help none draws none", () => {
    for (const fam of NP14_BOUNDS as unknown as QuestionFamily<unknown>[])
      for (const l of fam.levels) {
        const full = makeQuestion(fam, l.level, "pic", { template: tpl("full") });
        const line = lineOf(full.card);
        if (line) expect(line.tool).toBe("number-line");
        expect(lineOf(makeQuestion(fam, l.level, "pic", { template: tpl("none") }).card)).toBeUndefined();
      }
  });
  it("truncating: the frame blanks the two points either side", () => {
    const q = makeQuestion(np1405Truncate, 1, "f1", { template: tpl("frame") });
    expect(Object.values(lineOf(q.card)!.spec.teaching!.labels)).toEqual(["answer-line", "answer-line"]);
  });
  it("bounds: the bounds are blanks, never printed on the pupil copy", () => {
    const q = makeQuestion(np1406Bounds, 1, "f2", { template: tpl("full") });
    const v = q.values as BoundsValues;
    const [lo, hi] = q.answer.split(", ").map((s) => s.replace(/[^\d.]/g, ""));
    const labels = lineOf(q.card)!.spec.teaching!.labels;
    expect(Object.keys(labels)).toHaveLength(2);
    expect(Object.values(labels)).toEqual(["answer-line", "answer-line"]);
    expect(Number(lo)).toBeLessThan(v.T.m / 10 ** v.T.dp);
    expect(Number(hi)).toBeGreaterThan(v.T.m / 10 ** v.T.dp);
  });
  it("error intervals: the interval is a hidden solution, ● at the lower bound and ○ at the upper", () => {
    for (const level of [1, 3]) {
      const q = makeQuestion(np1407ErrorInterval, level, "f3", { template: tpl("full") });
      const spec = lineOf(q.card)!.spec;
      expect(spec.teaching!.solutionVisible).toBe(false);
      expect(spec.solution).toMatchObject({ kind: "interval", lowerIncluded: true, upperIncluded: false });
    }
  });

});

const cardText = (card: Card) => card.items.filter((i) => i.type === "text").map((i) => (i as unknown as { text: string }).text).join(" ");
const num = (s: string) => Number(s.replace(/[^\d.]/g, ""));

describe("NP14.05 to NP14.08: fixes after the sign-off review (13 Dec 2026)", () => {
  it("truncating: both labelled points are blanks in every help, so the truncated value is never printed", () => {
    for (const help of ["full", "frame"])
      for (const level of [1, 2, 3, 4])
        for (let i = 0; i < 10; i++) {
          const q = makeQuestion(np1405Truncate, level, `t${i}`, { template: tpl(help) });
          const labels = lineOf(q.card)!.spec.teaching!.labels;
          expect(Object.values(labels)).toEqual(["answer-line", "answer-line"]);
          expect(labels[labelKey(q.answer.replace(/\s/g, ""))]).toBe("answer-line");
        }
  });
  it("bounds: at decimal places and significant figures the unit is not printed (only the given value is labelled)", () => {
    for (const help of ["full", "frame"])
      for (const level of [4, 5])
        for (let i = 0; i < 10; i++) {
          const q = makeQuestion(np1406Bounds, level, `u${i}`, { template: tpl(help) });
          expect(Object.values(lineOf(q.card)!.spec.teaching!.labels)).toEqual(["answer-line", "answer-line", "answer-line", "answer-line"]);
        }
    // Levels 1 to 3 keep the full scaffold: the rounded values either side stay labelled.
    expect(Object.keys(lineOf(makeQuestion(np1406Bounds, 2, "u", { template: tpl("full") }).card)!.spec.teaching!.labels)).toHaveLength(2);
  });
  it("error intervals: the bounds are never printed on the pupil line", () => {
    for (const help of ["full", "frame"])
      for (const level of [1, 2, 3, 4])
        for (let i = 0; i < 10; i++) {
          const q = makeQuestion(np1407ErrorInterval, level, `e${i}`, { template: tpl(help) });
          const labels = lineOf(q.card)!.spec.teaching!.labels;
          const [lo, hi] = q.answer.split(/ ≤ \S+ < /).map((s) => s.replace(/\s/g, ""));
          const v = q.values as IntervalValues;
          expect(labels[labelKey(hi)]).toBe("answer-line");
          if (v.how === "round") expect(labels[labelKey(lo)]).toBe("answer-line");
          if (level === 2 || level === 4) expect(Object.keys(labels).length).toBeGreaterThanOrEqual(3);
        }
  });
  it("error intervals: the display stem ends in a full stop and says 'begins'", () => {
    const q = makeQuestion(np1407ErrorInterval, 4, "d1", { template: tpl("full") });
    expect(cardText(q.card)).toMatch(/calculator\sdisplay\sbegins\s\d+\.\d+\.\sComplete/);
    expect(cardText(q.card)).not.toMatch(/began/);
  });
  it("will it fit: believable sizes (vans 2-3 m, lorries 3.5-4.9 m, people 1.40-1.90 m, doors 1.90-2.10 m)", () => {
    let vans = 0, lorries = 0, doors = 0;
    for (const level of [1, 2, 3])
      for (let i = 0; i < 400; i++) {
        const q = makeQuestion(np1408Fit, level, `b${i}`);
        const v = q.values as FitValues, t = cardText(q.card);
        const item = num(String(v.side === "space" ? v.E.m / 10 ** v.E.dp : v.R.m / 10 ** v.R.dp));
        const space = v.side === "space" ? v.R.m / 10 ** v.R.dp : v.E.m / 10 ** v.E.dp;
        if (v.ctx === "bridge") {
          if (item < 3.5) { vans++; expect(item).toBeGreaterThanOrEqual(2); expect(item).toBeLessThanOrEqual(3); expect(t).toMatch(/\bvan\b/); expect(t).not.toMatch(/lorry/); }
          else { lorries++; expect(item).toBeLessThanOrEqual(4.9); expect(t).toMatch(/\blorry\b/); expect(t).not.toMatch(/\bvan\b/); }
        }
        if (v.ctx === "door") {
          doors++;
          expect(item).toBeGreaterThanOrEqual(1.4); expect(item).toBeLessThanOrEqual(1.9);
          expect(space).toBeGreaterThanOrEqual(1.9); expect(space).toBeLessThanOrEqual(2.1);
        }
      }
    expect(vans).toBeGreaterThan(0); expect(lorries).toBeGreaterThan(0); expect(doors).toBeGreaterThan(0);
    const bad: FitValues = { ctx: "bridge", side: "space", R: d("6"), acc: { kind: "unit", u: d("1") }, E: d("5.7"), name: "Ali" };
    expect(np1408Fit.problems(bad, 1).join()).toMatch(/lorry/);
    const tall: FitValues = { ctx: "door", side: "item", R: d("2.2"), acc: { kind: "dp", d: 1 }, E: d("2.21"), name: "Ben" };
    expect(np1408Fit.problems(tall, 3).join()).toMatch(/person/);
  });
  it("totals: level 3 never prints the bounds of an amount", () => {
    for (const help of ["full", "frame"])
      for (let i = 0; i < 20; i++) {
        const q = makeQuestion(np1408Totals, 3, `h${i}`, { template: tpl(help) });
        expect(cardText(q.card)).not.toMatch(/Hint|bounds of \d/);
      }
  });
});
