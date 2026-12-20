// A13.14 to A13.17 engine families (20 Dec 2026): a13.17-proofs (new), a13.14-single-bracket-fractions (new),
// a13.15-simplify-fraction v2 (common factor level, hidden frame answers) and a13.16-subject-twice v2 (hidden frame
// answers). The generic checks (3,000 samples a level, fit, help, sets) are in a13-families.test.ts.
import { describe, expect, it } from "vitest";
import type { Card } from "../schema";
import { makeQuestion } from "../engine/family";
import { renderBooklet } from "../booklet-render";
import { styles } from "../style";
import { evaluate } from "./a4-formulae";
import { oneCardBooklet } from "./family-fit";
import { claimsOf, proofPoly, proofs, type ProofValues } from "./a13-proofs";
import { simplifyFraction } from "./a13-fractions";
import { subjectTwice } from "./a13-formulae";
import { singleBracketFractions, sidePoly, type SingleValues } from "./a13-single-bracket";
import { SIMPLIFY_V1 } from "./a13-15-fixtures";

const tpl = (help: string) => ({ title: "", items: [], help, form: "card" }) as unknown as Card;
const RED = styles.mathsdock.answer;
/** How many marks the answers copy (and the pupil copy) print in the answer colour. */
function redMarks(card: Card): { answers: number; pupil: number } {
  const count = (view: "answers" | "pupil") => renderBooklet(oneCardBooklet(card, 2), { view, style: "mathsdock" }).pages.join("").split(RED).length - 1;
  return { answers: count("answers"), pupil: count("pupil") };
}
type Line = { type: string; prefix?: string; answer?: string; blanks?: { answer: string }[] };
const lines = (card: Card) => card.items as unknown as Line[];

