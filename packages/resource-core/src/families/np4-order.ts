/**
 * NP4.11 to NP4.14: ordering fractions, mixed numbers and decimals (Year 7, engine-first NP4, 19 Dec 2026). Card form
 * and number text: ./np4-helpers.ts. School method: common multiples give a common denominator (NP4.02); decimals for
 * a mixed list (NP4.05, NP4.06).
 *
 * np4.11-order-fractions  Same denominator, then denominators that are multiples of one another: which is larger, then
 *                         order four or five (June 2019 1F Q8: {1/3}, {3/4}, {1/4}, {7/12}, {1/2}).
 * np4.12-order-fractions  Denominators that are not multiples of each other: <, > between two, then order three, then
 *                         four (Nov 2018 2F Q6, June 2017 2F Q4, Nov 2021 2F Q15).
 * np4.13-order-mixed      Mixed numbers and improper fractions: <, > or = between two, order four, then with proper
 *                         fractions too.
 * np4.14-order-numbers    Integers, decimals, fractions and mixed numbers (June 2022 1F Q5 without the percentage,
 *                         Nov 2023 3F Q14): fractions and decimals under 1, then integers and mixed numbers too, then
 *                         negative numbers too.
 *
 * Every value is exact (a top and a bottom). The answer orders by cross-multiplying pairs; the check writes every
 * number over one common denominator and orders the whole-number tops, a separate way.
 */
