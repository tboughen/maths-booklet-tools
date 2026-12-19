/**
 * A5 families on terms and term-to-term rules (Year 8, Pattern sniffing, taught from 4 February 2027; ./a5-helpers.ts).
 *
 * - a5.03-next-missing-term (A5.03; serves A5.01, A5.02): the next term going up (JUN 2018 3F Q4a "Write down the next
 *   term in the sequence", JUN 2022 3F Q8a, NOV 2025 3F Q9a) or down (NOV 2023 3F Q8, 97 91 85 79), a missing term
 *   inside an arithmetic sequence (MOCK SET 08 1F Q13c), two or three missing terms in a row (the difference shared
 *   out between the ends).
 * - a5.07-find-rule (A5.07; serves A5.01, A5.05): which sequence is arithmetic, is it arithmetic and why, the
 *   term-to-term rule ("Explain how to work out the next number", NOV 2023 3F Q8a; JUN 2018 3F Q4a(ii)), and multiply
 *   rules ×2, ×3, ×0.5 with the next term.
 * - a5.09-use-rule (A5.09; serves A5.04, A5.06, A5.08): a sequence from its first term and rule ("The first term of a
 *   sequence of numbers is 24. The term-to-term rule of this sequence is 'add 8'", JUN 2019 3F Q13), the 10th term by
 *   adding on (JUN 2018 3F Q4b), multiply rules (×2, ×3, ×0.5) and two-step rules ("multiply the previous term by 2 and
 *   then add 1. Work out the 5th term", NOV 2017 1F Q5).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { add, div, frac, mul, sub, type Fraction } from "../engine/fraction";
import { a5Card, checkTemplate, choice,  frame, line, listAnswer, ordinal, rowsTable, ruled, sn, termsText, text, WORDS, type Item } from "./a5-helpers";

const seq = (t1: number, d: number, n: number) => Array.from({ length: n }, (_, i) => t1 + i * d);
const signed = (d: number) => (d > 0 ? `+${d}` : sn(d));
const ruleWords = (d: number) => (d > 0 ? `add ${d}` : `subtract ${-d}`);
const blanks = (answers: readonly number[]) => frame("", answers.map((a, i) => ({ before: i ? "," : "", answer: sn(a) })));

/* ------------------------------------------------------------------------------------------------------------ */
/* a5.03-next-missing-term                                                                                       */

export type NextMissingV = { level: number; t1: number; d: number; n: number; gaps: number[] };
const shownTerms = (v: NextMissingV) => seq(v.t1, v.d, v.n).map((x, i) => (v.gaps.includes(i) ? null : x));

