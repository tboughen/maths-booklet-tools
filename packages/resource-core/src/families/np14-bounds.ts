/**
 * NP14.05 to NP14.08 truncation, bounds and error intervals (Year 9 NP14 "Calculating", engine-first, 13 Dec 2026).
 * docs/content/QUESTION-ENGINE.md
 *
 * - np14.05-truncate: truncate to a multiple of 10 or 100, a whole number, decimal places, significant figures.
 * - np14.06-bounds: the minimum and maximum (lower and upper bound) of an amount rounded to the nearest 10, 100,
 *   1000, whole unit, 5 or 50, decimal places or significant figures.
 * - np14.07-error-interval: the error interval lower ≤ x < upper of a rounded or truncated number or a calculator
 *   display.
 * - np14.08-fit: will it definitely fit, is it definitely safe (one rounded amount; the bound used and yes or no).
 * - np14.08-totals: the least and greatest total of copies of one rounded amount or of two rounded amounts (sums and
 *   multiples of bounds only: subtracting or dividing bounded amounts is NP16.05, Year 10).
 *
 * School method (NP14 unit plan, METHODS.md): a number line. Truncating goes to the lower point; a rounded amount is
 * in the middle of its interval, half a rounding unit down and half up. Every picture is the number line tool's
 * (packages/number-line-core), 8 cm wide so it fits a booklet column; a line's answer labels are answer-line blanks
 * the answers copy fills, and an error interval drawn on the line is a hidden solution the answers copy prints.
 *
 * Template options, as the A4 families (./a4-helpers.ts):
 * - `help`: "full" (the default: the line the lesson's first Your turn of that type prints), "frame" (the same line
 *   with every point the pupil works out left blank), "none" (the question and working space only).
 * - `form`: "card" (the default) or "part" (only the facts, so a booklet instruction can ask: "742 to a multiple of
 *   10", "A length is 40 cm, correct to the nearest 10 cm."). The NP14.08 stories print the same card in both forms.
 * - `starter: true` (np14.05, .06, .07): the question and its answer lines only, for an A5 silent-starter slot.
 * The values, key and answer of a seed never change with `help`, `form` or `starter`.
 *
 * Exact numbers: every value is a whole number m over a power of ten (Dec, as np3-rounding). Answers are worked by
 * place value on the digit string (truncate by cutting digits, bounds by adding and taking half a unit); checks work
 * again by the number line tool's own positions, by exact fractions (engine/fraction.ts) and by rounding the bounds
 * back with np3-rounding's roundByDigits, or by testing every point of a fine grid across the interval.
 *
 * Year 9 limits (unit-info "later"): no choosing bounds for differences or division (NP16.05), no bounds of a
 * calculation or percentage error (NP16.14), no solving inequalities (A10).
 */