import type { Features, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import type { Card } from "../schema";
import { LIST, MINUS, SPACED, ask, byHelp, card, checkA4Template, dec, ft, gcd, helpOf, lcmAll, line, longLine, mixedText, shortDivision, starterOf, text, type Item } from "./np4-helpers";

/** A number as written: an integer, a decimal (u units of 10^−dp), a fraction (proper or improper) or a mixed number. */
export type Num =
  | { kind: "int"; v: number }
  | { kind: "dec"; u: number; dp: number }
  | { kind: "frac"; n: number; d: number }
  | { kind: "mixed"; w: number; n: number; d: number; neg?: boolean };
/** The exact value as [top, bottom]. */
export function value(x: Num): [number, number] {
  if (x.kind === "int") return [x.v, 1];
  if (x.kind === "dec") return [x.u, 10 ** x.dp];
  if (x.kind === "frac") return [x.n, x.d];
  const t = x.w * x.d + x.n;
  return [x.neg ? -t : t, x.d];
}
/** As the question prints it: −{3/4} with a true minus, 2{1/3}, 0.35. */
export function show(x: Num): string {
  if (x.kind === "int") return (x.v < 0 ? MINUS : "") + Math.abs(x.v);
  if (x.kind === "dec") return dec(x.u, x.dp);
  if (x.kind === "frac") return (x.n < 0 ? MINUS : "") + ft(Math.abs(x.n), x.d);
  return `${x.neg ? MINUS : ""}${x.w}{${x.n}/${x.d}}`;
}
const cmp = (a: Num, b: Num) => { const [p, q] = value(a), [r, s] = value(b); return Math.sign(p * s - r * q); };
const distinctValues = (xs: readonly Num[]) => xs.every((a, i) => xs.every((b, j) => i === j || cmp(a, b) !== 0));
const sortedUp = (xs: readonly Num[]) => [...xs].sort(cmp);
/** The order by cross-multiplying, smallest first or largest first. */
const order = (xs: readonly Num[], way: "up" | "down") => { const s = sortedUp(xs).map(show); return way === "up" ? s : s.reverse(); };
/** The check: every number over the common denominator, ordered by the whole-number tops. */
function orderByCommon(xs: readonly Num[], way: "up" | "down"): string[] {
  const L = lcmAll(xs.map((x) => value(x)[1]));
  const tops = xs.map((x) => { const [t, b] = value(x); return { t: t * (L / b), s: show(x) }; });
  tops.sort((a, b) => (way === "up" ? a.t - b.t : b.t - a.t));
  return tops.map((t) => t.s);
}
const inOrder = (xs: readonly Num[]) => xs.every((x, i) => i === 0 || cmp(xs[i - 1], x) < 0) || xs.every((x, i) => i === 0 || cmp(xs[i - 1], x) > 0);
const SIGN: Record<number, string> = { [-1]: "<", 0: "=", 1: ">" };
const frac = (n: number, d: number): Num => ({ kind: "frac", n, d });

/** The answer lines for an ordered list: one long line, or in a starter's narrow slot two lines (read on). */
function orderLines(list: string[], template?: Card): Item[] {
  if (starterOf(template) && list.length > 3) return [longLine(list.slice(0, 3).join(LIST)), longLine(list.slice(3).join(LIST))];
  return [longLine(list.join(LIST))];
}
/**
 * The working row: one short blank beside each number to rewrite, "{1/4} = ____", in full and frame help (sign-off
 * review 19 Dec 2026: the help says to write them, so the card gives the room). Each blank's value prints only on the
 * answers copy.
 */
const workingBlanks = (pairs: [Num, string][]): Item[] => pairs.map(([x, a]) => line(a, `${show(x)} =`));
/** A fraction over the common denominator L, not cancelled: {3/4} over 12 is {9/12}. */
const overL = (x: Num, L: number) => { const [t, b] = value(x); return ft(t * (L / b), L); };
const orderWords = (what: "fractions" | "numbers", way: "up" | "down") =>
  `Write these ${what} in order of size. Start with the ${way === "up" ? "smallest" : "largest"} ${what === "fractions" ? "fraction" : "number"}.`;
/** An ordering question's values: the numbers in the order printed, and which way. */
export type OrderV = { level: number; xs: Num[]; way: "up" | "down" };
const orderKey = (v: OrderV) => `${v.level}|${v.xs.map(show).join(",")}|${v.way}`;
const pickWay = (r: Random): "up" | "down" => (r.chance(0.75) ? "up" : "down");

/** n different proper fractions over bottoms chosen from `bottoms`, in their simplest form unless `any`. */
function fractions(r: Random, count: number, bottoms: readonly number[], any = false): Num[] {
  const out: Num[] = [];
  for (let tries = 0; out.length < count && tries < 80; tries++) {
    const d = r.pick(bottoms), n = r.int(1, d - 1);
    if (!any && gcd(n, d) !== 1) continue;
    const x = frac(n, d);
    if (out.some((y) => cmp(x, y) === 0)) continue;
    out.push(x);
  }
  return out;
}
const multiples = (ds: readonly number[]) => ds.every((a) => ds.every((b) => a % b === 0 || b % a === 0));
const noneMultiples = (ds: readonly number[]) => ds.every((a, i) => ds.every((b, j) => i === j || (a % b !== 0 && b % a !== 0)));

/* ------------------------------------------------------------------------------------------------------------ */
/* np4.11-order-fractions                                                                                       */

/** Common denominators of level 3's lists and the bottoms that divide them. */
const L3_SETS = [[2, 4, 8], [3, 6, 12], [2, 3, 4, 12], [2, 5, 10], [2, 4, 8, 16], [3, 9, 18], [2, 4, 5, 20], [2, 3, 6, 12], [5, 10, 20]] as const;

export const orderSameFamily: QuestionFamily<OrderV> = {
  id: "np4.11-order-fractions",
  version: 1,
  objective: "NP4.11",
  title: "Order fractions: same or related denominators",
  starterForm: true,
  levels: [
    { level: 1, name: "Same denominator", adds: "Four fractions with the same denominator (7 to 12): order the tops." },
    { level: 2, name: "Which is larger?", adds: "Two fractions where one denominator is a multiple of the other: {3/4} or {5/8}?" },
    { level: 3, name: "Order four or five", adds: "Four or five fractions whose denominators all divide the largest ({1/3}, {3/4}, {7/12}): write each over it." },
  ],
  draw(r, level) {
    const way = pickWay(r);
    if (level === 1) { const d = r.int(7, 12); return { level, xs: fractions(r, 4, [d], true), way }; }
    if (level === 2) {
      const small = r.int(2, 8), big = small * r.int(2, small > 5 ? 2 : 4);
      const xs = [...fractions(r, 1, [small]), ...fractions(r, 1, [big])];
      return { level, xs: r.chance(0.5) ? xs : xs.reverse(), way: "down" };
    }
    const set = r.pick(L3_SETS);
    return { level, xs: fractions(r, r.pick([4, 5]), set), way };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (!distinctValues(v.xs)) out.push("Different values.");
    if (v.xs.some((x) => x.kind !== "frac" || x.n < 1 || x.n >= x.d)) out.push("Proper fractions.");
    const ds = v.xs.map((x) => value(x)[1]);
    if (level === 1 && (v.xs.length !== 4 || new Set(ds).size !== 1)) out.push("Four fractions with one denominator.");
    if (level === 2 && (v.xs.length !== 2 || ds[0] === ds[1] || !multiples(ds))) out.push("Two denominators, one a multiple of the other.");
    if (level === 3) {
      const L = Math.max(...ds);
      if (ds.some((d) => L % d !== 0) || new Set(ds).size < 3) out.push("At least three denominators, each dividing the largest.");
      if (v.xs.length < 4) out.push("Four or five fractions.");
    }
    if (level !== 2 && inOrder(v.xs)) out.push("Not already in order.");
    return out;
  },
  answer: (v) => (v.level === 2 ? order(v.xs, "down")[0] : order(v.xs, v.way).join(LIST)),
  check: (v) => (v.level === 2 ? orderByCommon(v.xs, "down")[0] : orderByCommon(v.xs, v.way).join(LIST)),
  key: orderKey,
  features: (v): Features => ({ way: v.way, count: v.xs.length }),
  card(v, template) {
    const help = helpOf(template);
    const L = lcmAll(v.xs.map((x) => value(x)[1]));
    if (v.level === 2) {
      const [a, b] = v.xs.map(show);
      const blanks = workingBlanks(v.xs.map((x) => [x, overL(x, L)]));
      return card([
        text(`Which is larger, ${a} or ${b}?`),
        ...byHelp(help, [text(`Write both fractions with denominator ${L}.`), ...blanks], [text("Write them with the same denominator."), ...blanks]),
        line(this.answer(v)),
      ]);
    }
    const blanks = v.level === 3 ? workingBlanks(v.xs.map((x) => [x, overL(x, L)])) : [];
    return card([
      ...ask(template, orderWords("fractions", v.way)),
      text(v.xs.map(show).join(SPACED)),
      ...byHelp(help, v.level === 1 ? [text("The denominators are the same: compare the tops.")] : [text(`Write each fraction with denominator ${L}.`), ...blanks], [text(v.level === 1 ? "Compare the tops." : "Write them with the same denominator."), ...blanks]),
      ...orderLines(this.answer(v).split(LIST), template),
    ]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np4.12-order-fractions                                                                                       */

const UNRELATED = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15];
/** Level 1's pool: every pair of simplest proper fractions over unrelated bottoms (common denominator at most 60) within 0.2. */
const UNRELATED_PAIRS: [Num, Num][] = (() => {
  const fs = UNRELATED.flatMap((d) => Array.from({ length: d - 1 }, (_, i) => i + 1).filter((n) => gcd(n, d) === 1).map((n) => frac(n, d)));
  const out: [Num, Num][] = [];
  fs.forEach((a, i) => fs.slice(i + 1).forEach((b) => {
    const da = value(a)[1], db = value(b)[1];
    if (da % db === 0 || db % da === 0 || lcmAll([da, db]) > 60) return;
    if (Math.abs(value(a)[0] / da - value(b)[0] / db) > 0.2) return;
    out.push([a, b]);
  }));
  return out;
})();

export const orderUnrelated: QuestionFamily<OrderV> = {
  id: "np4.12-order-fractions",
  version: 1,
  objective: "NP4.12",
  title: "Order fractions: unrelated denominators",
  starterForm: true,
  levels: [
    { level: 1, name: "Compare two", adds: "Write < or > between {2/3} and {3/5}: a common denominator from common multiples." },
    { level: 2, name: "Order three", adds: "Three fractions, no denominator a multiple of another." },
    { level: 3, name: "Order four", adds: "Four fractions, no denominator a multiple of another (Nov 2018 2F Q6)." },
  ],
  draw(r, level) {
    if (level === 1) {
      // Every pair of the pool as likely as another, either one first, < and > about even (sign-off review 19 Dec 2026).
      const [a, b] = r.pick(UNRELATED_PAIRS);
      const lessFirst = r.chance(0.5);
      return { level, xs: lessFirst === cmp(a, b) < 0 ? [a, b] : [b, a], way: "up" };
    }
    const count = level === 2 ? 3 : 4;
    let ds = r.shuffle(UNRELATED).slice(0, count);
    // Denominators no one of which is a multiple of another, with a common denominator a pupil can reach.
    for (let i = 0; i < 60 && (!noneMultiples(ds) || lcmAll(ds) > (level === 3 ? 120 : 60)); i++) ds = r.shuffle(UNRELATED).slice(0, count);
    return { level, xs: ds.map((d) => fractions(r, 1, [d])[0]), way: level === 1 ? "up" : pickWay(r) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const ds = v.xs.map((x) => value(x)[1]);
    if (v.xs.length !== (level === 1 ? 2 : level === 2 ? 3 : 4)) out.push("The level's count of fractions.");
    if (!distinctValues(v.xs)) out.push("Different values.");
    if (!noneMultiples(ds)) out.push("No denominator is a multiple of another (NP4.11).");
    if (lcmAll(ds) > (level === 3 ? 120 : 60)) out.push("The common denominator is at most 60 (120 for four).");
    if (level > 1 && inOrder(v.xs)) out.push("Not already in order.");
    // Not all on the same side of a half with obvious sizes: at least two within a tenth of each other.
    if (level > 1 && !v.xs.some((a, i) => v.xs.some((b, j) => i < j && Math.abs(value(a)[0] / value(a)[1] - value(b)[0] / value(b)[1]) < 0.1))) out.push("Two of the fractions are close (within 0.1).");
    if (level === 1 && Math.abs(value(v.xs[0])[0] / value(v.xs[0])[1] - value(v.xs[1])[0] / value(v.xs[1])[1]) > 0.2) out.push("The two fractions are close (within 0.2).");
    return out;
  },
  answer: (v) => (v.level === 1 ? SIGN[cmp(v.xs[0], v.xs[1])] : order(v.xs, v.way).join(LIST)),
  check(v) {
    if (v.level === 1) { const o = orderByCommon(v.xs, "up"); return o[0] === show(v.xs[0]) ? "<" : ">"; }
    return orderByCommon(v.xs, v.way).join(LIST);
  },
  key: orderKey,
  features: (v): Features => ({ ...(v.level === 1 ? { sign: SIGN[cmp(v.xs[0], v.xs[1])] } : { way: v.way }), lcd: lcmAll(v.xs.map((x) => value(x)[1])) <= 30 ? "up to 30" : "over 30" }),
  card(v, template) {
    const help = helpOf(template);
    const L = lcmAll(v.xs.map((x) => value(x)[1]));
    const blanks = workingBlanks(v.xs.map((x) => [x, overL(x, L)]));
    const full = [text(`Write each fraction with denominator ${L}, the lowest common multiple of ${v.xs.map((x) => value(x)[1]).join(", ").replace(/, (\d+)$/, " and $1")}.`), ...blanks];
    const frame = [text("Write them with a common denominator: use common multiples."), ...blanks];
    if (v.level === 1) {
      const [a, b] = v.xs.map(show);
      return card([...ask(template, "Write < or > to make this true."), ...byHelp(help, full, frame), line(this.answer(v), a, b)]);
    }
    return card([...ask(template, orderWords("fractions", v.way)), text(v.xs.map(show).join(SPACED)), ...byHelp(help, full, frame), ...orderLines(this.answer(v).split(LIST), template)]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np4.13-order-mixed                                                                                           */

const SMALL_BOTTOMS = [2, 3, 4, 5, 6, 8, 10];
/** A mixed number with whole part w, or the same size of number written as an improper fraction. */
function mixedOrImproper(r: Random, wMin: number, wMax: number, improper: boolean): Num {
  const d = r.pick(SMALL_BOTTOMS), w = r.int(wMin, wMax);
  let n = r.int(1, d - 1);
  while (gcd(n, d) !== 1) n = r.int(1, d - 1);
  return improper ? frac(w * d + n, d) : { kind: "mixed", w, n, d };
}

export const orderMixed: QuestionFamily<OrderV> = {
  id: "np4.13-order-mixed",
  version: 1,
  objective: "NP4.13",
  title: "Order mixed numbers and fractions",
  starterForm: true,
  levels: [
    { level: 1, name: "Compare two", adds: "Write <, > or = between a mixed number and an improper fraction: 2{1/3} and {9/4}." },
    { level: 2, name: "Order four", adds: "Two mixed numbers and two improper fractions with whole parts 1 to 3." },
    { level: 3, name: "Proper fractions too", adds: "Five numbers: proper fractions, improper fractions and mixed numbers, some with the same whole part." },
  ],
  draw(r, level) {
    if (level === 1) {
      const a = mixedOrImproper(r, 1, 4, false);
      // Half the time the improper fraction is close: the same whole part, or equal.
      const [t, b] = value(a);
      let other: Num;
      if (r.chance(0.15)) { const k = r.pick([2, 3]); other = frac(t * k, b * k); } else other = mixedOrImproper(r, (a as { w: number }).w, (a as { w: number }).w + (r.chance(0.6) ? 0 : 1), true);
      return { level, xs: r.chance(0.5) ? [a, other] : [other, a], way: "up" };
    }
    if (level === 2) {
      const xs = [mixedOrImproper(r, 1, 3, false), mixedOrImproper(r, 1, 3, false), mixedOrImproper(r, 1, 3, true), mixedOrImproper(r, 1, 3, true)];
      return { level, xs: r.shuffle(xs), way: pickWay(r) };
    }
    const xs = [...fractions(r, 1, SMALL_BOTTOMS), mixedOrImproper(r, 1, 2, false), mixedOrImproper(r, 1, 2, false), mixedOrImproper(r, 1, 2, true), mixedOrImproper(r, 0, 2, true)];
    return { level, xs: r.shuffle(xs), way: pickWay(r) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level > 1 && !distinctValues(v.xs)) out.push("Different values.");
    if (level === 1 && v.xs[0].kind === v.xs[1].kind) out.push("A mixed number against an improper fraction.");
    if (v.xs.some((x) => x.kind === "frac" && x.n > x.d && Math.floor(x.n / x.d) === 0)) out.push("Improper fractions are over 1.");
    if (v.xs.some((x) => x.kind === "frac" && x.n % x.d === 0)) out.push("No whole numbers written as fractions.");
    if (level === 3 && v.xs.some((x) => x.kind === "frac" && x.n < x.d) === false) out.push("A proper fraction at level 3.");
    if (level === 3 && v.xs.filter((x) => x.kind === "frac" && x.n < x.d).length > 2) out.push("At most two proper fractions.");
    if (level > 1 && inOrder(v.xs)) out.push("Not already in order.");
    if (level > 1) {
      const wholes = v.xs.map((x) => { const [t, b] = value(x); return Math.floor(t / b); });
      if (new Set(wholes).size === wholes.length) out.push("Two numbers share a whole part, so some need the fractions compared.");
    }
    if (level > 1 && v.xs.some((x) => x.kind === "frac" && x.n >= x.d && x.n > 40)) out.push("Improper tops at most 40.");
    return out;
  },
  answer: (v) => (v.level === 1 ? SIGN[cmp(v.xs[0], v.xs[1])] : order(v.xs, v.way).join(LIST)),
  check(v) {
    if (v.level === 1) {
      const L = lcmAll(v.xs.map((x) => value(x)[1]));
      const [a, b] = v.xs.map((x) => value(x)[0] * (L / value(x)[1]));
      return a < b ? "<" : a > b ? ">" : "=";
    }
    return orderByCommon(v.xs, v.way).join(LIST);
  },
  key: orderKey,
  features: (v): Features => (v.level === 1 ? { sign: SIGN[cmp(v.xs[0], v.xs[1])] } : { way: v.way }),
  card(v, template) {
    const help = helpOf(template);
    const improper = v.xs.filter((x) => x.kind === "frac" && x.n > x.d).map((x): [Num, string] => [x, mixedText(value(x)[0], value(x)[1])]);
    // Level 1's one working blank takes a row of its own above "A ____ B": beside it, pupils misread which number
    // is first (sign-off review round 2, 19 Dec 2026). Inline lines would share the comparison's row.
    const blanks = v.level === 1 ? improper.map(([x, a]) => longLine(a, `${show(x)} =`)) : workingBlanks(improper);
    const full = [text("Write each improper fraction as a mixed number, then compare the whole parts, then the fractions."), ...blanks];
    const frame = [text("Compare the whole numbers first."), ...blanks];
    if (v.level === 1) {
      const [a, b] = v.xs.map(show);
      return card([...ask(template, "Write <, > or = to make this true."), ...byHelp(help, full, frame), line(this.answer(v), a, b)]);
    }
    return card([...ask(template, orderWords("numbers", v.way)), text(v.xs.map(show).join(SPACED)), ...byHelp(help, full, frame), ...orderLines(this.answer(v).split(LIST), template)]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np4.14-order-numbers                                                                                         */

/** Bottoms whose fractions are easy decimals (NP4.05, NP4.06, NP4.09). */
const DECIMAL_BOTTOMS = [2, 4, 5, 8, 10, 20, 25];
/** A decimal with 1 or 2 places between lo and hi units of 0.01. */
function decimal(r: Random, lo: number, hi: number): Num {
  const u = r.int(lo, hi);
  return u % 10 === 0 ? { kind: "dec", u: u / 10, dp: 1 } : { kind: "dec", u, dp: 2 };
}

export const orderNumbers: QuestionFamily<OrderV> = {
  id: "np4.14-order-numbers",
  version: 1,
  objective: "NP4.14",
  title: "Order integers, decimals, fractions and mixed numbers",
  starterForm: true,
  levels: [
    { level: 1, name: "Fractions and decimals", adds: "Four numbers under 1: two fractions and two decimals ({1/4}, 0.3, {2/5}, 0.35)." },
    { level: 2, name: "Integers and mixed numbers too", adds: "Five numbers from 0 to 4: an integer, a mixed number, an improper fraction and decimals." },
    { level: 3, name: "Negative numbers too", adds: "Five numbers from −3 to 3, some negative: −{3/4} is less than −0.7." },
  ],
  draw(r, level) {
    const way = pickWay(r);
    if (level === 1) {
      const fs = fractions(r, 2, DECIMAL_BOTTOMS);
      return { level, xs: r.shuffle([...fs, decimal(r, 5, 95), decimal(r, 5, 95)]), way };
    }
    if (level === 2) {
      const w = r.int(1, 3);
      const near = (lo: number, hi: number) => decimal(r, w * 100 + lo, w * 100 + hi);
      const mixed = mixedOrImproperDec(r, w, false), improper = mixedOrImproperDec(r, w, true);
      const int: Num = { kind: "int", v: w + r.pick([0, 1]) };
      return { level, xs: r.shuffle([int, mixed, improper, near(5, 95), r.chance(0.5) ? near(5, 95) : fractions(r, 1, DECIMAL_BOTTOMS)[0]]), way };
    }
    const neg = (x: Num): Num => (x.kind === "dec" ? { ...x, u: -x.u } : x.kind === "frac" ? { ...x, n: -x.n } : x.kind === "int" ? { kind: "int", v: -x.v } : { ...x, neg: true });
    const pool: Num[] = [
      neg(fractions(r, 1, DECIMAL_BOTTOMS)[0]),
      neg(decimal(r, 5, 95)),
      { kind: "int", v: r.int(-3, 3) },
      r.chance(0.5) ? neg(mixedOrImproperDec(r, r.int(1, 2), false)) : mixedOrImproperDec(r, r.int(1, 2), false),
      r.chance(0.5) ? decimal(r, 5, 95) : fractions(r, 1, DECIMAL_BOTTOMS)[0],
    ];
    return { level, xs: r.shuffle(pool), way };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (!distinctValues(v.xs)) out.push("Different values.");
    if (inOrder(v.xs)) out.push("Not already in order.");
    if (v.xs.some((x) => x.kind === "frac" && (gcd(Math.abs(x.n), x.d) !== 1 || !DECIMAL_BOTTOMS.includes(x.d)))) out.push("Fractions in their simplest form with easy decimals.");
    if (v.xs.some((x) => x.kind === "mixed" && !DECIMAL_BOTTOMS.includes(x.d))) out.push("Mixed numbers with easy decimals.");
    if (level === 1 && (v.xs.filter((x) => x.kind === "frac").length !== 2)) out.push("Two fractions and two decimals.");
    if (level === 3 && !v.xs.some((x) => value(x)[0] < 0)) out.push("Some negative numbers.");
    if (level === 3 && v.xs.some((x) => x.kind === "int" && x.v === 0) === false && !v.xs.some((x) => value(x)[0] > 0)) out.push("Some positive numbers or 0.");
    // At least one close pair, so the decimals are needed: within 0.1.
    const vals = v.xs.map((x) => value(x)[0] / value(x)[1]).sort((a, b) => a - b);
    if (!vals.some((x, i) => i > 0 && x - vals[i - 1] < 0.1)) out.push("Two of the numbers are within 0.1 of each other.");
    return out;
  },
  answer: (v) => order(v.xs, v.way).join(LIST),
  check: (v) => orderByCommon(v.xs, v.way).join(LIST),
  key: orderKey,
  features: (v): Features => ({ way: v.way }),
  card(v, template) {
    const help = helpOf(template);
    const blanks = workingBlanks(v.xs.filter((x) => x.kind === "frac" || x.kind === "mixed").map((x) => { const [t, b] = value(x); return [x, shortDivision(t, b) ?? "recurring"]; }));
    return card([
      ...ask(template, orderWords("numbers", v.way)),
      text(v.xs.map(show).join(SPACED)),
      ...byHelp(help, [text(v.level === 1 ? "Write each fraction as a decimal first." : "Write each fraction and mixed number as a decimal first."), ...blanks], [text("Write them all as decimals."), ...blanks]),
      ...orderLines(this.answer(v).split(LIST), template),
    ]);
  },
  checkTemplate: checkA4Template,
};

/** A mixed number or improper fraction with whole part w and an easy-decimal bottom. */
function mixedOrImproperDec(r: Random, w: number, improper: boolean): Num {
  const d = r.pick(DECIMAL_BOTTOMS.filter((x) => x <= 10));
  let n = r.int(1, d - 1);
  while (gcd(n, d) !== 1) n = r.int(1, d - 1);
  return improper ? frac(w * d + n, d) : { kind: "mixed", w, n, d };
}

export const NP4_ORDER = [orderSameFamily, orderUnrelated, orderMixed, orderNumbers] as unknown as QuestionFamily<never>[];
