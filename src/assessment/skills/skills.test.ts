import { describe, expect, it } from "vitest";
import { parseSkillSets, type SkillSet } from "./model";
import { defaultPlan, fitSheet, isAbsent, pick, sheetResource, skillLabels, startLevel, withExclusions } from "./compose";

// An invented two-part assessment with three small skills (the real banks live in the private question bank).
const card = (title: string) => ({ title, items: [{ type: "text", text: `Work out ${title}.` }, { type: "answerLine", prefix: "", suffix: "", answer: "1", inline: false }] });
const cards = (code: string) => (["1", "1", "2", "2", "3", "3", "4", "P", "S", "S"] as const).map((l, i) => ({ level: (/\d/.test(l) ? Number(l) : l) as 1, card: card(`${code} ${l}.${i}`) }));
const file = {
  schema: "mathsdock-skill-sheets", version: 1,
  sets: [{
    id: "demo", name: "Demo test", year: 8, title: "Demo test follow-up",
    parts: [{ label: "Q1", max: 1, codes: ["U1"] }, { label: "Q2a", max: 2, codes: ["U2"] }, { label: "Q2b", max: 1, codes: ["U2"] }, { label: "Q3", max: 3, codes: ["U3"] }],
    instructions: ["Side one.", "Side two."],
    skills: [
      { code: "A", title: "Adding", pupilCodes: "M1", sparx: ["U1"], paper: ["Q1"], start: [{ level: 1, all: [["Q1", 1]] }], cards: cards("A") },
      { code: "B", title: "Bonds", pupilCodes: "M2", sparx: ["U2"], paper: ["Q2a", "Q2b"], start: [{ level: 1, all: [["Q2a", 1], ["Q2b", 1]] }, { level: 2, any: [["Q2a", 2], ["Q2b", 1]] }, { level: 4, all: [["Q2a", 3]] }], cards: cards("B") },
      { code: "C", title: "Counting", pupilCodes: "M3", sparx: ["U3"], paper: ["Q3"], start: [{ level: 1, all: [["Q3", 1]] }, { level: 3, all: [["Q3", 3]] }], cards: cards("C") },
      { code: "D", title: "Dividing", pupilCodes: "M4", sparx: ["U3"], paper: ["Q3"], start: [], cards: cards("D") },
    ],
  }],
};
const set = (): SkillSet => parseSkillSets(structuredClone(file))[0];

