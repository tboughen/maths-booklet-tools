/**
 * A5 special sequences and Fibonacci-type sequences (Year 8, Pattern sniffing, taught from 4 February 2027;
 * ./a5-helpers.ts).
 *
 * - a5.14-special-sequences (A5.14): name square, cube and triangular number sequences, their next terms ("Here are the
 *   first five terms of a sequence. 1 3 6 10 15. Write down the next two terms of the sequence.", NOV 2019 3F Q8) and a
 *   later term ("Here are the first four terms of the sequence of triangle numbers. Find the 8th term of this
 *   sequence.", NOV 2021 1F Q13b, worded "triangular numbers" here as at levels 1 and 2; JUN 2017 1F Q11).
 * - a5.17-fibonacci (A5.17; serves A5.15, A5.16): the next two terms of a Fibonacci sequence (JUN 2019 2F Q28a,
 *   3 3 6 9 15), the first two terms working backwards, a later term in letters ("The first three terms of a different
 *   Fibonacci sequence are a a 2a. Find the 6th term", JUN 2019 2F Q28b) and the value of a from a term or a sum
 *   (NOV 2021 3F Q25 a 2a 3a 5a, sum of the first five 228; JUN 2025 2F Q29 a 3a 4a, 5th term 286).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { a5Card, checkTemplate, frame, line, ordinal, rowsTable, sn, termsText, text, WORDS, type Item } from "./a5-helpers";

const tick = (options: string[], answer: number): Item => ({ type: "choice", mode: "tick", options, answer }) as unknown as Item;

/* ------------------------------------------------------------------------------------------------------------ */
/* a5.14-special-sequences                                                                                       */

const KINDS = ["square", "cube", "triangular"] as const;
type Kind = (typeof KINDS)[number];
const NAMES: Record<Kind, string> = { square: "square numbers", cube: "cube numbers", triangular: "triangular numbers" };
const nthSpecial = (kind: Kind, k: number) => (kind === "square" ? k * k : kind === "cube" ? k * k * k : (k * (k + 1)) / 2);
/** The second way: build each sequence by adding (odd numbers for squares, 1, 2, 3 ... for triangular numbers,
 * 1, 7, 19, 37 ... (themselves growing by 6 more each time) for cubes). */
function byAdding(kind: Kind, k: number): number {
  const grow = kind === "cube" ? 6 : 0;
  let t = 0, step = 1, g = 0;
  for (let i = 1; i <= k; i++) {
    t += step;
    if (kind === "square") step += 2;
    else if (kind === "triangular") step += 1;
    else { g += grow; step += g; }
  }
  return t;
}

export type SpecialV = { level: number; kind: Kind; start: number; shown: number; k: number };
const shownOf = (v: SpecialV) => Array.from({ length: v.shown }, (_, i) => nthSpecial(v.kind, v.start + i));