import type { FamilyLevel, Features, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { add as fAdd, compare as fCompare, frac, mul as fMul, sub as fSub, type Fraction } from "../engine/fraction";
import type { Card } from "../schema";
import { create as createLine, labelKey, position } from "../../../number-line-core/src/index";
import { checkA4Template, formOf, helpOf, starterOf } from "./a4-helpers";
import { roundByDigits, roundingPoints, sfPlaceByDigits, sfPlaceByValue, type Dec } from "./np3-rounding";
import { answerLine, card, diagram, text as plainText, working } from "./gm8-helpers";

type Item = Card["items"][number];

/* ------------------------------------------------------------------------------------------------------------ */
/* Exact decimals                                                                                               */
/* ------------------------------------------------------------------------------------------------------------ */

const P10 = (k: number) => 10 ** k;
const NB = " ";
const LINE_CM = 8;
const NAMES = ["Kai", "Mia", "Dev", "Amy", "Sam", "Zara", "Leo", "Ava", "Ali", "Ben"] as const;
const LETTERS = ["x", "y", "t", "m", "n", "p", "w", "h", "d"] as const;

/** The digits with `places` decimal places (at least d.dp): {m: 340, dp: 2} is "3.40". */
function digitsOf(d: Dec, places = d.dp): string {
  if (places < d.dp) throw new Error("digitsOf: fewer places than the number has.");
  const s = String(d.m * P10(places - d.dp)).padStart(places + 1, "0");
  return places ? `${s.slice(0, s.length - places)}.${s.slice(s.length - places)}` : s;
}
/** The same value with no trailing decimal zeros. */
function norm(d: Dec): Dec {
  let { m, dp } = d;
  while (dp > 0 && m % 10 === 0) { m /= 10; dp--; }
  return { m, dp };
}
const canon = (d: Dec) => digitsOf(norm(d));
/** Five or more whole digits: a non-breaking space between thousands (26 000), as the booklet prints. */
function group(s: string, gap = NB): string {
  const [w, f] = s.split(".");
  const g = w.length > 4 ? w.replace(/\B(?=(\d{3})+(?!\d))/g, gap) : w;
  return f !== undefined ? `${g}.${f}` : g;
}
/** A number as the card prints it, keeping its own decimal places (2.0 stays 2.0). */
const shown = (d: Dec) => group(digitsOf(d));
/** A worked value as the card prints it: no trailing zeros (3.65, 25 500). */
const value = (d: Dec) => group(canon(d));
function fromText(s: string): Dec {
  const [w, f = ""] = s.split(".");
  return { m: Number(w + f), dp: f.length };
}
const at = (d: Dec, k: number) => d.m * P10(k - d.dp);
const both = (a: Dec, b: Dec) => Math.max(a.dp, b.dp);
const dAdd = (a: Dec, b: Dec): Dec => { const k = both(a, b); return { m: at(a, k) + at(b, k), dp: k }; };
const dSub = (a: Dec, b: Dec): Dec => { const k = both(a, b); return { m: at(a, k) - at(b, k), dp: k }; };
const dHalf = (d: Dec): Dec => ({ m: d.m * 5, dp: d.dp + 1 });
const dTimes = (d: Dec, n: number): Dec => ({ m: d.m * n, dp: d.dp });
const dLess = (a: Dec, b: Dec) => { const k = both(a, b); return at(a, k) < at(b, k); };
const dEq = (a: Dec, b: Dec) => { const k = both(a, b); return at(a, k) === at(b, k); };
/** The unit of place p: 10^p (p = −1 is 0.1). */
const placeUnit = (p: number): Dec => (p >= 0 ? { m: P10(p), dp: 0 } : { m: 1, dp: -p });
const decFrac = (d: Dec): Fraction => frac(d.m, P10(d.dp));
/** A fraction whose denominator divides a power of ten, as decimal text with no trailing zeros. */
function fracText(f: Fraction): string {
  for (let s = 0; s <= 9; s++) {
    const top = f.n * P10(s);
    if (top % f.d === 0) return canon({ m: top / f.d, dp: s });
  }
  throw new Error("Not a terminating decimal.");
}
/** The place of the unit u (10 → 1, 0.01 → −2), or null when u is not a power of ten (5, 50). */
function unitPlace(u: Dec): number | null {
  const n = norm(u);
  if (n.dp > 0) return n.m === 1 ? -n.dp : null;
  const s = String(n.m);
  return /^10*$/.test(s) ? s.length - 1 : null;
}
const decIn = (r: Random, lo: number, hi: number, dp: number): Dec => ({ m: r.int(Math.round(lo * P10(dp)), Math.round(hi * P10(dp))), dp });
/** A decimal never ends in 0 as a question prints it (keep-the-zero rounded values are set on purpose). */
const tidy = (d: Dec) => d.dp === 0 || d.m % 10 !== 0;
const sfWords = (s: number) => `${s} significant figure${s === 1 ? "" : "s"}`;
const dpWords = (d: number) => `${d} decimal place${d === 1 ? "" : "s"}`;
const PLACE_NAMES: Record<string, string> = { "3": "thousands", "2": "hundreds", "1": "tens", "0": "ones", "-1": "tenths", "-2": "hundredths", "-3": "thousandths", "-4": "ten-thousandths" };
const ORDINAL = ["", "1st", "2nd", "3rd"];
/**
 * Keeps a number with its unit and an accuracy phrase together on one line ("nearest 1000 m.", "2 decimal places."),
 * so a wrapped line never leaves "1000 m." alone (P10).
 */
const bind = (s: string) =>
  s
    .replace(/(\d) (cm|m|kg|g|seconds)(?=[\s.,?]|$)/g, `$1${NB}$2`)
    .replace(/nearest (\S+)/g, `nearest${NB}$1`)
    .replace(/(\d) (decimal|significant) (places?|figures?)/g, `$1${NB}$2${NB}$3`)
    .replace(/end to end/g, `end${NB}to${NB}end`);
const text = (s: string) => plainText(bind(s));

/* ------------------------------------------------------------------------------------------------------------ */
/* Number lines (the number line tool)                                                                          */
/* ------------------------------------------------------------------------------------------------------------ */

type LineSpec = Record<string, unknown>;
/** A spec the tool accepts (throws otherwise, so the engine draws again), as a card item. */
function lineItem(spec: LineSpec): Item {
  createLine(spec);
  return diagram("number-line", spec);
}
const blanksOf = (ds: Dec[]) => Object.fromEntries(ds.map((d) => [labelKey(canon(d)), "answer-line"]));
/**
 * The line around a rounded value T: T − u to T + u in steps of half a unit, every tick labelled. `blank` points
 * print as answer-line blanks; `interval` is a hidden solution [lower, upper) the answers copy draws.
 */
function aroundLine(T: Dec, u: Dec, blank: Dec[], opts: { variable?: string; interval?: [Dec, Dec]; places?: number } = {}): Item {
  return lineItem({
    axis: { minimum: canon(dSub(T, u)), maximum: canon(dAdd(T, u)), step: canon(dHalf(u)), labelEvery: 1, variable: opts.variable ?? "", minorTicks: true, groupThousands: true, ...(opts.places ? { labelDecimals: opts.places } : {}) },
    widthCm: LINE_CM,
    ...(opts.interval ? { solution: { kind: "interval", id: "set", lower: canon(opts.interval[0]), upper: canon(opts.interval[1]), lowerIncluded: true, upperIncluded: false } } : {}),
    teaching: { solutionVisible: false, labels: blanksOf(blank) },
  });
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Shared family pieces                                                                                         */
/* ------------------------------------------------------------------------------------------------------------ */

type Level<V> = FamilyLevel & { draw(r: Random): V | null };
const levelsOf = <V>(ls: Level<V>[]): FamilyLevel[] => ls.map(({ level, name, adds }) => ({ level, name, adds }));
/** An answer frame "____ ≤ x < ____" with each bound hidden in its blank. */
const intervalFrame = (lo: string, hi: string, letter: string): Item =>
  ({ type: "answerLine", prefix: "", suffix: "", answer: "", inline: false, blanks: [{ before: "", answer: lo }, { before: `≤ *${letter}* <`, answer: hi }] }) as unknown as Item;
/** A check that found the two methods disagree: a value the answer can never be. */
const MISMATCH = "the second method disagrees";

/* ------------------------------------------------------------------------------------------------------------ */
/* NP14.05 Truncate                                                                                             */
/* ------------------------------------------------------------------------------------------------------------ */

/** sf false: truncate to place `to` (1 a multiple of 10, 0 a whole number, −2 two decimal places); true: `to` s.f. */
export type TruncValues = { n: Dec; to: number; sf: boolean };

/** Truncates by cutting digits (the answer's way): keep the digits down to place p, the rest become zeros or go. */
export function truncByDigits(s: string, p: number): string {
  const [w, f = ""] = s.split(".");
  if (p >= 0) {
    const keep = w.length - p;
    if (keep <= 0) return "0";
    return (w.slice(0, keep) + "0".repeat(p)).replace(/^0+(?=\d)/, "");
  }
  return `${w}.${(f + "0".repeat(-p)).slice(0, -p)}`;
}
/** The truncating line: the two points either side, ten small steps between, only the two points labelled. */
function truncSpec(d: Dec, p: number) {
  const { L, U, k, u } = roundingPoints(d, p);
  return { L, U, spec: { axis: { minimum: canon(L), maximum: canon(U), step: canon({ m: u, dp: k + 1 }), labelEvery: 10, variable: "", minorTicks: true, groupThousands: true, ...(p < 0 ? { labelDecimals: -p } : {}) }, widthCm: LINE_CM } };
}
/** Truncates by the number line tool (the check's way): the number lies on [lower point, upper point); go to the lower. */
export function truncByLine(d: Dec, p: number): string {
  const { L, U, spec } = truncSpec(d, p);
  const doc = createLine(spec).document;
  const x = position(doc, canon(d)), xl = position(doc, canon(L)), xu = position(doc, canon(U));
  if (x < xl - 1e-9 || x >= xu - 1e-9) throw new Error("The number is not between its points.");
  const places = Math.max(0, -p), k = L.dp;
  return digitsOf({ m: L.m / P10(k - places), dp: places });
}
const truncPlace = (v: TruncValues, how: "digits" | "value") => (v.sf ? (how === "digits" ? sfPlaceByDigits(digitsOf(v.n)) : sfPlaceByValue(v.n)) - v.to + 1 : v.to);
const truncWords = (v: TruncValues) => {
  if (v.sf) return sfWords(v.to);
  if (v.to > 0) return `a multiple of ${P10(v.to)}`;
  if (v.to === 0) return "a whole number";
  return dpWords(-v.to);
};
/** The marker's label: the number with an ordinary space between thousands (the tool's label rule). */
const markerText = (d: Dec) => group(digitsOf(d), " ");
/** Sets the digit just after place p (the one that decides rounding) to `digit`. */
function withNext(n: Dec, p: number, digit: number): Dec {
  const i = p - 1 + n.dp;
  if (i < 0) return n;
  const old = Math.floor(n.m / P10(i)) % 10;
  return { m: n.m + (digit - old) * P10(i), dp: n.dp };
}
/** 65% of truncations differ from rounding (the next digit is 5 to 9), as the lesson's Your turns mostly do. */
const nextDigit = (r: Random) => (r.chance(0.65) ? r.int(5, 9) : r.int(0, 4));
const truncAt = (r: Random, n: Dec, to: number, sf: boolean): TruncValues => {
  const p = sf ? sfPlaceByValue(n) - to + 1 : to;
  return { n: withNext(n, p, nextDigit(r)), to, sf };
};

const TRUNC_LEVELS: Level<TruncValues>[] = [
  { level: 1, name: "A multiple of 10 or 100", adds: "Truncate a three- or four-digit whole number to a multiple of 10 or 100: go to the lower point.",
    draw(r) { const to = r.pick([1, 1, 2]); return truncAt(r, { m: to === 2 && r.chance(0.8) ? r.int(1001, 9999) : r.int(101, 9999), dp: 0 }, to, false); } },
  { level: 2, name: "A whole number or decimal places", adds: "Truncate a decimal to a whole number, 1 or 2 decimal places: cut the digits after that place.",
    draw(r) { const to = r.pick([0, -1, -1, -2]); const dp = -to + r.int(1, 2); return truncAt(r, decIn(r, 1, 49.99, dp), to, false); } },
  { level: 3, name: "Significant figures, numbers over 1", adds: "Count significant figures from the first digit: whole numbers keep their place value with zeros (3591 to 1 s.f. is 3000).",
    draw(r) {
      const to = r.pick([1, 2, 2, 3]);
      const n = r.pick([() => ({ m: r.int(101, 9999), dp: 0 }), () => ({ m: r.int(10_001, 99_999), dp: 0 }), () => decIn(r, 10.1, 99.99, r.int(1, 2)), () => decIn(r, 1.01, 9.999, r.int(2, 3))])();
      return truncAt(r, n, to, true);
    } },
  { level: 4, name: "Significant figures, numbers under 1", adds: "Zeros before the first non-zero digit are not significant: 0.0589 to 1 s.f. is 0.05.",
    draw(r) { const to = r.pick([1, 2, 2]); return truncAt(r, r.chance(0.5) ? { m: r.int(1001, 9999), dp: 4 } : r.chance(0.6) ? { m: r.int(101, 999), dp: 4 } : { m: r.int(101, 999), dp: 3 }, to, true); } },
];

export const np1405Truncate: QuestionFamily<TruncValues> = {
  id: "np14.05-truncate", version: 1, objective: "NP14.05", title: "Truncate to 10, 100, decimal places and significant figures",
  levels: levelsOf(TRUNC_LEVELS), starterForm: true,
  draw: (r, level) => TRUNC_LEVELS[level - 1].draw(r),
  problems(v, level) {
    const out: string[] = [];
    if (v.n.m <= 0) out.push("The number is positive.");
    if (!tidy(v.n)) out.push("A decimal never ends in 0.");
    const p = truncPlace(v, "digits"), s = digitsOf(v.n), t = truncByDigits(s, p);
    if (fromText(t).m === 0) out.push("The answer is not 0.");
    if (dEq(fromText(t), v.n)) out.push("The number needs truncating (it is not already truncated).");
    if (p < 0 && t.endsWith("0")) out.push("The truncated decimal does not end in 0.");
    if (v.sf && digitsOf(norm(v.n)).replace(".", "").replace(/^0+/, "").length <= v.to) out.push("The number has more figures than it keeps.");
    if (level === 3 && v.n.m < P10(v.n.dp)) out.push("The number is over 1.");
    if (level === 4 && v.n.m >= P10(v.n.dp)) out.push("The number is under 1.");
    if (level === 1 && v.to === 2 && v.n.m < 100) out.push("A multiple of 100 needs three digits.");
    return out;
  },
  answer: (v) => group(truncByDigits(digitsOf(v.n), truncPlace(v, "digits"))),
  check: (v) => group(truncByLine(v.n, truncPlace(v, "value"))),
  key: (v) => `${canon(v.n)}:${v.sf ? `${v.to}sf` : v.to}`,
  features(v): Features {
    const p = truncPlace(v, "digits");
    return { to: v.sf ? `${v.to}sf` : v.to > 0 ? String(P10(v.to)) : v.to === 0 ? "whole" : `${-v.to}dp`, differs: roundByDigits(digitsOf(v.n), p) === truncByDigits(digitsOf(v.n), p) ? "no" : "yes", dp: v.n.dp };
  },
  card(v, template) {
    const help = helpOf(template), num = shown(v.n), words = truncWords(v), p = truncPlace(v, "digits");
    const ans = group(truncByDigits(digitsOf(v.n), p));
    const items: Item[] = [text(formOf(template) === "part" ? `${num} to ${words}` : `Truncate ${num} to ${words}.`)];
    if (starterOf(template)) return card([...items, answerLine(ans, "", "Truncated:")]);
    if (help === "none") items.push(working(14));
    else {
      const { L, U, spec } = truncSpec(v.n, p);
      // Both labelled points are pupil blanks in every help: the lower one is the answer (review 13 Dec 2026).
      items.push(lineItem({ ...spec, markers: [{ id: "n", value: canon(v.n), label: markerText(v.n) }], teaching: { labels: blanksOf([L, U]) } }), working(8));
    }
    items.push(answerLine(ans, "", "Truncated:"));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* Rounded amounts: accuracy and context                                                                        */
/* ------------------------------------------------------------------------------------------------------------ */

/** How an amount was rounded: to a unit (10, 1, 5, 50 ...), decimal places or significant figures. */
export type Acc = { kind: "unit"; u: Dec } | { kind: "dp"; d: number } | { kind: "sf"; s: number };
/** The rounding unit, with the first significant figure found by comparing with powers of ten (or by digits). */
function unitOf(T: Dec, acc: Acc, how: "value" | "digits" = "value"): Dec {
  if (acc.kind === "unit") return acc.u;
  if (acc.kind === "dp") return placeUnit(-acc.d);
  const q = how === "value" ? sfPlaceByValue(T) : sfPlaceByDigits(digitsOf(T));
  return placeUnit(q - acc.s + 1);
}
const accKey = (acc: Acc) => (acc.kind === "unit" ? canon(acc.u) : acc.kind === "dp" ? `${acc.d}dp` : `${acc.s}sf`);

/** What the amount is: "A length is 40 cm", the unit after the number, the unit's word in "the nearest kg". */
type Ctx = { id: string; subject: string; noun: string; unit: string; unitWord: string };
const CTX: Record<string, Ctx> = {
  number: { id: "number", subject: "A number is", noun: "number", unit: "", unitWord: "whole number" },
  lengthCm: { id: "lengthCm", subject: "A length is", noun: "length", unit: "cm", unitWord: "cm" },
  lengthM: { id: "lengthM", subject: "A length is", noun: "length", unit: "m", unitWord: "metre" },
  heightCm: { id: "heightCm", subject: "A height is", noun: "height", unit: "cm", unitWord: "cm" },
  heightM: { id: "heightM", subject: "A height is", noun: "height", unit: "m", unitWord: "metre" },
  massG: { id: "massG", subject: "A mass is", noun: "mass", unit: "g", unitWord: "g" },
  massKg: { id: "massKg", subject: "A mass is", noun: "mass", unit: "kg", unitWord: "kg" },
  weightKg: { id: "weightKg", subject: "A weight is", noun: "weight", unit: "kg", unitWord: "kg" },
  distanceM: { id: "distanceM", subject: "A distance is", noun: "distance", unit: "m", unitWord: "metre" },
  timeS: { id: "timeS", subject: "A time is", noun: "time", unit: "seconds", unitWord: "second" },
};
/** "the nearest 10 cm", "the nearest kg", "the nearest whole number", "1 decimal place", "2 significant figures". */
function accWords(acc: Acc, ctx: Ctx): string {
  if (acc.kind === "dp") return dpWords(acc.d);
  if (acc.kind === "sf") return sfWords(acc.s);
  if (dEq(acc.u, { m: 1, dp: 0 })) return `the nearest ${ctx.unitWord}`;
  return `the nearest ${value(acc.u)}${ctx.unit ? ` ${ctx.unit}` : ""}`;
}
const withUnit = (s: string, ctx: Ctx) => (ctx.unit ? `${s} ${ctx.unit}` : s);

/** The bounds of a rounded amount, the answer's way: half a unit down and half a unit up. */
function boundsByDigits(T: Dec, acc: Acc): [Dec, Dec] {
  const h = dHalf(unitOf(T, acc, "digits"));
  return [norm(dSub(T, h)), norm(dAdd(T, h))];
}
/**
 * The bounds the check's way: the midpoints of T and the values a unit either side, as exact fractions; for a unit
 * that is a power of ten, the lower bound must round (place value) to T and the upper bound to the next value up.
 */
function boundsByFractions(T: Dec, acc: Acc): [string, string] {
  const u = unitOf(T, acc, "value"), t = decFrac(T), uf = decFrac(u), half = frac(1, 2);
  const lo = fMul(fAdd(t, fSub(t, uf)), half), hi = fMul(fAdd(t, fAdd(t, uf)), half);
  const loT = fracText(lo), hiT = fracText(hi), p = unitPlace(u);
  if (p !== null) {
    if (canon(fromText(roundByDigits(loT, p))) !== canon(T) || canon(fromText(roundByDigits(hiT, p))) !== canon(dAdd(T, u))) return [MISMATCH, MISMATCH];
  }
  return [group(loT), group(hiT)];
}
/** Rules every rounded value keeps: written to its accuracy, positive, not a power of ten for s.f. */
function roundedProblems(T: Dec, acc: Acc): string[] {
  const out: string[] = [];
  if (T.m <= 0) out.push("The amount is positive.");
  const u = unitOf(T, acc, "digits");
  if (!dEq(unitOf(T, acc, "value"), u)) out.push("The two ways of finding the unit agree.");
  if (acc.kind === "unit" && at(T, both(T, u)) % at(u, both(T, u)) !== 0) out.push("The amount is a multiple of its rounding unit.");
  if (acc.kind === "unit" && !dLess(u, T)) out.push("The amount is more than one rounding unit.");
  if (acc.kind === "dp" && T.dp !== acc.d) out.push("The amount is written to its decimal places.");
  if (acc.kind === "sf") {
    const fig = digitsOf(norm(T)).replace(".", "").replace(/^0+/, "");
    if (/^10*$/.test(fig)) out.push("An amount rounded to significant figures is not a power of ten (its lower bound would use a smaller unit).");
    if (unitPlace(u)! < 0 && norm(T).dp !== -unitPlace(u)!) out.push("The last significant figure is not 0.");
    if (unitPlace(u)! >= 0 && at(T, 0) % u.m !== 0) out.push("The amount is written to its significant figures.");
    if (unitPlace(u)! < 0 && T.dp !== -unitPlace(u)!) out.push("The amount is written to its significant figures.");
  }
  if (digitsOf(dAdd(T, u)).split(".")[0].length > 5) out.push("Numbers have at most five digits.");
  return out;
}

/* ------------------------------------------------------------------------------------------------------------ */
/* NP14.06 Minimum and maximum of a rounded amount                                                              */
/* ------------------------------------------------------------------------------------------------------------ */

export type BoundsValues = { T: Dec; acc: Acc; ctx: string };
type Pick = [string, number, number, number[]];
/** A context, a range for T (in units of u) and the units to round to. */
function drawUnit(r: Random, picks: Pick[]): BoundsValues {
  const [ctx, lo, hi, units] = r.pick(picks);
  const u = r.pick(units);
  const k = r.int(Math.ceil(lo / u), Math.floor(hi / u));
  const ud = fromText(String(u));
  return { T: { m: ud.m * k, dp: ud.dp }, acc: { kind: "unit", u: ud }, ctx };
}
/** A value with s significant figures: first figures `fig` then the place of the last one. */
function sfValue(fig: number, lastPlace: number): Dec {
  return lastPlace >= 0 ? { m: fig * P10(lastPlace), dp: 0 } : { m: fig, dp: -lastPlace };
}
function drawSf(r: Random, s: number): Dec {
  const fig = s === 1 ? r.int(2, 9) : r.int(11, 99);
  const lastPlace = r.pick(s === 1 ? [-2, -1, 1, 2] : [-2, -2, -1, 1, 2]);
  return sfValue(fig, lastPlace);
}

const BOUNDS_LEVELS: Level<BoundsValues>[] = [
  { level: 1, name: "Nearest 10, 100 or 1000", adds: "Half the rounding unit down for the minimum and half up for the maximum (70 cm to the nearest 10 cm: 65 cm and 75 cm).",
    draw: (r) => drawUnit(r, [["lengthCm", 20, 990, [10, 10, 100]], ["massG", 200, 9900, [10, 100, 100]], ["massG", 2000, 30_000, [1000]], ["distanceM", 1000, 30_000, [100, 1000]], ["weightKg", 100, 9900, [10, 100]]]) },
  { level: 2, name: "Nearest whole unit", adds: "Rounded to the nearest kg, cm or second: half a unit is 0.5 (12 kg: 11.5 kg and 12.5 kg).",
    draw: (r) => drawUnit(r, [["massKg", 2, 60, [1]], ["lengthCm", 5, 150, [1]], ["timeS", 8, 90, [1]], ["heightM", 2, 30, [1]]]) },
  { level: 3, name: "Nearest 5 or 50", adds: "A rounding unit that is not a power of ten: half of 5 is 2.5, half of 50 is 25.",
    draw: (r) => drawUnit(r, [["heightCm", 20, 195, [5]], ["lengthCm", 20, 195, [5]], ["weightKg", 500, 9500, [50]], ["massG", 200, 3000, [50]]]) },
  { level: 4, name: "Decimal places", adds: "Rounded to 1 or 2 decimal places, named the lower and upper bound: the unit is 0.1 or 0.01 (3.7: 3.65 and 3.75).",
    draw(r) {
      const d = r.pick([1, 1, 2]);
      return { T: d === 1 ? decIn(r, 1.1, 19.9, 1) : decIn(r, 0.11, 19.99, 2), acc: { kind: "dp", d }, ctx: r.pick(["number", "number", "lengthM", "massKg"]) };
    } },
  { level: 5, name: "Significant figures", adds: "The unit is the place of the last significant figure (0.46 to 2 s.f.: unit 0.01, bounds 0.455 and 0.465).",
    draw(r) {
      const s = r.pick([1, 2, 2]), T = drawSf(r, s);
      return { T, acc: { kind: "sf", s }, ctx: T.dp === 0 ? r.pick(["number", "distanceM", "massG"]) : r.pick(["number", "number", "massKg"]) };
    } },
];

const boundNames = (acc: Acc) => (acc.kind === "unit" ? ["Minimum:", "Maximum:"] : ["Lower bound:", "Upper bound:"]);

export const np1406Bounds: QuestionFamily<BoundsValues> = {
  id: "np14.06-bounds", version: 1, objective: "NP14.06", title: "Minimum and maximum of a rounded amount",
  levels: levelsOf(BOUNDS_LEVELS), starterForm: true,
  draw: (r, level) => BOUNDS_LEVELS[level - 1].draw(r),
  problems: (v) => roundedProblems(v.T, v.acc),
  answer(v) { const [lo, hi] = boundsByDigits(v.T, v.acc), c = CTX[v.ctx]; return `${withUnit(value(lo), c)}, ${withUnit(value(hi), c)}`; },
  check(v) { const [lo, hi] = boundsByFractions(v.T, v.acc), c = CTX[v.ctx]; return `${withUnit(lo, c)}, ${withUnit(hi, c)}`; },
  key: (v) => `${digitsOf(v.T)}:${accKey(v.acc)}`,
  features: (v): Features => ({ acc: accKey(v.acc), ctx: v.ctx, zero: v.acc.kind === "dp" && v.T.m % 10 === 0 ? "yes" : "no" }),
  card(v, template) {
    const help = helpOf(template), c = CTX[v.ctx], [lo, hi] = boundsByDigits(v.T, v.acc), u = unitOf(v.T, v.acc, "digits");
    const fact = `${c.subject} ${withUnit(shown(v.T), c)}, correct to ${accWords(v.acc, c)}.`;
    const ask = v.acc.kind === "unit" ? `Write down the minimum and maximum ${c.noun}.` : "Write down the lower bound and the upper bound.";
    const items: Item[] = [text(fact)];
    if (formOf(template) === "card") items.push(text(ask));
    const [n1, n2] = boundNames(v.acc);
    const answers = [answerLine(value(lo), c.unit, n1), answerLine(value(hi), c.unit, n2)];
    if (starterOf(template)) return card([...items, ...answers]);
    if (help === "none") items.push(working(14));
    else {
      // Decimal places and significant figures (levels 4 and 5): finding the unit is the skill, so the rounded values
      // either side are blanks too and only the given value is labelled.
      const blank = help === "frame" || v.acc.kind !== "unit" ? [dSub(v.T, u), lo, hi, dAdd(v.T, u)] : [lo, hi];
      items.push(aroundLine(v.T, u, blank, { places: v.acc.kind === "dp" ? v.acc.d : 0 }), working(8));
    }
    return card([...items, ...answers]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* NP14.07 Error intervals                                                                                      */
/* ------------------------------------------------------------------------------------------------------------ */

/** how: "round" (correct to acc), "trunc" (truncated to acc), "display" (a calculator display began T). */
export type IntervalValues = { T: Dec; acc: Acc; how: "round" | "trunc" | "display"; letter: string; name: string };

/** The truncation unit of a truncated value: the place it was cut at (a display is cut at its last digit). */
function truncUnit(v: IntervalValues, how: "value" | "digits"): Dec {
  if (v.how === "display") return placeUnit(-v.T.dp);
  return unitOf(v.T, v.acc, how);
}
/** The interval the answer's way: rounded, half a unit each side; truncated, from T up to the next value. */
function intervalByDigits(v: IntervalValues): [Dec, Dec] {
  if (v.how === "round") return boundsByDigits(v.T, v.acc);
  return [norm(v.T), norm(dAdd(v.T, truncUnit(v, "digits")))];
}
/**
 * The interval the check's way. Rounded: exact fractions, rounded back. Truncated: T truncates to itself, the upper
 * end truncates to the next value (so it is left out), and a number just under it still truncates to T.
 */
function intervalByCheck(v: IntervalValues): [string, string] {
  if (v.how === "round") return boundsByFractions(v.T, v.acc);
  const u = truncUnit(v, "value"), p = unitPlace(u)!;
  const hiF = fAdd(decFrac(v.T), decFrac(u)), hi = fracText(hiF);
  const justUnder = fracText(fSub(hiF, frac(1, P10(Math.max(0, -p) + 3))));
  const t = (s: string) => canon(fromText(truncByDigits(s, p)));
  if (t(digitsOf(v.T)) !== canon(v.T) || t(hi) === canon(v.T) || t(justUnder) !== canon(v.T)) return [MISMATCH, MISMATCH];
  return [group(canon(v.T)), group(hi)];
}
const intervalText = (lo: string, hi: string, letter: string) => `${lo} ≤ ${letter} < ${hi}`;

function drawRounded(r: Random, kind: "unit" | "dpsf"): Omit<IntervalValues, "letter" | "name"> {
  if (kind === "unit") {
    const u = r.pick([10, 10, 100, 1]);
    const T = u === 1 ? r.int(2, 99) : u === 10 ? r.int(2, 99) * 10 : r.int(2, 99) * 100;
    return { T: { m: T, dp: 0 }, acc: { kind: "unit", u: { m: u, dp: 0 } }, how: "round" };
  }
  const c = r.pick(["dp1", "dp2", "sf2", "sf2"]);
  if (c === "dp1") return { T: decIn(r, 1.1, 19.9, 1), acc: { kind: "dp", d: 1 }, how: "round" };
  if (c === "dp2") return { T: decIn(r, 0.11, 9.99, 2), acc: { kind: "dp", d: 2 }, how: "round" };
  return { T: drawSf(r, 2), acc: { kind: "sf", s: 2 }, how: "round" };
}
function drawTruncated(r: Random): Omit<IntervalValues, "letter" | "name"> {
  const c = r.pick(["ten", "whole", "dp1", "dp1", "dp2", "sf2"]);
  if (c === "ten") return { T: { m: r.int(2, 99) * 10, dp: 0 }, acc: { kind: "unit", u: { m: 10, dp: 0 } }, how: "trunc" };
  if (c === "whole") return { T: { m: r.int(2, 99), dp: 0 }, acc: { kind: "unit", u: { m: 1, dp: 0 } }, how: "trunc" };
  if (c === "dp1") return { T: decIn(r, 1.1, 19.9, 1), acc: { kind: "dp", d: 1 }, how: "trunc" };
  if (c === "dp2") return { T: decIn(r, 0.11, 9.99, 2), acc: { kind: "dp", d: 2 }, how: "trunc" };
  return { T: drawSf(r, 2), acc: { kind: "sf", s: 2 }, how: "trunc" };
}
function drawDisplay(r: Random): Omit<IntervalValues, "letter" | "name"> {
  const T = r.pick([() => decIn(r, 1.1, 9.9, 1), () => decIn(r, 10.1, 99.9, 1), () => decIn(r, 1.01, 9.99, 2)])();
  return { T, acc: { kind: "dp", d: T.dp }, how: "display" };
}
const named = (r: Random, v: Omit<IntervalValues, "letter" | "name">): IntervalValues => ({ ...v, letter: v.how === "display" ? "y" : r.pick(LETTERS), name: r.pick(NAMES) });

const INTERVAL_LEVELS: Level<IntervalValues>[] = [
  { level: 1, name: "Rounded to 10, 100 or 1", adds: "Half a unit each side; the lower bound is included (≤), the upper bound is not (<).",
    draw: (r) => named(r, drawRounded(r, "unit")) },
  { level: 2, name: "Decimal places, significant figures", adds: "The unit is 0.1, 0.01 or the place of the last significant figure (0.73 to 2 s.f.: 0.725 ≤ t < 0.735).",
    draw: (r) => named(r, drawRounded(r, "dpsf")) },
  { level: 3, name: "Truncated", adds: "A truncated value is the lower bound: the interval goes up one whole unit (5.3 truncated: 5.3 ≤ x < 5.4).",
    draw: (r) => named(r, drawTruncated(r)) },
  { level: 4, name: "Calculator display", adds: "The display begins 8.3: the digits after it were cut off, so 8.3 ≤ y < 8.4.",
    draw: (r) => named(r, drawDisplay(r)) },
];

const truncAccWords = (acc: Acc) => (acc.kind === "unit" ? (dEq(acc.u, { m: 1, dp: 0 }) ? "a whole number" : `a multiple of ${value(acc.u)}`) : acc.kind === "dp" ? dpWords(acc.d) : sfWords(acc.s));

export const np1407ErrorInterval: QuestionFamily<IntervalValues> = {
  id: "np14.07-error-interval", version: 1, objective: "NP14.07", title: "Error intervals for rounded and truncated numbers",
  levels: levelsOf(INTERVAL_LEVELS), starterForm: true,
  draw: (r, level) => INTERVAL_LEVELS[level - 1].draw(r),
  problems(v) {
    const out = v.how === "display" ? [] : roundedProblems(v.T, v.acc);
    if (v.how !== "round" && !tidy(v.T)) out.push("A truncated value never ends in 0 after the point.");
    if (v.how === "display" && v.T.m % 10 === 0) out.push("The display's last digit is not 0.");
    if (v.how === "round" && v.acc.kind === "dp" && !tidy(v.T) && v.T.dp === 2) out.push("A 2 d.p. value keeps a non-zero last digit.");
    return out;
  },
  answer(v) { const [lo, hi] = intervalByDigits(v); return intervalText(value(lo), value(hi), v.letter); },
  check(v) { const [lo, hi] = intervalByCheck(v); return intervalText(lo, hi, v.letter); },
  key: (v) => `${digitsOf(v.T)}:${v.how}:${v.how === "display" ? "" : accKey(v.acc)}`,
  features: (v): Features => ({ how: v.how, acc: v.how === "display" ? `${v.T.dp}dp` : accKey(v.acc), letter: v.letter }),
  card(v, template) {
    const help = helpOf(template), L = v.letter, [lo, hi] = intervalByDigits(v);
    const items: Item[] = [];
    if (v.how === "display") {
      items.push(text(`${v.name} used a calculator to work out the value of a number *${L}*. The answer on the calculator display begins ${shown(v.T)}.`));
      if (formOf(template) === "card") items.push(text(`Complete the error interval for *${L}*.`));
    } else {
      const words = v.how === "round" ? `correct to ${accWords(v.acc, CTX.number)}` : `truncated to ${truncAccWords(v.acc)}`;
      items.push(text(`*${L}* = ${shown(v.T)}, ${words}.`));
      if (formOf(template) === "card") items.push(text(`Write down the error interval for *${L}*.`));
    }
    const answer = intervalFrame(value(lo), value(hi), L);
    if (starterOf(template)) return card([...items, answer]);
    if (help === "none") items.push(working(14));
    else {
      if (help === "full" && v.acc.kind === "sf" && v.how !== "display") {
        const p = unitPlace(unitOf(v.T, v.acc, "digits"))!;
        items.push(text(`The ${ORDINAL[v.acc.s]} significant figure is in the ${PLACE_NAMES[String(p)]}.`));
      }
      items.push(text("Draw the error interval on the number line."));
      if (v.how === "round") {
        const u = unitOf(v.T, v.acc, "digits");
        // The bounds are always blanks; the values either side too in the frame and where finding the unit is the skill.
        const sides = help === "frame" || v.acc.kind !== "unit" ? [dSub(v.T, u), dAdd(v.T, u)] : [];
        items.push(aroundLine(v.T, u, [lo, hi, ...sides], { variable: L, interval: [lo, hi] }));
      } else {
        const u = truncUnit(v, "digits");
        items.push(lineItem({
          axis: { minimum: canon(dSub(v.T, u)), maximum: canon(dAdd(dAdd(v.T, u), u)), step: canon(dHalf(u)), labelEvery: 2, variable: L, minorTicks: true, groupThousands: true },
          widthCm: LINE_CM,
          solution: { kind: "interval", id: "set", lower: canon(lo), upper: canon(hi), lowerIncluded: true, upperIncluded: false },
          // Labelled: T − u, T (given, the lower bound), T + u (the upper bound: always a blank), T + 2u.
          teaching: { solutionVisible: false, labels: blanksOf([hi, ...(help === "frame" || v.how === "display" || v.acc.kind !== "unit" ? [dSub(v.T, u), dAdd(hi, u)] : [])]) },
        }));
      }
      items.push(working(8));
    }
    return card([...items, answer]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* NP14.08 Will it definitely fit?                                                                              */
/* ------------------------------------------------------------------------------------------------------------ */

/**
 * side "space": the space or limit (shelf, bridge, lift) is rounded, so its lower bound decides; "item": the item
 * (box, van, load) is rounded, so its upper bound decides. E is the other, exact, amount.
 */
export type FitValues = { ctx: string; side: "space" | "item"; R: Dec; acc: Acc; E: Dec; name: string };
/** n is the person's name, w the vehicle's word (bridge: "van" or "lorry"). */
type FitCtx = { id: string; unit: string; ask: (n: string, w: string) => string; space: (R: string, acc: string, E: string, n: string, w: string) => string; item: (R: string, acc: string, E: string, n: string, w: string) => string };
const FIT: Record<string, FitCtx> = {
  shelf: { id: "shelf", unit: "cm", ask: () => "Will the box definitely fit on the shelf?",
    space: (R, a, E) => `A shelf is ${R} cm long, correct to ${a}. A box is ${E} cm long.`,
    item: (R, a, E) => `A box is ${R} cm long, correct to ${a}. A shelf is exactly ${E} cm long.` },
  gap: { id: "gap", unit: "cm", ask: () => "Will the cupboard definitely fit in the gap?",
    space: (R, a, E) => `A gap is ${R} cm wide, correct to ${a}. A cupboard is ${E} cm wide.`,
    item: (R, a, E) => `A cupboard is ${R} cm wide, correct to ${a}. A gap is exactly ${E} cm wide.` },
  bridge: { id: "bridge", unit: "m", ask: (_n, w) => `Will the ${w} definitely fit under the bridge?`,
    space: (R, a, E, _n, w) => `A bridge is ${R} m high, correct to ${a}. A ${w} is ${E} m high.`,
    item: (R, a, E, _n, w) => `A ${w} is ${R} m high, correct to ${a}. A bridge is exactly ${E} m high.` },
  door: { id: "door", unit: "m", ask: (n) => `Will ${n} definitely fit through the door without bending?`,
    space: (R, a, E, n) => `A door is ${R} m high, correct to ${a}. ${n} is ${E} m tall.`,
    item: (R, a, E, n) => `${n} is ${R} m tall, correct to ${a}. A door is exactly ${E} m high.` },
  wardrobe: { id: "wardrobe", unit: "m", ask: () => "Will the wardrobe definitely fit in the gap?",
    space: (R, a, E) => `A gap is ${R} m wide, correct to ${a}. A wardrobe is ${E} m wide.`,
    item: (R, a, E) => `A wardrobe is ${R} m wide, correct to ${a}. A gap is exactly ${E} m wide.` },
  lift: { id: "lift", unit: "kg", ask: () => "Is the lift definitely safe for the load?",
    space: (R, a, E) => `A lift can carry ${R} kg, correct to ${a}. A load is ${E} kg.`,
    item: (R, a, E) => `A load is ${R} kg, correct to ${a}. A lift can carry up to ${E} kg.` },
  trailer: { id: "trailer", unit: "kg", ask: () => "Is the trailer definitely safe for the car?",
    space: (R, a, E) => `A trailer can carry ${R} kg, correct to ${a}. A car weighs ${E} kg.`,
    item: (R, a, E) => `A car weighs ${R} kg, correct to ${a}. A trailer can carry up to ${E} kg.` },
};
const FIT_UNIT_CTX: Record<string, Ctx> = { cm: CTX.lengthCm, m: CTX.lengthM, kg: CTX.massKg };
/** Rounded amounts a context allows: [ctx, side, lowest R, highest R, units]. "dp" units are 1 decimal place. */
type FitPick = [string, "space" | "item" | "either", number, number, (number | "dp")[]];
const FIT_PICKS: Record<number, FitPick[]> = {
  1: [["shelf", "space", 40, 200, [10, 1]], ["gap", "space", 40, 200, [10, 1]], ["bridge", "space", 3, 5, [1]], ["lift", "space", 500, 1500, [100, 10]], ["trailer", "space", 800, 2500, [100]]],
  2: [["shelf", "item", 20, 150, [1, 10]], ["gap", "item", 40, 150, [1, 10]], ["bridge", "item", 2, 4, [1]], ["lift", "item", 200, 900, [10, 100]], ["trailer", "item", 800, 2000, [100, 10]]],
  // A door of 1.9 m (person 1.81 to 1.89 m) or a person of 1.9 m (door 1.91 to 1.99 m): the only believable pairs.
  3: [["bridge", "either", 2.5, 4.9, ["dp"]], ["bridge", "either", 2.5, 4.9, ["dp"]], ["door", "either", 1.9, 1.9, ["dp"]], ["wardrobe", "either", 1.2, 2.8, ["dp"]], ["wardrobe", "either", 1.2, 2.8, ["dp"]]],
};
/** The vehicle's height (bridge), the person's height and the door's height (door), whichever amount is which. */
const fitHeights = (v: FitValues) => (v.side === "space" ? { space: v.R, item: v.E } : { space: v.E, item: v.R });
const inRange = (d: Dec, lo: string, hi: string) => !dLess(d, fromText(lo)) && !dLess(fromText(hi), d);
/** A vehicle up to 3 m high is a van, 3.5 m to 4.9 m a lorry (review 13 Dec 2026: believable sizes). */
const fitWord = (v: FitValues) => (v.ctx === "bridge" ? (dLess(fitHeights(v).item, fromText("3.5")) ? "van" : "lorry") : "");
/** Believable sizes: vans 2 to 3 m, lorries 3.5 to 4.9 m; people 1.40 to 1.90 m, doors 1.90 to 2.10 m. */
function fitSizeProblems(v: FitValues): string[] {
  const { space, item } = fitHeights(v);
  if (v.ctx === "bridge" && !inRange(item, "2", "3") && !inRange(item, "3.5", "4.9")) return ["A van is 2 to 3 m high and a lorry 3.5 to 4.9 m."];
  if (v.ctx === "door" && !(inRange(item, "1.4", "1.9") && inRange(space, "1.9", "2.1"))) return ["A person is 1.40 to 1.90 m tall and a door 1.90 to 2.10 m high."];
  return [];
}

/** The decisive bound (the answer's way): the space's lower bound, or the item's upper bound. */
const fitBound = (v: FitValues) => boundsByDigits(v.R, v.acc)[v.side === "space" ? 0 : 1];
/** Definitely fits: the largest the item can be is at most the smallest the space can be (E never equals the bound). */
const fitsByBound = (v: FitValues) => (v.side === "space" ? dLess(v.E, fitBound(v)) : dLess(fitBound(v), v.E));
/**
 * The check's way: every value on a fine grid across the rounded amount's interval [lower, upper), in steps of a
 * hundredth of a unit; it fits only if it fits for every one. The bound is the grid's worst case (its first point,
 * or the end its last point runs up to).
 */
function fitsByGrid(v: FitValues): { fits: boolean; bound: string } {
  const u = decFrac(unitOf(v.R, v.acc, "value")), step = fMul(u, frac(1, 100)), e = decFrac(v.E);
  const lo = fSub(decFrac(v.R), fMul(u, frac(1, 2)));
  let fits = true, last = lo;
  for (let i = 0; i < 100; i++) {
    const c = fAdd(lo, fMul(step, frac(i)));
    last = c;
    if (v.side === "space" ? fCompare(e, c) > 0 : fCompare(c, e) > 0) fits = false;
  }
  return { fits, bound: fracText(v.side === "space" ? lo : fAdd(last, step)) };
}
const fitUnit = (v: FitValues) => FIT[v.ctx].unit;
const fitAccWords = (v: FitValues) => accWords(v.acc, FIT_UNIT_CTX[fitUnit(v)]);

function drawFit(r: Random, level: number): FitValues {
  const [ctx, sidePick, lo, hi, units] = r.pick(FIT_PICKS[level]);
  const side = sidePick === "either" ? r.pick(["space", "item"] as const) : sidePick;
  const unit = r.pick(units);
  let R: Dec, acc: Acc;
  if (unit === "dp") { R = decIn(r, lo, hi, 1); acc = { kind: "dp", d: 1 }; }
  else { R = { m: unit * r.int(Math.ceil(lo / unit), Math.floor(hi / unit)), dp: 0 }; acc = { kind: "unit", u: { m: unit, dp: 0 } }; }
  const u = unitOf(R, acc);
  // E is a tenth of a unit finer (whole numbers for units of 10 and 100), between R and the next value: the item is
  // a little smaller than the stated space, or the space a little bigger than the stated item. About half fit.
  const fine: Dec = u.m >= 10 && u.dp === 0 ? { m: u.m / 10, dp: 0 } : { m: u.m, dp: u.dp + 1 };
  const steps = Math.round(at(u, both(u, fine)) / at(fine, both(u, fine)));
  const yes = r.chance(0.5);
  // space: E in (R − u, R); fits when E < bound. item: E in (R, R + u); fits when E > bound.
  const k = side === "space" ? (yes ? r.int(1, steps / 2 - 1) : r.int(steps / 2 + 1, steps - 1)) : yes ? r.int(steps / 2 + 1, steps - 1) : r.int(1, steps / 2 - 1);
  const base = side === "space" ? dSub(R, u) : R;
  const E = norm(dAdd(base, dTimes(fine, k)));
  return { ctx, side, R, acc, E, name: r.pick(NAMES) };
}

const FIT_LEVELS: Level<FitValues>[] = [
  { level: 1, name: "The space is rounded", adds: "The shelf, gap, bridge or limit is rounded: it could be as small as its lower bound.", draw: (r) => drawFit(r, 1) },
  { level: 2, name: "The item is rounded", adds: "The box, vehicle or load is rounded: it could be almost as big as its upper bound.", draw: (r) => drawFit(r, 2) },
  { level: 3, name: "Decimal places", adds: "Either amount rounded to 1 decimal place: half a unit is 0.05 (a door 2.0 m high could be 1.95 m).", draw: (r) => drawFit(r, 3) },
];

export const np1408Fit: QuestionFamily<FitValues> = {
  id: "np14.08-fit", version: 1, objective: "NP14.08", title: "Will it definitely fit? One rounded amount",
  levels: levelsOf(FIT_LEVELS),
  draw: (r, level) => FIT_LEVELS[level - 1].draw(r),
  problems(v) {
    const out = [...roundedProblems(v.R, v.acc), ...fitSizeProblems(v)];
    const b = fitBound(v);
    if (dEq(v.E, b)) out.push("The exact amount is never the bound itself.");
    if (v.E.m <= 0) out.push("The exact amount is positive.");
    if (v.side === "space" && !(dLess(dSub(v.R, unitOf(v.R, v.acc)), v.E) && dLess(v.E, v.R))) out.push("The item is a little smaller than the stated space.");
    if (v.side === "item" && !(dLess(v.R, v.E) && dLess(v.E, dAdd(v.R, unitOf(v.R, v.acc))))) out.push("The space is a little bigger than the stated item.");
    return out;
  },
  answer: (v) => `${value(fitBound(v))} ${fitUnit(v)}, ${fitsByBound(v) ? "yes" : "no"}`,
  check(v) { const g = fitsByGrid(v); return `${group(g.bound)} ${fitUnit(v)}, ${g.fits ? "yes" : "no"}`; },
  key: (v) => `${v.ctx}:${v.side}:${digitsOf(v.R)}:${accKey(v.acc)}:${canon(v.E)}`,
  features: (v): Features => ({ ctx: v.ctx, side: v.side, acc: accKey(v.acc), fits: fitsByBound(v) ? "yes" : "no" }),
  card(v, template) {
    const help = helpOf(template), f = FIT[v.ctx], u = unitOf(v.R, v.acc), [lo, hi] = boundsByDigits(v.R, v.acc);
    const w = fitWord(v), facts = (v.side === "space" ? f.space : f.item)(shown(v.R), fitAccWords(v), value(v.E), v.name, w);
    const items: Item[] = [text(`${facts} ${f.ask(v.name, w)}`)];
    if (help === "none") items.push(working(18));
    else items.push(aroundLine(v.R, u, help === "frame" ? [dSub(v.R, u), lo, hi, dAdd(v.R, u)] : [lo, hi], { places: v.acc.kind === "dp" ? 1 : 0 }), working(8));
    items.push(answerLine(value(fitBound(v)), f.unit, "Bound used:"), answerLine(fitsByBound(v) ? "yes" : "no", "", "Definitely?"));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* NP14.08 Least and greatest totals                                                                            */
/* ------------------------------------------------------------------------------------------------------------ */

/** n copies of one rounded amount A, or two rounded amounts A and B (n = 2), all to the same accuracy. */
export type TotalValues = { ctx: string; A: Dec; B: Dec | null; n: number; acc: Acc };
type TotalCtx = { id: string; unit: string; noun: string; copies?: (A: string, acc: string, n: number) => string; two?: (A: string, B: string, acc: string) => string };
const TOTAL: Record<string, TotalCtx> = {
  bags: { id: "bags", unit: "kg", noun: "weight", copies: (A, a, n) => `A bag weighs ${A} kg, correct to ${a}. There are ${n} bags.` },
  tiles: { id: "tiles", unit: "cm", noun: "length", copies: (A, a, n) => `A tile is ${A} cm wide, correct to ${a}. There are ${n} tiles in a row.` },
  crates: { id: "crates", unit: "kg", noun: "weight", copies: (A, a, n) => `A crate weighs ${A} kg, correct to ${a}. There are ${n} crates on a lorry.` },
  planks: { id: "planks", unit: "m", noun: "length", copies: (A, a, n) => `A plank is ${A} m long, correct to ${a}. There are ${n} planks in a row.` },
  parcels: { id: "parcels", unit: "kg", noun: "weight", copies: (A, a, n) => `A parcel weighs ${A} kg, correct to ${a}. There are ${n} parcels.` },
  books: { id: "books", unit: "cm", noun: "height", copies: (A, a, n) => `A book is ${A} cm thick, correct to ${a}. There are ${n} books in a pile.` },
  pipes: { id: "pipes", unit: "cm", noun: "length", two: (A, B, a) => `Two pipes are ${A} cm and ${B} cm long, each correct to ${a}. They are joined end to end.` },
  jars: { id: "jars", unit: "g", noun: "weight", two: (A, B, a) => `A tin weighs ${A} g and a jar weighs ${B} g, each correct to ${a}.` },
  cases: { id: "cases", unit: "kg", noun: "weight", two: (A, B, a) => `A case weighs ${A} kg and a bag weighs ${B} kg, each correct to ${a}.` },
  ropes: { id: "ropes", unit: "m", noun: "length", two: (A, B, a) => `Two ropes are ${A} m and ${B} m long, each correct to ${a}. They are laid end to end.` },
};
const TOTAL_UNIT_CTX: Record<string, Ctx> = { cm: CTX.lengthCm, m: CTX.lengthM, kg: CTX.massKg, g: CTX.massG };

/** The answer's way: n × each bound, or the two lower bounds and the two upper bounds added. */
function totalsByBounds(v: TotalValues): [Dec, Dec] {
  const [a0, a1] = boundsByDigits(v.A, v.acc);
  if (!v.B) return [norm(dTimes(a0, v.n)), norm(dTimes(a1, v.n))];
  const [b0, b1] = boundsByDigits(v.B, v.acc);
  return [norm(dAdd(a0, b0)), norm(dAdd(a1, b1))];
}
/** The check's way: the rounded total, then half a unit off or on for every amount in it, as exact fractions. */
function totalsByFractions(v: TotalValues): [string, string] {
  const u = decFrac(unitOf(v.A, v.acc, "value")), total = v.B ? fAdd(decFrac(v.A), decFrac(v.B)) : fMul(decFrac(v.A), frac(v.n));
  const spread = fMul(fMul(u, frac(1, 2)), frac(v.n));
  return [group(fracText(fSub(total, spread))), group(fracText(fAdd(total, spread)))];
}
const totalUnit = (v: TotalValues) => TOTAL[v.ctx].unit;

function drawCopies(r: Random, ctxs: [string, number, number, number | "dp"][]): TotalValues {
  const [ctx, lo, hi, unit] = r.pick(ctxs);
  const n = r.int(3, 10);
  if (unit === "dp") return { ctx, A: decIn(r, lo, hi, 1), B: null, n, acc: { kind: "dp", d: 1 } };
  return { ctx, A: { m: unit * r.int(Math.ceil(lo / unit), Math.floor(hi / unit)), dp: 0 }, B: null, n, acc: { kind: "unit", u: { m: unit, dp: 0 } } };
}
function drawTwo(r: Random): TotalValues {
  const [ctx, lo, hi, unit] = r.pick([["pipes", 15, 95, 1], ["pipes", 20, 150, 10], ["jars", 100, 900, 10], ["cases", 3, 25, 1], ["ropes", 1.5, 9.5, "dp"]] as [string, number, number, number | "dp"][]);
  const one = (): Dec => (unit === "dp" ? decIn(r, lo, hi, 1) : { m: unit * r.int(Math.ceil(lo / unit), Math.floor(hi / unit)), dp: 0 });
  return { ctx, A: one(), B: one(), n: 2, acc: unit === "dp" ? { kind: "dp", d: 1 } : { kind: "unit", u: { m: unit, dp: 0 } } };
}

const TOTAL_LEVELS: Level<TotalValues>[] = [
  { level: 1, name: "Copies of one whole amount", adds: "Every copy could be half a unit lighter or heavier: n × the lower bound and n × the upper bound.",
    draw: (r) => drawCopies(r, [["bags", 5, 25, 1], ["tiles", 15, 40, 1], ["crates", 20, 90, 10]]) },
  { level: 2, name: "Copies of a decimal amount", adds: "The amount is rounded to 1 decimal place: n × the bounds such as 2.45 and 2.55.",
    draw: (r) => drawCopies(r, [["planks", 1.5, 3.5, "dp"], ["parcels", 0.8, 4.5, "dp"], ["books", 1.5, 4.5, "dp"]]) },
  { level: 3, name: "Two different amounts", adds: "Add the two lower bounds for the least total and the two upper bounds for the greatest.",
    draw: (r) => drawTwo(r) },
];

export const np1408Totals: QuestionFamily<TotalValues> = {
  id: "np14.08-totals", version: 1, objective: "NP14.08", title: "Least and greatest totals of rounded amounts",
  levels: levelsOf(TOTAL_LEVELS),
  draw: (r, level) => TOTAL_LEVELS[level - 1].draw(r),
  problems(v) {
    const out = [...roundedProblems(v.A, v.acc), ...(v.B ? roundedProblems(v.B, v.acc) : [])];
    if (v.B && dEq(v.A, v.B)) out.push("The two amounts are different.");
    if (v.acc.kind === "dp" && (!tidy(v.A) || (v.B && !tidy(v.B)))) out.push("A 1 d.p. amount never ends in 0.");
    return out;
  },
  answer(v) { const [lo, hi] = totalsByBounds(v), u = totalUnit(v); return `${value(lo)} ${u}, ${value(hi)} ${u}`; },
  check(v) { const [lo, hi] = totalsByFractions(v), u = totalUnit(v); return `${lo} ${u}, ${hi} ${u}`; },
  key: (v) => `${v.ctx}:${digitsOf(v.A)}:${v.B ? digitsOf(v.B) : v.n}:${accKey(v.acc)}`,
  features: (v): Features => ({ ctx: v.ctx, kind: v.B ? "two" : "copies", acc: accKey(v.acc), n: v.n }),
  card(v, template) {
    const help = helpOf(template), t = TOTAL[v.ctx], c = TOTAL_UNIT_CTX[t.unit], a = accWords(v.acc, c), [lo, hi] = totalsByBounds(v);
    const facts = v.B ? t.two!(shown(v.A), shown(v.B), a) : t.copies!(shown(v.A), a, v.n);
    const items: Item[] = [text(facts), text(`Work out the least and the greatest total ${t.noun}.`)];
    if (help === "none") items.push(working(22));
    else if (!v.B) {
      const u = unitOf(v.A, v.acc), [a0, a1] = boundsByDigits(v.A, v.acc);
      items.push(aroundLine(v.A, u, help === "frame" ? [dSub(v.A, u), a0, a1, dAdd(v.A, u)] : [a0, a1], { places: v.acc.kind === "dp" ? 1 : 0 }), working(12));
    } else {
      // No bounds printed: finding them is the work at this level (review 13 Dec 2026).
      items.push(text("Find the bounds of each amount first."), working(16));
    }
    items.push(answerLine(value(lo), t.unit, "Least total:"), answerLine(value(hi), t.unit, "Greatest total:"));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

export const NP14_BOUNDS: QuestionFamily<never>[] = [
  np1405Truncate, np1406Bounds, np1407ErrorInterval, np1408Fit, np1408Totals,
] as unknown as QuestionFamily<never>[];
