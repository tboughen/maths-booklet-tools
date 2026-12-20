/**
 * A13.14 Identify when factorisation of the numerator and/or denominator is needed to simplify an algebraic fraction
 * (Year 10 Higher, engine-first A13, 20 Dec 2026). Tim's ruling (20 Dec 2026): lesson 14 spots it, then factorises into
 * a SINGLE bracket only (a common factor: a number, x, or −1); quadratics in two brackets are A13.15's
 * (a13.15-simplify-fraction). Replaces the A13.14 booklet's hand-written stage 1 cards (delivered 19 Dec 2026).
 *
 * a13.14-single-bracket-fractions
 *   1 Can you cancel as written?   four fractions, Yes or No ({5(x−1)/x−1} yes, {x+5/5} no, {2x+8/6} no as written)
 *   2 Which part to factorise?     four fractions, one each of top, bottom, both and neither
 *   3 A number factor in one part  {4x+12/x+3} = 4, {x+3/5x+15} = {1/5}, {6x−9/3} = 2x − 3
 *   4 Factorise both parts         {6x+9/4x+6} = {3/2}
 *   5 Letter factors               {x²+5x/3x+15} = {x/3}, {2x²−6x/x²−3x} = 2
 *   6 Take out a minus sign        {6−3x/x−2} = −3
 * Levels 3 to 5 now and then (about 1 in 12) give a fraction where nothing cancels: the answer is "does not simplify".
 *
 * Second methods. Levels 1 and 2: the answer reads the PRINTED fractions (a part is a product or a sum of terms; a sum
 * must be factorised when its terms share a factor), the check works from the values (expanded or written as a
 * product), and they must give the same words. Levels 3 to 6 work the printed answer and
 * question out at test values; "does not simplify" is checked by finding no common factor at all in the printed parts
 * (number, x, or a shared root found by trying every rational root).
 *
 * Card form: A4's (`help` full / frame / none, `form` card / part). Simplify levels: full and frame print "Top = ____"
 * and "Bottom = ____" on every card, each part written as a product (factorised into one bracket where it can be) as a
 * hidden answer; full first says "Write the top and the bottom as products (factorise where you can), then cancel.";
 * none prints working space only. No fraction at any level has a top equal to its bottom (or minus it).
 */
