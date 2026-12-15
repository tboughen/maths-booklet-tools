import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { areaRoute, DENSITY_VOLUMES, MATERIALS_8, NP12_PROBLEMS, np1207Density, np1208Pressure, OBJECTS_8, readBack, volumeRoute } from "./np12-problems";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
type Fam = QuestionFamily<unknown>;
// [family, fewest distinct questions a level from 3,000 seeds (keys are the maths only), highest share of one answer]
// (np12.08 level 3's key is the area alone, the answer, so a set never asks for the same area twice: 49 areas.)
const FAMILIES: [Fam, number[], number][] = [
  [np1207Density as Fam, [100, 200, 150], 0.12],
  [np1208Pressure as Fam, [150, 200, 45], 0.14],
];
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).flatMap((help) =>
  (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card),
);
const tpl = (help: string, form = "card") => ({ title: "", items: [], help, form }) as unknown as Card;
type Spec = { headings: { text: string; italic: boolean; hidden?: boolean }[]; table: string[][]; steps: string[]; answerOnly?: boolean };
const tables = (card: Card) =>
  card.items.filter((i) => (i as unknown as { type: string; diagram?: { tool: string } }).type === "diagram")
    .map((i) => (i as unknown as { diagram: { tool: string; spec: Spec } }).diagram)
    .filter((d) => d.tool === "ratio-table").map((d) => d.spec);
const texts = (card: Card) => card.items.filter((i) => i.type === "text").map((i) => (i as unknown as { text: string }).text).join(" ");
const shown = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");
const UNITS = / (g\/cm³|N\/m²|cm³|m²|g|N)$/;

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

  it("30 cards in every help and form are valid, hide their answers and fit at printed size", () => {
    for (let i = 0; i < 30; i++) {
      for (const template of TEMPLATES) {
        const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
        const p = cardSchema.safeParse(q.card);
        expect(p.success, JSON.stringify([q.card, p.error?.issues])).toBe(true);
        expect(cardFit(q.card, fam.columns ?? 2).issues, JSON.stringify(q.card)).toEqual([]);
        const json = JSON.stringify(q.card);
        expect(json).not.toMatch(/NaN|undefined|Infinity|\d\.\d*0000\d|99999/);
        expect(json).not.toMatch(/point move|decimal point|triangle/i);
        const last = q.card.items.at(-1) as unknown as { type: string; answer: string };
        expect(last).toMatchObject({ type: "answerLine", answer: q.answer.replace(UNITS, "") });
        // The answer is never printed in the question's text.
        expect(shown(texts(q.card))).not.toContain(` ${shown(q.answer)}`);
      }
    }
  }, 300_000);

  it("help and form never change the question, its key or its answer", () => {
    for (let i = 0; i < 20; i++) {
      const level = 1 + (i % fam.levels.length);
      const made = TEMPLATES.map((template) => makeQuestion(fam, level, `same${i}`, { template }));
      expect(new Set(made.map((q) => fam.key(q.values))).size).toBe(1);
      expect(new Set(made.map((q) => q.answer)).size).toBe(1);
      expect(makeQuestion(fam, level, `same${i}`).card).toEqual(makeQuestion(fam, level, `same${i}`, { template: tpl("full") }).card);
    }
  });

  it("ratio tables: upright unit headings, friendly steps, never × or ÷ 1; frame hides every number; none on the answers copy only", () => {
    for (const l of fam.levels) {
      for (let i = 0; i < 200; i++) {
        const full = makeQuestion(fam, l.level, `r${i}`);
        const [s] = tables(full.card);
        expect(s.headings.every((hd) => hd.italic === false && !hd.hidden)).toBe(true);
        for (const st of s.steps) { expect(st).not.toMatch(/[÷×] 1\]$/); expect(st).toMatch(/^\[[÷×] \d+(\.\d)?\]$/); }
        expect(s.answerOnly).toBeUndefined();
        // Level 1 always divides or multiplies by a whole number to reach 1.
        if (l.level === 1) expect(s.steps[0]).toMatch(/^\[[÷×] \d+\]$/);
        // Every cell fits the ratio-table tool (at most 1 000 000).
        for (const c of s.table.flat()) expect(Number(c.replace(/[[\]]/g, ""))).toBeLessThanOrEqual(1_000_000);
        for (const f of tables(makeQuestion(fam, l.level, `r${i}`, { template: tpl("frame") }).card)) {
          for (const c of [...f.table.flat(), ...f.steps]) expect(c === "" || /^\[.*\]$/.test(c)).toBe(true);
        }
        for (const n of tables(makeQuestion(fam, l.level, `r${i}`, { template: tpl("none") }).card)) expect(n.answerOnly).toBe(true);
        // Units stay with their numbers: no plain space between a number and a unit.
        expect(texts(full.card)).not.toMatch(/\d (?:g\/cm³|N\/m²|cm³|m²|g|N)(?![\w/])/);
      }
    }
  }, 300_000);

  it("part form leaves out the instruction; card form ends with it", () => {
    for (const l of fam.levels) {
      const first = (c: Card) => shown((c.items[0] as unknown as { text: string }).text);
      const whole = first(makeQuestion(fam, l.level, "form").card);
      const part = first(makeQuestion(fam, l.level, "form", { template: tpl("full", "part") }).card);
      expect(whole.startsWith(part)).toBe(true);
      expect(part.length).toBeLessThan(whole.length);
      expect(whole).toMatch(/\.$/);
    }
  });

  it("a set of 6 repeats nothing and next-door answers differ; review (10) and blind (5) sheets repeat nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
    for (let i = 1; i < set.length; i++) expect(set[i].answer).not.toBe(set[i - 1].answer);
    for (const l of fam.levels)
      for (const [prefix, per] of [["sheet", 10], ["blind", 5]] as const) {
        const keys = Array.from({ length: per }, (_, i) => fam.key(makeQuestion(fam, l.level, `${prefix}-${l.level}-${i + 1}`).values));
        expect(new Set(keys).size).toBe(per);
      }
  });

  it("refuses an unknown help or form", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: tpl("some") })).toThrow();
    expect(() => makeQuestion(fam, 1, "x", { template: tpl("full", "list") })).toThrow();
  });
});

