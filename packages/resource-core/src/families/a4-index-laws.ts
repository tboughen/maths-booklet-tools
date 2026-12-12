/**
 * A4 families a4.04, a4.05 and a4.06 (engine-first A4, 11 Dec 2026). Shared card form: ./a4-helpers.ts.
 *
 * - a4.04-multiply-powers: 1 Powers of a number (3^2 × 3^3 = 3^5), 2 Powers of a letter, 3 Coefficients
 *   (3a^2 × 4a^5 = 12a^7, sometimes a second letter as in A4.04 Q19 to Q20). Help "full" is the line A4.04 prints
 *   under its first Your turn ("(3 × 3) × (3 × 3 × 3)"; "2 × 3 × x^3 × x^2" in stage 3), "frame" the empty brackets
 *   of its second card (Coefficients: and one line a letter in stage 3). Answers stay in index form, never evaluated.
 * - a4.05-divide-powers: 1 Powers of a number, 2 Powers of a letter (÷ or a stacked fraction), 3 Coefficients
 *   (20x^6 ÷ 4x^2 = 5x^4), 4 Every letter cancels (a^0 = 1, Tim 11 Dec 2026: answer 1, or the rest with that letter
 *   gone: 14m^7n^3 ÷ 7m^2n^3 = 2m^5). Help as A4.05: Top: and Bottom: written in full, then the Coefficients: line.
 *   No answer has a negative index (NP16.06 is Year 10).
 * - a4.06-power-of-power: 1 A power of a power ((a^3)^4), 2 A number in the bracket ((2a^3)^2 = 4a^6),
 *   3 Power of a power, then multiply or divide ((a^2)^3 × a^4, {(m^2)^4/m^5}). Help as A4.06: "= 5^4 × 5^4" written
 *   out, the Number and Letters blanks, the "(a^3)^2 =" step.
 *
 * Every term is a coefficient and a list of bases with their indices. A number base ("3" in 3^2) is kept as a base,
 * never multiplied out. Each answer is worked out by the index laws (add, subtract, multiply the indices) and checked
 * by writing every power in full as a list of factors, cancelling pairs and counting what is left.
 */
