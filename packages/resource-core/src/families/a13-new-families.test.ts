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
import { claimsFor, holds, proofForm, proofPoly, proofs, type ProofValues } from "./a13-proofs";
import { simplifyFraction } from "./a13-fractions";
import { subjectTwice } from "./a13-formulae";
import { sameParts, singleBracketFractions, sidePoly, type SingleValues } from "./a13-single-bracket";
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
  const valueOf = (v: Pick<ProofValues, "op" | "nums">, n: number) => {
    const xs = v.nums.map(([p, q]) => p * n + q);
    return v.op === "sum" ? xs.reduce((s, x) => s + x, 0) : v.op === "product" ? xs[0] * xs[1] : v.op === "square" ? xs[0] ** 2
      : v.op === "diff" ? xs[0] ** 2 - xs[1] ** 2 : xs.reduce((s, x) => s + x * x, 0);
  };
  const g = (a: number, b: number): number => (b === 0 ? Math.abs(a) : g(b, a % b));
  const seen = new Map<string, ProofValues>();
  for (let level = 1; level <= 4; level++) for (let i = 0; i < 3000; i++) {
    const q = makeQuestion(proofs, level, `true${level}-${i}`);
    seen.set(proofs.key(q.values), q.values);
  }

  it("every statement any level makes is true for every integer n from −300 to 300 (brute force)", () => {
    expect(seen.size).toBeGreaterThan(250);
    for (const v of seen.values()) for (let n = -300; n <= 300; n++) {
      if (!holds(v.claim, v.k, valueOf(v, n))) throw new Error(`${proofs.key(v)} is false at n = ${n}`);
    }
  });

  it("every claim is the strongest: k is the gcd of the values (less the 1 or 2) over n from −200 to 200", () => {
    for (const v of seen.values()) {
      const off = v.claim === "multiple" ? 0 : v.claim === "less" ? -1 : v.claim === "more2" ? 2 : 1;
      let k = 0, kUp = 0;
      for (let n = -200; n <= 200; n++) { k = g(k, valueOf(v, n) - off); kUp = g(kUp, valueOf(v, n) + 1); }
      if (v.claim === "odd") {
        // Odd, and not 1 more or 1 less than a multiple of 4 or more; never from parity alone.
        expect([k, kUp], proofs.key(v)).toEqual([2, 2]);
        expect(v.nums.every(([p]) => p % 2 === 0), proofs.key(v)).toBe(false);
      } else expect(k, proofs.key(v)).toBe(v.k);
      // "Odd" only when the values share no factor; a claimed multiple is the gcd of the values.
      let all = 0;
      for (let n = -200; n <= 200; n++) all = g(all, valueOf(v, n));
      if (v.claim === "odd") expect(all, proofs.key(v)).toBe(1);
      if (v.claim === "multiple") expect(all, proofs.key(v)).toBe(v.k);
      if (v.claim === "multiple" && v.k === 2) expect(v.nums.every(([p]) => p % 2 === 0)).toBe(false);
    }
  });

  it("the review's cases: strongest claims, trivial and parity-only claims refused", () => {
    const claims = (op: ProofValues["op"], nums: [number, number][]) => claimsFor({ op, nums });
    expect(claims("product", [[2, 0], [2, 2]])).toEqual([{ claim: "multiple", k: 8 }]);
    expect(claims("product", [[2, 0], [2, 6]])).toEqual([{ claim: "multiple", k: 8 }]);
    expect(claims("product", [[2, 0], [2, 10]])).toEqual([{ claim: "multiple", k: 8 }]);
    expect(claims("product", [[3, 0], [3, 3]])).toEqual([{ claim: "multiple", k: 18 }]);
    expect(claims("product", [[4, 0], [4, 4]])).toEqual([{ claim: "multiple", k: 32 }]);
    // 2n × (2n + 4) is a multiple of 4 because each number is even: refused.
    expect(claims("product", [[2, 0], [2, 4]])).toEqual([]);
    // The sum of two consecutive multiples of 7 is 7(2n + 1): a multiple of 7 the numbers make anyway, and not "odd"
    // (the values share 7): no claim at all (review round 2).
    expect(claims("sum", [[7, 0], [7, 7]])).toEqual([]);
    expect(claims("diff", [[1, 7], [1, 0]])).toEqual([{ claim: "multiple", k: 7 }]);
    expect(claims("diff", [[1, 8], [1, -3]])).toEqual([{ claim: "multiple", k: 11 }]);
    // (n + 1)^2 − n^2 = 2n + 1 stays odd: the classic proof.
    expect(claims("diff", [[1, 1], [1, 0]])).toEqual([{ claim: "odd", k: 2 }]);
    // Odd + odd is even from parity alone: refused (the claim is "a multiple of 4").
    expect(claims("sum", [[2, 1], [2, 3]])).toEqual([{ claim: "multiple", k: 4 }]);
    // Sums of squares of two consecutive odd numbers: not "even" (parity alone) but 2 more than a multiple of 8.
    expect(claims("sumSquares", [[2, 1], [2, 3]])).toEqual([{ claim: "more2", k: 8 }]);
    expect(claims("sum", [[2, 1], [2, 3], [2, 5]])).toEqual([{ claim: "multiple", k: 3 }]);
  });

  it("every claim is shown by the pupil's factorised line", () => {
    for (const v of seen.values()) {
      const f = proofForm(proofPoly(v), v.claim, v.k);
      expect(f, proofs.key(v)).not.toBeNull();
      expect(claimsFor(v)).toContainEqual({ claim: v.claim, k: v.k });
    }
  });

  it("the booklet's own statements and answers", () => {
    const three = { op: "sum", nums: [[1, 0], [1, 1], [1, 2]], words: "the sum of any three consecutive integers", claim: "multiple", k: 3 } as ProofValues;
    expect(proofs.answer(three)).toBe("3(*n* + 1)");
    expect(proofs.check(three)).toBe("3(*n* + 1)");
    const square = { op: "square", nums: [[2, 1]], words: "the square of any odd number", claim: "more", k: 8 } as ProofValues;
    expect(proofs.answer(square)).toBe("4*n*(*n* + 1) + 1");
    expect(proofs.check(square)).toBe("4*n*(*n* + 1) + 1");
    const evens = { op: "product", nums: [[2, 0], [2, 2]], words: "the product of any two consecutive even numbers", claim: "multiple", k: 8 } as ProofValues;
    expect(proofs.answer(evens)).toBe("4*n*(*n* + 1)");
    const product = { op: "product", nums: [[2, 1], [2, 3]], words: "the product of any two consecutive odd numbers", claim: "less", k: 4 } as ProofValues;
    expect(proofs.answer(product)).toBe("4(*n*^2 + 2*n* + 1) − 1");
    const given = { op: "diff", nums: [[1, 5], [1, 1]], words: "", claim: "multiple", k: 8 } as ProofValues;
    expect(proofs.answer(given)).toBe("8(*n* + 3)");
    expect(proofs.problems(given, 4)).toEqual([]);
    const eight = { op: "diff", nums: [[2, 1], [2, -1]], words: "", claim: "multiple", k: 8 } as ProofValues;
    expect(proofs.answer(eight)).toBe("8 × *n*");
    // A false claim is refused by the check; a true but weaker one too.
    expect(proofs.check({ ...three, claim: "multiple", k: 2 })).toMatch(/false when n/);
    expect(proofs.check({ ...square, k: 4 })).toBe("not the strongest claim");
    expect(proofs.problems({ ...square, k: 4 }, 3)).toContain("The claim is the strongest true one, not trivial, and shown by the factorised line.");
  });

  it("step 2's square lines are labelled First / Second / Third square, the expressions only hidden answers", () => {
    for (let level = 3; level <= 4; level++) for (let i = 0; i < 200; i++) for (const help of ["full", "frame"]) {
      const q = makeQuestion(proofs, level, `lab${level}-${i}`, { template: tpl(help) });
      for (const l of lines(q.card)) if (l.type === "answerLine") expect(l.prefix ?? "", proofs.key(q.values)).not.toMatch(/\^2|²/);
      const v = q.values;
      const want = v.op === "diff" || v.op === "sumSquares" ? v.nums.filter(([, c]) => c !== 0).length : 0;
      expect(lines(q.card).filter((l) => /^(First|Second|Third) square =$/.test(l.prefix ?? ""))).toHaveLength(want);
    }
  });

  it("numbers are written the natural way: 4n − 1, not 4n + 3", () => {
    const q = makeQuestion(proofs, 3, "x", { template: tpl("full") });
    const four = { ...q.values, op: "square", nums: [[4, -1]], words: "the square of any number that is 1 less than a multiple of 4", claim: "more", k: 8 } as ProofValues;
    expect(proofs.problems(four, 3)).toEqual([]);
    expect(lines(proofs.card(four, tpl("full"))).find((l) => l.prefix === "Number:")?.answer).toBe("4*n* − 1");
  });

  it("levels 1 to 3 say 'Prove algebraically'; level 4 'Prove that'", () => {
    for (let level = 1; level <= 4; level++) {
      const q = makeQuestion(proofs, level, `stem${level}`, { template: tpl("none") });
      expect((q.card.items[0] as unknown as { text: string }).text).toMatch(level < 4 ? /^Prove algebraically that / : /^Prove that /);
    }
  });

  it("full help: steps, Numbers, where n is an integer, Sum and the factor line, every blank a hidden answer", () => {
    for (let level = 1; level <= 4; level++) for (let i = 0; i < 3; i++) {
      const q = makeQuestion(proofs, level, `help${level}-${i}`, { template: tpl("full") });
      const L = lines(q.card).filter((x) => x.type === "answerLine");
      expect(L.every((x) => (x.answer ?? "") !== "")).toBe(true);
      if (level < 4) {
        expect(L.some((x) => /^Numbers?:$/.test(x.prefix ?? ""))).toBe(true);
        expect(L.find((x) => x.prefix === "where")?.answer).toBe("*n* is an integer");
      }
      expect(L.some((x) => /^= \d+(\(| ×)$/.test(x.prefix ?? ""))).toBe(true);
      expect(lines(q.card).filter((x) => x.type === "steps")).toHaveLength(4);
      const marks = redMarks(q.card);
      expect(marks.pupil).toBe(0);
      expect(marks.answers).toBeGreaterThan(L.length);
    }
  });

  it("frame help drops the steps and the factor; none keeps the = line, the conclusion and model working", () => {
    for (let level = 1; level <= 4; level++) {
      const frame = makeQuestion(proofs, level, `fr${level}`, { template: tpl("frame") });
      expect(lines(frame.card).some((x) => x.type === "steps")).toBe(false);
      expect(lines(frame.card).some((x) => x.prefix === "=" && x.answer === frame.answer)).toBe(true);
      if (level < 4) expect(lines(frame.card).some((x) => x.prefix === "where")).toBe(true);
      const none = makeQuestion(proofs, level, `fr${level}`, { template: tpl("none") });
      const L = lines(none.card).filter((x) => x.type === "answerLine");
      expect(L).toHaveLength(3);
      expect(L[0]).toMatchObject({ prefix: "=", answer: none.answer });
      const model = lines(none.card).find((x) => x.type === "space")?.answer ?? "";
      if (level < 4) expect(model).toMatch(/where \*n\* is an integer/);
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

  it("help: full and frame print Top and Bottom on EVERY simplify card (even 'does not simplify'), answers red on answers only", () => {
    for (let level = 3; level <= 6; level++) for (let i = 0; i < 40; i++) {
      for (const help of ["full", "frame"]) {
        const q = makeQuestion(singleBracketFractions, level, `h${level}-${i}`, { template: tpl(help) });
        const parts = lines(q.card).filter((x) => /^(Top|Bottom) =$/.test(x.prefix ?? ""));
        expect(parts.map((x) => x.prefix)).toEqual(["Top =", "Bottom ="]);
        for (const l of parts) expect(l.answer).not.toBe("");
        if (i < 4) {
          const marks = redMarks(q.card);
          expect(marks.pupil).toBe(0);
          expect(marks.answers).toBeGreaterThan(0);
        }
      }
      const none = makeQuestion(singleBracketFractions, level, `h${level}-${i}`, { template: tpl("none") });
      expect(lines(none.card).some((x) => /^(Top|Bottom) =$/.test(x.prefix ?? ""))).toBe(false);
    }
  });

  it("no fraction at any level has a top equal to its bottom or minus it", () => {
    const at = (p: number[], x: number) => p.reduce((s, c, k) => s + c * x ** k, 0);
    for (let level = 1; level <= 6; level++) for (let i = 0; i < 2000; i++) {
      const v = makeQuestion(singleBracketFractions, level, `g${level}-${i}`).values as SingleValues;
      for (const f of v.kind === "simplify" ? [v] : v.items) {
        expect(sameParts(f), JSON.stringify(f)).toBe(false);
        const t = sidePoly(f.top), b = sidePoly(f.bottom);
        const ratio = [2.5, 7.25, -3.5].map((x) => at(t, x) / at(b, x));
        expect(ratio.every((r) => Math.abs(Math.abs(r) - 1) < 1e-9), JSON.stringify(f)).toBe(false);
      }
    }
    expect(sameParts({ top: { c: 9, e: 0, br: [1, -6] }, bottom: { c: 9, e: 0, br: [1, -6] } })).toBe(true);
  });

  it("level 1: the hint's rule (whole top and whole bottom share a factor as written) gives every key", () => {
    const c = (t: Partial<SingleValues & { kind: "cancel" }>["items"]) => singleBracketFractions.answer({ kind: "cancel", items: t! });
    expect(c([
      { top: { c: 3, e: 0, br: [1, 7], written: true }, bottom: { c: 15, e: 0, br: null } },
      { top: { c: 1, e: 0, br: [1, -4] }, bottom: { c: 9, e: 0, br: [1, -4], written: true } },
      { top: { c: 2, e: 0, br: [1, 4] }, bottom: { c: 6, e: 0, br: null } },
      { top: { c: 1, e: 0, br: [1, 5] }, bottom: { c: 5, e: 0, br: null } },
    ])).toBe("Yes, Yes, No, No");
  });
});