const values = <V>(fam: QuestionFamily<V>, level: number, n = 1000) => Array.from({ length: n }, (_, i) => makeQuestion(fam, level, `v${level}-${i}`).values);
const mat = (name: string) => MATERIALS_8.findIndex(([n]) => n === name);
const obj = (name: string) => OBJECTS_8.findIndex(([n]) => n === name);

describe("np12.07-density", () => {
  it("has the two NP12 problem families in order", () => {
    expect(NP12_PROBLEMS.map((f) => f.id)).toEqual(["np12.07-density", "np12.08-pressure"]);
  });

  it("hand-worked answers", () => {
    // Glass: 25 g in 10 cm³, ÷ 10: 2.5 g/cm³ (Edexcel Nov 2023 1F Q25 is 27 g in 10 cm³).
    const one = { mode: "density" as const, mat: mat("glass"), vol: 10 };
    expect(np1207Density.problems(one, 1)).toEqual([]);
    expect(np1207Density.answer(one)).toBe("2.5 g/cm³");
    expect(np1207Density.check(one)).toBe("2.5 g/cm³");
    // Aluminium: 1 cm³ is 2.7 g, × 8: 21.6 g.
    const two = { mode: "mass" as const, mat: mat("aluminium"), vol: 8 };
    expect(np1207Density.problems(two, 2)).toEqual([]);
    expect(np1207Density.answer(two)).toBe("21.6 g");
    expect(np1207Density.check(two)).toBe("21.6 g");
    // Iron: 237 g at 7.9 g/cm³: × 10 is 79 g, × 3 is 237 g, so 30 cm³.
    const three = { mode: "volume" as const, mat: mat("iron"), vol: 30 };
    expect(np1207Density.problems(three, 3)).toEqual([]);
    expect(volumeRoute(30)).toEqual({ via: 10, steps: ["× 10", "× 3"] });
    expect(np1207Density.answer(three)).toBe("30 cm³");
    expect(np1207Density.check(three)).toBe("30 cm³");
    const q = makeQuestion(np1207Density, 3, "x");
    expect(shown(texts(q.card))).toMatch(/has a mass of [\d.]+ g\. Work out the volume of the (block|bar|piece)\./);
  });

  it("refuses an unfriendly volume, a tiny piece and one too heavy to hold", () => {
    expect(np1207Density.problems({ mode: "density", mat: mat("aluminium"), vol: 25 }, 1)).toContain("The volume is a friendly one for the level.");
    expect(np1207Density.problems({ mode: "mass", mat: mat("pine"), vol: 2 }, 2)).toContain("The piece has a mass of at least 5 g.");
    expect(np1207Density.problems({ mode: "mass", mat: mat("platinum"), vol: 500 }, 2)).toContain("A piece a pupil could hold: at most 5 kg.");
  });

  it("real materials, friendly volumes, masses 5 g to 5 kg, answers whole or one decimal place", () => {
    for (const level of [1, 2, 3]) {
      const names = new Set<string>();
      for (const v of values(np1207Density, level)) {
        expect(DENSITY_VOLUMES[level - 1]).toContain(v.vol);
        const answer = np1207Density.answer(v).split(" ")[0];
        expect(answer).toMatch(/^[\d\u00a0]+(\.\d)?$/);
        const m = readBack(np1207Density.answer({ ...v, mode: "mass" }));
        expect(m.n / m.d).toBeGreaterThanOrEqual(5);
        expect(m.n / m.d).toBeLessThanOrEqual(5000);
        names.add(MATERIALS_8[v.mat][0]);
      }
      expect(names.size).toBeGreaterThanOrEqual(15);
    }
  });
});

