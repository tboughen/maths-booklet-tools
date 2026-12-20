/**
 * NP4.05, NP4.06, NP4.08 and NP4.09 (Year 7, engine-first NP4, 19 Dec 2026). Card form and number text:
 * ./np4-helpers.ts.
 *
 * np4.05-tenths-hundredths  Fractions and decimals in tenths and hundredths, both ways (June 2018 3F Q1 "Write {9/10}
 *                           as a decimal", Mock Set 4 1F Q2 {3/100}, June 2024 2F Q3 {31/100}, Nov 2020 2F Q1 "Write
 *                           0.37 as a fraction"): tenths, hundredths, zeros as place holders, numbers over 1.
 * np4.06-fifths-quarters    Halves, quarters and fifths as decimals and back (Nov 2022 3F Q3, June 2025 1F Q2):
 *                           under 1, mixed numbers, improper fractions.
 * np4.08-terminating        Will a fraction be a terminating or a recurring decimal? Give a reason: the
 *                           denominator's prime factors, only 2s and 5s for terminating; small denominators, large
 *                           ones, and fractions to simplify first.
 * np4.09-decimal-fraction   Uncommon terminating decimals as fractions in their simplest form (0.42 = {21/50}):
 *                           cancel by 2, by 4 or 5, thousandths, over 1.
 *
 * A decimal a pupil turns into a fraction (NP4.05) has a top with no common factor with its bottom, so the fraction
 * over 10 or 100 is the only answer; NP4.06 and NP4.09 ask for the simplest form. NP4.10 (recurring dot notation)
 * has no family: the booklet card renderer has no recurring-dot markup yet (worked-core's dot{} is for worked
 * solutions only).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { choice } from "./sp1-helpers";
import {
  ask, byHelp, card, checkA4Template, dec, decimalDigits, formOf, ft, gcd, helpOf, line, mixedText, primeFactors, shortDivision, text, type Item,
} from "./np4-helpers";

type Cell = { text: string; state: "supplied" | "hidden" };
const cell = (t: string, hide: boolean): Cell => ({ text: t, state: hide ? "hidden" : "supplied" });
/** A place-value table (NP3's columns 1 . 0.1 0.01): one row, the digits supplied or hidden. */
function placeTable(s: string, dp: number, hide: boolean): Item {
  const [w, f = ""] = s.split(".");
  const digits = f.padEnd(dp, "0").split("").map((c) => cell(c, hide));
  return { type: "table", columns: ["1", ".", "0.1", "0.01"].slice(0, 2 + dp), rows: [[cell(w, hide), cell(".", false), ...digits]] } as unknown as Item;
}
/** A fraction from a decimal's digits (the second way): 2.07 -> 207 over 100, written as asked. */
function fromDigits(s: string, as: "fraction" | "mixed" | "improper", simplestForm: boolean): string {
  let [t, b] = decimalDigits(s);
  if (simplestForm) {
    // Cancel by 2 and by 5, one at a time (the only primes in a power of ten).
    for (const p of [2, 5]) while (t % p === 0 && b % p === 0) { t /= p; b /= p; }
  }
  if (as === "mixed") {
    const w = Math.floor(t / b);
    return w ? `${w}{${t - w * b}/${b}}` : ft(t, b);
  }
  return ft(t, b);
}

/* ------------------------------------------------------------------------------------------------------------ */
/* np4.05-tenths-hundredths                                                                                     */

/** u units of 10^−dp (u = 37, dp = 2 is 0.37); `to`: what the pupil writes. */
export type TenthsV = { level: number; u: number; dp: 1 | 2; to: "decimal" | "fraction" };
const tenthsFraction = (v: TenthsV): string => {
  const b = 10 ** v.dp, w = Math.floor(v.u / b);
  return w ? `${w}{${v.u - w * b}/${b}}` : ft(v.u, b);
};