export const specialSequences: QuestionFamily<SpecialV> = {
  id: "a5.14-special-sequences",
  version: 1,
  objective: "A5.14",
  title: "Square, cube and triangular numbers",
  starterForm: true,
  levels: [
    { level: 1, name: "Name the sequence", adds: "Circle square, cube or triangular numbers for terms in a row, then write the next term." },
    { level: 2, name: "The next two terms", adds: "Terms in a row from further on, not named: write the next two (triangular numbers add one more each time)." },
    { level: 3, name: "A later term", adds: "The sequence is named: work out the 5th to 20th term (cubes to the 12th)." },
  ],

  draw(r, level) {
    const kind = r.pick(level === 2 ? (["square", "triangular", "triangular", "cube"] as const) : KINDS);
    if (level === 3) return { level, kind, start: 1, shown: 4, k: kind === "cube" ? r.int(5, 12) : r.int(6, 20) };
    return { level, kind, start: kind === "cube" ? r.int(1, 3) : r.int(1, level === 1 ? 8 : 10), shown: r.pick([4, 5]), k: 0 };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const t = shownOf(v);
    if (level < 3 && nthSpecial(v.kind, v.start + v.shown + (level === 2 ? 1 : 0)) > (v.kind === "cube" ? 520 : 400)) out.push("Terms up to 400 (cubes 512).");
    if (level < 3 && v.k) out.push("No later term at levels 1 and 2.");
    if (level === 3 && (v.start !== 1 || v.k <= v.shown)) out.push("Level 3 shows the first terms and asks a later one.");
    if (t.length < 4) out.push("At least four terms.");
    return out;
  },

  answer(v) {
    const next = (j: number) => nthSpecial(v.kind, v.start + v.shown + j);
    if (v.level === 1) return `${NAMES[v.kind]}, ${next(0)}`;
    if (v.level === 2) return `${next(0)}, ${next(1)}`;
    return sn(nthSpecial(v.kind, v.k));
  },
  check(v) {
    const next = (j: number) => byAdding(v.kind, v.start + v.shown + j);
    // Which kind: the one whose own terms match the terms shown, built by adding.
    const kind = KINDS.find((k) => shownOf(v).every((x, i) => byAdding(k, v.start + i) === x)) ?? "square";
    if (v.level === 1) return `${NAMES[kind]}, ${next(0)}`;
    if (v.level === 2) return `${next(0)}, ${next(1)}`;
    return sn(byAdding(v.kind, v.k));
  },

  key: (v) => `${v.level}|${v.kind}|${v.start}|${v.shown}|${v.k}`,
  features: (v): Features => ({ kind: v.kind, ...(v.level < 3 ? { first: v.start === 1 ? "first terms" : "further on" } : {}) }),

  card(v, template) {
    const t = shownOf(v);
    const intro = v.start === 1 ? `Here are the first ${WORDS[v.shown]} terms of a sequence.` : `Here are ${WORDS[v.shown]} terms in a row from a sequence.`;
    const diffs = t.slice(1).map((x, i) => x - t[i]);
    const diffFrame = rowsTable([["Difference", ...diffs.map((d) => `[+${d}]`)]]);
    if (v.level === 1) {
      return a5Card(template, {
        ask: [text(intro), text(termsText(t)), text("What type of numbers are these? Circle your answer.")],
        full: [diffFrame],
        frame: [text("Try 1 × 1, 2 × 2 ...; 1 × 1 × 1, 2 × 2 × 2 ...; or 1, 1 + 2, 1 + 2 + 3 ...")],
        work: [8, 8, 10],
        answers: [tick(KINDS.map((k) => NAMES[k]), KINDS.indexOf(v.kind)), text("Write down the next term."), line(String(nthSpecial(v.kind, v.start + v.shown)))],
        starter: () => [text(`What type of numbers are these?${"\u00a0".repeat(4)}${termsText(t)}`), { type: "choice", mode: "circle", options: ["square", "cube", "triangular"], answer: KINDS.indexOf(v.kind) } as unknown as Item, line(String(nthSpecial(v.kind, v.start + v.shown)), "Next term:")],
      });
    }
    if (v.level === 2) {
      const n0 = nthSpecial(v.kind, v.start + v.shown), n1 = nthSpecial(v.kind, v.start + v.shown + 1);
      return a5Card(template, {
        ask: [text(intro), text(termsText(t)), text("Write down the next two terms of the sequence.")],
        full: [diffFrame],
        frame: [text("Are these square, cube or triangular numbers?")],
        work: [8, 10, 12],
        answers: [frame("", [{ answer: String(n0) }, { before: ",", answer: String(n1) }])],
        starter: (b) => [text("Write down the next two terms of this sequence."), text(termsText(t)), b(frame("", [{ answer: String(n0) }, { before: ",", answer: String(n1) }]))],
      });
    }
    // Knowing the nth square, cube or triangular number is the skill, so the pupil copy never prints the method
    // ("13 × 13 =") (sign-off round 1, 19 Dec 2026): a plain labelled answer line, the worked line on the answers copy.
    const value = sn(nthSpecial(v.kind, v.k));
    const label = `${ordinal(v.k)} term =`;
    const worked = v.kind === "square" ? `${v.k} × ${v.k} = ${value}` : v.kind === "cube" ? `${v.k} × ${v.k} × ${v.k} = ${value}` : `1 + 2 + 3 + ... + ${v.k} = ${value}`;
    return a5Card(template, {
      ask: [text(`Here are the first four terms of the sequence of ${NAMES[v.kind]}.`), text(termsText(t)), text(`Find the ${ordinal(v.k)} term of this sequence.`)],
      full: [diffFrame],
      frame: [text(v.kind === "triangular" ? "Each term adds one more than the last time." : v.kind === "square" ? "How is each square number made from its position?" : "How is each cube number made from its position?")],
      work: [12, 14, 16],
      answers: [line(value, label)],
      worked,
      starter: (b) => [text(`The first four ${NAMES[v.kind]}: find the ${ordinal(v.k)} one.`), text(termsText(t)), b(line(value, label))],
    });
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* a5.17-fibonacci                                                                                               */

/** Coefficients of a and b in a Fibonacci sequence starting [a, b] (term k from 1). */
function coefs(k: number): [number, number] {
  let x: [number, number] = [1, 0], y: [number, number] = [0, 1];
  for (let i = 1; i < k; i++) [x, y] = [y, [x[0] + y[0], x[1] + y[1]]];
  return x;
}
/** The kth Fibonacci number (F1 = F2 = 1, F0 = 0), by Binet's formula: the second way. */
const fibBinet = (k: number) => Math.round(((1 + Math.sqrt(5)) / 2) ** k / Math.sqrt(5));
/** A term c·letter in letters: "*a*", "3*a*". */
const lt = (c: number, letter: string) => (c === 1 ? `*${letter}*` : `${c}*${letter}*`);
const expr = (ca: number, cb: number) => [ca ? lt(ca, "a") : "", cb ? lt(cb, "b") : ""].filter(Boolean).join(" + ");

export type FibV = { level: number; p: number; q: number; k: number; letters: "ab" | "a"; fact: "term" | "sum"; a: number };
function terms(p: number, q: number, n: number) {
  const out = [p, q];
  while (out.length < n) out.push(out.at(-1)! + out.at(-2)!);
  return out.slice(0, n);
}

export const fibonacci: QuestionFamily<FibV> = {
  id: "a5.17-fibonacci",
  version: 1,
  objective: "A5.17",
  title: "Fibonacci-type sequences",
  starterForm: true,
  levels: [
    { level: 1, name: "The next two terms", adds: "Add the two terms before: the next two terms of a Fibonacci sequence (1 1 2 3 5 or other starts)." },
    { level: 2, name: "Work backwards", adds: "Only the 3rd, 4th and 5th terms are given: subtract to find the first two." },
    { level: 3, name: "Terms in letters", adds: "The first terms are a and b, or two multiples of a: write a later term in letters, simplified." },
    { level: 4, name: "Find a", adds: "The first terms are in a; a later term or the sum of the first five is given: work out a." },
  ],

  draw(r, level) {
    const base: FibV = { level, p: 0, q: 0, k: 0, letters: "a", fact: "term", a: 0 };
    if (level === 1) return r.chance(0.12) ? { ...base, p: 1, q: 1 } : { ...base, p: r.int(1, 10), q: r.int(1, 12) };
    if (level === 2) return { ...base, p: r.int(1, 12), q: r.int(1, 15) };
    if (level === 3) return r.chance(0.4) ? { ...base, letters: "ab", p: 1, q: 1, k: r.int(4, 7) } : { ...base, letters: "a", p: r.int(1, 4), q: r.int(1, 5), k: r.int(5, 7) };
    return { ...base, p: r.int(1, 3), q: r.int(1, 4), fact: r.chance(0.5) ? "term" : "sum", k: r.int(5, 6), a: r.int(2, 20) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level <= 2 && terms(v.p, v.q, 7).at(-1)! > 250) out.push("Terms up to 250.");
    if (level === 2 && v.p === v.q) out.push("The first two terms differ at level 2.");
    if (level === 3 && v.letters === "a" && v.p === v.q && v.p !== 1) out.push("Two equal first terms are a and a.");
    if (level === 4) {
      const total = v.fact === "sum" ? terms(v.p, v.q, 5).reduce((s, x) => s + x, 0) * v.a : terms(v.p, v.q, v.k)[v.k - 1] * v.a;
      if (total > 600) out.push("The given number is at most 600.");
      if (v.fact === "sum" && v.k !== 5) out.push("The sum is of the first five terms.");
    }
    return out;
  },

  answer(v) {
    if (v.level === 1) { const t = terms(v.p, v.q, 7); return `${t[5]}, ${t[6]}`; }
    if (v.level === 2) return `${v.p}, ${v.q}`;
    if (v.level === 3) {
      const [ca, cb] = coefs(v.k);
      return v.letters === "ab" ? expr(ca, cb) : lt(ca * v.p + cb * v.q, "a");
    }
    return String(v.a);
  },

  // A second way: level 1 term k is F(k−2)·p + F(k−1)·q (Binet); level 2 subtracts back from the terms shown; level 3
  // uses Binet's coefficients; level 4 tries each whole a from 1 to 40 in the sequence itself.
  check(v) {
    const T = (k: number, p: number, q: number) => fibBinet(k - 2) * p + fibBinet(k - 1) * q;
    if (v.level === 1) return `${T(6, v.p, v.q)}, ${T(7, v.p, v.q)}`;
    if (v.level === 2) {
      const t = terms(v.p, v.q, 5);
      const second = t[3] - t[2], first = t[2] - second;
      return `${first}, ${second}`;
    }
    if (v.level === 3) {
      const ca = fibBinet(v.k - 2), cb = fibBinet(v.k - 1);
      return v.letters === "ab" ? expr(ca, cb) : lt(ca * v.p + cb * v.q, "a");
    }
    const target = fact(v);
    for (let a = 1; a <= 40; a++) {
      const t = terms(v.p * a, v.q * a, Math.max(5, v.k));
      if ((v.fact === "sum" ? t.slice(0, 5).reduce((s, x) => s + x, 0) : t[v.k - 1]) === target) return String(a);
    }
    return "none";
  },

  key: (v) => `${v.level}|${v.p}|${v.q}|${v.k}|${v.letters}|${v.fact}|${v.a}`,
  features: (v): Features =>
    v.level <= 2 ? { start: v.p === v.q ? "equal" : v.p < v.q ? "up" : "down" }
      : v.level === 3 ? { letters: v.letters, term: v.k }
        : { fact: v.fact, start: `${v.p},${v.q}` },

  card(v, template) {
    if (v.level === 1) {
      const t = terms(v.p, v.q, 7);
      return a5Card(template, {
        ask: [text("Here are the first five terms of a Fibonacci sequence."), text(termsText(t.slice(0, 5))), text("Write down the next two terms of the sequence.")],
        full: [line(String(t[5]), `6th term: ${t[3]} + ${t[4]} =`)],
        frame: [text("Each term is the sum of the two terms before it.")],
        work: [8, 8, 10],
        answers: [frame("", [{ answer: String(t[5]) }, { before: ",", answer: String(t[6]) }])],
        starter: (b) => [text("Write down the next two terms of this Fibonacci sequence."), text(termsText(t.slice(0, 5))), b(frame("", [{ answer: String(t[5]) }, { before: ",", answer: String(t[6]) }]))],
      });
    }
    if (v.level === 2) {
      const t = terms(v.p, v.q, 5);
      return a5Card(template, {
        ask: [text("Here are the first five terms of a Fibonacci sequence."), text(termsText([null, null, t[2], t[3], t[4]])), text("Work out the first two terms.")],
        full: [line(String(v.q), `2nd term: ${t[3]} − ${t[2]} =`)],
        frame: [text("The 4th term is the 2nd term + the 3rd term.")],
        work: [10, 12, 14],
        answers: [frame("", [{ answer: String(v.p) }, { before: ",", answer: String(v.q) }])],
        starter: (b) => [text("Work out the first two terms of this Fibonacci sequence."), text(termsText([null, null, t[2], t[3], t[4]])), b(frame("", [{ answer: String(v.p) }, { before: ",", answer: String(v.q) }]))],
      });
    }
    const [ca, cb] = coefs(3);
    if (v.level === 3) {
      const first = v.letters === "ab" ? ["*a*", "*b*"] : [lt(v.p, "a"), lt(v.q, "a")];
      const third = v.letters === "ab" ? expr(ca, cb) : lt(v.p + v.q, "a");
      // The answer line names the term asked; the 3rd term is only a first working step (sign-off round 1, 19 Dec 2026).
      const asked = `${ordinal(v.k)} term =`;
      return a5Card(template, {
        ask: [text(`The first two terms of a Fibonacci sequence are`), text(termsText(first)), text(`Find the ${ordinal(v.k)} term of this sequence. Simplify your answer.`)],
        full: [line(third, "First step, the 3rd term:")],
        frame: [text("Add the two terms before, collecting like terms.")],
        work: [12, 16, 18],
        answers: [line(this.answer(v), asked)],
        starter: (b) => [text(`A Fibonacci sequence starts ${termsText(first)}`), text(`Find the ${ordinal(v.k)} term. Simplify your answer.`), b(line(this.answer(v), asked))],
      });
    }
    const t = [lt(v.p, "a"), lt(v.q, "a"), lt(v.p + v.q, "a")];
    const c = v.fact === "sum" ? terms(v.p, v.q, 5).reduce((s, x) => s + x, 0) : terms(v.p, v.q, v.k)[v.k - 1];
    return a5Card(template, {
      ask: [
        text("The first three terms of a Fibonacci sequence are"),
        text(termsText(t)),
        text(v.fact === "sum" ? `The sum of the first five terms of this sequence is ${fact(v)}` : `The ${ordinal(v.k)} term of this sequence is ${fact(v)}`),
        text("Work out the value of *a*."),
      ],
      full: [line(lt(c, "a"), v.fact === "sum" ? "Sum of the first five terms:" : `${ordinal(v.k)} term:`)],
      frame: [text(v.fact === "sum" ? "Write the first five terms in *a*, then add them." : `Write the terms in *a* up to the ${ordinal(v.k)} term.`)],
      work: [14, 18, 22],
      answers: [line(String(v.a), "*a* =")],
      starter: (b) => [text(`A Fibonacci sequence starts ${termsText(t)}`), text(`${v.fact === "sum" ? "The sum of the first five terms" : `The ${ordinal(v.k)} term`} is ${fact(v)}. Work out *a*.`), b(line(String(v.a), "*a* ="))],
    });
  },
  checkTemplate,
};
/** Level 4's given number: the term or the sum for the drawn a. */
const fact = (v: FibV) => (v.fact === "sum" ? terms(v.p, v.q, 5).reduce((s, x) => s + x, 0) * v.a : terms(v.p, v.q, v.k)[v.k - 1] * v.a);

export const A5_SPECIAL = [specialSequences, fibonacci] as unknown as QuestionFamily<never>[];
