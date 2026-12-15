// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { Card } from "../schema";
import type { QuestionFamily } from "../engine/family";
import { sampleSheet } from "./sample-sheet";
import { blindSheet, compareSolver, normaliseAnswer, signOffChecks, signoffRecord, type ReviewVerdict } from "./signoff";
import { FAMILIES } from "./index";
import signoffs from "./signoffs.json";

type Sum = { a: number; b: number };
const sum: QuestionFamily<Sum> = {
  id: "test-sum",
  version: 1,
  objective: "NP0.00",
  title: "Add two numbers",
  levels: [
    { level: 1, name: "Single digits", adds: "Numbers 1 to 9." },
    { level: 2, name: "Two digits", adds: "Numbers 10 to 99." },
  ],
  draw: (r, level) => (level === 1 ? { a: r.int(1, 9), b: r.int(1, 9) } : { a: r.int(10, 99), b: r.int(10, 99) }),
  problems: (v) => (v.a === v.b ? ["The two numbers are the same."] : []),
  answer: (v) => String(v.a + v.b),
  check: (v) => String(v.b + v.a),
  key: (v) => `${v.a}+${v.b}`,
  features: (v) => ({ big: v.a > v.b ? "first" : "second" }),
  card: (v): Card => ({
    title: "",
    items: [{ type: "text", text: `Work out ${v.a} + ${v.b}` }, { type: "answerLine", prefix: "", suffix: "", answer: String(v.a + v.b), inline: true }],
  }) as unknown as Card,
};
const quick = { samples: 200, sheetPerLevel: 4 };

describe("automated family sign-off: checks", () => {
  it("passes a sound family and summarises each level", () => {
    const r = signOffChecks(sum, quick);
    expect(r.passed).toBe(true);
    expect(r.findings.filter((f) => f.kind === "fail")).toEqual([]);
    expect(r.levels.map((l) => l.level)).toEqual([1, 2]);
    expect(r.levels[1].distinct).toBeGreaterThan(100);
  });

  it("fails a broken value, a floating-point leftover and a seed that is not repeatable", () => {
    const nan = signOffChecks({ ...sum, card: (v: Sum) => ({ ...sum.card(v), items: [{ type: "text", text: `Work out ${v.a} + ${v.b} + ${NaN}` }] }) as Card }, quick);
    expect(nan.findings.some((f) => f.kind === "fail" && f.check === "text" && /broken value/.test(f.message))).toBe(true);
    const float = signOffChecks({ ...sum, answer: (v: Sum) => String(v.a + 0.1 + 0.2), check: (v: Sum) => String(v.a + 0.1 + 0.2) }, quick);
    expect(float.findings.some((f) => f.kind === "fail" && /floating-point/.test(f.message))).toBe(true);
    let n = 0;
    const shifty = signOffChecks({ ...sum, card: (v: Sum) => ({ ...sum.card(v), title: String(n++) }) as Card }, quick);
    expect(shifty.findings.some((f) => f.check === "determinism")).toBe(true);
    expect(shifty.passed).toBe(false);
  });

  it("flags few questions and a clustered answer for the reviewer, without failing", () => {
    const tiny = signOffChecks({ ...sum, draw: (r: { int: (a: number, b: number) => number }) => ({ a: r.int(1, 2), b: 3 }), key: (v: Sum) => `${v.a}` }, quick);
    expect(tiny.passed).toBe(true);
    expect(tiny.findings.some((f) => f.kind === "flag" && f.check === "variety" && /Only 2 different/.test(f.message))).toBe(true);
  });
});

