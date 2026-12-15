/**
 * Question families for NP17.12 and NP17.13 (Year 10 Higher): multi-step problems with fractions, percentages and
 * ratio, and density problems with mixtures and alloys, as the NP17.12 and NP17.13 booklets ask them
 * (a3-worksheets/NP17/NP17.12-booklet/source.py, NP17.13-booklet/source.py).
 *
 * School method (Hanley scheme, METHODS.md, Tim 16 Nov 2026): a ratio table of parts headed with the thing counted
 * (Parts | Phones, Parts | £), scaled through 1 part; no reverse percentages (Tim 16 Nov). Density: find the total mass
 * and the total volume first, then a ratio table cm³ | g scaled to 1 cm³ (units upright).
 *
 * - np17.12-rest-in-ratio: a fraction or percentage of a whole, the rest in a ratio: a part, or the whole from a part.
 * - np17.12-share-spend: money shared in a ratio, then a fraction or percentage spent: what is left, how much more,
 *   and the total shared from what is left.
 * - np17.13-mixture-density: the density of a mixture or alloy from two volumes, volumes in a ratio or two masses,
 *   and the density of one part from the mixture's.
 * - np17.13-mixture-mass: the mass or volume of an alloy from its parts (volumes, a volume ratio, masses, a mass
 *   ratio).
 *
 * Template option `help` ("full", "headings", "none") as the other NP17 families: only the ratio table changes.
 * Answers are exact (engine/fraction.ts); every check works the answer again another way (each group as a fraction
 * of the whole, a search over whole totals, the lever rule for a mixture).
 */
import type { QuestionFamily } from "../engine/family";
import { add, compare, div, frac, mul, sub, type Fraction } from "../engine/fraction";
import { answerLine, card, num, text, working } from "./gm8-helpers";
import { cell, dec, h, isShort, money, NB, table, withHelp } from "./np17-review-helpers";

