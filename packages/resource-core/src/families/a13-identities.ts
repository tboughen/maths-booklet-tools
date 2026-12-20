/**
 * A13.02 identity families (Year 10, engine-first A13; 18 Dec 2026). They replace the questions the A13.02 booklet
 * still hand-wrote: stage 1's "identity or equation, give a reason" cards and stage 2's "show that" and "find a".
 * Shared card form: A4's (`help` full / frame / none, `form` card / part); the school's grid for each bracket.
 *
 * a13.02-identity-or-equation  Is it an identity or an equation? Give a reason. The equations are the misconceptions
 *                              (only the first term multiplied, a sign lost, a subtracted bracket's second sign kept),
 *                              so a statement cannot be named by its look: both kinds have a bracket and a letter on
 *                              both sides.
 * a13.02-identities            Show that an identity is true; find the unknown number in an identity.
 *
 * Second methods: the statement's two sides are worked out at test values (true at all of them: identity; not:
 * equation); a "show that" right side is worked out at test values against its left side; a found unknown is put back
 * and the identity must then hold at every test value.
 */
import type { Card } from "../schema";
import type { QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { answerLine, checkA4Template, formOf, helpOf, text, working, type Help } from "./a4-helpers";
import { evaluate } from "./a4-formulae";
import { card } from "./gm8-helpers";
import { TEST_X, given, gridCell, hidden, m, table, termText } from "./a13-helpers";

type Item = Card["items"][number];
const nz = (r: Random, lo: number, hi: number) => (r.chance(0.5) ? 1 : -1) * r.int(lo, hi);
const close = (a: number, b: number) => Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));
const ev = (s: string, x: number) => evaluate(s.replace(/≡/g, "=").replace(/²/g, "^2"), { x });
/** Both sides of a printed statement agree at every test value. */
const holds = (statement: string) => {
  const [l, r] = statement.split(/ [=≡] /);
  return TEST_X.every((x) => close(ev(l, x), ev(r, x)));
};

/** A bracket term k(px + q) where p is 1 (a number outside) or k is the letter (`kx` true: x(x + q)). */
type Bracket = { k: number; q: number; kx?: boolean };
/** The bracket as printed, signed after the first: "3(x + 4)", " − 2(x − 1)", "x(x + 3)". */
function bracketText(b: Bracket, first: boolean, kText?: string): string {
  const inner = `(x ${b.q < 0 ? "-" : "+"} ${Math.abs(b.q)})`;
  const outside = kText ?? (b.kx ? "x" : String(Math.abs(b.k)));
  if (first) return `${!b.kx && b.k < 0 && !kText ? "-" : ""}${outside}${inner}`;
  return `${b.k < 0 ? " - " : " + "}${outside}${inner}`;
}
/** A linear or quadratic side as plain algebra: [x², x, number]. */
function sideText(c: [number, number, number]): string {
  const parts: string[] = [];
  const put = (n: number, v: string) => { if (n !== 0) parts.push(termText(n, v, parts.length === 0)); };
  put(c[0], "x^2"); put(c[1], "x"); put(c[2], "");
  return parts.length ? parts.join("") : "0";
}
/** The school's grid for one bracket: outside × (x, q). `help` full prints the headings; frame leaves them empty. */
function bracketGrid(b: Bracket, help: Help, outside?: string): Item {
  const head = (s: string) => (help === "full" ? given(gridCell(s)) : hidden(gridCell(s)));
  const out = outside ?? (b.kx ? "x" : termText(b.k, "", true));
  const kx = b.kx ? "x^2" : `${termText(b.k, "x", true)}`;
  const kq = b.kx ? termText(b.q, "x", false) : termText(b.k * b.q, "", false);
  return table([[given("×"), head("x"), head(termText(b.q, "", false))], [head(out), hidden(gridCell(kx)), hidden(gridCell(kq))]]);
}
/** Expanded and collected: [x², x, number]. */
function expand(bs: readonly Bracket[]): [number, number, number] {
  const c: [number, number, number] = [0, 0, 0];
  for (const b of bs) {
    if (b.kx) { c[0] += 1; c[1] += b.q; } else { c[1] += b.k; c[2] += b.k * b.q; }
  }
  return c;
}
/** The expanded terms before collecting, as plain algebra: "6x + 12 - 4x - 8". */
function expandedLine(bs: readonly Bracket[]): string {
  const parts: string[] = [];
  for (const b of bs) {
    if (b.kx) { parts.push(termText(1, "x^2", parts.length === 0)); parts.push(termText(b.q, "x", false)); }
    else { parts.push(termText(b.k, "x", parts.length === 0)); parts.push(termText(b.k * b.q, "", false)); }
  }
  return parts.join("");
}