describe("a13.17-proofs", () => {
  it("every statement any level makes is true for every integer n from −300 to 300 (brute force)", () => {
    const seen = new Map<string, ProofValues>();
    for (let level = 1; level <= 4; level++) for (let i = 0; i < 3000; i++) {
      const q = makeQuestion(proofs, level, `true${level}-${i}`);
      seen.set(proofs.key(q.values), q.values);
    }
    expect(seen.size).toBeGreaterThan(150);
    for (const v of seen.values()) {
      for (let n = -300; n <= 300; n++) {
        const xs = v.nums.map(([p, q]) => p * n + q);
        const value = v.op === "sum" ? xs.reduce((s, x) => s + x, 0) : v.op === "product" ? xs[0] * xs[1] : v.op === "square" ? xs[0] ** 2
          : v.op === "diff" ? xs[0] ** 2 - xs[1] ** 2 : xs.reduce((s, x) => s + x * x, 0);
        const r = ((value % v.k) + v.k) % v.k;
        const want = v.claim === "multiple" ? 0 : v.claim === "less" ? v.k - 1 : 1;
        if (r !== want) throw new Error(`${proofs.key(v)} is false at n = ${n}`);
      }
    }
  });

  it("every claim is proved by the coefficients (the pupil's factorised line)", () => {
    for (let level = 1; level <= 4; level++) for (let i = 0; i < 400; i++) {
      const v = makeQuestion(proofs, level, `alg${level}-${i}`).values;
      const p = proofPoly(v);
      const shifted = [...p];
      shifted[0] = (shifted[0] ?? 0) + (v.claim === "multiple" ? 0 : v.claim === "less" ? 1 : -1);
      for (const c of shifted) expect(Math.abs(c % v.k)).toBe(0);
      expect(claimsOf(p)).toContainEqual({ claim: v.claim, k: v.k });
    }
  });

  it("the booklet's own statements and answers", () => {
    const three = { op: "sum", nums: [[1, 0], [1, 1], [1, 2]], words: "the sum of any three consecutive integers", claim: "multiple", k: 3 } as ProofValues;
    expect(proofs.answer(three)).toBe("3(*n* + 1)");
    expect(proofs.check(three)).toBe("3(*n* + 1)");
    const odd = { op: "sum", nums: [[2, 1], [2, 3], [2, 5]], words: "the sum of any three consecutive odd numbers", claim: "odd", k: 2 } as ProofValues;
    expect(proofs.answer(odd)).toBe("2(3*n* + 4) + 1");
    const square = { op: "square", nums: [[2, 1]], words: "the square of any odd number", claim: "more", k: 4 } as ProofValues;
    expect(proofs.answer(square)).toBe("4(*n*^2 + *n*) + 1");
    const product = { op: "product", nums: [[2, 1], [2, 3]], words: "the product of any two consecutive odd numbers", claim: "odd", k: 2 } as ProofValues;
    expect(proofs.answer(product)).toBe("2(2*n*^2 + 4*n* + 1) + 1");
    const given = { op: "diff", nums: [[1, 5], [1, 1]], words: "", claim: "multiple", k: 8 } as ProofValues;
    expect(proofs.answer(given)).toBe("8(*n* + 3)");
    expect(proofs.problems(given, 4)).toEqual([]);
    const eight = { op: "diff", nums: [[2, 1], [2, -1]], words: "", claim: "multiple", k: 8 } as ProofValues;
    expect(proofs.answer(eight)).toBe("8 × *n*");
    // A false claim is refused by the check: n(n + 1) + 1 is odd, never a multiple of 3.
    expect(proofs.check({ ...three, claim: "multiple", k: 2 })).toMatch(/false when n/);
    expect(proofs.problems({ ...three, claim: "multiple", k: 6 }, 1)).toContain("The claim is what the expanded coefficients prove.");
  });

  it("full help: steps, Numbers, Sum and the factor line, every blank a hidden answer (red on answers, blank on pupil)", () => {
    for (let level = 1; level <= 4; level++) for (let i = 0; i < 3; i++) {
      const q = makeQuestion(proofs, level, `help${level}-${i}`, { template: tpl("full") });
      const L = lines(q.card).filter((x) => x.type === "answerLine");
      expect(L.every((x) => (x.answer ?? "") !== "")).toBe(true);
      if (level < 4) expect(L.some((x) => /^Numbers?:$/.test(x.prefix ?? ""))).toBe(true);
      expect(L.some((x) => /^= \d+(\(| ×)$/.test(x.prefix ?? ""))).toBe(true);
      expect(lines(q.card).filter((x) => x.type === "steps")).toHaveLength(4);
      const marks = redMarks(q.card);
      expect(marks.pupil).toBe(0);
      expect(marks.answers).toBeGreaterThan(L.length);
    }
  });

  it("frame help drops the steps and the factor; none keeps the = line and the conclusion", () => {
    for (let level = 1; level <= 4; level++) {
      const frame = makeQuestion(proofs, level, `fr${level}`, { template: tpl("frame") });
      expect(lines(frame.card).some((x) => x.type === "steps")).toBe(false);
      expect(lines(frame.card).some((x) => x.prefix === "=" && x.answer === frame.answer)).toBe(true);
      const none = makeQuestion(proofs, level, `fr${level}`, { template: tpl("none") });
      const L = lines(none.card).filter((x) => x.type === "answerLine");
      expect(L).toHaveLength(3);
      expect(L[0]).toMatchObject({ prefix: "=", answer: none.answer });
      expect(redMarks(none.card).pupil).toBe(0);
    }
  });
});

describe("a13.15-simplify-fraction v2", () => {
  // The engine's random stream is keyed by the version, so v2 seeds make new questions by design (saved questions keep
  // their cards). What must not change is levels 1 to 4's drawing and answers: run with v1's stream, v2 makes v1's.
  it("levels 1 to 4 draw and answer exactly as v1 did, given v1's random stream", () => {
    const asV1 = { ...simplifyFraction, version: 1 };
    for (const [seed, [key, answer]] of Object.entries(SIMPLIFY_V1)) {
      const level = Number(seed.split("-")[1]);
      const q = makeQuestion(asV1, level, seed);
      expect([simplifyFraction.key(q.values), q.answer]).toEqual([key, answer]);
    }
  });

  it("level 5: a common factor (a number or x), as A13.15 stage 2", () => {
    expect(simplifyFraction.answer({ kt: 2, kb: 1, common: [1, -3], top: [[1, 3]], bottom: [[1, 4]] })).toBe("{2(x + 3)/x + 4}");
    expect(simplifyFraction.answer({ kt: 1, kb: 1, common: [1, 5], top: [], bottom: [[1, -3]], xt: true })).toBe("{x/x − 3}");
    expect(simplifyFraction.answer({ kt: 5, kb: 1, common: [1, 1], top: [], bottom: [[1, -1]], xt: true })).toBe("{5x/x − 1}");
    expect(simplifyFraction.problems({ kt: 5, kb: 1, common: [1, 1], top: [], bottom: [[1, -1]], xt: true }, 5)).toEqual([]);
    for (let i = 0; i < 300; i++) {
      const q = makeQuestion(simplifyFraction, 5, `cf${i}`);
      expect(simplifyFraction.features(q.values).factorise).toBe("common factor");
    }
  });

  it("full help frames hold the factors as hidden answers: red on the answers copy, blank on the pupil copy", () => {
    for (let level = 1; level <= 5; level++) for (let i = 0; i < 4; i++) {
      const q = makeQuestion(simplifyFraction, level, `fr${level}-${i}`, { template: tpl("full") });
      const frames = lines(q.card).filter((x) => x.blanks);
      expect(frames.length).toBeGreaterThan(0);
      for (const f of frames) for (const b of f.blanks ?? []) expect(b.answer).not.toBe("");
      const marks = redMarks(q.card);
      expect(marks.pupil).toBe(0);
      expect(marks.answers).toBeGreaterThanOrEqual(frames.reduce((s, f) => s + (f.blanks?.length ?? 0), 0));
    }
  });
});

describe("a13.16-subject-twice v2", () => {
  it("x(____) = ____ holds the factorised line as hidden answers, the answer's own bottom and top", () => {
    for (let level = 1; level <= 3; level++) for (let i = 0; i < 20; i++) {
      for (const help of ["full", "frame"]) {
        const q = makeQuestion(subjectTwice, level, `tw${level}-${i}`, { template: tpl(help) });
        const frame = lines(q.card).find((x) => x.blanks);
        expect(frame?.prefix).toBe(`*${q.values.X}*(`);
        const [bottom, top] = (frame?.blanks ?? []).map((b) => b.answer);
        expect(q.answer.replace(/\*/g, "")).toBe(`{${top.replace(/\*/g, "")}/${bottom.replace(/\*/g, "")}}`);
        if (i < 2) {
          const marks = redMarks(q.card);
          expect(marks.pupil).toBe(0);
          expect(marks.answers).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });
});

describe("a13.14-single-bracket-fractions", () => {
  const simplify = (top: SingleValues & { kind: "simplify" }) => singleBracketFractions.answer(top);
  it("the task's own examples", () => {
    const s = (t: [number, number, [number, number] | null], b: [number, number, [number, number] | null], minus = false) =>
      ({ kind: "simplify", top: { c: t[0], e: t[1], br: t[2] }, bottom: { c: b[0], e: b[1], br: b[2] }, ...(minus ? { minus: true } : {}) }) as SingleValues & { kind: "simplify" };
    expect(simplify(s([4, 0, [1, 3]], [1, 0, [1, 3]]))).toBe("4");
    expect(simplify(s([1, 0, [1, 3]], [5, 0, [1, 3]]))).toBe("{1/5}");
    expect(simplify(s([3, 0, [2, -3]], [3, 0, null]))).toBe("2*x* − 3");
    expect(simplify(s([3, 0, [2, 3]], [2, 0, [2, 3]]))).toBe("{3/2}");
    expect(simplify(s([5, 0, [2, -1]], [2, 0, [2, -1]]))).toBe("{5/2}");
    expect(simplify(s([1, 1, [1, 5]], [3, 0, [1, 5]]))).toBe("{x/3}");
    expect(simplify(s([2, 1, [1, -3]], [1, 1, [1, -3]]))).toBe("2");
    expect(simplify(s([-3, 0, [1, -2]], [1, 0, [1, -2]], true))).toBe("−3");
    expect(simplify(s([-5, 0, [1, -2]], [2, 0, [1, -2]], true))).toBe("−{5/2}");
    expect(simplify(s([1, 0, [1, 5]], [1, 0, [1, 4]]))).toBe("does not simplify");
    expect(simplify(s([1, 0, [1, 12]], [4, 0, null]))).toBe("does not simplify");
    expect(simplify(s([2, 0, [1, 4]], [6, 0, null]))).toBe("{x + 4/3}");
  });

  it("every simplify answer equals the question at many values, and 'does not simplify' shares no factor", () => {
    for (let level = 3; level <= 6; level++) for (let i = 0; i < 1500; i++) {
      const q = makeQuestion(singleBracketFractions, level, `sub${level}-${i}`);
      const v = q.values as SingleValues & { kind: "simplify" };
      const t = sidePoly(v.top), b = sidePoly(v.bottom);
      const at = (p: number[], x: number) => p.reduce((s, c, k) => s + c * x ** k, 0);
      if (q.answer === "does not simplify") {
        // No common factor: the two parts' values have gcd 1 for some whole x, and never share a zero.
        const g = (a: number, c: number): number => (c === 0 ? Math.abs(a) : g(c, a % c));
        expect(Array.from({ length: 60 }, (_, x) => x + 1).some((x) => g(at(t, x), at(b, x)) === 1), JSON.stringify(v)).toBe(true);
        for (let n = -200; n <= 200; n++) for (const d of [1, 2, 3]) if (at(t, n / d) === 0) expect(at(b, n / d)).not.toBe(0);
        continue;
      }
      const ans = q.answer.replace(/\*/g, "").replace(/−/g, "-");
      for (const x of [2.37, -3.71, 7.33, 11.93, 0.35]) {
        const want = at(t, x) / at(b, x);
        expect(evaluate(ans, { x })).toBeCloseTo(want, 9);
      }
    }
  });

  it("levels 1 and 2: the words agree with the fractions as printed", () => {
    for (let i = 0; i < 300; i++) {
      const one = makeQuestion(singleBracketFractions, 1, `c${i}`);
      expect(one.answer.split(", ")).toHaveLength(4);
      expect(one.answer).toMatch(/Yes/);
      expect(one.answer).toMatch(/No/);
      const two = makeQuestion(singleBracketFractions, 2, `w${i}`);
      expect(new Set(two.answer.split(", "))).toEqual(new Set(["top", "bottom", "both", "neither"]));
    }
  });

  it("help frames: full gives the factor, frame hides both blanks; hidden answers red on answers only", () => {
    for (let level = 3; level <= 6; level++) for (let i = 0; i < 6; i++) {
      const full = makeQuestion(singleBracketFractions, level, `h${level}-${i}`, { template: tpl("full") });
      if (full.answer === "does not simplify") continue;
      const fullLines = lines(full.card).filter((x) => /^(Top|Bottom) = /.test(x.prefix ?? ""));
      expect(fullLines.length).toBeGreaterThan(0);
      for (const l of fullLines) expect(l.answer).not.toBe("");
      const frame = makeQuestion(singleBracketFractions, level, `h${level}-${i}`, { template: tpl("frame") });
      const frames = lines(frame.card).filter((x) => x.blanks);
      expect(frames).toHaveLength(fullLines.length);
      for (const f of frames) for (const b of f.blanks ?? []) expect(b.answer).not.toBe("");
      for (const c of [full.card, frame.card]) {
        const marks = redMarks(c);
        expect(marks.pupil).toBe(0);
        expect(marks.answers).toBeGreaterThan(0);
      }
    }
  });
});