import type { QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import type { Card } from "../schema";
import { NB, a4Card, alg, answerLine, ask, checkA4Template, formOf, helpOf, text, working } from "./a4-helpers";

type Item = Card["items"][number];
/** Bases and their indices, in printed order: [["m", 7], ["n", 3]] is m^7n^3; [["3", 2]] is 3^2. */
type Pw = [string, number][];
type Term = { c: number; p: Pw };

const LETTERS = ["a", "b", "c", "d", "h", "k", "m", "n", "p", "t", "w", "x", "y", "z"] as const;
const PAIRS = [["a", "b"], ["m", "n"], ["x", "y"], ["p", "q"], ["c", "d"], ["h", "k"]] as const;
const isNumberBase = (b: string) => /^\d+$/.test(b);

/** A term in plain algebra: 1 before letters left out, index 1 left out ("3a^2b", "3^2", "x"). */
function plain(t: Term): string {
  const head = t.c === 1 && t.p.length ? "" : String(t.c);
  return head + t.p.map(([b, e]) => (e === 1 ? b : `${b}^${e}`)).join("");
}
const mk = (t: Term) => alg(plain(t));
/** One base to a power in booklet markup ("*a*^3", "5^2", "*x*"). */
const pow = (b: string, e: number) => mk({ c: 1, p: [[b, e]] });
/** "a × a × a" in booklet markup. */
const inFull = (b: string, e: number) => alg(Array(e).fill(b).join(" × "));

const primes = (n: number): number[] => {
  const out: number[] = [];
  for (let d = 2; n > 1; d++) while (n % d === 0) { out.push(d); n /= d; }
  return out;
};
/** A term written in full as factors: the coefficient's prime factors, then each base once per index. */
type Factor = { kind: "c"; v: number } | { kind: "b"; b: string };
const factors = (t: Term): Factor[] => [
  ...primes(t.c).map((v) => ({ kind: "c", v }) as Factor),
  ...t.p.flatMap(([b, e]) => Array.from({ length: e }, () => ({ kind: "b", b }) as Factor)),
];
/**
 * The second way of working: cancel each bottom factor against a matching top factor (refuses a bottom factor with
 * nothing to cancel), then count the bases left and multiply the numbers left. Bases keep the order they first appear.
 */
function countFactors(top: Factor[], bottom: Factor[] = [], order: string[] = []): string {
  const left = [...top];
  for (const f of bottom) {
    const i = left.findIndex((g) => g.kind === f.kind && (f.kind === "c" ? g.kind === "c" && g.v === f.v : g.kind === "b" && g.b === f.b));
    if (i < 0) throw new Error("A factor on the bottom has nothing on top to cancel.");
    left.splice(i, 1);
  }
  let c = 1;
  const count = new Map<string, number>(order.map((b) => [b, 0]));
  for (const f of left) {
    if (f.kind === "c") c *= f.v;
    else count.set(f.b, (count.get(f.b) ?? 0) + 1);
  }
  return mk({ c, p: [...count.entries()].filter(([, e]) => e > 0) });
}
/** Bases of the terms in the order they first appear. */
const basesOf = (terms: readonly Term[]) => [...new Set(terms.flatMap((t) => t.p.map(([b]) => b)))];
/** Each base's total index over the terms, sign +1 to add or −1 to take away. */
function addIndices(parts: readonly { t: Term; sign: number }[]): Pw {
  const order = basesOf(parts.map((x) => x.t));
  return order.map((b) => [b, parts.reduce((s, x) => s + x.sign * (x.t.p.find(([k]) => k === b)?.[1] ?? 0), 0)] as [string, number]);
}
const idx = (t: Term, b: string) => t.p.find(([k]) => k === b)?.[1] ?? 0;

/** Room to write n factors at handwriting size, as A4.04 prints it (N19). */
const gap = (n: number) => "(" + NB.repeat(9 * n) + ")";
/**
 * Lines of a product of groups, each group on its own line after a "× ", as A4.04 prints its frames
 * ("(   )" then "× (   )"); a power with index 1 is written bare and kept on the line beside the group next to it.
 */
function groupLines(groups: readonly { s: string; bare: boolean }[]): string[] {
  const lines: string[] = [];
  let lastBare = false;
  groups.forEach((g, i) => {
    const piece = (i ? "× " : "") + g.s;
    if (i && (lastBare || g.bare)) lines[lines.length - 1] += " " + piece;
    else lines.push(piece);
    lastBare = g.bare;
  });
  return lines;
}

/** A full-width answer line (A4.05's answer()), for a power written in full. */
const fullLine = (answer: string, prefix: string): Item => ({ ...(answerLine(answer, "", prefix) as object), inline: false }) as Item;

const product = (xs: readonly number[]) => xs.reduce((a, b) => a * b, 1);
const pickLetter = (r: Random) => r.pick(LETTERS);

/* ------------------------------------------------------------------------------------------------------------ */
/* a4.04-multiply-powers                                                                                         */

/** Terms multiplied: levels 1 and 2 have one base and coefficient 1; level 3 has coefficients and one or two letters. */
type MulV = { level: number; terms: Term[] };

const mulExpr = (v: MulV) => v.terms.map(mk).join(" × ");
const mulAnswerTerm = (v: MulV): Term => ({ c: product(v.terms.map((t) => t.c)), p: addIndices(v.terms.map((t) => ({ t, sign: 1 }))) });

export const multiplyPowers: QuestionFamily<MulV> = {
  id: "a4.04-multiply-powers",
  version: 1,
  objective: "A4.04",
  title: "Multiply powers: add the indices",
  levels: [
    { level: 1, name: "Powers of a number", adds: "Two powers of the same number, such as 3² × 3³, written as a single power." },
    { level: 2, name: "Powers of a letter", adds: "Powers of a letter, sometimes three of them or one with no index written." },
    { level: 3, name: "Coefficients", adds: "Numbers in front to multiply as well, such as 3a² × 4a³, sometimes with a second letter." },
  ],
  draw(r, level) {
    if (level === 1) {
      const b = String(r.int(2, 10));
      return { level, terms: [r.int(1, 7), r.int(1, 7)].map((e) => ({ c: 1, p: [[b, e]] as Pw })) };
    }
    if (level === 2) {
      const b = pickLetter(r);
      const n = r.chance(0.3) ? 3 : 2;
      return { level, terms: Array.from({ length: n }, () => ({ c: 1, p: [[b, r.int(1, 7)]] as Pw })) };
    }
    const letters: readonly string[] = r.chance(0.35) ? r.pick(PAIRS) : [pickLetter(r)];
    return { level, terms: [0, 1].map(() => ({ c: r.int(2, 9), p: letters.map((l) => [l, r.int(1, 6)] as [string, number]) })) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const bases = basesOf(v.terms);
    const total = addIndices(v.terms.map((t) => ({ t, sign: 1 })));
    if (level <= 2) {
      if (bases.length !== 1) out.push("Every power has the same base.");
      if (level === 1 && !(bases.every(isNumberBase) && v.terms.length === 2)) out.push("Two powers of a number from 2 to 10.");
      if (level === 2 && (bases.some(isNumberBase) || v.terms.length < 2 || v.terms.length > 3)) out.push("Two or three powers of a letter.");
      if (v.terms.some((t) => t.c !== 1)) out.push("No numbers in front at this level.");
      if (v.terms.filter((t) => t.p[0][1] === 1).length > 1) out.push("At most one power has no index written.");
      if (total[0]?.[1] > 10) out.push("The answer's index is at most 10, so the powers can be written in full.");
    } else {
      if (v.terms.length !== 2) out.push("Two terms multiplied.");
      if (v.terms.some((t) => t.c < 2 || t.c > 9)) out.push("Each coefficient is from 2 to 9.");
      if (mulAnswerTerm(v).c > 30) out.push("The answer's coefficient is at most 30 (times tables).");
      if (bases.length > 2 || bases.some(isNumberBase)) out.push("One or two letters.");
      if (v.terms.some((t) => t.p.length !== bases.length)) out.push("Every letter is in both terms.");
      if (total.some(([, e]) => e > 10)) out.push("Each letter's index in the answer is at most 10.");
      if (total.every(([, e]) => e <= 2)) out.push("At least one letter's index in the answer is over 2.");
    }
    if (v.terms.some((t) => t.p.some(([, e]) => e < 1 || e > 7))) out.push("Every index is from 1 to 7.");
    return out;
  },
  answer: (v) => mk(mulAnswerTerm(v)),
  check: (v) => countFactors(v.terms.flatMap(factors), [], basesOf(v.terms)),
  key: (v) => `${v.level}|${mulExpr(v)}`,
  features: (v) => ({
    base: isNumberBase(v.terms[0].p[0][0]) ? "number" : "letter",
    terms: v.terms.length,
    letters: v.terms[0].p.length,
    bare: v.terms.some((t) => t.p.some(([, e]) => e === 1)) ? 1 : 0,
    size: v.terms.reduce((s, t) => s + t.p[0][1], 0) > 6 ? "big" : "small",
  }),
  card(v, template, level) {
    const help = helpOf(template);
    const lv = level ?? v.level;
    const question = lv === 1
      ? (formOf(template) === "part" ? text(mulExpr(v)) : text(`Write ${mulExpr(v)} as a single power.`))
      : ask("Simplify", mulExpr(v), template);
    const items: Item[] = [question];
    if (lv <= 2 && help !== "none") {
      const groups = v.terms.map((t) => {
        const [b, e] = t.p[0];
        const bare = e === 1;
        if (help === "frame") return { s: bare ? alg(b) : gap(e), bare };
        return { s: bare ? alg(b) : `(${inFull(b, e)})`, bare };
      });
      const count = v.terms.reduce((s, t) => s + t.p[0][1], 0);
      const lines = help === "full" && count <= 6 ? [groups.map((g) => g.s).join(" × ")] : groupLines(groups);
      items.push(...lines.map((l) => text(l)));
    } else if (lv === 3 && help === "full") {
      const bases = basesOf(v.terms);
      items.push(text([...v.terms.map((t) => String(t.c)), ...bases.flatMap((b) => v.terms.map((t) => pow(b, idx(t, b))))].join(" × ")));
    } else if (lv === 3 && help === "frame") {
      const ans = mulAnswerTerm(v);
      items.push(answerLine(`${v.terms.map((t) => t.c).join(" × ")} = ${ans.c}`, "", "Coefficients:"));
      for (const [b, e] of ans.p) items.push(answerLine(pow(b, e), "", `${alg(b)}:`));
    }
    items.push(working(8), answerLine(mk(mulAnswerTerm(v))));
    return a4Card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* a4.05-divide-powers                                                                                           */

/** top ÷ bottom, printed with ÷ or as a stacked fraction {top/bottom}. */
type DivV = { level: number; top: Term; bottom: Term; frac: boolean };

const divExpr = (v: DivV) => (v.frac ? `{${plain(v.top)}/${plain(v.bottom)}}` : `${mk(v.top)} ÷ ${mk(v.bottom)}`);
const divAnswerTerm = (v: DivV): Term => ({
  c: v.top.c / v.bottom.c,
  p: addIndices([{ t: v.top, sign: 1 }, { t: v.bottom, sign: -1 }]).filter(([, e]) => e !== 0),
});
const divCancelled = (v: DivV) => addIndices([{ t: v.top, sign: 1 }, { t: v.bottom, sign: -1 }]).filter(([, e]) => e === 0).length;
/** A letter's result as A4.05 writes it: "*m*^5", or "*n*^0 = 1" when every n cancels. */
const letterLeft = (b: string, e: number) => (e === 0 ? `${alg(b)}^0 = 1` : pow(b, e));

export const dividePowers: QuestionFamily<DivV> = {
  id: "a4.05-divide-powers",
  version: 1,
  objective: "A4.05",
  title: "Divide powers: subtract the indices",
  levels: [
    { level: 1, name: "Powers of a number", adds: "One power of a number divided by another power of it, written as a single power." },
    { level: 2, name: "Powers of a letter", adds: "Powers of a letter, written with ÷ or as a fraction, sometimes with no index on the bottom." },
    { level: 3, name: "Coefficients", adds: "Numbers in front to divide as well, such as 12a³ ÷ 3a², sometimes with a second letter." },
    { level: 4, name: "Every letter cancels", adds: "A letter cancels completely and leaves 1, never 0, so the answer is 1 or has that letter gone." },
  ],
  draw(r, level) {
    const frac = level > 1 && r.chance(0.5);
    if (level === 1 || level === 2) {
      const b = level === 1 ? String(r.int(2, 10)) : pickLetter(r);
      const m = r.int(3, b === "10" ? 7 : 9), n = r.int(1, m - 1);
      return { level, frac, top: { c: 1, p: [[b, m]] }, bottom: { c: 1, p: [[b, n]] } };
    }
    const coef = () => { const d = r.int(2, 9), q = r.int(2, 9); return { top: d * q, bottom: d }; };
    if (level === 3) {
      const letters: readonly string[] = r.chance(0.35) ? r.pick(PAIRS) : [pickLetter(r)];
      const c = coef();
      const ms = letters.map(() => r.int(2, 9));
      return { level, frac, top: { c: c.top, p: letters.map((l, i) => [l, ms[i]] as [string, number]) }, bottom: { c: c.bottom, p: letters.map((l, i) => [l, r.int(1, ms[i] - 1)] as [string, number]) } };
    }
    // Level 4: one letter alone (answer 1), one letter with a coefficient (answer a number), two letters where one
    // or both cancel, with or without a coefficient.
    const kind = r.pick(["alone", "alone", "number", "number", "two", "two", "two", "two", "two", "both"] as const);
    if (kind === "alone" || kind === "number") {
      const b = pickLetter(r), m = r.int(2, 9);
      const c = kind === "number" ? coef() : { top: 1, bottom: 1 };
      return { level, frac, top: { c: c.top, p: [[b, m]] }, bottom: { c: c.bottom, p: [[b, m]] } };
    }
    const letters = r.pick(PAIRS);
    const c = kind === "both" || r.chance(0.7) ? coef() : { top: 1, bottom: 1 };
    const gone = r.int(0, 1);
    const top: Pw = [], bottom: Pw = [];
    letters.forEach((l, i) => {
      const m = r.int(2, 9);
      top.push([l, m]);
      bottom.push([l, kind === "both" || i === gone ? m : r.int(1, m - 1)]);
    });
    return { level, frac, top: { c: c.top, p: top }, bottom: { c: c.bottom, p: bottom } };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const bases = basesOf([v.top, v.bottom]);
    const diffs = addIndices([{ t: v.top, sign: 1 }, { t: v.bottom, sign: -1 }]);
    if (diffs.some(([, e]) => e < 0)) out.push("No answer has a negative index (that is Year 10).");
    if (v.top.p.length !== bases.length || v.bottom.p.length !== bases.length) out.push("Every base is on the top and the bottom.");
    if ([v.top, v.bottom].some((t) => t.p.some(([, e]) => e < 1 || e > 10))) out.push("Every index is from 1 to 10.");
    if (v.top.c % v.bottom.c !== 0) out.push("The coefficients divide exactly.");
    const q = v.top.c / v.bottom.c;
    if (level <= 2) {
      if (bases.length !== 1 || (level === 1) !== isNumberBase(bases[0])) out.push(level === 1 ? "Powers of one number from 2 to 10." : "Powers of one letter.");
      if (v.top.c !== 1 || v.bottom.c !== 1) out.push("No numbers in front at this level.");
      if (v.top.p[0][1] > (bases[0] === "10" ? 7 : 9)) out.push("The top index is at most 9 (7 for tens), so Top: written in full fits its line.");
      if (level === 1 && v.frac) out.push("Level 1 is written with ÷, as stage 1 of A4.05.");
      if (level === 1 && diffs[0][1] < 2) out.push("The answer's index is 2 or more (no 9^1 or 9^0).");
      if (level === 2 && diffs[0][1] < 1) out.push("Some of the letter is left (cancelling completely is level 4).");
    } else {
      if (bases.length > 2 || bases.some(isNumberBase)) out.push("One or two letters.");
      if (level === 3) {
        if (divCancelled(v)) out.push("No letter cancels completely (that is level 4).");
        if (v.bottom.c < 2 || q < 2) out.push("The coefficients are a times-table fact: divisor and answer from 2 to 9.");
      } else {
        if (!divCancelled(v)) out.push("At least one letter cancels completely.");
        if (v.top.c !== 1 && (v.bottom.c < 2 || q < 2)) out.push("The coefficients are a times-table fact: divisor and answer from 2 to 9.");
        if (v.top.c === 1 && v.bottom.c !== 1) out.push("No coefficient on the bottom alone.");
      }
      if (q > 9 || v.top.c > 81) out.push("The answer's coefficient is at most 9.");
    }
    return out;
  },
  answer: (v) => mk(divAnswerTerm(v)),
  check: (v) => countFactors(factors(v.top), factors(v.bottom), basesOf([v.top])),
  key: (v) => `${v.level}|${plain(v.top)}/${plain(v.bottom)}`,
  features: (v) => ({
    base: isNumberBase(v.top.p[0][0]) ? "number" : "letter",
    form: v.frac ? "fraction" : "divide",
    letters: v.top.p.length,
    coefficient: v.top.c === 1 ? 0 : 1,
    cancelled: divCancelled(v),
    bare: v.bottom.p.some(([, e]) => e === 1) ? 1 : 0,
  }),
  card(v, template, level) {
    const help = helpOf(template);
    const lv = level ?? v.level;
    const question = lv === 1
      ? (formOf(template) === "part" ? text(divExpr(v)) : text(`Write ${divExpr(v)} as a single power.`))
      : ask("Simplify", divExpr(v), template);
    const items: Item[] = [question];
    const simple = v.top.c === 1 && v.top.p.length === 1;
    if (help !== "none" && simple) {
      const [b, m] = v.top.p[0], n = v.bottom.p[0][1];
      if (help === "full") items.push(text(`Top: ${inFull(b, m)}`), text(`Bottom: ${inFull(b, n)}`));
      // A4.05 prints these as full-width lines (answer(), not ans()): a power of 10 written in full needs the room.
      else items.push(fullLine(inFull(b, m), "Top:"), fullLine(inFull(b, n), "Bottom:"));
    } else if (help !== "none") {
      const ans = divAnswerTerm(v);
      const coef = v.top.c !== 1;
      if (help === "full") {
        if (coef) items.push(answerLine(String(ans.c), "", `Coefficients: ${v.top.c} ÷ ${v.bottom.c} =`));
        if (v.top.p.length > 1 || lv === 4) {
          for (const [b, m] of v.top.p) items.push(answerLine(letterLeft(b, m - idx(v.bottom, b)), "", `${alg(b)}: ${pow(b, m)} ÷ ${pow(b, idx(v.bottom, b))} =`));
        }
      } else {
        if (coef) items.push(answerLine(`${v.top.c} ÷ ${v.bottom.c} = ${ans.c}`, "", "Coefficients:"));
        for (const [b, m] of v.top.p) items.push(answerLine(letterLeft(b, m - idx(v.bottom, b)), "", `${alg(b)}:`));
      }
    }
    items.push(working(8), answerLine(mk(divAnswerTerm(v))));
    return a4Card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* a4.06-power-of-power                                                                                          */

/**
 * (inner)^outer, then at level 3 times or divided by a power of the same letter: "after" (a^3)^2 × a, "before"
 * x^2 × (x^4)^2, "div" {(m^2)^4/m^5}.
 */
type PowV = { level: number; inner: Term; outer: number; other?: { e: number; where: "after" | "before" | "div" } };

const bracket = (v: PowV) => `(${plain(v.inner)})^${v.outer}`;
const powExpr = (v: PowV) => {
  if (!v.other) return alg(bracket(v));
  const b = v.inner.p[0][0];
  const o = plain({ c: 1, p: [[b, v.other.e]] });
  if (v.other.where === "div") return `{${bracket(v)}/${o}}`;
  return alg(v.other.where === "after" ? `${bracket(v)} × ${o}` : `${o} × ${bracket(v)}`);
};
/** The bracket worked out: the coefficient to the power, each index multiplied. */
const powered = (v: PowV): Term => ({ c: v.inner.c ** v.outer, p: v.inner.p.map(([b, e]) => [b, e * v.outer] as [string, number]) });
const powAnswerTerm = (v: PowV): Term => {
  const t = powered(v);
  if (!v.other) return t;
  const sign = v.other.where === "div" ? -1 : 1;
  return { c: t.c, p: t.p.map(([b, e]) => [b, e + sign * v.other!.e] as [string, number]) };
};

export const powerOfPower: QuestionFamily<PowV> = {
  id: "a4.06-power-of-power",
  version: 1,
  objective: "A4.06",
  title: "A power of a power: multiply the indices",
  levels: [
    { level: 1, name: "A power of a power", adds: "One power of a number or a letter raised to a power, such as (a³)²." },
    { level: 2, name: "A number in the bracket", adds: "A coefficient in the bracket is raised to the power too, such as (2a³)², where the 2 is squared too, sometimes with a second letter." },
    { level: 3, name: "Power of a power, then multiply or divide", adds: "The power of a power is then multiplied or divided by another power, such as (a²)³ × a." },
  ],
  draw(r, level) {
    if (level === 1) {
      const b = r.chance(0.4) ? String(r.int(2, 10)) : pickLetter(r);
      return { level, inner: { c: 1, p: [[b, r.int(2, 7)]] }, outer: r.int(2, 5) };
    }
    if (level === 2) {
      const outer = r.pick([2, 2, 2, 3, 3, 4]);
      const c = outer === 2 ? r.int(2, 10) : outer === 3 ? r.int(2, 5) : 2;
      const letters: readonly string[] = r.chance(0.3) ? r.pick(PAIRS) : [pickLetter(r)];
      return { level, inner: { c, p: letters.map((l) => [l, r.int(1, 5)] as [string, number]) }, outer };
    }
    const where = r.pick(["after", "after", "before", "div", "div"] as const);
    const outer = r.int(2, 4);
    const c = where !== "div" && outer <= 3 && r.chance(0.2) ? r.int(2, 3) : 1;
    return { level, inner: { c, p: [[pickLetter(r), r.int(2, 5)]] }, outer, other: { e: r.int(1, 6), where } };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const ans = powAnswerTerm(v);
    if (v.outer < 2 || v.outer > 5) out.push("The power outside the bracket is from 2 to 5.");
    if (v.inner.p.some(([, e]) => e < 1 || e > 7)) out.push("Every index in the bracket is from 1 to 7.");
    if (powered(v).p.some(([, e]) => e > 16)) out.push("The power of a power has an index of at most 16.");
    if (level === 1) {
      if (v.inner.c !== 1 || v.inner.p.length !== 1 || v.other) out.push("One power of one base in the bracket, nothing else.");
      if (v.inner.p[0][1] < 2) out.push("The bracket holds a power (index 2 or more).");
    } else if (level === 2) {
      if (v.inner.c < 2 || v.inner.c > 10) out.push("The bracket has a number from 2 to 10 in front.");
      if (ans.c > 125) out.push("The number to the power is at most 125 (as 5^3).");
      if (v.inner.p.length > 2 || v.inner.p.some(([b]) => isNumberBase(b)) || v.other) out.push("One or two letters in the bracket, nothing else.");
      if (v.inner.p.every(([, e]) => e === 1) && v.inner.p.length === 1) out.push("At least one letter in the bracket has an index.");
    } else {
      if (!v.other || v.inner.p.length !== 1 || isNumberBase(v.inner.p[0][0])) out.push("One letter: a power of a power with another power of it.");
      if (v.inner.p[0][1] < 2) out.push("The bracket holds a power (index 2 or more).");
      if (v.other && (v.other.e < 1 || v.other.e > 6)) out.push("The other power's index is from 1 to 6.");
      if (v.inner.c !== 1 && (v.other?.where === "div" || ans.c > 27)) out.push("A number in the bracket only when multiplying, at most 3^3 = 27.");
      if (v.other?.where === "div" && ans.p[0][1] < 2) out.push("Dividing leaves an index of 2 or more.");
      if (ans.p[0][1] > 20) out.push("The answer's index is at most 20.");
    }
    return out;
  },
  answer: (v) => mk(powAnswerTerm(v)),
  check: (v) => {
    // Write the bracket out outer times, as A4.06 does ("= 5^4 × 5^4"), then add or cancel the other power.
    const top = Array.from({ length: v.outer }, () => factors(v.inner)).flat();
    if (!v.other) return countFactors(top, [], basesOf([v.inner]));
    const o = factors({ c: 1, p: [[v.inner.p[0][0], v.other.e]] });
    return v.other.where === "div" ? countFactors(top, o, basesOf([v.inner])) : countFactors([...top, ...o], [], basesOf([v.inner]));
  },
  key: (v) => `${v.level}|${powExpr(v)}`,
  features: (v) => ({
    base: isNumberBase(v.inner.p[0][0]) ? "number" : "letter",
    outer: v.outer,
    letters: v.inner.p.length,
    coefficient: v.inner.c === 1 ? 0 : 1,
    form: v.other?.where ?? "power",
  }),
  card(v, template, level) {
    const help = helpOf(template);
    const lv = level ?? v.level;
    const expr = powExpr(v);
    const question = lv === 1 && isNumberBase(v.inner.p[0][0])
      ? (formOf(template) === "part" ? text(expr) : text(`Write ${expr} as a single power.`))
      : ask("Simplify", expr, template);
    const items: Item[] = [question];
    const inner = mk(v.inner);
    if (lv <= 2 && help === "full") items.push(text("= " + Array(v.outer).fill(inner).join(" × ")));
    else if (lv === 1 && help === "frame") items.push(answerLine(Array(v.outer - 1).fill(inner).join(" × "), "", `= ${inner} ×`));
    else if (lv === 2 && help === "frame") {
      const t = powered(v);
      items.push(answerLine(String(t.c), "", "Number"), answerLine(mk({ c: 1, p: t.p }), "", "Letters"));
    } else if (lv === 3 && help !== "none") {
      const label = help === "frame" ? "Power of a power:" : v.other?.where === "div" ? "Top:" : `${alg(bracket(v))} =`;
      items.push(answerLine(mk(powered(v)), "", label));
    }
    items.push(working(8), answerLine(mk(powAnswerTerm(v)), "", "="));
    return a4Card(items);
  },
  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const A4_INDEX_LAWS = [multiplyPowers, dividePowers, powerOfPower] as unknown as QuestionFamily<never>[];