/* =================================================================================================================
 * a13.02-identity-or-equation
 * ================================================================================================================= */

export type IdentityKind = "single" | "letter" | "two";
export type IdentityOrEquationValues = {
  kind: IdentityKind;
  left: Bracket[];
  /** The right side [x², x, number]. */
  right: [number, number, number];
  identity: boolean;
  /** For an equation, the misconception it was made from (a feature, so every one comes up). */
  slip: "none" | "first" | "sign" | "add" | "minus";
};
const IE_KIND: Record<number, IdentityKind> = { 1: "single", 2: "letter", 3: "two" };
const ieStatement = (v: IdentityOrEquationValues) => `${v.left.map((b, i) => bracketText(b, i === 0)).join("")} = ${sideText(v.right)}`;
const ieWord = (v: IdentityOrEquationValues) => (v.identity ? "identity" : "equation");
/** The reason, as plain algebra: both sides the same, or the two different sides. */
function ieReason(v: IdentityOrEquationValues): string {
  const l = sideText(expand(v.left)), r = sideText(v.right);
  return v.identity ? `both sides are ${m(l)}` : `${m(l)} and ${m(r)} are different`;
}

export const identityOrEquation: QuestionFamily<IdentityOrEquationValues> = {
  id: "a13.02-identity-or-equation",
  version: 1,
  objective: "A13.02",
  title: "Identity or equation? Give a reason",
  levels: [
    { level: 1, name: "A number times a bracket", adds: "Expand the left side and compare: 5(x − 1) = 5x − 5 is an identity; 6(x + 2) = 6x + 2 is an equation." },
    { level: 2, name: "A letter times a bracket", adds: "The left side has a square: x(x + 3) = x² + 3x is an identity; x(x + 3) = x² + 3 is an equation." },
    { level: 3, name: "Two brackets", adds: "Expand both brackets and collect, a subtracted bracket changing both signs: 3(x + 4) − 2(x + 1) = x + 10." },
  ],
  draw(r, level) {
    const kind = IE_KIND[level];
    const left: Bracket[] = kind === "single" ? [{ k: r.int(2, 9), q: nz(r, 1, 9) }]
      : kind === "letter" ? [{ k: 1, q: nz(r, 1, 9), kx: true }]
      : [{ k: r.int(2, 6), q: nz(r, 1, 9) }, { k: nz(r, 2, 5), q: nz(r, 1, 9) }];
    const right = expand(left);
    const identity = r.chance(0.5);
    let slip: IdentityOrEquationValues["slip"] = "none";
    if (!identity) {
      const b = left[left.length - 1];
      if (kind === "two" && b.k < 0) {
        // The subtracted bracket's second term keeps its sign.
        slip = "minus"; right[2] -= 2 * b.k * b.q;
      } else {
        slip = r.pick(["first", "sign", "add"] as const);
        if (slip === "first") { if (b.kx) { right[1] = 0; right[2] = b.q; } else right[2] += b.q - b.k * b.q; }
        if (slip === "sign") { if (b.kx) right[1] = -right[1]; else right[2] -= 2 * b.k * b.q; }
        if (slip === "add") { if (b.kx) right[1] += r.pick([-1, 1]) * r.int(1, 3); else right[2] += r.pick([-1, 1]) * r.int(1, 5); }
      }
    }
    return { kind, left, right, identity, slip };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.kind !== IE_KIND[level]) out.push(`Level ${level} is ${IE_KIND[level]}.`);
    const l = expand(v.left);
    if (l.filter((c) => c !== 0).length < 2) out.push("The left side expands to two terms or more.");
    if (v.kind !== "letter" && (l[1] === 0 || l[2] === 0)) out.push("A linear left side keeps an x term and a number.");
    if (v.right[1] === 0 && v.right[2] === 0) out.push("The right side has a number or an x term.");
    if (v.identity !== l.every((c, i) => c === v.right[i])) out.push("An identity's right side is the left side expanded.");
    if (!v.identity && v.slip === "none") out.push("An equation is made from a slip.");
    if (v.kind === "two" && v.left[0].q === v.left[1].q && Math.abs(v.left[0].k) === Math.abs(v.left[1].k)) out.push("Two different brackets.");
    if ([...l, ...v.right].some((c) => Math.abs(c) > 60)) out.push("Every number is at most 60.");
    if (v.kind !== "letter" && l[1] < 0) out.push("A linear left side collects to a positive x term.");
    return out;
  },
  answer: (v) => `${ieWord(v)}: ${ieReason(v)}`,
  check(v) {
    // Second way: work both printed sides out at test values.
    const s = ieStatement(v);
    const word = holds(s) ? "identity" : "equation";
    const l = sideText(expand(v.left));
    if (!TEST_X.every((x) => close(ev(l, x), ev(s.split(" = ")[0], x)))) return "the reason's left side is wrong";
    return `${word}: ${word === "identity" ? `both sides are ${m(l)}` : `${m(l)} and ${m(sideText(v.right))} are different`}`;
  },
  key: (v) => `${v.kind}|${v.left.map((b) => `${b.k},${b.q},${b.kx ? 1 : 0}`).join(";")}|${v.right.join(",")}`,
  features: (v) => ({ word: ieWord(v), slip: v.slip }),
  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [text(formOf(template) === "part"
      ? `${m(ieStatement(v))}. Identity or equation? Give a reason.`
      : `Is ${m(ieStatement(v))} an identity or an equation? Give a reason.`)];
    if (help !== "none") items.push(...v.left.map((b) => bracketGrid(b, help)));
    items.push(working(help === "none" ? 10 : 8), answerLine(ieWord(v), "", ""), answerLine(ieReason(v), "", "Reason:"));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* =================================================================================================================
 * a13.02-identities
 * ================================================================================================================= */

