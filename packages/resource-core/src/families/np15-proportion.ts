/**
 * NP15 families for direct and inverse proportion (Year 9, taught from 3 February 2027), without k: that is NP17.07.
 *
 * - np15.01-direct-or-inverse (NP15.01): which situations are direct and which inverse proportion; a table of values
 *   (y ÷ x the same, x × y the same, or neither, with the reason); what happens to one amount when the other is
 *   doubled, tripled or halved in a story (the Edexcel "If there were fewer dollars to £1, what effect ..." and
 *   "How might this affect the time taken" parts: JUN 2017 3F Q14b, NOV 2021 3H Q9b, NOV 2018 1F Q23b).
 * - np15.03-proportion-formula (NP15.03): match a direct and an inverse proportion statement to their equations
 *   (NOV 2025 2H Q10: y = 4x, y = 5x + 3, y = 5/x, y = 3x²), and write a formula from a story, then say whether it is
 *   direct, inverse or neither (a fixed charge makes it neither).
 * - np15.04-inverse-problems (NP15.04): workers and time, taps, pumps, printers, food lasting (NOV 2021 3H Q9a
 *   12 people take 5 hours, MOCK SET 06 3H Q8 printing time in hours and minutes, NOV 2019 2H Q8 staffing, NOV 2018
 *   1F Q23a filling a pool). Method: the time for 1 worker (the same total work), then divide. The ratio table tool
 *   prints one step a gap, so an inverse table (× on one side, ÷ on the other) cannot be drawn: the help is labelled
 *   lines ("1 builder would take ... days").
 */
import type { Features, QuestionFamily } from "../engine/family";
import { compare, div, mul, type Fraction } from "../engine/fraction";
import { cap, checkTemplate, choice, F, givenTable, line, np15Card, stacked, t } from "./np15-helpers";

/* ------------------------------------------------------------------------------------------------------------ */
/* np15.01-direct-or-inverse                                                                                    */
/* ------------------------------------------------------------------------------------------------------------ */

type Kind = "direct" | "inverse";
// [first amount, second amount, kind, the story's first sentence (level 3)]
export const SITUATIONS: readonly (readonly [string, string, Kind, string])[] = [
  ["the number of tickets bought", "the total cost", "direct", "Cinema tickets all cost the same."],
  ["the number of hours worked", "the pay", "direct", "Mia is paid the same amount for each hour she works."],
  ["the number of litres of petrol bought", "the total cost", "direct", "Petrol is sold at a fixed price for each litre."],
  ["the number of identical books in a pile", "the height of the pile", "direct", "Some identical books are put in a pile."],
  ["the number of pounds changed into euros", "the number of euros", "direct", "Pounds are changed into euros at a fixed exchange rate."],
  ["the mass of cheese bought", "its cost", "direct", "A shop sells cheese at a fixed price for each kilogram."],
  ["the time a car travels at a steady speed", "the distance it travels", "direct", "A car travels at a steady speed."],
  ["the number of cakes made", "the amount of flour needed", "direct", "Every cake in a batch uses the same amount of flour."],
  ["the number of workers building a wall", "the time it takes", "inverse", "Some workers build a wall. They all work at the same rate."],
  ["the number of people sharing a prize equally", "the amount each person gets", "inverse", "A prize is shared equally between some people."],
  ["the speed of a car on a journey", "the time the journey takes", "inverse", "A car makes the same journey at different steady speeds."],
  ["the number of taps filling a tank", "the time it takes to fill", "inverse", "Some identical taps fill a tank."],
  ["the number of pumps emptying a pond", "the time it takes to empty", "inverse", "Some identical pumps empty a pond."],
  ["the number of friends sharing the cost of a minibus", "the cost for each friend", "inverse", "Some friends share the cost of a minibus equally."],
  ["the number of hens eating from a bag of feed", "the number of days the bag lasts", "inverse", "Some hens eat from a bag of feed. Each hen eats the same amount each day."],
  ["the number of printers printing some leaflets", "the time it takes", "inverse", "Some identical printers print the same number of leaflets."],
];
// The second way to know the kind: inverse stories are the ones where the work or the amount is shared out.
const SHARED = /building a wall|sharing|journey|taps|pumps|hens|printers/;
const kindOf = (i: number): Kind => (SHARED.test(SITUATIONS[i][0]) ? "inverse" : "direct");

