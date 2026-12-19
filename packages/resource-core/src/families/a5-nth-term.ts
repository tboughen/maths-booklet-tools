/**
 * A5 nth-term families (Year 8, Pattern sniffing, taught from 4 February 2027; ./a5-helpers.ts).
 *
 * - a5.10-nth-term-terms (A5.10): terms from a position-to-term rule: the first three terms of 4n + 1, a later term
 *   ("The nth term of a sequence is 4n − 1. (a) Work out the 3rd term of the sequence.", JUN 2025 3F Q12a; JUN 2017 2F
 *   Q25b, NOV 2020 3F Q12b), and descending rules written number first (8 − 6n, NOV 2022 2F Q20).
 * - a5.12-find-nth-term (A5.12; serves A5.11): "Find an expression, in terms of n, for the nth term of this sequence."
 *   (NOV 2022 2F Q20a 7 13 19 25 31, JUN 2023 1F Q19, JUN 2024 1F Q20, NOV 2020 1F Q20), going up with a positive,
 *   zero or negative number after the times table, and going down (MOCK SET 04 3F Q21b), some into negatives.
 * - a5.13-is-it-a-term (A5.13): "Is 63 a number in this sequence? You must give a reason for your answer." (JUN 2025
 *   3F Q12b), "The nth term of a different sequence is 8 − 6n. Is −58 a term of this sequence? You must show how you get
 *   your answer." (NOV 2022 2F Q20b), "Explain why 52 is not a number in this sequence" (NOV 2023 3F Q8c). The reason
 *   is algebraic, as the scheme asks: nth term = N, solved; a whole n is a term.
 */
import type { Features, QuestionFamily } from "../engine/family";
import { div, frac, type Fraction } from "../engine/fraction";
import { a5Card, checkTemplate, choice, frame, line, listAnswer, nthText, nthValue, ordinal, rowsTable, ruled, sn, termsText, text, WORDS } from "./a5-helpers";

const termsOf = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => nthValue(a, b, i + 1));
/** "4 × 1 + 1 =" or "20 − 3 × 1 =" (help lines). */
const subst = (a: number, b: number, k: number) => (a > 0 ? `${a} × ${k}${b > 0 ? ` + ${b}` : b < 0 ? ` − ${-b}` : ""} =` : `${b} − ${-a} × ${k} =`);
/** A fraction as a mixed number: 15{3/4}, −2{1/3}, 7. */
function mixed(f: Fraction): string {
  if (f.d === 1) return sn(f.n);
  const s = f.n < 0 ? "−" : "", n = Math.abs(f.n), w = Math.floor(n / f.d), r = n - w * f.d;
  return `${s}${w ? w : ""}{${r}/${f.d}}`;
}

/* ------------------------------------------------------------------------------------------------------------ */
/* a5.10-nth-term-terms                                                                                          */

export type NthTermsV = { level: number; a: number; b: number; k: number };