describe("automated family sign-off: blind solver", () => {
  it("numbers the blind sheet's cards with nothing that names a level, a seed or an answer", () => {
    const { booklet, key } = blindSheet(sum, { perLevel: 3 });
    const text = JSON.stringify(booklet.document.lessons[0].sections.map((s) => s.cards.map((c) => c.title)));
    expect(Object.keys(key)).toEqual(["Q1", "Q2", "Q3", "Q4", "Q5", "Q6"]);
    expect(text).not.toMatch(/Level|seed|blind/);
  });

  it("puts the year given (--year) on both sheets' covers", () => {
    expect(blindSheet(sum, { perLevel: 1, year: 10 }).booklet.document.group).toBe("Year 10");
    expect(sampleSheet(sum, { perLevel: 1, year: 10 }).document.group).toBe("Year 10");
  });

  it("agrees answers written differently and reports the rest", () => {
    expect(normaliseAnswer("{3/4}")).toBe(normaliseAnswer("3/4"));
    expect(normaliseAnswer("−5")).toBe(normaliseAnswer("-5"));
    expect(normaliseAnswer("1,250")).toBe(normaliseAnswer("1250"));
    const key = { Q1: { level: 1, seed: "s1", answer: "250°" }, Q2: { level: 1, seed: "s2", answer: "{3/4}" }, Q3: { level: 2, seed: "s3", answer: "12" } };
    const r = compareSolver(key, { Q1: "250", Q2: "3/4", Q3: "13" });
    expect(r.agreed).toBe(2);
    expect(r.mismatches.map((m) => m.q)).toEqual(["Q3"]);
  });

  it("never forgives a different unit, a letter or a sign", () => {
    const one = (engine: string, solver: string) => compareSolver({ Q1: { level: 1, seed: "s", answer: engine } }, { Q1: solver }).agreed === 1;
    expect(one("5 km", "5 m")).toBe(false);
    expect(one("3x", "3")).toBe(false);
    expect(one("2a", "2b")).toBe(false);
    expect(one("12", "1.2")).toBe(false);
    expect(one("−5", "5")).toBe(false);
    expect(one("(2, 300)", "(2300)")).toBe(false);
    expect(one("4.5 km", "4.5")).toBe(true);
    expect(one("057°", "57°")).toBe(true);
    expect(one("0.5", ".5")).toBe(true);
    expect(one("£2.40", "2.40")).toBe(true);
    expect(one("3*x* + 2", "3x+2")).toBe(true);
  });
});

describe("automated family sign-off: the record", () => {
  const report = signOffChecks(sum, quick);
  const solver = compareSolver({ Q1: { level: 1, seed: "s1", answer: "7" } }, { Q1: "8" });
  const review = (v: ReviewVerdict["verdict"], items: ReviewVerdict["items"]): ReviewVerdict => ({ verdict: v, reviewer: "test", items });

  it("needs the checks, the solver and a review that settles every mismatch", () => {
    expect(signoffRecord(report, null, null, "2026-12-12").blocked.length).toBe(2);
    expect(signoffRecord(report, solver, review("pass", []), "2026-12-12").blocked.join()).toMatch(/does not settle: Q1/);
    const ok = signoffRecord(report, solver, review("pass", [{ seed: "s1", problem: "The solver added wrongly; 7 is right." }]), "2026-12-12");
    expect(ok.blocked).toEqual([]);
    expect(ok.record?.forTim).toEqual([]);
  });

  it("refuses a verdict that is not pass, fix or tim, and a solver result for another version", () => {
    expect(signoffRecord(report, solver, review("fail" as never, [{ seed: "s1", problem: "x" }]), "2026-12-12").record).toBeUndefined();
    expect(signoffRecord(report, { ...solver, version: 99 }, review("pass", [{ seed: "s1", problem: "fine" }]), "2026-12-12").record).toBeUndefined();
  });

  it("refuses a review that asks for fixes and passes on only what is for Tim", () => {
    expect(signoffRecord(report, solver, review("fix", [{ seed: "s1", problem: "The answer is wrong." }]), "2026-12-12").record).toBeUndefined();
    const tim = signoffRecord(report, solver, review("tim", [{ seed: "s1", level: 1, problem: "Is 7 + 1 inside the objective?", forTim: true }]), "2026-12-12");
    expect(tim.record?.forTim).toEqual(["Level 1 (s1): Is 7 + 1 inside the objective?"]);
  });
});

describe("every family is signed off at its current version", () => {
  type Rec = { version: number; date: string; checks: { passed: boolean }; solver: unknown; review: { verdict: string } | null; note?: string };
  const records = signoffs as Record<string, Rec>;
  it.each(Object.values(FAMILIES).map((f) => [f.id, f.version] as const))("%s", (id, version) => {
    const r = records[id];
    expect(r, `${id} has no sign-off record: run node scripts/engine/engine.mjs signoff ${id} <dir> (docs/content/QUESTION-ENGINE.md, "Sign-off")`).toBeDefined();
    expect(r.version, `${id} changed to v${version} since its sign-off: sign it off again`).toBe(version);
    expect(r.checks.passed).toBe(true);
    // Only the families recorded when sign-off began (12 Dec 2026, checks only) may lack the solver and review.
    const legacy = r.date === "2026-12-12" && /before automated sign-off/.test(r.note ?? "");
    if (!legacy) {
      expect(r.solver, `${id}: no blind solver result in its sign-off`).toBeTruthy();
      expect(["pass", "tim"], `${id}: its review verdict is ${r.review?.verdict}`).toContain(r.review?.verdict);
    }
  });
});
