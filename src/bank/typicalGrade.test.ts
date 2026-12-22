import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { emptyRoute, filterQuestions, gradeQuery, inGradeRange, readGrade, readRoute, routeQuery, verifyCatalogue, type BankCatalogue, type BankQuestion } from "./model";
import { verifyPartPerformance, type PartRecord } from "./partPerformance";
import { gradeEvidence, gradeInRange, gradeLabel, gradeMix, NOVEMBER_GAP, questionGradeText, questionTypicalGrades, readRates, TIER_GRADES, typicalGrade, withTypicalGrades, type GradeTier, type PartTypicalGrade } from "./typicalGrade";

const record = (grades: Record<string, number>, marks = 2): PartRecord => ({ label: "Q1", marks, percentage: 50, ao: 1, common: false, grades });
const higher = (rates: number[]) => record(Object.fromEntries(TIER_GRADES.H.map((g, i) => [String(g), rates[i]])));
const foundation = (rates: number[]) => record(Object.fromEntries(TIER_GRADES.F.map((g, i) => [String(g), rates[i]])));

describe("typical grade from one part's rates", () => {
  it("is the lowest grade with half the marks, with the crossing point for sorting", () => {
    // June 2026 3H Q18: grade 6 students 38.7%, grade 7 63.3%.
    const t = typicalGrade(higher([4.3, 9.7, 20.7, 38.7, 63.3, 85.3, 96]), "H", false)!;
    expect(t).toMatchObject({ grade: 7, value: 6.46, adjusted: false, borrowed: false });
    expect(t.edge).toBeUndefined();
    expect(gradeLabel(t)).toBe("7");
  });

  it("counts exactly half the marks as reaching the grade", () => {
    expect(typicalGrade(higher([10, 30, 50, 70, 80, 90, 95]), "H", false)).toMatchObject({ grade: 5, value: 5 });
  });

  it("adds November's gap back before reading the grade", () => {
    // November 2024 1H Q6: grade 4 students 45.5% become 49.5%, still short (shown as 49%, never 50%); grade 5 is typical.
    const nov = typicalGrade(higher([21.2, 45.5, 70, 83.2, 90.2, 93, 100]), "H", true)!;
    expect(nov).toMatchObject({ grade: 5, adjusted: true });
    expect(nov.rates[4]).toBe(49);
    // A part just under the line in November crosses it once the gap is added back.
    expect(typicalGrade(higher([10, 47, 60, 70, 80, 90, 95]), "H", false)!.grade).toBe(5);
    expect(typicalGrade(higher([10, 47, 60, 70, 80, 90, 95]), "H", true)!.grade).toBe(4);
  });

  it("never lifts a rate past 100%", () => {
    expect(Math.max(...Object.values(typicalGrade(higher([96, 97, 98, 99, 99, 100, 100]), "H", true)!.rates))).toBe(100);
  });

  it("marks the ends of each tier's scale", () => {
    const easy = typicalGrade(higher([60, 70, 80, 90, 95, 98, 99]), "H", false)!;
    expect(easy).toMatchObject({ edge: "below", grade: 3, value: 2.5 });
    expect(gradeLabel(easy)).toBe("3 or below");
    const hard = typicalGrade(higher([0, 1, 2, 5, 10, 20, 40]), "H", false)!;
    expect(hard).toMatchObject({ edge: "above", grade: 10, value: 9.5 });
    expect(gradeLabel(hard)).toBe("Beyond 9");
    expect(gradeLabel(typicalGrade(foundation([70, 80, 90, 95, 98]), "F", false)!)).toBe("1");
    expect(gradeLabel(typicalGrade(foundation([5, 10, 20, 30, 40]), "F", false)!)).toBe("5+");
  });

  it("takes the lowest crossing when a small group's rate dips at a higher grade", () => {
    expect(typicalGrade(higher([10, 55, 45, 70, 80, 90, 95]), "H", false)).toMatchObject({ grade: 4 });
  });

  it("borrows the other tier's figure only at the edge of its own scale", () => {
    const easyOnHigher = higher([70, 80, 90, 95, 97, 98, 99]), onFoundation = foundation([20, 40, 60, 75, 85]);
    expect(typicalGrade(easyOnHigher, "H", false, onFoundation)).toMatchObject({ tier: "F", grade: 3, borrowed: true });
    const hardOnFoundation = foundation([2, 5, 10, 20, 35]), onHigher = higher([10, 20, 30, 45, 60, 80, 90]);
    expect(typicalGrade(hardOnFoundation, "F", false, onHigher)).toMatchObject({ tier: "H", grade: 7, borrowed: true });
    // Inside its own scale a part keeps its own tier's grade.
    expect(typicalGrade(higher([10, 40, 60, 80, 90, 95, 99]), "H", false, onFoundation)).toMatchObject({ tier: "H", grade: 5, borrowed: false });
    // A twin that cannot place it either leaves the edge label.
    expect(typicalGrade(easyOnHigher, "H", false, foundation([60, 70, 80, 90, 95]))).toMatchObject({ tier: "H", edge: "below", borrowed: false });
  });

  it("needs at least two grades, and the tier's end grade before it can say a part is past that end", () => {
    expect(readRates(record({ "9": 80 }), "H", false)).toBeUndefined();
    // A Foundation record with no grade 5 cannot call a part "5+", nor one with no grade 1 "1".
    expect(readRates(record({ "1": 10, "2": 20, "3": 30, "4": 40 }), "F", false)).toBeUndefined();
    expect(readRates(record({ "2": 60, "3": 70, "4": 80, "5": 90 }), "F", false)).toBeUndefined();
    expect(readRates(record({ "1": 10, "2": 20, "3": 60, "4": 80 }), "F", false)).toMatchObject({ grade: 3 });
  });
});