describe("np12.08-pressure", () => {
  it("hand-worked answers", () => {
    // Edexcel Nov 2022 1F Q25: a storage tank, 10 000 N on a 4 m by 2 m base: 8 m², ÷ 8: 1250 N/m².
    const tank = { mode: "pressure" as const, thing: obj("A storage tank"), p: 1250, a: 800 };
    expect(np1208Pressure.problems(tank, 1)).toEqual([]);
    expect(shown(np1208Pressure.answer(tank))).toBe("1250 N/m²");
    expect(np1208Pressure.check(tank)).toBe("1250 N/m²");
    expect(shown(np1208Pressure.answer({ ...tank, mode: "force" }))).toBe("10 000 N");
    // A person: 700 N on 0.05 m², × 20 to 1 m²: 14 000 N/m².
    const person = { mode: "pressure" as const, thing: obj("A person"), p: 14_000, a: 5 };
    expect(np1208Pressure.problems(person, 1)).toEqual([]);
    expect(shown(np1208Pressure.check(person))).toBe("14 000 N/m²");
    // A fridge: 2000 N/m² on 0.25 m², ÷ 4: 500 N.
    const fridge = { mode: "force" as const, thing: obj("A fridge"), p: 2000, a: 25 };
    expect(np1208Pressure.problems(fridge, 2)).toEqual([]);
    expect(np1208Pressure.answer(fridge)).toBe("500 N");
    expect(np1208Pressure.check(fridge)).toBe("500 N");
    // A shipping container: 30 000 N at 2000 N/m²: × 15, so 15 m².
    const box = { mode: "area" as const, thing: obj("A shipping container"), p: 2000, a: 1500 };
    expect(np1208Pressure.problems(box, 3)).toEqual([]);
    expect(np1208Pressure.answer(box)).toBe("15 m²");
    expect(np1208Pressure.check(box)).toBe("15 m²");
    expect(areaRoute(1500)).toEqual({ via: false, steps: ["× 15"] });
    // A wardrobe: 1200 N at 2000 N/m²: through 0.1 m² (÷ 10 is 200 N), then × 6: 0.6 m².
    const w = { mode: "area" as const, thing: obj("A wardrobe"), p: 2000, a: 60 };
    expect(np1208Pressure.problems(w, 3)).toEqual([]);
    expect(np1208Pressure.check(w)).toBe("0.6 m²");
    expect(areaRoute(60)).toEqual({ via: true, steps: ["÷ 10", "× 6"] });
    const [s] = tables(np1208Pressure.card(w));
    expect(s.table).toEqual([["1", "2000"], ["0.1", "[200]"], ["[0.6]", "1200"]]);
    expect(s.steps).toEqual(["[÷ 10]", "[× 6]"]);
    // 0.1, 0.2 and 0.5 m² stay one step (÷ 10, ÷ 5, ÷ 2), as do whole areas.
    expect([10, 20, 50, 300].map((a) => areaRoute(a).steps)).toEqual([["÷ 10"], ["÷ 5"], ["÷ 2"], ["× 3"]]);
  });

  it("level 3: every one-decimal area other than 0.1, 0.2 and 0.5 m² goes through 0.1 m², its force blank", () => {
    let via = 0;
    for (const v of values(np1208Pressure, 3, 600)) {
      const route = areaRoute(v.a);
      const oneDp = v.a % 100 !== 0 && ![10, 20, 50].includes(v.a);
      expect(route.via).toBe(oneDp);
      if (route.via) {
        via++;
        const [t] = tables(np1208Pressure.card(v));
        expect(t.table[1][0]).toBe("0.1");
        expect(t.table[1][1]).toMatch(/^\[[\d\u00a0]+\]$/);
        expect(t.steps).toEqual(["[÷ 10]", `[× ${v.a / 10}]`]);
      }
    }
    expect(via).toBeGreaterThan(100);
  });

  it("level 1: household objects use 0.2, 0.25 and whole areas, so × 2 from 0.5 m² is not the usual step", () => {
    const household = ["A box", "A crate", "A fridge", "A wardrobe", "A sofa"].map(obj);
    const areas = values(np1208Pressure, 1, 3000).filter((v) => household.includes(v.thing)).map((v) => v.a);
    const share = (a: number) => areas.filter((x) => x === a).length / areas.length;
    expect(share(50)).toBeLessThan(0.35);
    for (const a of [20, 25]) expect(share(a)).toBeGreaterThan(0.15);
    expect(areas.filter((a) => a >= 200).length / areas.length).toBeGreaterThan(0.05);
  });

  it("review (10) and blind (5) sheets never ask about the same object with the same answer; level 3 never repeats an answer", () => {
    for (const level of [1, 2, 3])
      for (const [prefix, per] of [["sheet", 10], ["blind", 5]] as const) {
        const qs = Array.from({ length: per }, (_, i) => makeQuestion(np1208Pressure, level, `${prefix}-${level}-${i + 1}`));
        expect(new Set(qs.map((q) => `${q.values.thing}|${q.answer}`)).size).toBe(per);
        if (level === 3) expect(new Set(qs.map((q) => q.answer)).size).toBe(per);
      }
  });

  it("refuses an area of 1 m², an unfriendly level 1 area and a level 3 area past one decimal place", () => {
    expect(np1208Pressure.problems({ mode: "pressure", thing: obj("A box"), p: 1000, a: 30 }, 1)).toContain("The area is believable for the object and friendly for the level.");
    expect(np1208Pressure.problems({ mode: "area", thing: obj("A box"), p: 2000, a: 25 }, 3)).toContain("The area is whole or has one decimal place.");
  });

  it("forces, areas and pressures stay believable for each object", () => {
    for (const level of [1, 2, 3]) {
      const things = new Set<string>();
      for (const v of values(np1208Pressure, level)) {
        const [name, , flo, fhi, areas, plo, phi] = OBJECTS_8[v.thing];
        const f = (v.p * v.a) / 100;
        expect(f).toBeGreaterThanOrEqual(flo);
        expect(f).toBeLessThanOrEqual(fhi);
        expect(areas as readonly number[]).toContain(v.a);
        expect(v.p).toBeGreaterThanOrEqual(plo);
        expect(v.p).toBeLessThanOrEqual(phi);
        things.add(name);
      }
      expect(things.size).toBeGreaterThanOrEqual(level === 3 ? 10 : 11);
    }
  });
});