const F = (n: number, d = 1) => frac(n, d);
const ONE = F(1);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const ratioText = (a: number, b: number) => `${a}${NB}:${NB}${b}`;
const t = (s: string) => text(s.replace(/(\d) (cm³|g\/cm³|g|kg)(?![\w/²³])/g, `$1${NB}$2`));
/** A fraction or percentage of something, as the card prints it and as a fraction. */
type Portion = { pct: boolean; n: number; d: number };
const portion = (p: Portion) => (p.pct ? F(p.n, 100) : F(p.n, p.d));
const portionText = (p: Portion) => (p.pct ? `${p.n}%` : `{${p.n}/${p.d}}`);
const FRACTIONS: [number, number][] = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 6], [5, 6], [1, 8], [3, 8], [5, 8], [7, 8], [1, 10], [3, 10], [7, 10]];
const PERCENTS = [10, 15, 20, 25, 30, 35, 40, 45, 60, 65, 70, 75, 80];
const drawPortion = (r: { pick<T>(l: readonly T[]): T }, pct: boolean): Portion => {
  if (pct) return { pct: true, n: r.pick(PERCENTS), d: 100 };
  const [n, d] = r.pick(FRACTIONS);
  return { pct: false, n, d };
};
const RATIOS: [number, number][] = [];
for (let a = 1; a <= 9; a++) for (let b = 1; b <= 9; b++) if (a !== b && gcd(a, b) === 1) RATIOS.push([a, b]);
/** "A" or "An" by how the number is said: an 8, an 11, an 18, an 80 to 89, an 800 to 899, an 8000, an 11 000 ... */
export const aAn = (n: number) => {
  const d = String(n);
  return /^8/.test(d) || (d.length % 3 === 2 && /^1[18]/.test(d)) ? "An" : "A";
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.12-rest-in-ratio                                                                                        */
/* ------------------------------------------------------------------------------------------------------------ */

// [noun, where, first group ("are white"), the two groups of the rest, adjectives (true: "red cars") or nouns, most]
const GROUPS = [
  ["cars", "in a car park", "are white", ["red", "blue"], true, 400],
  ["phones", "in a shop", "are red", ["black", "silver"], true, 500],
  ["animals", "on a farm", "are cows", ["sheep", "pigs"], false, 600],
  ["tickets", "for a show", "are child tickets", ["adult tickets", "senior tickets"], false, 800],
  ["sweets", "in a bag", "are red", ["yellow", "green"], true, 120],
  ["books", "on a shelf", "are maths books", ["novels", "comics"], false, 120],
  ["cakes", "in a bakery", "are lemon", ["plain", "iced"], true, 250],
] as const;

export type RestValues = { level: number; ctx: number; whole: number; part: Portion; a: number; b: number; ask: 0 | 1 };
const restOf = (v: RestValues) => mul(F(v.whole), sub(ONE, portion(v.part)));
const askedOf = (v: RestValues) => mul(restOf(v), F(v.ask ? v.b : v.a, v.a + v.b));
const groupName = (v: RestValues) => {
  const [noun, , , rest, adj] = GROUPS[v.ctx];
  return adj ? `${rest[v.ask]} ${noun}` : rest[v.ask];
};

export const restInRatio: QuestionFamily<RestValues> = withHelp({
  id: "np17.12-rest-in-ratio",
  version: 1,
  objective: "NP17.12",
  title: "A fraction or percentage, then the rest in a ratio",
  levels: [
    { level: 1, name: "A percentage, then a ratio", adds: "Take the percentage away, then share the rest in the ratio with a ratio table of parts." },
    { level: 2, name: "A fraction, then a ratio", adds: "The first group is a fraction of the whole: find the rest, then share it in the ratio." },
    { level: 3, name: "The whole from a part", adds: "Backwards: one group of the rest is given; scale the parts to the rest, then find the whole." },
    { level: 4, name: "A percentage: the whole from a part", adds: "Backwards with a percentage: the rest is (100 − p)% of the whole." },
  ],

  draw(r, level) {
    const ctx = r.int(0, GROUPS.length - 1);
    const pct = level === 1 || level === 4;
    const part = drawPortion(r, pct);
    const [a, b] = r.pick(RATIOS);
    const ask = r.pick([0, 1] as const);
    // Work from the size of one share of the rest, so the numbers come out whole.
    const restParts = a + b;
    const unit = r.int(1, 30);
    const rest = F(unit * restParts);
    const whole = div(rest, sub(ONE, portion(part)));
    if (whole.d !== 1) return null;
    return { level, ctx, whole: whole.n, part, a, b, ask };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level || v.part.pct !== (level === 1 || level === 4)) out.push("The question type belongs to another level.");
    const most = GROUPS[v.ctx][5];
    const first = mul(F(v.whole), portion(v.part)), rest = restOf(v), unit = div(rest, F(v.a + v.b));
    if (first.d !== 1 || rest.d !== 1 || unit.d !== 1) out.push("Every group is a whole number.");
    if (v.whole > most || v.whole < 12) out.push("The whole is believable for the context.");
    if (compare(askedOf(v), F(2)) < 0) out.push("The group asked about has at least 2.");
    if (compare(askedOf(v), first) === 0) out.push("The answer is not the first group (a hidden cue).");
    if (gcd(v.a, v.b) !== 1 || v.a === v.b) out.push("The ratio is in its simplest form.");
    return out;
  },

  answer: (v) => (v.level <= 2 ? num(askedOf(v).n) : num(v.whole)),

  // A second way: forwards, each group as a fraction of the whole (rest fraction × ratio fraction × whole); backwards,
  // the smallest whole that gives the group printed, found by trying every whole in turn.
  check(v) {
    const share = mul(sub(ONE, portion(v.part)), F(v.ask ? v.b : v.a, v.a + v.b));
    if (v.level <= 2) return num(mul(share, F(v.whole)).n);
    const given = askedOf(v);
    for (let w = 1; w <= 5000; w++) if (compare(mul(share, F(w)), given) === 0 && mul(F(w), portion(v.part)).d === 1) return num(w);
    return "none";
  },

  key: (v) => `${v.level}|${v.whole}|${v.part.n}/${v.part.d}|${v.a}:${v.b}|${v.ask}`,
  features: (v) => ({ context: GROUPS[v.ctx][0], asked: v.ask ? "second" : "first" }),

  card(v) {
    const [noun, where, g1, rest] = GROUPS[v.ctx];
    const parts = v.a + v.b, w = v.ask ? v.b : v.a;
    const restN = restOf(v).n, unit = restN / parts, asked = askedOf(v).n;
    // "ratio" keeps its ratio on the same line, so "1 : 3." never sits alone (P10).
    const restLine = `The rest are ${rest[0]} and ${rest[1]} in the ratio${NB}${ratioText(v.a, v.b)}.`;
    const head = ["Parts", cap(noun)];
    if (v.level <= 2) {
      const rows = [[String(parts), h(String(restN))], ["1", h(String(unit))]];
      const steps = [h(`÷ ${parts}`)];
      if (w !== 1) { rows.push([String(w), h(String(asked))]); steps.push(h(`× ${w}`)); }
      return card([
        t(`There are ${num(v.whole)} ${noun} ${where}. ${portionText(v.part)} of them ${g1}.`),
        t(restLine),
        t(`How many ${groupName(v)} are there?`),
        working(10),
        table(head, rows, steps),
        answerLine(num(asked), "", ""),
      ]);
    }
    const rows = w === 1 ? [["1", String(asked)], [String(parts), h(String(restN))]] : [[String(w), String(asked)], ["1", h(String(unit))], [String(parts), h(String(restN))]];
    const steps = w === 1 ? [h(`× ${parts}`)] : [h(`÷ ${w}`), h(`× ${parts}`)];
    return card([
      t(`${portionText(v.part)} of the ${noun} ${where} ${g1}.`),
      t(restLine),
      // "altogether": the whole, not only the rest (35 words or fewer, rule L2).
      t(`There are ${num(asked)} ${groupName(v)}. How many ${noun} are there altogether?`),
      table(head, rows, steps),
      working(14),
      answerLine(num(v.whole), "", ""),
    ]);
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.12-share-spend                                                                                          */
/* ------------------------------------------------------------------------------------------------------------ */

const PEOPLE = [["Asha", "her"], ["Ben", "his"], ["Kit", "his"], ["Lou", "her"], ["Pat", "her"], ["Sam", "his"], ["Jen", "her"], ["Kai", "his"], ["Mia", "her"], ["Omar", "his"]] as const;
export type SpendValues = { level: number; p1: number; p2: number; total: number; a: number; b: number; s1: Portion; s2: Portion; who: 0 | 1 };
const shareOf = (v: SpendValues, i: 0 | 1) => mul(F(v.total), F(i ? v.b : v.a, v.a + v.b));
const leftOf = (v: SpendValues, i: 0 | 1) => mul(shareOf(v, i), sub(ONE, portion(i ? v.s2 : v.s1)));
const pounds = (f: Fraction) => money(Number(cell(mul(f, F(100)))));

export const shareSpend: QuestionFamily<SpendValues> = withHelp({
  id: "np17.12-share-spend",
  version: 1,
  objective: "NP17.12",
  title: "Share in a ratio, then spend a fraction or percentage",
  levels: [
    { level: 1, name: "Share, then spend", adds: "Share the money in the ratio (ratio table of parts), then take off the fraction or percentage one person spends." },
    { level: 2, name: "How much more is left", adds: "Both spend, one a fraction and one a percentage: work out what each has left, then the difference." },
    { level: 3, name: "Work backwards", adds: "What one person has left is given: undo the spending, scale that share to the total parts." },
  ],

  draw(r, level) {
    const p1 = r.int(0, PEOPLE.length - 1);
    let p2 = r.int(0, PEOPLE.length - 2);
    if (p2 >= p1) p2++;
    const [a, b] = r.pick(RATIOS.filter(([x, y]) => x + y <= 10));
    const unit = r.pick([5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 80, 100, 120, 150, 200]);
    const pctFirst = r.chance(0.5);
    return { level, p1, p2, total: unit * (a + b), a, b, s1: drawPortion(r, pctFirst), s2: drawPortion(r, !pctFirst), who: r.pick([0, 1] as const) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The question type belongs to another level.");
    if (v.p1 === v.p2) out.push("Two different people.");
    if (v.total < 60 || v.total > 2000) out.push("The money shared is £60 to £2000.");
    for (const i of [0, 1] as const) {
      if (shareOf(v, i).d !== 1) out.push("Each share is whole pounds.");
      if (!isShort(leftOf(v, i), 2)) out.push("What is left is whole pence.");
    }
    if (level === 2) {
      const d = sub(leftOf(v, v.who), leftOf(v, v.who ? 0 : 1));
      if (compare(d, F(0)) <= 0) out.push("The person asked about has more left.");
      if (v.s1.pct === v.s2.pct) out.push("One spends a fraction and the other a percentage.");
    }
    if (level === 3 && compare(leftOf(v, v.who), F(20)) < 0) out.push("What is left is at least £20.");
    return out;
  },

  answer(v) {
    if (v.level === 1) return pounds(leftOf(v, v.who));
    if (v.level === 2) return pounds(sub(leftOf(v, v.who), leftOf(v, v.who ? 0 : 1)));
    return pounds(F(v.total));
  },

  // A second way: each person's money left as one fraction of the total (their part of the ratio × what they keep);
  // backwards, the total that leaves the printed amount, found by trying every whole number of pounds.
  check(v) {
    const keep = (i: 0 | 1) => mul(F(i ? v.b : v.a, v.a + v.b), sub(ONE, portion(i ? v.s2 : v.s1)));
    if (v.level === 1) return pounds(mul(keep(v.who), F(v.total)));
    if (v.level === 2) return pounds(mul(sub(keep(v.who), keep(v.who ? 0 : 1)), F(v.total)));
    const left = leftOf(v, v.who);
    for (let w = 1; w <= 5000; w++) if (compare(mul(keep(v.who), F(w)), left) === 0) return pounds(F(w));
    return "none";
  },

  key: (v) => `${v.level}|${v.total}|${v.a}:${v.b}|${v.s1.n}/${v.s1.d}|${v.s2.n}/${v.s2.d}|${v.who}`,
  features: (v) => ({ spends: (v.who ? v.s2 : v.s1).pct ? "percentage" : "fraction", asked: v.who ? "second" : "first" }),

  card(v) {
    const [n1] = PEOPLE[v.p1], [n2] = PEOPLE[v.p2];
    const names = [n1, n2] as const;
    const pron = [PEOPLE[v.p1][1], PEOPLE[v.p2][1]] as const;
    const parts = v.a + v.b, unit = v.total / parts;
    const w = v.who ? v.b : v.a;
    const S = shareOf(v, v.who).n;
    const spend = (i: 0 | 1) => `${names[i]} spends ${portionText(i ? v.s2 : v.s1)} of ${pron[i]} share.`;
    if (v.level === 1) {
      const rows = [[String(parts), String(v.total)], ["1", h(String(unit))]];
      const steps = [h(`÷ ${parts}`)];
      if (w !== 1) { rows.push([String(w), h(String(S))]); steps.push(h(`× ${w}`)); }
      return card([
        t(`${n1} and ${n2} share £${num(v.total)} in the ratio ${ratioText(v.a, v.b)}.`),
        t(spend(v.who)),
        t(`How much does ${names[v.who]} have left?`),
        table(["Parts", "£"], rows, steps),
        working(10),
        answerLine(pounds(leftOf(v, v.who)).slice(1), "", "£"),
      ]);
    }
    if (v.level === 2) {
      const other = v.who ? 0 : 1;
      return card([
        t(`${n1} and ${n2} share £${num(v.total)} in the ratio ${ratioText(v.a, v.b)}.`),
        t(`${spend(0)} ${spend(1)}`),
        t(`How much more does ${names[v.who]} have left than ${names[other]}?`),
        table(["Parts", "£"], [[String(parts), String(v.total)], ["1", h(String(unit))]], [h(`÷ ${parts}`)]),
        working(20),
        answerLine(pounds(sub(leftOf(v, v.who), leftOf(v, other))).slice(1), "", "£"),
      ]);
    }
    const left = leftOf(v, v.who);
    const rows = w === 1 ? [["1", h(String(S))], [String(parts), h(String(v.total))]] : [[String(w), h(String(S))], ["1", h(String(unit))], [String(parts), h(String(v.total))]];
    const steps = w === 1 ? [h(`× ${parts}`)] : [h(`÷ ${w}`), h(`× ${parts}`)];
    return card([
      t(`${n1} and ${n2} share some money in the ratio ${ratioText(v.a, v.b)}.`),
      t(`${spend(v.who)} ${cap(pron[v.who] === "her" ? "she" : "he")} has ${pounds(left)} left.`),
      t("How much money did they share?"),
      working(14),
      table(["Parts", "£"], rows, steps),
      answerLine(num(v.total), "", "£"),
    ]);
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/* NP17.13: densities of mixtures and alloys                                                                    */
/* ------------------------------------------------------------------------------------------------------------ */

// Metals (g/cm³): whole numbers and halves from 2.5 to 19 (aluminium 2.7 to gold 19.3); liquids 0.7 to 1.8.
const METAL_D = [2.5, 3, 4, 4.5, 5, 6, 7, 7.5, 8, 8.5, 9, 10, 10.5, 11, 12, 19];
const LIQUID_D = [0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8];
const D = (x: number) => F(Math.round(x * 10), 10);
const vol = (v: number) => `${num(v)} cm³`;
const den = (d: Fraction) => `${dec(d)} g/cm³`;
/** "(density 1.5 g/cm³)" in a stem: one unit that never breaks across lines. */
const densityOf = (d: Fraction) => `(density${NB}${dec(d)}${NB}g/cm³)`;
const grams = (m: Fraction) => `${dec(m)} g`;

/** A cm³ | g ratio table from a volume and mass to 1 cm³ (the density), as NP17.13's mix_card. */
const densityTable = (v: Fraction, m: Fraction, d: Fraction) => table(["cm³", "g"], [[h(cell(v)), h(cell(m))], ["1", h(cell(d))]], [h(`÷ ${cell(v)}`)]);

export type MixValues = { level: number; liquid: boolean; d1: number; d2: number; v1: number; v2: number; /** level 3: masses; level 4: mixture density ×100 */ m1: number; m2: number };

const mixVol = (v: MixValues) => (v.level === 3 ? add(div(F(v.m1), D(v.d1)), div(F(v.m2), D(v.d2))) : F(v.v1 + v.v2));
const mixMass = (v: MixValues) => (v.level === 3 ? F(v.m1 + v.m2) : add(mul(F(v.v1), D(v.d1)), mul(F(v.v2), D(v.d2))));
/** Level 4: liquid B's density from the mixture's: (total mass − mass of A) ÷ volume of B. */
const bDensity = (v: MixValues) => div(sub(mul(F(v.v1 + v.v2), F(v.m1, 100)), mul(F(v.v1), D(v.d1))), F(v.v2));
const ratioOf = (v: MixValues): [number, number] => { const g = gcd(v.v1, v.v2); return [v.v1 / g, v.v2 / g]; };

export const mixtureDensity: QuestionFamily<MixValues> = withHelp({
  id: "np17.13-mixture-density",
  version: 1,
  objective: "NP17.13",
  title: "The density of a mixture or alloy",
  levels: [
    { level: 1, name: "Two volumes", adds: "Mass of each part (volume × density), total mass and total volume, then scale to 1 cm³." },
    { level: 2, name: "Volumes in a ratio", adds: "The mixture's volume is shared in a ratio first, then the same steps." },
    { level: 3, name: "Two masses", adds: "Masses given: volume of each part (mass ÷ density), then total mass ÷ total volume." },
    { level: 4, name: "Work backwards", adds: "The mixture's density is given: total mass, take off the mass of A, then scale B's mass to 1 cm³." },
  ],

  draw(r, level) {
    const liquid = level === 2 || level === 4 ? true : r.chance(0.3);
    const ds = liquid ? LIQUID_D : METAL_D;
    const d1 = r.pick(ds), d2 = r.pick(ds);
    const step = liquid ? 50 : 10;
    const top = liquid ? 20 : 30;
    const v1 = step * r.int(1, top), v2 = step * r.int(1, top);
    let m1 = 0, m2 = 0;
    if (level === 3) { m1 = Number(cell(mul(F(v1), D(d1)))); m2 = Number(cell(mul(F(v2), D(d2)))); }
    if (level === 4) { const dm = div(add(mul(F(v1), D(d1)), mul(F(v2), D(r.pick(ds)))), F(v1 + v2)); if (!isShort(dm, 2)) return null; m1 = Number(cell(mul(dm, F(100)))); }
    return { level, liquid, d1, d2, v1, v2, m1, m2 };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The question type belongs to another level.");
    if ((level === 2 || level === 4) && !v.liquid) out.push("Mixtures of two liquids at this level.");
    if (v.d1 === v.d2) out.push("The two densities differ.");
    if (v.v1 === v.v2 && level !== 4) out.push("The two volumes differ (or the answer is just the mean).");
    if (level === 3 && (!Number.isInteger(v.m1) || !Number.isInteger(v.m2))) out.push("The masses are whole grams.");
    const M = level === 4 ? mul(F(v.v1 + v.v2), F(v.m1, 100)) : mixMass(v);
    if (compare(M, F(6000)) > 0) out.push("The mixture weighs at most 6 kg.");
    if (level === 2) {
      const [a, b] = ratioOf(v);
      if (a + b > 10 || a === b) out.push("The ratio is small and not 1 : 1.");
    }
    if (level === 4) {
      const dB = bDensity(v);
      if (!isShort(dB, 1) || !(v.liquid ? LIQUID_D : METAL_D).some((x) => compare(D(x), dB) === 0)) out.push("Liquid B's density is a real liquid's.");
      if (compare(dB, D(v.d1)) === 0) out.push("The two liquids differ.");
      if (!isShort(F(v.m1, 100), 2)) out.push("The mixture's density has at most 2 decimal places.");
    } else {
      const d = div(mixMass(v), mixVol(v));
      if (!isShort(d, 2)) out.push("The density is exact to 2 decimal places.");
      if (!isShort(mixVol(v), 1)) out.push("The volumes are exact to 1 decimal place.");
      if (cell(mixMass(v)).length > 6 || cell(mixVol(v)).length > 6) out.push("Every ratio table value is at most 6 characters.");
    }
    return out;
  },

  answer: (v) => den(v.level === 4 ? bDensity(v) : div(mixMass(v), mixVol(v))),

  // A second way: levels 1 and 2 by the lever rule (d1 + (d2 − d1) × the fraction of the volume that is B); level 3
  // from each metal's share of the mass (1 ÷ (share of A ÷ d1 + share of B ÷ d2)); level 4 by the lever rule backwards.
  check(v) {
    if (v.level === 4) {
      const dm = F(v.m1, 100), share = F(v.v1 + v.v2, v.v2);
      return den(add(D(v.d1), mul(sub(dm, D(v.d1)), share)));
    }
    if (v.level === 3) {
      const M = F(v.m1 + v.m2);
      return den(div(ONE, add(div(div(F(v.m1), M), D(v.d1)), div(div(F(v.m2), M), D(v.d2)))));
    }
    return den(add(D(v.d1), mul(sub(D(v.d2), D(v.d1)), F(v.v2, v.v1 + v.v2))));
  },

  key: (v) => `${v.level}|${v.d1}|${v.d2}|${v.v1}|${v.v2}|${v.m1}|${v.m2}`,
  features: (v) => ({ material: v.liquid ? "liquids" : "metals" }),

  card(v) {
    const what = v.liquid ? "liquid" : "metal";
    const join = v.liquid ? "mixed" : "melted";
    const product = v.liquid ? "the mixture" : "the new metal";
    if (v.level === 1) {
      const d = div(mixMass(v), mixVol(v));
      return card([
        t(`${vol(v.v1)} of ${what} A ${densityOf(D(v.d1))} is ${join} with ${vol(v.v2)} of ${what} B ${densityOf(D(v.d2))}.`),
        t(`Work out the density of ${product}.`),
        working(16), densityTable(mixVol(v), mixMass(v), d), answerLine(dec(d), `${NB}g/cm³`, "Density ="),
      ]);
    }
    if (v.level === 2) {
      const [a, b] = ratioOf(v);
      const d = div(mixMass(v), mixVol(v));
      return card([
        // Each density beside its liquid keeps the stem within 35 words (rule L2).
        t(`${aAn(v.v1 + v.v2)} ${vol(v.v1 + v.v2)} mixture is made of liquid A ${densityOf(D(v.d1))} and liquid B ${densityOf(D(v.d2))} in the ratio${NB}${ratioText(a, b)} by volume.`),
        t("Work out the density of the mixture."),
        working(20), densityTable(mixVol(v), mixMass(v), d), answerLine(dec(d), `${NB}g/cm³`, "Density ="),
      ]);
    }
    if (v.level === 3) {
      const d = div(mixMass(v), mixVol(v));
      return card([
        t(`${grams(F(v.m1))} of ${what} A ${densityOf(D(v.d1))} is ${join} with ${grams(F(v.m2))} of ${what} B ${densityOf(D(v.d2))}.`),
        t(`Work out the density of ${product}.`),
        working(20), densityTable(mixVol(v), mixMass(v), d), answerLine(dec(d), `${NB}g/cm³`, "Density ="),
      ]);
    }
    const dB = bDensity(v), mB = mul(dB, F(v.v2));
    return card([
      t(`${aAn(v.v1 + v.v2)} ${vol(v.v1 + v.v2)} mixture of liquids A and B has a density of ${den(F(v.m1, 100)).replace(" ", NB)}.`),
      t(`${vol(v.v1)} of it is liquid A, of density ${den(D(v.d1)).replace(" ", NB)}.`),
      t("Work out the density of liquid B."),
      working(20), densityTable(F(v.v2), mB, dB), answerLine(dec(dB), `${NB}g/cm³`, "Density of B ="),
    ]);
  },
});

export type AlloyValues = { level: number; d1: number; d2: number; a: number; b: number; /** levels 1, 3: the two amounts; 2, 4: the alloy's volume or mass */ q1: number; q2: number };
const shareQ = (v: AlloyValues, i: 0 | 1) => (v.level === 1 || v.level === 3 ? F(i ? v.q2 : v.q1) : mul(F(v.q1), F(i ? v.b : v.a, v.a + v.b)));
/** The alloy's mass (levels 1 and 2, from volumes) or volume (levels 3 and 4, from masses). */
const alloyAnswer = (v: AlloyValues) =>
  v.level <= 2 ? add(mul(shareQ(v, 0), D(v.d1)), mul(shareQ(v, 1), D(v.d2))) : add(div(shareQ(v, 0), D(v.d1)), div(shareQ(v, 1), D(v.d2)));

export const mixtureMass: QuestionFamily<AlloyValues> = withHelp({
  id: "np17.13-mixture-mass",
  version: 1,
  objective: "NP17.13",
  title: "The mass or volume of an alloy",
  levels: [
    { level: 1, name: "Mass from two volumes", adds: "Mass of each metal (volume × density), then add: the mass of the alloy." },
    { level: 2, name: "A volume ratio", adds: "Share the alloy's volume in the ratio first, then each mass, then add." },
    { level: 3, name: "Volume from two masses", adds: "Volume of each metal (mass ÷ density), then add: the volume of the alloy." },
    { level: 4, name: "A mass ratio", adds: "Share the alloy's mass in the ratio first, then each volume (mass ÷ density), then add." },
  ],

  draw(r, level) {
    const d1 = r.pick(METAL_D), d2 = r.pick(METAL_D);
    const [a, b] = r.pick(RATIOS.filter(([x, y]) => x + y <= 10));
    if (level === 1) return { level, d1, d2, a, b, q1: 10 * r.int(1, 30), q2: 10 * r.int(1, 30) };
    if (level === 2) return { level, d1, d2, a, b, q1: 10 * (a + b) * r.int(1, 10), q2: 0 };
    // Masses that are whole numbers of cm³ of each metal, so volumes are exact.
    const vA = r.int(1, 30) * 10, vB = r.int(1, 30) * 10;
    if (level === 3) return { level, d1, d2, a, b, q1: Number(cell(mul(F(vA), D(d1)))), q2: Number(cell(mul(F(vB), D(d2)))) };
    const unit = 10 * r.int(3, 60);
    return { level, d1, d2, a, b, q1: unit * (a + b), q2: 0 };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The question type belongs to another level.");
    if (v.d1 === v.d2) out.push("The two metals have different densities.");
    if ((level === 1 || level === 3) && v.q1 === v.q2) out.push("The two amounts differ.");
    for (const i of [0, 1] as const) {
      const q = shareQ(v, i);
      if (!isShort(q, 1)) out.push("Each metal's amount has at most 1 decimal place.");
      if (level >= 3 && !isShort(div(q, D(v.d1 === v.d2 ? v.d1 : i ? v.d2 : v.d1)), 1)) out.push("Each volume has at most 1 decimal place.");
    }
    const ans = alloyAnswer(v);
    if (!isShort(ans, 1)) out.push("The answer has at most 1 decimal place.");
    const mass = level <= 2 ? ans : add(shareQ(v, 0), shareQ(v, 1));
    if (compare(mass, F(6000)) > 0 || compare(mass, F(20)) < 0) out.push("The alloy weighs 20 g to 6 kg.");
    return out;
  },

  answer: (v) => (v.level <= 2 ? grams(alloyAnswer(v)) : vol(Number(cell(alloyAnswer(v))))),

  // A second way: the alloy's own density (a weighted mean, as np17.13-mixture-density finds it) times its volume, or
  // its mass divided by it.
  check(v) {
    if (v.level <= 2) {
      const V = add(shareQ(v, 0), shareQ(v, 1));
      const dMix = add(D(v.d1), mul(sub(D(v.d2), D(v.d1)), div(shareQ(v, 1), V)));
      return grams(mul(dMix, V));
    }
    const M = add(shareQ(v, 0), shareQ(v, 1));
    const dMix = div(ONE, add(div(div(shareQ(v, 0), M), D(v.d1)), div(div(shareQ(v, 1), M), D(v.d2))));
    return vol(Number(cell(div(M, dMix))));
  },

  key: (v) => `${v.level}|${v.d1}|${v.d2}|${v.level === 2 || v.level === 4 ? `${v.a}:${v.b}` : ""}|${v.q1}|${v.q2}`,
  features: (v) => ({ finds: v.level <= 2 ? "mass" : "volume" }),

  card(v) {
    // Each density beside its metal keeps the stem within 35 words (rule L2).
    const A = `metal A ${densityOf(D(v.d1))}`, B = `metal B ${densityOf(D(v.d2))}`;
    const ans = alloyAnswer(v);
    if (v.level === 1) {
      return card([t(`An alloy is made from ${vol(v.q1)} of ${A} and ${vol(v.q2)} of ${B}.`), t("Work out the mass of the alloy."), working(24), answerLine(dec(ans), `${NB}g`, "")]);
    }
    if (v.level === 2) {
      return card([t(`An alloy of ${vol(v.q1)} is made from ${A} and ${B} in the ratio${NB}${ratioText(v.a, v.b)} by volume.`), t("Work out the mass of the alloy."),
        table(["Parts", "cm³"], [[String(v.a + v.b), String(v.q1)], ["1", h(String(v.q1 / (v.a + v.b)))]], [h(`÷ ${v.a + v.b}`)]), working(18), answerLine(dec(ans), `${NB}g`, "")]);
    }
    if (v.level === 3) {
      return card([t(`An alloy is made from ${grams(F(v.q1))} of ${A} and ${grams(F(v.q2))} of ${B}.`), t("Work out the volume of the alloy."), working(24), answerLine(dec(ans), `${NB}cm³`, "")]);
    }
    return card([t(`An alloy of ${grams(F(v.q1))} is made from ${A} and ${B} in the ratio${NB}${ratioText(v.a, v.b)} by mass.`), t("Work out the volume of the alloy."),
      table(["Parts", "g"], [[String(v.a + v.b), String(v.q1)], ["1", h(String(v.q1 / (v.a + v.b)))]], [h(`÷ ${v.a + v.b}`)]), working(18), answerLine(dec(ans), `${NB}cm³`, "")]);
  },
}, false); // no starter form: levels 1 and 3 have no ratio table and no "… =" answer line to drop


export const NP17_PROBLEMS: QuestionFamily<never>[] = [restInRatio, shareSpend, mixtureDensity, mixtureMass] as unknown as QuestionFamily<never>[];