import type { Card } from "../schema";
import type { QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { answerLine, checkA4Template, formOf, helpOf, text, working } from "./a4-helpers";
import { evaluate } from "./a4-formulae";
import { card } from "./gm8-helpers";
import { agreesAt, exprText, gcd, gcdAll, longestFractionSide, m, mul, polyText, type Poly } from "./a13-helpers";

type Item = Card["items"][number];

/** c · x^e · (px + q) when `br` is set; `written` prints it as a product (5(x − 1)) rather than expanded (5x − 5). */
export type Side = { c: number; e: number; br: [number, number] | null; written?: boolean };
export type Frac = { top: Side; bottom: Side };
export type SingleValues =
  | { kind: "cancel"; items: Frac[] }
  | { kind: "which"; items: Frac[] }
  | { kind: "simplify"; top: Side; bottom: Side; minus?: true };

/* ---------- Text ---------- */

const brInner = ([p, q]: [number, number], spaced = false) => {
  const t = exprText([{ c: p, v: "x" }, { c: q, v: "" }]);
  return spaced ? t : t.replace(/ /g, "");
};
const xPow = (e: number) => (e === 0 ? "" : e === 1 ? "x" : e === 2 ? "x²" : `x^${e}`);
/** A part's polynomial. */
export const sidePoly = (s: Side): Poly => {
  const mono: Poly = Array.from({ length: s.e + 1 }, (_, i) => (i === s.e ? s.c : 0));
  return s.br ? mul(mono, [s.br[1], s.br[0]]) : mono;
};
/** Expanded, no spaces (fits 12 characters a side); a negative x term with a positive number prints number first: 6−3x. */
function expandedText(p: Poly): string {
  const t = polyText(p, "x", true).replace(/ /g, "");
  if (p.length === 2 && p[1] < 0 && p[0] > 0) return `${p[0]}${polyText([0, p[1]], "x", true).replace(/ /g, "")}`;
  return t;
}
/** Written as a product: 5(x−1), x(x+3), 3x, x−1 (a lone bracket prints bare, as the booklet's {5(x−1)/x−1}). */
function productText(s: Side, spaced = false): string {
  const lead = (s.c === 1 ? "" : s.c === -1 ? "-" : String(s.c)) + xPow(s.e);
  if (!s.br) return lead === "" ? "1" : lead === "-" ? "-1" : lead;
  return lead === "" ? brInner(s.br, spaced) : `${lead}(${brInner(s.br, spaced)})`;
}
const sideText = (s: Side) => (s.written || !s.br || (s.c === 1 && s.e === 0) ? productText(s) : expandedText(sidePoly(s)));
const fracText = (f: Frac) => `{${sideText(f.top)}/${sideText(f.bottom)}}`;

/* ---------- Reading a printed part again (levels 1 and 2's second method) ---------- */

/** A printed part's top-level pieces: a sum of terms, or a product (a number, a power of x, one bracket). */
function readPart(t: string): { sum: true; terms: { c: number; e: number }[]; text: string } | { sum: false; n: number; e: number; inner: string } {
  const plain = t.replace(/−/g, "-");
  let depth = 0, sum = false;
  for (let i = 0; i < plain.length; i++) {
    const ch = plain[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if ((ch === "+" || ch === "-") && depth === 0 && i > 0) sum = true;
  }
  if (sum) {
    const terms = [...plain.matchAll(/([+-]?)(\d*)(x²|x)?/g)].filter((mm) => mm[0] !== "").map((mm) => {
      const c = (mm[1] === "-" ? -1 : 1) * (mm[2] ? Number(mm[2]) : 1);
      return { c, e: mm[3] === "x²" ? 2 : mm[3] === "x" ? 1 : 0 };
    });
    return { sum: true, terms, text: plain };
  }
  const mm = /^(-?)(\d*)(x²|x)?(?:\((.*)\))?$/.exec(plain);
  if (!mm) return { sum: false, n: Number.NaN, e: 0, inner: "" };
  return { sum: false, n: (mm[1] ? -1 : 1) * (mm[2] ? Number(mm[2]) : 1), e: mm[3] === "x²" ? 2 : mm[3] ? 1 : 0, inner: mm[4] ?? "" };
}
/** Can a factor be cancelled as the fraction is printed? Each part is one factor if it is a sum, else its pieces. */
function cancelsAsPrinted(f: Frac): boolean {
  const [a, b] = [readPart(sideText(f.top)), readPart(sideText(f.bottom))];
  const factors = (p: ReturnType<typeof readPart>) => (p.sum ? { n: 1, e: 0, br: p.text } : { n: Math.abs(p.n), e: p.e, br: p.inner.replace(/−/g, "-") });
  const x = factors(a), y = factors(b);
  return (x.br !== "" && x.br === y.br) || gcd(x.n, y.n) > 1 || (x.e > 0 && y.e > 0);
}
/** Must this printed part be factorised first? Only a sum whose terms share a number or x. */
function mustFactorise(t: string): boolean {
  const p = readPart(t);
  if (!p.sum) return false;
  // A negative x term after a positive number (6 − 3x, 2 − x) is factorised by taking out a minus sign.
  const minus = p.terms.some((u) => u.e > 0 && u.c < 0) && p.terms.some((u) => u.e === 0 && u.c > 0);
  return gcdAll(p.terms.map((u) => u.c)) > 1 || p.terms.every((u) => u.e > 0) || minus;
}
const WHICH = (f: Frac) => {
  const t = mustFactorise(sideText(f.top)), b = mustFactorise(sideText(f.bottom));
  return t && b ? "both" : t ? "top" : b ? "bottom" : "neither";
};

/* ---------- Simplifying (levels 3 to 6) ---------- */

const sameBr = (a: Side, b: Side) => !!a.br && !!b.br && a.br[0] === b.br[0] && a.br[1] === b.br[1];
/** What is left of a part after cancelling: c, x and the bracket. */
function leftText(c: number, e: number, br: [number, number] | null): string {
  return productText({ c, e, br }, true);
}
function simplifyAnswer(v: { top: Side; bottom: Side }): string {
  if (doesNotSimplify(v)) return "does not simplify";
  const g = gcd(v.top.c, v.bottom.c) * Math.sign(v.bottom.c);
  const ct = v.top.c / g, cb = v.bottom.c / g;
  const e = Math.min(v.top.e, v.bottom.e);
  const both = sameBr(v.top, v.bottom);
  const neg = ct < 0;
  const top = leftText(Math.abs(ct), v.top.e - e, both ? null : v.top.br);
  const bottom = leftText(cb, v.bottom.e - e, both ? null : v.bottom.br);
  const body = bottom === "1" ? top : `{${top}/${bottom}}`;
  return neg ? (bottom === "1" && /[+-]/.test(top.slice(1)) && !top.includes("(") ? `-(${top})` : `-${body}`) : body;
}
/** Rational roots of a linear or quadratic polynomial with whole-number coefficients. */
function rationalRoots(poly: Poly): number[] {
  const roots: number[] = [];
  let p = [...poly];
  // x itself first: 0 is a root, then look for the rest in p ÷ x.
  if (p.length > 1 && p[0] === 0) { roots.push(0); while (p.length > 1 && p[0] === 0) p = p.slice(1); }
  const lead = Math.abs(p[p.length - 1]), c0 = Math.abs(p[0]);
  const div = (n: number) => Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0);
  for (const a of div(Math.max(c0, 1))) for (const b of div(lead)) for (const s of [1, -1]) {
    const x = (s * a) / b;
    if (Math.abs(p.reduce((t, c, k) => t + c * x ** k, 0)) < 1e-9) roots.push(x);
  }
  return roots;
}
/** Nothing cancels: no common number, x or bracket (a shared rational root) in the printed parts. */
function doesNotSimplify(v: { top: Side; bottom: Side }): boolean {
  const t = sidePoly(v.top), b = sidePoly(v.bottom);
  if (gcd(gcdAll(t), gcdAll(b)) > 1) return false;
  const rb = rationalRoots(b);
  return !rationalRoots(t).some((r) => rb.some((s) => Math.abs(r - s) < 1e-9));
}
const simplifyQuestion = (v: { top: Side; bottom: Side }) => `{${sideText(v.top)}/${sideText(v.bottom)}}`;

/* ---------- Drawing ---------- */

const nz = (r: Random, lo: number, hi: number) => (r.chance(0.5) ? 1 : -1) * r.int(lo, hi);
/** A bracket px + q with no factor of its own; p 1 two times in three. */
function bracket(r: Random, p = r.pick([1, 1, 2, 3])): [number, number] {
  let q = nz(r, 1, 9);
  while (gcd(p, q) !== 1) q = nz(r, 1, 9);
  return [p, q];
}
const bare = (br: [number, number]): Side => ({ c: 1, e: 0, br });
const num = (c: number): Side => ({ c, e: 0, br: null });

/** Level 1: one fraction, cancellable as written (yes) or not (no). */
function cancelFrac(r: Random, yes: boolean): Frac {
  const B = bracket(r, r.pick([1, 1, 2])), k = r.int(2, 9);
  if (yes) {
    const t = r.int(0, 3);
    if (t === 0) return { top: { c: k, e: 0, br: B, written: true }, bottom: bare(B) };
    if (t === 1) return { top: bare(B), bottom: { c: k, e: 0, br: B, written: true } };
    if (t === 2) return { top: { c: 1, e: 1, br: B, written: true }, bottom: bare(B) };
    const g = r.pick([2, 3]);
    return { top: { c: g, e: 0, br: B, written: true }, bottom: num(g * r.pick([2, 3, 5])) };
  }
  const t = r.int(0, 2);
  if (t === 0) return { top: bare(B), bottom: num(k) };
  if (t === 1) return { top: { c: k, e: 0, br: B }, bottom: r.chance(0.5) ? bare(B) : num(k * r.int(2, 3)) };
  let C = bracket(r, B[0]);
  while (C[1] === B[1]) C = bracket(r, B[0]);
  return { top: bare(B), bottom: bare(C) };
}
/** Level 2: one fraction whose answer is the part to factorise. */
function whichFrac(r: Random, which: string): Frac {
  const B = bracket(r, r.pick([1, 1, 2])), k = r.int(2, 9), j = r.int(2, 9);
  const sum = (c: number, e = 0): Side => ({ c, e, br: B });
  const other = (): Side => (r.chance(0.5) ? bare(B) : num(k * r.int(1, 3)));
  if (which === "top") return { top: r.chance(0.75) ? sum(k) : sum(1, 1), bottom: other() };
  if (which === "bottom") return { top: r.chance(0.5) ? bare(B) : num(k), bottom: sum(k) };
  // Different number factors on the top and the bottom (review 20 Dec 2026: never (9x − 54) over (9x − 54)).
  let jj = j;
  while (jj === k) jj = r.int(2, 9);
  if (which === "both") return r.chance(0.7) ? { top: sum(k), bottom: sum(jj) } : { top: sum(1, 1), bottom: sum(k) };
  const [c, e] = r.pick([[k, 0], [1, 1], [k, 1]]);
  return r.chance(0.5) ? { top: { c, e, br: B, written: true }, bottom: bare(B) } : { top: bare(B), bottom: { c, e, br: B, written: true } };
}

function drawSimplify(r: Random, level: number): { top: Side; bottom: Side; minus?: true } {
  if (level !== 6 && r.chance(0.08)) {
    // Nothing cancels (sparingly): a different bracket or a number with no common factor; one part may still factorise.
    const B = bracket(r), k = r.int(2, 6);
    let C = bracket(r);
    while (C[0] === B[0] && C[1] === B[1]) C = bracket(r);
    const t = r.int(0, 2);
    if (t === 0) return { top: bare(B), bottom: num(k) };
    if (t === 1) return { top: { c: k, e: 0, br: B }, bottom: bare(C) };
    return { top: bare(B), bottom: bare(C) };
  }
  const B = bracket(r);
  if (level === 3) {
    const k = r.int(2, 9), t = r.int(0, 2);
    if (t === 0) return { top: { c: k, e: 0, br: B }, bottom: bare(B) };
    if (t === 1) return { top: bare(B), bottom: { c: k, e: 0, br: B } };
    // A number bottom sharing a factor with k: {6x−9/3} = 2x − 3, {2x+8/6} = {x+4/3}.
    const g = r.pick([2, 3, 5]);
    return r.chance(0.5) ? { top: { c: g, e: 0, br: B }, bottom: num(g * r.int(1, 3)) } : { top: { c: g * r.int(2, 3), e: 0, br: B }, bottom: num(g) };
  }
  if (level === 4) return { top: { c: r.int(2, 9), e: 0, br: B }, bottom: { c: r.int(2, 9), e: 0, br: B } };
  if (level === 5) {
    const B1 = bracket(r, r.pick([1, 1, 2]));
    const t = r.int(0, 2);
    if (t === 0) return { top: { c: r.int(1, 5), e: 1, br: B1 }, bottom: { c: r.int(2, 9), e: 0, br: B1 } };
    if (t === 1) return { top: { c: r.int(2, 9), e: 0, br: B1 }, bottom: { c: r.int(1, 5), e: 1, br: B1 } };
    return { top: { c: r.int(1, 6), e: 1, br: B1 }, bottom: { c: r.int(1, 6), e: 1, br: B1 } };
  }
  // Level 6: (a − px) = −(px − a): the minus sign is taken out with the number, on the top or the bottom.
  const D: [number, number] = [B[0], -Math.abs(B[1])];
  const k = r.int(1, 9), j = r.int(1, 9);
  return r.chance(0.65)
    ? { top: { c: -k, e: 0, br: D }, bottom: { c: j, e: 0, br: D }, minus: true }
    : { top: { c: j, e: 0, br: D }, bottom: { c: -k, e: 0, br: D }, minus: true };
}

/* ---------- The card ---------- */

/**
 * "Top = ________": the part written as a product (factorised into one bracket where it can be: 4(x + 3), 2x(x − 3),
 * −3(x − 2); else as it is: x + 3, 6) as a hidden answer. Every simplify card prints both lines (review 20 Dec 2026: a
 * line only where a part factorises gave "does not simplify" away).
 */
const partLine = (label: string, s: Side): Item =>
  ({ type: "answerLine", prefix: `${label} =`, suffix: "", answer: m(productText(s, true)), inline: false }) as unknown as Item;
/** Fractions whose top is the bottom or minus the bottom (the answer 1 or −1), refused at every level. */
export function sameParts(f: { top: Side; bottom: Side }): boolean {
  const t = sidePoly(f.top), b = sidePoly(f.bottom);
  return t.length === b.length && (t.every((c, i) => c === b[i]) || t.every((c, i) => c === -b[i]));
}
const besideLine = (answer: string): Item => ({ type: "answerLine", prefix: "", suffix: "", answer, inline: false, beside: true }) as unknown as Item;

const LEVEL_KIND: Record<number, SingleValues["kind"]> = { 1: "cancel", 2: "which", 3: "simplify", 4: "simplify", 5: "simplify", 6: "simplify" };

export const singleBracketFractions: QuestionFamily<SingleValues> = {
  id: "a13.14-single-bracket-fractions",
  version: 1,
  objective: "A13.14",
  title: "Spot when to factorise an algebraic fraction (one bracket)",
  levels: [
    { level: 1, name: "Can you cancel as written?", adds: "Four fractions, Yes or No: 5(x − 1) over (x − 1) yes; (x + 5) over 5 no; (2x + 8) over 6 no as it is written (factorise first)." },
    { level: 2, name: "Which part to factorise?", adds: "Four fractions, one each of top, bottom, both and neither: (6x + 9) over 3 is top; 5(x − 1) over (x − 1) is neither." },
    { level: 3, name: "A number factor in one part", adds: "Factorise one part into a number times a bracket, then cancel: (4x + 12) over (x + 3) = 4; (6x − 9) over 3 = 2x − 3." },
    { level: 4, name: "Factorise both parts", adds: "Both parts are a number times the same bracket: (6x + 9) over (4x + 6) = 3 over 2." },
    { level: 5, name: "Letter factors", adds: "Take out x (and a number): (x^2 + 5x) over (3x + 15) = x over 3; (2x^2 − 6x) over (x^2 − 3x) = 2." },
    { level: 6, name: "Take out a minus sign", adds: "6 − 3x = −3(x − 2), so (6 − 3x) over (x − 2) = −3; (10 − 5x) over (2x − 4) = −5 over 2." },
  ],
  draw(r, level) {
    const kind = LEVEL_KIND[level];
    if (kind === "cancel") {
      const yes = r.shuffle([true, false, r.chance(0.5), r.chance(0.5)]);
      return { kind, items: yes.map((y) => cancelFrac(r, y)) };
    }
    if (kind === "which") return { kind, items: r.shuffle(["top", "bottom", "both", "neither"]).map((w) => whichFrac(r, w)) };
    return { kind, ...drawSimplify(r, level) };
  },
  problems(v, level) {
    const out: string[] = [];
    if ((v.kind === "simplify" ? [v] : v.items).some(sameParts)) out.push("No fraction has a top equal to its bottom (or minus it).");
    if (v.kind !== LEVEL_KIND[level]) out.push(`Level ${level} is a ${LEVEL_KIND[level]} question.`);
    if (v.kind === "cancel" || v.kind === "which") {
      const texts = v.items.map(fracText);
      if (new Set(texts).size !== texts.length) out.push("Four different fractions.");
      for (const t of texts) if (longestFractionSide(t) > 12) out.push("Every fraction prints stacked.");
      if (v.kind === "cancel") {
        const yes = v.items.filter(cancelsAsPrinted).length;
        if (yes === 0 || yes === 4) out.push("At least one Yes and one No.");
      } else {
        if (new Set(v.items.map(WHICH)).size !== 4) out.push("One each of top, bottom, both and neither.");
        // Every fraction simplifies once factorised (the question is about how, not whether).
        if (v.items.some((f) => doesNotSimplify(f))) out.push("Every fraction simplifies after factorising.");
      }
      return out;
    }
    const s = v as { top: Side; bottom: Side; minus?: true };
    const dns = doesNotSimplify(s);
    for (const side of [s.top, s.bottom]) {
      if (side.br && gcd(side.br[0], side.br[1]) !== 1) out.push("A bracket has no factor of its own.");
      if (sidePoly(side).length > 3) out.push("At most x² in a part.");
    }
    if (!dns) {
      if (level === 3 && [s.top, s.bottom].filter((x) => mustFactorise(sideText(x))).length !== 1) out.push("Level 3 factorises one part.");
      if (level === 4 && ![s.top, s.bottom].every((x) => mustFactorise(sideText(x)))) out.push("Level 4 factorises both parts.");
      if (level === 4 && s.top.c === s.bottom.c) out.push("The answer is not 1.");
      if (level === 5 && s.top.e + s.bottom.e === 0) out.push("Level 5 takes out x.");
      if (level === 5 && s.top.c === s.bottom.c && s.top.e === s.bottom.e) out.push("The answer is not 1.");
      if (level === 3 && !s.top.br === !s.bottom.br && s.top.c === s.bottom.c) out.push("The answer is not 1.");
      if (level === 6 && !s.minus) out.push("Level 6 takes out a minus sign.");
      if (level === 6 && Math.abs(s.top.c) === Math.abs(s.bottom.c)) out.push("The answer is not −1.");
      if (level === 6 && sidePoly(s.minus && s.top.c < 0 ? s.top : s.bottom)[1] >= 0) out.push("Level 6: the part with the minus sign starts with its number (6 − 3x).");
      if (level !== 6 && (s.top.c < 0 || s.bottom.c < 0)) out.push("Only level 6 takes out a minus sign.");
    } else if (level === 6) out.push("Level 6 always simplifies.");
    if (longestFractionSide(simplifyQuestion(s)) > 12 || longestFractionSide(simplifyAnswer(s)) > 12) out.push("Every fraction prints stacked.");
    if ([...sidePoly(s.top), ...sidePoly(s.bottom)].some((c) => Math.abs(c) > 60)) out.push("Numbers stay small.");
    return out;
  },
  answer(v) {
    if (v.kind === "cancel") return v.items.map((f) => (cancelsAsPrinted(f) ? "Yes" : "No")).join(", ");
    if (v.kind === "which") return v.items.map(WHICH).join(", ");
    const a = simplifyAnswer(v);
    return a === "does not simplify" ? a : m(a);
  },
  check(v) {
    if (v.kind === "cancel" || v.kind === "which") {
      // Second way: from the values, not the printed text. A part needs factorising when it prints expanded with a
      // factor beside its bracket (or a minus sign); a fraction cancels as printed when both parts print as products
      // (or a lone number or bracket) and share a number, x or the bracket.
      const needs = (s: Side) => !!s.br && !s.written && (s.c !== 1 || s.e > 0);
      // (levels 1 and 2 have no minus signs to take out)
      if (v.kind === "which") return v.items.map((f) => (needs(f.top) && needs(f.bottom) ? "both" : needs(f.top) ? "top" : needs(f.bottom) ? "bottom" : "neither")).join(", ");
      return v.items.map((f) => {
        if (needs(f.top) || needs(f.bottom)) return "No";
        const share = sameBr(f.top, f.bottom) || gcd(f.top.c, f.bottom.c) > 1 || (f.top.e > 0 && f.bottom.e > 0);
        return share ? "Yes" : "No";
      }).join(", ");
    }
    const a = simplifyAnswer(v);
    if (a === "does not simplify") return doesNotSimplify(v) ? a : "it simplifies";
    return agreesAt(a, "x", (x) => evaluate(simplifyQuestion(v).replace(/²/g, "^2"), { x })) ? m(a) : "does not equal the question";
  },
  key: (v) => (v.kind === "simplify" ? `s|${simplifyQuestion(v)}` : `${v.kind}|${v.items.map(fracText).join(";")}`),
  features: (v): Record<string, string | number> => {
    if (v.kind === "cancel") return { kind: v.kind, yes: v.items.filter(cancelsAsPrinted).length };
    if (v.kind === "which") return { kind: v.kind, first: WHICH(v.items[0]) };
    const parts = [v.top, v.bottom].filter((x) => mustFactorise(sideText(x))).length;
    return { kind: doesNotSimplify(v) ? "does not simplify" : "simplifies", factorise: parts === 2 ? "both" : parts === 1 ? (mustFactorise(sideText(v.top)) ? "top" : "bottom") : "neither" };
  },
  card(v, template) {
    const help = helpOf(template);
    const part = formOf(template) === "part";
    if (v.kind === "cancel" || v.kind === "which") {
      const items: Item[] = [];
      if (!part) items.push(text(v.kind === "cancel" ? "Can you cancel a common factor as it is written? Write Yes or No." : "Which part must you factorise before cancelling? Write top, bottom, both or neither."));
      if (help === "full") items.push(text(v.kind === "cancel" ? "Yes only when the whole top and the whole bottom share a factor as written. Terms added, such as 2x + 8, are one factor until you factorise." : "A part with terms added that share a factor must be factorised."));
      if (help === "frame") items.push(text(v.kind === "cancel" ? "Look for a factor of the whole top that is also a factor of the whole bottom." : "Look for terms added that share a factor."));
      for (const f of v.items) {
        items.push(text(`${m(fracText(f))} :`), besideLine(v.kind === "cancel" ? (cancelsAsPrinted(f) ? "Yes" : "No") : WHICH(f)));
      }
      return card(items);
    }
    const items: Item[] = [text(part ? m(simplifyQuestion(v)) : `Simplify fully, if you can. ${m(simplifyQuestion(v))}`)];
    if (help !== "none") {
      // Full and frame: both parts' lines on every card, so the help never shows which cards simplify.
      if (help === "full") items.push(text("Write the top and the bottom as products (factorise where you can), then cancel."));
      items.push(partLine("Top", v.top), partLine("Bottom", v.bottom));
    }
    const ans = simplifyAnswer(v);
    // The words "does not simplify" stay plain text: m() would set them as italic maths letters.
    items.push(working(help === "none" ? 16 : 10), answerLine(ans === "does not simplify" ? ans : m(ans), "", ""));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const A13_SINGLE_BRACKET = [singleBracketFractions] as unknown as QuestionFamily<never>[];