describe("typical grade words and filters", () => {
  const part = (label: string, rates: number[], november = false): PartTypicalGrade => ({ label, marks: 2, typical: typicalGrade(higher(rates), "H", november)! });
  const a = part("3a", [30, 60, 80, 90, 95, 98, 99]), b = part("3b", [2, 5, 15, 40, 70, 90, 97]), top = part("3c", [0, 0, 1, 2, 5, 10, 30]);

  it("names a question's grade or range", () => {
    expect(questionGradeText([a])).toBe("Grade 4");
    expect(questionGradeText([b, a])).toBe("Grades 4 to 7");
    expect(questionGradeText([a, top])).toBe("Grades 4 to 9+");
    expect(questionGradeText([part("3d", [0, 0, 5, 20, 40, 55, 70]), top])).toBe("Grades 8 to 9+");
    expect(questionGradeText([part("3e", [0, 0, 5, 20, 30, 40, 55]), top])).toBe("Grade 9+");
    expect(questionGradeText([top])).toBe("Beyond grade 9");
    expect(questionGradeText([])).toBe("");
  });

  it("gives the evidence a teacher can check", () => {
    expect(gradeEvidence(a)).toBe("Grade 4 students 60%, grade 3 30%");
    expect(gradeEvidence(part("4", [10, 46, 60, 70, 80, 90, 95], true))).toBe("Grade 4 students 50%, grade 3 13% (November, adjusted for the resit cohort)");
    expect(gradeEvidence(top)).toBe("Grade 9 students 30%, grade 8 10%");
  });

  it("spreads a paper's marks over typical grades, merging tiers and counting unmeasured marks", () => {
    const f = { label: "2", marks: 3, typical: typicalGrade(foundation([10, 30, 45, 60, 80]), "F", false)! };
    const mix = gradeMix([
      { question: { typicalGrades: [a, b] }, marks: 4 },
      { question: { typicalGrades: [f] }, marks: 3 },
      { question: {}, marks: 5 },
      // Only part (a) prints, so (b)'s marks are left out.
      { question: { typicalGrades: [a, b] }, marks: 2, parts: ["3a"] },
    ]);
    expect(mix.grades).toEqual([{ label: "4", grade: 4, tier: "H", marks: 7 }, { label: "7", grade: 7, tier: "H", marks: 2 }]);
    expect(mix).toMatchObject({ unmeasured: 5, total: 14 });
    expect(gradeMix([{ question: { typicalGrades: [part("1", [70, 80, 90, 95, 97, 98, 99]), top] }, marks: 4 }]).grades.map(g => g.label)).toEqual(["3 or below", "Beyond 9"]);
  });

  it("reads and writes the grade range in the address", () => {
    expect(readGrade("4-7")).toEqual({ gradeMin: 4, gradeMax: 7 });
    expect(readGrade("5")).toEqual({ gradeMin: 5, gradeMax: 5 });
    expect(readGrade("4-")).toEqual({ gradeMin: 4, gradeMax: 0 });
    expect(readGrade("-6")).toEqual({ gradeMin: 0, gradeMax: 6 });
    for (const bad of ["7-4", "10", "x", "", null]) expect(readGrade(bad), String(bad)).toEqual({ gradeMin: 0, gradeMax: 0 });
    expect(gradeQuery({ gradeMin: 4, gradeMax: 7 })).toBe("4-7");
    expect(gradeQuery({ gradeMin: 5, gradeMax: 5 })).toBe("5");
    expect(gradeQuery({ gradeMin: 0, gradeMax: 6 })).toBe("-6");
    expect(routeQuery({ ...emptyRoute, code: "U123", gradeMin: 4, gradeMax: 7 })).toBe("?code=U123&grade=4-7");
    expect(readRoute("?code=U123&grade=4-7")).toMatchObject({ gradeMin: 4, gradeMax: 7 });
    expect(routeQuery(emptyRoute)).toBe("");
  });

  it("treats an edge grade as a span when filtering", () => {
    const below = { grade: 3, edge: "below" as const }, beyond = { grade: 10, edge: "above" as const }, fPlus = { grade: 6, edge: "above" as const };
    expect(gradeInRange(below, 1, 2)).toBe(true);
    expect(gradeInRange(below, 4, 0)).toBe(false);
    expect(gradeInRange(beyond, 7, 9)).toBe(true);
    expect(gradeInRange(beyond, 0, 8)).toBe(false);
    expect(gradeInRange(fPlus, 6, 7)).toBe(true);
    expect(gradeInRange(fPlus, 4, 5)).toBe(false);
    expect(gradeInRange({ grade: 5 }, 5, 5)).toBe(true);
    expect(gradeInRange({ grade: 5 }, 6, 0)).toBe(false);
  });

  it("matches a question when any measured part is in range, and never an unmeasured one", () => {
    const parts = [{ label: "3a", marks: 2, codes: ["U1"] }, { label: "3b", marks: 2, codes: ["U2"] }];
    expect(inGradeRange({ parts, typicalGrades: [a, b] }, 6, 7)).toBe(true);
    expect(inGradeRange({ parts, typicalGrades: [a, b] }, 5, 6)).toBe(false);
    expect(inGradeRange({ parts, typicalGrades: [a] }, 0, 4)).toBe(true);
    expect(inGradeRange({ parts }, 1, 9)).toBe(false);
    expect(inGradeRange({ parts }, 0, 0)).toBe(true);
    // A topic search counts only the parts on that topic.
    expect(inGradeRange({ parts, typicalGrades: [a, b] }, 6, 7, "U1")).toBe(false);
    expect(inGradeRange({ parts, typicalGrades: [a, b] }, 6, 7, "U2")).toBe(true);
  });
});