// [how the first amount changes, the factor (a multiplier as a fraction)]
const CHANGES: readonly (readonly [string, Fraction])[] = [
  ["doubled", F(2)], ["tripled", F(3)], ["halved", F(1, 2)], ["multiplied by 4", F(4)], ["divided by 3", F(1, 3)], ["divided by 4", F(1, 4)],
];
/** What a multiplier does, in words: "It is doubled", "It is divided by 3". */
function changeWords(m: Fraction): string {
  if (m.d === 1) return m.n === 2 ? "It is doubled" : m.n === 3 ? "It is tripled" : `It is multiplied by ${m.n}`;
  return m.d === 2 ? "It is halved" : `It is divided by ${m.d}`;
}

const TABLE_KINDS = ["direct", "inverse", "neither"] as const;
export type DirectInverseValues = {
  level: number;
  /** Level 1: three situations; level 3: one. */
  picks: number[];
  /** Level 2: the table's kind, x values and the number that makes y. */
  kind: (typeof TABLE_KINDS)[number];
  xs: number[];
  ys: number[];
  /** Level 3: the change (an index in CHANGES). */
  change: number;
};
const LETTERS = ["A", "B", "C"];

function tableReason(v: DirectInverseValues): string {
  if (v.kind === "direct") return `directly proportional: *y* ÷ *x* = ${v.ys[0] / v.xs[0]} every time`;
  if (v.kind === "inverse") return `inversely proportional: *x* × *y* = ${v.xs[0] * v.ys[0]} every time`;
  return `neither: *y* ÷ *x*: ${stacked(F(v.ys[0], v.xs[0]))}, ${stacked(F(v.ys[1], v.xs[1]))}; *x* × *y*: ${v.xs[0] * v.ys[0]}, ${v.xs[1] * v.ys[1]}`;
}