export const tenthsHundredths: QuestionFamily<TenthsV> = {
  id: "np4.05-tenths-hundredths",
  version: 1,
  objective: "NP4.05",
  title: "Fractions and decimals: tenths and hundredths",
  levels: [
    { level: 1, name: "Tenths", adds: "{7/10} = 0.7 and 0.3 = {3/10}, some with whole ones: 2{7/10} = 2.7." },
    { level: 2, name: "Hundredths", adds: "{31/100} = 0.31 and 0.37 = {37/100}: two decimal places." },
    { level: 3, name: "Zeros as place holders", adds: "{3/100} = 0.03, {30/100} = 0.3 and 0.07 = {7/100}." },
    { level: 4, name: "Over 1", adds: "{137/100} = 1.37 and 2.09 = 2{9/100}: whole ones as well." },
  ],
  draw(r, level) {
    const to = r.chance(0.5) ? "decimal" : "fraction";
    if (level === 1) return { level, u: (r.chance(0.6) ? 0 : r.int(1, 5)) * 10 + r.int(1, 9), dp: 1, to };
    if (level === 2) return { level, u: r.int(11, 99), dp: 2, to };
    if (level === 3) return { level, u: to === "decimal" && r.chance(0.4) ? r.int(1, 9) * 10 : r.int(1, 9), dp: 2, to };
    return { level, u: r.int(1, 9) * 100 + r.int(1, 99), dp: 2, to };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const b = 10 ** v.dp, part = v.u % b;
    if (part === 0) out.push("Not a whole number.");
    if (level === 2 && v.u % 10 === 0) out.push("Two decimal places at level 2.");
    if (level === 3 && !(v.u < 10 || (v.u % 10 === 0 && v.u < 100))) out.push("A zero place holder at level 3.");
    if (level === 3 && v.u % 10 === 0 && v.to === "fraction") out.push("0.3 is tenths: a fraction over 100 only from a decimal like 0.07.");
    if (level === 4 && v.u < b) out.push("Over 1 at level 4.");
    if (level !== 4 && level !== 1 && v.u >= b) out.push("Under 1.");
    // A decimal turned into a fraction has only one answer over 10 or 100: its top shares no factor with 10.
    if (v.to === "fraction" && gcd(part, b) !== 1) out.push("The fraction from a decimal needs no cancelling (cancelling is NP4.09).");
    return out;
  },
  answer: (v) => (v.to === "decimal" ? dec(v.u, v.dp) : tenthsFraction(v)),
  check(v) {
    const b = 10 ** v.dp;
    if (v.to === "decimal") return shortDivision(v.u, b) ?? "recurring";
    return fromDigits(dec(v.u, v.dp), "mixed", false);
  },
  key: (v) => `${v.level}|${v.u}|${v.dp}|${v.to}`,
  features: (v): Features => ({ to: v.to, whole: v.u >= 10 ** v.dp ? "yes" : "no" }),
  card(v, template) {
    const help = helpOf(template);
    const b = 10 ** v.dp, over = v.u >= b;
    const shown = v.to === "decimal" ? (v.level === 1 ? tenthsFraction(v) : ft(v.u, b)) : dec(v.u, v.dp);
    const words = v.to === "decimal" ? `Write ${shown} as a decimal.` : over ? `Write ${shown} as a mixed number.` : `Write ${shown} as a fraction.`;
    // Over 100 the table always has both the 0.1 and 0.01 columns, so its headings never tell a pupil that {50/100} is
    // 0.5 and not 0.05 (sign-off review 19 Dec 2026); the hundredths cell then holds a 0.
    const places = v.dp;
    const full = v.to === "decimal" ? [text("Fill in the place value table."), placeTable(dec(v.u, v.dp), places, true)] : [placeTable(dec(v.u, v.dp), places, false), line(String(v.u % b), "", v.dp === 1 ? "tenths" : "hundredths")];
    return card([
      ...(formOf(template) === "part" ? [text(shown)] : [text(words)]),
      ...byHelp(help, full, [text("One decimal place is tenths; two decimal places are hundredths.")]),
      line(this.answer(v)),
    ]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np4.06-fifths-quarters                                                                                       */

/** w n/d with d 2, 4 or 5; `to`: what the pupil writes; level 3's fraction is improper. */
export type FifthsV = { level: number; w: number; n: number; d: 2 | 4 | 5; to: "decimal" | "fraction" };
const fifthsTop = (v: FifthsV) => v.w * v.d + v.n;
/** The decimal by the tenths or hundredths it equals: {3/5} = {6/10}, {3/4} = {75/100}. */
const asTenths = (v: FifthsV): [number, number] => (v.d === 4 ? [(fifthsTop(v) * 100) / 4, 100] : [(fifthsTop(v) * 10) / v.d, 10]);
const fifthsDecimal = (v: FifthsV) => { const [t, b] = asTenths(v); return dec(t, b === 100 ? 2 : 1); };
const fifthsFraction = (v: FifthsV) => (v.level === 3 ? ft(fifthsTop(v), v.d) : mixedText(fifthsTop(v), v.d));

export const fifthsQuarters: QuestionFamily<FifthsV> = {
  id: "np4.06-fifths-quarters",
  version: 1,
  objective: "NP4.06",
  title: "Fractions and decimals: fifths and quarters",
  levels: [
    { level: 1, name: "Under 1", adds: "{3/4} = 0.75, {2/5} = 0.4 and 0.6 = {3/5}: halves, quarters and fifths both ways (a small set: 14 questions)." },
    { level: 2, name: "Mixed numbers", adds: "2{3/4} = 2.75 and 3.4 = 3{2/5}: the whole number stays." },
    { level: 3, name: "Improper fractions", adds: "{7/4} = 1.75 and 2.6 = {13/5}: change to a mixed number or tenths first." },
  ],
  draw(r, level) {
    const d = r.pick([2, 4, 4, 5, 5] as const);
    return { level, w: level === 1 ? 0 : r.int(1, level === 3 ? 4 : 9), n: r.int(1, d - 1), d, to: r.chance(0.5) ? "decimal" : "fraction" };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.n < 1 || v.n >= v.d || gcd(v.n, v.d) !== 1) out.push("The fraction part is proper and in its simplest form.");
    if (level === 1 && v.w !== 0) out.push("Under 1 at level 1.");
    if (level > 1 && v.w < 1) out.push("Over 1.");
    return out;
  },
  answer: (v) => (v.to === "decimal" ? fifthsDecimal(v) : fifthsFraction(v)),
  check: (v) => (v.to === "decimal" ? shortDivision(fifthsTop(v), v.d) ?? "recurring" : fromDigits(fifthsDecimal(v), v.level === 3 ? "improper" : "mixed", true)),
  key: (v) => `${v.level}|${v.w} ${v.n}/${v.d}|${v.to}`,
  features: (v): Features => ({ to: v.to, bottom: v.d }),
  card(v, template) {
    const help = helpOf(template);
    const fraction = fifthsFraction(v), decimal = fifthsDecimal(v);
    const [t, b] = asTenths(v);
    const fracWord = v.level === 3 ? "an improper fraction" : v.level === 2 ? "a mixed number" : "a fraction";
    const words = v.to === "decimal" ? `Write ${fraction} as a decimal.` : `Write ${decimal} as ${fracWord} in its simplest form.`;
    const tenths = b === 100 ? "hundredths" : "tenths";
    // A mixed number keeps its whole number: only its fraction becomes tenths or hundredths.
    const [pt, pb] = v.level === 2 ? asTenths({ ...v, w: 0 }) : [t, b];
    const full = v.to === "decimal"
      ? [line(ft(pt, pb), `${ft(v.level === 2 ? v.n : fifthsTop(v), v.d)} =`), text(`Then write the ${tenths} as a decimal.`)]
      : [line(ft(t, b), `${decimal} =`), text("Then cancel to its simplest form.")];
    return card([
      ...(formOf(template) === "part" ? [text(v.to === "decimal" ? fraction : decimal)] : [text(words)]),
      ...byHelp(help, full, [text(v.to === "decimal" ? "Write it as tenths or hundredths first." : "Write it as tenths or hundredths first, then cancel.")]),
      line(this.answer(v)),
    ]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np4.08-terminating                                                                                           */

/** n/d; level 3's fraction is not in its simplest form. */
export type TerminatingV = { level: number; n: number; d: number };
const onlyTwosAndFives = (d: number) => primeFactors(d).every((p) => p === 2 || p === 5);
const simplestBottom = (v: TerminatingV) => v.d / gcd(v.n, v.d);
/** Second way: short division, remembering each remainder: it stops (a remainder of 0) or a remainder comes back. */
function divides(n: number, d: number): "terminating" | "recurring" {
  const seen = new Set<number>();
  let r = n % d;
  while (r !== 0) {
    if (seen.has(r)) return "recurring";
    seen.add(r);
    r = (r * 10) % d;
  }
  return "terminating";
}
const TERMINATING_SMALL = [2, 4, 5, 8, 10];
const RECURRING_SMALL = [3, 6, 7, 9, 11, 12];
/** Every proper fraction in its simplest form over the bottoms: level 1 picks one evenly, so {1/2} is not 1 in 10. */
const simplestPairs = (bottoms: readonly number[]) =>
  bottoms.flatMap((d) => Array.from({ length: d - 1 }, (_, i) => i + 1).filter((n) => gcd(n, d) === 1).map((n) => [n, d] as const));
const TERMINATING_PAIRS = simplestPairs(TERMINATING_SMALL);
const RECURRING_PAIRS = simplestPairs(RECURRING_SMALL);
const TERMINATING_LARGE = [16, 20, 25, 32, 40, 50, 64, 80, 125, 160, 200];
const RECURRING_LARGE = [14, 15, 18, 21, 24, 30, 35, 36, 45, 48, 60, 70, 75, 90, 120, 150];

export const terminating: QuestionFamily<TerminatingV> = {
  id: "np4.08-terminating",
  version: 1,
  objective: "NP4.08",
  title: "Terminating or recurring?",
  levels: [
    { level: 1, name: "Small denominators", adds: "Bottoms up to 12: 2, 4, 5, 8 and 10 terminate; 3, 6, 7, 9, 11 and 12 recur." },
    { level: 2, name: "Larger denominators", adds: "Bottoms such as 40, 125, 24 or 75: write the prime factors of the bottom." },
    { level: 3, name: "Simplify first", adds: "{3/12} = {1/4} terminates although 12 has a 3: cancel to the simplest form before looking at the bottom." },
  ],
  draw(r, level) {
    const term = r.chance(0.5);
    if (level === 1) { const [n, d] = r.pick(term ? TERMINATING_PAIRS : RECURRING_PAIRS); return { level, n, d }; }
    if (level === 2) { const d = r.pick(term ? TERMINATING_LARGE : RECURRING_LARGE); return { level, n: r.int(1, Math.min(d - 1, 99)), d }; }
    // A simplest bottom of only 2s and 5s (or not) times a factor that cancels; half of the terminating ones hide a 3 or 7.
    const base = r.pick(term ? [2, 4, 5, 8, 10, 20, 25] : [3, 6, 7, 9, 12, 15]);
    const k = term ? r.pick([3, 3, 7, 9, 2]) : r.pick([2, 3, 4, 5]);
    const top = r.int(1, base - 1);
    return { level, n: top * k, d: base * k };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.n < 1 || v.n >= v.d) out.push("A proper fraction.");
    if (level < 3 && gcd(v.n, v.d) !== 1) out.push("In its simplest form at levels 1 and 2.");
    if (level === 3 && gcd(v.n, v.d) === 1) out.push("Not in its simplest form at level 3.");
    if (level === 3 && v.d > 100) out.push("The bottom is at most 100.");
    return out;
  },
  answer: (v) => (onlyTwosAndFives(simplestBottom(v)) ? "terminating" : "recurring"),
  check: (v) => divides(v.n, v.d),
  key: (v) => `${v.level}|${v.n}/${v.d}`,
  features: (v): Features => ({ kind: onlyTwosAndFives(simplestBottom(v)) ? "terminating" : "recurring" }),
  card(v, template) {
    const help = helpOf(template);
    const f = ft(v.n, v.d), sb = simplestBottom(v);
    const factors = primeFactors(sb).join(" × ");
    const isT = onlyTwosAndFives(sb);
    const other = primeFactors(sb).find((p) => p !== 2 && p !== 5);
    // The reason earns the mark: two ruled answer lines for it below the working space, as gm8's reasons and Edexcel
    // give (sign-off review 19 Dec 2026). The answers copy writes the bottom's prime factors (after the simplest form
    // at level 3) on the first and what they show on the second.
    const reasonLines = [
      `${v.level === 3 ? `${f} = ${ft(v.n / gcd(v.n, v.d), sb)},  ` : ""}${sb} = ${factors}`,
      isT ? "Only 2s and 5s, so it terminates." : `It has a prime factor ${other}, so it recurs.`,
    ].map((a) => ({ type: "answerLine", prefix: "", suffix: "", answer: a, inline: false }) as Item);
    return card([
      ...ask(template, `Will ${f} be a terminating decimal or a recurring decimal?`),
      ...(formOf(template) === "part" ? [text(f)] : []),
      choice(["terminating", "recurring"], isT ? 0 : 1),
      text("Give a reason for your answer."),
      ...byHelp(help, [text(v.level === 3 ? "Write the fraction in its simplest form, then write the bottom as a product of primes." : "Write the bottom as a product of prime factors.")], [text("Terminating: the bottom has only 2s and 5s as prime factors.")]),
      { type: "space", kind: "working", heightMm: v.level === 3 ? 22 : 14 } as unknown as Item,
      ...reasonLines,
    ]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np4.09-decimal-fraction                                                                                      */

/** u units of 10^−dp. */
export type DecFracV = { level: number; u: number; dp: 2 | 3 };
const decFracTop = (v: DecFracV) => v.u;
const decFracBottom = (v: DecFracV) => 10 ** v.dp;

export const decimalFraction: QuestionFamily<DecFracV> = {
  id: "np4.09-decimal-fraction",
  version: 1,
  objective: "NP4.09",
  title: "Write a decimal as a fraction",
  levels: [
    { level: 1, name: "Cancel by 2", adds: "0.42 = {42/100} = {21/50}: hundredths that halve once." },
    { level: 2, name: "Cancel by 4 or 5", adds: "0.35 = {7/20}, 0.64 = {16/25}: a bigger common factor." },
    { level: 3, name: "Thousandths", adds: "0.125 = {1/8}, 0.045 = {9/200}: three decimal places over 1000, cancelling by 4 or more." },
    { level: 4, name: "Over 1", adds: "2.35 = 2{7/20}: the whole number stays, cancel the decimal part." },
  ],
  draw(r, level) {
    if (level === 3) return { level, u: r.int(1, 999), dp: 3 };
    const part = r.int(1, 99);
    return { level, u: (level === 4 ? r.int(1, 5) * 100 : 0) + part, dp: 2 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const b = decFracBottom(v), part = v.u % b, g = gcd(part, b);
    if (part === 0) out.push("Not a whole number.");
    if (v.dp === 3 && v.u % 10 === 0) out.push("Three decimal places at level 3.");
    if (v.dp === 2 && v.u % 10 === 0) out.push("Two decimal places.");
    if (level === 1 && g !== 2) out.push("Level 1 cancels by 2 only.");
    if ((level === 2 || level === 4) && ![4, 5].includes(g)) out.push("Cancel by 4 or 5.");
    if (level === 3 && g < 4) out.push("The thousandths cancel by 4 or more (0.426 = {213/500} only halves).");
    // Halves, quarters, fifths and tenths are NP4.05 and NP4.06.
    if ([1, 2, 4, 5, 10].includes(b / g)) out.push("Not a half, quarter, fifth or tenth (NP4.06).");
    if (level < 4 && v.u >= b) out.push("Under 1.");
    return out;
  },
  answer: (v) => mixedText(decFracTop(v), decFracBottom(v)),
  check: (v) => fromDigits(dec(v.u, v.dp), "mixed", true),
  key: (v) => `${v.level}|${v.u}|${v.dp}`,
  features: (v): Features => ({ cancel: gcd(v.u % decFracBottom(v), decFracBottom(v)) }),
  card(v, template) {
    const help = helpOf(template);
    const d = dec(v.u, v.dp), b = decFracBottom(v), part = v.u % b, w = Math.floor(v.u / b);
    const over = v.level === 4;
    const g = gcd(part, b);
    return card([
      ...(formOf(template) === "part" ? [text(d)] : [text(`Write ${d} as ${over ? "a mixed number" : "a fraction"} in its simplest form.`)]),
      ...byHelp(help, [line(`${w ? w : ""}${ft(part, b)}`, `${d} =`), line(String(g), "Divide the top and the bottom by")], [text(`Write it over ${b}, then cancel.`)]),
      line(this.answer(v)),
    ]);
  },
  checkTemplate: checkA4Template,
};

export const NP4_DECIMALS = [tenthsHundredths, fifthsQuarters, terminating, decimalFraction] as unknown as QuestionFamily<never>[];