describe("typical grades across the bank", () => {
  const data = verifyPartPerformance(JSON.parse(readFileSync("public/bank/assets/data/performance-parts.json", "utf8")));
  const catalogue = verifyCatalogue(JSON.parse(readFileSync("public/bank/assets/data/catalogue.json", "utf8")) as BankCatalogue);
  const byId = new Map(catalogue.questions.map(q => [q.id, q]));
  const graded = catalogue.questions.map(q => ({ q, parts: questionTypicalGrades(data, q, q.equivalentId ? byId.get(q.equivalentId) : undefined) }));

  it("grades every measured part of the real exam papers and the practice papers' averages, and nothing else", () => {
    const parts = graded.flatMap(g => g.parts);
    expect(parts.length).toBeGreaterThan(3500);
    expect(graded.filter(g => g.parts.length).every(g => /^1MA1_(JUN|NOV)_\d{4}_\d[FH]$/.test(g.q.paperId) || (g.q.collection === "practice" && g.q.gradeRates))).toBe(true);
    // A practice question's averages are for the whole question: every part takes its grade.
    const practice = graded.filter(g => g.q.collection === "practice" && g.parts.length);
    expect(practice.length).toBeGreaterThan(1000);
    for (const { q, parts: list } of practice) expect(list.map(p => p.label), q.id).toEqual(q.parts.map(p => p.label));
    for (const { q, parts: list } of graded) for (const p of list) {
      expect(p.typical.grade, `${q.id} ${p.label}`).toBeGreaterThanOrEqual(1);
      expect(p.typical.grade, `${q.id} ${p.label}`).toBeLessThanOrEqual(10);
    }
  });

  it("filters the bank by typical grade", () => {
    const withGrades = withTypicalGrades(catalogue, data);
    const all = filterQuestions(withGrades, { ...emptyRoute, revision: "include" });
    const five = filterQuestions(withGrades, { ...emptyRoute, revision: "include", gradeMin: 5, gradeMax: 5 });
    expect(five.length).toBeGreaterThan(200);
    expect(five.length).toBeLessThan(all.length);
    expect(five.every(q => q.typicalGrades?.some(p => p.typical.grade === 5))).toBe(true);
  });

  it("matches the worked example in the plan", () => {
    const q = byId.get("1MA1_JUN_2026_3H_Q18") as BankQuestion;
    expect(questionTypicalGrades(data, q).map(p => p.typical.grade)).toEqual([7]);
  });

  const tagsPath = "public/bank/assets/schemes/question-tags.json";
  it.skipIf(!existsSync(tagsPath))("keeps November's gap as the data measures it, objective by objective", () => {
    // For each tier, grade and scheme objective with parts from both series, compare the mark-weighted
    // June and November rates; NOVEMBER_GAP must stay within 1.5 points of the weighted average.
    const tags = JSON.parse(readFileSync(tagsPath, "utf8")) as { parts: Record<string, { on: string[] }> };
    const objective = new Map<string, string>();
    for (const [key, tag] of Object.entries(tags.parts)) {
      const [question, parts] = key.split("#");
      for (const part of parts.split("+")) objective.set(`${question}#${part.toLowerCase().replace(/^\d+/, "").replace(/[^a-z]/g, "")}`, tag.on[0]);
    }
    for (const tier of ["F", "H"] as GradeTier[]) for (const grade of TIER_GRADES[tier]) {
      const groups = new Map<string, { JUN: [number, number]; NOV: [number, number] }>();
      for (const [key, parts] of Object.entries(data.questions)) {
        const [paperId, number] = key.split("/");
        const match = /^1MA1_(JUN|NOV)_\d{4}_\d([FH])$/.exec(paperId);
        if (!match || match[2] !== tier) continue;
        for (const [part, r] of Object.entries(parts)) {
          const code = objective.get(`${paperId}_Q${number}#${part}`), rate = r.grades[String(grade)];
          if (!code || !Number.isFinite(rate)) continue;
          const g = groups.get(code) ?? { JUN: [0, 0], NOV: [0, 0] };
          const side = g[match[1] as "JUN" | "NOV"];
          side[0] += rate * r.marks; side[1] += r.marks;
          groups.set(code, g);
        }
      }
      let sum = 0, weight = 0;
      for (const g of groups.values()) if (g.JUN[1] && g.NOV[1]) {
        const w = Math.min(g.JUN[1], g.NOV[1]);
        sum += (g.JUN[0] / g.JUN[1] - g.NOV[0] / g.NOV[1]) * w; weight += w;
      }
      expect(weight, `${tier} grade ${grade}`).toBeGreaterThan(100);
      expect(Math.abs(sum / weight - NOVEMBER_GAP[tier][grade]), `${tier} grade ${grade}: measured ${(sum / weight).toFixed(1)}`).toBeLessThanOrEqual(1.5);
    }
  });
});