export type IdentitiesValues = {
  kind: "showAdd" | "showSubtract" | "findInside" | "findOutside";
  left: Bracket[];
  /** findInside: the first bracket's q is the unknown. findOutside: the first bracket's k is the unknown. */
};
const ID_KIND: Record<number, IdentitiesValues["kind"]> = { 1: "showAdd", 2: "showSubtract", 3: "findInside", 4: "findOutside" };
const isFind = (v: IdentitiesValues) => v.kind === "findInside" || v.kind === "findOutside";
/** The left side as printed, the unknown written a. */
function idLeft(v: IdentitiesValues): string {
  return v.left.map((b, i) => {
    if (i === 0 && v.kind === "findInside") return `${b.k}(x + a)`;
    if (i === 0 && v.kind === "findOutside") return bracketText(b, true, "a");
    return bracketText(b, i === 0);
  }).join("");
}
const idStatement = (v: IdentitiesValues) => `${idLeft(v)} ≡ ${sideText(expand(v.left))}`;
const idUnknown = (v: IdentitiesValues) => (v.kind === "findInside" ? v.left[0].q : v.left[0].k);

export const identities: QuestionFamily<IdentitiesValues> = {
  id: "a13.02-identities",
  version: 1,
  objective: "A13.02",
  title: "Show that an identity is true; find an unknown",
  levels: [
    { level: 1, name: "Show that: two brackets added", adds: "Expand both brackets and collect: 2(x + 5) + 3(x − 1) ≡ 5x + 7." },
    { level: 2, name: "Show that: a bracket subtracted", adds: "The subtracted bracket changes both signs: 3(x + 4) − 2(x + 1) ≡ x + 10." },
    { level: 3, name: "Find a number inside a bracket", adds: "Expand, then match the numbers: 3(x + a) + 2x ≡ 5x + 18 gives 3a = 18, a = 6." },
    { level: 4, name: "Find the number outside a bracket", adds: "Match the x terms first: a(x + 3) + 2(x − 1) ≡ 7x + 13 gives a + 2 = 7, a = 5." },
  ],
  draw(r, level) {
    const kind = ID_KIND[level];
    const first: Bracket = { k: kind === "findOutside" ? r.int(2, 12) : r.int(2, 6), q: kind === "findInside" ? r.int(2, 9) : nz(r, 1, 9) };
    const second: Bracket = { k: kind === "showSubtract" ? -r.int(2, 5) : kind === "showAdd" ? r.int(2, 5) : nz(r, 2, 5), q: nz(r, 1, 9) };
    return { kind, left: [first, second] };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.kind !== ID_KIND[level]) out.push(`Level ${level} is ${ID_KIND[level]}.`);
    const c = expand(v.left);
    if (c[1] <= 0) out.push("The right side has a positive x term.");
    if (c[2] === 0) out.push("The right side has a number term.");
    if (Math.abs(v.left[0].q) === Math.abs(v.left[1].q) && Math.abs(v.left[0].k) === Math.abs(v.left[1].k)) out.push("Two different brackets.");
    if (v.kind === "showAdd" && v.left[1].k < 0) out.push("Level 1 adds both brackets.");
    if (v.kind === "showSubtract" && v.left[1].k > 0) out.push("Level 2 subtracts a bracket.");
    if (v.kind === "findInside" && v.left[0].q <= 1) out.push("The unknown is a whole number from 2.");
    if (c.some((n) => Math.abs(n) > 60)) out.push("Every number is at most 60.");
    return out;
  },
  answer: (v) => (isFind(v) ? `a = ${idUnknown(v)}` : m(`${expandedLine(v.left)} = ${sideText(expand(v.left))}`)),
  check(v) {
    // Second way: the printed identity holds at test values once a is put back; for a find, the left side worked out
    // with any other whole a near it does not.
    const s = idStatement(v);
    if (!isFind(v)) {
      if (!holds(s)) return "not an identity";
      const line = expandedLine(v.left);
      if (!TEST_X.every((x) => close(ev(line, x), ev(s.split(" ≡ ")[0], x)))) return "the expanded line is wrong";
      return m(`${line} = ${sideText(expand(v.left))}`);
    }
    const found = [...Array(41).keys()].map((i) => i - 20).filter((a) => holds(s.replace(/\ba\b/g, `(${a})`).replace(/\)\(x/g, ")*(x")));
    return found.length === 1 ? `a = ${found[0]}` : `${found.length} values of a`;
  },
  key: (v) => `${v.kind}|${v.left.map((b) => `${b.k},${b.q}`).join(";")}`,
  features: (v) => ({ kind: v.kind, second: v.left[1].k < 0 ? "minus" : "plus" }),
  card(v, template) {
    const help = helpOf(template);
    const part = formOf(template) === "part";
    const items: Item[] = [text(isFind(v)
      ? `${m(idStatement(v))}${part ? "" : ". Find the value\u00a0of\u00a0*a*."}`
      : `${part ? "" : "Show that "}${m(idStatement(v))}`)];
    if (help !== "none") {
      items.push(...v.left.map((b, i) => {
        // The unknown's bracket: its products written with a (the pupil works with a, not its value).
        const head = (t: string) => (help === "full" ? given(gridCell(t)) : hidden(gridCell(t)));
        if (i === 0 && v.kind === "findInside") return table([[given("×"), head("x"), head("+a")], [head(String(b.k)), hidden(gridCell(termText(b.k, "x", true))), hidden(gridCell(`+${b.k}a`))]]);
        if (i === 0 && v.kind === "findOutside") return table([[given("×"), head("x"), head(termText(b.q, "", false))], [head("a"), hidden(gridCell("ax")), hidden(gridCell(termText(b.q, "a", false)))]]);
        return bracketGrid(b, help);
      }));
    }
    items.push(working(help === "none" ? 22 : 14));
    items.push(isFind(v) ? answerLine(String(idUnknown(v)), "", m("a =")) : answerLine(m(`${expandedLine(v.left)} = ${sideText(expand(v.left))}`), "", ""));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const A13_IDENTITIES = [identityOrEquation, identities] as unknown as QuestionFamily<never>[];