export const nextMissingTerm: QuestionFamily<NextMissingV> = {
  id: "a5.03-next-missing-term",
  version: 1,
  objective: "A5.03",
  title: "Next and missing terms of a linear sequence",
  starterForm: true,
  levels: [
    { level: 1, name: "Next term, going up", adds: "Four or five terms going up by the same amount: write down the next term." },
    { level: 2, name: "Next term, going down", adds: "The terms go down by the same amount, sometimes past zero into negative numbers." },
    { level: 3, name: "A missing term", adds: "One term inside an arithmetic sequence is missing; the sequence goes up or down." },
    { level: 4, name: "Missing terms in a row", adds: "Only the first and last terms are given: share the change between them into equal differences." },
  ],

  draw(r, level) {
    if (level === 1) return { level, t1: r.int(1, 30), d: r.int(2, 12), n: r.pick([4, 5]), gaps: [] };
    if (level === 2) return { level, t1: r.int(15, 99), d: -r.int(2, 12), n: r.pick([4, 5]), gaps: [] };
    const d = r.int(2, 15) * (r.chance(0.5) ? 1 : -1);
    if (level === 3) return { level, t1: d > 0 ? r.int(-10, 40) : r.int(20, 120), d, n: 5, gaps: [r.int(1, 3)] };
    const run = r.pick([2, 2, 3]);
    return { level, t1: d > 0 ? r.int(-10, 40) : r.int(20, 120), d: (d / Math.abs(d)) * r.int(2, 12), n: run + 2, gaps: run === 2 ? [1, 2] : [1, 2, 3] };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const all = seq(v.t1, v.d, v.n + 1);
    if (level === 1 && (v.d <= 0 || v.t1 < 1)) out.push("Level 1 goes up from a positive first term.");
    if (level === 2 && v.d >= 0) out.push("Level 2 goes down.");
    if (level === 2 && all[v.n] < -20) out.push("The next term is at least −20.");
    if (level <= 2 && v.gaps.length) out.push("No gaps at levels 1 and 2.");
    if (level === 3 && (v.gaps.length !== 1 || v.gaps[0] < 1 || v.gaps[0] > v.n - 2)) out.push("One gap inside the sequence.");
    if (level === 4 && (v.gaps.length < 2 || v.gaps[0] !== 1 || v.gaps.at(-1) !== v.n - 2)) out.push("Every term between the first and last is missing.");
    if (level >= 3 && all.slice(0, v.n).some((x) => x < -20 || x > 150)) out.push("Terms from −20 to 150.");
    if (v.d === 0) out.push("The terms change.");
    return out;
  },

  answer(v) {
    if (v.level <= 2) return sn(v.t1 + v.n * v.d);
    return listAnswer(v.gaps.map((g) => v.t1 + g * v.d));
  },

  // A second way: from the terms shown only. The next term is the last plus the last difference; a gap is the mean of
  // its neighbours; a run of gaps shares the change from the first term to the last into equal steps.
  check(v) {
    const shown = shownTerms(v);
    if (v.level <= 2) {
      const a = shown[v.n - 2]!, b = shown[v.n - 1]!;
      return sn(b + (b - a));
    }
    if (v.level === 3) {
      const g = v.gaps[0];
      return sn((shown[g - 1]! + shown[g + 1]!) / 2);
    }
    const first = shown[0]!, last = shown[v.n - 1]!;
    const step: Fraction = div(frac(last - first), frac(v.n - 1));
    return v.gaps.map((g) => add(frac(first), mul(step, frac(g)))).map((f) => (f.d === 1 ? sn(f.n) : "not whole")).join(", ");
  },

  key: (v) => `${v.level}|${v.t1}|${v.d}|${v.n}|${v.gaps.join(",")}`,
  features: (v): Features => ({ way: v.d > 0 ? "up" : "down", negative: seq(v.t1, v.d, v.n + 1).some((x) => x < 0) ? "yes" : "no", ...(v.level >= 3 ? { gap: v.gaps.join(",") } : { shown: v.n }) }),

  card(v, template) {
    if (v.level <= 2) {
      return a5Card(template, {
        ask: [text(`Here are the first ${WORDS[v.n]} terms of a sequence.`), text(termsText(seq(v.t1, v.d, v.n))), text("Write down the next term in the sequence.")],
        full: [line(signed(v.d), "Difference between terms:")],
        frame: [text("How much do the terms go up or down by each time?")],
        work: [8, 10, 12],
        answers: [line(this.answer(v))],
        starter: (b) => [text("Write down the next term of this sequence."), text(termsText(seq(v.t1, v.d, v.n))), b(line(this.answer(v)))],
      });
    }
    const missing = v.gaps.map((g) => v.t1 + g * v.d);
    return a5Card(template, {
      ask: [text(`Here are the first ${WORDS[v.n]} terms of an arithmetic sequence.`), text(termsText(shownTerms(v))), text(v.gaps.length === 1 ? "Work out the missing term." : "Work out the missing terms.")],
      full: v.level === 3 ? [line(signed(v.d), "Difference between terms:")] : [text(`From the 1st term to the ${ordinal(v.n)} term is ${WORDS[v.n - 1]} differences.`), line(signed(v.d), "One difference:")],
      frame: [text(v.level === 3 ? "Find the difference from two terms next to each other." : "How many equal differences are there from the first term to the last?")],
      work: v.level === 3 ? [8, 12, 14] : [12, 16, 18],
      answers: [v.gaps.length === 1 ? line(sn(missing[0])) : blanks(missing)],
    });
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* a5.07-find-rule                                                                                               */

/** Sequences that are not arithmetic, for levels 1 and 2. */
const OTHER = ["double", "triple", "square", "growing", "fibonacci"] as const;
type Kind = "arithmetic" | (typeof OTHER)[number];
type Seq = { kind: Kind; a: number; b: number };
function makeSeq(s: Seq, n = 5): number[] {
  if (s.kind === "arithmetic") return seq(s.a, s.b, n);
  if (s.kind === "double" || s.kind === "triple") return Array.from({ length: n }, (_, i) => s.a * (s.kind === "double" ? 2 : 3) ** i);
  if (s.kind === "square") return Array.from({ length: n }, (_, i) => (s.a + i) ** 2);
  if (s.kind === "growing") return Array.from({ length: n }, (_, i) => s.a + s.b * i + (i * (i - 1)) / 2);
  const out = [s.a, s.b];
  while (out.length < n) out.push(out.at(-1)! + out.at(-2)!);
  return out;
}
function drawSeq(r: { int(a: number, b: number): number; chance(p: number): boolean }, kind: Kind): Seq {
  if (kind === "arithmetic") return { kind, a: r.int(1, 30), b: r.int(2, 9) * (r.chance(0.7) ? 1 : -1) };
  if (kind === "double") return { kind, a: r.int(1, 6), b: 0 };
  if (kind === "triple") return { kind, a: r.int(1, 3), b: 0 };
  if (kind === "square") return { kind, a: r.int(1, 6), b: 0 };
  if (kind === "growing") return { kind, a: r.int(1, 20), b: r.int(1, 5) };
  return { kind, a: r.int(1, 6), b: r.int(1, 8) };
}
const diffs = (xs: readonly number[]) => xs.slice(1).map((x, i) => x - xs[i]);

/**
 * Level 4's multiply rules: [multiplier, the rule in words]. The model answer for ×0.5 is "multiply by 0.5" (the
 * scheme's A5.09 wording); Edexcel marks ÷2, "divide by 2", "halve" and ×½ as equivalent, so mark them right too
 * (sign-off round 1 review, 19 Dec 2026). The family has no accept list: the answers copy says so in the working space.
 */
const TIMES: readonly (readonly [Fraction, string])[] = [[frac(2), "multiply by 2"], [frac(3), "multiply by 3"], [frac(1, 2), "multiply by 0.5"]];
export type FindRuleV = { level: number; seqs: Seq[]; answer: number; t1: number; d: number; times: number };
const LETTERS = ["A", "B", "C"];
/** Level 2's answer: Yes or No with a reason that states the conclusion (Edexcel credits "the difference is not constant"). */
const notArithmetic = (ds: readonly number[]) => `No: the differences ${ds.map(sn).join(", ")} are not all the same`;
const reasonOf = (xs: readonly number[]) => {
  const ds = diffs(xs);
  return ds.every((x) => x === ds[0]) ? `Yes: it goes ${ds[0] > 0 ? "up" : "down"} by ${Math.abs(ds[0])} each time` : notArithmetic(ds);
};

/** The reason on two ruled lines, split at the space nearest the middle (Yes and No alike, so the lines give no cue). */
function reasonLines(xs: readonly number[]): Item[] {
  const words = reasonOf(xs).replace(/^(Yes|No): /, "").split(" ");
  const half = words.join(" ").length / 2;
  let cut = 1;
  for (let i = 1, len = words[0].length; i < words.length; len += 1 + words[i].length, i++) if (Math.abs(len - half) < Math.abs(words.slice(0, cut).join(" ").length - half)) cut = i;
  return [ruled(words.slice(0, cut).join(" ")), ruled(words.slice(cut).join(" "))];
}

export const findRule: QuestionFamily<FindRuleV> = {
  id: "a5.07-find-rule",
  version: 1,
  objective: "A5.07",
  title: "Arithmetic sequences and term-to-term rules",
  starterForm: true,
  levels: [
    { level: 1, name: "Which is arithmetic?", adds: "Three sequences: pick the one that goes up or down by the same amount each time." },
    { level: 2, name: "Arithmetic? Give a reason", adds: "One sequence: say whether it is arithmetic, giving the differences and whether they are all the same." },
    { level: 3, name: "The term-to-term rule", adds: "Write down the rule for a linear sequence going up or down, some past zero." },
    { level: 4, name: "Multiply rules", adds: "The rule is multiply by 2, by 3 or by 0.5: write it down and work out the next term." },
  ],

  draw(r, level) {
    const base: FindRuleV = { level, seqs: [], answer: 0, t1: 0, d: 0, times: 0 };
    if (level === 1) {
      const others = r.shuffle(OTHER).slice(0, 2) as Kind[];
      const kinds = r.shuffle<Kind>(["arithmetic", ...others]);
      return { ...base, seqs: kinds.map((k) => drawSeq(r, k)), answer: kinds.indexOf("arithmetic") };
    }
    if (level === 2) return { ...base, seqs: [drawSeq(r, r.chance(0.5) ? "arithmetic" : r.pick(OTHER))] };
    if (level === 3) {
      const d = r.int(2, 15) * (r.chance(0.5) ? 1 : -1);
      return { ...base, t1: d > 0 ? r.int(-20, 40) : r.int(10, 100), d };
    }
    const times = r.int(0, 2);
    const t1 = times === 2 ? r.pick([3, 5, 7, 9, 11, 15, 25]) * 16 : times === 1 ? r.int(1, 7) : r.int(1, 12);
    return { ...base, t1, times };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level === 1) {
      const terms = v.seqs.map((s) => makeSeq(s));
      if (terms.filter((t) => new Set(diffs(t)).size === 1).length !== 1) out.push("Exactly one sequence is arithmetic.");
      if (terms.some((t) => t.some((x) => x > 200 || x < -20))) out.push("Terms from −20 to 200.");
      if (new Set(terms.map((t) => t[0])).size < 2) out.push("The sequences start differently.");
    }
    if (level === 2) {
      const t = makeSeq(v.seqs[0]);
      if (t.some((x) => x > 200 || x < -20)) out.push("Terms from −20 to 200.");
      if (v.seqs[0].kind !== "arithmetic" && new Set(diffs(t)).size === 1) out.push("A non-arithmetic sequence has changing differences.");
    }
    if (level === 3 && seq(v.t1, v.d, 4).some((x) => x < -30 || x > 150)) out.push("Terms from −30 to 150.");
    if (level === 4) {
      const t = geo(v, 5);
      if (t.some((x) => x.d !== 1 || x.n > 1000)) out.push("Every term a whole number up to 1000.");
    }
    return out;
  },

  answer(v) {
    if (v.level === 1) return LETTERS[v.answer];
    if (v.level === 2) return reasonOf(makeSeq(v.seqs[0]));
    if (v.level === 3) return ruleWords(v.d);
    const t = geo(v, 5);
    return `${TIMES[v.times][1]}, ${sn(t[4].n)}`;
  },

  // A second way: level 1 and 2 test each three terms in a row (the middle is the mean of the outer two in an arithmetic
  // sequence); level 3 from the first and last terms shown; level 4 divides one term by the one before.
  check(v) {
    const arithmetic = (t: number[]) => t.slice(1, -1).every((x, i) => 2 * x === t[i] + t[i + 2]);
    if (v.level === 1) return LETTERS[v.seqs.findIndex((s) => arithmetic(makeSeq(s)))];
    if (v.level === 2) {
      const t = makeSeq(v.seqs[0]);
      if (!arithmetic(t)) return `No: the differences ${t.slice(1).map((x, i) => sn(x - t[i])).join(", ")} are not all the same`;
      const d = (t[4] - t[0]) / 4;
      return `Yes: it goes ${d > 0 ? "up" : "down"} by ${Math.abs(d)} each time`;
    }
    if (v.level === 3) {
      const t = seq(v.t1, v.d, 4);
      return ruleWords((t[3] - t[0]) / 3);
    }
    const t = geo(v, 4);
    const m = div(t[3], t[2]);
    const words = TIMES.find(([f]) => f.n === m.n && f.d === m.d)?.[1] ?? "?";
    return `${words}, ${sn(mul(t[3], m).n)}`;
  },

  key: (v) => `${v.level}|${v.seqs.map((s) => `${s.kind}${s.a},${s.b}`).join("|")}|${v.t1}|${v.d}|${v.times}`,
  features: (v): Features =>
    v.level === 1 ? { arithmetic: LETTERS[v.answer], others: v.seqs.filter((s) => s.kind !== "arithmetic").map((s) => s.kind).sort().join("+") }
      : v.level === 2 ? { kind: v.seqs[0].kind, arithmetic: v.seqs[0].kind === "arithmetic" ? "yes" : "no" }
        : v.level === 3 ? { way: v.d > 0 ? "up" : "down", negative: seq(v.t1, v.d, 4).some((x) => x < 0) ? "yes" : "no" }
          : { rule: TIMES[v.times][1] },

  card(v, template) {
    if (v.level === 1) {
      return a5Card(template, {
        ask: [text("Here are three sequences."), ...v.seqs.map((s, i) => text(`${LETTERS[i]}${"\u00a0".repeat(5)}${termsText(makeSeq(s))}`)), text("Which sequence is arithmetic?")],
        full: [text("Work out the differences between terms in each sequence.")],
        frame: [text("Arithmetic: the terms go up or down by the same amount each time.")],
        work: [10, 10, 12],
        answers: [line(LETTERS[v.answer], "Sequence")],
        starter: (b) => [text("Which sequence is arithmetic?"), ...v.seqs.map((s, i) => text(`${LETTERS[i]}${"\u00a0".repeat(5)}${termsText(makeSeq(s))}`)), b(line(LETTERS[v.answer], "Sequence"))],
      });
    }
    if (v.level === 2) {
      const t = makeSeq(v.seqs[0]);
      const ds = diffs(t);
      return a5Card(template, {
        ask: [text("Here are the first five terms of a sequence."), text(termsText(t)), text("Is this an arithmetic sequence? Give a reason for your answer.")],
        full: [rowsTable([["Difference", ...ds.map((x) => `[${signed(x)}]`)]])],
        frame: [text("Work out the differences between terms next to each other.")],
        work: [8, 10, 12],
        answers: [choice(["Yes", "No"], v.seqs[0].kind === "arithmetic" ? 0 : 1)],
        reason: reasonLines(t),
        starter: (b) => [text("Is this sequence arithmetic? Give a reason."), text(termsText(t)), b(choice(["Yes", "No"], v.seqs[0].kind === "arithmetic" ? 0 : 1)), ...reasonLines(t)],
      });
    }
    if (v.level === 3) {
      return a5Card(template, {
        ask: [text("Here are the first four terms of a sequence."), text(termsText(seq(v.t1, v.d, 4))), text("Write down the term-to-term rule for this sequence.")],
        full: [line(signed(v.d), "From each term to the next:")],
        frame: [text("Do the terms go up or down? By how much each time?")],
        work: [8, 10, 12],
        answers: [line(ruleWords(v.d), "Rule:")],
        starter: (b) => [text("Write down the term-to-term rule for this sequence."), text(termsText(seq(v.t1, v.d, 4))), b(line(ruleWords(v.d), "Rule:"))],
      });
    }
    const t = geo(v, 5);
    return a5Card(template, {
      ask: [text("Here are the first four terms of a sequence."), text(termsText(t.slice(0, 4).map((f) => f.n))), text("Write down the term-to-term rule. Then work out the next term.")],
      full: [line(TIMES[v.times][0].d === 1 ? `×${TIMES[v.times][0].n}` : "×0.5", "1st term to 2nd term:")],
      frame: [text("The differences are not the same: what do you multiply each term by?")],
      work: [8, 10, 12],
      answers: [line(TIMES[v.times][1], "Rule:"), line(sn(t[4].n), "Next term:")],
      ...(v.times === 2 ? { worked: "Also right: divide by 2, or halve." } : {}),
      starter: () => [text("Write down the term-to-term rule and the next term."), text(termsText(t.slice(0, 4).map((f) => f.n))), line(TIMES[v.times][1], "Rule:"), line(sn(t[4].n), "Next term:")],
    });
  },
  checkTemplate,
};
/** Level 4's terms, worked out by multiplying (exact). */
function geo(v: FindRuleV, n: number): Fraction[] {
  const out: Fraction[] = [frac(v.t1)];
  while (out.length < n) out.push(mul(out.at(-1)!, TIMES[v.times][0]));
  return out;
}

/* ------------------------------------------------------------------------------------------------------------ */
/* a5.09-use-rule                                                                                                */

export type UseRuleV = { level: number; t1: number; d: number; k: number; m: number; c: number; words: number };
/** Level 3's multipliers. */
const MULTS: readonly [Fraction, string][] = [[frac(2), "multiply by 2"], [frac(3), "multiply by 3"], [frac(1, 2), "multiply by 0.5"]];
const ruleSentence = (v: UseRuleV) => (v.words === 0 ? `The term-to-term rule is \u2018${ruleWords(v.d)}\u2019.` : `Each term is ${Math.abs(v.d)} ${v.d > 0 ? "more" : "less"} than the term before.`);
const twoStep = (v: UseRuleV) => `multiply the previous term by ${v.m} and then ${v.c > 0 ? `add ${v.c}` : `subtract ${-v.c}`}`;
/** Terms by applying the rule again and again. */
function generate(v: UseRuleV, n: number): Fraction[] {
  const out: Fraction[] = [frac(v.t1)];
  while (out.length < n) {
    const p = out.at(-1)!;
    out.push(v.level <= 2 ? add(p, frac(v.d)) : v.level === 3 ? mul(p, MULTS[v.m][0]) : add(mul(p, frac(v.m)), frac(v.c)));
  }
  return out;
}

export const useRule: QuestionFamily<UseRuleV> = {
  id: "a5.09-use-rule",
  version: 1,
  objective: "A5.09",
  title: "Use a term-to-term rule",
  starterForm: true,
  levels: [
    { level: 1, name: "From the first term and rule", adds: "The first term and an add or subtract rule (or its description): write the next three terms." },
    { level: 2, name: "A later term", adds: "From the first four terms, work out a later term (8th to 15th) by adding on the difference." },
    { level: 3, name: "Multiply rules", adds: "The rule is multiply by 2, by 3 or by 0.5 (a non-linear sequence): write the next three terms." },
    { level: 4, name: "Two-step rules", adds: "Multiply the previous term, then add or subtract: work out the 4th or 5th term." },
  ],

  draw(r, level) {
    const base: UseRuleV = { level, t1: 0, d: 0, k: 0, m: 0, c: 0, words: r.int(0, 1) };
    if (level === 1) {
      const d = r.int(2, 12) * (r.chance(0.6) ? 1 : -1);
      return { ...base, t1: d > 0 ? r.int(-10, 40) : r.int(5, 80), d };
    }
    if (level === 2) {
      const d = r.int(2, 12) * (r.chance(0.7) ? 1 : -1);
      return { ...base, t1: d > 0 ? r.int(1, 30) : r.int(60, 150), d, k: r.int(8, 15) };
    }
    if (level === 3) {
      const m = r.int(0, 2);
      return { ...base, m, t1: m === 2 ? r.pick([1, 3, 5, 7, 9, 11, 13, 15, 25]) * 8 : m === 1 ? r.int(1, 10) : r.int(1, 15) };
    }
    return { ...base, t1: r.int(1, 8), m: r.int(2, 3), c: r.int(1, 5) * (r.chance(0.5) ? 1 : -1), k: r.pick([4, 5]) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const t = generate(v, level === 1 ? 5 : level === 2 ? v.k : level === 3 ? 4 : v.k);
    if (t.some((x) => x.d !== 1)) out.push("Every term is a whole number.");
    if (level === 1 && t.some((x) => x.n < -30 || x.n > 120)) out.push("Terms from −30 to 120.");
    if (level === 2 && t.some((x) => x.n < -60 || x.n > 200)) out.push("Terms from −60 to 200.");
    if (level === 3 && t.some((x) => x.n > 1000)) out.push("Terms up to 1000.");
    if (level === 4) {
      if (t.some((x) => x.n > 600 || x.n < 1)) out.push("Terms from 1 to 600.");
      if (t[1].n <= t[0].n) out.push("The sequence grows.");
    }
    return out;
  },

  answer(v) {
    const t = generate(v, level4n(v));
    if (v.level === 1) return listAnswer(t.slice(1, 4).map((x) => x.n));
    if (v.level === 2) return sn(t[v.k - 1].n);
    if (v.level === 3) return listAnswer(t.slice(1, 4).map((x) => x.n));
    return sn(t[v.k - 1].n);
  },

  // A second way, without stepping through the terms: level 1 and 2 from the first term plus (position − 1)
  // differences; level 3 the first term times a power of the multiplier; level 4 the closed form
  // m^(k−1)·t1 + c(m^(k−1) − 1)/(m − 1).
  check(v) {
    if (v.level === 1) return listAnswer([1, 2, 3].map((i) => v.t1 + i * v.d));
    if (v.level === 2) return sn(v.t1 + (v.k - 1) * v.d);
    if (v.level === 3) {
      const m = MULTS[v.m][0];
      return [1, 2, 3].map((i) => { let p = frac(1); for (let j = 0; j < i; j++) p = mul(p, m); return mul(frac(v.t1), p); }).map((f) => (f.d === 1 ? sn(f.n) : "not whole")).join(", ");
    }
    const pk = v.m ** (v.k - 1);
    const val = add(frac(pk * v.t1), div(mul(frac(v.c), sub(frac(pk), frac(1))), frac(v.m - 1)));
    return val.d === 1 ? sn(val.n) : "not whole";
  },

  key: (v) => `${v.level}|${v.t1}|${v.d}|${v.k}|${v.m}|${v.c}`,
  features: (v): Features =>
    v.level === 1 ? { rule: v.d > 0 ? "add" : "subtract", words: v.words ? "description" : "rule", negative: seq(v.t1, v.d, 5).some((x) => x < 0) ? "yes" : "no" }
      : v.level === 2 ? { way: v.d > 0 ? "up" : "down", term: v.k }
        : v.level === 3 ? { rule: MULTS[v.m][1] }
          : { m: v.m, c: v.c > 0 ? "add" : "subtract", term: v.k },

  card(v, template) {
    const t = generate(v, level4n(v)).map((x) => x.n);
    if (v.level === 1) {
      return a5Card(template, {
        ask: [text(`The first term of a sequence is ${sn(v.t1)}.`), text(ruleSentence(v)), text("Write down the next three terms of the sequence.")],
        full: [line(sn(t[1]), "2nd term:")],
        frame: [text(`Start at ${sn(v.t1)} and ${ruleWords(v.d)} each time.`)],
        work: [8, 8, 10],
        answers: [frame("", t.slice(1, 4).map((x, i) => ({ before: i ? "," : "", answer: sn(x) })))],
        starter: () => [text(`The first term of a sequence is ${sn(v.t1)}. ${ruleSentence(v)} Write down the next three terms.`), frame("", t.slice(1, 4).map((x, i) => ({ before: i ? "," : "", answer: sn(x) })))],
      });
    }
    if (v.level === 2) {
      return a5Card(template, {
        ask: [text("Here are the first four terms of a sequence."), text(termsText(t.slice(0, 4))), text(`Work out the ${ordinal(v.k)} term of the sequence.`)],
        full: [line(signed(v.d), "Difference between terms:"), text(`From the 1st term to the ${ordinal(v.k)} term is ${v.k - 1} differences.`)],
        frame: [text("Keep adding the difference, or count how many differences you need.")],
        work: [10, 14, 16],
        answers: [line(sn(t[v.k - 1]))],
        starter: (b) => [text(`Work out the ${ordinal(v.k)} term of this sequence.`), text(termsText(t.slice(0, 4))), b(line(sn(t[v.k - 1])))],
      });
    }
    if (v.level === 3) {
      return a5Card(template, {
        ask: [text(`The first term of a sequence is ${sn(v.t1)}.`), text(`The term-to-term rule is \u2018${MULTS[v.m][1]}\u2019.`), text("Write down the next three terms of the sequence.")],
        full: [line(sn(t[1]), "2nd term:")],
        frame: [text(v.m === 2 ? "Multiplying by 0.5 is the same as halving." : "Multiply each term to get the next one.")],
        work: [8, 8, 10],
        answers: [frame("", t.slice(1, 4).map((x, i) => ({ before: i ? "," : "", answer: sn(x) })))],
        starter: () => [text(`The first term of a sequence is ${sn(v.t1)}. The term-to-term rule is \u2018${MULTS[v.m][1]}\u2019. Write down the next three terms.`), frame("", t.slice(1, 4).map((x, i) => ({ before: i ? "," : "", answer: sn(x) })))],
      });
    }
    const shown = v.k === 5 ? 4 : 1;
    return a5Card(template, {
      ask: [
        ...(shown === 4 ? [text("Here are the first four terms of a number sequence."), text(termsText(t.slice(0, 4)))] : [text(`The first term of a number sequence is ${sn(v.t1)}.`)]),
        text("The rule to continue this sequence is"),
        text(twoStep(v)),
        text(`Work out the ${ordinal(v.k)} term of this sequence.`),
      ],
      full: shown === 4 ? [line(`${t[3]} × ${v.m} = ${t[3] * v.m}`, "First:")] : [line(sn(t[1]), "2nd term:"), line(sn(t[2]), "3rd term:")],
      frame: [text("Multiply first, then add or subtract.")],
      work: [8, 12, 14],
      answers: [line(sn(t[v.k - 1]))],
      starter: (b) => [
        text(shown === 4 ? `A sequence starts ${termsText(t.slice(0, 4))}` : `The first term of a sequence is ${sn(v.t1)}.`),
        text(`Rule: ${twoStep(v)}.`),
        text(`Work out the ${ordinal(v.k)} term.`),
        b(line(sn(t[v.k - 1]))),
      ],
    });
  },
  checkTemplate,
};
/** How many terms a card needs. */
const level4n = (v: UseRuleV) => (v.level === 1 ? 5 : v.level === 3 ? 4 : v.k);

export const A5_TERMS = [nextMissingTerm, findRule, useRule] as unknown as QuestionFamily<never>[];
export type { Item };
