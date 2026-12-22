/**
 * Exam records (docs/content/EXAM-RECORDS.md): every record in the private bank has its maker, its faithful copy gives
 * the official answers, and its variants keep the exam's features (difficulty). `records.mjs check` runs the full check
 * (2,000 seeds and print-size drawing); this keeps a lighter version in the suite.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { sampleFamily } from "../engine/family";
import { EXAM_MAKERS, examMaker } from "./makers";
import { examRecordSchema, fillSlots, pinnedProblems, recordFamily, sameAnswer } from "./record";

const dir = resolve(__dirname, "../../../../public/bank/assets/exam-records");
const records = existsSync(dir)
  ? readdirSync(dir).flatMap((paper) => readdirSync(join(dir, paper)).filter((f) => /^Q\d+\.json$/.test(f)).map((f) => examRecordSchema.parse(JSON.parse(readFileSync(join(dir, paper, f), "utf8")))))
  : [];

describe("exam record helpers", () => {
  it("fills text and number slots and refuses a missing one", () => {
    expect(fillSlots({ t: "a {{x}} b", n: "{{#y}}" }, { x: "2", y: 3 })).toEqual({ t: "a 2 b", n: 3 });
    expect(() => fillSlots({ t: "{{z}}" }, {})).toThrow(/no slot z/);
    expect(() => fillSlots({ n: "{{#x}}" }, { x: "2" })).toThrow(/needs a number/);
  });
  it("compares answers as a mark scheme would", () => {
    expect(sameAnswer("{3/4}", "3/4")).toBe(true);
    expect(sameAnswer("−5", "-5")).toBe(true);
    expect(sameAnswer("6*x* − 1", "6x-1")).toBe(true);
    expect(sameAnswer("4", "5")).toBe(false);
  });
});

describe.skipIf(!records.length)("exam records in the bank", () => {
  it("every maker has a record and every record a maker", () => {
    for (const r of records) expect(examMaker(r.question), r.question).toBeTruthy();
    for (const m of EXAM_MAKERS) expect(records.some((r) => r.question === m.question), m.question).toBe(true);
  });
  for (const r of records) {
    it(`${r.question}: the copy gives the official answers and variants keep its difficulty`, () => {
      const m = examMaker(r.question)!;
      expect(pinnedProblems(m, r)).toEqual([]);
      if (m.fixed) return;
      const rep = sampleFamily(recordFamily(m, r), 1, 200, { seedPrefix: "suite" });
      expect(rep.failed.slice(0, 3)).toEqual([]);
      expect(rep.distinct).toBeGreaterThanOrEqual(Math.min(m.minVariants ?? 20, 20));
    }, 30_000);
  }
});