export const directOrInverse: QuestionFamily<DirectInverseValues> = {
  id: "np15.01-direct-or-inverse",
  version: 1,
  objective: "NP15.01",
  title: "Direct or inverse proportion",
  starterForm: true,
  levels: [
    { level: 1, name: "From the words", adds: "Three situations: circle direct or inverse for each (as one amount goes up, does the other go up in step, or down?)." },
    { level: 2, name: "From a table", adds: "A table of values: y ÷ x the same is direct, x × y the same is inverse, neither the same is neither; give the reason." },
    { level: 3, name: "What happens", adds: "A story: one amount is doubled, tripled or halved; say what happens to the other (the same change, or the opposite one)." },
  ],

  draw(r, level) {
    const base: DirectInverseValues = { level, picks: [], kind: "direct", xs: [], ys: [], change: 0 };
    if (level === 1) return { ...base, picks: r.shuffle(SITUATIONS.map((_, i) => i)).slice(0, 3) };
    if (level === 3) return { ...base, picks: [r.int(0, SITUATIONS.length - 1)], change: r.int(0, CHANGES.length - 1) };
    const kind = r.pick(TABLE_KINDS);
    const n = r.pick([3, 4]);
    if (kind === "direct") {
      const xs = r.shuffle([2, 3, 4, 5, 6, 8, 10, 12]).slice(0, n).sort((a, b) => a - b);
      const k = r.int(2, Math.max(2, Math.floor(100 / xs[n - 1])));
      return { ...base, kind, xs, ys: xs.map((x) => k * x) };
    }
    if (kind === "inverse") {
      const k = r.pick([24, 36, 48, 60, 72, 120]);
      const xs = r.shuffle([2, 3, 4, 5, 6, 8, 10, 12].filter((x) => k % x === 0)).slice(0, n).sort((a, b) => a - b);
      return { ...base, kind, xs, ys: xs.map((x) => k / x) };
    }
    // Neither: a straight line with a starting value (going up), or one going down (as inverse tables do).
    const xs = r.shuffle([1, 2, 3, 4, 5, 6, 8, 10]).slice(0, n).sort((a, b) => a - b);
    const a = r.int(2, 6), b = r.int(1, 9);
    return { ...base, kind, xs, ys: r.chance(0.5) ? xs.map((x) => a * x + b) : xs.map((x) => 70 - a * x) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level === 1 && (v.picks.length !== 3 || new Set(v.picks).size !== 3)) out.push("Three different situations.");
    if (level === 1 && new Set(v.picks.map((i) => SITUATIONS[i][2])).size !== 2) out.push("At least one direct and one inverse situation.");
    if (level === 2) {
      if (v.ys.some((y) => !Number.isInteger(y) || y <= 0)) out.push("Every y value is a positive whole number.");
      if (new Set(v.ys).size !== v.ys.length) out.push("The y values differ.");
      if (v.xs[0] === 1 && v.kind !== "neither") out.push("x = 1 would give the answer away: the table starts after 1.");
      if (v.ys.some((y) => y > 100)) out.push("y values stay at 100 or less.");
      if (v.xs.length < 3) out.push("At least three pairs.");
    }
    return out;
  },

  answer(v) {
    if (v.level === 1) return v.picks.map((p, i) => `${LETTERS[i]} ${SITUATIONS[p][2]}`).join(", ");
    if (v.level === 2) return tableReason(v);
    const m = CHANGES[v.change][1];
    return changeWords(SITUATIONS[v.picks[0]][2] === "direct" ? m : div(F(1), m));
  },

  // A second way: level 1 and 3 from the words of each situation; level 2 from the numbers themselves
  // (every y × x₀ = y₀ × x is direct; every x × y the same is inverse).
  check(v) {
    if (v.level === 1) return v.picks.map((p, i) => `${LETTERS[i]} ${kindOf(p)}`).join(", ");
    if (v.level === 2) {
      const direct = v.xs.every((x, i) => v.ys[i] * v.xs[0] === v.ys[0] * x);
      const inverse = v.xs.every((x, i) => x * v.ys[i] === v.xs[0] * v.ys[0]);
      return tableReason({ ...v, kind: direct ? "direct" : inverse ? "inverse" : "neither" });
    }
    // The new value of the second amount for a first amount of 12 (direct: 12k × m; inverse: k ÷ (12m)), against 12.
    const m = CHANGES[v.change][1];
    const after = kindOf(v.picks[0]) === "direct" ? mul(F(12), m) : div(F(144), mul(F(12), m));
    return changeWords(div(after, F(12)));
  },

  key: (v) => `${v.level}|${v.picks.join(",")}|${v.level === 2 ? `${v.xs.join(",")}|${v.ys.join(",")}` : ""}|${v.level === 3 ? v.change : ""}`,
  features: (v): Features =>
    v.level === 1 ? { inverse: v.picks.filter((p) => SITUATIONS[p][2] === "inverse").length }
      : v.level === 2 ? { kind: v.kind, pairs: v.xs.length }
        : { kind: SITUATIONS[v.picks[0]][2], change: CHANGES[v.change][0] },

  card(v, template) {
    if (v.level === 1) {
      const ask = [t("For each situation, circle direct proportion or inverse proportion.")];
      const rows = v.picks.flatMap((p, i) => [t(`${LETTERS[i]}: ${cap(SITUATIONS[p][0])} and ${SITUATIONS[p][1]}.`), choice(["direct", "inverse"], SITUATIONS[p][2] === "direct" ? 0 : 1)]);
      return np15Card(template, { ask, answers: rows, frame: [t("Ask: as the first amount goes up, does the second go up or down?")], noWorking: true });
    }
    if (v.level === 2) {
      return np15Card(template, {
        ask: [t("Here are some values of *x* and *y*."), givenTable(undefined, [["*x*", ...v.xs.map(String)], ["*y*", ...v.ys.map(String)]]), t("Is *y* directly proportional to *x*, inversely proportional to *x*, or neither? Give a reason.")],
        lines: [t("For the first two pairs:"), line([0, 1].map((i) => stacked(F(v.ys[i], v.xs[i]))).join(" and "), "", "*y* ÷ *x*:"), line([0, 1].map((i) => String(v.xs[i] * v.ys[i])).join(" and "), "", "*x* × *y*:")],
        frame: [t("Work out *y* ÷ *x* and *x* × *y* for each pair.")],
        answers: [choice(["direct", "inverse", "neither"], TABLE_KINDS.indexOf(v.kind)), line(tableReason(v).replace(/^[a-z ]+: /, ""), "", "Reason:")],
      });
    }
    const [a, b, , intro] = SITUATIONS[v.picks[0]];
    return np15Card(template, {
      ask: [t(`${intro} ${cap(a)} is ${CHANGES[v.change][0]}. What happens to ${b}?`)],
      frame: [t("Is it direct or inverse proportion?")],
      lines: [],
      answers: [line(directOrInverse.answer(v))],
    });
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np15.03-proportion-formula                                                                                   */
/* ------------------------------------------------------------------------------------------------------------ */

type FormKind = "direct" | "inverse" | "plus" | "minus" | "square";
const OTHER_KINDS: FormKind[] = ["plus", "minus", "square"];
const formulaOf = (k: FormKind, a: number, b: number) =>
  k === "direct" ? `*y* = ${a}*x*` : k === "inverse" ? `*y* = {${a}/x}` : k === "plus" ? `*y* = ${a}*x* + ${b}` : k === "minus" ? `*y* = ${b} − ${a}*x*` : `*y* = ${a}*x*²`;
/** The value of each equation at x, worked out from its kind (for the second way of matching). */
const valueAt = (k: FormKind, a: number, b: number, x: number): Fraction =>
  k === "direct" ? F(a * x) : k === "inverse" ? F(a, x) : k === "plus" ? F(a * x + b) : k === "minus" ? F(b - a * x) : F(a * x * x);

// Stories: [text with {a} {b}, letter asked, in terms of, kind, a range, b range]
export const STORIES: readonly (readonly [string, string, string, "direct" | "inverse" | "neither", number, number, number, number])[] = [
  ["Cinema tickets cost £{a} each. *C* is the total cost, in pounds, of *n* tickets.", "C", "n", "direct", 6, 14, 0, 0],
  ["Sam is paid £{a} for each hour he works. *P* is his pay, in pounds, for *h* hours.", "P", "h", "direct", 11, 18, 0, 0],
  ["Each tray holds {a} plants. *P* is the number of plants in *t* trays.", "P", "t", "direct", 6, 24, 0, 0],
  ["A taxi charges £{b} plus £{a} for each mile. *C* is the cost, in pounds, of a journey of *m* miles.", "C", "m", "neither", 2, 4, 3, 6],
  ["A gym charges a joining fee of £{b} and then £{a} a month. *C* is the total cost, in pounds, for *m* months.", "C", "m", "neither", 20, 40, 25, 50],
  ["A plumber charges £{b} to visit and then £{a} an hour. *C* is the cost, in pounds, of a job lasting *h* hours.", "C", "h", "neither", 40, 60, 30, 60],
  ["£{a} is shared equally between *n* people. *A* is the amount, in pounds, that each person gets.", "A", "n", "inverse", 60, 600, 0, 0],
  ["A journey is {a} km long. *t* is the time, in hours, the journey takes at an average speed of *s* km/h.", "t", "s", "inverse", 60, 400, 0, 0],
  ["A bag of feed lasts {a} days for one hen. *D* is the number of days it lasts for *h* hens.", "D", "h", "inverse", 40, 120, 0, 0],
];
const PROP_WORDS = ["directly proportional", "inversely proportional", "neither"] as const;

export type FormulaValues = {
  level: number;
  /** Level 1: the four equations' kinds in the order A to D, and their numbers. */
  kinds: FormKind[]; as: number[]; bs: number[];
  /** Level 2: the story and its numbers. */
  story: number; a: number; b: number;
};
const storyFormula = (v: FormulaValues) => {
  const [, y, x, kind] = STORIES[v.story];
  return kind === "direct" ? `*${y}* = ${v.a}*${x}*` : kind === "inverse" ? `*${y}* = {${v.a}/${x}}` : `*${y}* = ${v.a}*${x}* + ${v.b}`;
};
const L1_LETTERS = ["A", "B", "C", "D"];

export const proportionFormula: QuestionFamily<FormulaValues> = {
  id: "np15.03-proportion-formula",
  version: 1,
  objective: "NP15.03",
  title: "Proportion formulae",
  starterForm: true,
  levels: [
    { level: 1, name: "Match the equations", adds: "Four equations: y = kx is direct proportion, y = k/x is inverse; an added number or a square is neither." },
    { level: 2, name: "Write the formula", adds: "Write a formula from a story, then say whether it is direct, inverse or neither (a fixed charge makes it neither)." },
  ],

  draw(r, level) {
    if (level === 1) {
      const others = r.shuffle(OTHER_KINDS).slice(0, 2);
      const kinds = r.shuffle<FormKind>(["direct", "inverse", ...others]);
      return { level, kinds, as: kinds.map((k) => (k === "inverse" ? r.pick([4, 5, 6, 8, 10, 12]) : r.int(2, 9))), bs: kinds.map((k) => (k === "minus" ? r.int(10, 20) : r.int(1, 9))), story: 0, a: 0, b: 0 };
    }
    const story = r.int(0, STORIES.length - 1);
    const [, , , , alo, ahi, blo, bhi] = STORIES[story];
    const step = ahi >= 60 ? 10 : 1;
    return { level, kinds: [], as: [], bs: [], story, a: step * r.int(Math.ceil(alo / step), Math.floor(ahi / step)), b: blo ? 5 * r.int(Math.ceil(blo / 5), Math.floor(bhi / 5)) : 0 };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level === 1) {
      if (v.kinds.filter((k) => k === "direct").length !== 1 || v.kinds.filter((k) => k === "inverse").length !== 1) out.push("One direct and one inverse equation.");
      if (new Set(v.kinds).size !== 4) out.push("Four different kinds of equation.");
      if (new Set(v.as).size < 3) out.push("The equations use different numbers.");
    } else {
      const [, , , kind] = STORIES[v.story];
      if (kind === "neither" && v.a === v.b) out.push("The charge and the rate differ.");
    }
    return out;
  },

  answer(v) {
    if (v.level === 1) return `direct ${L1_LETTERS[v.kinds.indexOf("direct")]}, inverse ${L1_LETTERS[v.kinds.indexOf("inverse")]}`;
    return `${storyFormula(v)}, ${PROP_WORDS[["direct", "inverse", "neither"].indexOf(STORIES[v.story][3])]}`;
  },

  // A second way, from values: an equation is direct when doubling x doubles y and x = 0 gives 0; inverse when
  // doubling x halves y. Level 2 tries the formula's own numbers: y at 1 and 2.
  check(v) {
    const test = (f: (x: number) => Fraction) => {
      const y1 = f(1), y2 = f(2), y4 = f(4);
      if (compare(y2, mul(y1, F(2))) === 0 && compare(y4, mul(y1, F(4))) === 0) return 0;
      if (compare(y2, mul(y1, F(1, 2))) === 0 && compare(y4, mul(y1, F(1, 4))) === 0) return 1;
      return 2;
    };
    if (v.level === 1) {
      const kinds = v.kinds.map((k, i) => test((x) => valueAt(k, v.as[i], v.bs[i], x)));
      return `direct ${L1_LETTERS[kinds.indexOf(0)]}, inverse ${L1_LETTERS[kinds.indexOf(1)]}`;
    }
    const [, , , kind] = STORIES[v.story];
    const f = (x: number) => (kind === "direct" ? F(v.a * x) : kind === "inverse" ? F(v.a, x) : F(v.a * x + v.b));
    return `${storyFormula(v)}, ${PROP_WORDS[test(f)]}`;
  },

  key: (v) => (v.level === 1 ? `1|${v.kinds.map((k, i) => `${k}${v.as[i]},${v.bs[i]}`).join("|")}` : `2|${v.story}|${v.a}|${v.b}`),
  features: (v): Features => (v.level === 1 ? { direct: L1_LETTERS[v.kinds.indexOf("direct")], inverse: L1_LETTERS[v.kinds.indexOf("inverse")] } : { kind: STORIES[v.story][3], letter: STORIES[v.story][1] }),

  card(v, template) {
    if (v.level === 1) {
      return np15Card(template, {
        ask: [
          t("Here are four equations."),
          ...v.kinds.map((k, i) => t(`${L1_LETTERS[i]}    ${formulaOf(k, v.as[i], v.bs[i])}`)),
          t("Which equation shows *y* directly proportional to *x*? Which shows *y* inversely proportional to *x*?"),
        ],
        frame: [t("Direct: *y* = a number × *x*. Inverse: *y* = a number ÷ *x*.")],
        lines: [],
        answers: [
          line(L1_LETTERS[v.kinds.indexOf("direct")], "", "Directly proportional:"),
          line(L1_LETTERS[v.kinds.indexOf("inverse")], "", "Inversely proportional:"),
        ],
      });
    }
    const [story, y, x, kind] = STORIES[v.story];
    return np15Card(template, {
      ask: [t(story.replace("{a}", String(v.a)).replace("{b}", String(v.b))), t(`Write a formula for *${y}* in terms of *${x}*. Is *${y}* directly proportional to *${x}*, inversely proportional to *${x}*, or neither?`)],
      frame: [t(`Try *${x}* = 1 and *${x}* = 2 first.`)],
      lines: [],
      answers: [line(storyFormula(v)), choice(["direct", "inverse", "neither"], ["direct", "inverse", "neither"].indexOf(kind))],
    });
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np15.04-inverse-problems                                                                                     */
/* ------------------------------------------------------------------------------------------------------------ */

// [plural, singular, the job, time unit, fewest and most of them, longest time for one, the story, the ask (forwards),
//  the ask (backwards), "1 ... would take" prefix]
type Job = { many: string; one: string; unit: "days" | "hours" | "minutes"; lo: number; hi: number; most: number; story: string; fwd: string; back: string; more: string; unitLine: string };
export const JOBS: readonly Job[] = [
  { many: "builders", one: "builder", unit: "days", lo: 2, hi: 12, most: 120, story: "{n} builders take {t} days to build a wall.", fwd: "How many days would {m} builders take to build the wall?", back: "How many builders are needed to build the wall in {t} days?", more: "The wall must be built in {t} days. How many more builders are needed?", unitLine: "1 builder would take" },
  { many: "people", one: "person", unit: "hours", lo: 2, hi: 20, most: 80, story: "On Monday, {n} people took {t} hours to clean some cars.", fwd: "On Tuesday, {m} people cleaned the same number of cars. How many hours did they take?", back: "How many people are needed to clean the cars in {t} hours?", more: "The cars must be cleaned in {t} hours. How many more people are needed?", unitLine: "1 person would take" },
  { many: "printers", one: "printer", unit: "hours", lo: 2, hi: 8, most: 48, story: "{n} printers take {t} hours to print some leaflets.", fwd: "How many hours would {m} printers take to print the leaflets?", back: "How many printers are needed to print the leaflets in {t} hours?", more: "The leaflets must be printed in {t} hours. How many more printers are needed?", unitLine: "1 printer would take" },
  { many: "pumps", one: "pump", unit: "hours", lo: 2, hi: 10, most: 60, story: "{n} pumps take {t} hours to empty a pond.", fwd: "How many hours would {m} pumps take to empty the pond?", back: "How many pumps are needed to empty the pond in {t} hours?", more: "The pond must be emptied in {t} hours. How many more pumps are needed?", unitLine: "1 pump would take" },
  { many: "taps", one: "tap", unit: "minutes", lo: 2, hi: 6, most: 180, story: "{n} taps take {t} minutes to fill a tank.", fwd: "How many minutes would {m} taps take to fill the tank?", back: "How many taps are needed to fill the tank in {t} minutes?", more: "The tank must be filled in {t} minutes. How many more taps are needed?", unitLine: "1 tap would take" },
  { many: "painters", one: "painter", unit: "hours", lo: 2, hi: 10, most: 80, story: "{n} painters take {t} hours to paint a school hall.", fwd: "How many hours would {m} painters take to paint the hall?", back: "How many painters are needed to paint the hall in {t} hours?", more: "The hall must be painted in {t} hours. How many more painters are needed?", unitLine: "1 painter would take" },
  { many: "hens", one: "hen", unit: "days", lo: 4, hi: 30, most: 240, story: "A bag of feed lasts {t} days for {n} hens.", fwd: "How many days would the same bag last for {m} hens?", back: "For how many hens would the same bag last {t} days?", more: "The bag must last {t} days. How many fewer hens can it feed?", unitLine: "For 1 hen the bag would last" },
];
const ASSUME = "They all work at the same rate.";
const MODES = ["time", "count", "hm", "more"] as const;

export type InverseValues = { mode: (typeof MODES)[number]; job: number; n: number; t: number; /** the other count (time, count, more) or count (hm) */ m: number; /** the other time (count, more) */ t2: number };
const total = (v: InverseValues) => v.n * v.t;
/** Hours as "2 hours 30 minutes". */
const hm = (f: Fraction) => {
  const mins = mul(f, F(60));
  const h = Math.floor(mins.n / mins.d / 60), m = mins.n / mins.d - 60 * h;
  return `${h} hour${h === 1 ? "" : "s"}${m ? ` ${m} minutes` : ""}`;
};

export const inverseProblems: QuestionFamily<InverseValues> = {
  id: "np15.04-inverse-problems",
  version: 1,
  objective: "NP15.04",
  title: "Inverse proportion problems",
  starterForm: true,
  levels: [
    { level: 1, name: "Find the time", adds: "How long for a new number of workers: the time for 1 worker (multiply), then divide by the new number." },
    { level: 2, name: "Find how many", adds: "Backwards: how many workers for a new time: the time for 1 worker, then divide by the new time." },
    { level: 3, name: "Hours and minutes", adds: "The time is not a whole number of hours: give it in hours and minutes." },
    { level: 4, name: "How many more", adds: "A deadline: how many workers it needs, then how many more than now (or how many fewer hens)." },
  ],

  draw(r, level) {
    const mode = MODES[level - 1];
    const jobs = JOBS.map((_, i) => i).filter((i) => (mode === "hm" ? JOBS[i].unit === "hours" : true));
    const job = r.pick(jobs);
    const j = JOBS[job];
    const n = r.int(j.lo, j.hi);
    const t = r.int(2, Math.floor(j.most / n));
    if (mode === "time" || mode === "hm") return { mode, job, n, t, m: r.int(j.lo, j.hi), t2: 0 };
    return { mode, job, n, t, m: 0, t2: r.int(1, Math.max(1, t * 3)) };
  },

  problems(v, level) {
    const out: string[] = [];
    const j = JOBS[v.job];
    if (v.mode !== MODES[level - 1]) out.push("The question type belongs to another level.");
    if (v.n < j.lo || v.n > j.hi) out.push("The number of workers is believable for the job.");
    if (total(v) > j.most || v.t < 2) out.push("The job takes a believable time.");
    if (v.mode === "time" || v.mode === "hm") {
      if (v.m === v.n || v.m < j.lo || v.m > j.hi) out.push("The new number differs and is believable.");
      const ans = F(total(v), v.m);
      if (v.mode === "time" && ans.d !== 1) out.push("The time is a whole number.");
      if (v.mode === "hm") {
        if (j.unit !== "hours") out.push("Hours and minutes are for jobs timed in hours.");
        const mins = mul(ans, F(60));
        if (ans.d === 1 || mins.d !== 1 || mins.n % 5) out.push("The time is not whole hours, and its minutes are a multiple of 5.");
      }
      if (v.m === 1) out.push("The new number is not 1 (that is the first step).");
    } else {
      const need = F(total(v), v.t2);
      if (need.d !== 1) out.push("The number needed is whole.");
      if (v.t2 === v.t || v.t2 < 2) out.push("The new time differs, and is at least 2.");
      const k = need.n / need.d;
      if (k < j.lo || k > j.hi * 2) out.push("The number needed is believable.");
      if (v.mode === "more") {
        if (j.many === "hens" ? k >= v.n : k <= v.n) out.push(j.many === "hens" ? "The bag lasts longer, so it feeds fewer hens." : "The deadline is sooner, so more are needed.");
      }
      if (k === 1) out.push("The number needed is not 1.");
    }
    return out;
  },

  answer(v) {
    const j = JOBS[v.job];
    if (v.mode === "time") return `${total(v) / v.m} ${j.unit}`;
    if (v.mode === "hm") return hm(F(total(v), v.m));
    if (v.mode === "count") return `${total(v) / v.t2} ${j.many}`;
    return `${Math.abs(total(v) / v.t2 - v.n)} ${j.many}`;
  },

  // A second way: scale from the first pair (inverse: the count × m, the time ÷ m), with no time for 1 worker.
  check(v) {
    const j = JOBS[v.job];
    if (v.mode === "time" || v.mode === "hm") {
      const time = mul(F(v.t), div(F(v.n), F(v.m)));
      return v.mode === "hm" ? hm(time) : `${time.n / time.d} ${j.unit}`;
    }
    const count = mul(F(v.n), div(F(v.t), F(v.t2)));
    if (count.d !== 1) return "not whole";
    return v.mode === "count" ? `${count.n} ${j.many}` : `${Math.abs(count.n - v.n)} ${j.many}`;
  },

  key: (v) => `${v.mode}|${v.n}|${v.t}|${v.m}|${v.t2}|${JOBS[v.job].unit}`,
  features: (v): Features => ({ job: JOBS[v.job].many, more: v.mode === "time" || v.mode === "hm" ? (v.m > v.n ? "more" : "fewer") : v.t2 < v.t ? "sooner" : "later" }),

  card(v, template) {
    const j = JOBS[v.job];
    const fill = (s: string) => s.replace("{n}", String(v.n)).replace("{m}", String(v.m)).replace("{t}", String(v.t));
    const story = fill(j.story).replace(/\b1 (hours|days|minutes)\b/, (_, u: string) => `1 ${u.slice(0, -1)}`);
    const assume = j.many === "hens" ? "Each hen eats the same amount each day." : ASSUME;
    const ask = v.mode === "time" ? fill(j.fwd) : v.mode === "hm" ? `${fill(j.fwd)} Give your answer in hours and minutes.` : (v.mode === "count" ? j.back : j.more).replace("{t}", String(v.t2));
    const unitWord = j.unit;
    const one = line(String(total(v)), ` ${unitWord}`, `${j.unitLine}:`);
    const ans = inverseProblems.answer(v);
    const answer = v.mode === "hm" ? line(ans) : line(ans.replace(/ \D+$/, ""), ` ${ans.replace(/^\d+ /, "")}`);
    return np15Card(template, {
      ask: [t(`${story} ${assume}`), t(ask)],
      lines: [one],
      frame: [t(`First work out how long it would take ${j.many === "hens" ? "for 1 hen" : `1 ${j.one}`}.`)],
      answers: [answer],
    });
  },
  checkTemplate,
};

export const NP15_PROPORTION = [directOrInverse, proportionFormula, inverseProblems] as unknown as QuestionFamily<never>[];
