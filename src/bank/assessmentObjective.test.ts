import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { emptyRoute, filterQuestions, readRoute, routeQuery, verifyCatalogue, type BankCatalogue, type BankListQuestion } from "./model";
import { verifyPartPerformance, type PartPerformanceData } from "./partPerformance";
import { aoMix, hasAo, questionAos, questionAoText, readAo, withAos, type PartAo } from "./assessmentObjective";

const part = (label: string, marks: number, codes = ["U1"]) => ({ label, marks, codes, sourceCodes: codes, mappingStatus: "", notes: [] });
const data = (records: Record<string, Record<string, { marks: number; ao: number | null }>>): PartPerformanceData => ({
  version: "t", grades: { F: [], H: [] },
  questions: Object.fromEntries(Object.entries(records).map(([k, parts]) => [k, Object.fromEntries(Object.entries(parts).map(([p, r]) => [p, { label: p, percentage: 50, common: false, grades: {}, ...r }]))])),
});

describe("assessment objectives from Pearson", () => {
  it("reads each part's AO and skips parts without one or with other marks", () => {
    const d = data({ "P/1": { a: { marks: 2, ao: 1 }, b: { marks: 3, ao: 3 }, c: { marks: 1, ao: 2 } } });
    const q = { paperId: "P", number: 1, parts: [part("1a", 2), part("1b", 3), part("1c", 2)] } as Pick<BankListQuestion, "paperId" | "number" | "parts">;
    expect(questionAos(d, q).map(p => [p.label, p.ao])).toEqual([["1a", 1], ["1b", 3]]);
  });

  it("uses the whole-question record for a one-part question", () => {
    const d = data({ "P/2": { "": { marks: 4, ao: 2 } } });
    expect(questionAos(d, { paperId: "P", number: 2, parts: [part("2", 4)] })).toEqual([{ label: "2", marks: 4, ao: 2, borrowed: false }]);
  });

  it("fills a blank from the other tier's copy of the question", () => {
    const d = data({ "H/2": { b: { marks: 2, ao: 0 } }, "F/20": { b: { marks: 2, ao: 2 } } });
    const aos = questionAos(d, { paperId: "H", number: 2, parts: [part("2b", 2)] }, { paperId: "F", number: 20, parts: [part("20b", 2)] });
    expect(aos).toEqual([{ label: "2b", marks: 2, ao: 2, borrowed: true }]);
  });

  it("names the question's AOs in words", () => {
    const p = (ao: 1 | 2 | 3): PartAo => ({ label: "1", marks: 1, ao, borrowed: false });
    expect(questionAoText([p(2)])).toBe("AO2");
    expect(questionAoText([p(3), p(1), p(3)])).toBe("AO1 and AO3");
    expect(questionAoText([p(3), p(1), p(2)])).toBe("AO1, AO2 and AO3");
    expect(questionAoText(undefined)).toBe("");
  });

  it("filters by AO, counting only the topic's parts in a topic search", () => {
    const q = { parts: [part("1a", 2, ["U1"]), part("1b", 3, ["U2"])], aos: [{ label: "1a", marks: 2, ao: 1 as const, borrowed: false }, { label: "1b", marks: 3, ao: 3 as const, borrowed: false }] };
    expect(hasAo(q, 0)).toBe(true);
    expect(hasAo(q, 3)).toBe(true);
    expect(hasAo(q, 2)).toBe(false);
    expect(hasAo(q, 3, "U1")).toBe(false);
    expect(hasAo({ parts: q.parts }, 1)).toBe(false);
  });

  it("reads and writes ao= in the address", () => {
    expect(readAo("2")).toBe(2);
    expect(readAo("AO3")).toBe(3);
    for (const bad of ["4", "0", "x", "", null]) expect(readAo(bad), String(bad)).toBe(0);
    expect(routeQuery({ ...emptyRoute, code: "U123", ao: 2 })).toBe("?code=U123&ao=2");
    expect(readRoute("?code=U123&ao=2")).toMatchObject({ ao: 2 });
    expect(readRoute("")).toEqual(emptyRoute);
  });

  it("totals a paper's printed marks by AO", () => {
    const a = { tier: "H" as const, aos: [{ label: "1a", marks: 2, ao: 1 as const, borrowed: false }, { label: "1b", marks: 3, ao: 3 as const, borrowed: false }] };
    const mix = aoMix([{ question: a, marks: 5 }, { question: { tier: "H" }, marks: 4 }, { question: a, marks: 3, parts: ["1b"] }]);
    expect(mix).toEqual({ marks: { 1: 2, 2: 0, 3: 6 }, unknown: 4, total: 12, tier: "H" });
    expect(aoMix([{ question: a, marks: 5 }, { question: { ...a, tier: "F" }, marks: 5 }]).tier).toBeUndefined();
  });
});

describe("assessment objectives across the bank", () => {
  const rates = verifyPartPerformance(JSON.parse(readFileSync("public/bank/assets/data/performance-parts.json", "utf8")));
  const catalogue = withAos(verifyCatalogue(JSON.parse(readFileSync("public/bank/assets/data/catalogue.json", "utf8")) as BankCatalogue), rates);
  const byId = new Map(catalogue.questions.map(q => [q.id, q]));

  it("gives an AO to the real exam papers' parts, and to nothing else", () => {
    const parts = catalogue.questions.flatMap(q => q.aos ?? []);
    expect(parts.length).toBeGreaterThan(3500);
    expect(catalogue.questions.filter(q => q.aos).every(q => /^1MA1_(JUN|NOV)_\d{4}_\d[FH]$/.test(q.paperId))).toBe(true);
  });

  it("fills Pearson's two blanks from the Foundation paper", () => {
    expect(byId.get("1MA1_JUN_2025_1H_Q2")?.aos?.find(p => p.label === "2b")).toMatchObject({ borrowed: true });
    expect(byId.get("1MA1_JUN_2025_1H_Q3")?.aos?.find(p => p.label === "3a")).toMatchObject({ borrowed: true });
  });

  it("filters the bank by AO", () => {
    const all = filterQuestions(catalogue, { ...emptyRoute, revision: "include" });
    const three = filterQuestions(catalogue, { ...emptyRoute, revision: "include", ao: 3 });
    expect(three.length).toBeGreaterThan(300);
    expect(three.length).toBeLessThan(all.length);
    expect(three.every(q => q.aos?.some(p => p.ao === 3))).toBe(true);
  });
});
