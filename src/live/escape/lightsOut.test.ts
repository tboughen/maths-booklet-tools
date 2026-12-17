import { describe, expect, it } from "vitest";
import { answerValue, buildClass, ESCAPE_QUESTIONS, escapeQuestions, judge, MAX_TEAMS, ROOM_QUESTIONS, typedValue } from "./lightsOut";

describe("Lights Out escape room", () => {
  const codes = ["LIGHTS-2026", "11T", "HOLLY", "XMAS-B"];

  it("has 12 questions, three a room", () => {
    expect(ESCAPE_QUESTIONS.map((q) => q.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(ROOM_QUESTIONS).toEqual([[1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12]]);
  });

  it.each(codes)("class %s: 16 teams, every answer different and never one of Pip's", (code) => {
    const all = buildClass(code);
    expect(all).toHaveLength(MAX_TEAMS);
    for (let q = 0; q < 12; q++) {
      const answers = all.map((team) => team[q]);
      for (let a = 0; a < answers.length; a++) {
        expect(Number.isFinite(answers[a].value)).toBe(true);
        for (let b = a + 1; b < answers.length; b++) expect(Math.abs(answers[a].value - answers[b].value)).toBeGreaterThan(answers[a].tol + answers[b].tol);
        for (const p of answers[a].pips) expect(Math.abs(p.value - answers[a].value)).toBeGreaterThan(answers[a].tol);
      }
    }
  }, 120_000);

  it.each(codes)("Foundation, class %s: 16 teams, every answer different, never Pip's, and each one checks", (code) => {
    expect(escapeQuestions("foundation").map((q) => [q.n, q.room])).toEqual(escapeQuestions("higher").map((q) => [q.n, q.room]));
    const all = buildClass(code, MAX_TEAMS, "foundation");
    for (let q = 0; q < 12; q++) {
      const answers = all.map((team) => team[q]);
      for (let a = 0; a < answers.length; a++) {
        for (let b = a + 1; b < answers.length; b++) expect(Math.abs(answers[a].value - answers[b].value)).toBeGreaterThan(answers[a].tol + answers[b].tol);
        for (const p of answers[a].pips) expect(Math.abs(p.value - answers[a].value)).toBeGreaterThan(answers[a].tol);
        expect(judge(all, MAX_TEAMS, a, q + 1, String(answers[a].value), "foundation")).toEqual({ kind: "ok" });
      }
    }
    // Foundation numbers are not the Higher ones.
    expect(all[0][0].value).not.toBe(buildClass(code, 1)[0][1].value);
  }, 120_000);

  it("is the same every time for a code, and different for another code", () => {
    const a = buildClass("SAME", 4), b = buildClass("SAME", 4), c = buildClass("OTHER", 4);
    expect(a.map((t) => t.map((m) => m.answer))).toEqual(b.map((t) => t.map((m) => m.answer)));
    expect(a.map((t) => t.map((m) => m.answer))).not.toEqual(c.map((t) => t.map((m) => m.answer)));
  });

  it("the first teams are the same whatever the number of teams", () => {
    const four = buildClass("CLASS", 4), all = buildClass("CLASS");
    expect(four.map((t) => t.map((m) => m.answer))).toEqual(all.slice(0, 4).map((t) => t.map((m) => m.answer)));
  });

  it("reads answers as the families write them and as teams type them", () => {
    expect(answerValue("45\u00a0000 mm³")).toBe(45000);
    expect(answerValue("£90")).toBe(90);
    expect(answerValue("32.5%")).toBe(32.5);
    expect(answerValue("{4/3}")).toBeCloseTo(4 / 3);
    expect(answerValue("70 m/s")).toBe(70);
    expect(typedValue("£1,250")).toBe(1250);
    expect(typedValue("3/4")).toBe(0.75);
    expect(typedValue("−2.5")).toBe(-2.5);
    expect(typedValue("abc")).toBeNaN();
  });

  it("judges correct answers, Pip's mistakes and other teams' answers", () => {
    const all = buildClass("JUDGE", 6);
    for (let q = 1; q <= 12; q++) {
      const mine = all[0][q - 1];
      expect(judge(all, 6, 0, q, String(mine.value))).toEqual({ kind: "ok" });
      expect(judge(all, 6, 0, q, String(mine.pips[0].value)).kind).toBe("pip");
      const other = all[3][q - 1].value;
      if (!mine.pips.some((p) => Math.abs(p.value - other) < 0.01)) expect(judge(all, 6, 0, q, String(other))).toEqual({ kind: "other", team: 3 });
      // A team not playing is never named.
      expect(judge(all, 3, 0, q, String(all[4][q - 1].value)).kind).not.toBe("other");
    }
    expect(judge(all, 6, 0, 1, "hello").kind).toBe("bad");
  });
});