describe("skill sheets", () => {
  it("reads a bank and refuses a broken one with a specific message", () => {
    expect(set().skills).toHaveLength(4);
    const bad = structuredClone(file); bad.sets[0].skills[0].paper = ["Q9"];
    expect(() => parseSkillSets(bad)).toThrow(/Adding names Q9/);
    expect(() => parseSkillSets({ schema: "other" })).toThrow(/unknown file type/);
  });
  it("starts each skill at the first rule that passes, and missing marks count as none", () => {
    const [, b, c] = set().skills;
    expect(startLevel(b, { Q2a: 0, Q2b: 0 })).toBe(1);
    expect(startLevel(b, { Q2a: 1, Q2b: 1 })).toBe(2);
    expect(startLevel(b, { Q2a: 2, Q2b: 1 })).toBe(4);
    expect(startLevel(c, { Q3: 3 })).toBe("S");
    expect(startLevel(c, { Q3: null })).toBe(1);
  });
  it("chooses the three skills with most marks lost, leaves out excluded skills and treats blank rows as absent", () => {
    const s = set(), scores = { Q1: 1, Q2a: 0, Q2b: 0, Q3: 2 };
    expect(defaultPlan(s, scores)).toEqual([{ code: "B", level: 1 }, { code: "C", level: 3 }, { code: "D", level: "S" }]);
    expect(defaultPlan(s, scores, ["B"]).map((p) => p.code)).toEqual(["C", "D", "A"]);
    // A skill with no recorded mark is not chosen: there is no evidence either way.
    expect(defaultPlan(s, { Q1: 0, Q2a: null, Q2b: null, Q3: 3 }).map((p) => p.code)).toEqual(["A", "C", "D"]);
    expect(isAbsent(s, { Q1: null, Q2a: null, Q2b: null, Q3: null })).toBe(true);
    expect(isAbsent(s, { Q1: 0, Q2a: null, Q2b: null, Q3: null })).toBe(false);
  });
  it("uses the two-level window", () => {
    const b = set().skills[1], t = (x: { card: Record<string, unknown> }[]) => x.map((c) => c.card.title);
    expect(pick(b, 1, 6, 6).map(t)).toEqual([["B 1.0", "B 1.1"], ["B 2.2", "B 2.3", "B 3.4", "B 3.5", "B 4.6", "B P.7"]]);
    expect(pick(b, 3, 6, 1).map(t)).toEqual([["B 3.4", "B 3.5"], ["B 4.6"]]);
    expect(pick(b, 4, 6, 6).map(t)).toEqual([["B 4.6"], ["B P.7", "B S.8", "B S.9"]]);
    expect(pick(b, "S", 6, 6).map(t)).toEqual([["B S.8"], ["B S.9"]]);
  });
  it("builds a valid two-sided A3 sheet that fits, headed with the student label", () => {
    const s = set(), plan = defaultPlan(s, { Q1: 0, Q2a: 0, Q2b: 0, Q3: 0 });
    const { resource, problems } = fitSheet(s, "Student 07", plan);
    expect(problems).toEqual([]);
    expect(resource.document.title).toBe("Student 07");
    expect(resource.document.code).toBe("Student-07");
    expect(resource.document.sides[0].columns.map((c) => c.heading)).toEqual(["Adding: Level 1", "Bonds: Level 1", "Counting: Level 1"]);
    expect(resource.document.sides[1].columns.map((c) => c.heading)).toEqual(["Adding: Level 2", "Bonds: Level 2", "Counting: Level 2"]);
    expect(resource.document.objective).toBe("Demo test follow-up. Your Sparx codes: Adding M1; Bonds M2; Counting M3");
    // Budgets cap each column, so a smaller budget gives fewer cards.
    expect(sheetResource(s, "x", plan, [[1, 1, 1], [1, 1, 1]]).document.sides[1].columns[0].cards).toHaveLength(1);
  });
  it("labels students from the row order only when the marks had no identifiers", () => {
    const pupils = [{ key: "a", identifier: "S001", scores: {}, profile: {} }, { key: "b", identifier: "S002", scores: {}, profile: {} }];
    expect(skillLabels(set(), pupils, true).map((p) => p.label)).toEqual(["Student 01", "Student 02"]);
    expect(skillLabels(set(), pupils, false).map((p) => p.label)).toEqual(["S001", "S002"]);
  });
  it("reads marks whose part labels the import wrote in capitals", () => {
    const pupils = [{ key: "a", identifier: "S001", scores: { Q1: 1, Q2A: 2, Q2B: null }, profile: {} }];
    expect(skillLabels(set(), pupils, true)[0].scores).toEqual({ Q1: 1, Q2a: 2, Q2b: null, Q3: null });
  });
  it("lays out sheets with one or two skills on matching column layouts", () => {
    const s = set();
    for (const n of [1, 2]) {
      const plan = defaultPlan(s, { Q1: 0, Q2a: 0, Q2b: 0, Q3: 0 }).slice(0, n);
      const { resource, problems } = fitSheet(s, "Student 01", plan);
      expect(problems).toEqual([]);
      expect(resource.document.sides.map((d) => d.columns.length)).toEqual([n, n]);
    }
    expect(() => fitSheet(s, "Student 01", [])).toThrow(/one to three skills/);
  });
  it("fills a stretch side 2 from back-to-the-paper cards when only one stretch card exists, and names what it holds", () => {
    const one = set(); one.skills[1].cards = one.skills[1].cards.filter((c) => c.card.title !== "B S.9");
    const t = (x: { card: Record<string, unknown> }[]) => x.map((c) => c.card.title);
    expect(pick(one.skills[1], "S", 6, 6).map(t)).toEqual([["B S.8"], ["B P.7"]]);
    const s = set(), sheet = sheetResource(s, "x", [{ code: "A", level: 4 }, { code: "B", level: "S" }], [[6, 6], [6, 6]]);
    expect(sheet.document.sides[1].columns.map((c) => c.heading)).toEqual(["Adding: Back to the paper", "Bonds: Stretch"]);
    expect(sheetResource(one, "x", [{ code: "B", level: "S" }], [[6], [6]]).document.sides[1].columns[0].heading).toBe("Bonds: Back to the paper");
  });
  it("keeps a teacher's edits when a whole-class skill is ticked, and brings them back when it is unticked", () => {
    const edited = [{ code: "A", level: 2 as const }, { code: "B", level: 1 as const }, { code: "C", level: 3 as const }];
    const fallback = [{ code: "C", level: 1 as const }, { code: "D", level: "S" as const }, { code: "A", level: 1 as const }];
    expect(withExclusions(edited, fallback, ["B"])).toEqual([{ code: "A", level: 2 }, { code: "C", level: 3 }, { code: "D", level: "S" }]);
    expect(withExclusions(edited, fallback, [])).toEqual(edited);
    expect(withExclusions(undefined, fallback, ["B"])).toEqual(fallback);
  });
  it("matches part labels however the import wrote them", () => {
    const s = set(); s.parts[1].label = "Q2(a)"; s.skills[1].paper = ["Q2(a)", "Q2b"];
    const pupils = [{ key: "a", identifier: "S001", scores: { Q1: 1, Q2A: 2, Q2B: 0 }, profile: {} }];
    expect(skillLabels(s, pupils, true)[0].scores).toEqual({ Q1: 1, "Q2(a)": 2, Q2b: 0, Q3: null });
  });
  it("prints the scaffolded version of a skill's first question only, once a skill", () => {
    const s = set(), b = s.skills[1];
    const help = { title: "B 1.0 with help", items: [{ type: "steps", steps: [{ label: "", text: "Start here." }] }] };
    b.cards[0] = { ...b.cards[0], scaffold: help };
    b.cards[1] = { ...b.cards[1], scaffold: { title: "never used", items: [] } };
    const t = (x: { card: Record<string, unknown> }[]) => x.map((c) => c.card.title);
    expect(pick(b, 1, 6, 6).map(t)).toEqual([["B 1.0 with help", "B 1.1"], ["B 2.2", "B 2.3", "B 3.4", "B 3.5", "B 4.6", "B P.7"]]);
    // A later start level whose first card has no scaffold prints as it is; the bank card itself is unchanged.
    expect(pick(b, 2, 6, 1).map(t)).toEqual([["B 2.2", "B 2.3"], ["B 3.4"]]);
    expect(b.cards[0].card.title).toBe("B 1.0");
    const bad = structuredClone(file) as { sets: { skills: { cards: Record<string, unknown>[] }[] }[] };
    bad.sets[0].skills[0].cards[0].scaffold = "help";
    expect(() => parseSkillSets(bad)).toThrow(/scaffolded card is not a card/);
  });

  it("prints question engine cards with each student's own numbers, the same on every export", async () => {
    const engine = await import("../../../packages/resource-core/src/engine-cards");
    const withEngine = structuredClone(file);
    withEngine.sets[0].skills[1].cards = [1, 1, 2, 2, 3, 3].map((level) => ({ level, engine: { family: "a4.04-multiply-powers", level: Math.min(level, 3) } })) as never;
    const s = parseSkillSets(withEngine)[0];
    const plan = [{ code: "B", level: 1 as const }];
    expect(() => sheetResource(s, "Student 01", plan, [[2], [2]])).toThrow(/question engine has not loaded/);
    const one = sheetResource(s, "Student 01", plan, [[2], [2]], engine);
    const again = sheetResource(s, "Student 01", plan, [[2], [2]], engine);
    const other = sheetResource(s, "Student 02", plan, [[2], [2]], engine);
    const madeOf = (r: typeof one) => r.document.sides.flatMap((side) => side.columns.flatMap((c) => c.cards.map((x) => x.made?.key)));
    expect(madeOf(one).every(Boolean)).toBe(true);
    expect(madeOf(one)).toEqual(madeOf(again));
    expect(madeOf(one)).not.toEqual(madeOf(other));
    expect(new Set(madeOf(one)).size).toBe(madeOf(one).length);
    expect(fitSheet(s, "Student 01", plan, engine).problems).toEqual([]);
    const bad = structuredClone(withEngine); (bad.sets[0].skills[1].cards[0] as unknown as { engine: unknown }).engine = { family: "x" };
    expect(() => parseSkillSets(bad)).toThrow(/engine card needs a family and a level/);
    const scaffolded = structuredClone(withEngine); (scaffolded.sets[0].skills[1].cards[0] as unknown as { scaffold: unknown }).scaffold = card("help");
    expect(() => parseSkillSets(scaffolded)).toThrow(/cannot have a scaffold/);
  });
});
