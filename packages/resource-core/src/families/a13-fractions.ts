/**
 * A13 families for algebraic fractions (Year 10 Higher, engine-first A13, 13 Dec 2026). Shared card form: A4's
 * (`help` full / frame / none, `form` card / part).
 *
 * a13.07-add-fractions        A13.07 Add and subtract algebraic fractions (one answer fraction, simplest form).
 * a13.08-multiply-fractions   A13.08 Multiply and divide algebraic fractions (no factorising: that is A13.15's).
 * a13.15-simplify-fraction    A13.15 (A13.14) Simplify an algebraic fraction that needs factorising; its levels say
 *                             which part needs factorising (the top, the bottom, both), which is A13.14's skill.
 *
 * Every answer is checked a second way: the printed answer and the printed question are worked out at test values
 * (a4-formulae `evaluate`) and must agree. A stacked fraction holds 12 characters a side, so a draw that would print a
 * longer side is refused (squares are written x², products of brackets in a bottom (x+3)(x−2)).
 */
import type { Card } from "../schema";
import type { QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { answerLine, checkA4Template, formOf, helpOf, text, working } from "./a4-helpers";
import { evaluate } from "./a4-formulae";
import { card } from "./gm8-helpers";
import { NB, agreesAt, exprText, gcd, gcdAll, lcm, lin, longestFractionSide, m, mul, polyText, type Poly } from "./a13-helpers";

type Item = Card["items"][number];
const ask = (template: Card | undefined, instruction: string, expression: string): Item =>
  text(formOf(template) === "part" ? expression : `${instruction} ${expression}`);
const ans = (answer: string): Item => answerLine(answer, "", "");
const nz = (r: Random, lo: number, hi: number) => (r.chance(0.5) ? 1 : -1) * r.int(lo, hi);
const evalAt = (s: string, x: number) => evaluate(s.replace(/²/g, "^2").replace(/³/g, "^3"), { x });
const BLANK = NB.repeat(6);

/* =================================================================================================================
 * a13.07-add-fractions
 * ================================================================================================================= */

/** Number bottoms: (p·x + q)/d. Letter bottoms (level 4): a/(x + s), s 0 for x alone. */
export type AddValues = { op: 1 | -1; letter: boolean; p: [number, number]; q: [number, number]; d: [number, number] };
const addTop = (p: number, q: number) => polyText([q, p]);
const letterBottom = (s: number, spaced = true) => (s === 0 ? "x" : spaced ? polyText([s, 1]) : polyText([s, 1]).replace(/ /g, ""));
function addQuestion(v: AddValues): string {
  const f = (i: 0 | 1) => (v.letter ? `{${v.q[i]}/${letterBottom(v.d[i])}}` : `{${addTop(v.p[i], v.q[i])}/${v.d[i]}}`);
  return `${f(0)} ${v.op > 0 ? "+" : "-"} ${f(1)}`;
}
/** The answer's top (a polynomial) and bottom (a number, or the letter bottoms' product as text). */
function addResult(v: AddValues): { top: Poly; bottom: string; den: number } {
  if (v.letter) {
    const top: Poly = [v.q[0] * v.d[1] + v.op * v.q[1] * v.d[0], v.q[0] + v.op * v.q[1]];
    const [s1, s2] = v.d;
    const bottom = s1 === 0 ? `x(${letterBottom(s2)})` : s2 === 0 ? `x(${letterBottom(s1)})` : `(${letterBottom(s1, false)})(${letterBottom(s2, false)})`;
    return { top, bottom, den: 0 };
  }
  const L = lcm(v.d[0], v.d[1]);
  const k0 = L / v.d[0], k1 = L / v.d[1];
  const top: Poly = [v.q[0] * k0 + v.op * v.q[1] * k1, v.p[0] * k0 + v.op * v.p[1] * k1];
  return { top, bottom: String(L), den: L };
}
const addAnswer = (v: AddValues) => { const r = addResult(v); return `{${polyText(r.top)}/${r.bottom}}`; };

export const addFractions: QuestionFamily<AddValues> = {
  id: "a13.07-add-fractions",
  version: 1,
  objective: "A13.07",
  title: "Add and subtract algebraic fractions",
  levels: [
    { level: 1, name: "Letter terms on top", adds: "Number bottoms and one term on top: x over 3 + 2x over 5 = 11x over 15, using a common denominator." },
    { level: 2, name: "Brackets on top, added", adds: "Two terms on top: (x + 1) over 4 + (x − 3) over 6; each top is multiplied as a whole." },
    { level: 3, name: "Subtracting a top", adds: "Subtracting a fraction subtracts its whole top: (x + 5) over 3 − (x − 2) over 4 = (x + 26) over 12." },
    { level: 4, name: "Letters in the bottom", adds: "The bottoms hold x: 3 over x + 2 over (x + 4); the common denominator is their product." },
  ],
  draw(r, level) {
    const op: 1 | -1 = level === 3 ? -1 : level === 2 ? 1 : r.chance(0.5) ? 1 : -1;
    if (level === 4) {
      const s1 = r.chance(0.35) ? 0 : nz(r, 1, 7);
      return { op, letter: true, p: [0, 0], q: [r.int(1, 9), r.int(1, 9)], d: [s1, nz(r, 1, 7)] };
    }
    const d: [number, number] = [r.int(2, 9), r.int(2, 9)];
    if (level === 1) return { op, letter: false, p: [r.int(1, 5), r.int(1, 5)], q: [0, 0], d };
    return { op, letter: false, p: [r.int(1, 3), r.int(1, 3)], q: [nz(r, 1, 9), nz(r, 1, 9)], d };
  },
  problems(v, level) {
    const out: string[] = [];
    const res = addResult(v);
    if (level === 4 !== v.letter) out.push("Only level 4 has letters in the bottom.");
    if (level === 2 && v.op < 0) out.push("Level 2 adds.");
    if (level === 3 && v.op > 0) out.push("Level 3 subtracts.");
    if (!v.letter) {
      if (v.d[0] === v.d[1]) out.push("Different bottoms.");
      if (gcd(v.d[0], v.d[1]) === Math.min(...v.d) && level > 1) out.push("Neither bottom is a multiple of the other after level 1.");
      if (level === 1 && v.q.some((q) => q !== 0)) out.push("Level 1 has one term on top.");
      if (level > 1 && v.q.some((q) => q === 0)) out.push("Two terms on each top.");
      if ([0, 1].some((i) => gcdAll([v.p[i], v.q[i], v.d[i]]) !== 1)) out.push("Each fraction is in its simplest form.");
      if (gcdAll([...res.top, res.den]) !== 1) out.push("The answer does not cancel (one simplest form).");
      if (level === 3 && v.q[1] > 0) out.push("Level 3 subtracts a negative number on top, the common slip.");
    } else {
      if (v.d[0] === v.d[1]) out.push("Different bottoms.");
      if (v.q[0] === v.q[1] && v.op < 0) out.push("No equal tops subtracted.");
      if (gcd(v.q[0], v.q[1]) !== 1 && v.d[0] !== 0 && v.d[1] !== 0) out.push("The tops share no factor.");
    }
    if (res.top[1] <= 0) out.push("The answer's top starts with a positive x term.");
    if ((res.top[0] ?? 0) === 0 && level > 1) out.push("The answer's top has a number term.");
    if (Math.abs(res.top[0] ?? 0) > 60 || Math.abs(res.top[1] ?? 0) > 30) out.push("Numbers stay small.");
    if (longestFractionSide(addAnswer(v)) > 12 || longestFractionSide(addQuestion(v)) > 12) out.push("Every fraction prints stacked (12 characters a side).");
    return out;
  },
  answer: (v) => m(addAnswer(v)),
  // Second way: the printed answer and the printed question worked out at test values agree.
  check: (v) => (agreesAt(addAnswer(v), "x", (x) => evalAt(addQuestion(v), x)) ? m(addAnswer(v)) : "does not equal the question"),
  key: (v) => `${v.op}|${v.letter ? 1 : 0}|${v.p}|${v.q}|${v.d}`,
  features: (v) => ({ op: v.op > 0 ? "add" : "subtract", bottoms: v.letter ? "letters" : lcm(v.d[0], v.d[1]) === v.d[0] * v.d[1] ? "product" : "lcm" }),
  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [ask(template, "Write as a single fraction in its simplest form", m(addQuestion(v)))];
    if (help !== "none") {
      // Full: both fractions over the common denominator, their tops blank; frame: tops and bottoms blank.
      const bottom = help === "full" ? addResult(v).bottom : BLANK;
      items.push(text(m(`= {${BLANK}/${bottom}} ${v.op > 0 ? "+" : "-"} {${BLANK}/${bottom}}`)));
    }
    items.push(working(10), ans(m(addAnswer(v))));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* =================================================================================================================
 * a13.08-multiply-fractions
 * ================================================================================================================= */

/** A part of a fraction: c · x^e · (x + k)^b. */
type Part = { c: number; e: number; b: number };
type Frac = { top: Part; bottom: Part };
export type MultiplyValues = { op: "×" | "÷"; k: number; f: [Frac, Frac] };
const partText = (p: Part, k: number) => {
  const x = p.e === 0 ? "" : p.e === 1 ? "x" : p.e === 2 ? "x²" : p.e === 3 ? "x³" : `x^${p.e}`;
  const br = p.b === 0 ? "" : p.b === 1 ? `(x ${k < 0 ? "-" : "+"} ${Math.abs(k)})` : `(x ${k < 0 ? "-" : "+"} ${Math.abs(k)})²`;
  const coef = p.c === 1 && (x || br) ? "" : String(p.c);
  return `${coef}${x}${br}`;
};
const fracText = (f: Frac, k: number) => `{${partText(f.top, k)}/${partText(f.bottom, k)}}`;
const mulQuestion = (v: MultiplyValues) => `${fracText(v.f[0], v.k)} ${v.op} ${fracText(v.f[1], v.k)}`;
/** The product (or quotient) collected: numbers cancelled by their HCF, powers of x and the bracket subtracted. */
function mulResult(v: MultiplyValues): Frac {
  const [a, b] = v.f;
  const s = v.op === "×" ? b : { top: b.bottom, bottom: b.top };
  let top = a.top.c * s.top.c, bottom = a.bottom.c * s.bottom.c;
  const g = gcd(top, bottom);
  top /= g; bottom /= g;
  const e = a.top.e + s.top.e - a.bottom.e - s.bottom.e;
  const br = a.top.b + s.top.b - a.bottom.b - s.bottom.b;
  return { top: { c: top, e: Math.max(e, 0), b: Math.max(br, 0) }, bottom: { c: bottom, e: Math.max(-e, 0), b: Math.max(-br, 0) } };
}
function mulAnswer(v: MultiplyValues): string {
  const r = mulResult(v);
  const top = partText(r.top, v.k), bottom = partText(r.bottom, v.k);
  return bottom === "1" ? top : `{${top}/${bottom}}`;
}
const MUL_OP: Record<number, "×" | "÷"> = { 1: "×", 2: "÷", 3: "×", 4: "÷" };

export const multiplyFractions: QuestionFamily<MultiplyValues> = {
  id: "a13.08-multiply-fractions",
  version: 1,
  objective: "A13.08",
  title: "Multiply and divide algebraic fractions",
  levels: [
    { level: 1, name: "Multiply", adds: "Multiply the tops and the bottoms, then cancel numbers and powers of x: 2x over 5 × 15 over 4x^2 = 3 over 2x." },
    { level: 2, name: "Divide", adds: "Multiply by the reciprocal of the second fraction, then cancel: 3x^2 over 4 ÷ 9x over 8 = 2x over 3." },
    { level: 3, name: "A bracket that cancels", adds: "The same bracket on a top and a bottom cancels as one thing: 4 over (x + 3) × 3(x + 3) over 8." },
    { level: 4, name: "Divide with a bracket", adds: "Divide, then cancel the bracket: (x − 2) over 6x ÷ 5(x − 2) over 3x^2." },
  ],
  draw(r, level) {
    const op = MUL_OP[level];
    const k = nz(r, 1, 9);
    const part = (): Part => ({ c: r.int(1, 9), e: r.int(0, 2), b: 0 });
    const f: [Frac, Frac] = [{ top: part(), bottom: part() }, { top: part(), bottom: part() }];
    if (level >= 3) {
      // The bracket: on a top and on the bottom it cancels with (after the reciprocal when dividing).
      const i = r.int(0, 1);
      if (op === "×") { f[i].top.b = 1; f[1 - i].bottom.b = 1; } else { f[0][i ? "bottom" : "top"].b = 1; f[1][i ? "bottom" : "top"].b = 1; }
    }
    return { op, k, f };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.op !== MUL_OP[level]) out.push(`Level ${level} ${MUL_OP[level] === "×" ? "multiplies" : "divides"}.`);
    for (const f of v.f) {
      if (gcd(f.top.c, f.bottom.c) !== 1) out.push("Each fraction is in its simplest form (numbers).");
      if (f.top.e > 0 && f.bottom.e > 0) out.push("Each fraction is in its simplest form (x).");
      if (f.top.b > 0 && f.bottom.b > 0) out.push("A bracket appears once in a fraction.");
      if (f.bottom.c === 1 && f.bottom.e === 0 && f.bottom.b === 0) out.push("Every fraction has a bottom.");
      if (f.top.e + f.bottom.e === 0 && f.top.b + f.bottom.b === 0) out.push("Every fraction has a letter.");
    }
    const brackets = v.f.reduce((s, f) => s + f.top.b + f.bottom.b, 0);
    if ((level >= 3) !== (brackets === 2)) out.push("Levels 3 and 4 have a bracket that cancels.");
    const res = mulResult(v);
    if (res.top.b || res.bottom.b) out.push("The bracket cancels.");
    const before = v.f[0].top.c * (v.op === "×" ? v.f[1].top.c : v.f[1].bottom.c);
    if (res.top.c === before && res.top.e + res.bottom.e === v.f.reduce((s, f) => s + f.top.e + f.bottom.e, 0) && level < 3) out.push("Something cancels.");
    if (res.top.c === 1 && res.bottom.c === 1 && res.top.e === 0 && res.bottom.e === 0) out.push("The answer is not 1.");
    if (res.top.c > 40 || res.bottom.c > 40) out.push("Numbers stay small.");
    if (longestFractionSide(mulQuestion(v)) > 12) out.push("Every fraction prints stacked.");
    return out;
  },
  answer: (v) => m(mulAnswer(v)),
  check: (v) => (agreesAt(mulAnswer(v), "x", (x) => evalAt(mulQuestion(v), x)) ? m(mulAnswer(v)) : "does not equal the question"),
  key: (v) => `${v.op}|${v.f.map((f) => [f.top, f.bottom].map((p) => `${p.c},${p.e},${p.b}`).join("/")).join("|")}|${v.f.some((f) => f.top.b + f.bottom.b) ? v.k : 0}`,
  features: (v) => ({ op: v.op === "×" ? "multiply" : "divide", x: mulResult(v).bottom.e > 0 ? "x below" : mulResult(v).top.e > 0 ? "x above" : "no x" }),
  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [ask(template, "Simplify fully", m(mulQuestion(v)))];
    if (help !== "none") {
      if (v.op === "÷") {
        // Multiply by the reciprocal (school method): full help writes the flipped fraction, frame leaves it blank.
        const flip = help === "full" ? fracText({ top: v.f[1].bottom, bottom: v.f[1].top }, v.k) : `{${BLANK}/${BLANK}}`;
        items.push(text(m(`= ${fracText(v.f[0], v.k)} × ${flip}`)));
      } else items.push(text(help === "full" ? "Multiply the tops and the bottoms, then cancel." : m(`= {${BLANK}/${BLANK}}`)));
    }
    items.push(working(8), ans(m(mulAnswer(v))));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* =================================================================================================================
 * a13.15-simplify-fraction
 * ================================================================================================================= */

/**
 * top = kt · Π topFactors, bottom = kb · Π bottomFactors; factors [p, q] mean (px + q). The first factor of each is shared.
 * Level 5 (v2) may also take out x: `xt` / `xb` multiply the top / bottom by x (left out of levels 1 to 4's values, so
 * their seeds, keys and answers stay as v1 made them).
 */
export type SimplifyValues = { kt: number; kb: number; common: [number, number]; top: [number, number][]; bottom: [number, number][]; xt?: true; xb?: true };
const prod = (fs: [number, number][], k: number, x = false): Poly => fs.reduce((acc, [p, q]) => mul(acc, lin(p, q)), (x ? [0, k] : [k]) as Poly);
const topPoly = (v: SimplifyValues) => prod([v.common, ...v.top], v.kt, !!v.xt);
const bottomPoly = (v: SimplifyValues) => prod([v.common, ...v.bottom], v.kb, !!v.xb);
/** A side of the question's fraction: no spaces, so a quadratic fits the renderer's 12 characters a side (x²+3x−10). */
const tight = (p: Poly) => polyText(p, "x", true).replace(/ /g, "");
const simplifyQuestion = (v: SimplifyValues) => `{${tight(topPoly(v))}/${tight(bottomPoly(v))}}`;
const bracketInner = ([p, q]: [number, number]) => exprText([{ c: p, v: "x" }, { c: q, v: "" }]);
/** What is left on a side: k, x and brackets: 3, 2x, x + 4, 2(x − 3), x(x + 1). */
function leftText(fs: [number, number][], k: number, x = false): string {
  const lead = x ? `${k === 1 ? "" : k}x` : k === 1 ? "" : String(k);
  if (!fs.length) return lead || "1";
  const inner = fs.map(bracketInner);
  if (fs.length === 1 && !lead) return inner[0];
  return `${lead}${inner.map((s) => `(${s})`).join("")}`;
}
function simplifyAnswer(v: SimplifyValues): string {
  const g = gcd(v.kt, v.kb);
  const top = leftText(v.top, v.kt / g, !!v.xt), bottom = leftText(v.bottom, v.kb / g, !!v.xb);
  return bottom === "1" ? top : `{${top}/${bottom}}`;
}
/**
 * Full help (v2): "Top = (____)(____)" as an answer frame whose blanks hold the factors as hidden answers, so the
 * answers copy prints them and the pupil copy keeps the blanks. A common factor (3, 2x) is a blank of its own before the
 * brackets. A side that is one bracket already gets no line (null).
 */
/** Level 5's values: a common factor (a number or x) beside the quadratic's brackets. */
const hasCommonFactor = (v: SimplifyValues) => (v.kt > 1 && v.top.length > 0) || v.kb > 1 || !!v.xt || !!v.xb;
function factorFrame(label: string, k: number, x: boolean, fs: [number, number][]): Item | null {
  const lead = x ? `${k === 1 ? "" : k}x` : k > 1 ? String(k) : "";
  const brackets = fs.map((f) => m(bracketInner(f)));
  if (!lead && brackets.length < 2) return null;
  const blanks = lead
    ? [{ before: "", answer: m(lead) }, ...brackets.map((b, i) => ({ before: i ? ")(" : "(", answer: b }))]
    : brackets.map((b, i) => ({ before: i ? ")(" : "", answer: b }));
  return { type: "answerLine", prefix: lead ? `${label} =` : `${label} = (`, suffix: ")", answer: "", inline: false, blanks } as unknown as Item;
}

export const simplifyFraction: QuestionFamily<SimplifyValues> = {
  id: "a13.15-simplify-fraction",
  version: 2,
  objective: "A13.15",
  title: "Simplify an algebraic fraction by factorising",
  levels: [
    { level: 1, name: "Factorise the top", adds: "Only the top factorises: (x^2 + 5x + 6) over (x + 2) = x + 3." },
    { level: 2, name: "Factorise the bottom", adds: "The bottom is a quadratic and the top a bracket or a common factor: (3x + 12) over (x^2 + x − 12) = 3 over (x − 3)." },
    { level: 3, name: "Factorise both", adds: "Both are quadratics (or a difference of two squares): (x^2 + 3x − 10) over (x^2 − 4) = (x + 5) over (x + 2)." },
    { level: 4, name: "a is not 1", adds: "One quadratic starts 2x^2, 3x^2 or 5x^2: (2x^2 + 5x − 3) over (x^2 − 9) = (2x − 1) over (x − 3)." },
    { level: 5, name: "A common factor first", adds: "Take out a common factor first, a number or x: (2x^2 − 18) over (x^2 + x − 12) = 2(x + 3) over (x + 4); (5x^2 + 5x) over (x^2 − 1) = 5x over (x − 1)." },
  ],
  draw(r, level) {
    const c: [number, number] = [1, nz(r, 1, 7)];
    const f = (): [number, number] => [1, nz(r, 1, 7)];
    if (level === 1) return { kt: 1, kb: 1, common: c, top: [f()], bottom: [] };
    if (level === 2) return { kt: r.chance(0.6) ? r.int(2, 6) : 1, kb: 1, common: c, top: [], bottom: [f()] };
    if (level === 3) return { kt: 1, kb: 1, common: c, top: [f()], bottom: [f()] };
    if (level === 4) {
      const a = r.pick([2, 3, 5]);
      const non: [number, number] = [a, nz(r, 1, 7)];
      return r.chance(0.6) ? { kt: 1, kb: 1, common: c, top: [non], bottom: [f()] } : { kt: 1, kb: 1, common: c, top: [f()], bottom: [non] };
    }
    // Level 5 (A13.15 stage 2, Q15 and Q16). A number: k(x + a)(x + b) on the top, often a difference of two squares
    // (2x^2 − 18). On the bottom its full-help frame (Bottom = __(__)(__)) is 4 mm wider than a column.
    if (r.chance(0.6)) {
      const k = r.pick([2, 3, 4, 5]);
      const other: [number, number] = r.chance(0.4) ? [1, -c[1]] : f();
      return { kt: k, kb: 1, common: c, top: [other], bottom: [f()] };
    }
    // x (and perhaps a number): kx(x + a), so nothing but x and the number is left on that side, the top two times in 3.
    const onTop = r.chance(0.67);
    const k = r.pick([1, 1, 2, 3, 5]);
    return onTop ? { kt: k, kb: 1, common: c, top: [], bottom: [f()], xt: true } : { kt: 1, kb: k, common: c, top: [f()], bottom: [], xb: true };
  },
  problems(v, level) {
    const out: string[] = [];
    const all = [v.common, ...v.top, ...v.bottom];
    if (all.some(([p, q]) => q === 0 || gcd(p, q) !== 1)) out.push("Every bracket has a number term and no factor of its own.");
    const same = (a: [number, number], b: [number, number]) => a[0] === b[0] && a[1] === b[1];
    if (v.top.some((t) => v.bottom.some((b) => same(t, b)))) out.push("Only one bracket cancels.");
    const x = !!v.xt || !!v.xb;
    if (level === 1 && (v.top.length !== 1 || v.bottom.length !== 0 || v.kt !== 1)) out.push("Level 1 factorises the top only.");
    if (level === 2 && (v.top.length !== 0 || v.bottom.length !== 1)) out.push("Level 2 factorises the bottom.");
    if ((level === 3 || level === 4) && (v.top.length !== 1 || v.bottom.length !== 1)) out.push("Both factorise.");
    if (level === 4 !== all.some(([p]) => p > 1)) out.push("Only level 4 has a quadratic with a > 1.");
    if (level < 5 && x) out.push("Only level 5 takes out x.");
    if (level === 5) {
      const tk = v.kt > 1 || !!v.xt, bk = v.kb > 1 || !!v.xb;
      if (tk === bk) out.push("Level 5 has a common factor on one side only.");
      if (v.kb > 1 && !v.xb) out.push("Level 5: a number common factor is on the top (its bottom frame is wider than a column).");
      if (v.top.length + v.bottom.length !== (x ? 1 : 2)) out.push("Level 5: the side without the common factor is a quadratic in two brackets.");
      if (!x && (topPoly(v).length !== 3 || bottomPoly(v).length !== 3)) out.push("Level 5 with a number: both sides are quadratics.");
    }
    for (const p of [topPoly(v), bottomPoly(v)]) if (p.length === 3 && p[1] === 0 && p[0] > 0) out.push("No sum of squares.");
    if (longestFractionSide(simplifyQuestion(v)) > 12) out.push("The fraction prints stacked (12 characters a side).");
    if (longestFractionSide(simplifyAnswer(v)) > 12) out.push("The answer prints stacked.");
    if ([...topPoly(v), ...bottomPoly(v)].some((n) => Math.abs(n) > 60)) out.push("Numbers stay small.");
    return out;
  },
  answer: (v) => m(simplifyAnswer(v)),
  check: (v) => (agreesAt(simplifyAnswer(v), "x", (x) => evalAt(simplifyQuestion(v), x), [2.5, 7.3, 11.9, 13.4].map((x) => x + 0.05)) ? m(simplifyAnswer(v)) : "does not equal the question"),
  key: (v) => `${v.kt}|${v.kb}|${v.common}|${v.top.join(";")}|${v.bottom.join(";")}${v.xt ? "|xt" : v.xb ? "|xb" : ""}`,
  features: (v) => ({
    factorise: hasCommonFactor(v) ? "common factor" : v.top.length && v.bottom.length ? "both" : v.top.length ? "top" : "bottom",
    dots: [topPoly(v), bottomPoly(v)].some((p) => p.length === 3 && p[1] === 0) ? "yes" : "no",
  }),
  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [ask(template, "Simplify fully", m(simplifyQuestion(v)))];
    if (help === "full") {
      // Full: how each part factorises, as an answer frame with the factors hidden (answers copy only); frame: only
      // what to do. A part that is already one bracket gets no line.
      const top = factorFrame("Top", v.kt, !!v.xt, [v.common, ...v.top]);
      const bottom = factorFrame("Bottom", v.kb, !!v.xb, [v.common, ...v.bottom]);
      if (top) items.push(top);
      if (bottom) items.push(bottom);
    }
    if (help === "frame") items.push(text(hasCommonFactor(v) ? "Take out the common factor, factorise fully, then cancel the common bracket." : "Factorise the top and the bottom, then cancel the common bracket."));
    items.push(working(8), ans(m(simplifyAnswer(v))));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const A13_FRACTIONS = [addFractions, multiplyFractions, simplifyFraction] as unknown as QuestionFamily<never>[];