export const nthTermTerms: QuestionFamily<NthTermsV> = {
  id: "a5.10-nth-term-terms",
  version: 1,
  objective: "A5.10",
  title: "Terms from the nth term",
  starterForm: true,
  levels: [
    { level: 1, name: "The first three terms", adds: "Put n = 1, 2, 3 into a rule such as 4n + 1 or 3n − 2." },
    { level: 2, name: "A later term", adds: "Work out one term further on (the 6th to the 100th) by putting that n into the rule." },
    { level: 3, name: "Rules that go down", adds: "Rules written number first, such as 20 − 3n: the first three terms or a later term, some negative." },
  ],

  draw(r, level) {
    if (level === 1) return { level, a: r.int(2, 9), b: r.int(-9, 12), k: 0 };
    if (level === 2) return { level, a: r.int(2, 12), b: r.int(-15, 15), k: r.pick([6, 7, 8, 9, 10, 11, 12, 15, 20, 25, 30, 50, 100]) };
    return { level, a: -r.int(2, 9), b: r.int(10, 60), k: r.chance(0.5) ? 0 : r.int(4, 20) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level <= 2 && v.a < 2) out.push("The rule goes up at levels 1 and 2 (never 1n).");
    if (level === 3 && (v.a > -2 || v.b <= 0)) out.push("Level 3 rules are written number first and go down.");
    if (level === 1 && v.a + v.b < 1) out.push("The first term is positive at level 1.");
    if (level === 1 && v.k !== 0) out.push("Level 1 asks the first three terms.");
    if (level === 2 && v.k < 6) out.push("A term further on at level 2.");
    if (level === 3 && v.k === 0 && nthValue(v.a, v.b, 1) < 1) out.push("The first term is positive.");
    if (level === 3 && v.k && nthValue(v.a, v.b, v.k) < -100) out.push("The term is at least −100.");
    return out;
  },

  answer: (v) => (v.k === 0 ? listAnswer(termsOf(v.a, v.b, 3)) : sn(nthValue(v.a, v.b, v.k))),
  // A second way: the first term, then keep adding the difference (the number in front of n).
  check(v) {
    const first = v.a + v.b;
    if (v.k === 0) return listAnswer([first, first + v.a, first + 2 * v.a]);
    let t = first;
    for (let i = 1; i < v.k; i++) t += v.a;
    return sn(t);
  },

  key: (v) => `${v.level}|${v.a}|${v.b}|${v.k}`,
  features: (v): Features => ({ ask: v.k === 0 ? "first three" : "a term", sign: v.b > 0 ? "plus" : v.b < 0 ? "minus" : "none", ...(v.level === 3 ? { negative: (v.k ? nthValue(v.a, v.b, v.k) : nthValue(v.a, v.b, 3)) < 0 ? "yes" : "no" } : {}) }),

  card(v, template) {
    const rule = nthText(v.a, v.b);
    const ask = [text(`The *n*th term of a sequence is ${rule}`), text(v.k === 0 ? "Write down the first three terms of the sequence." : `Work out the ${ordinal(v.k)} term of the sequence.`)];
    if (v.k === 0) {
      const t = termsOf(v.a, v.b, 3);
      return a5Card(template, {
        ask,
        full: [line(sn(t[0]), `1st term: ${subst(v.a, v.b, 1)}`)],
        frame: [text("Put *n* = 1, then *n* = 2, then *n* = 3 into the rule.")],
        work: [10, 12, 14],
        answers: [frame("", t.map((x, i) => ({ before: i ? "," : "", answer: sn(x) })))],
      });
    }
    // A later term: putting n into the rule is the skill, so the pupil copy never prints the substitution (sign-off
    // round 1, 19 Dec 2026). Full help names the step only; the worked substitution is on the answers copy only.
    const value = sn(nthValue(v.a, v.b, v.k));
    return a5Card(template, {
      ask,
      full: [text(`Put *n* = ${v.k} into the rule.`)],
      frame: [text("Replace *n* in the rule with the term number.")],
      work: [12, 14, 16],
      answers: [line(value, `${ordinal(v.k)} term =`)],
      worked: `${subst(v.a, v.b, v.k)} ${value}`,
    });
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* a5.12-find-nth-term                                                                                           */

export type FindNthV = { level: number; a: number; b: number; n: number };

export const findNthTerm: QuestionFamily<FindNthV> = {
  id: "a5.12-find-nth-term",
  version: 1,
  objective: "A5.12",
  title: "Find the nth term of a linear sequence",
  starterForm: true,
  levels: [
    { level: 1, name: "Going up, add a number", adds: "Terms going up: the difference's times table plus a number (3n + 2)." },
    { level: 2, name: "Going up, subtract or nothing", adds: "The terms are below the times table, or on it: 4n − 3, 5n." },
    { level: 3, name: "Going down", adds: "Terms going down by the same amount: a negative difference, written 30 − 4n." },
    { level: 4, name: "Going down past zero", adds: "Terms going down into negative numbers: 9 − 4n." },
  ],

  draw(r, level) {
    const n = r.pick([4, 5]);
    if (level === 1) return { level, a: r.int(2, 9), b: r.int(1, 12), n };
    if (level === 2) return { level, a: r.int(2, 9), b: r.chance(0.15) ? 0 : -r.int(1, 8), n };
    const a = -r.int(2, 9);
    if (level === 3) return { level, a, b: r.int(-a * n + 1, 60), n };
    return { level, a, b: r.int(-a + 1, -a * (n - 1)), n };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const t = termsOf(v.a, v.b, v.n);
    if (level <= 2 && v.a < 2) out.push("Going up by at least 2.");
    if (level >= 3 && v.a > -2) out.push("Going down by at least 2.");
    if (level === 1 && v.b < 1) out.push("Level 1 adds a number.");
    if (level === 2 && (v.b > 0 || t[0] < 1)) out.push("Level 2 subtracts (or adds nothing) and starts positive.");
    if (level === 3 && t.some((x) => x < 1)) out.push("Level 3 terms stay positive.");
    if (level === 4 && (t[0] < 1 || t.at(-1)! >= 0)) out.push("Level 4 starts positive and goes below zero.");
    return out;
  },

  answer: (v) => nthText(v.a, v.b),
  // A second way: from the last two terms shown only. The difference is the number in front of n; the last term take
  // away that many lots of its position is the number left over.
  check(v) {
    const t = termsOf(v.a, v.b, v.n);
    const d = t[v.n - 1] - t[v.n - 2];
    if (!t.every((x, i) => i === 0 || x - t[i - 1] === d)) return "not linear";
    return nthText(d, t[v.n - 1] - d * v.n);
  },

  key: (v) => `${v.level}|${v.a}|${v.b}|${v.n}`,
  features: (v): Features => ({ difference: Math.abs(v.a), shown: v.n, sign: v.b > 0 ? "plus" : v.b < 0 ? "minus" : "none" }),

  card(v, template) {
    const t = termsOf(v.a, v.b, v.n);
    const dn = v.a === -1 ? "−*n*" : `${sn(v.a)}*n*`;
    return a5Card(template, {
      ask: [text(`Here are the first ${WORDS[v.n]} terms of an arithmetic sequence.`), text(termsText(t)), text("Find an expression, in terms of *n*, for the *n*th term of this sequence.")],
      full: [
        line(v.a > 0 ? `+${v.a}` : sn(v.a), "Difference:"),
        rowsTable([["*n*", ...t.map((_, i) => String(i + 1))], ["Term", ...t.map(sn)], [`[${dn}]`, ...t.map((_, i) => `[${sn(v.a * (i + 1))}]`)]]),
        text("How do you get from each number in the bottom row to the term?"),
      ],
      frame: [text("Find the difference, then compare the terms with that times table.")],
      work: [8, 16, 18],
      answers: [line(nthText(v.a, v.b))],
      starter: (b) => [text("Find an expression for the *n*th term of this sequence."), text(termsText(t)), b(line(nthText(v.a, v.b)))],
    });
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* a5.13-is-it-a-term                                                                                            */

export type IsTermV = { level: number; a: number; b: number; N: number };
const position = (v: IsTermV): Fraction => div(frac(v.N - v.b), frac(v.a));
const given = (level: number) => level === 1 || level === 3;

export const isItATerm: QuestionFamily<IsTermV> = {
  id: "a5.13-is-it-a-term",
  version: 1,
  objective: "A5.13",
  title: "Is a number a term of the sequence?",
    levels: [
    { level: 1, name: "From the nth term", adds: "The nth term is given: solve nth term = N; a whole-number n means N is a term." },
    { level: 2, name: "From the terms", adds: "Only the first four terms are given: find the nth term first, then solve." },
    { level: 3, name: "Going down", adds: "A rule that goes down (8 − 6n) and a negative number to test." },
    { level: 4, name: "Terms going down", adds: "Four terms going down: find the nth term, then test a number that may be negative." },
  ],

  draw(r, level) {
    const yes = r.chance(0.5);
    if (level <= 2) {
      const a = r.int(2, 9), b = r.int(-6, 12), k = r.int(8, 30);
      return { level, a, b, N: a * k + b + (yes ? 0 : r.int(1, a - 1)) };
    }
    const a = -r.int(2, 9), b = r.int(10, 100), k = r.int(6, 30);
    return { level, a, b, N: a * k + b - (yes ? 0 : r.int(1, -a - 1)) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const t = termsOf(v.a, v.b, 4);
    const k = position(v);
    if (level <= 2 && v.a < 2) out.push("Going up by at least 2.");
    if (level >= 3 && v.a > -2) out.push("Going down by at least 2.");
    if (level === 2 && (t[0] < 1 || v.b === 0)) out.push("The first term is positive and the sequence is not a times table.");
    if (level <= 2 && (v.N < 30 || v.N > 300)) out.push("The number is from 30 to 300.");
    if (level === 3 && v.N >= 0) out.push("Level 3 tests a negative number.");
    if (level === 4 && (t[0] < 1 || v.N < -150)) out.push("The terms start positive and the number is at least −150.");
    if (k.n / k.d <= 4) out.push("The number is beyond the terms shown.");
    return out;
  },

  answer(v) {
    const k = position(v);
    return `${k.d === 1 ? "Yes" : "No"}: ${nthText(v.a, v.b)} = ${sn(v.N)} gives *n* = ${mixed(k)}${k.d === 1 ? "" : ", not a whole number"}`;
  },
  // A second way: write the terms out (adding the difference each time) until they pass the number.
  check(v) {
    let t = v.a + v.b, n = 1;
    while (v.a > 0 ? t < v.N : t > v.N) { t += v.a; n++; }
    const k = position(v);
    return t === v.N ? `Yes: ${nthText(v.a, v.b)} = ${sn(v.N)} gives *n* = ${n}` : `No: ${nthText(v.a, v.b)} = ${sn(v.N)} gives *n* = ${mixed(k)}, not a whole number`;
  },

  key: (v) => `${v.level}|${v.a}|${v.b}|${v.N}`,
  features: (v): Features => ({ answer: position(v).d === 1 ? "yes" : "no", difference: Math.abs(v.a) }),

  card(v, template) {
    const rule = nthText(v.a, v.b), k = position(v), yes = k.d === 1;
    const ask = given(v.level)
      ? [text(`The *n*th term of a sequence is ${rule}`), text(`Is ${sn(v.N)} a term of this sequence? You must show how you get your answer.`)]
      : [text("Here are the first four terms of a sequence."), text(termsText(termsOf(v.a, v.b, 4))), text(`Is ${sn(v.N)} a number in this sequence? You must give a reason for your answer.`)];
    const pieces = [...(given(v.level) ? [] : [`*n*th term = ${rule}`]), `${rule} = ${sn(v.N)}`, `*n* = ${mixed(k)}${yes ? `, so ${sn(v.N)} is the ${ordinal(k.n)} term` : ", not a whole number"}`];
    const reason = pieces.map(ruled);
    return a5Card(template, {
      ask,
      full: given(v.level) ? [text(`Solve ${rule} = ${sn(v.N)}.`)] : [line(rule, "*n*th term:")],
      frame: [text(given(v.level) ? "Make the *n*th term equal to the number and solve for *n*." : "Find the *n*th term first.")],
      work: [12, 14, 16],
      answers: [choice(["Yes", "No"], yes ? 0 : 1)],
      reason,
    });
  },
  checkTemplate,
};

export const A5_NTH = [nthTermTerms, findNthTerm, isItATerm] as unknown as QuestionFamily<never>[];
